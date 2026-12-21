// Moving pages in the Pages panel. The order of doc.pages is the order of the site's menu, and of the pages in each dropdown.
// where is 'before' or 'after' a page, 'into' a dropdown (at its end), 'start' of a dropdown, or 'end' of a group ('nav' or 'rest').
export function placePage(d, id, ref, where) {
  const p = d.pages.find((x) => x.id === id); if (!p || p.kind === 'item' || id === ref) return false;
  const r = d.pages.find((x) => x.id === ref), group = ref === 'nav' || ref === 'rest';
  if (!group && !r) return false;
  // Where it lands: in the menu or not, and in which dropdown.
  let nav, folder;
  if (group) { nav = ref === 'nav'; folder = ''; }
  else if (where === 'into' || where === 'start') { if (r.kind !== 'folder') return false; nav = true; folder = r.id; }
  else { nav = !!r.inNav; folder = r.folder || ''; }
  if (p.kind === 'folder') { if (!nav) return false; if (folder) { const f = d.pages.find((x) => x.id === folder); return placePage(d, id, f.id, 'after'); } }
  if (folder === id) return false;
  const list = d.pages.filter((x) => x !== p); let at;
  if (group) { const last = list.map((x, i) => [x, i]).filter(([x]) => x.kind !== 'item' && !!x.inNav === nav && (nav ? !x.folder : true)).pop(); at = last ? lastOfFolder(list, last[0], last[1]) + 1 : list.length; }
  else if (where === 'into') { const i = list.indexOf(r); at = lastOfFolder(list, r, i) + 1; }
  else if (where === 'start') at = list.indexOf(r) + 1;
  else if (where === 'before') at = list.indexOf(r);
  else { const i = list.indexOf(r); at = (r.kind === 'folder' ? lastOfFolder(list, r, i) : i) + 1; }
  list.splice(at, 0, p); d.pages.splice(0, d.pages.length, ...list);
  p.inNav = nav; if (folder) p.folder = folder; else delete p.folder;
  return true;
}
// The last page that belongs in a dropdown, or the dropdown itself when it is empty.
function lastOfFolder(list, f, i) { if (f.kind !== 'folder') return i; let k = i; list.forEach((x, j) => { if (x.folder === f.id && j > k) k = j; }); return k; }
// The rows of the Pages panel, in order, for moving with the keyboard.
export function pageRows(d) {
  const rows = [];
  for (const p of d.pages) if (p.inNav && !p.folder && p.kind !== 'item') { rows.push(p); if (p.kind === 'folder') for (const k of d.pages) if (k.folder === p.id) rows.push(k); }
  for (const p of d.pages) if (!p.inNav && !p.folder && p.kind !== 'item') rows.push(p);
  return rows;
}
