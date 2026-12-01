# PKM Archive — IPB University

Platform arsip digital Program Kreativitas Mahasiswa (PKM) lintas perguruan tinggi di Indonesia sekaligus ruang eksplorasi gagasan interaktif (**PKM Idea Playground**) untuk mahasiswa IPB University.

---

## Fitur Utama

1. **Beranda & Linimasa Publik (`index.html`)**
   - Menampilkan ringkasan rentang tahun arsip (**2017–2026**) dan cuplikan judul PKM terbaru.
   - **Linimasa Interaktif**: Pilih tahun untuk melihat jumlah judul tercatat, catatan cakupan data, dan cuplikan proposal.
   - **Pencarian Cepat**: Mengarahkan kata kunci pencarian langsung ke halaman dashboard.

2. **Dashboard & Penelusuran Arsip (`dashboard.html`)**
   - **Autentikasi Akun Kampus**: Masuk menggunakan akun Google `@apps.ipb.ac.id` yang terverifikasi melalui Firebase Authentication.
   - **Pencarian & Filter Lengkap**: Cari berdasarkan judul, nama kampus, atau nama ketua, lalu saring berdasarkan tahun, skema PKM (`PKM-RE`, `PKM-RSH`, `PKM-K`, `PKM-PM`, `PKM-KC`, `PKM-PI`, `PKM-KI`, `PKM-VGK`, `PKM-GFT`, `PKM-AI`, dll.), serta tahap tertinggi (`pendanaan`, `pimnas`, `insentif`, `pemenang`).
   - **API Terproteksi (`/api/archive`)**: Endpoint serverless memverifikasi Firebase ID Token (`RS256` via `jose`) dan memastikan domain email `@apps.ipb.ac.id` sebelum mengembalikan hasil paginasi (12 judul per halaman).

3. **PKM Idea Playground (`idea-playground.js`)**
   - Lima permainan edukatif untuk membantu mahasiswa menemukan, merangkai, dan menguji gagasan PKM:
     1. **Title Hunter** — Padukan minat, masalah, sasaran, dan bentuk solusi untuk memunculkan arah gagasan.
     2. **Swipe Your Idea** — Jelajahi 32 kartu masalah dan pendekatan secara interaktif.
     3. **Title Builder** — Susun masalah, sasaran, metode, inovasi, dan dampak dalam 5 langkah terstruktur.
     4. **Idea Detective** — Latihan analisis akar masalah, urgensi, solusi, dan kebaruan pada 8 skenario.
     5. **Title Analyzer** — Evaluasi fokus, objek, metode, inovasi, dan relevansi dari draf judul PKM.
   - Dilengkapi sistem **XP & Level**, penyimpanan daftar ide, serta sinkronisasi otomatis ke **Cloud Firestore** (`users/{uid}`) dengan proteksi `firestore.rules`.

---

## Teknologi yang Digunakan

- **Frontend**: HTML5, CSS3, Vanilla JavaScript (ES Modules), [Vite](https://vite.dev/)
- **Backend / Serverless API**: Node.js (`api/archive.mjs`, `server/archive.mjs`), [`jose`](https://github.com/panva/jose) untuk verifikasi JWT Firebase
- **Autentikasi & Database**: Firebase Authentication (Google Sign-In) & Cloud Firestore (`firebase` v12)
- **Hosting / Deployment**: Vercel (`vercel.json`) & Firebase Firestore Rules (`firebase.json`, `firestore.rules`)

---

## Struktur Proyek

```text
PKM-Archive/
├── api/
│   └── archive.mjs              # Serverless endpoint GET /api/archive (verifikasi token IPB)
├── server/
│   └── archive.mjs              # Loader katalog JSON, ringkasan, dan fungsi pencarian/paginasi
├── data/
│   ├── pkm_archive.json         # Dataset 30.661 judul PKM (2017–2026) & metadata cakupan
│   └── universitas.json         # Daftar referensi perguruan tinggi
├── index.html                   # Halaman beranda & linimasa publik
├── script.js                    # Logika beranda, cuplikan, dan linimasa dari virtual:archive-summary
├── dashboard.html               # Halaman auth gate, pencarian arsip, dan PKM Idea Playground
├── dashboard.js                 # Autentikasi Google IPB, fetch /api/archive, dan sync Firestore
├── idea-playground.js           # Mesin 5 permainan PKM Idea Playground
├── idea-playground-data.js      # Bank data skenario, kartu, dan opsi permainan
├── projects.js                  # Data contoh statis (legacy/referensi)
├── styles.css                   # Stylesheet utama untuk beranda, dashboard, dan playground
├── vite.config.mjs              # Konfigurasi Vite + virtual module virtual:archive-summary
├── vercel.json                  # Konfigurasi build dan serverless function Vercel
├── firebase.json                # Konfigurasi rules Firestore
├── firestore.rules              # Aturan akses dokumen users/{uid} (khusus @apps.ipb.ac.id)
├── .env.example                 # Contoh variabel lingkungan Firebase
└── package.json
```

---

## Menjalankan Secara Lokal

### 1. Prasyarat
- **Node.js** 22.12+ dan **npm**
- Proyek **Firebase** dengan **Google Sign-In** dan **Cloud Firestore** aktif

### 2. Instalasi
```bash
npm install
```

### 3. Konfigurasi Environment
Salin `.env.example` menjadi `.env`, lalu isi kredensial Web App Firebase Anda:

```bash
cp .env.example .env
```

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_APP_ID=your_app_id
```

> **Catatan:** `VITE_FIREBASE_PROJECT_ID` juga digunakan oleh endpoint `/api/archive` untuk memvalidasi `issuer` dan `audience` token Firebase.

### 4. Jalankan Development Server
```bash
npm run dev
```
Aplikasi akan berjalan melalui Vite dev server lengkap dengan middleware `/api/archive`.

### 5. Build Produksi
```bash
npm run build
```
Hasil build akan tersimpan di folder `dist/` (`dist/index.html` dan `dist/dashboard.html`).

---

## Deployment

### Firestore Security Rules
Pastikan aturan keamanan di `firestore.rules` sudah di-deploy ke proyek Firebase Anda agar hanya akun Google `@apps.ipb.ac.id` terverifikasi yang dapat membaca dan menyimpan progres pada `users/{uid}`:

```bash
firebase deploy --only firestore:rules
```

### Vercel

File `.env` dipakai di komputer lokal dan sudah diabaikan Git. Untuk hosting dari GitHub, isi konfigurasi Firebase langsung di proyek Vercel.

1. Di **Firebase Console**, buat proyek lalu buka **Project settings → General → Your apps**. Daftarkan aplikasi **Web** dan buka **SDK setup and configuration → Config** untuk melihat objek `firebaseConfig`.
2. Di **Authentication → Sign-in method**, aktifkan **Google**, pilih email dukungan, lalu simpan. Di **Firestore Database**, buat database `(default)` dalam mode produksi. Buka tab **Rules**, salin isi `firestore.rules` dari repo, lalu klik **Publish**.
3. Impor repo GitHub ke Vercel. Gunakan root repo sebagai **Root Directory**. File `vercel.json` sudah mengatur build Vite dan menyertakan `data/*.json` untuk fungsi pencarian.
4. Buka **Environment Variables** pada layar impor atau di pengaturan proyek Vercel. Tambahkan setiap baris pada tabel berikut sebagai satu pasangan nama dan nilai. Pilih **Production**, serta **Preview** jika ingin menguji deployment cabang.

| Nama di Vercel | Nilai dari `firebaseConfig` |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_APP_ID` | `appId` |

5. Klik **Deploy**. Jika situs sudah di-deploy sebelum variabel diisi atau diubah, buka **Deployments → Redeploy** agar build memakai nilai terbaru. [Panduan environment variables Vercel](https://vercel.com/docs/environment-variables/managing-environment-variables)
6. Di Firebase, buka **Authentication → Settings → Authorized domains → Add domain**. Masukkan hostname situs yang sebenarnya, misalnya `nama-proyek.vercel.app`, tanpa `https://` atau path. Tambahkan juga hostname preview jika dipakai untuk menguji login. Nilai `VITE_FIREBASE_AUTH_DOMAIN` tetap mengikuti konfigurasi aplikasi web Firebase.
7. Buka situs, masuk dengan akun Google `@apps.ipb.ac.id`, mainkan satu permainan, lalu muat ulang dashboard untuk memeriksa apakah progres tersimpan.

---

## Pengembang

Dikembangkan oleh **Dwina Sarah Diva** dan **Rizal Hadi**.
