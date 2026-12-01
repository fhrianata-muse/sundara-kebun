// crops.js — data 6 tanaman Sundara Kebun: jadwal panen, harga, warna tiap tahap.
// Satu-satunya tempat yang tahu "tanaman apa": render + state hanya membaca tabel ini.
export const CROP_LIST = [
  { id: 'tomat',    name: 'Tomat',    days: 4, price: 12, seed: 3, leaf: '#3f7d33', fruit: '#e23b2e', shape: 'bush' },
  { id: 'wortel',   name: 'Wortel',   days: 3, price: 8,  seed: 2, leaf: '#4e9a3d', fruit: '#ef7d1a', shape: 'root' },
  { id: 'cabai',    name: 'Cabai',    days: 5, price: 15, seed: 3, leaf: '#2f6e2a', fruit: '#d9261c', shape: 'pepper' },
  { id: 'jagung',   name: 'Jagung',   days: 6, price: 18, seed: 4, leaf: '#5da244', fruit: '#f2c230', shape: 'stalk' },
  { id: 'stroberi', name: 'Stroberi', days: 7, price: 24, seed: 5, leaf: '#69a84f', fruit: '#ef2d5e', shape: 'berry' },
  { id: 'labu',     name: 'Labu',     days: 9, price: 30, seed: 6, leaf: '#4a8a37', fruit: '#f08c1e', shape: 'vine' },
];

export const CROP_BY_ID = {};
for (const c of CROP_LIST) CROP_BY_ID[c.id] = c;

// Musim: 4 minggu, 1 musim penuh = 28 hari. Tiap minggu 1 tanaman bonus x2 harga.
export const SEASONS = [
  { name: 'Semi',  color: '#f2a7b8', bonus: 'stroberi', note: 'Stroberi x2' },
  { name: 'Panas', color: '#f2a541', bonus: 'tomat',    note: 'Tomat x2' },
  { name: 'Hujan', color: '#7fb2d9', bonus: 'cabai',    note: 'Cabai x2' },
  { name: 'Panen', color: '#e8b93c', bonus: 'labu',     note: 'Labu x2' },
];

export const SEASON_TARGET = 500; // koin yang harus diraih dalam 28 hari
export const SEASON_DAYS = 28;
export const WATER_PER_DAY = 12;
export const ENERGY_PER_DAY = 20;

// Harga jual: harga dasar, x2 bila tanaman itu bonus minggu ini.
export function sellPrice(crop, weekIndex) {
  const bonus = SEASONS[weekIndex % 4].bonus;
  return crop.price * (crop.id === bonus ? 2 : 1);
}

// Tahap tumbuh 0..4 dari progres 0..days. 4 = siap panen.
export function growthStage(progress, days) {
  if (progress >= days) return 4;
  return Math.min(4, Math.floor((progress / days) * 5));
}
