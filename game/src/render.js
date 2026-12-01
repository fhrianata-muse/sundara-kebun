// render.js — semua gambar digambar prosedural di canvas 2D, tanpa aset luar.
// Palet "Sundara": sage, tanah coklat, krem kayu, aksen musim. Beds adalah hero.
import { CROP_BY_ID, SEASONS, growthStage, sellPrice } from './crops.js';
import { BEDS, PLOTS_PER_BED, weekIndex, seasonOf, dayInWeek, ripeCount, plantedCount } from './state.js';

export const W = 1280, H = 480;

// ---- palet ----
const GRASS_A = '#7fae62', GRASS_B = '#6f9e54';
const SOIL_DRY = '#a9805a', SOIL_WET = '#6e4f33', SOIL_LINE = '#8a6a42';
const WOOD = '#b08954', WOOD_DARK = '#8a6a42';
const PANEL = '#f7ead0', PANEL_LINE = '#8a6a42', INK = '#4a3220', INK_SOFT = '#7a5c38';
const GOLD = '#e8b93c';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Bintik rumput deterministik (sama di tiap render).
const speckles = [];
{
  const rng = mulberry32(20261202);
  for (let i = 0; i < 260; i++) speckles.push({ x: rng() * W, y: 56 + rng() * 336, r: 1 + rng() * 2.2, c: rng() < 0.5 ? '#00000010' : '#ffffff14' });
}

// Partikel sekali jalan (tetesan air, kilau panen).
const particles = [];
export function addDroplets(x, y) {
  for (let i = 0; i < 14; i++) particles.push({ kind: 'drop', x: x + (Math.random() - 0.5) * 46, y: y - 8 - Math.random() * 26, vy: 1.6 + Math.random() * 1.6, life: 60 });
}
export function addSparkle(x, y) {
  for (let i = 0; i < 10; i++) particles.push({ kind: 'star', x: x + (Math.random() - 0.5) * 50, y: y - Math.random() * 40, vy: -0.7, life: 30 });
}
export function addFloater(state, x, y, text) {
  state.floaters.push({ x, y, text, life: 46 });
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function pill(ctx, x, y, w, h, fill, line) {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill; ctx.fill();
  if (line) { ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.stroke(); }
}
function text(ctx, s, x, y, size, color, weight, align) {
  ctx.fillStyle = color;
  ctx.font = (weight || 700) + ' ' + size + 'px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

// ---- tanaman: 5 tahap, bentuk berbeda per tanaman ----
export function drawPlant(ctx, crop, stage, x, y, s) {
  // (x,y) = titik tanah; s = skala (1 = plot penuh). Tahap 0 = benih.
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (stage === 0) {
    ctx.fillStyle = '#5b3d24';
    ctx.beginPath(); ctx.ellipse(0, -2, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3f7d33'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -3); ctx.quadraticCurveTo(-4, -8, -7, -7); ctx.moveTo(0, -3); ctx.quadraticCurveTo(4, -8, 7, -7); ctx.stroke();
    ctx.restore(); return;
  }
  const hgt = [10, 18, 26, 34, 38][stage];
  const leaf = crop.leaf, fruit = crop.fruit;
  ctx.lineCap = 'round';
  if (stage === 1 || stage === 2) {
    // Kecambah: siluet berbeda per tanaman supaya tahap awal terbaca.
    // Sebelumnya tomat/cabai/stroberi identik (semak hijau sama) di tahap 1-2.
    const big = stage === 2;
    const h1 = big ? 30 : 22;
    if (crop.shape === 'stalk') { // jagung: satu bilah tinggi ramping
      ctx.strokeStyle = '#4e8a3a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(2, -h1 * 0.6, 5, -h1); ctx.stroke();
      ctx.fillStyle = leaf;
      ctx.beginPath(); ctx.ellipse(9, -h1 * 0.5, 10, 3.5, 0.5, 0, Math.PI * 2); ctx.fill();
    } else if (crop.shape === 'root') { // wortel: bilah-bilah tipis menyebar
      ctx.strokeStyle = leaf; ctx.lineWidth = 2.5;
      for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) {
        ctx.beginPath(); ctx.moveTo(0, -2);
        ctx.quadraticCurveTo(Math.sin(a) * 12, -h1 * 0.6, Math.sin(a) * 14, -h1); ctx.stroke();
      }
      if (big) { // bahu oranye mulai terlihat di tanah
        ctx.fillStyle = fruit;
        ctx.beginPath(); ctx.ellipse(0, -1, 5, 3, 0, 0, Math.PI); ctx.fill();
      }
    } else if (crop.shape === 'vine') { // labu: daun bundar besar + sulur
      ctx.strokeStyle = leaf; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-12, -6, -16, -2); ctx.stroke();
      ctx.fillStyle = leaf;
      ctx.beginPath(); ctx.ellipse(big ? -4 : 0, big ? -13 : -10, big ? 12 : 9, big ? 7 : 5, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(9, -6, 6, 4, -0.4, 0, Math.PI * 2); ctx.fill();
    } else if (crop.shape === 'pepper') { // cabai: daun runcing tegak
      ctx.fillStyle = leaf;
      for (const dir of [-1, 1]) {
        ctx.beginPath(); ctx.ellipse(dir * 6, -h1 * 0.55, 4, h1 * 0.5, dir * 0.35, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#3a6b2c'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h1 * 0.5); ctx.stroke();
    } else if (crop.shape === 'berry') { // stroberi: 3 anak daun + bunga putih di tahap 2
      ctx.fillStyle = leaf;
      for (const [lx, ly] of [[-8, -8], [0, -13], [8, -8]]) {
        ctx.beginPath(); ctx.ellipse(lx, ly, 6, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      }
      if (big) {
        ctx.fillStyle = '#ffffff';
        for (const [fx, fy] of [[-6, -17], [6, -17]]) { ctx.beginPath(); ctx.arc(fx, fy, 2.5, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#f2c230';
        for (const [fx, fy] of [[-6, -17], [6, -17]]) { ctx.beginPath(); ctx.arc(fx, fy, 1, 0, Math.PI * 2); ctx.fill(); }
      }
    } else { // tomat (bush): semak bundar + bunga kuning di tahap 2
      ctx.fillStyle = leaf;
      ctx.beginPath(); ctx.arc(-6, -h1 * 0.4, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(6, -h1 * 0.4, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -h1 * 0.65, 9, 0, Math.PI * 2); ctx.fill();
      if (big) {
        ctx.fillStyle = '#f2c230';
        ctx.beginPath(); ctx.arc(0, -h1 - 2, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore(); return;
  }
  if (crop.shape === 'stalk') { // jagung: batang tinggi + tongkol kuning
    ctx.strokeStyle = '#4e8a3a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -hgt); ctx.stroke();
    ctx.fillStyle = leaf;
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(dir * 10, -hgt * 0.55, 12, 4, dir * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(dir * 8, -hgt * 0.8, 10, 3.5, dir * -0.4, 0, Math.PI * 2); ctx.fill();
    }
    if (stage >= 3) {
      ctx.fillStyle = fruit;
      ctx.beginPath(); ctx.ellipse(6, -hgt * 0.55, 5, 10, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9e39a';
      ctx.beginPath(); ctx.ellipse(6, -hgt * 0.55, 3, 8, 0.25, 0, Math.PI * 2); ctx.fill();
    }
  } else if (crop.shape === 'root') { // wortel: daun berbulu + bahu oranye di tanah
    ctx.strokeStyle = leaf; ctx.lineWidth = 2.5;
    for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) {
      ctx.beginPath(); ctx.moveTo(0, -2);
      ctx.quadraticCurveTo(Math.sin(a) * 12, -hgt * 0.6, Math.sin(a) * 14, -hgt); ctx.stroke();
    }
    if (stage >= 3) {
      ctx.fillStyle = fruit;
      ctx.beginPath(); ctx.ellipse(0, -1, 7, 4, 0, 0, Math.PI); ctx.fill();
    }
  } else if (crop.shape === 'vine') { // labu: sulur merambat + labu besar
    ctx.strokeStyle = leaf; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-14, -6, -20, -2); ctx.moveTo(0, 0); ctx.quadraticCurveTo(14, -8, 20, -4); ctx.stroke();
    ctx.fillStyle = leaf;
    for (const [lx, ly] of [[-12, -8], [10, -10], [0, -14]]) {
      ctx.beginPath(); ctx.ellipse(lx, ly, 8, 5, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    if (stage >= 3) {
      ctx.fillStyle = fruit;
      ctx.beginPath(); ctx.ellipse(0, -6, stage === 4 ? 15 : 10, stage === 4 ? 11 : 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c96a10'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, 4); ctx.stroke();
    }
  } else { // bush / pepper / berry: semak + buah
    const bushR = stage === 4 ? 17 : stage === 3 ? 14 : 9 + stage * 2;
    ctx.fillStyle = leaf;
    ctx.beginPath(); ctx.arc(-bushR * 0.45, -hgt * 0.45, bushR * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(bushR * 0.45, -hgt * 0.45, bushR * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -hgt * 0.7, bushR * 0.66, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a6b2c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -hgt * 0.5); ctx.stroke();
    if (stage >= 3) {
      const n = crop.shape === 'berry' ? 5 : 3;
      ctx.fillStyle = fruit;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.5;
        ctx.beginPath(); ctx.arc(Math.cos(a) * bushR * 0.55, -hgt * 0.55 + Math.sin(a) * bushR * 0.4, stage === 4 ? 4.5 : 3, 0, Math.PI * 2); ctx.fill();
      }
      if (crop.shape === 'berry') {
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-8 + i * 8, -hgt - 2, 2.5, 0, Math.PI * 2); ctx.fill(); }
      }
      if (crop.shape === 'pepper') {
        ctx.fillStyle = fruit;
        for (const [px, py] of [[-8, -hgt * 0.5], [7, -hgt * 0.62]]) {
          ctx.beginPath(); ctx.ellipse(px, py, 2.5, 6, 0.3, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }
  ctx.restore();
}

// ---- ikon kecil untuk hotbar / inventory ----
export function drawSeedPacket(ctx, crop, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  rr(ctx, -11, -13, 22, 26, 3); ctx.fillStyle = '#fbf3dd'; ctx.fill();
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = crop.fruit;
  ctx.beginPath(); ctx.arc(0, -2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = crop.leaf; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, -11); ctx.stroke();
  ctx.fillStyle = INK; ctx.font = '700 7px Verdana'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(crop.name.slice(0, 4).toUpperCase(), 0, 8);
  ctx.restore();
}
export function drawHarvestIcon(ctx, crop, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = crop.fruit;
  if (crop.shape === 'stalk') { ctx.beginPath(); ctx.ellipse(0, 0, 5, 9, 0.3, 0, Math.PI * 2); ctx.fill(); }
  else if (crop.shape === 'root') { ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 2); ctx.lineTo(0, 10); ctx.lineTo(-6, 2); ctx.closePath(); ctx.fill(); }
  else if (crop.shape === 'vine') { ctx.beginPath(); ctx.ellipse(0, 0, 10, 8, 0, 0, Math.PI * 2); ctx.fill(); }
  else { ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
export function drawWateringCan(ctx, x, y, s, tilt) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(tilt || 0);
  ctx.fillStyle = '#5b8bc0';
  rr(ctx, -12, -10, 22, 20, 5); ctx.fill();
  ctx.strokeStyle = '#3f6a96'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(22, -12); ctx.lineTo(24, -8); ctx.lineTo(12, 2); ctx.closePath();
  ctx.fillStyle = '#5b8bc0'; ctx.fill();
  ctx.fillStyle = '#7fb2d9'; ctx.beginPath(); ctx.arc(23, -11, 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3f6a96'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(-14, 0, 7, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  ctx.restore();
}

// ---- geometri layout (dipakai render + input yang sama) ----
export function bedRect(bed) {
  const col = bed % 3, row = Math.floor(bed / 3);
  return { x: 118 + col * 358, y: 66 + row * 158, w: 338, h: 142 };
}
export function plotRect(bed, plot) {
  const b = bedRect(bed);
  const col = plot % 2, row = Math.floor(plot / 2);
  return { x: b.x + 10 + col * 164, y: b.y + 10 + row * 66, w: 154, h: 56 };
}
export function plotCenter(bed, plot) {
  const r = plotRect(bed, plot);
  return { x: r.x + r.w / 2, y: r.y + r.h - 6 };
}
// Hotbar: 6 benih + kaleng + keranjang. Slot i: 0..5 benih, 6 kaleng, 7 keranjang.
export function hotbarSlot(i) { return { x: 96 + i * 66, y: 408, w: 58, h: 58 }; }
export const WELL_RECT = { x: 18, y: 296, w: 78, h: 92 };
export const END_DAY_RECT = { x: 1108, y: 408, w: 140, h: 58 };
export const SHOP_NOTE_RECT = { x: 96, y: 470, w: 560, h: 10 };

// ---- gambar utama ----
export function drawGame(ctx, state, ui) {
  // ui: {tool, mouse:{x,y}, showNight, showOver, rain}
  drawSky(ctx, state);
  drawGarden(ctx, state, ui);
  drawTopBar(ctx, state);
  drawBottomBar(ctx, state, ui);
  drawParticles(ctx);
  drawFloaters(ctx, state);
  if (ui.mouse && ui.mouse.inside) drawCursorCan(ctx, state, ui);
  if (ui.showNight && state.lastNight && !state.over) drawNightPanel(ctx, state);
  if (state.over) drawOverPanel(ctx, state);
}

function drawSky(ctx, state) {
  ctx.fillStyle = GRASS_A; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = GRASS_B;
  for (let x = 0; x < W; x += 64) ctx.fillRect(x, 56, 32, 340);
  for (const s of speckles) { ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); }
  // Pagar kayu keliling kebun
  ctx.fillStyle = WOOD;
  ctx.fillRect(104, 58, 1072, 8); ctx.fillRect(104, 388, 1072, 8);
  ctx.fillRect(104, 58, 8, 338); ctx.fillRect(1168, 58, 8, 338);
  for (let x = 104; x <= 1176; x += 72) { ctx.fillRect(x, 52, 10, 20); ctx.fillRect(x, 382, 10, 20); }
  // Jalan batu di tengah
  ctx.fillStyle = '#cbb98f';
  for (let x = 118; x < 1168; x += 46) {
    ctx.beginPath(); ctx.ellipse(x + 20, 218, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Bunga hias di sudut
  for (const [fx, fy, fc] of [[130, 80, '#f2a7b8'], [1150, 370, '#f2d06b'], [1150, 80, '#e88bb0'], [130, 370, '#ffffff']]) {
    ctx.fillStyle = fc;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 5, fy + Math.sin(a) * 5, 3.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#f2c230'; ctx.beginPath(); ctx.arc(fx, fy, 3, 0, Math.PI * 2); ctx.fill();
  }
  drawWell(ctx);
  drawGardener(ctx);
}

function drawWell(ctx) {
  const r = WELL_RECT;
  ctx.fillStyle = '#9a938a';
  rr(ctx, r.x + 8, r.y + 44, 62, 40, 6); ctx.fill();
  ctx.strokeStyle = '#6e675f'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#3f6a96';
  ctx.beginPath(); ctx.ellipse(r.x + 39, r.y + 50, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(r.x + 10, r.y + 48); ctx.lineTo(r.x + 10, r.y + 8); ctx.moveTo(r.x + 68, r.y + 48); ctx.lineTo(r.x + 68, r.y + 8); ctx.stroke();
  ctx.fillStyle = '#c96a3b';
  ctx.beginPath(); ctx.moveTo(r.x + 2, r.y + 12); ctx.lineTo(r.x + 76, r.y + 12); ctx.lineTo(r.x + 66, r.y - 2); ctx.lineTo(r.x + 12, r.y - 2); ctx.closePath(); ctx.fill();
  text(ctx, 'SUMUR', r.x + 39, r.y + 84, 10, INK, 800, 'center');
}

function drawGardener(ctx) {
  // Tukang kebun kecil di samping sumur, kaleng di tangan.
  const x = 58, y = 250;
  ctx.fillStyle = '#7a5c38';
  ctx.beginPath(); ctx.ellipse(x, y + 34, 16, 5, 0, 0, Math.PI * 2); ctx.fill(); // bayangan
  ctx.fillStyle = '#5b8bc0'; rr(ctx, x - 11, y - 2, 22, 30, 8); ctx.fill(); // baju
  ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(x, y - 12, 10, 0, Math.PI * 2); ctx.fill(); // kepala
  ctx.fillStyle = '#e8b93c';
  ctx.beginPath(); ctx.ellipse(x, y - 19, 15, 5, 0, 0, Math.PI * 2); ctx.fill(); // topi
  ctx.fillRect(x - 4, y - 30, 8, 10);
  drawWateringCan(ctx, x + 24, y + 12, 0.7, 0.15); // kaleng di tangan
}

function drawGarden(ctx, state, ui) {
  for (let b = 0; b < BEDS; b++) {
    const r = bedRect(b);
    // Papan bed
    rr(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 10);
    ctx.fillStyle = WOOD; ctx.fill();
    ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 2; ctx.stroke();
    for (let p = 0; p < PLOTS_PER_BED; p++) {
      const pr = plotRect(b, p);
      const plot = state.beds[b].plots[p];
      rr(ctx, pr.x, pr.y, pr.w, pr.h, 6);
      ctx.fillStyle = plot.moisture > 0 ? SOIL_WET : SOIL_DRY;
      ctx.fill();
      // Tekstur tanah deterministik (sama di tiap render).
      const prng = mulberry32(1000 + b * 24 + p);
      ctx.fillStyle = plot.moisture > 0 ? '#54381f' : '#8a6a42';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.arc(pr.x + 8 + prng() * (pr.w - 16), pr.y + 8 + prng() * (pr.h - 16), 1.5 + prng() * 1.5, 0, Math.PI * 2); ctx.fill();
      }
      // Alur tanah
      ctx.strokeStyle = plot.moisture > 0 ? '#54381f' : SOIL_LINE; ctx.lineWidth = 1.5;
      for (let fy = pr.y + 14; fy < pr.y + pr.h - 4; fy += 12) {
        ctx.beginPath(); ctx.moveTo(pr.x + 6, fy); ctx.lineTo(pr.x + pr.w - 6, fy); ctx.stroke();
      }
      if (plot.moisture > 0) { // kilau basah
        ctx.fillStyle = '#ffffff22';
        rr(ctx, pr.x + 4, pr.y + 4, pr.w - 8, 10, 5); ctx.fill();
      }
      if (plot.crop) {
        const crop = CROP_BY_ID[plot.crop];
        const stage = growthStage(plot.progress, crop.days);
        const c = plotCenter(b, p);
        // Bayangan lembut di bawah tanaman (tanah terbaca, tanaman menempel).
        ctx.fillStyle = '#00000018';
        ctx.beginPath(); ctx.ellipse(c.x, c.y + 1, 20, 4, 0, 0, Math.PI * 2); ctx.fill();
        drawPlant(ctx, crop, stage, c.x, c.y, 1.2);
        const ripe = plot.progress >= crop.days;
        if (ripe) { // siap panen: badge emas "!" — HANYA bila benar-benar matang
          ctx.fillStyle = GOLD;
          ctx.beginPath(); ctx.arc(c.x + 52, c.y - 44, 9, 0, Math.PI * 2); ctx.fill();
          text(ctx, '!', c.x + 52, c.y - 44, 13, INK, 900, 'center');
        } else { // belum matang: label tahap + sisa hari (bukan badge palsu)
          text(ctx, plot.progress + '/' + crop.days + ' · ' + (crop.days - plot.progress) + 'h', c.x + 52, c.y - 40, 9, '#ffffff', 800, 'center');
        }
        if (plot.moisture > 0) {
          ctx.fillStyle = '#7fb2d9';
          ctx.beginPath(); ctx.arc(c.x - 56, c.y - 38, 5, 0, Math.PI * 2); ctx.fill();
          text(ctx, '~', c.x - 56, c.y - 38, 10, '#ffffff', 900, 'center');
        }
      } else {
        text(ctx, '+ tanam', pr.x + pr.w / 2, pr.y + pr.h / 2, 12, '#ffffffaa', 700, 'center');
      }
      // Hover: bingkai emas
      if (ui.mouse && ui.mouse.bed === b && ui.mouse.plot === p) {
        rr(ctx, pr.x - 2, pr.y - 2, pr.w + 4, pr.h + 4, 8);
        ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
      }
    }
  }
}

function drawTopBar(ctx, state) {
  // Bar atas krem kayu
  ctx.fillStyle = PANEL; ctx.fillRect(0, 0, W, 52);
  ctx.fillStyle = WOOD_DARK; ctx.fillRect(0, 52, W, 4);
  const season = seasonOf(state);
  const wk = weekIndex(state);
  // Kiri: koin, hari, target
  pill(ctx, 12, 9, 118, 34, '#fff6df', PANEL_LINE);
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(28, 26, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'K', 28, 27, 11, INK, 900, 'center');
  text(ctx, String(state.coins), 44, 27, 17, INK, 800);
  pill(ctx, 138, 9, 208, 34, '#fff6df', PANEL_LINE);
  text(ctx, 'Hari ' + state.day + '/28 · ' + season.name, 150, 27, 15, INK, 800);
  pill(ctx, 354, 9, 190, 34, season.color, PANEL_LINE);
  text(ctx, 'Target ' + state.earnedTotal + '/500', 366, 27, 15, INK, 800);
  // Tengah: pesan (di ruang bebas antara pill target dan kalender)
  text(ctx, state.message, 712, 27, 12, INK_SOFT, 600, 'center');
  // Kanan: kalender musim 7 hari
  text(ctx, 'Minggu ' + (wk + 1) + ' · Bonus: ' + season.note, 880, 15, 11, INK_SOFT, 700, 'left');
  for (let d = 0; d < 7; d++) {
    const x = 880 + d * 36, y = 22;
    rr(ctx, x, y, 32, 24, 5);
    ctx.fillStyle = d + 1 === dayInWeek(state) ? GOLD : '#fff6df';
    ctx.fill();
    ctx.strokeStyle = PANEL_LINE; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, String(d + 1), x + 16, y + 13, 12, INK, 800, 'center');
    if (d + 1 === dayInWeek(state)) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x + 27, y + 5, 3, 0, Math.PI * 2); ctx.fill(); }
  }
  // Cuaca + jam
  const wx = state.weather === 'hujan' ? 'Hujan' : 'Cerah';
  const tod = state.energy > 13 ? 'Pagi' : state.energy > 6 ? 'Siang' : 'Sore';
  if (state.weather === 'hujan') {
    ctx.fillStyle = '#7fb2d9';
    ctx.beginPath(); ctx.arc(1146, 24, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(1154, 26, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#f2c230'; ctx.beginPath(); ctx.arc(1148, 26, 8, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, wx + ' · ' + tod, 1162, 27, 14, INK, 800, 'left');
}

function drawBottomBar(ctx, state, ui) {
  ctx.fillStyle = PANEL; ctx.fillRect(0, 396, W, 84);
  ctx.fillStyle = WOOD_DARK; ctx.fillRect(0, 396, W, 4);
  // Hotbar benih + alat
  for (let i = 0; i < 8; i++) {
    const s = hotbarSlot(i);
    const active = ui.tool === (i < 6 ? 'seed:' + ['tomat', 'wortel', 'cabai', 'jagung', 'stroberi', 'labu'][i] : i === 6 ? 'water' : 'harvest');
    rr(ctx, s.x, s.y, s.w, s.h, 8);
    ctx.fillStyle = active ? '#ffe9a8' : '#fff6df'; ctx.fill();
    ctx.strokeStyle = active ? GOLD : PANEL_LINE; ctx.lineWidth = active ? 3 : 2; ctx.stroke();
    if (i < 6) {
      const crop = CROP_BY_ID[['tomat', 'wortel', 'cabai', 'jagung', 'stroberi', 'labu'][i]];
      drawSeedPacket(ctx, crop, s.x + 29, s.y + 24, 1);
      text(ctx, 'x' + (state.seeds[crop.id] || 0), s.x + 29, s.y + 50, 11, INK, 800, 'center');
      // Tombol beli "+" di sudut slot
      ctx.fillStyle = '#3f7d33'; ctx.beginPath(); ctx.arc(s.x + 50, s.y + 8, 9, 0, Math.PI * 2); ctx.fill();
      text(ctx, '+', s.x + 50, s.y + 8, 12, '#ffffff', 900, 'center');
      text(ctx, crop.seed + 'k', s.x + 50, s.y + 50, 9, INK_SOFT, 700, 'center');
    } else if (i === 6) {
      drawWateringCan(ctx, s.x + 29, s.y + 26, 1.1, -0.2);
      text(ctx, 'Air x' + state.water, s.x + 29, s.y + 50, 11, INK, 800, 'center');
    } else {
      ctx.fillStyle = '#b08954';
      ctx.beginPath(); ctx.ellipse(s.x + 29, s.y + 26, 16, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, ripeCount(state) + ' matang', s.x + 29, s.y + 50, 10, INK, 800, 'center');
    }
  }
  // Inventory panen (kanan)
  text(ctx, 'PANEN', 700, 414, 11, INK_SOFT, 800);
  let ix = 700;
  for (const crop of [{ id: 'tomat' }, { id: 'wortel' }, { id: 'cabai' }, { id: 'jagung' }, { id: 'stroberi' }, { id: 'labu' }].map(o => CROP_BY_ID[o.id])) {
    drawHarvestIcon(ctx, crop, ix + 12, 440, 1);
    text(ctx, 'x' + (state.harvest[crop.id] || 0), ix + 26, 440, 12, INK, 800);
    ix += 56;
  }
  // Energi
  text(ctx, 'Energi ' + state.energy + '/' + 20, 700, 466, 12, INK, 800);
  text(ctx, 'Ditanam ' + plantedCount(state) + ' · Matang ' + ripeCount(state), 880, 466, 12, INK, 800);
  // Tombol Akhiri Hari
  const b = END_DAY_RECT;
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fillStyle = '#3f7d33'; ctx.fill();
  ctx.strokeStyle = '#2f6e2a'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'Akhiri Hari', b.x + b.w / 2, b.y + b.h / 2, 16, '#ffffff', 800, 'center');
}

function drawParticles(ctx) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life--;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    if (p.kind === 'drop') {
      p.y += p.vy;
      ctx.fillStyle = '#7fb2d9';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 2.5, 4, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      p.y += p.vy;
      ctx.fillStyle = '#f2c230';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}
function drawFloaters(ctx, state) {
  ctx.font = '800 15px "Trebuchet MS", Verdana, sans-serif';
  for (let i = state.floaters.length - 1; i >= 0; i--) {
    const f = state.floaters[i];
    f.life--; f.y -= 0.7;
    if (f.life <= 0) { state.floaters.splice(i, 1); continue; }
    ctx.globalAlpha = Math.min(1, f.life / 20);
    ctx.fillStyle = GOLD;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }
}

function drawCursorCan(ctx, state, ui) {
  const m = ui.mouse;
  if (ui.tool === 'water') {
    drawWateringCan(ctx, m.x, m.y - 8, 1.2, -0.35);
  } else if (ui.tool === 'harvest') {
    ctx.fillStyle = '#b08954';
    ctx.beginPath(); ctx.ellipse(m.x, m.y - 10, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawNightPanel(ctx, state) {
  const n = state.lastNight;
  ctx.fillStyle = '#00000088'; ctx.fillRect(0, 0, W, H);
  rr(ctx, 390, 130, 500, 210, 14); ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = PANEL_LINE; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, n.final ? 'Musim Selesai!' : 'Malam Hari ' + (state.day - 1), 640, 160, 22, INK, 800, 'center');
  text(ctx, n.grew + ' tanaman tumbuh semalam dari tanah yang lembap.', 640, 196, 15, INK, 700, 'center');
  text(ctx, 'Koin hari ini: +' + n.earned + '  ·  Total musim: ' + state.earnedTotal + '/500', 640, 224, 15, INK, 700, 'center');
  text(ctx, 'Cuaca besok: ' + (n.weather === 'hujan' ? 'Hujan — tanaman lembap gratis!' : n.weather === 'panen' ? '—' : 'Cerah'), 640, 252, 15, INK, 700, 'center');
  if (!n.final) text(ctx, 'Klik di mana saja untuk lanjut ke hari ' + state.day + '.', 640, 292, 13, INK_SOFT, 700, 'center');
  else text(ctx, 'Tekan R untuk main lagi.', 640, 292, 13, INK_SOFT, 700, 'center');
}

function drawOverPanel(ctx, state) {
  const n = state.lastNight || { grew: 0, earned: 0 };
  ctx.fillStyle = '#00000088'; ctx.fillRect(0, 0, W, H);
  rr(ctx, 390, 110, 500, 250, 14); ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, state.won ? 'PANEN RAYA!' : 'Musim Berakhir', 640, 142, 24, INK, 800, 'center');
  text(ctx, state.won ? 'Target 500 koin tercapai — kebunmu juara!' : 'Target 500 koin belum tercapai. Coba lagi musim depan!', 640, 178, 15, INK, 700, 'center');
  text(ctx, 'Total panen musim ini: ' + state.earnedTotal + ' koin', 640, 210, 16, INK, 800, 'center');
  const total = Object.values(state.harvest).reduce((a, b) => a + b, 0);
  text(ctx, total + ' tanaman dipanen dalam 28 hari.', 640, 240, 15, INK, 700, 'center');
  text(ctx, 'Tekan R untuk main lagi.', 640, 300, 13, INK_SOFT, 700, 'center');
}
