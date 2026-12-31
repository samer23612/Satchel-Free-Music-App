// Nobody reviews uploads before they appear, so music with these words in its title or artist name is left out.
export const BLOCKED = /\b(pedo|paedo|loli(ta)?\b|child ?porn|rape|rapist|nazi|hitler)/i;

// Cover addresses that can't be worked out from an id.
const art = new Map();
export const setArt = (id, url) => { if (url) art.set(id, url); };
export const artOf = (id) => art.get(id) || '';
export const artId = (t) => t?.artId || t?.albumId;
export const byLine = (t) => [t.artist, t.album].filter(Boolean).join(', ');
