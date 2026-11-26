// Double Down · Feast Board — the grown-up server.
// Plain Node 24, no npm packages, no build step.
//   • serves ./public as static files (index.html for "/")
//   • keeps all board data in SQLite (./data.db) via the built-in node:sqlite
//   • exposes a JSON API under /api/ (see GROWN.md)
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const PORT = Number(process.env.PORT) || 8080;
const HERE = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC_DIR = resolve(HERE, 'public');
const DB_FILE = process.env.DATA_FILE ? resolve(process.env.DATA_FILE) : resolve(HERE, 'data.db');
const MAX_BODY = 64 * 1024; // request bodies are capped at 64 KB

const SEATS = 8;
const CATS = ['main', 'side', 'bread', 'dessert', 'stovetop'];
const RACK_KEYS = ['auto', 'top', 'mid', 'bot'];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// ---------------------------------------------------------------- database
const db = new DatabaseSync(DB_FILE);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS guests (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    seat INTEGER NOT NULL UNIQUE CHECK (seat BETWEEN 0 AND 7),
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 24),
    note TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS dishes (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    emoji TEXT NOT NULL DEFAULT '🍽️',
    name  TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 28),
    cat   TEXT NOT NULL CHECK (cat IN ('main','side','bread','dessert','stovetop')),
    cook  TEXT NOT NULL DEFAULT '',
    oven  INTEGER NOT NULL DEFAULT 0 CHECK (oven BETWEEN 0 AND 600),
    rest  INTEGER NOT NULL DEFAULT 0 CHECK (rest BETWEEN 0 AND 240),
    temp  INTEGER CHECK (temp IS NULL OR temp BETWEEN 150 AND 550),
    rack  TEXT NOT NULL DEFAULT 'auto' CHECK (rack IN ('auto','top','mid','bot')),
    done  INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0,1))
  );
`);

// The same sample data the app used to start from in the browser.
const SEED = {
  dinnerAt: '16:00',
  guests: [
    { name: 'Grandma June', note: 'head of table' },
    { name: 'Aunt Rosa', note: 'brings the pies' },
    { name: 'Uncle Dan', note: 'carves the turkey' },
    { name: 'Priya', note: 'loves gravy' },
    { name: 'Sam', note: 'window seat' },
    { name: 'Nana', note: 'near the kitchen' },
    { name: 'Lily', note: 'age 6' },
    { name: 'Theo', note: 'age 9' },
  ],
  dishes: [
    { emoji: '🦃', name: 'Roast turkey',           cat: 'main',     cook: 'Dan',   oven: 195, rest: 30,  temp: 325, rack: 'auto', done: false },
    { emoji: '🍞', name: 'Herb stuffing',          cat: 'side',     cook: 'June',  oven: 45,  rest: 0,   temp: 350, rack: 'auto', done: false },
    { emoji: '🥔', name: 'Mashed potatoes',        cat: 'stovetop', cook: 'Priya', oven: 30,  rest: 0,   temp: null, rack: 'auto', done: false },
    { emoji: '🥦', name: 'Green bean casserole',   cat: 'side',     cook: 'Rosa',  oven: 40,  rest: 0,   temp: 350, rack: 'auto', done: false },
    { emoji: '🍠', name: 'Sweet potato casserole', cat: 'side',     cook: 'Sam',   oven: 35,  rest: 0,   temp: 375, rack: 'auto', done: false },
    { emoji: '🥐', name: 'Dinner rolls',           cat: 'bread',    cook: 'Lily',  oven: 15,  rest: 5,   temp: 375, rack: 'auto', done: false },
    { emoji: '🍒', name: 'Cranberry sauce',        cat: 'stovetop', cook: 'Nana',  oven: 20,  rest: 120, temp: null, rack: 'auto', done: true },
    { emoji: '🥣', name: 'Gravy',                  cat: 'stovetop', cook: 'Dan',   oven: 15,  rest: 10,  temp: null, rack: 'auto', done: false },
    { emoji: '🥧', name: 'Pumpkin pie',            cat: 'dessert',  cook: 'June',  oven: 55,  rest: 90,  temp: 350, rack: 'auto', done: true },
    { emoji: '🍎', name: 'Apple pie',              cat: 'dessert',  cook: 'Rosa',  oven: 50,  rest: 90,  temp: 375, rack: 'auto', done: false },
  ],
};

const q = {
  getSetting: db.prepare('SELECT value FROM settings WHERE key = ?'),
  setSetting: db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'),
  listGuests: db.prepare('SELECT id, seat, name, note FROM guests ORDER BY seat'),
  getGuest: db.prepare('SELECT id, seat, name, note FROM guests WHERE id = ?'),
  guestAtSeat: db.prepare('SELECT id, seat, name, note FROM guests WHERE seat = ?'),
  insertGuest: db.prepare('INSERT INTO guests (seat, name, note) VALUES (?, ?, ?)'),
  updateGuest: db.prepare('UPDATE guests SET seat = ?, name = ?, note = ? WHERE id = ?'),
  deleteGuest: db.prepare('DELETE FROM guests WHERE id = ?'),
  listDishes: db.prepare('SELECT id, emoji, name, cat, cook, oven, rest, temp, rack, done FROM dishes ORDER BY id'),
  getDish: db.prepare('SELECT id, emoji, name, cat, cook, oven, rest, temp, rack, done FROM dishes WHERE id = ?'),
  insertDish: db.prepare('INSERT INTO dishes (emoji, name, cat, cook, oven, rest, temp, rack, done) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'),
  updateDish: db.prepare('UPDATE dishes SET emoji = ?, name = ?, cat = ?, cook = ?, oven = ?, rest = ?, temp = ?, rack = ?, done = ? WHERE id = ?'),
  deleteDish: db.prepare('DELETE FROM dishes WHERE id = ?'),
  clearSettings: db.prepare('DELETE FROM settings'),
  clearGuests: db.prepare('DELETE FROM guests'),
  clearDishes: db.prepare('DELETE FROM dishes'),
};

function getSetting(key) {
  const row = q.getSetting.get(key);
  return row ? row.value : null;
}

// Replaces everything with the sample data. Runs on first start and on POST /api/reset.
function seed() {
  db.exec('BEGIN');
  try {
    q.clearDishes.run();
    q.clearGuests.run();
    q.clearSettings.run();
    q.setSetting.run('dinnerAt', SEED.dinnerAt);
    q.setSetting.run('seeded', '1');
    SEED.guests.forEach((g, seat) => q.insertGuest.run(seat, g.name, g.note || ''));
    for (const d of SEED.dishes) {
      q.insertDish.run(d.emoji, d.name, d.cat, d.cook || '', d.oven, d.rest || 0, d.temp ?? null, d.rack || 'auto', d.done ? 1 : 0);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
if (!getSetting('seeded')) seed();

// Plain JSON shapes (rows from node:sqlite are null-prototype objects).
const guestOut = r => ({ id: Number(r.id), seat: Number(r.seat), name: r.name, note: r.note });
const dishOut = r => ({
  id: Number(r.id), emoji: r.emoji, name: r.name, cat: r.cat, cook: r.cook,
  oven: Number(r.oven), rest: Number(r.rest), temp: r.temp == null ? null : Number(r.temp),
  rack: r.rack, done: !!r.done,
});
const listGuests = () => q.listGuests.all().map(guestOut);
const listDishes = () => q.listDishes.all().map(dishOut);
const seatArray = () => { const seats = Array(SEATS).fill(null); for (const g of listGuests()) seats[g.seat] = g; return seats; };
const settingsOut = () => ({ dinnerAt: getSetting('dinnerAt') || '16:00' });

// ---------------------------------------------------------------- validation
class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

// A field rule is a function (value, key) -> cleaned value; it throws ApiError(400) on bad input.
// The rule carries its options (`.opts`) so pick() knows its default / whether it is optional.
function rule(check, opts) { check.opts = opts || {}; return check; }
const str = ({ min = 0, max = 100, oneOf, default: def, optional = false } = {}) => rule((v, k) => {
  if (typeof v !== 'string') throw new ApiError(400, `${k} must be a string`);
  const t = v.trim();
  if (t.length < min) throw new ApiError(400, `${k} must not be empty`);
  if (t.length > max) throw new ApiError(400, `${k} must be at most ${max} characters`);
  if (oneOf && !oneOf.includes(t)) throw new ApiError(400, `${k} must be one of ${oneOf.join(', ')}`);
  return t;
}, { default: def, optional });
const int = ({ min = -Infinity, max = Infinity, nullable = false, default: def, optional = false } = {}) => rule((v, k) => {
  if (v === null && nullable) return null;
  if (typeof v !== 'number' || !Number.isInteger(v)) throw new ApiError(400, `${k} must be a whole number`);
  if (v < min || v > max) throw new ApiError(400, `${k} must be between ${min} and ${max}`);
  return v;
}, { default: def, optional });
const bool = ({ default: def, optional = false } = {}) => rule((v, k) => {
  if (typeof v !== 'boolean') throw new ApiError(400, `${k} must be true or false`);
  return v;
}, { default: def, optional });
const time = () => rule((v, k) => {
  if (typeof v !== 'string' || !TIME_RE.test(v)) throw new ApiError(400, `${k} must be a time like "16:00" (HH:MM, 24h)`);
  return v;
});

// Validates `body` against `spec`. With partial=true, missing fields are left alone (update);
// otherwise missing fields fall back to their default or, if none, are rejected.
function pick(body, spec, { partial = false } = {}) {
  if (!isObject(body)) throw new ApiError(400, 'request body must be a JSON object');
  const out = {};
  for (const [key, check] of Object.entries(spec)) {
    if (body[key] === undefined) {
      if (!partial && check.opts.default !== undefined) { out[key] = check.opts.default; continue; }
      if (partial || check.opts.optional) continue;
      throw new ApiError(400, `${key} is required`);
    }
    out[key] = check(body[key], key);
  }
  return out;
}

const GUEST_FIELDS = {
  name: str({ min: 1, max: 24 }),
  note: str({ max: 24, default: '' }),
  seat: int({ min: 0, max: 7, optional: true }),
};
const DISH_FIELDS = {
  emoji: str({ min: 1, max: 8, default: '🍽️' }),
  name: str({ min: 1, max: 28 }),
  cat: str({ min: 1, max: 20, oneOf: CATS }),
  cook: str({ max: 20, default: '' }),
  oven: int({ min: 0, max: 600, default: 0 }),
  rest: int({ min: 0, max: 240, default: 0 }),
  temp: int({ min: 150, max: 550, nullable: true, default: null }),
  rack: str({ min: 1, max: 8, oneOf: RACK_KEYS, default: 'auto' }),
  done: bool({ default: false }),
};

// ---------------------------------------------------------------- API handlers
// Each handler returns [status, body]; body is sent as JSON.
const api = {
  health: () => [200, { ok: true }],

  getState: () => [200, { ...settingsOut(), guests: seatArray(), dishes: listDishes() }],

  getSettings: () => [200, settingsOut()],
  updateSettings: body => {
    const v = pick(body, { dinnerAt: time() }, { partial: true });
    if (v.dinnerAt !== undefined) q.setSetting.run('dinnerAt', v.dinnerAt);
    return [200, settingsOut()];
  },

  reset: () => { seed(); return [200, { ok: true }]; },

  listGuests: () => [200, listGuests()],
  createGuest: body => {
    const g = pick(body, GUEST_FIELDS);
    let seat = g.seat;
    if (seat === undefined) {
      const taken = new Set(listGuests().map(x => x.seat));
      seat = Array.from({ length: SEATS }, (_, k) => k).find(k => !taken.has(k));
      if (seat === undefined) throw new ApiError(409, 'table is full — all 8 seats are taken');
    } else if (q.guestAtSeat.get(seat)) {
      throw new ApiError(409, `seat ${seat} is already taken`);
    }
    const r = q.insertGuest.run(seat, g.name, g.note);
    return [201, guestOut(q.getGuest.get(Number(r.lastInsertRowid)))];
  },
  getGuest: id => {
    const row = q.getGuest.get(id);
    if (!row) throw new ApiError(404, 'guest not found');
    return [200, guestOut(row)];
  },
  updateGuest: (id, body) => {
    const cur = q.getGuest.get(id);
    if (!cur) throw new ApiError(404, 'guest not found');
    const g = pick(body, GUEST_FIELDS, { partial: true });
    const seat = g.seat ?? cur.seat, name = g.name ?? cur.name, note = g.note ?? cur.note;
    const other = q.guestAtSeat.get(seat);
    if (other && Number(other.id) !== id) throw new ApiError(409, `seat ${seat} is already taken`);
    q.updateGuest.run(seat, name, note, id);
    return [200, guestOut(q.getGuest.get(id))];
  },
  deleteGuest: id => {
    const r = q.deleteGuest.run(id);
    if (!Number(r.changes)) throw new ApiError(404, 'guest not found');
    return [200, { ok: true }];
  },

  // Replace the whole seating. body: { seats: [guestId|null × 8] }. Every guest must appear exactly once.
  setSeats: body => {
    if (!isObject(body)) throw new ApiError(400, 'request body must be a JSON object');
    const seats = body.seats;
    if (!Array.isArray(seats) || seats.length !== SEATS) {
      throw new ApiError(400, `seats must be an array of ${SEATS} entries (a guest id or null)`);
    }
    const existing = listGuests();
    const byId = new Map(existing.map(g => [g.id, g]));
    const seen = new Set();
    const plan = seats.map((v, idx) => {
      if (v === null) return null;
      if (typeof v !== 'number' || !Number.isInteger(v)) throw new ApiError(400, `seats[${idx}] must be a guest id (number) or null`);
      if (!byId.has(v)) throw new ApiError(400, `seats[${idx}]: guest ${v} does not exist`);
      if (seen.has(v)) throw new ApiError(400, `guest ${v} is listed in two seats`);
      seen.add(v);
      return { g: byId.get(v), seat: idx };
    });
    if (seen.size !== existing.length) throw new ApiError(400, 'seats must include every guest exactly once');
    // Re-write the whole table in one transaction, keeping each guest's id.
    db.exec('BEGIN');
    try {
      q.clearGuests.run();
      const ins = db.prepare('INSERT INTO guests (id, seat, name, note) VALUES (?, ?, ?, ?)');
      for (const p of plan) if (p) ins.run(p.g.id, p.seat, p.g.name, p.g.note);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return [200, listGuests()];
  },

  listDishes: () => [200, listDishes()],
  createDish: body => {
    const d = pick(body, DISH_FIELDS);
    const r = q.insertDish.run(d.emoji, d.name, d.cat, d.cook, d.oven, d.rest, d.temp, d.rack, d.done ? 1 : 0);
    return [201, dishOut(q.getDish.get(Number(r.lastInsertRowid)))];
  },
  getDish: id => {
    const row = q.getDish.get(id);
    if (!row) throw new ApiError(404, 'dish not found');
    return [200, dishOut(row)];
  },
  updateDish: (id, body) => {
    const cur = q.getDish.get(id);
    if (!cur) throw new ApiError(404, 'dish not found');
    const d = pick(body, DISH_FIELDS, { partial: true });
    const next = {
      emoji: d.emoji ?? cur.emoji, name: d.name ?? cur.name, cat: d.cat ?? cur.cat, cook: d.cook ?? cur.cook,
      oven: d.oven ?? Number(cur.oven), rest: d.rest ?? Number(cur.rest), temp: d.temp !== undefined ? d.temp : (cur.temp == null ? null : Number(cur.temp)),
      rack: d.rack ?? cur.rack, done: d.done ?? !!cur.done,
    };
    q.updateDish.run(next.emoji, next.name, next.cat, next.cook, next.oven, next.rest, next.temp, next.rack, next.done ? 1 : 0, id);
    return [200, dishOut(q.getDish.get(id))];
  },
  deleteDish: id => {
    const r = q.deleteDish.run(id);
    if (!Number(r.changes)) throw new ApiError(404, 'dish not found');
    return [200, { ok: true }];
  },
};

// Every handler has the same signature: (match, body) -> [status, responseBody].
const ROUTES = [
  ['GET',    /^\/api\/health$/,                 () => [200, { ok: true }]],
  ['GET',    /^\/api\/state$/,                  () => api.getState()],
  ['GET',    /^\/api\/settings$/,               () => api.getSettings()],
  ['PUT',    /^\/api\/settings$/,               (m, body) => api.updateSettings(body)],
  ['PATCH',  /^\/api\/settings$/,               (m, body) => api.updateSettings(body)],
  ['POST',   /^\/api\/reset$/,                  () => api.reset()],
  ['GET',    /^\/api\/guests$/,                 () => api.listGuests()],
  ['POST',   /^\/api\/guests$/,                 (m, body) => api.createGuest(body)],
  ['PUT',    /^\/api\/seats$/,                  (m, body) => api.setSeats(body)],
  ['GET',    /^\/api\/guests\/(\d+)$/,          (m) => api.getGuest(Number(m[1]))],
  ['PUT',    /^\/api\/guests\/(\d+)$/,          (m, body) => api.updateGuest(Number(m[1]), body)],
  ['PATCH',  /^\/api\/guests\/(\d+)$/,          (m, body) => api.updateGuest(Number(m[1]), body)],
  ['DELETE', /^\/api\/guests\/(\d+)$/,          (m) => api.deleteGuest(Number(m[1]))],
  ['GET',    /^\/api\/dishes$/,                 () => api.listDishes()],
  ['POST',   /^\/api\/dishes$/,                 (m, body) => api.createDish(body)],
  ['GET',    /^\/api\/dishes\/(\d+)$/,          (m) => api.getDish(Number(m[1]))],
  ['PUT',    /^\/api\/dishes\/(\d+)$/,          (m, body) => api.updateDish(Number(m[1]), body)],
  ['PATCH',  /^\/api\/dishes\/(\d+)$/,          (m, body) => api.updateDish(Number(m[1]), body)],
  ['DELETE', /^\/api\/dishes\/(\d+)$/,          (m) => api.deleteDish(Number(m[1]))],
];

// ---------------------------------------------------------------- HTTP plumbing
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.map': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.woff': 'font/woff',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json',
};

function sendJson(res, status, obj) {
  const data = Buffer.from(JSON.stringify(obj));
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': data.length, 'Cache-Control': 'no-store' });
  res.end(data);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > MAX_BODY) {
      reject(new ApiError(400, `request body too large (max ${MAX_BODY / 1024} KB)`));
      return;
    }
    const chunks = [];
    let size = 0, done = false;
    const fail = err => { if (!done) { done = true; reject(err); } };
    req.on('data', c => {
      if (done) return;
      size += c.length;
      if (size > MAX_BODY) { fail(new ApiError(400, `request body too large (max ${MAX_BODY / 1024} KB)`)); req.resume(); return; }
      chunks.push(c);
    });
    req.on('end', () => { if (!done) { done = true; resolve(Buffer.concat(chunks).toString('utf8')); } });
    req.on('error', fail);
  });
}

function parseJson(text) {
  if (text.trim() === '') return {};
  try { return JSON.parse(text); } catch { throw new ApiError(400, 'request body is not valid JSON'); }
}

function serveStatic(req, res, pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname); } catch { res.writeHead(400); return res.end('Bad request'); }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = resolve(PUBLIC_DIR, '.' + rel);
  if (!file.startsWith(PUBLIC_DIR + sep)) { res.writeHead(404); return res.end('Not found'); }
  let st;
  try { st = statSync(file); } catch { res.writeHead(404); return res.end('Not found'); }
  if (!st.isFile()) { res.writeHead(404); return res.end('Not found'); }
  const data = readFileSync(file);
  res.writeHead(200, {
    'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream',
    'Content-Length': data.length,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(req.method === 'HEAD' ? undefined : data);
}

async function handleApi(req, res, pathname) {
  let pathMatched = false;
  for (const [method, re, handler] of ROUTES) {
    const m = pathname.match(re);
    if (!m) continue;
    pathMatched = true;
    if (req.method !== method) continue;
    let body = {};
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') body = parseJson(await readBody(req));
    const [status, out] = handler(m, body);
    return sendJson(res, status, out);
  }
  if (pathMatched) return sendJson(res, 405, { error: `method ${req.method} is not allowed here` });
  sendJson(res, 404, { error: 'unknown API route' });
}

const server = createServer((req, res) => {
  handle(req, res).catch(err => {
    const status = err instanceof ApiError ? err.status : 500;
    const message = err instanceof ApiError ? err.message : 'internal error';
    if (status === 500) console.error(err);
    if (!res.headersSent) sendJson(res, status, { error: message });
    else res.end();
    if (!req.readableEnded) req.resume();
  });
});

async function handle(req, res) {
  const { pathname } = new URL(req.url || '/', 'http://localhost');
  if (pathname === '/api' || pathname.startsWith('/api/')) return handleApi(req, res, pathname);
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain', Allow: 'GET, HEAD' });
    return res.end('Method not allowed');
  }
  return serveStatic(req, res, pathname);
}

process.on('unhandledRejection', err => console.error('unhandled rejection:', err));
process.on('uncaughtException', err => console.error('uncaught exception:', err));

server.listen(PORT, () => {
  console.log(`Double Down · Feast Board listening on http://localhost:${PORT} (db: ${DB_FILE})`);
});
