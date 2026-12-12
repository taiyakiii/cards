// Cards: an offline home-screen "wallet" for QR codes and barcodes.
// Codes are read on the device (zxing-wasm, pdf.js), redrawn as SVG, and stored in IndexedDB.
// Nothing is sent anywhere: the only network requests are for this app's own files.

const VERSION = '4ba3846d87';
const $ = (sel) => document.querySelector(sel);
const COLORS = ['#0a66d8', '#1a7f37', '#c62828', '#8250df', '#bc4c00', '#1b7c83', '#9a6700', '#4b5563'];
const READ_FORMATS = ['QRCode', 'MicroQRCode', 'RMQRCode', 'Aztec', 'PDF417', 'DataMatrix', 'Code128',
  'Code39', 'Code93', 'Codabar', 'EAN13', 'EAN8', 'UPCA', 'UPCE', 'ITF'];
const FORMAT_NAMES = { QRCode: 'QR code', MicroQRCode: 'Micro QR', RMQRCode: 'rMQR', Aztec: 'Aztec',
  PDF417: 'PDF417', DataMatrix: 'Data Matrix', Code128: 'Code 128', Code39: 'Code 39', Code93: 'Code 93',
  Codabar: 'Codabar', EAN13: 'EAN-13', EAN8: 'EAN-8', UPCA: 'UPC-A', UPCE: 'UPC-E', ITF: 'ITF' };
const MAX_PDF_PAGES = 30;
const fmtName = (f) => FORMAT_NAMES[f] || f || 'Picture';
const appUrl = (p) => new URL(p, import.meta.url).href;

window.__errs = [];
window.addEventListener('error', (e) => window.__errs.push(String(e.message || e)));
window.addEventListener('unhandledrejection', (e) => window.__errs.push(String(e.reason?.message || e.reason)));
document.addEventListener('securitypolicyviolation', (e) => window.__errs.push(`CSP blocked ${e.blockedURI} (${e.violatedDirective})`));

// ---------- storage (IndexedDB) ----------
let dbPromise;
function db() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('qrcards', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('cards', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction('cards', mode);
    const result = fn(t.objectStore('cards'));
    t.oncomplete = () => resolve(result?.result ?? result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Storage aborted'));
  });
}
const allCards = async () => (await tx('readonly', (s) => s.getAll())).sort((a, b) => a.order - b.order);
const putCards = (cards) => tx('readwrite', (s) => { for (const c of cards) s.put(c); });
const deleteCard = (id) => tx('readwrite', (s) => s.delete(id));
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

// ---------- small helpers ----------
const SCREENS = ['list', 'busy', 'pick', 'nocode', 'details', 'view', 'edit', 'menu'];
function show(name) {
  for (const s of SCREENS) $('#s-' + s).hidden = s !== name;
  window.scrollTo(0, 0);
}
let toastTimer;
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
function busy(text) { $('#busyText').textContent = text; show('busy'); return nextFrame(); }

const urls = new Set();   // blob: URLs to release when leaving a screen
function svgUrl(svg) {
  const u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  urls.add(u); return u;
}
function releaseUrls() { for (const u of urls) URL.revokeObjectURL(u); urls.clear(); }
const cardSrc = (c) => (c.kind === 'image' ? c.image : svgUrl(c.svg));

function toB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function eqBytes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function colorPicker(fieldset, selected, onPick) {
  fieldset.querySelectorAll('.swatch').forEach((b) => b.remove());
  for (const c of COLORS) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'swatch'; b.style.background = c;
    b.setAttribute('role', 'radio'); b.setAttribute('aria-label', 'Colour ' + c);
    b.setAttribute('aria-checked', String(c === selected));
    b.addEventListener('click', () => {
      fieldset.querySelectorAll('.swatch').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      onPick(c);
    });
    fieldset.append(b);
  }
}

// zxing's SVG has a fixed width/height but no viewBox; without one, Safari won't scale it to fit.
function normalizeSvg(svg) {
  const s = svg.replace(/^\s*<\?xml[^>]*>\s*/, '').replace(/^\s*<!DOCTYPE[^>]*>\s*/i, '');
  const m = s.match(/^<svg\b([^>]*)>/);
  if (!m) return null;
  let attrs = m[1];
  const w = parseFloat((attrs.match(/\swidth="([\d.]+)/) || [])[1]);
  const h = parseFloat((attrs.match(/\sheight="([\d.]+)/) || [])[1]);
  if (!/\sviewBox=/.test(attrs)) {
    if (!(w > 0 && h > 0)) return null;
    attrs += ` viewBox="0 0 ${w} ${h}"`;
  }
  if (!/shape-rendering=/.test(attrs)) attrs += ' shape-rendering="crispEdges"';
  return '<svg' + attrs + '>' + s.slice(m[0].length);
}

// ---------- libraries (loaded on first use, then served from the offline cache) ----------
let zxingPromise, pdfjsPromise;
function zxing() {
  zxingPromise ??= import('./vendor/zxing/full/index.js').then(async (zx) => {
    await zx.prepareZXingModule({
      overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? appUrl('./vendor/zxing/zxing_full.wasm') : prefix + path) },
      fireImmediately: true,
    });
    return zx;
  });
  zxingPromise.catch(() => { zxingPromise = null; });
  return zxingPromise;
}
function pdfjs() {
  pdfjsPromise ??= import('./vendor/pdfjs/pdf.min.mjs').then((lib) => {
    lib.GlobalWorkerOptions.workerSrc = appUrl('./vendor/pdfjs/pdf.worker.min.mjs');
    return lib;
  });
  pdfjsPromise.catch(() => { pdfjsPromise = null; });
  return pdfjsPromise;
}

// ---------- turning a file into page images ----------
const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  return [c, ctx];
}

async function imagePage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    try { await img.decode(); } catch { throw new Error("That file isn't a picture or PDF I can open."); }
    // Stay inside iOS canvas limits (about 16.7 million pixels).
    const w = img.naturalWidth, h = img.naturalHeight;
    const s = Math.min(1, 4096 / Math.max(w, h), Math.sqrt(16e6 / (w * h)));
    const [c, ctx] = makeCanvas(w * s, h * s);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

async function* pdfPages(file) {
  const lib = await pdfjs();
  const task = lib.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false, enableXfa: false, wasmUrl: appUrl('./vendor/pdfjs/wasm/'),
  });
  let doc;
  try {
    doc = await task.promise;
  } catch (e) {
    task.destroy();
    if (e?.name === 'PasswordException') throw new Error('This PDF is password-protected. Take a screenshot of the code instead.');
    throw new Error("I couldn't open that PDF.");
  }
  try {
    const n = Math.min(doc.numPages, MAX_PDF_PAGES);
    for (let i = 1; i <= n; i++) {
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(3000 / Math.max(base.width, base.height), 6);
      const vp = page.getViewport({ scale });
      const [c, ctx] = makeCanvas(vp.width, vp.height);
      await page.render({ canvasContext: ctx, viewport: vp, background: '#ffffff' }).promise;
      page.cleanup();
      yield { canvas: c, page: i, pages: n, total: doc.numPages };
    }
  } finally { await task.destroy(); }
}

// Crop the area around a found code from the source image (used if it can't be redrawn exactly).
function cropAround(canvas, pos) {
  const pts = [pos.topLeft, pos.topRight, pos.bottomRight, pos.bottomLeft];
  let x0 = Math.min(...pts.map((p) => p.x)), x1 = Math.max(...pts.map((p) => p.x));
  let y0 = Math.min(...pts.map((p) => p.y)), y1 = Math.max(...pts.map((p) => p.y));
  const m = Math.max(16, 0.15 * Math.max(x1 - x0, y1 - y0));
  x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m);
  x1 = Math.min(canvas.width, x1 + m); y1 = Math.min(canvas.height, y1 + m);
  return scaledPng(canvas, x0, y0, x1 - x0, y1 - y0, 1200);
}
function scaledPng(src, x, y, w, h, maxSide) {
  const s = Math.min(1, maxSide / Math.max(w, h));
  const [c, ctx] = makeCanvas(w * s, h * s);
  ctx.imageSmoothingEnabled = s < 1;
  ctx.drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

// ---------- reading and redrawing codes ----------
const READ_OPTS = { formats: READ_FORMATS, tryHarder: true, tryRotate: true, tryInvert: true, tryDownscale: true, maxNumberOfSymbols: 12 };

// Redraw a code from its decoded content, then read the drawing back to prove it says the same thing.
async function redraw(zx, r) {
  const want = r.bytes;
  const textIsUtf8 = eqBytes(new TextEncoder().encode(r.text), want);
  const inputs = [];
  if (textIsUtf8 || r.contentType === 'Text') inputs.push({ mode: 'text', value: r.text });
  inputs.push({ mode: 'bytes', value: want });
  if (!inputs.some((i) => i.mode === 'text')) inputs.push({ mode: 'text', value: r.text });
  const optionSets = /^QRCode/.test(r.format) && /^[LMQH]$/.test(r.ecLevel) ? ['ecLevel=' + r.ecLevel, ''] : [''];
  let textMatch = null;
  for (const input of inputs) {
    for (const options of optionSets) {
      let w;
      try { w = await zx.writeBarcode(input.value, { format: r.format, options, scale: 4 }); } catch { continue; }
      if (w.error || !w.image || !w.svg) continue;
      const back = (await zx.readBarcodes(w.image, { formats: [r.format], tryHarder: true, maxNumberOfSymbols: 1 })).find((b) => b.isValid);
      if (!back) continue;
      const svg = normalizeSvg(w.svg);
      if (!svg) continue;
      if (eqBytes(back.bytes, want)) return { exact: true, mode: input.mode, options, svg };
      if (!textMatch && back.text === r.text) textMatch = { exact: false, mode: input.mode, options, svg };
    }
  }
  return textMatch;   // same text, different raw bytes: fine for normal scanners, or null if nothing matched
}

// Returns { found: [candidate...], fallback: dataURL of first page/picture, skippedPages }
async function scanFile(file) {
  const zx = await zxing();
  const found = [];
  let fallback = null, skippedPages = 0;
  const seen = new Set();
  const handle = async (canvas, page) => {
    if (!fallback) fallback = scaledPng(canvas, 0, 0, canvas.width, canvas.height, 1600);
    const img = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height);
    const results = await zx.readBarcodes(img, READ_OPTS);
    for (const r of results) {
      if (!r.isValid) continue;
      const bytes = new Uint8Array(r.bytes);
      const key = r.format + ':' + toB64(bytes);
      if (seen.has(key)) continue;
      seen.add(key);
      const res = { format: r.format, text: r.text, bytes, contentType: r.contentType, ecLevel: r.ecLevel };
      found.push({ ...res, page, crop: cropAround(canvas, r.position), redrawn: await redraw(zx, res) });
    }
    canvas.width = canvas.height = 0;   // free memory early (matters on phones)
  };
  if (isPdf(file)) {
    for await (const p of pdfPages(file)) {
      await busy(p.pages > 1 ? `Looking for codes… page ${p.page} of ${p.pages}` : 'Looking for codes…');
      await handle(p.canvas, p.pages > 1 ? p.page : 0);
      skippedPages = p.total - p.pages;
    }
  } else {
    await busy('Looking for codes…');
    await handle(await imagePage(file), 0);
  }
  return { found, fallback, skippedPages };
}

// ---------- list ----------
let cards = [];
async function renderList() {
  releaseUrls();
  cards = await allCards();
  const ul = $('#list');
  ul.replaceChildren();
  for (const c of cards) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.className = 'tile'; b.style.background = c.color;
    const name = document.createElement('span'); name.className = 'name'; name.textContent = c.name;
    const note = document.createElement('span'); note.className = 'note'; note.textContent = c.note || '';
    const kind = document.createElement('span'); kind.className = 'kind'; kind.textContent = c.kind === 'image' ? 'Picture' : fmtName(c.format);
    b.append(name, note, kind);
    b.addEventListener('click', () => openCard(c.id));
    li.append(b); ul.append(li);
  }
  $('#empty').hidden = cards.length > 0;
  show('list');
}

// ---------- adding ----------
let scan = null;        // { found, fallback, added:Set, fileName }
let draft = null;       // card being created

$('#addBtn').addEventListener('click', () => { $('#fileInput').value = ''; $('#fileInput').click(); });
$('#nocodeRetry').addEventListener('click', () => { $('#fileInput').value = ''; $('#fileInput').click(); });
$('#fileInput').addEventListener('change', async () => {
  const file = $('#fileInput').files[0];
  if (!file) return;
  try {
    await busy('Reading…');
    const res = await scanFile(file);
    scan = { ...res, added: new Set(), fileName: file.name || '' };
    if (res.skippedPages) toast(`Only the first ${MAX_PDF_PAGES} pages were checked.`);
    if (!res.found.length) return showNoCode();
    if (res.found.length === 1) return startDetails(0);
    showPicker();
  } catch (e) {
    console.error(e);
    toast(e?.message && !/wasm|module|import/i.test(e.message) ? e.message : 'Something went wrong reading that file.', 4000);
    renderList();
  } finally {
    window.__scans = (window.__scans || 0) + 1;   // lets the automated test know a file has been handled
  }
});

function showNoCode() {
  $('#nocodeImg').src = scan.fallback;
  show('nocode');
}
$('#nocodeCancel').addEventListener('click', () => renderList());
$('#nocodeSave').addEventListener('click', () => {
  draft = baseDraft(); draft.kind = 'image'; draft.image = scan.fallback;
  openDetails(null);
});

function showPicker() {
  releaseUrls();
  const ul = $('#pickList');
  ul.replaceChildren();
  $('#pickHint').textContent = `This file has ${scan.found.length} codes. Tap each one you want to keep as a card.`;
  scan.found.forEach((f, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.className = 'pick' + (scan.added.has(i) ? ' added' : '');
    const img = document.createElement('img');
    img.alt = ''; img.src = f.redrawn ? svgUrl(f.redrawn.svg) : f.crop;
    const meta = document.createElement('span'); meta.className = 'meta';
    const t = document.createElement('b'); t.textContent = fmtName(f.format) + (f.page ? ` · page ${f.page}` : '');
    const s = document.createElement('span'); s.textContent = f.text || `${f.bytes.length} bytes of data`;
    meta.append(t, s);
    b.append(img, meta);
    if (scan.added.has(i)) { const badge = document.createElement('span'); badge.className = 'badge'; badge.textContent = 'Added'; b.append(badge); }
    b.addEventListener('click', () => startDetails(i));
    li.append(b); ul.append(li);
  });
  show('pick');
}
$('#pickDone').addEventListener('click', () => { scan = null; renderList(); });

function baseDraft() {
  return { id: newId(), name: '', note: '', color: COLORS[cards.length % COLORS.length], created: Date.now() };
}
function guessName() {
  const n = scan.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return /^(img|image|screenshot|scan|photo|file|document|download|untitled|e?ticket)?[\s\d.]*$/i.test(n) || n.length > 40 ? '' : n;
}

function startDetails(index) {
  const f = scan.found[index];
  draft = baseDraft();
  draft.format = f.format; draft.text = f.text; draft.bytes = toB64(f.bytes);
  draft._crop = f.crop; draft._redrawn = f.redrawn;
  if (f.redrawn) Object.assign(draft, { kind: 'code', svg: f.redrawn.svg, mode: f.redrawn.mode, options: f.redrawn.options });
  else Object.assign(draft, { kind: 'image', image: f.crop });
  openDetails(index);
}

let detailsIndex = null;
function openDetails(index) {
  detailsIndex = index;
  releaseUrls();
  const r = draft._redrawn;
  const st = $('#detailsStatus');
  $('#detailsOrigWrap').hidden = !r;
  $('#detailsOrig').checked = false;
  if (draft.kind === 'image' && !draft.format) {
    st.className = 'status warn'; st.textContent = 'This card will show the picture exactly as you picked it.';
  } else if (!r) {
    st.className = 'status warn';
    st.textContent = `Found a ${fmtName(draft.format)}, but couldn't redraw it exactly, so the card will show the original picture of it.`;
  } else {
    st.className = 'status ok';
    st.textContent = r.exact
      ? `✓ ${fmtName(draft.format)} redrawn and checked: it reads back exactly the same.`
      : `✓ ${fmtName(draft.format)} redrawn and checked: it reads back as the same text.`;
  }
  $('#detailsImg').src = draft.kind === 'image' ? draft.image : svgUrl(draft.svg);
  $('#detailsImg').classList.toggle('photo', draft.kind === 'image');
  $('#detailsName').value = scan && index !== null && scan.found.length === 1 ? guessName() : '';
  $('#detailsNote').value = '';
  colorPicker($('#detailsColors'), draft.color, (c) => { draft.color = c; });
  show('details');
}
$('#detailsOrig').addEventListener('change', () => {
  const useOrig = $('#detailsOrig').checked;
  draft.kind = useOrig ? 'image' : 'code';
  if (useOrig) draft.image = draft._crop; else delete draft.image;
  $('#detailsImg').src = useOrig ? draft._crop : svgUrl(draft.svg);
});
$('#detailsForm').addEventListener('submit', (e) => { e.preventDefault(); $('#detailsSave').click(); });
$('#detailsCancel').addEventListener('click', () => afterDetails());
$('#detailsSave').addEventListener('click', async () => {
  const card = { ...draft };
  for (const k of Object.keys(card)) if (k.startsWith('_')) delete card[k];
  if (card.kind === 'image') delete card.svg;
  card.name = $('#detailsName').value.trim() || (card.format ? fmtName(card.format) : 'Card');
  card.note = $('#detailsNote').value.trim();
  card.order = (cards.length ? Math.min(...cards.map((c) => c.order)) : 0) - 1;   // new cards go on top
  try {
    await putCards([card]);
  } catch (e) {
    console.error(e); toast("Couldn't save the card: the phone's storage refused it.", 4000); return;
  }
  cards = await allCards();
  if (scan && detailsIndex !== null) scan.added.add(detailsIndex);
  toast('Card saved');
  afterDetails();
});
function afterDetails() {
  draft = null;
  if (scan && scan.found.length > 1) showPicker();
  else { scan = null; renderList(); }
}

// ---------- viewing ----------
let current = null, wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen');
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* not supported or refused: the card still shows */ }
}
document.addEventListener('visibilitychange', () => { if (current && !$('#s-view').hidden && document.visibilityState === 'visible') keepAwake(true); });

function openCard(id) {
  current = cards.find((c) => c.id === id);
  if (!current) return;
  releaseUrls();
  $('#s-view').style.setProperty('--card', current.color);
  $('#viewName').textContent = current.name;
  $('#viewNote').textContent = current.note || '';
  $('#viewNote').hidden = !current.note;
  const img = $('#viewImg');
  img.src = cardSrc(current);
  img.alt = current.kind === 'image' ? 'Picture of the code' : fmtName(current.format);
  img.classList.toggle('photo', current.kind === 'image');
  $('#viewText').hidden = true;
  $('#viewText').textContent = current.text || '';
  $('#viewTextBtn').hidden = !current.text;
  $('#viewTextBtn').textContent = 'Show text';
  show('view');
  keepAwake(true);
}
$('#viewDone').addEventListener('click', () => { keepAwake(false); current = null; renderList(); });
$('#viewTextBtn').addEventListener('click', () => {
  const t = $('#viewText'); t.hidden = !t.hidden;
  $('#viewTextBtn').textContent = t.hidden ? 'Show text' : 'Hide text';
});

// ---------- editing ----------
let editColor = null;
$('#viewEdit').addEventListener('click', () => {
  keepAwake(false);
  $('#editName').value = current.name;
  $('#editNote').value = current.note || '';
  editColor = current.color;
  colorPicker($('#editColors'), editColor, (c) => { editColor = c; });
  const created = new Date(current.created).toLocaleDateString();
  $('#editInfo').textContent = current.kind === 'image'
    ? `Shows a picture. Added ${created}.`
    : `${fmtName(current.format)}, ${current.text.length} characters. Added ${created}.`;
  updateMoveButtons();
  show('edit');
});
function updateMoveButtons() {
  const i = cards.findIndex((c) => c.id === current.id);
  $('#editUp').disabled = i <= 0;
  $('#editDown').disabled = i < 0 || i >= cards.length - 1;
}
async function move(delta) {
  const i = cards.findIndex((c) => c.id === current.id), j = i + delta;
  if (i < 0 || j < 0 || j >= cards.length) return;
  [cards[i], cards[j]] = [cards[j], cards[i]];
  cards.forEach((c, k) => { c.order = k; });
  await putCards(cards);
  updateMoveButtons();
  toast(delta < 0 ? 'Moved up' : 'Moved down', 1200);
}
$('#editUp').addEventListener('click', () => move(-1));
$('#editDown').addEventListener('click', () => move(1));
$('#editForm').addEventListener('submit', (e) => { e.preventDefault(); $('#editSave').click(); });
$('#editCancel').addEventListener('click', () => openCard(current.id));
$('#editSave').addEventListener('click', async () => {
  current.name = $('#editName').value.trim() || current.name;
  current.note = $('#editNote').value.trim();
  current.color = editColor;
  await putCards([current]);
  cards = await allCards();
  openCard(current.id);
});
$('#editDelete').addEventListener('click', async () => {
  if (!confirm(`Delete "${current.name}"? This can't be undone.`)) return;
  await deleteCard(current.id);
  current = null;
  toast('Card deleted');
  renderList();
});

// ---------- menu, backup, restore ----------
$('#menuBtn').addEventListener('click', async () => {
  $('#versionLine').textContent = `Version ${VERSION} · ${cards.length} card${cards.length === 1 ? '' : 's'} on this phone`;
  show('menu');
});
$('#menuClose').addEventListener('click', () => renderList());

$('#backupBtn').addEventListener('click', async () => {
  const all = await allCards();
  if (!all.length) return toast('There are no cards to back up yet.');
  const json = JSON.stringify({ app: 'qrcards', version: 1, exported: new Date().toISOString(), cards: all });
  const name = `cards-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([json], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name;
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
});

$('#restoreBtn').addEventListener('click', () => { $('#restoreInput').value = ''; $('#restoreInput').click(); });
$('#restoreInput').addEventListener('change', async () => {
  const file = $('#restoreInput').files[0];
  if (!file) return;
  try { await restore(file); } finally {
    window.__restores = (window.__restores || 0) + 1;   // for the automated test
  }
});
async function restore(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { return toast("That file isn't a Cards backup.", 4000); }
  if (data?.app !== 'qrcards' || !Array.isArray(data.cards)) return toast("That file isn't a Cards backup.", 4000);
  const have = new Set(cards.map((c) => c.id));
  let order = cards.length ? Math.max(...cards.map((c) => c.order)) + 1 : 0;
  const add = [];
  let bad = 0;
  for (const raw of data.cards) {
    const c = cleanCard(raw);
    if (!c) { bad++; continue; }
    if (have.has(c.id)) continue;
    c.order = order++; add.push(c); have.add(c.id);
  }
  if (add.length) await putCards(add);
  await renderList();
  toast(`Restored ${add.length} card${add.length === 1 ? '' : 's'}` +
    (data.cards.length - add.length - bad ? `, skipped ${data.cards.length - add.length - bad} already here` : '') +
    (bad ? `, ${bad} unreadable` : '') + '.', 4000);
}

// Backups are just files: accept only well-formed cards with safe values.
function cleanCard(c) {
  if (!c || typeof c !== 'object') return null;
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  const out = {
    id: typeof c.id === 'string' && /^[\w-]{6,64}$/.test(c.id) ? c.id : newId(),
    name: str(c.name, 80) || 'Card', note: str(c.note, 200),
    color: COLORS.includes(c.color) ? c.color : COLORS[0],
    created: Number.isFinite(c.created) ? c.created : Date.now(),
    kind: c.kind === 'image' ? 'image' : 'code',
    format: str(c.format, 40), text: str(c.text, 100000), bytes: str(c.bytes, 200000),
    mode: c.mode === 'bytes' ? 'bytes' : 'text', options: str(c.options, 40),
  };
  if (out.kind === 'code') {
    out.svg = typeof c.svg === 'string' && c.svg.length < 3e6 ? normalizeSvg(c.svg) : null;
    if (!out.svg) return null;
  } else {
    if (typeof c.image !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(c.image) || c.image.length > 2e7) return null;
    out.image = c.image;
  }
  return out;
}

// ---------- start ----------
const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (ios && !standalone && !localStorage.getItem('qrcards.tipDone')) $('#installTip').hidden = false;
$('#installTipClose').addEventListener('click', () => { localStorage.setItem('qrcards.tipDone', '1'); $('#installTip').hidden = true; });

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((e) => console.warn('Offline cache not available:', e));
}
navigator.storage?.persist?.().catch(() => {});
renderList().then(() => { document.body.dataset.ready = '1'; }).catch((e) => { console.error(e); toast("This browser won't let the app store cards (private browsing?).", 6000); });
