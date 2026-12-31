# CSVTableVisualizer

Plugin **Adobe After Effects CEP** bertampilan modern, elegan, dan minimalis untuk mengubah data CSV menjadi grafik animasi vektor yang presisi dan dapat dikontrol secara langsung dari panel UI.

---

## Fitur Utama

### Tab `Generator` — Pembuatan Grafik
- **Sumber Data CSV**: Mendukung klik *Browse* maupun **Drag & Drop** file `.csv`, deteksi otomatis pemisah koma (`,`) dan titik koma (`;`), dukungan format angka Indonesia & US, **pemilih kolom nilai otomatis** untuk CSV multi-kolom (misal ekspor Yahoo Finance/Investing), **batas baris fleksibel** (`24`, `60`, `120`, `365`, hingga `Semua` maks `1.000` baris) dengan **Auto-Skip Label X** otomatis agar data harian tetap rapi dan ringan, serta **preview sparkline SVG** langsung di panel.
- **3 Mode Visualisasi (*Stackable*)**:
  - **Line Draw** — Animasi garis dengan `Trim Paths` dan easing halus.
  - **Bar Chart** — Animasi batang bertahap dengan tinggi proporsional.
  - **Dot Moving** — Kursor titik (`Dot_Cursor`) & jejak titik (`Trail_*`) yang sinkron sub-piksel dengan `Line_Chart` (dan tetap bisa berjalan mandiri tanpa `Line_Chart`).
  - **Smart Signature Caching** — Menumpuk mode baru pada data/skala/resolusi yang sama tidak membangun ulang `XLabel`, `YLabel`, `Grid`, `Baseline`, maupun `Tracking_HLine`.
- **Skala Otomatis & Manual**: *Auto Nice Scale* aktif secara default agar angka sumbu Y rapi, dengan opsi override manual `Min Y` / `Max Y` dan tombol `Reset Auto`.
- **Timing & Canvas**: Preset rasio cepat (`16:9`, `9:16`, `1:1`), **tombol rantai pengunci rasio (`Lock Aspect Ratio`)** di antara *Lebar* dan *Tinggi*, serta penjagaan otomatis `Durasi Comp >= Durasi Animasi`.
- **Format Value Indikator**: Pengaturan *Prefix*, *Suffix*, dan *Digit Desimal* (`0–4`) dengan pembulatan sejati + live preview format angka.
- **Halaman Loading Minimalis**: Overlay *"Mohon menunggu..."* saat plugin sedang membangun layer di After Effects.

### Tab `Live Control` — Kontrol Style & Animasi
- **Deteksi Otomatis Berbasis Mouse Fokus (Tanpa Polling)**: Menyinkronkan status saat kursor masuk (`mouseenter`) atau panel mendapat fokus (`focus`). Mendukung **comp aktif langsung** maupun **1 layer precomp hasil plugin yang terseleksi** di dalam comp utama (otomatis berstatus *Belum Terhubung* jika 2+ layer comp plugin terseleksi sekaligus agar aman).
- **Ringan Tanpa Lag**: Perubahan slider, input angka, dan color picker baru dikirim ke After Effects saat **mouse dilepas**, tekan **Enter**, atau **klik area kosong**.
- **Operasi Matematika Ala After Effects**: Seluruh input angka di panel mendukung ekspresi aritmatika (`+`, `-`, `*`, `/`, `^`, `%`, tanda kurung, desimal titik/koma — misal `1920/2`, `1080*50%`, `120+40`).
- **Visibilitas Mode**: Tombol ON/OFF cepat untuk `Line Draw`, `Bar Chart`, dan `Dot Moving` tanpa memutus expression layer lain.
- **Palet Warna & Ukuran Grafik**: Kontrol warna (`Line`, `Bar`, `Dot`, `Background`), ukuran (`Line Chart Size`, `Bar Width`, `Dot Cursor`, `Dot Trail`), dan skala label sumbu (`X Label Size`, `Y Label Size`).
- **Layout Margin Dinamis (`px`)**: 4 slider (`Kiri`, `Kanan`, `Atas`, `Bawah`) + tombol `Reset` yang menghitung ulang area, path, bar, grid, dan label secara live melalui expression `createPath()`.
- **Style Value Indikator**: Toggle visibilitas, Alignment (`Kiri` / `Tengah` / `Kanan`), **Kunci Lebar Kotak (`Fixed BG`)** anti-goyang, Warna Teks & Kotak, Ukuran (`%`), Radius Sudut (`px`), dan Opasitas (`%`).
- **Tracking HUD**:
  - Toggle **Tracking & Centering** (`Chart_Mover`) dengan suspend/restore otomatis saat menumpuk mode.
  - Slider **`Posisi X Semua YLabel`** + preset cepat (`Kiri`, `Tengah 45%`, `Kanan`).
  - Toggle **Garis Horizontal Pelacak (`Tracking_HLine`)** yang melacak tinggi Y ujung animasi grafik, lengkap dengan pengaturan Ukuran Stroke, Warna, dan toggle Dash (otomatis *collapsed* di Timeline AE).
- **Font Layer Teks**: Mendeteksi font otomatis dari layer teks yang terseleksi di Timeline AE (termasuk dari comp lain), lalu menerapkannya ke target pilihan (`Judul`, `Label X`, `Label Y`, `Value`) sambil menyelaraskan ulang *Anchor Point* dan lebar kotak `Fixed BG`.

### Panel Bawah `Daftar Komposisi` & Riwayat
- **Daftar Komposisi Tersemat (*Docked*)**: Panel tersendiri di bagian bawah dengan **handle resize vertikal** dan scroll independen, menampilkan simbol status (`Aktif` / `Layer` / `Track`), klik baris untuk langsung membuka comp di Timeline AE, serta tombol hapus dengan konfirmasi inline.
- **Undo & Redo**: Tombol ikon di status bar serta shortcut `Ctrl+Z` dan `Ctrl+Shift+Z` / `Ctrl+Y` yang langsung menyinkronkan ulang UI panel.

---

## Format CSV yang Direkomendasikan

Gunakan 1 baris header di paling atas. Mendukung dataset kecil (misal 12–24 bulan) maupun dataset harian panjang hingga 1.000 baris (dengan *Auto-Skip Label X* otomatis saat > 24 baris):

```csv
Bulan,Kurs
Jan 24,15780
Feb 24,15715
Mar 24,15853
Apr 24,16259
```

- Mendukung pemisah titik koma (`;`) dari ekspor Excel regional Indonesia (misal `Jan 24;15.780,50`).
- Untuk CSV multi-kolom (misal `Date,Close,Open,High,Low`), dropdown **Kolom Nilai** akan muncul otomatis di kartu Sumber Data.

---

## Instalasi

1. Clone atau salin folder `CSVTableVisualizer` ke direktori ekstensi CEP Adobe:
   - **Windows**: `%APPDATA%\Adobe\CEP\extensions\CSVTableVisualizer`
   - **macOS**: `~/Library/Application Support/Adobe/CEP/extensions/CSVTableVisualizer`
2. Aktifkan mode ekstensi CEP tidak bertanda tangan (*PlayerDebugMode*):
   - **Windows**: Tambahkan String Value `PlayerDebugMode` = `1` di Registry `HKEY_CURRENT_USER\Software\Adobe\CSXS.11` (atau versi CSXS After Effects Anda, misal `CSXS.10` / `CSXS.12`).
   - **macOS**: Jalankan `defaults write com.adobe.CSXS.11 PlayerDebugMode 1` di Terminal.
3. Restart After Effects, lalu buka melalui menu **Window → Extensions → CSVTableVisualizer**.

---

## Struktur Proyek

```text
CSVTableVisualizer/
├── CSXS/
│   └── manifest.xml          # Manifest CEP After Effects (AEFT, CSXS 9.0+)
├── .debug                    # Konfigurasi remote debugging CEF (port 8092)
├── client/
│   ├── index.html            # Struktur UI 2 tab + docked Daftar Komposisi + loading screen
│   ├── styles.css            # Tema gelap minimalis adaptif After Effects
│   ├── main.js               # Logika UI, math parser, ratio lock, mouse-focus sync
│   └── lib/
│       └── CSInterface.js    # Bridge komunikasi CEP <-> ExtendScript
├── host/
│   └── index.jsx             # Engine ExtendScript (ES3) After Effects
└── README.md
```
