# Undangan Tahlil 7 Hari — Anugerah Muhammad Rizky Yasin

Situs undangan satu halaman. **Tanpa framework, tanpa build step, tanpa dependency.**
Buku tamu doa memakai satu serverless function + Upstash Redis — opsional, halaman
tetap jalan tanpanya.

> **Mau langsung deploy?** Ikuti [`DEPLOYMENT.md`](./DEPLOYMENT.md) — panduan
> berurutan dengan checklist, mulai dari nol sampai buku tamu dan moderasi aktif.

```
index.html      struktur & seluruh teks undangan
styles.css      seluruh tampilan (warna, tipografi, layout)
app.js          hitung mundur, tautan kalender, buku tamu  ← ubah CONFIG di sini
admin.html      halaman moderasi, dibuka di /admin
api/doa.js      endpoint buku tamu (GET baca, POST kirim, DELETE hapus)
assets/         foto almarhum
vercel.json     clean URL + cache header
```

## Menjalankan di lokal

**Cepat, tanpa apa pun:**

```bash
npx serve .
```

Tampilan, hitung mundur, dan tombol kalender jalan normal. Buku tamu otomatis
jatuh ke mode lokal (tersimpan di browser sendiri) karena `/api/doa` belum hidup.

**Lengkap dengan API dan Redis sungguhan:**

```bash
npm i -g vercel
vercel login
vercel link
vercel env pull        # menulis ke .env.local
vercel dev
```

`vercel dev` menjalankan halaman **dan** `api/doa.js` di `http://localhost:3000`,
persis seperti di produksi. Lakukan setelah Upstash disambungkan
(lihat [`DEPLOYMENT.md`](./DEPLOYMENT.md) Langkah 3).

Belum punya project Vercel? Salin `.env.example` jadi `.env.local` dan isi
sendiri — lihat komentar di dalamnya.

## Dua mode buku tamu

Halaman menentukan modenya sendiri saat dibuka:

- **server** — `/api/doa` tersambung ke Upstash. Doa terlihat semua orang.
- **lokal** — API belum siap (mis. dibuka langsung dari file, atau Upstash belum
  disambungkan). Doa disimpan di perangkat sendiri, dan di bawah form tertulis
  "Tersimpan di perangkat ini".

Artinya halaman tidak pernah tampak rusak, apa pun kondisi backend-nya.

## Yang sudah dijaga di `api/doa.js`

- Batas 8 kiriman per IP per jam
- Nama maks. 60 karakter, doa maks. 500 karakter
- Honeypot: field tersembunyi yang hanya diisi bot → kiriman diabaikan diam-diam
- Karakter kontrol dibuang; teks ditampilkan sebagai teks, bukan HTML
- Menyimpan maks. 500 doa terakhir, menampilkan 100 terbaru
- `DELETE` butuh header `Authorization: Bearer <ADMIN_TOKEN>`, dibandingkan
  secara timing-safe

## Env var

| Nama | Wajib? | Guna |
|---|---|---|
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | untuk buku tamu bersama | Diisi otomatis oleh integrasi Upstash di Vercel |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | alternatif | Kalau kredensial disalin manual dari console Upstash |
| `ADMIN_TOKEN` | untuk moderasi | Token halaman `/admin`. Tanpa ini, tombol Hapus nonaktif |

Tanpa satu pun env var di atas, situs tetap live — buku tamu jalan dalam mode lokal.

## Mengubah isi

| Yang ingin diubah | Di mana |
|---|---|
| Nama, tanggal, alamat, seluruh kalimat | `index.html` (teksnya polos, cari langsung) |
| Tanggal & jam hitung mundur + kalender | `CONFIG.eventISO` di `app.js` |
| Link Google Maps | atribut `href` pada `id="maps-link"` di `index.html` |
| Judul & lokasi entri Google Calendar | `CONFIG.calendarTitle` / `CONFIG.calendarLocation` |
| Doa bawaan yang selalu tampil paling bawah | `CONFIG.seedMessages` di `app.js` |
| Warna | variabel `--gold`, `--cream`, dst. di `:root` `styles.css` |
| Batas anti-spam | `RATE_LIMIT` / `RATE_WINDOW` di `api/doa.js` |

`eventISO` memakai offset zona waktu: `+08:00` WITA, `+07:00` WIB, `+09:00` WIT.
Hitung mundur dan entri kalender ikut otomatis begitu nilai ini diubah.

## Catatan foto

`assets/foto-almarhum.jpg` diberi nada monokrom hangat lewat CSS agar menyatu
dengan palet halaman. Untuk memakai warna asli, hapus baris `filter:` pada
`.profile__photo` di `styles.css`. Untuk mengganti foto, timpa file tersebut —
potret 4:5 paling pas; framing diatur `object-position: 50% 30%`.
