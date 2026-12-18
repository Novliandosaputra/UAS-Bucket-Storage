# UAS Bucket Storage Cloud

Aplikasi dashboard Bucket Storage berbasis HTML, CSS, JavaScript, Supabase Storage, dan Supabase Auth. Project siap di-build oleh Vite dan di-deploy ke Vercel.

## Fitur

- Lima bucket sesuai soal UAS.
- Folder berbasis path objek Supabase Storage.
- Upload PDF, DOCX, XLS, XLSX, dan JPG maksimal 20 MB.
- Drag and drop dan tombol unggah.
- Pencarian file, daftar file, ukuran file, buka file, dan hapus file.
- Login administrator.
- Hapus folder hanya jika kosong.
- Hapus bucket melalui serverless endpoint yang aman.
- Penyimpanan tetap ada setelah browser ditutup.

## 1. Persiapan Supabase

1. Buka https://supabase.com dan buat project baru.
2. Pada menu **Project Settings > API**, catat:
   - Project URL
   - `anon` public key
   - `service_role` key
3. Jangan pernah menaruh `service_role` key pada file frontend atau `.env` yang diawali `VITE_`.
4. Buka **SQL Editor**, tempel isi file `supabase.sql`, lalu jalankan.

SQL tersebut membuat lima bucket public, batas file 20 MB, dan policy RLS:
- Pengunjung dapat membaca file.
- Hanya user berrole `admin` yang dapat upload, ubah, dan hapus file.

## 2. Buat Akun Administrator

1. Di Supabase buka **Authentication > Users > Add user**.
2. Masukkan email dan password administrator.
3. Jalankan SQL berikut di Supabase SQL Editor, ganti email:

```sql
update auth.users
set raw_app_meta_data =
      coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where email = 'administrator@example.com';
```

Setelah itu login melalui tombol `Masuk administrator` pada aplikasi.

## 3. Konfigurasi Lokal

Salin contoh environment:

```powershell
Copy-Item .env.example .env
```

Isi `.env`:

```env
VITE_SUPABASE_URL=https://project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=anon-public-key
```

Untuk build/lokal:

```powershell
npm install
npm run dev
npm run build
```

## 4. Upload Minimal Tiga File untuk Pengujian

Aplikasi tidak menampilkan file palsu. Setelah login admin, unggah minimal tiga file nyata ke masing-masing bucket:

- bucket-akademik: gunakan folder Data_Mahasiswa, Data_Nilai, dan Transkrip_Nilai.
- bucket-dosen: Data_Dosen, RPS, Materi_Pengajaran.
- bucket-materi: Materi_Kuliah, Modul, Presentasi.
- bucket-administrasi: Surat_Menyurat, Dokumen_Administrasi, Laporan.
- bucket-arsip: Arsip_Akademik, Arsip_Mahasiswa, Arsip_Dosen.

Format yang didukung: PDF, DOCX, XLS, XLSX, dan JPG.

## 5. Deploy ke Vercel

1. Unggah project ke GitHub.
2. Buka https://vercel.com dan pilih **Add New Project**.
3. Pilih repository project.
4. Framework: Vite.
5. Pada **Environment Variables**, tambahkan:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
6. Deploy project.
7. Pastikan domain Vercel dapat membuka aplikasi.

Kunci `SUPABASE_SERVICE_ROLE_KEY` hanya disimpan sebagai environment variable Vercel, bukan sebagai `VITE_*`.

## 6. Pengujian

1. Akses URL Vercel.
2. Login administrator.
3. Pastikan lima bucket tampil.
4. Buat folder baru.
5. Unggah minimal satu PDF, DOCX, XLSX, atau JPG.
6. Cari nama file.
7. Buka file.
8. Hapus file.
9. Tutup browser, buka ulang, dan pastikan file tersimpan.
10. Pastikan pengunjung tanpa login tidak dapat mengubah atau menghapus data.

## Struktur Project

```text
index.html
style.css
script.js
api/delete-bucket.js
supabase.sql
package.json
.env.example
.gitignore
vercel.json
README.md
assets/
```
