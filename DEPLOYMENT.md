# Panduan Deploy — Undangan Tahlil 7 Hari

Ikuti berurutan. Tandai ✅ setiap selesai. Total sekitar 15 menit.

Semua langkah gratis. Tidak ada yang butuh kartu kredit.

---

## Langkah 0 — Siapkan akun

- [ ] Akun **Vercel** → [vercel.com/signup](https://vercel.com/signup) (login pakai GitHub paling praktis)
- [ ] Akun **GitHub** (opsional, tapi disarankan — lihat Langkah 1)
- [ ] **Node.js** terpasang di komputer → cek dengan `node -v`

---

## Langkah 1 — Deploy pertama

Pilih **salah satu** cara.

### Cara A — lewat GitHub (disarankan)

Kelebihannya: tiap kali Anda ubah teks lalu `git push`, situs otomatis diperbarui.

- [ ] Buat repo baru di GitHub (boleh private)
- [ ] Dari dalam folder project ini:

```bash
git init
git add .
git commit -m "Undangan tahlil 7 hari"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```

- [ ] Buka [vercel.com/new](https://vercel.com/new) → **Import** repo tadi
- [ ] Framework Preset: **Other**. Build Command dan Output Directory **dikosongkan**
- [ ] Klik **Deploy**

### Cara B — tanpa Git

```bash
npm i -g vercel
vercel login
vercel --prod
```

Jalankan dari dalam folder ini. Semua pertanyaan bisa dijawab default (Enter).

- [ ] Catat URL hasil deploy, misalnya `https://undangan-7hari-abc123.vercel.app`

> Sampai di sini situs sudah hidup dan bisa dibagikan. Buku tamu masih mode lokal
> (tiap orang hanya melihat kirimannya sendiri) sampai Langkah 3 selesai.

---

## Langkah 2 — Perbaiki tampilan link WhatsApp

Tanpa langkah ini, link yang dibagikan tampil polos tanpa foto dan judul.

- [ ] Buka `index.html`, cari dua baris ini (ada di bagian atas):

```html
<meta property="og:url"   content="https://undangan-7hari.vercel.app/" />
<meta property="og:image" content="https://undangan-7hari.vercel.app/assets/foto-almarhum.jpg" />
```

- [ ] Ganti `https://undangan-7hari.vercel.app` dengan URL asli dari Langkah 1.
      Harus URL lengkap — path relatif tidak dibaca WhatsApp.
- [ ] Simpan, lalu deploy ulang: `git push` (Cara A) atau `vercel --prod` (Cara B)
- [ ] Uji: kirim link ke diri sendiri di WhatsApp, pastikan foto dan judul muncul

> WhatsApp menyimpan cache pratinjau. Kalau masih polos, coba tambahkan `?v=2`
> di ujung link saat mengetes ulang.

---

## Langkah 3 — Nyalakan buku tamu (Upstash Redis)

Supaya doa yang dikirim tamu terlihat oleh semua orang, bukan hanya di HP-nya sendiri.

- [ ] Buka dashboard Vercel → pilih project undangan → tab **Storage**
- [ ] **Create Database** → pilih **Upstash** → **Redis**
- [ ] Nama bebas, mis. `undangan-doa`
- [ ] Region: **Singapore** (paling dekat dengan tamu di Indonesia)
- [ ] Saat ditanya project mana yang disambungkan, pilih project undangan ini
- [ ] **Redeploy**: tab **Deployments** → titik tiga (⋯) pada deploy paling atas → **Redeploy**

Langkah redeploy itu wajib. Env var hanya dibaca oleh deployment baru, jadi
deployment lama tetap tidak melihat kredensial Upstash.

- [ ] Uji: buka situs, kirim satu doa, lalu buka situs dari HP lain.
      Doa itu harus terlihat.

Kalau di bawah form masih tertulis "Tersimpan di perangkat ini (server belum
tersambung)", berarti redeploy belum jalan atau belum selesai.

### Batas gratis Upstash

| Batas | Nilai |
|---|---|
| Ukuran data | 256 MB |
| Perintah / bulan | 500.000 |
| Perintah / hari | 10.000 |
| Bandwidth / bulan | 10 GB |

Satu tamu membuka halaman = 1 perintah. Satu kiriman doa = 3 perintah.
Ribuan tamu tidak akan mendekati batas. Kalau batas harian terlampaui,
perintah berikutnya ditolak — bukan ditagih.

---

## Langkah 4 — Nyalakan moderasi (hapus doa)

Supaya Anda bisa menghapus kiriman iseng atau tidak pantas.

- [ ] Buat token acak. Jalankan di terminal:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

Salin hasilnya. Ini seperti password — jangan dibagikan, jangan di-commit ke Git.

- [ ] Dashboard Vercel → project → **Settings** → **Environment Variables**
- [ ] Tambah variabel:
      - Name: `ADMIN_TOKEN`
      - Value: token dari perintah di atas
      - Environment: centang **Production**, **Preview**, **Development**
- [ ] **Redeploy** lagi (sama seperti Langkah 3)

### Cara memakainya

- [ ] Buka `https://DOMAIN-ANDA.vercel.app/admin`
- [ ] Tempel token di kolom "Token moderator" → **Buka**
- [ ] Semua doa muncul dengan nama, waktu kirim, dan tombol **Hapus**

Halaman `/admin` tidak ditautkan dari undangan dan sudah ditandai `noindex`,
jadi tidak muncul di Google. Yang menjaganya adalah token — siapa pun yang tahu
token bisa menghapus, jadi simpan baik-baik.

Kalau `ADMIN_TOKEN` belum diisi, tombol Hapus akan menjawab
"Moderasi belum aktif".

### Dua rahasia yang berbeda — jangan tertukar

| | Asalnya | Siapa yang menentukan |
|---|---|---|
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` | Upstash | **Diberikan** — otomatis terisi oleh integrasi Vercel |
| `ADMIN_TOKEN` | — | **Anda karang sendiri.** Tidak ada di Upstash, tidak ada hubungannya dengan Redis |

`ADMIN_TOKEN` cuma dibandingkan dengan yang Anda ketik di halaman `/admin`.
Nilainya bebas — yang penting sama persis di kedua tempat.

---

## Langkah 5 — Uji akhir sebelum disebar

- [ ] Buka dari HP, bukan hanya laptop
- [ ] Hitung mundur berjalan dan angkanya masuk akal
- [ ] Tombol **Lihat Lokasi** membuka Google Maps ke alamat yang benar
- [ ] Tombol **Simpan ke Kalender** menampilkan tanggal dan jam yang benar
- [ ] Kirim doa dari satu HP → muncul di HP lain
- [ ] Buka `/admin`, pastikan doa uji coba bisa dihapus
- [ ] Link di WhatsApp tampil dengan foto dan judul

---

## Mengubah isi setelah situs live

Ubah filenya, lalu deploy ulang (`git push` atau `vercel --prod`).

| Yang ingin diubah | Di mana |
|---|---|
| Nama, tanggal, alamat, kalimat | `index.html` |
| Tanggal & jam hitung mundur + kalender | `CONFIG.eventISO` di `app.js` |
| Link Google Maps | `href` pada `id="maps-link"` di `index.html` |
| Doa bawaan paling bawah | `CONFIG.seedMessages` di `app.js` |
| Warna | `:root` di `styles.css` |
| Batas anti-spam | `RATE_LIMIT` / `RATE_WINDOW` di `api/doa.js` |

---

## Pertanyaan yang sering muncul

**Kalau saya redeploy, doa yang sudah masuk hilang tidak?**
Tidak. Doa tersimpan di Upstash, database terpisah yang tidak ikut ter-deploy.
Redeploy, rollback, bahkan menghapus deployment lama tidak menyentuhnya.
Yang menghapus data hanya: menghapus database Upstash-nya, menghapus lewat
halaman `/admin`, atau mengubah nilai `KEY` di `api/doa.js`.

**Kalau saya ubah teks undangan, doa ikut ter-reset?**
Tidak. Isi halaman dan isi buku tamu benar-benar terpisah.

**Apa yang terjadi kalau Upstash mati atau kuota habis?**
Halaman tetap tampil normal. Form akan menampilkan pesan gagal kirim, bukan
halaman rusak.

**Apakah doa bisa disaring dulu sebelum tampil?**
Saat ini tidak — semua kiriman langsung muncul, dan Anda menghapus yang tidak
pantas lewat `/admin`. Kalau ingin sistem antrean persetujuan, itu perlu
tambahan di `api/doa.js`.

**Bisa pakai domain sendiri?**
Bisa. Vercel → project → Settings → Domains. Setelah domain aktif, jangan lupa
perbarui dua meta `og:` di Langkah 2.

---

## Kalau ada yang tidak beres

| Gejala | Penyebab tersering |
|---|---|
| "Tersimpan di perangkat ini" masih muncul | Belum redeploy setelah menyambungkan Upstash |
| Tombol Hapus menjawab "Moderasi belum aktif" | `ADMIN_TOKEN` belum diisi, atau belum redeploy |
| `/admin` menjawab "Token moderator salah" | Token salah salin — perhatikan spasi di ujung |
| Link WhatsApp tanpa foto | Meta `og:` masih domain contoh, atau cache WhatsApp |
| Foto tidak muncul | Nama file bukan `assets/foto-almarhum.jpg` |
| Hitung mundur menunjukkan 00:00:00:00 | `CONFIG.eventISO` sudah lewat — ini normal, halaman ganti ke pesan "sedang berlangsung" |

Untuk melihat error server: Vercel → project → tab **Logs**, lalu buka halaman
yang bermasalah.
