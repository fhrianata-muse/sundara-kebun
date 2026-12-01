// state.js — seluruh keadaan kebun + aturan main. Tidak menggambar apa pun.
// Satu hari: tanam (1 energi) / siram (1 air + 1 energi) / panen (1 energi).
// Malam: tanah basah terbawa — plot yang lembap tumbuh, lalu mengering satu tingkat.
import { CROP_BY_ID, CROP_LIST, SEASONS, WATER_PER_DAY, ENERGY_PER_DAY, SEASON_DAYS, sellPrice } from './crops.js';

export const BEDS = 6;        // 6 beds
export const PLOTS_PER_BED = 4; // tiap bed 2x2 plot

export function emptyPlot() {
  return { crop: null, progress: 0, moisture: 0, wateredToday: false };
}

export function newGame() {
  const beds = [];
  for (let b = 0; b < BEDS; b++) {
    const plots = [];
    for (let p = 0; p < PLOTS_PER_BED; p++) plots.push(emptyPlot());
    beds.push({ plots });
  }
  return {
    day: 1,
    coins: 20,          // modal awal: cukup untuk ~6 benih
    water: WATER_PER_DAY,
    energy: ENERGY_PER_DAY,
    seeds: { tomat: 2, wortel: 3, cabai: 1, jagung: 1, stroberi: 0, labu: 0 },
    harvest: { tomat: 0, wortel: 0, cabai: 0, jagung: 0, stroberi: 0, labu: 0 },
    earnedToday: 0,
    earnedTotal: 0,
    beds,
    weather: 'cerah',   // cerah | hujan (hujan = semua bed lembap gratis)
    message: 'Selamat pagi! Tanam benih, siram, lalu panen.',
    over: false,
    won: false,
    lastNight: null,    // ringkasan malam terakhir {grew, earned, weather}
    floaters: [],       // {x, y, text, life} — angka +koin melayang
  };
}

export function weekIndex(state) { return Math.floor((state.day - 1) / 7); }
export function seasonOf(state) { return SEASONS[weekIndex(state) % 4]; }
export function dayInWeek(state) { return ((state.day - 1) % 7) + 1; }

export function plotAt(state, bed, plot) { return state.beds[bed].plots[plot]; }

function spendEnergy(state, n) {
  if (state.energy < n) { state.message = 'Energi habis! Akhiri hari untuk istirahat.'; return false; }
  state.energy -= n;
  return true;
}

// Tanam benih di plot kosong. Gagal bila: plot terisi / benih habis / energi habis.
export function plantSeed(state, bed, plot, cropId) {
  const p = plotAt(state, bed, plot);
  if (state.over) return false;
  if (p.crop) { state.message = 'Plot ini sudah ditanami.'; return false; }
  if ((state.seeds[cropId] || 0) <= 0) { state.message = 'Benih ' + CROP_BY_ID[cropId].name + ' habis — beli di toko benih (klik toko).'; return false; }
  if (!spendEnergy(state, 1)) return false;
  state.seeds[cropId]--;
  p.crop = cropId; p.progress = 0; p.moisture = 0; p.wateredToday = false;
  state.message = CROP_BY_ID[cropId].name + ' ditanam. Siram supaya tumbuh!';
  return true;
}

// Siram plot bertanaman: +1 kelembapan (maks 2), pakai 1 air.
export function waterPlot(state, bed, plot) {
  const p = plotAt(state, bed, plot);
  if (state.over) return false;
  if (!p.crop) { state.message = 'Tidak ada tanaman di sini untuk disiram.'; return false; }
  if (p.moisture >= 2) { state.message = 'Tanah sudah basah kuyup.'; return false; }
  if (state.water <= 0) { state.message = 'Kaleng kosong! Klik sumur untuk isi ulang.'; return false; }
  if (!spendEnergy(state, 1)) return false;
  state.water--;
  p.moisture++;
  p.wateredToday = true;
  state.message = 'Disiram! Tanah lembap — besok tumbuh lebih cepat.';
  return true;
}

// Panen plot yang sudah matang (progress >= days).
export function harvestPlot(state, bed, plot) {
  const p = plotAt(state, bed, plot);
  if (state.over) return false;
  if (!p.crop) return false;
  const crop = CROP_BY_ID[p.crop];
  if (p.progress < crop.days) { state.message = crop.name + ' belum matang (' + p.progress + '/' + crop.days + ' hari).'; return false; }
  if (!spendEnergy(state, 1)) return false;
  const price = sellPrice(crop, weekIndex(state));
  state.coins += price;
  state.earnedToday += price;
  state.earnedTotal += price;
  state.harvest[p.crop]++;
  state.message = 'Panen ' + crop.name + '! +' + price + ' koin' + (price > crop.price ? ' (bonus musim x2!)' : '');
  p.crop = null; p.progress = 0; p.moisture = 0; p.wateredToday = false;
  return price;
}

// Beli 1 benih di toko (harga = seed cost). Dipakai dari hotbar toko.
export function buySeed(state, cropId) {
  const crop = CROP_BY_ID[cropId];
  if (state.over) return false;
  if (state.coins < crop.seed) { state.message = 'Koin kurang untuk benih ' + crop.name + '.'; return false; }
  state.coins -= crop.seed;
  state.seeds[cropId] = (state.seeds[cropId] || 0) + 1;
  state.message = 'Beli benih ' + crop.name + ' (' + crop.seed + ' koin).';
  return true;
}

// Isi ulang kaleng di sumur: gratis, 1 energi.
export function refillWater(state) {
  if (state.over) return false;
  if (state.water >= WATER_PER_DAY) { state.message = 'Kaleng sudah penuh.'; return false; }
  if (!spendEnergy(state, 1)) return false;
  state.water = WATER_PER_DAY;
  state.message = 'Kaleng diisi penuh di sumur.';
  return true;
}

// Akhiri hari: tanaman tumbuh dari kelembapan yang terbawa, lalu hari baru.
export function endDay(state, rng) {
  if (state.over) return;
  let grew = 0;
  for (const bed of state.beds) {
    for (const p of bed.plots) {
      if (!p.crop) continue;
      if (p.moisture > 0) {
        // Lembap = tumbuh 1; sangat lembap (2) = tumbuh 2.
        p.progress += p.moisture;
        grew++;
      }
      p.moisture = Math.max(0, p.moisture - 1); // tanah mengering satu tingkat
      p.wateredToday = false;
    }
  }
  const earned = state.earnedToday;
  state.earnedToday = 0;
  state.day++;
  if (state.day > SEASON_DAYS) {
    state.over = true;
    state.won = state.earnedTotal >= 500;
    state.lastNight = { grew, earned, weather: 'panen', final: true };
    state.message = state.won ? 'Musim selesai — target tercapai!' : 'Musim selesai.';
    return state.lastNight;
  }
  // Cuaca besok: 25% hujan (semua bed lembap gratis saat hujan turun pagi hari).
  const weather = rng() < 0.25 ? 'hujan' : 'cerah';
  state.weather = weather;
  if (weather === 'hujan') {
    for (const bed of state.beds) for (const p of bed.plots) if (p.crop) p.moisture = Math.max(p.moisture, 1);
  }
  state.water = WATER_PER_DAY;
  state.energy = ENERGY_PER_DAY;
  state.lastNight = { grew, earned, weather };
  state.message = weather === 'hujan'
    ? 'Hujan semalam — semua tanaman lembap gratis!'
    : 'Hari ' + state.day + ' (' + seasonOf(state).name + '). ' + grew + ' tanaman tumbuh semalam.';
  return state.lastNight;
}

export function ripeCount(state) {
  let n = 0;
  for (const bed of state.beds) for (const p of bed.plots) {
    if (p.crop && p.progress >= CROP_BY_ID[p.crop].days) n++;
  }
  return n;
}

export function plantedCount(state) {
  let n = 0;
  for (const bed of state.beds) for (const p of bed.plots) if (p.crop) n++;
  return n;
}

export { CROP_LIST };
