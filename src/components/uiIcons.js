const svg = (inner, extraClass = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="ui-ico${extraClass ? ` ${extraClass}` : ''}" aria-hidden="true">${inner}</svg>`;

export const UI_ICONS = {
  play: svg(`<polygon points="7 4.5 19.5 12 7 19.5 7 4.5" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>`),
  pause: svg(`<rect x="6" y="4.5" width="4.2" height="15" rx="1.4" fill="currentColor" stroke="none"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4" fill="currentColor" stroke="none"/>`),
  save: svg(`<path d="M5 3.5h14a1.5 1.5 0 0 1 1.5 1.5v15.5l-8.5-4.8-8.5 4.8V5A1.5 1.5 0 0 1 5 3.5z"/><path d="M8.5 8.5h7"/>`),
  settings: svg(`<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>`),
  exit: svg(`<path d="M9 21H5.5A2.5 2.5 0 0 1 3 18.5v-13A2.5 2.5 0 0 1 5.5 3H9"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>`),
  globe: svg(`<circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a14.5 14.5 0 0 1 0 18M12 3a14.5 14.5 0 0 0 0 18"/>`),
  lock: svg(`<rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M7.5 10.5V7.5a4.5 4.5 0 0 1 9 0v3"/><circle cx="12" cy="15.5" r="1.2" fill="currentColor" stroke="none"/>`),
  crown: svg(`<path d="M3.5 18.5 5 8l4.5 4L12 5.5 14.5 12 19 8l1.5 10.5H3.5z"/><path d="M5 20.5h14"/>`),
  alert: svg(`<path d="M10.3 3.8 2.4 17.5A1.8 1.8 0 0 0 4 20.2h16a1.8 1.8 0 0 0 1.6-2.7L13.7 3.8a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.2"/><circle cx="12" cy="16.7" r="0.9" fill="currentColor" stroke="none"/>`),
  coin: svg(`<circle cx="12" cy="12" r="9"/><path d="M14.5 9.2c-.6-.7-1.4-1-2.5-1-1.6 0-2.6.8-2.6 2 0 1.2 1 1.7 2.6 2 1.7.3 2.7.9 2.7 2.2 0 1.3-1.2 2.1-2.8 2.1-1.2 0-2.2-.4-2.8-1.1"/><path d="M12 6.5v1.3M12 16.2v1.3"/>`),
  transfer: svg(`<rect x="2.5" y="5.5" width="19" height="13" rx="2.4"/><path d="M2.5 10h19"/><path d="M7 14.8h4.5"/><circle cx="16.5" cy="14.8" r="1.3" fill="currentColor" stroke="none"/>`),
  bell: svg(`<path d="M18 8.5a6 6 0 0 0-12 0c0 6.8-3 8.8-3 8.8h18s-3-2-3-8.8"/><path d="M13.7 20.8a2 2 0 0 1-3.4 0"/>`),
  swords: svg(`<path d="M14.5 17.5 4 7V4h3l10.5 10.5"/><path d="M13 19l6-6M16.5 16.5 20 20"/><path d="M9.5 17.5 20 7V4h-3L6.5 14.5"/><path d="M4 20l3.5-3.5"/>`),
  refresh: svg(`<path d="M20.5 11.5A8.5 8.5 0 1 0 18.4 17.5"/><path d="M20.5 4.5v7h-7"/>`),
  copy: svg(`<rect x="9" y="9" width="11.5" height="11.5" rx="2"/><path d="M5.5 15H4.8A1.8 1.8 0 0 1 3 13.2V4.8A1.8 1.8 0 0 1 4.8 3h8.4A1.8 1.8 0 0 1 15 4.8v.7"/>`),
  check: svg(`<path d="M5 12.5 9.8 17.2 19 8"/>`),
  trash: svg(`<path d="M4 6.5h16"/><path d="M9.5 6.5V4.2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2.3"/><path d="M6.5 6.5l1 13a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-13"/>`),
};

export function uiIcon(name, extraClass = '') {
  const base = UI_ICONS[name];
  if (!base) return '';
  if (!extraClass) return base;
  return base.replace('class="ui-ico"', `class="ui-ico ${extraClass}"`);
}
