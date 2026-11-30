// Own profile photo from the gallery — same rules as Q Spot 4D:
// any size can be picked; the phone crops it to a square and squeezes it under 100 KB.
// A player can set a photo 3 times in total. Going back to a sticker does not use a change.
// 3 reports hide a photo for everyone (back to the sticker).
// Kept on this phone and in the player's profile online (users/{uid}.photo, under 100 KB), so everyone sees it.
import { photoOfUser, setPhotoCloud } from './store.js';
export const PHOTO_MAX_CHANGES = 3;
export const PHOTO_HIDE_AT = 3;
const MAX_BYTES = 100 * 1024;
const KEY = 'nk_photo';
const bump = () => window.dispatchEvent(new Event('nk-social'));
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };

export const photoOf = (uid) => { if (uid !== 'me') return photoOfUser(uid); const p = read(); return p.url && (p.reports || 0) < PHOTO_HIDE_AT ? p.url : photoOfUser('me'); };
export const photoChangesLeft = () => PHOTO_MAX_CHANGES - (read().edits || 0);

function loadImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
    img.src = url;
  });
}
const toBlob = (c, q) => new Promise((r) => c.toBlob(r, 'image/jpeg', q));
const toData = (b) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });

// centre square crop, then smaller size / lower quality until it is under 100 KB
export async function compressPhoto(file) {
  const img = await loadImage(file);
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = (img.naturalWidth - side) / 2; const sy = (img.naturalHeight - side) / 2;
  for (const size of [320, 256, 192]) {
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    for (const q of [0.85, 0.75, 0.65, 0.55]) { const b = await toBlob(c, q); if (b && b.size <= MAX_BYTES) return b; }
  }
  throw new Error('too big');
}
export async function setPhoto(file) {
  if (photoChangesLeft() <= 0) return { error: 'You have used all 3 photo changes.' };
  let blob;
  try { blob = await compressPhoto(file); } catch (e) { return { error: 'This picture could not be used. Try another one.' }; }
  const p = read();
  const url = await toData(blob);
  try { localStorage.setItem(KEY, JSON.stringify({ url, edits: (p.edits || 0) + 1, reports: 0 })); } catch (e) { return { error: 'Could not save the photo. Try a smaller picture.' }; }
  setPhotoCloud(url);
  bump(); return { ok: true };
}
export function removePhoto() { const p = read(); localStorage.setItem(KEY, JSON.stringify({ edits: p.edits || 0 })); setPhotoCloud(''); bump(); return { ok: true }; }
