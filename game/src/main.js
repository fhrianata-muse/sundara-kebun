// main.js — entrypoint game: loop, wiring input -> state -> render,
// staging screenshot deterministik (?shot=cover|water|harvest|night).
import { CROP_LIST } from './crops.js';
import { newGame, plantSeed, waterPlot, harvestPlot, buySeed, refillWater, endDay } from './state.js';
import { W, H, drawGame, addDroplets, addSparkle, addFloater, plotCenter } from './render.js';
import { attachInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

let state = newGame();
// tool: 'seed:<id>' | 'water' | 'harvest'
const ui = { tool: 'seed:tomat', mouse: { x: -1, y: -1, inside: false, bed: -1, plot: -1 }, showNight: false };
const SEED_IDS = CROP_LIST.map(c => c.id);

function toolName() { return ui.tool; }

function doPlotAction(bed, plot) {
  const p = state.beds[bed].plots[plot];
  const c = plotCenter(bed, plot);
  if (ui.tool === 'water') {
    if (waterPlot(state, bed, plot)) addDroplets(c.x, c.y);
    return;
  }
  if (ui.tool === 'harvest') {
    const price = harvestPlot(state, bed, plot);
    if (price) { addSparkle(c.x, c.y); addFloater(state, c.x, c.y - 40, '+' + price + ' koin'); }
    return;
  }
  // Alat benih: plot kosong -> tanam; plot bertanaman kering -> siram; matang -> panen.
  if (ui.tool.startsWith('seed:')) {
    if (!p.crop) {
      const id = ui.tool.slice(5);
      if (plantSeed(state, bed, plot, id)) addSparkle(c.x, c.y - 10);
    } else if (p.progress >= CROP_LIST.find(x => x.id === p.crop).days) {
      const price = harvestPlot(state, bed, plot);
      if (price) { addSparkle(c.x, c.y); addFloater(state, c.x, c.y - 40, '+' + price + ' koin'); }
    } else if (p.moisture < 2) {
      if (waterPlot(state, bed, plot)) addDroplets(c.x, c.y);
    }
  }
}

function doEndDay() {
  if (state.over) return;
  endDay(state, Math.random);
  if (!state.over) ui.showNight = true; // hari terakhir: hanya panel game-over, bukan panel malam
}

const handlers = {
  onHover(m) { ui.mouse = m; },
  onDismiss() {
    if (ui.showNight) { ui.showNight = false; return true; }
    return false;
  },
  onPlot(bed, plot) { doPlotAction(bed, plot); },
  onHotbar(i, buy) {
    if (i < 6) {
      const id = SEED_IDS[i];
      if (buy) buySeed(state, id);
      else { ui.tool = 'seed:' + id; state.message = 'Benih ' + CROP_LIST[i].name + ' dipilih. Klik plot kosong untuk menanam.'; }
    } else if (i === 6) {
      ui.tool = 'water';
      state.message = 'Kaleng siram di tangan. Klik tanaman kering untuk menyiram.';
    } else {
      ui.tool = 'harvest';
      state.message = 'Keranjang di tangan. Klik tanaman matang (bintang emas) untuk panen.';
    }
  },
  onWell() { refillWater(state); },
  onEndDay() { doEndDay(); },
  onKey(key) {
    if (key === 'r') { state = newGame(); ui.showNight = false; ui.tool = 'seed:tomat'; return; }
    if (state.over) return;
    if (key >= '1' && key <= '6') {
      const i = Number(key) - 1;
      ui.tool = 'seed:' + SEED_IDS[i];
      state.message = 'Benih ' + CROP_LIST[i].name + ' dipilih. Klik plot kosong untuk menanam.';
    } else if (key === 'w') {
      ui.tool = 'water';
      state.message = 'Kaleng siram di tangan. Klik tanaman kering untuk menyiram.';
    } else if (key === 'h') { ui.tool = 'harvest'; }
    else if (key === ' ' || key === 'enter') { doEndDay(); }
  },
};
attachInput(canvas, handlers);

// ---- staging deterministik untuk screenshot ----
// Satu alur koheren antar-shot (BUKU BESAR — semua angka dicek
// work/check-shots.mjs; plot yang bertahan tidak pernah mundur):
//   hari 5 pagi (cover): koin 87, air 7, energi 14, panen 4/6/2/0/0/0,
//     earnedTotal 132, matang 4 (tomat 4/4, wortel 3/3, tomat 4/4, jagung 6/6).
//   hari 5 siang (water): disiram 3 plot kering [(0,2) cabai, (1,2) tomat,
//     (2,3) stroberi] -> air 7-3=4, energi 14-3=11, koin/panen tetap.
//   hari 6-9: panen wortel x2 (+16), cabai x1 (+15), jagung x1 (+18) = +49;
//     4 plot dipanen lalu ditanam ulang (benih terpakai: jagung 1, wortel 1,
//     cabai 1, tomat 1, stroberi 1) -> koin 87+49=136, earnedTotal 181.
//   hari 10 siang (harvest, minggu 2 Panas = bonus Tomat x2): disiram 2 plot
//     [(0,2) cabai, (4,1) jagung] -> air 12-2=10, energi 20-2-1=17; panen
//     Tomat di (5,2): 12 x2 = +24 koin -> koin 136+24=160, earnedTotal 205,
//     panen 5/8/3/1/0/0, matang 6. Plot (5,2) kosong sesudah panen.
//   hari 10 sore: disiram 4 plot lagi [(0,3) labu, (2,0) labu, (2,2) jagung,
//     (3,3) cabai] -> energi 17-4=13, air 10-4=6; lalu Akhiri Hari.
//   malam hari 10 (night, hari 11): 6 plot lembap tumbuh +1 (cabai 3->4,
//     jagung 5->6 matang, labu 1->2, labu 8->9 matang, jagung 4->5,
//     cabai 4->5 matang); hujan besok -> semua plot lembap; Akhiri Hari
//     reset air 12 + energi 20; koin tetap 160, earnedTotal 205,
//     panen hari ini +24, matang 9. Pertumbuhan vs shot 1 terlihat di
//     bed tepi yang tidak tertutup panel (mis. labu (2,0) 6/9 -> 9/9 "!",
//     cabai (0,2) 1/5 -> 4/5).
function applyPlan(s, plan) {
  plan.forEach((bedPlan, b) => bedPlan.forEach(([crop, progress, moisture], p) => {
    const plot = s.beds[b].plots[p];
    plot.crop = crop; plot.progress = progress; plot.moisture = moisture; plot.wateredToday = false;
  }));
}

function stageShot(shot) {
  const s = state;
  // --- keadaan dasar hari 5 (cover + water) ---
  s.day = 5; s.coins = 87; s.water = 7; s.energy = 14;
  s.seeds = { tomat: 3, wortel: 2, cabai: 2, jagung: 1, stroberi: 1, labu: 1 };
  s.harvest = { tomat: 4, wortel: 6, cabai: 2, jagung: 0, stroberi: 0, labu: 0 };
  s.earnedTotal = 132;
  // Pola tanam tetap: [bed][plot] = [crop, progress, moisture]
  const plan5 = [
    [['tomat', 4, 1], ['wortel', 2, 1], ['cabai', 1, 0], ['labu', 0, 0]],
    [['jagung', 5, 2], ['stroberi', 3, 1], ['tomat', 2, 0], ['wortel', 3, 1]],
    [['labu', 6, 1], ['cabai', 4, 0], ['jagung', 1, 1], ['stroberi', 0, 0]],
    [['tomat', 1, 1], ['wortel', 0, 0], [null, 0, 0], ['cabai', 2, 2]],
    [['stroberi', 5, 1], ['jagung', 3, 0], ['tomat', 3, 1], ['labu', 2, 0]],
    [['wortel', 1, 0], ['cabai', 0, 0], ['tomat', 4, 2], ['jagung', 6, 1]],
  ];
  applyPlan(s, plan5);
  if (shot === 'cover') {
    ui.tool = 'water';
    s.message = 'Kaleng di tangan — klik tanaman kering!';
    ui.mouse = { x: 560, y: 200, inside: true, bed: 1, plot: 1 };
  } else if (shot === 'water') {
    // 3 plot kering disiram: air 7->4, energi 14->11.
    s.water = 4; s.energy = 11;
    s.beds[0].plots[2].moisture = 1;
    s.beds[1].plots[2].moisture = 1;
    s.beds[2].plots[3].moisture = 1;
    ui.tool = 'water';
    s.message = 'Disiram! Tanah lembap, besok tumbuh cepat.';
    const c = plotCenter(1, 2);
    addDroplets(c.x, c.y); addDroplets(c.x, c.y); addDroplets(c.x, c.y);
    ui.mouse = { x: c.x + 40, y: c.y - 30, inside: true, bed: 1, plot: 2 };
  } else if (shot === 'harvest') {
    // Hari 10, minggu 2 Panas (bonus Tomat x2). Lihat buku besar di atas.
    s.day = 10; s.coins = 160; s.water = 10; s.energy = 17;
    s.seeds = { tomat: 2, wortel: 1, cabai: 1, jagung: 0, stroberi: 0, labu: 1 };
    s.harvest = { tomat: 5, wortel: 8, cabai: 3, jagung: 1, stroberi: 0, labu: 0 };
    s.earnedTotal = 205;
    const plan10 = [
      [['tomat', 4, 0], ['wortel', 3, 0], ['cabai', 3, 1], ['labu', 1, 0]],
      [['jagung', 2, 0], ['stroberi', 6, 0], ['tomat', 4, 0], ['wortel', 1, 0]],
      [['labu', 8, 0], ['cabai', 1, 0], ['jagung', 4, 0], ['stroberi', 2, 0]],
      [['tomat', 3, 0], ['wortel', 1, 0], ['stroberi', 1, 0], ['cabai', 4, 0]],
      [['stroberi', 7, 0], ['jagung', 5, 1], ['tomat', 4, 0], ['labu', 4, 0]],
      [['tomat', 2, 0], ['cabai', 2, 0], [null, 0, 0], ['jagung', 6, 0]],
    ];
    applyPlan(s, plan10);
    ui.tool = 'harvest';
    s.message = 'Panen Tomat! +24 koin (bonus musim x2!)';
    const c = plotCenter(5, 2);
    addSparkle(c.x, c.y);
    addFloater(s, c.x, c.y - 40, '+24 koin');
    ui.mouse = { x: c.x + 60, y: c.y - 20, inside: true, bed: 5, plot: 2 };
  } else if (shot === 'night') {
    // Malam hari 10 -> hari 11. Lihat buku besar di atas.
    s.day = 11; s.coins = 160; s.water = 12; s.energy = 20;
    s.seeds = { tomat: 2, wortel: 1, cabai: 1, jagung: 0, stroberi: 0, labu: 1 };
    s.harvest = { tomat: 5, wortel: 8, cabai: 3, jagung: 1, stroberi: 0, labu: 0 };
    s.earnedTotal = 205;
    const plan11 = [
      [['tomat', 4, 1], ['wortel', 3, 1], ['cabai', 4, 1], ['labu', 2, 1]],
      [['jagung', 2, 1], ['stroberi', 6, 1], ['tomat', 4, 1], ['wortel', 1, 1]],
      [['labu', 9, 1], ['cabai', 1, 1], ['jagung', 5, 1], ['stroberi', 2, 1]],
      [['tomat', 3, 1], ['wortel', 1, 1], ['stroberi', 1, 1], ['cabai', 5, 1]],
      [['stroberi', 7, 1], ['jagung', 6, 1], ['tomat', 4, 1], ['labu', 4, 1]],
      [['tomat', 2, 1], ['cabai', 2, 1], [null, 0, 0], ['jagung', 6, 1]],
    ];
    applyPlan(s, plan11);
    s.weather = 'hujan'; // hari 11 memang hujan (sesuai panel: "Cuaca besok: Hujan")
    s.lastNight = { grew: 6, earned: 24, weather: 'hujan' };
    ui.showNight = true;
    s.message = 'Hujan semalam — semua tanaman lembap gratis!';
  }
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(shot);

// Hook uji (dipakai playtest otomatis): baca state tanpa mengubah game.
window.__sundara = { state: () => state, tool: () => ui.tool, showNight: () => ui.showNight };

// ---- loop ----
let frames = 0;
function frame() {
  drawGame(ctx, state, ui);
  frames++;
  if (frames === 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
