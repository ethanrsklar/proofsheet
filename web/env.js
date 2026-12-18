// LOCAL is true in the browser-only version that runs on static hosts such as GitHub Pages.
export const LOCAL = !!globalThis.document?.documentElement.hasAttribute('data-local');
globalThis.PROOFSHEET_LOCAL = LOCAL;
export const BASE = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
// Object URL -> Blob, for files kept in this browser.
export const BLOBS = new Map();
