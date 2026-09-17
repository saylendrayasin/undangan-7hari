# Panduan Deploy — Undangan Tahlil 40 Hari

Alur yang dipakai: **edit di komputer →** `git push` **→ Vercel deploy otomatis.**
Semua urusan Vercel dikerjakan lewat web dashboard, tanpa CLI.

Terminal hanya dipakai untuk `git push`. Sisanya klik-klik di browser.

Total sekitar 15 menit. Semua gratis, tidak ada yang butuh kartu kredit.

---

## Langkah 0 — Akun

- [ ] Akun **GitHub** → [github.com/signup](https://github.com/signup)
- [ ] Akun **Vercel** → [vercel.com/signup](https://vercel.com/signup) — pilih
  ```
  **Continue with GitHub** supaya keduanya langsung tersambung
  ```

---

## Langkah 1 — Naikkan project ke GitHub

Repo lokal sudah disiapkan dan commit pertama sudah dibuat. Tinggal
menyambungkannya ke GitHub.

**Di browser:**

- [ ] Buka [github.com/new](https://github.com/new)
- [ ] Repository name: `undangan-7hari` (bebas)
- [ ] Pilih **Private** (disarankan — Vercel tetap bisa mengimpornya)
- [ ] **JANGAN** centang "Add a README file", "Add .gitignore", atau license.
  ```
  Repo harus kosong, karena isinya sudah ada di komputer
  ```
- [ ] **Create repository**

**Di terminal**, dari dalam folder project ini — ganti `USERNAME` dengan
username GitHub Anda:

```bash
git remote add origin https://github.com/USERNAME/undangan-7hari.git
git push -u origin main
```

Kalau diminta login, GitHub akan membuka jendela browser. Ikuti saja.

- [ ] Refresh halaman repo di GitHub — semua file sudah muncul

---

## Langkah 2 — Sambungkan ke Vercel

Semua lewat web.

- [ ] Buka [vercel.com/new](https://vercel.com/new)
- [ ] Di daftar repo, cari `undangan-7hari` → **Import**
  ```
  (kalau repo tidak muncul, klik **Adjust GitHub App Permissions** dan beri
  akses ke repo itu)
  ```
- [ ] **Framework Preset: Other**
- [ ] **Build Command**: biarkan kosong
- [ ] **Output Directory**: biarkan kosong
- [ ] **Install Command**: biarkan kosong
- [ ] Klik **Deploy**

Tunggu sekitar 20 detik.

- [ ] Catat URL hasilnya, misalnya `https://undangan-7hari.vercel.app`

> Situs sudah hidup dan bisa dibagikan. Buku tamu masih mode lokal — tiap orang
> hanya melihat kirimannya sendiri — sampai Langkah 4 selesai.

**Mulai sekarang, setiap** `git push` **ke branch** `main` **otomatis deploy ke produksi.**
Tidak perlu klik apa pun lagi di Vercel untuk perubahan isi halaman.

---

## Langkah 3 — Perbaiki tampilan link WhatsApp

Tanpa ini, link yang dibagikan tampil polos tanpa foto dan judul.

- [ ] Buka `index.html`, cari dua baris ini di bagian atas:

```html
<meta property="og:url" content="https://undangan-7hari.vercel.app/" />
<meta
  property="og:image"
  content="https://undangan-7hari.vercel.app/assets/foto-almarhum.jpg"
/>
```

- [ ] Ganti `https://undangan-7hari.vercel.app` dengan URL asli dari Langkah 2.
  ```
  Harus URL lengkap — path relatif tidak dibaca WhatsApp
  ```
- [ ] Simpan, lalu:

```bash
git add -A
git commit -m "Perbarui meta og ke domain asli"
git push
```

- [ ] Tunggu deploy selesai (lihat tab **Deployments** di Vercel)
- [ ] Uji: kirim link ke diri sendiri di WhatsApp, pastikan foto dan judul muncul

> WhatsApp menyimpan cache pratinjau. Kalau masih polos, tambahkan `?v=2` di
> ujung link saat mengetes ulang.

---

## Langkah 4 — Nyalakan buku tamu (Upstash Redis)

Supaya doa yang dikirim tamu terlihat semua orang, bukan hanya di HP-nya sendiri.
Semua lewat web.

- [ ] Dashboard Vercel → pilih project undangan → tab **Storage**
- [ ] **Create Database** → pilih **Upstash** → **Redis**
- [ ] Nama bebas, mis. `undangan-doa`
- [ ] Region: **Singapore** (paling dekat dengan tamu di Indonesia)
- [ ] Saat ditanya project mana yang disambungkan, pilih project undangan ini
- [ ] Selesai — Vercel otomatis menambahkan `KV_REST_API_URL` dan
  ```
  `KV_REST_API_TOKEN` ke project
  ```

**Lalu wajib redeploy:**

- [ ] Tab **Deployments** → titik tiga (⋯) pada deploy paling atas → **Redeploy**
  ```
  → konfirmasi **Redeploy**
  ```

Env var hanya dibaca oleh deployment baru. Deployment lama tetap tidak melihat
kredensial Upstash — ini langkah yang paling sering terlewat.

- [ ] Uji: buka situs, kirim satu doa, lalu buka situs dari HP lain.
  ```
  Doa itu harus terlihat
  ```

Kalau di bawah form masih tertulis "Tersimpan di perangkat ini (server belum
tersambung)", berarti redeploy belum jalan atau belum selesai.

### Batas gratis Upstash

| Batas             | Nilai   |
| ----------------- | ------- |
| Ukuran data       | 256 MB  |
| Perintah / bulan  | 500.000 |
| Perintah / hari   | 10.000  |
| Bandwidth / bulan | 10 GB   |

Satu tamu membuka halaman = 1 perintah. Satu kiriman doa = 3 perintah. Ribuan
tamu tidak akan mendekati batas. Kalau batas harian terlampaui, perintah
berikutnya ditolak — bukan ditagih.

---

## Langkah 5 — Nyalakan moderasi (hapus doa)

- [ ] Buat token acak. Di terminal:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

Salin hasilnya. Ini seperti password — jangan dibagikan, jangan di-commit.

- [ ] Dashboard Vercel → project → **Settings** → **Environment Variables**
- [ ] **Add New**:
  ```
  - Key: `ADMIN_TOKEN`
  - Value: token dari perintah di atas
  - Environments: centang **Production**, **Preview**, **Development**
  ```
- [ ] **Save**
- [ ] **Redeploy** lagi (sama seperti Langkah 4)

### Dua rahasia yang berbeda — jangan tertukar

|                                         | Asalnya | Siapa yang menentukan                                                             |
| --------------------------------------- | ------- | --------------------------------------------------------------------------------- |
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` | Upstash | **Diberikan** — terisi otomatis oleh integrasi Vercel                             |
| `ADMIN_TOKEN`                           | —       | **Anda karang sendiri.** Tidak ada di Upstash, tidak ada hubungannya dengan Redis |

### Cara memakainya

- [ ] Buka `https://DOMAIN-ANDA.vercel.app/admin`
- [ ] Tempel token di kolom "Token moderator" → **Buka**
- [ ] Semua doa muncul dengan nama, waktu kirim, dan tombol **Hapus**

Halaman `/admin` tidak ditautkan dari undangan dan sudah ditandai `noindex`,
jadi tidak muncul di Google. Yang menjaganya adalah token — siapa pun yang tahu
token bisa menghapus, jadi simpan baik-baik.

---

## Langkah 6 — Uji akhir sebelum disebar

- [ ] Buka dari HP, bukan hanya laptop
- [ ] Hitung mundur berjalan dan angkanya masuk akal
- [ ] Tombol **Lihat Lokasi** membuka Google Maps ke alamat yang benar
- [ ] Tombol **Simpan ke Kalender** menampilkan tanggal dan jam yang benar
- [ ] Kirim doa dari satu HP → muncul di HP lain
- [ ] Buka `/admin`, pastikan doa uji coba bisa dihapus
- [ ] Link di WhatsApp tampil dengan foto dan judul

---

## Alur kerja sehari-hari setelah live

```bash
npx serve .        # 1. lihat hasilnya dulu di http://localhost:3000
                   # 2. edit index.html / styles.css / app.js
git add -A
git commit -m "Perbarui jam acara"
git push           # 3. Vercel deploy otomatis, ±20 detik
```

Tidak perlu membuka Vercel sama sekali untuk perubahan isi halaman. Vercel hanya
perlu disentuh kalau mengubah **env var** — dan itu selalu diikuti **Redeploy**.

**Ingin coba perubahan besar tanpa mengganggu link yang sudah disebar?**
Push ke branch lain:

```bash
git checkout -b coba-warna
git push -u origin coba-warna
```

Vercel otomatis membuat **Preview URL** terpisah. Link produksi tidak berubah.
Kalau cocok, merge ke `main`.

### Catatan soal `npx serve .`

Yang bisa diuji lokal: seluruh tampilan, hitung mundur, tombol kalender.
Buku tamu akan jalan mode lokal karena `/api/doa` butuh env var Upstash yang
adanya di Vercel. Untuk menguji buku tamu, pakai Preview URL atau situs
produksinya — jauh lebih praktis daripada menyiapkan API di lokal.

---

## Pertanyaan yang sering muncul

**Kalau saya redeploy, doa yang sudah masuk hilang tidak?**
Tidak. Doa tersimpan di Upstash, database terpisah yang tidak ikut ter-deploy.
Redeploy, rollback, bahkan menghapus deployment lama tidak menyentuhnya. Yang
menghapus data hanya: menghapus database Upstash-nya, atau tombol Hapus /
Kosongkan Data di `/admin`. Mengganti `CURRENT` di `api/doa.js` tidak menghapus
apa pun — data lama tetap ada di kuncinya dan bisa diunduh dari `/admin`.

**Saya lupa token Upstash / ADMIN_TOKEN, bagaimana?**
Token Upstash tidak perlu diingat: sudah tersimpan di Vercel dan dipakai
otomatis oleh `/api/doa`. Untuk melihatnya, buka project di Vercel →
**Settings → Environment Variables** → klik ikon mata. `ADMIN_TOKEN` (yang
ditempel di `/admin`) juga ada di sana. Kalau ingin ganti, edit nilainya lalu
**Redeploy** supaya nilai baru terpakai.

**Kalau saya ubah teks undangan, doa ikut ter-reset?**
Tidak. Isi halaman dan isi buku tamu benar-benar terpisah.

**Repo private tetap bisa dipakai Vercel?**
Bisa, paket gratis Vercel mendukung repo private.

**Apa yang terjadi kalau Upstash mati atau kuota habis?**
Halaman tetap tampil normal. Form menampilkan pesan gagal kirim, bukan halaman
rusak.

**Apakah doa bisa disaring dulu sebelum tampil?**
Saat ini tidak — semua kiriman langsung muncul, dan Anda menghapus yang tidak
pantas lewat `/admin`. Sistem antrean persetujuan perlu tambahan di `api/doa.js`.

**Bisa pakai domain sendiri?**
Bisa. Vercel → project → **Settings** → **Domains**. Setelah domain aktif,
perbarui dua meta `og:` di Langkah 3.

---

## Kalau ada yang tidak beres

| Gejala                                       | Penyebab tersering                                                                  |
| -------------------------------------------- | ----------------------------------------------------------------------------------- |
| Repo tidak muncul di Vercel saat import      | Klik **Adjust GitHub App Permissions**, beri akses ke repo itu                      |
| `git push` ditolak                           | Remote salah ketik — cek dengan `git remote -v`                                     |
| "Tersimpan di perangkat ini" masih muncul    | Belum **Redeploy** setelah menyambungkan Upstash                                    |
| Tombol Hapus menjawab "Moderasi belum aktif" | `ADMIN_TOKEN` belum diisi, atau belum redeploy                                      |
| `/admin` menjawab "Token moderator salah"    | Token salah salin — perhatikan spasi di ujung                                       |
| Link WhatsApp tanpa foto                     | Meta `og:` masih domain contoh, atau cache WhatsApp                                 |
| Foto tidak muncul                            | Nama file bukan `assets/foto-almarhum.jpg`                                          |
| Hitung mundur 00:00:00:00                    | `CONFIG.eventISO` sudah lewat — normal, halaman ganti ke pesan "sedang berlangsung" |

Untuk melihat error server: Vercel → project → tab **Logs**, lalu buka halaman
yang bermasalah sambil memperhatikan log yang muncul.
