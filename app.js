/* ──────────────────────────────────────────────────────────────
   Undangan Tahlil 40 Hari — logika halaman
   Semua yang perlu diubah ada di CONFIG di bawah ini.
   ────────────────────────────────────────────────────────────── */

const CONFIG = {
  // Waktu acara, format ISO lengkap dengan zona waktu.
  // +08:00 = WITA, +07:00 = WIB, +09:00 = WIT.
  eventISO: '2026-09-18T18:30:00+08:00',
  // Perkiraan lama acara (menit) — hanya dipakai untuk entri kalender.
  durationMinutes: 120,
  calendarTitle: 'Tahlil 40 Hari — Anugerah Muhammad Rizky Yasin',
  calendarLocation: 'Kediaman Keluarga Yasin, Kel. Kumersot, Kec. Ranowulu, Kota Bitung',
  // Cadangan kalau /api/doa belum tersambung ke Upstash.
  storageKey: 'doa-anugerah-40hari',
  maxStored: 200,
  // Doa yang selalu tampil paling bawah, dari keluarga.
  seedMessages: [
    { name: 'Ayah & Ibu', text: 'Semoga Allah menempatkanmu di tempat terbaik di sisi-Nya, Nak.' },
    { name: 'Sahabat', text: 'Al-Fatihah. Semoga keluarga yang ditinggalkan diberi kesabaran.' }
  ]
};

const $ = (id) => document.getElementById(id);

/* ── Hitung mundur ───────────────────────────────────────────── */

const targetMs = new Date(CONFIG.eventISO).getTime();
const pad = (n) => String(n).padStart(2, '0');

const els = {
  days: $('cd-days'),
  hours: $('cd-hours'),
  minutes: $('cd-minutes'),
  seconds: $('cd-seconds'),
  grid: $('count-grid'),
  live: $('count-live')
};

function tick() {
  const diff = targetMs - Date.now();
  const counting = diff > 0;

  els.grid.hidden = !counting;
  els.live.hidden = counting;
  if (!counting) return;

  const s = Math.floor(diff / 1000);
  els.days.textContent = pad(Math.floor(s / 86400));
  els.hours.textContent = pad(Math.floor((s % 86400) / 3600));
  els.minutes.textContent = pad(Math.floor((s % 3600) / 60));
  els.seconds.textContent = pad(s % 60);
}

if (Number.isFinite(targetMs)) {
  tick();
  setInterval(tick, 1000);
}

/* ── Tautan "Simpan ke Kalender" ─────────────────────────────── */

function gcalStamp(ms) {
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

if (Number.isFinite(targetMs)) {
  const endMs = targetMs + CONFIG.durationMinutes * 60 * 1000;
  $('calendar-link').href =
    'https://calendar.google.com/calendar/render?action=TEMPLATE' +
    '&text=' + encodeURIComponent(CONFIG.calendarTitle) +
    '&dates=' + gcalStamp(targetMs) + '/' + gcalStamp(endMs) +
    '&location=' + encodeURIComponent(CONFIG.calendarLocation);
}

/* ── Doa & ucapan ────────────────────────────────────────────────
   Dua mode, ditentukan otomatis saat halaman dibuka:
   · 'server' — /api/doa tersambung ke Upstash, doa terlihat semua orang
   · 'local'  — API belum siap (mis. buka file langsung / dev tanpa
                Upstash), doa disimpan di perangkat sendiri
   ────────────────────────────────────────────────────────────── */

const API = '/api/doa';

const listEl = $('wish-list');
const countEl = $('wish-count');
const formEl = $('wish-form');
const nameEl = $('wish-name');
const textEl = $('wish-text');
const hpEl = $('wish-website');
const btnEl = $('wish-submit');
const statusEl = $('wish-status');

let mode = 'local';
let submissions = [];
let sending = false;

function loadLocal() {
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG.storageKey) || 'null');
    if (Array.isArray(saved)) return saved;
  } catch (e) { /* penyimpanan tidak tersedia */ }
  return [];
}

function persistLocal(list) {
  try {
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(list.slice(0, CONFIG.maxStored)));
  } catch (e) { /* mode privat / kuota penuh — abaikan */ }
}

function setStatus(text, isError) {
  statusEl.textContent = text || '';
  statusEl.hidden = !text;
  statusEl.classList.toggle('wishes__status--error', Boolean(isError));
}

function render() {
  const all = submissions.concat(CONFIG.seedMessages);

  listEl.replaceChildren(...all.map((m) => {
    const item = document.createElement('div');
    item.className = 'wish';

    const name = document.createElement('span');
    name.className = 'wish__name';
    name.textContent = m.name;

    const text = document.createElement('span');
    text.className = 'wish__text';
    text.textContent = m.text;

    item.append(name, text);
    return item;
  }));

  countEl.textContent = all.length + ' doa & ucapan';
}

async function refresh() {
  try {
    const res = await fetch(API, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);

    const data = await res.json();
    if (data.configured) {
      mode = 'server';
      submissions = Array.isArray(data.messages) ? data.messages : [];
      render();
      return;
    }
  } catch (e) { /* API tidak ada / offline — pakai penyimpanan lokal */ }

  if (mode !== 'local') return;
  submissions = loadLocal();
  render();
}

formEl.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (sending) return;

  const name = nameEl.value.trim();
  const text = textEl.value.trim();
  if (!name || !text) {
    setStatus('Mohon isi nama dan doa terlebih dahulu.', true);
    (!name ? nameEl : textEl).focus();
    return;
  }

  if (mode === 'local') {
    submissions = [{ name, text, ts: Date.now() }].concat(submissions);
    persistLocal(submissions);
    nameEl.value = '';
    textEl.value = '';
    render();
    listEl.scrollTop = 0;
    setStatus('Tersimpan di perangkat ini (server belum tersambung).');
    return;
  }

  sending = true;
  btnEl.disabled = true;
  setStatus('Mengirim…');

  try {
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, text, website: hpEl.value })
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setStatus(data.error || 'Gagal mengirim doa. Mohon coba lagi.', true);
      return;
    }

    if (data.message) submissions = [data.message].concat(submissions);
    nameEl.value = '';
    textEl.value = '';
    render();
    listEl.scrollTop = 0;
    setStatus('Terima kasih, doa Anda sudah terkirim.');
  } catch (err) {
    setStatus('Tidak dapat terhubung. Periksa koneksi lalu coba lagi.', true);
  } finally {
    sending = false;
    btnEl.disabled = false;
  }
});

// Muat cepat dari penyimpanan lokal, lalu ganti dengan data server bila ada.
submissions = loadLocal();
render();
refresh();

// Segarkan daftar saat tamu kembali membuka tab.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && mode === 'server' && !sending) refresh();
});
