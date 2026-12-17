// Pull helpful details out of a ticket: seat, gate, times, booking reference and the event date.
// Sources: text printed on the ticket (PDF text or on-device OCR) and the code's own content
// (airline boarding passes carry a standard "BCBP" record). Pure functions, no DOM, so the
// automated tests import this file directly.

export const EXPIRE_AFTER_MS = 12 * 3600 * 1000;
const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MON = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?![a-z])\\.?';
const TIME_ANY = '(\\d{1,2}:\\d{2}(?:\\s*[ap]\\.?m\\.?)?|\\d{1,2}\\s*[ap]\\.?m\\.?)(?![\\w:])';
const TIME_KW = '(\\d{1,2}[:.h]\\d{2}(?:\\s*[ap]\\.?m\\.?)?|\\d{1,2}\\s*[ap]\\.?m\\.?)(?![\\w:])';
const GAP = '[^\\n\\d]{0,14}?';   // label to value: ": ", " at ", " time ", ...

// ---------- dates and expiry ----------

// card.when is "YYYY-MM-DD" (a day) or "YYYY-MM-DDTHH:MM" (local time).
export function whenToDate(when) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(when || '');
  if (!m) return null;
  return m[4] ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59, 999);
}
// A card expires 12 hours after its time; a card with only a day expires 12 hours after that day ends.
export function expiresAt(when) {
  const d = whenToDate(when);
  return d ? d.getTime() + EXPIRE_AFTER_MS : null;
}
export function isExpired(card, now = Date.now()) {
  if (card.expired) return true;
  const e = expiresAt(card.when);
  return e !== null && now >= e;
}
export function joinWhen(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return '';
  return /^\d{2}:\d{2}$/.test(time || '') ? `${date}T${time}` : date;
}

export function parseTime(s) {
  const m = /^(\d{1,2})(?:[:.h](\d{2}))?\s*(?:([ap])\.?\s*m\.?)?$/i.exec((s || '').trim());
  if (!m || (!m[2] && !m[3])) return null;
  let h = +m[1];
  const min = m[2] ? +m[2] : 0;
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0);
  }
  return h > 23 || min > 59 ? null : `${pad(h)}:${pad(min)}`;
}

function ymd(y, mo, d) {
  const t = new Date(y, mo, d);
  return t.getFullYear() === y && t.getMonth() === mo && t.getDate() === d ? `${y}-${pad(mo + 1)}-${pad(d)}` : null;
}
// No year printed: pick the one that puts the date between 60 days ago and ~10 months ahead.
function inferYear(mo, d, now) {
  const y = new Date(now).getFullYear();
  for (const yy of [y - 1, y, y + 1]) {
    const t = new Date(yy, mo, d).getTime();
    if (t >= now - 60 * DAY && t <= now + 305 * DAY) return yy;
  }
  return y;
}
const fullYear = (s) => (s.length === 2 ? 2000 + +s : +s);

function findDates(text, now, mdy) {
  const out = [];
  const add = (m, y, mo, d) => {
    const end = m.index + m[0].length;
    if (out.some((o) => m.index < o.end && end > o.index)) return;   // overlaps a date already found
    if (y === null) y = inferYear(mo, d, now);
    const date = ymd(y, mo, d);
    if (date) out.push({ index: m.index, end, date });
  };
  for (const m of text.matchAll(/\b(20\d{2})-(\d{1,2})-(\d{1,2})(?!\d)/g)) add(m, +m[1], +m[2] - 1, +m[3]);
  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-./]*${MON}(?:[\\s\\-./,]*(20\\d{2}|\\d{2})(?![\\d:]))?`, 'gi'))) {
    add(m, m[3] ? fullYear(m[3]) : null, MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()), +m[1]);
  }
  for (const m of text.matchAll(new RegExp(`\\b${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:])(?:,?\\s*(20\\d{2}))?`, 'gi'))) {
    add(m, m[3] ? +m[3] : null, MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), +m[2]);
  }
  for (const m of text.matchAll(/\b(\d{1,2})([/.])(\d{1,2})\2(20\d{2}|\d{2})(?![\d:]|\.\d)/g)) {
    const a = +m[1], b = +m[3];
    const monthFirst = a > 12 ? false : b > 12 ? true : mdy;
    add(m, fullYear(m[4]), (monthFirst ? a : b) - 1, monthFirst ? b : a);
  }
  return out;
}

function lineAround(text, index, end) {
  const start = text.lastIndexOf('\n', index - 1) + 1;
  const stop = text.indexOf('\n', end);
  const prevStart = text.lastIndexOf('\n', Math.max(0, start - 2)) + 1;
  return { line: text.slice(start, stop < 0 ? undefined : stop), prev: start > 0 ? text.slice(prevStart, start - 1) : '' };
}

const BAD_DATE = /\b(issued?|issue date|purchased?|purchase date|bought|ordered|order date|booked|booking date|printed|generated|created|payment|paid|transaction|invoice|birth|dob|born|expir\w*|valid until|valid thru|member since|joined|sold)\b/i;
const GOOD_DATE = /\b(date|event|show|concert|game|match|departure|departs?|flight|doors?|starts?|begins?|kick-?off|performance|admit|valid on|valid for|travel|journey|check-?in|boarding|when|day)\b/i;

function pickDate(text, now, mdy) {
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  let best = null;
  for (const c of findDates(text, now, mdy)) {
    const { line, prev } = lineAround(text, c.index, c.end);
    const t = new Date(c.date + 'T00:00').getTime();
    let score = 0;
    if (BAD_DATE.test(line) || (BAD_DATE.test(prev) && !GOOD_DATE.test(line))) score -= 10;
    if (GOOD_DATE.test(line) || GOOD_DATE.test(prev)) score += 3;
    if (new RegExp(TIME_ANY, 'i').test(line)) score += 2;
    if (t >= today.getTime()) score += 2;
    else if (t < today.getTime() - 7 * DAY) score -= 2;
    if (t > now + 2 * 365 * DAY) score -= 3;
    if (!best || score > best.score) best = { ...c, score, line };
  }
  return best && best.score > -5 ? best : null;
}

// ---------- labelled values ----------
function first(text, re, ok = () => true) {
  for (const m of text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))) {
    if (ok(m)) return m;
  }
  return null;
}
const upperOrDigits = (v) => /\d/.test(v) || /^[A-Z]{1,3}$/.test(v);
const kwTime = (text, labels) => {
  const m = first(text, new RegExp(`\\b(?:${labels})\\b${GAP}${TIME_KW}`, 'i'), (x) => parseTime(x[1]));
  return m ? parseTime(m[1]) : null;
};

// IATA Bar Coded Boarding Pass (Resolution 792), mandatory items of the first leg.
export function parseBCBP(s) {
  const m = /^M[1-4](.{20})[E ](.{7})([A-Z]{3})([A-Z]{3})([A-Z0-9 ]{3})([0-9 ]{4}[A-Z ])(\d{3})([A-Z])([0-9 ]{3}[A-Z ]|INF |GATE)([0-9 ]{4}[A-Z ])/.exec(s || '');
  if (!m) return null;
  const strip = (v) => v.trim().replace(/^0+(?=\d)/, '');
  return {
    passenger: m[1].trim(), pnr: m[2].trim(), from: m[3], to: m[4], carrier: m[5].trim(),
    flight: strip(m[6]), julian: +m[7], cabin: m[8], seat: strip(m[9]), sequence: strip(m[10]),
  };
}

// ---------- page layout (text with positions, from a PDF or from OCR) ----------
// A box is { text, x0, y0, x1, y1 } in page pixels, y growing downwards.

// Join boxes into segments: same row, close together. A wide gap (another column) starts a new segment.
export function segments(boxes) {
  const bs = boxes
    .map((b) => ({ ...b, text: (b.text || '').replace(/\s+/g, ' ').trim() }))
    .filter((b) => b.text && b.y1 > b.y0)
    .map((b) => ({ ...b, h: b.y1 - b.y0, cy: (b.y0 + b.y1) / 2 }))
    .sort((a, b) => a.cy - b.cy || a.x0 - b.x0);
  const rows = [];
  for (const b of bs) {
    // small marks (a "-" between two place names) join the line they sit inside
    const row = rows.slice(-6).find((r) => Math.abs(r.cy - b.cy) < 0.45 * Math.min(r.h, b.h) ||
      (b.h < 0.6 * r.h && Math.abs(r.cy - b.cy) < 0.3 * r.h));
    if (row) row.items.push(b); else rows.push({ cy: b.cy, h: b.h, items: [b] });
  }
  const segs = [];
  for (const r of rows) {
    r.items.sort((a, b) => a.x0 - b.x0);
    let cur = null;
    for (const b of r.items) {
      const gap = cur ? b.x0 - cur.x1 : Infinity;
      if (cur && gap <= Math.max(1.2 * Math.max(cur.h, b.h), 6)) {
        cur.text += (gap > 0.12 * b.h ? ' ' : '') + b.text;
        Object.assign(cur, { x1: Math.max(cur.x1, b.x1), y0: Math.min(cur.y0, b.y0), y1: Math.max(cur.y1, b.y1), h: Math.max(cur.h, b.h) });
      } else {
        if (cur) segs.push(cur);
        cur = { text: b.text, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, h: b.h };
      }
    }
    if (cur) segs.push(cur);
  }
  return segs.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
}

// "Seat" with "14D" printed underneath it becomes the line "Seat 14D".
const LABEL_WORDS = 'seats?|row|section|sec\\.?|block|stand|tier|gate|platform|track|coach|car|carriage|entrance|entry|door|booking (?:number|no\\.?|ref(?:erence)?|code)|confirmation(?: (?:number|no\\.?|code))?|order (?:number|no\\.?|id)|ticket (?:number|no\\.?)|reservation(?: (?:number|code))?|pnr|record locator|boarding(?: time)?|departure(?: time)?|departs|doors(?: open)?|start(?: time)?|date|flight';
const LABEL = new RegExp(`^(${LABEL_WORDS})\\s*:?$`, 'i');
// a label run together with the heading next to it ("BOOKING NUMBER  BOARDING PASS")
const LABEL_HEAD = new RegExp(`^(${LABEL_WORDS})\\s*:?(?=\\s+\\D+$)`, 'i');
const OCR_SEAT = /^(?:sent|seal|scat|5eat|seai|sest)\s*:?$/i;   // how text reading sometimes sees "Seat"
const SEAT_VALUE = /^[A-Z]?\d{1,3}[A-Z]?$/;
function stackedPairs(segs) {
  const out = [];
  for (const seg of segs) {
    const ocrSeat = OCR_SEAT.test(seg.text);
    let l = seg;
    if (!LABEL.test(seg.text) && !ocrSeat) {
      const head = LABEL_HEAD.exec(seg.text);
      if (!head) continue;
      // estimate where the label part ends from its share of the characters
      const x1 = seg.x0 + (seg.x1 - seg.x0) * head[0].length / seg.text.length;
      l = { ...seg, text: head[0], x1 };
    }
    let best = null;
    for (const v of segs) {
      if (v === seg || LABEL.test(v.text)) continue;
      const dy = v.y0 - l.y1;
      const overlap = Math.min(l.x1, v.x1) - Math.max(l.x0, v.x0);
      if (dy < -0.3 * l.h || dy > 2.2 * Math.max(l.h, v.h) || overlap < -0.5 * l.h) continue;
      if (!best || dy < best.dy) best = { v, dy };
    }
    if ((ocrSeat || l !== seg) && !(best && /\d/.test(best.v.text))) continue;
    if (ocrSeat && !SEAT_VALUE.test(best.v.text)) continue;
    if (best) out.push({ text: `${ocrSeat ? 'Seat' : l.text.replace(/\s*:$/, '')} ${best.v.text}`, at: l });
  }
  return out;
}

const GENERIC_TITLE = /^(e-?tickets?|tickets?|your (?:e-?)?tickets?|mobile tickets?|boarding pass(?:es)?|booking(?: (?:number|confirmation|reference|details))?|order(?: (?:confirmation|details|summary|number))?|confirmation|receipt|invoice|admit one|general admission|print at home|this is your ticket|valid .*|page \d+(?: of \d+)?|passenger|adult|child|name|date|time|seats?|row|gate|section|from|to|depart\w*|arriv\w*|additional information|important information|terms.*|scan.*|qr code|barcode|your checklist.*|download .*|thank you.*|hello.*|hi .*|dear .*)$/i;
const titleCase = (t) => (/[a-z]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s\-/(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()));
// A heading near the top of the page that isn't a date, a time, a label or boilerplate. Scored:
// a route ("Springfield - Riverton") counts most, then a line sitting right above the date, then size.
const ROUTE = /^\p{Lu}[\p{L}.'() ]{1,30}\s(?:-|–|—|→|>|to)\s\p{Lu}[\p{L}.'() ]{1,30}$/u;
export function guessTitle(segs, pageHeight) {
  const H = pageHeight || Math.max(1, ...segs.map((s) => s.y1));
  const isDate = (t) => findDates(t, Date.now(), true).length > 0;
  const ok = segs.filter((s) => {
    const t = s.text, letters = (t.match(/\p{L}/gu) || []).length;
    return s.y0 < 0.45 * H && t.length >= 3 && t.length <= 48 && letters >= 4 && letters / t.length > 0.6 &&
      !GENERIC_TITLE.test(t.replace(/[:!.]+$/, '')) && !/https?:|www\.|@|\.com\b/i.test(t) &&
      !new RegExp(TIME_ANY, 'i').test(t) && !isDate(t) && !LABEL.test(t) && !OCR_SEAT.test(t);
  });
  if (!ok.length) return '';
  const dates = segs.filter((s) => s.y0 < 0.6 * H && isDate(s.text));
  const max = Math.max(...ok.map((s) => s.h)), med = median(segs.map((x) => x.h));
  const score = (s) => {
    let v = 0;
    if (ROUTE.test(s.text)) v += 3;
    if (dates.some((d) => d.y0 >= s.y1 - 0.2 * s.h && d.y0 - s.y1 < 2.5 * s.h && Math.abs(d.x0 - s.x0) < 2 * s.h)) v += 2;
    if (s.h >= 0.88 * max && s.h >= 1.15 * med) v += 1.5;
    if (/\s/.test(s.text.trim())) v += 0.5;
    return v;
  };
  const best = ok.map((s) => ({ s, v: score(s) })).filter((x) => x.v >= 1.5)
    .sort((a, b) => b.v - a.v || a.s.y0 - b.s.y0)[0];
  const t = best ? best.s.text.replace(/[:!]+$/, '').replace(/^(?:e-?tickets?|tickets?|boarding pass|your tickets? for)\s*[:\-–|]?\s+(?=\S{3})/i, '').trim() : '';
  return t ? titleCase(t).slice(0, 40) : '';
}
function median(a) { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; }

// Is this code a "download our app" / social-media style code rather than the ticket?
const PROMO_TEXT = /\b(download|our app|the app|mobile app|app store|google play|play store|get it on|follow us|instagram|facebook|tiktok|survey|feedback|review us|newsletter|scan (?:the |this )?(?:qr )?code with your (?:mobile|phone)|scan to (?:download|learn|find out|visit|follow))\b/i;
const TICKET_TEXT = /\b(boarding|seats?|tickets?|admit|admission|entry|entrance|gate|passenger|valid (?:for|on|in)|scan (?:at|on) (?:entry|the gate|the door))\b/i;
const PROMO_HOST = /(^|\.)(go\.link|onelink\.me|app\.link|page\.link|apps\.apple\.com|itunes\.apple\.com|play\.google\.com|linktr\.ee|instagram\.com|facebook\.com|tiktok\.com|x\.com|twitter\.com|youtube\.com)$/i;
export function isPromoCode(code, segs, payload) {
  const host = /^https?:\/\/([^/?#:]+)/i.exec((payload || '').trim())?.[1];
  if (host && PROMO_HOST.test(host)) return true;
  const dist = (s) => Math.hypot(Math.max(0, code.x0 - s.x1, s.x0 - code.x1), Math.max(0, code.y0 - s.y1, s.y0 - code.y1));
  const near = (re) => Math.min(Infinity, ...segs.filter((s) => re.test(s.text)).map(dist));
  const size = Math.max(code.x1 - code.x0, code.y1 - code.y0);
  const promo = near(PROMO_TEXT), ticket = near(TICKET_TEXT);
  return promo < 1.5 * size && promo < ticket;
}

// Turn a page's boxes into text for the matchers: segments line by line, then stacked label/value pairs.
export function layoutText(boxes) {
  const segs = segments(boxes || []);
  const pairs = stackedPairs(segs);
  // where each text line sits on the page (pairs sit where their label is)
  const lineBoxes = [...segs, ...pairs.map((p) => p.at)];
  return { segs, lineBoxes, text: [...segs.map((s) => s.text), ...pairs.map((p) => p.text)].join('\n') };
}

// ---------- main entry ----------
// source: the ticket's printed text, as a string or as { boxes, height } (positions allow pairing
// stacked labels and guessing a title). payload: the code's decoded text.
// Returns { name, note, date: "YYYY-MM-DD"|"", time: "HH:MM"|"", found: [labels] }
export function extractInfo(source, payload, { now = Date.now(), mdy = true, fmtTime = (t) => t } = {}) {
  let text = typeof source === 'string' ? source : '', segs = [], lineBoxes = [];
  if (source && typeof source === 'object') ({ text, segs, lineBoxes } = layoutText(source.boxes));
  // Seat-type details: with positions known, take the match nearest the ticket's code and ignore
  // ones far away on the page (map labels like "Row 34" restaurant, small print).
  const code = source && typeof source === 'object' ? source.code : null;
  const H = (source && source.height) || 0;
  const near = (re, ok = () => true) => {
    if (!code || !H || !lineBoxes.length) return first(text, re, ok);
    const starts = [0];
    for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) starts.push(i + 1);
    const cx = (code.x0 + code.x1) / 2, cy = (code.y0 + code.y1) / 2;
    let best = null;
    for (const m of text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))) {
      if (!ok(m)) continue;
      let line = starts.length - 1;
      while (starts[line] > m.index) line--;
      const b = lineBoxes[line];
      if (!b) continue;
      const d = Math.hypot(Math.max(0, b.x0 - cx, cx - b.x1), Math.max(0, b.y0 - cy, cy - b.y1));
      if (d <= 0.45 * H && (!best || d < best.d)) best = { m, d, b };
    }
    if (best) best.m.box = best.b;
    return best ? best.m : null;
  };
  text = (text || '').normalize('NFKC').replace(/[|¦]/g, ' ').replace(/[ \t]+/g, ' ').replace(/\r/g, '');
  const parts = [];
  const found = [];
  const put = (label, value, key) => { if (value) { parts.push(`${label} ${value}`); found.push(key || label); } };
  let name = '', date = '', time = '';

  const bp = parseBCBP(payload);
  if (bp) {
    name = `${bp.carrier} ${bp.flight} ${bp.from} → ${bp.to}`;
    found.push('flight');
    const y = (() => {
      const yy = new Date(now).getFullYear();
      for (const c of [yy - 1, yy, yy + 1]) {
        const t = new Date(c, 0, bp.julian).getTime();
        if (t >= now - 60 * DAY && t <= now + 305 * DAY) return c;
      }
      return yy;
    })();
    const d = new Date(y, 0, bp.julian);
    if (bp.julian >= 1 && bp.julian <= 366) date = ymd(d.getFullYear(), d.getMonth(), d.getDate()) || '';
  }

  // Seat details
  let sec = near( /\b(?:section|sect?\.?|block|stand|tier)\b\s*[:#-]?\s*([A-Z]{0,3}\d{1,4}[A-Z]?|[A-Z]{1,3})\b/i, (m) => upperOrDigits(m[1]));
  let row = near( /\brow\b\s*[:#-]?\s*(\d{1,3}|[A-Z]{1,2})\b/i, (m) => upperOrDigits(m[1]));
  const seatM = bp?.seat ? null : near( /\bseats?\b\s*(?:no\.?|number|#)?\s*[:#-]?\s*(\d{1,3}[A-K]?|[A-Z]{1,2}-?\d{1,3})\b(?![:.]\d)/i, (m) => /\d/.test(m[1]));
  const seat = bp?.seat || seatM?.[1];
  // A row or section belongs with the seat: one printed far from it is something else ("Row 34" on a map).
  const apart = (a, b) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));
  if (seatM?.box && H) {
    if (row?.box && apart(row.box, seatM.box) > 0.12 * H) row = null;
    if (sec?.box && apart(sec.box, seatM.box) > 0.12 * H) sec = null;
  }
  put('Sec', sec?.[1], 'section');
  put('Row', row?.[1], 'row');
  put('Seat', seat?.toUpperCase(), 'seat');
  put('Gate', near( /\bgate\b\s*[:#-]?\s*([A-Z]?\d{1,3}[A-Z]?)\b(?![:.]\d)/i, (m) => /^[A-Z]?\d/.test(m[1]))?.[1]?.toUpperCase(), 'gate');
  put('Coach', near( /\b(?:coach|car|carriage|wagon)\b\s*(?:no\.?|#)?\s*[:#-]?\s*(\d{1,3}[A-Z]?)\b(?![:.]\d)/i)?.[1], 'coach');
  put('Platform', near( /\b(?:platform|track)\b\s*[:#-]?\s*(\d{1,2}[A-Z]?)\b(?![:.]\d)/i)?.[1], 'platform');
  put('Entrance', near( /\b(?:entrance|entry|portal|door)\b\s*[:#-]?\s*([A-Z]?\d{1,3}[A-Z]?)\b(?![:.]\d)/i, (m) => /^[A-Z]?\d/.test(m[1]))?.[1]?.toUpperCase(), 'entrance');

  // Times
  const boards = kwTime(text, 'board(?:s|ing)?(?:\\s*(?:time|starts?|begins?|from|at))?');
  const departs = kwTime(text, 'depart(?:s|ure|ing)?(?:\\s*time)?|dep\\.?|std|etd');
  const doors = kwTime(text, 'doors?(?:\\s*open(?:s|ing)?)?|gates? open(?:s|ing)?|entry from|admission from');
  const starts = kwTime(text, 'starts?|start time|show\\s*time|show starts?|show|begins?|kick-?off|performance|event time|curtain|time');
  put('Boards', boards && fmtTime(boards), 'boarding time');
  put('Departs', departs && fmtTime(departs), 'departure time');
  put('Doors', doors && fmtTime(doors), 'doors');
  if (starts && starts !== departs && starts !== boards && starts !== doors) put('Starts', fmtTime(starts), 'start time');

  // References
  const refLabels = [
    ['Ref', 'booking\\s*(?:ref(?:erence)?|code|no\\.?|number|id)|confirmation(?:\\s*(?:code|no\\.?|number|#))?|conf\\.?\\s*(?:no\\.?|#|code)|record\\s*locator|pnr|reservation(?:\\s*(?:no\\.?|number|code|#|id))?|ref(?:erence)?(?:\\s*(?:no\\.?|number|#|code))?'],
    ['Order', 'order\\s*(?:no\\.?|number|#|id|ref(?:erence)?)?'],
    ['Ticket', 'e?-?ticket(?:\\s*(?:no\\.?|number|#|id|code))?'],
  ];
  // Letters-only references must look like an airline/rail code (6 capitals) and not a common word.
  const WORDS = /^(NUMBER|DETAILS|STATUS|PLEASE|ADULTS?|TICKETS?|BOOKED|ORDERS?|CHANGE|CANCEL|RETURN|SINGLE|ONLINE|MOBILE|BUTTON|SELECT|BOARDING|ENTRY)$/;
  const refOk = (v) => (v = v.replace(/ /g, '')).length >= 4 && (/\d/.test(v) ? /[A-Z0-9]/.test(v) : /^[A-Z]{6}$/.test(v) && !WORDS.test(v)) && !/^\d{1,2}[:.]\d{2}$/.test(v);
  let gotRef = false;
  if (bp?.pnr) { put('Ref', bp.pnr, 'reference'); gotRef = true; }
  for (const [label, kw] of refLabels) {
    if (label === 'Ref' && gotRef) continue;
    const m = first(text, new RegExp(`\\b(?:${kw})\\b\\s*[:#-]?\\s*#?\\s*(\\d{2,5}(?: \\d{2,5}){1,4}(?![\\w:.])|[A-Z0-9][A-Z0-9-]{3,24})\\b`, 'i'), (x) => refOk(x[1]));
    if (m) { put(label, m[1], 'reference'); gotRef = true; }
  }
  // The code's content printed on the ticket as a number (membership/loyalty cards, ticket IDs)
  const p = (payload || '').trim();
  if (!gotRef && !bp && /^[A-Z0-9][A-Z0-9._-]{4,30}$/i.test(p) && /\d/.test(p) && text.replace(/\s+/g, '').includes(p)) put('No.', p, 'number');

  // Flight number printed on the ticket (if the code wasn't a boarding pass)
  if (!bp) {
    const fl = first(text, /\b(?:flight|flt)\b\s*(?:no\.?|number|#)?\s*[:#-]?\s*([A-Z0-9]{2})\s?(\d{1,4})\b/i, (m) => /^[A-Z0-9]{2}$/.test(m[1]) && /[A-Z]/.test(m[1]));
    if (fl) { name = `Flight ${fl[1]} ${fl[2]}`; found.push('flight'); }
  }

  // Date and time
  const picked = pickDate(text, now, mdy);
  if (!date && picked) date = picked.date;
  if (date) {
    found.push('date');
    let onLine = null;
    if (picked && picked.date === date) {
      const m = first(picked.line, new RegExp(TIME_ANY, 'i'), (x) => parseTime(x[1]) && !/\b(arriv\w*|arr\.?|board\w*|doors?)\b[^\n\d]{0,14}$/i.test(picked.line.slice(0, x.index)));
      onLine = m && parseTime(m[1]);
    }
    let after = null;   // e.g. a timetable: the date, then "07:45 AM  Springfield (Central Station)" underneath
    if (picked && picked.date === date && !onLine) {
      const next = text.slice(picked.end).split('\n').slice(0, 4).join('\n');
      const m = first(next, new RegExp(TIME_ANY, 'i'), (x) => parseTime(x[1]) && !/\b(arriv\w*|arr\.?)\b[^\n\d]{0,14}$/i.test(next.slice(0, x.index)));
      after = m && parseTime(m[1]);
    }
    time = departs || starts || onLine || after || doors || boards || '';
    if (time) found.push('time');
  }
  if (!name && segs.length) name = guessTitle(segs, source.height);
  return { name, note: parts.join(' · ').slice(0, 200), date, time, found };
}
