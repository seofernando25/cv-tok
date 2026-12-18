// Inline SVG icon set for the site chrome (TikTok-style rail, transport controls, nav).

const PATHS = {
  heart: '<path d="M12 20.3 4.7 13.4a5.1 5.1 0 0 1 0-7.3 5.2 5.2 0 0 1 7.3 0l.1.1.1-.1a5.2 5.2 0 0 1 7.3 0 5.1 5.1 0 0 1 0 7.3L12 20.3Z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  heartOutline: '<path d="M12 20.3 4.7 13.4a5.1 5.1 0 0 1 0-7.3 5.2 5.2 0 0 1 7.3 0l.1.1.1-.1a5.2 5.2 0 0 1 7.3 0 5.1 5.1 0 0 1 0 7.3L12 20.3Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
  comment: '<path d="M20.5 11.6c0 4-3.8 7.2-8.5 7.2a10 10 0 0 1-2.4-.3L4.8 20l.8-4A6.7 6.7 0 0 1 3.5 11.6c0-4 3.8-7.2 8.5-7.2s8.5 3.2 8.5 7.2Z" fill="currentColor"/>',
  bookmark: '<path d="M6.5 4.5h11a1 1 0 0 1 1 1v14.2l-6.5-4-6.5 4V5.5a1 1 0 0 1 1-1Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
  bookmarkFill: '<path d="M6.5 4.5h11a1 1 0 0 1 1 1v14.2l-6.5-4-6.5 4V5.5a1 1 0 0 1 1-1Z" fill="currentColor" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
  share: '<path d="M13.5 5.5 20 11l-6.5 5.5v-3.4C9.5 12.8 6 14 3.8 17c.6-4 2.8-7.1 9.7-7.8V5.5Z" fill="currentColor"/>',
  play: '<path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 8 5.2Z" fill="currentColor"/>',
  pause: '<rect x="6.2" y="5" width="4" height="14" rx="1.4" fill="currentColor"/><rect x="13.8" y="5" width="4" height="14" rx="1.4" fill="currentColor"/>',
  mute: '<path d="M4 9.5h3.2L12 5.6v12.8L7.2 14.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  volume: '<path d="M4 9.5h3.2L12 5.6v12.8L7.2 14.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" fill="currentColor"/><path d="M15.5 9a4.3 4.3 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  music: '<path d="M9 18.2a2.7 2.7 0 1 1-1.8-2.5V6.4l10.3-2.3v10.9a2.7 2.7 0 1 1-1.8-2.5V6.9L9 8.4v9.8Z" fill="currentColor"/>',
  search: '<circle cx="10.7" cy="10.7" r="6.2" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="m15.5 15.5 4.4 4.4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
  shuffle: '<path d="M3.5 7h3.2c4.2 0 6.4 10 10.6 10h2.8m-3-3 3 3-3 3M3.5 17h3.2c1.5 0 2.8-1.3 3.9-3m4.1-4.2c.8-.5 1.7-.8 2.7-.8h2.8m-3-3 3 3-3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  chevronUp: '<path d="m5.5 14.5 6.5-6 6.5 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  chevronDown: '<path d="m5.5 9.5 6.5 6 6.5-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="2"/>',
  check: '<path d="m5 12.5 4.5 4.3L19.2 6.8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  notes: '<path d="M5 4.5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1Zm3 5h8M8 13h8M8 16.5h5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  x: '<path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  send: '<path d="M4 11.5 20 4l-5.2 16-3.3-6.2L4 11.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  arrowLeft: '<path d="M19 12H5m6-6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>',
  spark: '<path d="M12 2.8c.6 4.8 2.4 6.6 7.2 7.2-4.8.6-6.6 2.4-7.2 7.2-.6-4.8-2.4-6.6-7.2-7.2 4.8-.6 6.6-2.4 7.2-7.2Zm6.2 11.4c.3 2.2 1.1 3 3.3 3.3-2.2.3-3 1.1-3.3 3.3-.3-2.2-1.1-3-3.3-3.3 2.2-.3 3-1.1 3.3-3.3Z" fill="currentColor"/>',
  replay: '<path d="M5.5 8.5A8 8 0 1 1 4 12.6M5.5 8.5V4.2m0 4.3h4.3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  speed: '<path d="M12 12.8 16.6 8M4.5 17a8.6 8.6 0 1 1 15 0" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
  loop: '<path d="M17 3.5 20.5 7 17 10.5M20.5 7H8.2a4.7 4.7 0 0 0-4.7 4.7v.8M7 20.5 3.5 17 7 13.5M3.5 17h12.3a4.7 4.7 0 0 0 4.7-4.7v-.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
};

export function icon(name, size = 24) {
  const body = PATHS[name] || PATHS.spark;
  return `<svg class="icon icon-${name}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
}
