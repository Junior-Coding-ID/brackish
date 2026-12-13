// BRACKISH — entry builder for the make.fun fishing bounty.
//
// The game itself is the static site in game/ (one canvas, classic scripts,
// no network, runs from file://). This program's only job is to hand it in:
// copy game/ and screenshots/ beside this file into the output directory
// (MAKEFUN_OUTPUT_DIR when set, otherwise /output) and write dossier.json
// with the vendored make.fun library, under the same caps the scorer uses.
//
//   mkdir -p out-test && MAKEFUN_OUTPUT_DIR=out-test node main.ts
//
// Play it by opening game/index.html in a desktop browser. One evening,
// 17:00 to 19:00: cast into the strata, fight what bites on the Salt Line,
// spend cash on gear without ever lowering the worth of the day, and close
// the ledger at or past the 350 quota.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer passes to buildDossier. Only text_max_bytes shapes the
// dossier bytes; the rest refuse an entry the scorer would refuse anyway
// (more than 4 screenshots, one over 256 KiB, an oversized game tree), so a
// local run fails exactly where the graded run would.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  const shots = join(here, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(out, 'screenshots'), { recursive: true });
  }
}

function main(): void {
  copyEntry();
  try {
    const dossier = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), dossier);
    console.log(`BRACKISH entry written to ${out} (dossier.json ${dossier.length} bytes)`);
  } catch (err) {
    if (err instanceof DossierError) {
      // Name the cap that refused, so the fix is obvious from a local run.
      console.error(`dossier refused${err.limit ? ` (${err.limit})` : ''}: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
