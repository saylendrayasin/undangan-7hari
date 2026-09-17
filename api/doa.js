/* ──────────────────────────────────────────────────────────────
   /api/doa — buku tamu doa & ucapan
   Penyimpanan: Upstash Redis lewat REST API (tanpa dependency).

   Env var (otomatis terisi kalau Upstash disambungkan lewat
   dashboard Vercel → Storage; nama alternatif dipakai kalau Anda
   menyalin kredensial manual dari console Upstash):
     KV_REST_API_URL   / UPSTASH_REDIS_REST_URL
     KV_REST_API_TOKEN / UPSTASH_REDIS_REST_TOKEN

   Kalau env var belum ada, endpoint ini tetap balas 200 dengan
   configured:false — halaman lalu jatuh ke localStorage, jadi
   tampilan tidak pernah rusak saat dev.

   Moderasi lewat halaman /admin, butuh env var ADMIN_TOKEN:
     GET    ?all=1&set=<id>        semua doa satu dataset (untuk ekspor)
     DELETE { id, set }            hapus satu doa
     DELETE { clear: true, set }   kosongkan satu dataset
   ────────────────────────────────────────────────────────────── */

const crypto = require('crypto');

// Tiap acara punya kunci sendiri. CURRENT = yang dibaca & ditulis
// halaman undangan; sisanya hanya bisa diekspor/dikosongkan dari /admin.
const DATASETS = {
  '40hari': 'doa:anugerah-40hari',
  '7hari': 'doa:anugerah-7hari'
};
const CURRENT = '40hari';
const KEY = DATASETS[CURRENT];
const RL_PREFIX = 'rl:doa:';

const MAX_STORED = 500;   // doa tersimpan di Redis
const MAX_RETURNED = 100; // doa dikirim ke halaman
const MAX_NAME = 60;
const MAX_TEXT = 500;
const RATE_LIMIT = 8;     // kiriman per IP...
const RATE_WINDOW = 3600; // ...per 1 jam

const REST_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REST_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN;

/* ── Klien Redis seadanya ────────────────────────────────────── */

async function pipeline(commands) {
  const res = await fetch(REST_URL.replace(/\/+$/, '') + '/pipeline', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + REST_TOKEN,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(commands)
  });

  if (!res.ok) {
    throw new Error('Upstash HTTP ' + res.status + ': ' + (await res.text()).slice(0, 200));
  }

  const results = await res.json();
  const failed = results.find((r) => r && r.error);
  if (failed) throw new Error('Upstash: ' + failed.error);
  return results.map((r) => r.result);
}

/* ── Pembersihan input ───────────────────────────────────────── */

// Buang karakter kontrol. Varian kedua menyisakan \n untuk isi doa.
const CONTROL = /[\u0000-\u001F\u007F]/g;
const CONTROL_KEEP_NEWLINE = /[\u0000-\u0009\u000B-\u001F\u007F]/g;

function clean(value, maxLength, allowNewlines) {
  if (typeof value !== 'string') return '';
  let out = value.replace(allowNewlines ? CONTROL_KEEP_NEWLINE : CONTROL, '');
  if (allowNewlines) out = out.replace(/\n{3,}/g, '\n\n');
  return out.trim().slice(0, maxLength);
}

function parseList(rows) {
  if (!Array.isArray(rows)) return [];
  const out = [];
  for (const row of rows) {
    try {
      const m = JSON.parse(row);
      if (m && typeof m.name === 'string' && typeof m.text === 'string') {
        out.push({ id: m.id || null, name: m.name, text: m.text, ts: m.ts || null });
      }
    } catch (e) { /* baris rusak — lewati */ }
  }
  return out;
}

// Perbandingan token tahan timing attack.
function isModerator(req) {
  if (!ADMIN_TOKEN) return false;
  const header = String(req.headers.authorization || '');
  const given = header.startsWith('Bearer ') ? header.slice(7) : '';
  const a = Buffer.from(given);
  const b = Buffer.from(ADMIN_TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function datasetKey(value) {
  const set = typeof value === 'string' && value ? value : CURRENT;
  return Object.prototype.hasOwnProperty.call(DATASETS, set) ? DATASETS[set] : null;
}

function readBody(req) {
  return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
}

function denyModerator(req, res) {
  if (!ADMIN_TOKEN) {
    res.status(503).json({ error: 'Moderasi belum aktif: env var ADMIN_TOKEN belum diisi.' });
    return true;
  }
  if (!isModerator(req)) {
    res.status(401).json({ error: 'Token moderator salah.' });
    return true;
  }
  return false;
}

/* ── Handler ─────────────────────────────────────────────────── */

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  // Belum disambungkan ke Upstash: halaman akan pakai localStorage.
  if (!REST_URL || !REST_TOKEN) {
    return res.status(200).json({ configured: false, messages: [] });
  }

  try {
    if (req.method === 'GET') {
      const query = req.query || {};

      // Ekspor admin: semua doa dari dataset yang dipilih.
      if (query.all) {
        if (denyModerator(req, res)) return;
        const key = datasetKey(query.set);
        if (!key) return res.status(400).json({ error: 'Dataset tidak dikenal.' });
        const [rows] = await pipeline([['LRANGE', key, 0, -1]]);
        return res.status(200).json({
          configured: true,
          set: query.set || CURRENT,
          datasets: Object.keys(DATASETS),
          current: CURRENT,
          messages: parseList(rows)
        });
      }

      const [rows] = await pipeline([['LRANGE', KEY, 0, MAX_RETURNED - 1]]);
      return res.status(200).json({ configured: true, messages: parseList(rows) });
    }

    if (req.method === 'POST') {
      const body = readBody(req);

      // Honeypot: bot mengisi semua field, manusia tidak melihat yang ini.
      if (clean(body.website, 100)) {
        return res.status(200).json({ ok: true, ignored: true });
      }

      const name = clean(body.name, MAX_NAME);
      const text = clean(body.text, MAX_TEXT, true);
      if (!name || !text) {
        return res.status(400).json({ error: 'Nama dan doa tidak boleh kosong.' });
      }

      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
      const rlKey = RL_PREFIX + ip;
      const [hits] = await pipeline([
        ['INCR', rlKey],
        ['EXPIRE', rlKey, RATE_WINDOW]
      ]);

      if (Number(hits) > RATE_LIMIT) {
        return res.status(429).json({ error: 'Terlalu banyak kiriman. Coba lagi nanti.' });
      }

      const message = { id: crypto.randomUUID(), name, text, ts: Date.now() };
      await pipeline([
        ['LPUSH', KEY, JSON.stringify(message)],
        ['LTRIM', KEY, 0, MAX_STORED - 1]
      ]);

      return res.status(201).json({ ok: true, message });
    }

    // Moderasi: hapus satu doa, atau kosongkan satu dataset.
    if (req.method === 'DELETE') {
      if (denyModerator(req, res)) return;

      const body = readBody(req);
      const key = datasetKey(body.set);
      if (!key) return res.status(400).json({ error: 'Dataset tidak dikenal.' });

      if (body.clear === true) {
        const [removed] = await pipeline([['DEL', key]]);
        return res.status(200).json({ ok: true, cleared: Number(removed) > 0 });
      }

      const id = clean(body.id, 64);
      if (!id) return res.status(400).json({ error: 'id doa tidak disertakan.' });

      // LREM butuh nilai persis seperti tersimpan, jadi cari barisnya dulu.
      const [rows] = await pipeline([['LRANGE', key, 0, -1]]);
      const raw = (rows || []).find((row) => {
        try { return JSON.parse(row).id === id; } catch (e) { return false; }
      });

      if (!raw) {
        return res.status(404).json({ error: 'Doa tidak ditemukan — mungkin sudah dihapus.' });
      }

      const [removed] = await pipeline([['LREM', key, 1, raw]]);
      return res.status(200).json({ ok: true, removed: Number(removed) });
    }

    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('[api/doa]', err);
    return res.status(500).json({ error: 'Gagal menghubungi penyimpanan.' });
  }
};
