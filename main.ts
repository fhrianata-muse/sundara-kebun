// main.ts — entrypoint Sundara Kebun (best-gardening-game-20261201-2200).
// Menyalin game/ dan screenshots/ dari repo ke direktori output, lalu menulis
// dossier.json dengan buildDossier dari vendor/makefun-game.ts (kit, tidak diubah).
// Deterministik: urutan salin terurut, tanpa stempel waktu — dua run menulis byte sama.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTreeSorted(srcDir, destDir) {
  mkdirSync(destDir, { recursive: true });
  const names = readdirSync(srcDir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
  for (const entry of names) {
    const src = join(srcDir, entry.name);
    const dest = join(destDir, entry.name);
    if (entry.isDirectory()) copyTreeSorted(src, dest);
    else if (entry.isFile()) cpSync(src, dest);
  }
}

function main() {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('main.ts: game/ tidak ditemukan di ' + REPO_ROOT);
  if (!existsSync(shotsDir)) throw new Error('main.ts: screenshots/ tidak ditemukan di ' + REPO_ROOT);

  // Output bersih setiap run supaya tidak ada sisa run lama.
  rmSync(OUTPUT_DIR, { recursive: true, force: true });
  mkdirSync(OUTPUT_DIR, { recursive: true });

  copyTreeSorted(gameDir, join(OUTPUT_DIR, 'game'));
  copyTreeSorted(shotsDir, join(OUTPUT_DIR, 'screenshots'));

  const dossier = buildDossier(OUTPUT_DIR, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
  console.log('dossier.json ditulis: ' + dossier.length + ' byte');
}

main();
