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

   Moderasi (hapus doa) lewat DELETE, butuh env var ADMIN_TOKEN.
   Dipakai oleh halaman /admin.
   ────────────────────────────────────────────────────────────── */

const crypto = require('crypto');

// Mengubah KEY berarti memulai buku tamu dari kosong.
// Data lama tidak hilang, hanya tidak lagi dibaca.
const KEY = 'doa:anugerah-7hari';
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

/* ── Handler ─────────────────────────────────────────────────── */

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  // Belum disambungkan ke Upstash: halaman akan pakai localStorage.
  if (!REST_URL || !REST_TOKEN) {
    return res.status(200).json({ configured: false, messages: [] });
  }

  try {
    if (req.method === 'GET') {
      const [rows] = await pipeline([['LRANGE', KEY, 0, MAX_RETURNED - 1]]);
      return res.status(200).json({ configured: true, messages: parseList(rows) });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});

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

    // Moderasi: hapus satu doa. Dipakai halaman /admin.
    if (req.method === 'DELETE') {
      if (!ADMIN_TOKEN) {
        return res.status(503).json({ error: 'Moderasi belum aktif: env var ADMIN_TOKEN belum diisi.' });
      }
      if (!isModerator(req)) {
        return res.status(401).json({ error: 'Token moderator salah.' });
      }

      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const id = clean(body.id, 64);
      if (!id) return res.status(400).json({ error: 'id doa tidak disertakan.' });

      // LREM butuh nilai persis seperti tersimpan, jadi cari barisnya dulu.
      const [rows] = await pipeline([['LRANGE', KEY, 0, -1]]);
      const raw = (rows || []).find((row) => {
        try { return JSON.parse(row).id === id; } catch (e) { return false; }
      });

      if (!raw) {
        return res.status(404).json({ error: 'Doa tidak ditemukan — mungkin sudah dihapus.' });
      }

      const [removed] = await pipeline([['LREM', KEY, 1, raw]]);
      return res.status(200).json({ ok: true, removed: Number(removed) });
    }

    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('[api/doa]', err);
    return res.status(500).json({ error: 'Gagal menghubungi penyimpanan.' });
  }
};
