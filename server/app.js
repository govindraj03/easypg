import express from 'express';
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openDb } from './db.js';
import { AMENITIES, CITIES, SHARING, SLOTS, WHO, indiaDate } from '../shared/options.js';

const scrypt = promisify(scryptCb);
const SESSION_DAYS = 30;

class Problem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
const hash = (token) => createHash('sha256').update(token).digest('hex');

async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await scrypt(password, salt, 64)).toString('hex')}`;
}
async function checkPassword(password, stored) {
  const [salt, key] = stored.split(':');
  // Hash even when there is nothing to compare, so timing doesn't reveal which emails exist.
  const tried = await scrypt(password, Buffer.from(salt, 'hex'), 64);
  return Boolean(key) && timingSafeEqual(tried, Buffer.from(key, 'hex'));
}

function text(value, label, min, max) {
  const s = typeof value === 'string' ? value.trim() : '';
  if (s.length < min) throw new Problem(400, min === 1 ? `Add ${label}.` : `Make ${label} at least ${min} characters.`);
  if (s.length > max) throw new Problem(400, `Keep ${label} under ${max} characters.`);
  return s;
}
function choice(value, allowed, message) {
  if (typeof value !== 'string' || !allowed.includes(value)) throw new Problem(400, message);
  return value;
}
function phoneNumber(value) {
  const digits = String(value ?? '').replace(/[\s-]/g, '').replace(/^(\+91|0)/, '');
  if (!/^[6-9]\d{9}$/.test(digits)) throw new Problem(400, 'Enter a 10-digit Indian mobile number.');
  return digits;
}

function readListing(body) {
  const out = {
    name: text(body.name, 'a name for the PG', 3, 60),
    city: choice(body.city, CITIES, 'Choose a city.'),
    area: text(body.area, 'the area', 2, 60),
    landmark: text(body.landmark ?? '', 'the landmark', 0, 100),
    who: choice(body.who, Object.keys(WHO), 'Choose who can stay.'),
    about: text(body.about, 'the description', 30, 1200),
    deposit_months: Number(body.deposit_months),
  };
  for (const kind of Object.keys(SHARING)) {
    const v = body[kind];
    if (v === null || v === undefined || v === '') { out[kind] = null; continue; }
    const rent = Number(v);
    if (!Number.isInteger(rent) || rent < 1000 || rent > 200000) {
      throw new Problem(400, 'Rent must be a whole number between ₹1,000 and ₹2,00,000 a month.');
    }
    out[kind] = rent;
  }
  if (!out.single && !out.double && !out.triple) throw new Problem(400, 'Add the rent for at least one room type.');
  if (!Number.isInteger(out.deposit_months) || out.deposit_months < 0 || out.deposit_months > 12) {
    throw new Problem(400, 'Deposit must be between 0 and 12 months of rent.');
  }
  if (!Array.isArray(body.amenities) || body.amenities.some((a) => !AMENITIES.includes(a))) {
    throw new Problem(400, 'Choose amenities from the list.');
  }
  out.amenities = JSON.stringify([...new Set(body.amenities)]);
  const okPhoto = /^\/(uploads\/[a-f0-9]{32}\.(jpg|png|webp)|photos\/pg-\d+-[ab]\.jpg)$/;
  if (!Array.isArray(body.photos) || body.photos.length < 1 || body.photos.length > 8
    || body.photos.some((p) => typeof p !== 'string' || !okPhoto.test(p))) {
    throw new Problem(400, 'Add between 1 and 8 photos.');
  }
  out.photos = JSON.stringify(body.photos);
  return out;
}

function showListing(row) {
  const { owner_id, single, double, triple, amenities, photos, paused, sample, ...rest } = row;
  const rents = { single, double, triple };
  return {
    ...rest, rents, from: Math.min(...Object.values(rents).filter(Boolean)),
    amenities: JSON.parse(amenities), photos: JSON.parse(photos),
    paused: Boolean(paused), sample: Boolean(sample),
  };
}

function imageType(buf) {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (buf.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

/** Allows `max` tries per address in each window. Held in memory, so it resets on restart. */
function limiter(max, minutes) {
  const seen = new Map();
  return (req, _res, next) => {
    const now = Date.now();
    if (seen.size > 5000) for (const [k, v] of seen) if (v.until < now) seen.delete(k);
    let entry = seen.get(req.ip);
    if (!entry || entry.until < now) seen.set(req.ip, entry = { count: 0, until: now + minutes * 60_000 });
    next(++entry.count > max ? new Problem(429, 'Too many tries. Wait a few minutes and try again.') : undefined);
  };
}

export function createApp({ dataDir = 'data' } = {}) {
  const db = openDb(dataDir);
  const app = express();
  app.locals.db = db;
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));
  app.use((_req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY' });
    next();
  });
  app.use('/uploads', express.static(resolve(dataDir, 'uploads'), { maxAge: '1y', immutable: true, fallthrough: false }));

  const api = express.Router();
  app.use('/api', api);
  api.use(express.json({ limit: '50kb' }));
  api.use((req, _res, next) => {
    const token = /(?:^|;\s*)eazypg=([a-f0-9]{64})/.exec(req.headers.cookie ?? '')?.[1];
    req.user = token && db.prepare(`SELECT u.id, u.name, u.email, u.phone FROM sessions s
      JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?`).get(hash(token), Date.now());
    req.token = token;
    next();
  });
  const signedIn = (req, _res, next) => next(req.user ? undefined : new Problem(401, 'Sign in to do that.'));
  const cookie = (req) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });

  function startSession(req, res, userId) {
    const token = randomBytes(32).toString('hex');
    const ms = SESSION_DAYS * 86_400_000;
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hash(token), userId, Date.now() + ms);
    res.cookie('eazypg', token, { ...cookie(req), maxAge: ms });
    return db.prepare('SELECT id, name, email, phone FROM users WHERE id = ?').get(userId);
  }

  // Accounts
  api.get('/me', (req, res) => res.json(req.user ?? null));

  api.post('/signup', limiter(20, 60), wrap(async (req, res) => {
    const name = text(req.body.name, 'your name', 2, 60);
    const email = text(req.body.email, 'your email', 1, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Problem(400, 'Enter a valid email address.');
    const phone = phoneNumber(req.body.phone);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 200) throw new Problem(400, 'Use a password of at least 8 characters.');
    const stored = await hashPassword(password);
    const { changes, lastInsertRowid } = db.prepare(
      'INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING',
    ).run(name, email, phone, stored);
    if (!changes) throw new Problem(409, 'That email already has an account. Sign in instead.');
    res.status(201).json(startSession(req, res, lastInsertRowid));
  }));

  api.post('/login', limiter(20, 15), wrap(async (req, res) => {
    const email = String(req.body.email ?? '').trim().toLowerCase();
    const user = db.prepare('SELECT id, password FROM users WHERE email = ?').get(email);
    const ok = await checkPassword(String(req.body.password ?? '').slice(0, 200), user?.password ?? 'disabled');
    if (!ok) throw new Problem(401, 'That email and password don’t match.');
    res.json(startSession(req, res, user.id));
  }));

  api.post('/logout', (req, res) => {
    if (req.token) db.prepare('DELETE FROM sessions WHERE token = ?').run(hash(req.token));
    res.clearCookie('eazypg', cookie(req)).json({ ok: true });
  });

  // Listings
  api.get('/listings', (req, res) => {
    const { city, who, sharing, max, q, sort } = req.query;
    const where = ['paused = 0'];
    const args = [];
    if (CITIES.includes(city)) { where.push('city = ?'); args.push(city); }
    // Someone looking for a women's PG can also stay where anyone is welcome.
    if (who === 'women' || who === 'men') { where.push("who IN (?, 'anyone')"); args.push(who); }
    const kinds = Object.hasOwn(SHARING, String(sharing)) ? [sharing] : Object.keys(SHARING);
    const limit = Number(max) > 0 ? Number(max) : 1e9;
    where.push(`(${kinds.map((k) => `${k} <= ?`).join(' OR ')})`);
    args.push(...kinds.map(() => limit));
    if (typeof q === 'string' && q.trim()) {
      where.push("(name || ' ' || area || ' ' || city || ' ' || landmark) LIKE ? ESCAPE '\\'");
      args.push(`%${q.trim().slice(0, 60).replace(/[\\%_]/g, '\\$&')}%`);
    }
    const rows = db.prepare(`SELECT * FROM listings WHERE ${where.join(' AND ')} ORDER BY sample, id DESC`)
      .all(...args).map(showListing);
    const price = (l) => (kinds.length === 1 ? l.rents[kinds[0]] : l.from);
    if (sort === 'low') rows.sort((a, b) => price(a) - price(b));
    if (sort === 'high') rows.sort((a, b) => price(b) - price(a));
    res.json(rows);
  });

  const findListing = (id) => {
    const row = db.prepare('SELECT * FROM listings WHERE id = ?').get(Number(id) || 0);
    if (!row) throw new Problem(404, 'We couldn’t find that PG.');
    return row;
  };
  const ownListing = (req) => {
    const row = findListing(req.params.id);
    if (row.owner_id !== req.user.id) throw new Problem(403, 'Only the owner can change this PG.');
    return row;
  };

  api.get('/listings/:id', wrap((req, res) => {
    const row = findListing(req.params.id);
    const mine = row.owner_id === req.user?.id;
    if (row.paused && !mine) throw new Problem(404, 'This PG isn’t taking visits right now.');
    const visit = req.user && db.prepare(`SELECT id, date, slot, status FROM visits
      WHERE listing_id = ? AND user_id = ? AND status IN ('pending', 'confirmed')`).get(row.id, req.user.id);
    res.json({ ...showListing(row), mine, visit: visit ?? null });
  }));

  api.post('/listings', signedIn, wrap((req, res) => {
    const l = { owner_id: req.user.id, ...readListing(req.body) };
    const keys = Object.keys(l);
    const { lastInsertRowid } = db.prepare(
      `INSERT INTO listings (${keys}) VALUES (${keys.map(() => '?')})`).run(...Object.values(l));
    res.status(201).json({ id: Number(lastInsertRowid) });
  }));

  api.put('/listings/:id', signedIn, wrap((req, res) => {
    const { id } = ownListing(req);
    const l = readListing(req.body);
    db.prepare(`UPDATE listings SET ${Object.keys(l).map((k) => `${k} = ?`)}, sample = 0 WHERE id = ?`)
      .run(...Object.values(l), id);
    res.json({ id });
  }));

  api.patch('/listings/:id', signedIn, wrap((req, res) => {
    const { id } = ownListing(req);
    db.prepare('UPDATE listings SET paused = ? WHERE id = ?').run(req.body.paused ? 1 : 0, id);
    res.json({ id });
  }));

  api.post('/uploads', signedIn, limiter(60, 60),
    express.raw({ type: 'image/*', limit: '6mb' }), wrap(async (req, res) => {
      const type = Buffer.isBuffer(req.body) && imageType(req.body);
      if (!type) throw new Problem(400, 'Upload a JPG, PNG or WebP photo.');
      const file = `${randomBytes(16).toString('hex')}.${type}`;
      await writeFile(join(dataDir, 'uploads', file), req.body);
      res.status(201).json({ url: `/uploads/${file}` });
    }));

  // Visits
  api.post('/visits', signedIn, wrap((req, res) => {
    const l = findListing(req.body.listing_id);
    if (l.paused) throw new Problem(409, 'This PG isn’t taking visits right now.');
    if (l.owner_id === req.user.id) throw new Problem(400, 'This is your own PG.');
    const { date } = req.body;
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))
      || date < indiaDate(1) || date > indiaDate(60)) {
      throw new Problem(400, 'Choose a day from tomorrow up to 60 days ahead.');
    }
    const slot = choice(req.body.slot, SLOTS, 'Choose a time of day.');
    const sharing = choice(req.body.sharing, Object.keys(SHARING).filter((k) => l[k]), 'Choose a room type this PG has.');
    const note = text(req.body.note ?? '', 'your note', 0, 500);
    const { changes, lastInsertRowid } = db.prepare(`INSERT INTO visits (listing_id, user_id, date, slot, sharing, note)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`).run(l.id, req.user.id, date, slot, sharing, note);
    if (!changes) throw new Problem(409, 'You already have a visit booked here.');
    res.status(201).json({ id: Number(lastInsertRowid), date, slot, status: 'pending' });
  }));

  api.patch('/visits/:id', signedIn, wrap((req, res) => {
    const v = db.prepare(`SELECT v.*, l.owner_id FROM visits v JOIN listings l ON l.id = v.listing_id
      WHERE v.id = ?`).get(Number(req.params.id) || 0);
    if (!v || (v.user_id !== req.user.id && v.owner_id !== req.user.id)) throw new Problem(404, 'We couldn’t find that visit.');
    const open = v.status === 'pending' || v.status === 'confirmed';
    const { status } = req.body;
    const allowed = v.user_id === req.user.id
      ? open && status === 'cancelled'
      : (v.status === 'pending' && status === 'confirmed') || (open && status === 'declined');
    if (!allowed) throw new Problem(409, 'That visit can’t be changed any more.');
    db.prepare('UPDATE visits SET status = ? WHERE id = ?').run(status, v.id);
    res.json({ id: v.id, status });
  }));

  // Everything on the account page
  api.get('/account', signedIn, (req, res) => {
    const id = req.user.id;
    res.json({
      // The owner's number is shared only once they confirm the visit.
      visits: db.prepare(`SELECT v.id, v.listing_id, v.date, v.slot, v.sharing, v.status, l.name, l.area, l.city, l.sample,
          CASE WHEN v.status = 'confirmed' THEN o.name END AS owner, CASE WHEN v.status = 'confirmed' THEN o.phone END AS phone
        FROM visits v JOIN listings l ON l.id = v.listing_id JOIN users o ON o.id = l.owner_id
        WHERE v.user_id = ? ORDER BY v.id DESC`).all(id),
      requests: db.prepare(`SELECT v.id, v.listing_id, v.date, v.slot, v.sharing, v.status, v.note, l.name, u.name AS guest, u.phone
        FROM visits v JOIN listings l ON l.id = v.listing_id JOIN users u ON u.id = v.user_id
        WHERE l.owner_id = ? ORDER BY v.status = 'pending' DESC, v.date DESC, v.id DESC`).all(id),
      listings: db.prepare('SELECT * FROM listings WHERE owner_id = ? ORDER BY id DESC').all(id).map(showListing),
      saved: db.prepare(`SELECT l.* FROM saved s JOIN listings l ON l.id = s.listing_id
        WHERE s.user_id = ? AND l.paused = 0 ORDER BY s.rowid DESC`).all(id).map(showListing),
    });
  });

  api.get('/saved', (req, res) => res.json(req.user
    ? db.prepare('SELECT listing_id FROM saved WHERE user_id = ?').all(req.user.id).map((r) => r.listing_id) : []));
  api.put('/saved/:id', signedIn, wrap((req, res) => {
    db.prepare('INSERT OR IGNORE INTO saved VALUES (?, ?)').run(req.user.id, findListing(req.params.id).id);
    res.json({ ok: true });
  }));
  api.delete('/saved/:id', signedIn, (req, res) => {
    db.prepare('DELETE FROM saved WHERE user_id = ? AND listing_id = ?').run(req.user.id, Number(req.params.id) || 0);
    res.json({ ok: true });
  });

  api.use((_req, _res, next) => next(new Problem(404, 'Nothing here.')));
  app.use((err, _req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status ?? 500;
    if (status >= 500) console.error(err);
    const message = err instanceof Problem ? err.message
      : status === 413 ? 'That file is too large.'
      : status < 500 ? 'That request couldn’t be read.' : 'Something went wrong on our side. Try again.';
    res.status(status).json({ message });
  });
  return app;
}
