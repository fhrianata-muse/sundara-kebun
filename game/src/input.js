// input.js — mouse + keyboard. Semua hit-test memakai geometri render.js yang sama,
// jadi yang terlihat bisa diklik adalah yang benar-benar bisa diklik.
import { BEDS, PLOTS_PER_BED } from './state.js';
import { bedRect, plotRect, hotbarSlot, WELL_RECT, END_DAY_RECT } from './render.js';

function inside(r, x, y) { return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; }

// Cari plot di bawah titik (x,y) di canvas, atau null.
export function plotAtPoint(x, y) {
  for (let b = 0; b < BEDS; b++) {
    if (!inside(bedRect(b), x, y)) continue;
    for (let p = 0; p < PLOTS_PER_BED; p++) {
      if (inside(plotRect(b, p), x, y)) return { bed: b, plot: p };
    }
  }
  return null;
}

// Pasang listener pada canvas. handlers:
//   onPlot(bed, plot) — klik plot kebun
//   onHotbar(slot, buy) — klik slot hotbar; buy=true bila yang diklik badge "+"
//   onWell() — klik sumur (isi ulang kaleng)
//   onEndDay() — klik tombol Akhiri Hari
//   onDismiss() — klik saat panel malam / panel akhir tampil
//   onKey(key) — tombol keyboard
//   onHover(mouse) — posisi mouse berubah; mouse={x,y,inside,bed,plot}
export function attachInput(canvas, handlers) {
  const mouse = { x: -1, y: -1, inside: false, bed: -1, plot: -1 };

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  }

  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x; mouse.y = p.y; mouse.inside = true;
    const hit = plotAtPoint(p.x, p.y);
    mouse.bed = hit ? hit.bed : -1;
    mouse.plot = hit ? hit.plot : -1;
    handlers.onHover(mouse);
  });
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false; mouse.bed = -1; mouse.plot = -1;
    handlers.onHover(mouse);
  });

  canvas.addEventListener('click', (e) => {
    const p = toCanvas(e);
    if (handlers.onDismiss()) return; // panel menelan klik
    const hit = plotAtPoint(p.x, p.y);
    if (hit) { handlers.onPlot(hit.bed, hit.plot); return; }
    if (inside(WELL_RECT, p.x, p.y)) { handlers.onWell(); return; }
    if (inside(END_DAY_RECT, p.x, p.y)) { handlers.onEndDay(); return; }
    for (let i = 0; i < 8; i++) {
      const s = hotbarSlot(i);
      if (inside(s, p.x, p.y)) {
        // Badge "+" di sudut kanan atas slot benih = beli 1 benih.
        const buy = i < 6 && p.x > s.x + 40 && p.y < s.y + 18;
        handlers.onHotbar(i, buy);
        return;
      }
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === ' ') e.preventDefault(); // Spasi tidak menggulir halaman
    if (e.repeat) return;
    handlers.onKey(e.key.toLowerCase());
  });

  return mouse;
}
