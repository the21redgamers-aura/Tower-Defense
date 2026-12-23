/** Hand-drawn SVG icon set (24x24 viewBox) used in place of emoji across the interface. */

const PATHS = {
  sword: '<path d="M19.5 3.5 21 3l-.5 1.5-9.8 9.8-1.9-1.9z" fill="currentColor"/><path d="m7.2 13.4 3.4 3.4M5 19l3.3-3.3M8.4 12.2l3.4 3.4-1.1 1.1-3.4-3.4z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="4.2" cy="19.8" r="1.6" fill="currentColor"/>',
  swords: '<path d="m4 4 9 9M20 4l-9 9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="m6.5 14.5 3 3M17.5 14.5l-3 3M4.5 19.5 7 17M19.5 19.5 17 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  infinity: '<path d="M7.5 8.5c-2 0-3.5 1.6-3.5 3.5s1.5 3.5 3.5 3.5c3.5 0 5.5-7 9-7 2 0 3.5 1.6 3.5 3.5s-1.5 3.5-3.5 3.5c-3.5 0-5.5-7-9-7z" stroke="currentColor" stroke-width="2" fill="none"/>',
  star: '<path d="m12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="currentColor"/>',
  trophy: '<path d="M7 3.5h10v5a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 5H4v1.5A3.5 3.5 0 0 0 7.5 10M17 5h3v1.5A3.5 3.5 0 0 1 16.5 10" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M12 13.5v3.5M8 20.5h8M9.5 17h5v3.5h-5z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/>',
  shard: '<path d="M12 2 17 9l-5 13L7 9z" fill="currentColor"/><path d="M12 2v20M7 9h10" stroke="rgba(0,0,0,.35)" stroke-width="1"/>',
  book: '<path d="M4 4.5C6.5 4 9.5 4.3 12 6c2.5-1.7 5.5-2 8-1.5v14c-2.5-.5-5.5-.2-8 1.5-2.5-1.7-5.5-2-8-1.5z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/><path d="M12 6v13.5" stroke="currentColor" stroke-width="1.6"/>',
  gear: '<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  back: '<path d="M15 5 8 12l7 7" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  next: '<path d="m9 5 7 7-7 7" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  heart: '<path d="M12 20.5S3.5 15 3.5 9A4.5 4.5 0 0 1 12 6.6 4.5 4.5 0 0 1 20.5 9c0 6-8.5 11.5-8.5 11.5z" fill="currentColor"/>',
  coin: '<circle cx="12" cy="12" r="8.5" fill="currentColor"/><circle cx="12" cy="12" r="5.8" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="1.4"/><path d="M12 8.5v7" stroke="rgba(0,0,0,.3)" stroke-width="1.6"/>',
  waves: '<path d="M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  music: '<path d="M9 17.5V6l10-2v11.5" stroke="currentColor" stroke-width="1.9" fill="none"/><circle cx="6.8" cy="17.5" r="2.6" fill="currentColor"/><circle cx="16.8" cy="15.5" r="2.6" fill="currentColor"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="m15.5 9.5 5 5M20.5 9.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" stroke="currentColor" stroke-width="2" fill="none"/>',
  refresh: '<path d="M19 12a7 7 0 1 1-2.1-5" stroke="currentColor" stroke-width="2.1" fill="none" stroke-linecap="round"/><path d="M19.5 3.5v5h-5" stroke="currentColor" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  close: '<path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  crown: '<path d="M3.5 18.5 2.8 7.5l5 4L12 4l4.2 7.5 5-4-.7 11z" fill="currentColor"/><path d="M4 18.5h16" stroke="rgba(0,0,0,.3)" stroke-width="1.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  warning: '<path d="M12 3 22 20H2z" fill="currentColor"/><path d="M12 9.5v5" stroke="rgba(0,0,0,.6)" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.3" r="1.2" fill="rgba(0,0,0,.6)"/>',
  skull: '<path d="M12 3a7.5 7.5 0 0 0-7.5 7.5c0 2.6 1.3 4.3 3 5.3V19h9v-3.2c1.7-1 3-2.7 3-5.3A7.5 7.5 0 0 0 12 3z" fill="currentColor"/><circle cx="9" cy="11" r="1.8" fill="rgba(0,0,0,.65)"/><circle cx="15" cy="11" r="1.8" fill="rgba(0,0,0,.65)"/>',
  flag: '<path d="M6 21V4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M6 4.5c4-2 7 2 12 0v8c-5 2-8-2-12 0z" fill="currentColor"/>',
  tree: '<path d="M12 2.5 6 11h3l-4 6h14l-4-6h3z" fill="currentColor"/><path d="M12 17v4.5" stroke="currentColor" stroke-width="2.2"/>',
  coins: '<ellipse cx="9" cy="15" rx="6" ry="3" fill="currentColor"/><ellipse cx="9" cy="12" rx="6" ry="3" fill="currentColor" opacity=".85"/><ellipse cx="15" cy="9" rx="6" ry="3" fill="currentColor"/>',
  bulb: '<path d="M12 2a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2zm-3 18h6v1a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1z" fill="currentColor"/>',
  spark: '<path d="m12 2 2 8 8 2-8 2-2 8-2-8-8-2 8-2z" fill="currentColor"/>',
  map: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/><path d="M9 4v13.5M15 6.5V20" stroke="currentColor" stroke-width="1.5"/>',
  arrowUp: '<path d="M12 19V6M6 11l6-6 6 6" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round"/>',
  // Tower type symbols (match BoonTag)
  flame: '<path d="M12 2.5c.8 3.4 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.6 1.3-4.2 2.6-5.4.2 1.8 1 2.9 2 3.4-.4-3.4.2-6.3.9-9z" fill="currentColor"/><path d="M12 13.5c1.4 1.2 2.4 2.3 2.4 3.9a2.4 2.4 0 0 1-4.8 0c0-1.3.9-2.4 2.4-3.9z" fill="rgba(0,0,0,.25)"/>',
  frost: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="m9.5 4 2.5 2.5L14.5 4M9.5 20l2.5-2.5 2.5 2.5" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  arcane: '<path d="M12 2.5 14.2 9.8 21.5 12l-7.3 2.2L12 21.5l-2.2-7.3L2.5 12l7.3-2.2z" fill="currentColor"/><circle cx="12" cy="12" r="2.2" fill="rgba(0,0,0,.35)"/>',
  iron: '<path d="M3 8h14.5c0 2.6 1.6 3.6 3.5 4v1.5H15l-1 2.5h2.5v3h-9v-3H10L9 13.5H6C4.3 13.5 3 11 3 8z" fill="currentColor"/>',
  wild: '<path d="M19.5 4.5C10 4.5 4.5 9 4.5 15.5c0 1.6.4 3 .9 4 1-4.6 4-8.3 8.6-10.5-3.7 2.6-6 6-7 10.2 1 .5 2.1.8 3.3.8 6.2 0 9.2-6.5 9.2-15.5z" fill="currentColor"/>',
  holy: '<ellipse cx="12" cy="5.5" rx="6" ry="2" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M12 9.5v12M7 13.5h10" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
} as const;

export type IconName = keyof typeof PATHS;

/** Returns an inline SVG icon element. */
export function icon(name: IconName, cls = ''): HTMLElement {
  const span = document.createElement('span');
  span.className = `ico${cls ? ` ${cls}` : ''}`;
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg viewBox="0 0 24 24" width="1em" height="1em">${PATHS[name]}</svg>`;
  return span;
}

/** A row of filled / empty stars. */
export function starRow(n: number, max = 3, cls = ''): HTMLElement {
  const wrap = document.createElement('span');
  wrap.className = `stars${cls ? ` ${cls}` : ''}`;
  wrap.setAttribute('aria-label', `${n} of ${max} stars`);
  for (let i = 0; i < max; i++) wrap.append(icon('star', i < n ? 'on' : 'off'));
  return wrap;
}
