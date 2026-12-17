// Cards: an offline home-screen "wallet" for QR codes and barcodes.
// Codes are read on the device (zxing-wasm, pdf.js), redrawn as SVG, and stored in IndexedDB.
// Nothing is sent anywhere: the only network requests are for this app's own files.

import { extractInfo, isExpired, expiresAt, whenToDate, joinWhen, segments, isPromoCode } from './extract.js';

const VERSION = '88fe2fa989';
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
const MDY = (navigator.language || 'en-US').toLowerCase().startsWith('en-us');   // 01/05 = Jan 5 in the US
const fmtTime = (hhmm) => new Date(`2000-01-01T${hhmm}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function fmtWhen(when) {
  const d = whenToDate(when);
  if (!d) return '';
  const day = d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short',
    ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
  return when.includes('T') ? `${day}, ${fmtTime(when.slice(11))}` : day;
}
const fmtDay = (t) => new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });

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
const SCREENS = ['list', 'expired', 'busy', 'pick', 'nocode', 'details', 'view', 'edit', 'menu'];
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

// On-device text recognition (Tesseract), used to read seat/time/reference off screenshots.
let tessPromise;
async function ocrWorker() {
  tessPromise ??= import('./vendor/tesseract/tesseract.esm.min.js').then((m) => m.default || m);
  tessPromise.catch(() => { tessPromise = null; });
  const T = await tessPromise;
  return T.createWorker('eng', 1, {
    workerPath: appUrl('./vendor/tesseract/worker.min.js'),
    corePath: appUrl('./vendor/tesseract/tesseract-core-simd-lstm.js'),
    langPath: appUrl('./vendor/tesseract/lang'),
    gzip: true, cacheMethod: 'none', workerBlobURL: false,
  });
}
// Returns the words it can read, with their positions on the canvas: [{ text, x0, y0, x1, y1 }].
async function ocr(state, canvas) {
  try {
    state.worker ??= await ocrWorker();
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    const { data } = await state.worker.recognize(blob, {}, { text: true, blocks: true });
    const boxes = [];
    for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) {
      for (const w of l.words || []) if (w.confidence >= 35 && w.text.trim()) boxes.push({ text: w.text, ...w.bbox });
    }
    // Older output shapes: fall back to plain lines of text
    if (!boxes.length && data.text) data.text.split('\n').forEach((t, i) => boxes.push({ text: t, x0: 0, x1: 1000, y0: i * 20, y1: i * 20 + 16 }));
    return boxes;
  } catch (e) {
    console.warn('Text recognition unavailable:', e);
    return [];
  }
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
      const boxes = [];
      try {
        for (const t of (await page.getTextContent()).items) {
          if (!t.str || !t.str.trim()) continue;
          const m = lib.Util.transform(vp.transform, t.transform);
          const h = Math.hypot(m[2], m[3]), w = t.width * scale;
          if (h > 0) boxes.push({ text: t.str, x0: m[4], x1: m[4] + w, y0: m[5] - h, y1: m[5] });
        }
      } catch { /* no text layer */ }
      page.cleanup();
      yield { canvas: c, boxes, page: i, pages: n, total: doc.numPages };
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

// Returns { found: [candidate...], fallback, fallbackInfo, skippedPages }.
// Each candidate carries `info` (details read from the ticket, see extract.js) and `promo`
// (looks like a "download our app" code rather than the ticket).
async function scanFile(file) {
  const zx = await zxing();
  const found = [];
  let fallback = null, fallbackInfo = null, skippedPages = 0;
  const seen = new Set();
  const ocrState = {};
  const infoOpts = { mdy: MDY, fmtTime };
  const handle = async (canvas, page, pdfBoxes, label) => {
    if (!fallback) fallback = scaledPng(canvas, 0, 0, canvas.width, canvas.height, 1600);
    const img = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height);
    const results = (await zx.readBarcodes(img, READ_OPTS)).filter((r) => r.isValid);
    // Text on the page: the PDF's own text if it has any, otherwise read it from the image.
    let boxes = pdfBoxes || [];
    if (boxes.map((b) => b.text).join('').replace(/\s/g, '').length < 20 && (results.length || page <= 1)) {
      await busy(`Reading the text on the ticket…${label}`);
      boxes = await ocr(ocrState, canvas);
    }
    const segs = segments(boxes);
    window.__pages?.push({ page, codes: results.map((r) => r.format + ' ' + r.text.slice(0, 40)), segs: segs.map((g) => `${Math.round(g.x0)},${Math.round(g.y0)},${Math.round(g.h)} ${g.text}`) });
    for (const r of results) {
      const bytes = new Uint8Array(r.bytes);
      const pts = [r.position.topLeft, r.position.topRight, r.position.bottomRight, r.position.bottomLeft];
      const box = { x0: Math.min(...pts.map((q) => q.x)), x1: Math.max(...pts.map((q) => q.x)),
        y0: Math.min(...pts.map((q) => q.y)), y1: Math.max(...pts.map((q) => q.y)) };
      const promo = isPromoCode(box, segs, r.text);
      const info = extractInfo({ boxes, height: canvas.height, code: box }, promo ? '' : r.text, infoOpts);
      // The same code can be printed on several pages for different trips (one booking link for an
      // outbound and a return ticket): keep it once per distinct set of details. Promo codes: once.
      const key = r.format + ':' + toB64(bytes) + (promo ? '' : `|${info.name}|${info.date}|${info.time}|${info.note}`);
      if (seen.has(key)) continue;
      seen.add(key);
      const res = { format: r.format, text: r.text, bytes, contentType: r.contentType, ecLevel: r.ecLevel };
      found.push({ ...res, page, promo, info, crop: cropAround(canvas, r.position), redrawn: await redraw(zx, res) });
    }
    if (!fallbackInfo) fallbackInfo = extractInfo({ boxes, height: canvas.height }, '', infoOpts);
    canvas.width = canvas.height = 0;   // free memory early (matters on phones)
  };
  try {
    if (isPdf(file)) {
      for await (const p of pdfPages(file)) {
        const label = p.pages > 1 ? ` page ${p.page} of ${p.pages}` : '';
        await busy(`Looking for codes…${label}`);
        await handle(p.canvas, p.pages > 1 ? p.page : 0, p.boxes, label);
        skippedPages = p.total - p.pages;
      }
    } else {
      await busy('Looking for codes…');
      await handle(await imagePage(file), 0, [], '');
    }
  } finally {
    ocrState.worker?.terminate().catch(() => {});
  }
  found.sort((a, b) => a.promo - b.promo);   // tickets first, app/website codes last (stable otherwise)
  return { found, fallback, fallbackInfo, skippedPages };
}

// ---------- list ----------
let cards = [];
const activeCards = () => cards.filter((c) => !isExpired(c));
const expiredCards = () => cards.filter((c) => isExpired(c))
  .sort((a, b) => (b.expired || expiresAt(b.when) || 0) - (a.expired || expiresAt(a.when) || 0));
let listScreen = 'list';   // which list "Done" returns to

function tile(c, expired) {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.className = 'tile' + (expired ? ' expired' : ''); b.style.background = c.color;
  const name = document.createElement('span'); name.className = 'name'; name.textContent = c.name;
  const note = document.createElement('span'); note.className = 'note'; note.textContent = c.note || '';
  const when = document.createElement('span'); when.className = 'when';
  when.textContent = expired
    ? (c.expired ? `Moved to Expired ${fmtDay(c.expired)}` : `Expired ${fmtDay(expiresAt(c.when))}`) + (c.when ? ` · was ${fmtWhen(c.when)}` : '')
    : fmtWhen(c.when);
  const kind = document.createElement('span'); kind.className = 'kind'; kind.textContent = c.kind === 'image' ? 'Picture' : fmtName(c.format);
  b.append(name, note, when, kind);
  b.addEventListener('click', () => openCard(c.id));
  li.append(b);
  return li;
}

async function renderList() {
  releaseUrls();
  cards = await allCards();
  const active = activeCards(), expired = expiredCards();
  $('#list').replaceChildren(...active.map((c) => tile(c, false)));
  $('#empty').hidden = active.length > 0;
  $('#emptyTitle').textContent = expired.length ? 'No active cards' : 'No cards yet';
  $('#expiredBtn').hidden = !expired.length;
  $('#expiredBtn').textContent = `Expired (${expired.length}) ›`;
  listScreen = 'list';
  show('list');
}
async function renderExpired() {
  releaseUrls();
  cards = await allCards();
  const expired = expiredCards();
  if (!expired.length) return renderList();
  $('#expiredList').replaceChildren(...expired.map((c) => tile(c, true)));
  listScreen = 'expired';
  show('expired');
}
$('#expiredBtn').addEventListener('click', () => renderExpired());
$('#expiredBack').addEventListener('click', () => renderList());
$('#expiredClear').addEventListener('click', async () => {
  const expired = expiredCards();
  if (!confirm(`Delete all ${expired.length} expired card${expired.length === 1 ? '' : 's'}? This can't be undone.`)) return;
  await tx('readwrite', (st) => { for (const c of expired) st.delete(c.id); });
  toast('Expired cards deleted');
  renderList();
});
const backToList = () => (listScreen === 'expired' ? renderExpired() : renderList());
// Cards expire while the app sits in the background: refresh the lists when it comes back.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (!$('#s-list').hidden) renderList();
  else if (!$('#s-expired').hidden) renderExpired();
});

// ---------- adding ----------
let scan = null;        // { found, fallback, fallbackInfo, added:Set, fileName }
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
    nameCandidates();
    if (res.skippedPages) toast(`Only the first ${MAX_PDF_PAGES} pages were checked.`);
    if (!res.found.length) return showNoCode();
    const tickets = res.found.filter((f) => !f.promo);
    if (res.found.length === 1) return startDetails(0);
    if (tickets.length === 1) {
      const others = res.found.length - 1;
      toast(`Skipped ${others} other code${others === 1 ? '' : 's'} that link${others === 1 ? 's' : ''} to an app or website.`, 4000);
      scan.found = tickets;
      nameCandidates();
      return startDetails(0);
    }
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
  draft = baseDraft(); draft.kind = 'image'; draft.image = scan.fallback; draft._info = scan.fallbackInfo;
  const fi = scan.fallbackInfo || {};
  draft._name = fi.name || guessName() || (fi.date ? `Ticket · ${fmtDay(fi.date + 'T12:00')}` : 'Picture');
  openDetails(null);
});

function showPicker() {
  releaseUrls();
  const ul = $('#pickList');
  ul.replaceChildren();
  const others = scan.found.filter((f) => f.promo).length;
  $('#pickHint').textContent = `This file has ${scan.found.length} codes. Tap each one you want to keep as a card.` +
    (others ? ` The last ${others === 1 ? "one links to an app or website, so it's probably not a ticket." : others + " link to an app or website, so they're probably not tickets."}` : '');
  scan.found.forEach((f, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.className = 'pick' + (scan.added.has(i) ? ' added' : '') + (f.promo ? ' other' : '');
    const img = document.createElement('img');
    img.alt = ''; img.src = f.redrawn ? svgUrl(f.redrawn.svg) : f.crop;
    const meta = document.createElement('span'); meta.className = 'meta';
    const t = document.createElement('b'); t.textContent = scan.names[i];
    const when = f.info?.date ? fmtWhen(joinWhen(f.info.date, f.info.time)) : '';
    const what = f.promo ? 'probably not a ticket' : [f.info?.note, when].filter(Boolean).join(' · ') || f.text || `${f.bytes.length} bytes of data`;
    const sub = document.createElement('span'); sub.textContent = [f.page ? `page ${f.page}` : '', what].filter(Boolean).join(' · ');
    meta.append(t, sub);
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
const linkHost = (payload) => /^https?:\/\/([^/?#:]+)/i.exec((payload || '').trim())?.[1]?.replace(/^www\./i, '') || '';
function hostBrand(payload) {
  const parts = linkHost(payload).split('.');
  const core = parts.length >= 2 ? parts[parts.length - 2] : '';
  return core.length >= 3 && !/^(link|app|bit|qr|url|tinyurl|onelink|page|go|co|com)$/i.test(core) ? core[0].toUpperCase() + core.slice(1) : '';
}
// A name for every card, so the field is never empty: what the ticket says, else who issued the
// code, else the file name, else the kind of code and its date. Repeats get "(1 of 2)", "(2 of 2)".
function nameCandidates() {
  const names = scan.found.map((f) => (f.promo ? `Link to ${linkHost(f.text) || 'a website'}` : '') || f.info?.name ||
    hostBrand(f.text) || guessName() || fmtName(f.format) + (f.info?.date ? ` · ${fmtDay(f.info.date + 'T12:00')}` : ''));
  const total = {}, seen = {};
  for (const n of names) total[n] = (total[n] || 0) + 1;
  scan.names = names.map((n) => (total[n] > 1 ? `${n} (${(seen[n] = (seen[n] || 0) + 1)} of ${total[n]})` : n));
}
function guessName() {
  const n = scan.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return /^(img|image|screenshot|scan|photo|file|document|download|untitled|e?ticket)?[\s\d.]*$/i.test(n) || n.length > 40 ? '' : n;
}

function startDetails(index) {
  const f = scan.found[index];
  draft = baseDraft();
  draft.format = f.format; draft.text = f.text; draft.bytes = toB64(f.bytes);
  draft._crop = f.crop; draft._redrawn = f.redrawn; draft._info = f.info; draft._name = scan.names?.[index] || '';
  if (f.redrawn) Object.assign(draft, { kind: 'code', svg: f.redrawn.svg, mode: f.redrawn.mode, options: f.redrawn.options });
  else Object.assign(draft, { kind: 'image', image: f.crop });
  openDetails(index);
}

function updateWhenHint(dateSel, timeSel, hintSel) {
  const when = joinWhen($(dateSel).value, $(timeSel).value);
  const hint = $(hintSel);
  if (!when) { hint.textContent = 'No date: the card stays until you move it to Expired.'; hint.classList.remove('warn'); return; }
  const exp = expiresAt(when);
  const past = Date.now() >= exp;
  hint.textContent = past
    ? 'That was more than 12 hours ago, so this card will go straight to Expired.'
    : `Moves to Expired ${fmtWhen(localWhen(Math.ceil(exp / 60000) * 60000))}.`;
  hint.classList.toggle('warn', past);
}
function localWhen(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
for (const [d, t, h] of [['#detailsDate', '#detailsTime', '#detailsWhenHint'], ['#editDate', '#editTime', '#editWhenHint']]) {
  for (const sel of [d, t]) $(sel).addEventListener('input', () => updateWhenHint(d, t, h));
  $(d + 'Clear').addEventListener('click', () => { $(d).value = ''; $(t).value = ''; updateWhenHint(d, t, h); });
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
  const info = draft._info || {};
  $('#detailsName').value = draft._name || info.name || '';
  $('#detailsNote').value = info.note || '';
  $('#detailsDate').value = info.date || '';
  $('#detailsTime').value = info.date ? info.time || '' : '';
  const filled = [info.name && 'name', info.note && 'note', info.date && 'date', info.date && info.time && 'time'].filter(Boolean);
  const list = filled.length > 1 ? `${filled.slice(0, -1).join(', ')} and ${filled.at(-1)}` : filled[0];
  $('#detailsFound').hidden = !filled.length;
  $('#detailsFound').textContent = filled.length ? `Filled in the ${list} from the ticket. Please check before saving.` : '';
  updateWhenHint('#detailsDate', '#detailsTime', '#detailsWhenHint');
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
  const when = joinWhen($('#detailsDate').value, $('#detailsTime').value);
  if (when) card.when = when;
  card.order = (cards.length ? Math.min(...cards.map((c) => c.order)) : 0) - 1;   // new cards go on top
  try {
    await putCards([card]);
  } catch (e) {
    console.error(e); toast("Couldn't save the card: the phone's storage refused it.", 4000); return;
  }
  cards = await allCards();
  if (scan && detailsIndex !== null) scan.added.add(detailsIndex);
  toast(isExpired(card) ? 'Saved to Expired: its date has passed' : 'Card saved');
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
  const expired = isExpired(current);
  $('#s-view').style.setProperty('--card', expired ? '#8a8a8e' : current.color);
  $('#viewName').textContent = current.name;
  $('#viewNote').textContent = current.note || '';
  $('#viewNote').hidden = !current.note;
  $('#viewWhen').textContent = fmtWhen(current.when);
  $('#viewWhen').hidden = !current.when;
  $('#viewBadge').hidden = !expired;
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
$('#viewDone').addEventListener('click', () => { keepAwake(false); current = null; backToList(); });
$('#viewTextBtn').addEventListener('click', () => {
  const t = $('#viewText'); t.hidden = !t.hidden;
  $('#viewTextBtn').textContent = t.hidden ? 'Show text' : 'Hide text';
});

// ---------- editing ----------
let editColor = null;
$('#viewEdit').addEventListener('click', () => {
  keepAwake(false);
  const expired = isExpired(current);
  $('#editName').value = current.name;
  $('#editNote').value = current.note || '';
  $('#editDate').value = (current.when || '').slice(0, 10);
  $('#editTime').value = (current.when || '').slice(11, 16);
  updateWhenHint('#editDate', '#editTime', '#editWhenHint');
  editColor = current.color;
  colorPicker($('#editColors'), editColor, (c) => { editColor = c; });
  const created = new Date(current.created).toLocaleDateString();
  $('#editInfo').textContent = current.kind === 'image'
    ? `Shows a picture. Added ${created}.`
    : `${fmtName(current.format)}, ${current.text.length} characters. Added ${created}.`;
  $('#editMoveRow').hidden = expired;
  $('#editExpire').textContent = expired ? 'Restore to active cards' : 'Move to Expired';
  updateMoveButtons();
  show('edit');
});
function updateMoveButtons() {
  const list = activeCards();
  const i = list.findIndex((c) => c.id === current.id);
  $('#editUp').disabled = i <= 0;
  $('#editDown').disabled = i < 0 || i >= list.length - 1;
}
async function move(delta) {
  const list = activeCards();
  const i = list.findIndex((c) => c.id === current.id), j = i + delta;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  list.forEach((c, k) => { c.order = k; });
  await putCards(list);
  cards = await allCards();
  current = cards.find((c) => c.id === current.id);
  updateMoveButtons();
  toast(delta < 0 ? 'Moved up' : 'Moved down', 1200);
}
$('#editUp').addEventListener('click', () => move(-1));
$('#editDown').addEventListener('click', () => move(1));
$('#editForm').addEventListener('submit', (e) => { e.preventDefault(); $('#editSave').click(); });
$('#editCancel').addEventListener('click', () => openCard(current.id));
$('#editSave').addEventListener('click', async () => {
  const wasExpired = isExpired(current);
  current.name = $('#editName').value.trim() || current.name;
  current.note = $('#editNote').value.trim();
  current.color = editColor;
  const when = joinWhen($('#editDate').value, $('#editTime').value);
  if (when) current.when = when; else delete current.when;
  await putCards([current]);
  cards = await allCards();
  const nowExpired = isExpired(current);
  if (nowExpired !== wasExpired) toast(nowExpired ? 'Moved to Expired: its date has passed' : 'Back in your active cards');
  if (nowExpired !== wasExpired) listScreen = nowExpired ? 'expired' : 'list';
  openCard(current.id);
});
$('#editExpire').addEventListener('click', async () => {
  if (isExpired(current)) {
    // Restore: undo a manual expiry, and drop a date that has already passed.
    if (!current.expired || isExpired({ when: current.when })) {
      if (!confirm('This card’s date has passed, so restoring it removes the date. Restore it?')) return;
      delete current.when;
    }
    delete current.expired;
    current.order = Math.min(0, ...activeCards().map((c) => c.order)) - 1;
    toast('Restored to your active cards');
  } else {
    current.expired = Date.now();
    toast('Moved to Expired');
  }
  await putCards([current]);
  current = null;
  renderList();
});
$('#editDelete').addEventListener('click', async () => {
  if (!confirm(`Delete "${current.name}"? This can't be undone.`)) return;
  await deleteCard(current.id);
  current = null;
  toast('Card deleted');
  backToList();
});

// ---------- menu, backup, restore ----------
$('#menuBtn').addEventListener('click', async () => {
  $('#versionLine').textContent = `Version ${VERSION} · ${cards.length} card${cards.length === 1 ? '' : 's'} on this phone (${expiredCards().length} expired)`;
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
  if (typeof c.when === 'string' && whenToDate(c.when)) out.when = c.when;
  if (Number.isFinite(c.expired) && c.expired > 0) out.expired = c.expired;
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
