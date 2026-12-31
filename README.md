# CSVTableVisualizer

Plugin **Adobe After Effects CEP** bertampilan modern, elegan, dan minimalis untuk mengubah data CSV menjadi grafik animasi vektor yang presisi, bersih di Timeline, dan dapat dikontrol secara langsung dari panel UI — siap untuk produksi video horizontal (`16:9`) maupun vertikal (`9:16`).

---

## Fitur Utama

### Tab `Generator` — Pembuatan & Pembaruan Grafik
- **Sumber Data CSV**:
  - Mendukung klik *Browse*, tombol **Ganti**, maupun **Drag & Drop** file `.csv`.
  - Deteksi otomatis pemisah koma (`,`) dan titik koma (`;`), dukungan format angka Indonesia & US, serta **pemilih kolom nilai otomatis** untuk CSV multi-kolom (misal ekspor Yahoo Finance / Investing).
  - **Batas baris fleksibel** (`24`, `60`, `120`, `365`, hingga `Semua` maks `1.000` baris) dengan dropdown **Auto-Skip Label X** (`12`, `14`, `16`, `18`) agar data panjang tetap rapi dan ringan.
  - **Auto-Fill Cerdas saat pilih/ganti CSV**: Judul Chart otomatis terisi nama file `.csv`, dan kotak **Min / Max** otomatis terisi **angka cantik seimbang** (*nice rounded bounds* dengan ruang napas proporsional ~4,5–10% yang habis dibagi 4 interval grid Y), sembari tetap menampilkan nilai mentah asli CSV di kartu Sumber Data dan **preview sparkline SVG**.
- **3 Mode Visualisasi (*Stackable*) & Timeline Rapi (*Collapsed*)**:
  - **Line Draw + Fill Gradasi (`Line_Fill`)** — Animasi garis dengan `Trim Paths` dan easing halus, dilengkapi area fill gradasi siku di bawah garis (aktif secara default, transparan tepat `0%` di baseline tanpa delay bounding-box).
  - **Bar Chart (`Bar_Chart`)** — Seluruh batang digabung dalam **1 Shape Layer ter-collapse** dengan satu Fill bersama dan animasi scale proporsional per batang.
  - **Dot Moving (`Dot_Cursor` & `Trail_*`)** — Kursor titik (default `20 px`) dan jejak titik (default `14 px`) yang sinkron sub-piksel dengan `Line_Chart` (tetap bisa berjalan mandiri tanpa `Line_Chart`), serta `Trail_*` selalu snap 100% ke indeks `Grid_Vertical` & `XLabel_*`.
  - **Grid Terpadu (`Grid_Lines`)** — `Baseline`, `Grid_Horizontal`, dan `Grid_Vertical` digabung dalam **1 Shape Layer ter-collapse** (garis vertikal otomatis mengikuti `Chart_Mover` saat Tracking aktif).
  - **Smart Signature Caching** — Menumpuk mode baru pada data/skala/resolusi yang sama tidak membangun ulang layer sumbu, grid, maupun `Tracking_HLine`.
- **Tombol Aksi Tersemat (`Generate / Add Mode` & `Update`)**:
  - Tersemat di atas panel *Daftar Komposisi* (tidak ikut scroll, mengikuti resize panel).
  - **Update** memperbarui resolusi, FPS, durasi, rentang Min/Max, judul, seluruh mode aktif, Value Indikator, font kustom, Tracking, dan Callout secara *in-place* tanpa memutus link precomp.
- **Timing & Canvas**: Preset rasio cepat (`16:9`, `9:16`, `1:1`), **rantai pengunci rasio (`Lock Aspect Ratio`)** di antara *Lebar* dan *Tinggi*, serta penjagaan otomatis `Durasi Comp >= Durasi Animasi`.
- **Format Value Indikator**: Pengaturan *Prefix*, *Suffix*, dan *Digit Desimal* (`0–4`) dengan live preview, lengkap dengan tombol adaptif **`Tambah / Update Value Indikator`** langsung di dalam kartu (memperbarui indikator saja tanpa membangun ulang grafik, otomatis memakai font aktif & ukuran kotak BG presisi).
- **Halaman Loading Minimalis**: Overlay *"Mohon menunggu..."* saat plugin membangun layer di After Effects.

### Tab `Live Control` — Kontrol Style, Editorial & Animasi
- **Deteksi Otomatis Berbasis Mouse Fokus (Tanpa Polling)**: Menyinkronkan status saat kursor masuk (`mouseenter`) atau panel mendapat fokus (`focus`). Mendukung **comp aktif langsung** maupun **1 layer precomp hasil plugin yang terseleksi** di comp utama (otomatis berstatus *Belum Terhubung* jika 2+ layer comp plugin terseleksi sekaligus).
- **Ringan Tanpa Lag & Atomic Undo**: Perubahan slider, input angka, dan color picker dikirim ke AE saat **mouse dilepas**, tekan **Enter**, **OK**, atau **klik area kosong** dalam satu grup Undo bersih.
- **Operasi Matematika & `Ctrl + Click` Reset**:
  - Seluruh input angka mendukung ekspresi matematika ala AE (`+`, `-`, `*`, `/`, `^`, `%`, kurung, koma/titik — misal `1920/2`, `1080*50%`, `120+40`).
  - **Gesture `Ctrl + Click`** (atau `Cmd + Click` di macOS) pada track maupun kotak angka **semua 20 slider** langsung mereset ke nilai default (termasuk default adaptif untuk *Layout Margin*, *Bar Size*, dan *Y Label Track X*).
- **AE-Style Pro Color Picker**: Modal pemilih warna lengkap pada seluruh 11 kontrol warna — dilengkapi spektrum 2D Saturation/Brightness, Hue bar vertikal, perbandingan *Asal vs Baru*, input kanal **HSB** & **RGB**, kotak **HEX** dengan tombol Paste/Copy + **auto-eliminasi simbol `#`**, serta **Pipet Layar (Screen Eyedropper)** lintas Viewer AE / layar (native `EyeDropper` + fallback Win32 DPI-aware di Windows).
- **Visibilitas Mode**: Tombol ON/OFF cepat untuk `Line Draw`, `Bar Chart`, dan `Dot Moving`.
- **Palet Warna, Fill Gradasi Line & Ukuran Elemen**: Kontrol warna (`Line`, `Bar`, `Dot`, `Background`), kartu **Fill Gradasi Line** (toggle, warna, opasitas atas default `22%`), serta slider ukuran garis, bar, dot cursor, dot trail, dan label X/Y.
- **Layout Margin Dinamis (`px`)**: 4 slider (`Kiri`, `Kanan`, `Atas`, `Bawah`) + tombol `Reset` yang menghitung ulang seluruh area chart, path, bar, grid, dan label secara live melalui expression.
- **Style Grid**: Kartu khusus untuk mengatur **Warna Grid** (`#808080`), **Ukuran Stroke** (`1 px`), dan **Opacity Grid** (`20%`, dengan Baseline proporsional) — otomatis terhubung juga pada comp lama tanpa perlu regenerate.
- **Style Value Indikator**: Toggle visibilitas, Alignment (`Kiri` / `Tengah` / `Kanan`), **Kunci Lebar Kotak (`Fixed BG`)** anti-goyang, Warna Teks (`#FFFFFF`) & Kotak (default `#064C74`), Ukuran (default `112%`), Radius (`8 px`), dan Opasitas (`90%`).
- **Tracking & Centering (Siap Video Vertikal `9:16`)**:
  - Toggle **Tracking** (`Chart_Mover`) dengan preset vertikal otomatis (`Value_Indikator` → `[1119, 897]`, `YLabel X` → `764`) dan reset penuh saat **Back to Default**.
  - **Guide Layer `9:16` (`Tracking_Guide_9x16`)**: Shape layer stroke putus-putus rasio `9:16` fit ke tinggi comp, diatur sebagai **Guide Layer** (tidak ikut ter-render) dan **terkunci (`locked`)**, non-visible secara default dan otomatis visible hanya saat mode **Tracking** aktif.
  - Slider **`Posisi X Semua YLabel`** + preset cepat (`Kiri`, `Tengah 45%`, `Kanan`).
  - **Garis Horizontal Pelacak (`Tracking_HLine`)**: Aktif secara default, lengkap dengan kontrol Ukuran Stroke, Warna, dan toggle Dash.
- **High / Low Lines**: Garis indikator puncak tertinggi & lembah terendah beserta labelnya (non-visible secara default) dengan animasi in post-build (Trim Paths dari kiri + slide-up fade-in teks setelah grafik selesai build), lengkap dengan kontrol Ukuran Stroke, Warna High/Low, dan toggle Dash.
- **Callout Selisih 2-Dot**:
  - Pilih 2 dot di Timeline AE — mendukung **`Trail_*` maupun `Dot_Cursor`** (otomatis membaca posisi `Dot_Cursor` pada playhead `comp.time`, sehingga bisa mengunci callout ke titik terakhir maupun titik tengah yang tidak memiliki layer `Trail_*`).
  - **4 Gaya Konektor Siku** (`U Atas`, `U Bawah`, `L Atas`, `L Bawah`) dengan jarak aman kurva, tiering anti-tabrakan atas/bawah, clamp tepi horizontal, dan animasi post-build.
  - Pilihan format teks (`Nilai + %`, `Nilai`, `Persen`), slider global **Ukuran Label Callout** (default `120%`), serta **Daftar Callout** dengan klik-untuk-pilih layer, tombol hapus per item, dan **4 tombol ikon untuk mengedit gaya konektor secara *in-place***.
- **Font Layer Teks + Riwayat Font**: Mendeteksi font otomatis dari layer teks yang terseleksi di AE (default `RobotoMono-Regular`), menyimpan hingga **20 riwayat font** di dropdown, dan menerapkannya ke target pilihan (`Judul`, `Label X`, `Label Y`, `Value`) sambil menyelaraskan ulang *Anchor Point* dan `Fixed BG`.

### Panel Bawah `Daftar Komposisi` & Riwayat
- **Daftar Komposisi Tersemat (*Docked*)**: Panel bawah dengan **handle resize vertikal** (double-click untuk reset tinggi) dan scroll independen, menampilkan simbol status (`Aktif` / `Layer` / `Track`), klik baris untuk membuka comp di Timeline AE, serta tombol hapus dengan konfirmasi inline.
- **Undo & Redo**: Tombol ikon di status bar serta shortcut `Ctrl+Z` dan `Ctrl+Shift+Z` / `Ctrl+Y` yang langsung menyinkronkan ulang UI panel.

---

## Format CSV yang Direkomendasikan

Gunakan 1 baris header di paling atas. Mendukung dataset kecil (misal 12–25 baris) maupun dataset harian panjang hingga `1.000` baris (dengan *Auto-Skip Label X* otomatis saat > 24 baris):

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
│   ├── index.html            # UI 2 tab + Pro Color Picker modal + docked Daftar Komposisi
│   ├── styles.css            # Tema gelap minimalis adaptif After Effects
│   ├── main.js               # Logika UI, nice bounds, math parser, color picker, mouse-focus sync
│   └── lib/
│       └── CSInterface.js    # Bridge komunikasi CEP <-> ExtendScript
├── host/
│   └── index.jsx             # Engine ExtendScript (ES3) After Effects
└── README.md
```
