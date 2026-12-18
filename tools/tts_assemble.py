#!/usr/bin/env python3
"""cv-tok assembler (v2): stitch per-beat Gemini PCM into audio/qNN.wav with real timings + word alignment.

    python3 tools/tts_assemble.py [--no-align] [ids...]

For each video whose spoken beats are all cached in logs/tts/v2/: trim silence, add lead-in, inter-beat
gaps, per-beat `hold` seconds and `silent` beats, apply optional per-speaker `rate` (ffmpeg atempo), and
write audio/qNN.wav. No forced target length: videos run as long as their script needs.
Word timings: runs Parakeet (vault Tools/transcribe) on the WAV and maps the ASR words onto the script's
narration words per beat, so captions show the exact script text with spoken timing.
data/audio/qNN.json = { duration, audio, beats:[{key,start,end,speechStart,speechEnd,words:[{w,s,e}]}] }
"""
import hashlib, json, os, re, subprocess, sys, tempfile, wave
from array import array
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "logs/tts/v2")
AUDIO = os.path.join(ROOT, "audio")
MANIFEST_DIR = os.path.join(ROOT, "data/audio")
VAULT_TX = os.path.expanduser("~/Library/Mobile Documents/iCloud~md~obsidian/Documents/ComputerVision/Tools/transcribe/transcribe.py")
ASR_PY = "/Users/fern/Projects/OhRats-Technologies/keyless/.venv/bin/python"
SR = 24000
LEAD_IN, GAP, TAIL = 0.45, 0.28, 1.4
SILENCE_AMP = 300


def pad(n):
    return f"{int(n):02d}"


def trim(samples, frame=240, margin=720):
    first = last = None
    for start in range(0, len(samples), frame):
        chunk = samples[start:start + frame]
        if max(max(chunk), -min(chunk)) >= SILENCE_AMP:
            first = start if first is None else first
            last = start + len(chunk)
    if first is None:
        return samples
    return samples[max(0, first - margin):min(len(samples), last + margin)]


def load_pcm(path):
    samples = array("h")
    with open(path, "rb") as fh:
        samples.frombytes(fh.read())
    if sys.byteorder == "big":
        samples.byteswap()
    return samples


def write_wav(path, samples):
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(samples.tobytes())


def retime(samples, rate):
    """Change speaking rate without pitch shift (ffmpeg atempo)."""
    if abs(rate - 1.0) < 0.01:
        return samples
    with tempfile.TemporaryDirectory() as tmp:
        src, dst = os.path.join(tmp, "a.wav"), os.path.join(tmp, "b.raw")
        write_wav(src, samples)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-filter:a", f"atempo={rate:.4f}", "-f", "s16le", "-ar", str(SR), "-ac", "1", dst], check=True)
        return load_pcm(dst)


def beat_name(id, index, key):
    return f"q{pad(id)}-{pad(index)}-{re.sub(r'[^a-z0-9-]', '_', str(key), flags=re.I)}"


def norm(word):
    return re.sub(r"[^a-z0-9]", "", word.lower())


def map_words(script_words, asr_words, a, b):
    """Give each script word a time by aligning cumulative character fractions with the ASR words in [a, b]."""
    inside = [w for w in asr_words if w["s"] >= a - 0.25 and w["e"] <= b + 0.35]
    if len(inside) == len(script_words) and inside:
        return [{"w": sw, "s": round(aw["s"], 3), "e": round(aw["e"], 3)} for sw, aw in zip(script_words, inside)]
    if not inside:
        inside = [{"w": " ".join(script_words), "s": a, "e": b}]
    # timeline of ASR characters → time
    marks, total = [], 0
    for w in inside:
        n = max(1, len(norm(w["w"])))
        marks.append((total, total + n, w["s"], w["e"]))
        total += n
    script_total = sum(max(1, len(norm(w))) for w in script_words) or 1

    def time_at(frac):
        c = frac * total
        for c0, c1, s, e in marks:
            if c <= c1:
                return s + (e - s) * ((c - c0) / max(1, c1 - c0))
        return marks[-1][3]

    out, acc = [], 0
    for sw in script_words:
        n = max(1, len(norm(sw)))
        s, e = time_at(acc / script_total), time_at((acc + n) / script_total)
        out.append({"w": sw, "s": round(s, 3), "e": round(max(e, s + 0.06), 3)})
        acc += n
    return out


def asr_words(wav_path):
    if not (os.path.exists(ASR_PY) and os.path.exists(VAULT_TX)):
        return None
    with tempfile.TemporaryDirectory() as tmp:
        res = subprocess.run([ASR_PY, VAULT_TX, wav_path, tmp], capture_output=True, text=True)
        stem = os.path.splitext(os.path.basename(wav_path))[0]
        path = os.path.join(tmp, stem + ".json")
        if res.returncode or not os.path.exists(path):
            print("   ASR failed:", (res.stderr or "")[-300:])
            return None
        return json.load(open(path)).get("words", [])


def assemble(id, align=True):
    content_path = os.path.join(ROOT, f"content/q{pad(id)}.json")
    if not os.path.exists(content_path):
        return None
    content = json.load(open(content_path))
    beats, cast = content.get("beats", []), content.get("cast", {})
    if not beats:
        return None
    first_speaker = next(iter(cast), None)
    joined, timed, cursor = array("h"), [], 0
    for index, beat in enumerate(beats):
        text = str(beat.get("narration", "")).strip()
        lead = int(LEAD_IN * SR) if index == 0 else 0
        if text:
            path = os.path.join(RAW, beat_name(id, index, beat.get("key", f"b{index}")) + ".pcm")
            if not os.path.exists(path):
                return {"id": id, "missing": os.path.basename(path)}
            rate = float(cast.get(beat.get("speaker") or first_speaker, {}).get("rate", 1.0) or 1.0)
            speech = retime(trim(load_pcm(path)), rate)
        else:
            speech = array("h", [0] * int(float(beat.get("silent", 2.0)) * SR))
        tail_s = (TAIL if index == len(beats) - 1 else GAP) + float(beat.get("hold", 0) or 0)
        tail = int(tail_s * SR)
        start = cursor
        joined.extend([0] * lead)
        speech_start = len(joined)
        joined.extend(speech)
        speech_end = len(joined)
        joined.extend([0] * tail)
        cursor = len(joined)
        timed.append({"key": beat.get("key"), "start": round(start / SR, 3), "end": round(cursor / SR, 3),
                      "speechStart": round(speech_start / SR, 3), "speechEnd": round(speech_end / SR, 3), "spoken": bool(text)})
    os.makedirs(AUDIO, exist_ok=True)
    final = os.path.join(AUDIO, f"q{pad(id)}.wav")
    write_wav(final, joined)
    duration = len(joined) / SR
    # web copy: 64 kbps mono MP3 (the WAV stays local and is gitignored)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", final, "-ac", "1", "-b:a", "64k", final[:-4] + ".mp3"], check=True)

    words = asr_words(final) if align else None
    for beat, t in zip(beats, timed):
        script = str(beat.get("narration", "")).split()
        if not t.pop("spoken"):
            t["words"] = []
        elif words is not None:
            t["words"] = map_words(script, words, t["speechStart"], t["speechEnd"])
    entry = {"duration": round(duration, 3), "audio": f"audio/q{pad(id)}.mp3", "beats": timed,
                         "aligned": words is not None, "model": "google/gemini-3.8-flash-lite-tts",
                         "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    os.makedirs(MANIFEST_DIR, exist_ok=True)
    path = os.path.join(MANIFEST_DIR, f"q{pad(id)}.json")
    json.dump(entry, open(path + ".tmp", "w"), indent=1)
    os.replace(path + ".tmp", path)
    return {"id": id, "duration": round(duration, 2), "aligned": words is not None}


if __name__ == "__main__":
    args = sys.argv[1:]
    align = "--no-align" not in args
    ids = [int(a) for a in args if a.isdigit()] or list(range(1, 51))
    for id in ids:
        res = assemble(id, align)
        if res is None:
            continue
        if "missing" in res:
            print(f"Q{pad(id)}  incomplete (missing {res['missing']})")
        else:
            print(f"Q{pad(id)}  {res['duration']:.1f}s  {'aligned' if res['aligned'] else 'estimated words'}")
