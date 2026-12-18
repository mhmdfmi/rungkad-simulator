# Judol Simulator (Mode Edukasi)
Simulasi slot dengan saldo 100% virtual. Tanpa backend, tanpa deposit/penarikan, tanpa uang sungguhan.

## Menjalankan
Ekstrak folder, lalu klik dua kali `index.html` (halaman User) dan `admin.html` (Panel Admin) di browser modern. Tidak perlu instalasi. Opsional: `python3 -m http.server` lalu buka `http://localhost:8000/`.

## Uji sinkronisasi antar-tab
Buka kedua halaman di dua tab pada browser yang sama (origin sama). Ubah win rate/multiplier/preset di Admin; halaman User berubah tanpa refresh dan spin berikutnya memakai konfigurasi baru. Baris log mencatat konfigurasi aktif tiap spin (kolom Win Rate Aktif, Multiplier, roll).

## Konfigurasi & reset
Win rate: slider/angka (0–100) atau preset. Reset: tombol Reset Balance, Restore Default, dan Reset Simulation Data (dengan konfirmasi).

## Struktur
`assets/js/core.js` memuat state manager (revision number, read-modify-write), storage, sinkronisasi, dan mesin simulasi `Sim.spin` (RNG `crypto.getRandomValues`). `user.js` dan `admin.js` hanya mengurus DOM.

## Keterbatasan
LocalStorage dan BroadcastChannel hanya untuk demo lokal satu browser: bukan sinkronisasi multi-user, tidak aman, dan data dapat diubah siapa pun lewat DevTools. Event `storage` dipakai sebagai fallback.

## Pembaruan
- **Responsif**: tata letak mengikuti lebar & tinggi layar (unit dvh/vmin), tabel tidak lagi menggulir ke samping.
- **Auto spin** (10/25/50/100/∞) berhenti otomatis jika saldo habis atau menang ≥10x; tombol **Turbo** dan tombol **Spasi** untuk spin.
- **Tier besar sangat langka**: 10x ≈ 1 : ~1.800 spin, 25x ≈ 1 : ~21.000, 100x ≈ 1 : ~500.000 (pada win rate 50%); peluang ditampilkan sebagai "1 : N".
- **Meniru situs nyata**: near-miss, menang semu (0,5x), jeda antisipasi di gulungan ketiga, dan peluang tier besar turun saat saldo ≥500.000.
