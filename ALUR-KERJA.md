# Alur kerja Pixel Cult: coba dulu, baru live

Kode di GitHub (repo ini) adalah satu-satunya sumber. Artifact Claude dan link preview
dibikin dari kode ini, jadi jangan edit artifact-nya langsung.

## Tiga tempat

| Tempat | Buat apa | Link |
| --- | --- | --- |
| Artifact Claude | Coba tampilan: HP, tombol, player .jar, Spin, Shop | claude.ai/artifact/GGkH8n2qSDM6J6pJdsQod4 |
| Preview Vercel | Coba bagian server: upload, rak game, batas upload, admin | Link `pixelforever-git-<nama-branch>-...vercel.app`, muncul di PR |
| Live | Situs yang dipakai orang | pixelcult.vercel.app |

## Langkah tiap kali mau ubah sesuatu

1. **Minta perubahan ke Claude.** Claude bikin branch baru (bukan `main`) dan push ke GitHub.
2. **Cek tampilan di artifact.** Claude jalankan `npm run artifact`, lalu upload folder
   `dist-artifact/` sebagai versi baru di link artifact yang sama.
3. **Cek bagian server di preview.** Vercel otomatis bikin link preview buat branch itu.
   Linknya muncul di PR GitHub (komentar dari Vercel) dan di dashboard Vercel, menu Deployments.
4. **Kalau udah pas, bilang ke Claude buat gabung ke `main`.** Begitu masuk `main`,
   Vercel langsung deploy ke pixelcult.vercel.app.

## Yang beda di artifact

- Rak game komunitas kosong, form upload nggak ngirim apa-apa, halaman admin mati.
- Tombol Download buka file .jar di pixelcult.vercel.app, karena Claude nggak ngizinin download langsung.
- Cuma 4 game gratis bawaan yang ikut. Game upload orang sengaja nggak dimasukin.

Kalau `npm run artifact` berhenti dengan pesan "Pola nggak ketemu", artinya teks di
`index.html` atau `games.html` yang diubah script itu udah berubah. Script
`scripts/build-artifact.mjs` perlu disesuaikan dulu.

## Data di preview

Di link preview, upload dan catatan game disimpan di folder `preview/` di Blob store yang sama.
Rak game live (`data.json` dan `jar/`) nggak kesentuh. Tapi file preview tetap makan kuota
Blob yang sama, jadi hapus game percobaan lewat halaman admin preview kalau udah selesai.

Preview cuma bisa upload kalau env `ADMIN_PASSWORD` dan Blob store juga aktif buat
environment **Preview** di Vercel (Settings, Environment Variables, dan Storage). Kalau di
preview muncul "Upload belum dibuka", berarti salah satunya cuma dicentang buat Production.

Mau lebih aman lagi: bikin Blob store kedua khusus preview di Vercel (Storage, Create),
sambungkan cuma ke Preview, dan matikan centang Preview di store yang lama.
