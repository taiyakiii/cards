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

// ---------- main entry ----------
// text: what's printed on the ticket (may be empty); payload: the code's decoded text.
// Returns { name, note, date: "YYYY-MM-DD"|"", time: "HH:MM"|"", found: [labels] }
export function extractInfo(text, payload, { now = Date.now(), mdy = true, fmtTime = (t) => t } = {}) {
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
  const sec = first(text, /\b(?:section|sect?\.?|block|stand|tier)\b\s*[:#-]?\s*([A-Z]{0,3}\d{1,4}[A-Z]?|[A-Z]{1,3})\b/i, (m) => upperOrDigits(m[1]));
  const row = first(text, /\brow\b\s*[:#-]?\s*(\d{1,3}|[A-Z]{1,2})\b/i, (m) => upperOrDigits(m[1]));
  const seat = bp?.seat || first(text, /\bseats?\b\s*(?:no\.?|number|#)?\s*[:#-]?\s*(\d{1,3}[A-K]?|[A-Z]{1,2}-?\d{1,3})\b(?![:.]\d)/i, (m) => /\d/.test(m[1]))?.[1];
  put('Sec', sec?.[1], 'section');
  put('Row', row?.[1], 'row');
  put('Seat', seat?.toUpperCase(), 'seat');
  put('Gate', first(text, /\bgate\b\s*[:#-]?\s*([A-Z]?\d{1,3}[A-Z]?)\b(?![:.]\d)/i, (m) => /^[A-Z]?\d/.test(m[1]))?.[1]?.toUpperCase(), 'gate');
  put('Entrance', first(text, /\b(?:entrance|entry|portal|door)\b\s*[:#-]?\s*([A-Z]?\d{1,3}[A-Z]?)\b(?![:.]\d)/i, (m) => /^[A-Z]?\d/.test(m[1]))?.[1]?.toUpperCase(), 'entrance');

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
  const refOk = (v) => v.length >= 4 && (/\d/.test(v) ? /[A-Z0-9]/.test(v) : /^[A-Z]{5,8}$/.test(v)) && !/^\d{1,2}[:.]\d{2}$/.test(v);
  let gotRef = false;
  if (bp?.pnr) { put('Ref', bp.pnr, 'reference'); gotRef = true; }
  for (const [label, kw] of refLabels) {
    if (label === 'Ref' && gotRef) continue;
    const m = first(text, new RegExp(`\\b(?:${kw})\\b\\s*[:#-]?\\s*#?\\s*([A-Z0-9][A-Z0-9-]{3,24})\\b`, 'i'), (x) => refOk(x[1]));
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
    time = departs || starts || onLine || doors || boards || '';
    if (time) found.push('time');
  }
  return { name, note: parts.join(' · ').slice(0, 200), date, time, found };
}
