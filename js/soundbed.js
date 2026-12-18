// Procedural background music beds (WebAudio, no files). One quiet bed per video mood,
// ducked under the voice. Deterministic chords per mood; changes crossfade on scroll.

const MOODS = {
  tense:   { root: 41.2, chord: [0, 3, 7, 13], wave: 'sawtooth', cutoff: 420, pulse: 0.5, tick: 2, gain: 0.05 },
  epic:    { root: 55.0, chord: [0, 7, 12, 16, 19], wave: 'sawtooth', cutoff: 900, pulse: 0, kick: 1, gain: 0.045 },
  playful: { root: 130.8, chord: [0, 4, 7, 11, 14], wave: 'triangle', cutoff: 2400, arp: 4, gain: 0.04 },
  noir:    { root: 46.2, chord: [0, 3, 10, 14], wave: 'sine', cutoff: 700, tick: 0.5, gain: 0.06 },
  dreamy:  { root: 110.0, chord: [0, 7, 11, 14, 21], wave: 'sine', cutoff: 1800, shimmer: 1, gain: 0.05 },
  hype:    { root: 55.0, chord: [0, 7, 10, 15], wave: 'square', cutoff: 1200, kick: 2, arp: 8, gain: 0.035 },
  lofi:    { root: 98.0, chord: [0, 4, 9, 14, 16], wave: 'triangle', cutoff: 1100, crackle: 1, kick: 0.75, gain: 0.05 },
  minimal: { root: 73.4, chord: [0, 7, 14], wave: 'sine', cutoff: 900, gain: 0.04 },
};

export function createSoundbed() {
  let ac = null;
  let master = null;
  let current = null;
  let enabled = true;
  let duck = 1;

  function ensure() {
    if (ac) return ac;
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain();
    master.gain.value = 0.9;
    master.connect(ac.destination);
    return ac;
  }

  function noiseBuffer() {
    const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() < 0.0015 ? (Math.random() * 2 - 1) : (Math.random() * 2 - 1) * 0.02;
    return buf;
  }

  function build(mood) {
    const spec = MOODS[mood] || MOODS.minimal;
    const out = ac.createGain();
    out.gain.value = 0;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = spec.cutoff;
    filter.Q.value = 0.7;
    filter.connect(out);
    out.connect(master);
    const nodes = [];
    const timers = [];
    spec.chord.forEach((semi, i) => {
      const osc = ac.createOscillator();
      osc.type = spec.wave;
      osc.frequency.value = spec.root * Math.pow(2, semi / 12);
      osc.detune.value = (i % 2 ? 7 : -7);
      const g = ac.createGain();
      g.gain.value = 0.9 / spec.chord.length;
      const lfo = ac.createOscillator();
      lfo.frequency.value = 0.05 + i * 0.031;
      const lg = ac.createGain();
      lg.gain.value = 0.35 / spec.chord.length;
      lfo.connect(lg).connect(g.gain);
      osc.connect(g).connect(filter);
      osc.start();
      lfo.start();
      nodes.push(osc, lfo);
    });
    if (spec.crackle) {
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer();
      src.loop = true;
      const g = ac.createGain();
      g.gain.value = 0.8;
      src.connect(g).connect(out);
      src.start();
      nodes.push(src);
    }
    const bpm = 92;
    const beat = 60 / bpm;
    if (spec.kick || spec.tick || spec.arp || spec.pulse) {
      let next = ac.currentTime + 0.1;
      let step = 0;
      const schedule = () => {
        while (next < ac.currentTime + 0.3) {
          if (spec.kick && step % Math.round(4 / spec.kick) === 0) hit(out, next, 'kick');
          if (spec.tick && step % Math.round(4 / spec.tick) === 2) hit(out, next, 'tick');
          if (spec.pulse && step % 2 === 0) hit(out, next, 'pulse', spec.root * 2);
          if (spec.arp) {
            const semi = spec.chord[step % spec.chord.length] + 12;
            if (step % Math.max(1, Math.round(8 / spec.arp)) === 0) hit(out, next, 'pluck', spec.root * Math.pow(2, semi / 12) * 2);
          }
          next += beat / 2;
          step++;
        }
      };
      timers.push(setInterval(schedule, 80));
    }
    return { out, nodes, timers, spec };
  }

  function hit(dest, when, kind, freq = 60) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    if (kind === 'kick') {
      osc.frequency.setValueAtTime(120, when);
      osc.frequency.exponentialRampToValueAtTime(42, when + 0.16);
      g.gain.setValueAtTime(0.9, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.28);
    } else if (kind === 'tick') {
      osc.type = 'square';
      osc.frequency.value = 2200;
      g.gain.setValueAtTime(0.06, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.03);
    } else if (kind === 'pulse') {
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.25, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.22);
    } else {
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.18, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.35);
    }
    osc.connect(g).connect(dest);
    osc.start(when);
    osc.stop(when + 0.4);
  }

  function stop(bed) {
    if (!bed) return;
    const t = ac.currentTime;
    bed.out.gain.cancelScheduledValues(t);
    bed.out.gain.setTargetAtTime(0, t, 0.25);
    bed.timers.forEach(clearInterval);
    setTimeout(() => bed.nodes.forEach((n) => { try { n.stop(); } catch (error) { /* already stopped */ } }), 1500);
  }

  function level() {
    return current ? current.spec.gain * duck * (enabled ? 1 : 0) : 0;
  }

  return {
    unlock() {
      ensure();
      if (ac.state === 'suspended') ac.resume();
    },
    play(mood) {
      if (!ac) return;
      if (current?.mood === mood) return;
      stop(current);
      current = build(mood);
      current.mood = mood;
      current.out.gain.setTargetAtTime(level(), ac.currentTime, 0.6);
    },
    pause() {
      if (current) current.out.gain.setTargetAtTime(0, ac.currentTime, 0.15);
    },
    resume() {
      if (current) current.out.gain.setTargetAtTime(level(), ac.currentTime, 0.3);
    },
    /** 0..1 multiplier, lowered while someone is speaking. */
    duck(value) {
      if (!current || Math.abs(value - duck) < 0.02) return;
      duck = value;
      current.out.gain.setTargetAtTime(level(), ac.currentTime, 0.12);
    },
    toggle() {
      enabled = !enabled;
      if (current) current.out.gain.setTargetAtTime(level(), ac.currentTime, 0.2);
      return enabled;
    },
    get enabled() {
      return enabled;
    },
  };
}
