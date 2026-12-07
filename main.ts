// main.ts — Ember Strikers entry program (Node 22, standard library only).
// It hands the game in: copies this repository's game/ and screenshots/
// beside this file into /output and writes /output/dossier.json with the
// vendored make.fun library, so the scorer can check the entry exactly as
// the gate's own buildDossier would write it.
//
// Run it locally before submitting:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse, so passing them here makes this
// program fail locally exactly where the gate would.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isPngOrJpeg(path: string): boolean {
  const head = readFileSync(path).subarray(0, 8);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return head.equals(png) || (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff);
}

// Every reason buildDossier would refuse this entry, checked up front so a
// local run prints all of them at once instead of stopping at the first.
function findRefusals(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');

  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    let entries = 0;
    let bytes = 0;
    let indexBytes = -1;
    const walk = (path: string, rel: string) => {
      for (const entry of readdirSync(path, { withFileTypes: true })) {
        const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
        entries++;
        if (Buffer.byteLength(childRel) > caps.game_path_max_bytes) {
          found.push(`dossier cap: game/${childRel} is over ${caps.game_path_max_bytes} bytes of path`);
        }
        const childPath = join(path, entry.name);
        if (entry.isDirectory()) walk(childPath, childRel);
        else if (entry.isFile()) {
          const size = lstatSync(childPath).size;
          bytes += size;
          if (childRel === 'index.html') indexBytes = size;
        } else {
          found.push(`dossier: game/${childRel} is a symbolic link or special file`);
        }
      }
    };
    walk(gameDir, '');
    if (entries > caps.game_max_files) found.push(`dossier cap: game/ has ${entries} entries (max ${caps.game_max_files})`);
    if (bytes > caps.game_max_bytes) found.push(`dossier cap: game/ is ${bytes} bytes (max ${caps.game_max_bytes})`);
    if (indexBytes === -1) found.push('dossier: game/index.html is missing');
    else if (indexBytes > 1024 * 1024) found.push(`dossier cap: game/index.html is ${indexBytes} bytes (max 1048576)`);
  }

  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${shots.length} files (max ${maxShots})`);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters`);
      }
      if (lstatSync(path).size > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} is over ${maxShotBytes} bytes`);
      }
      if (!isPngOrJpeg(path)) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return found;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`main.ts: wrote ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const refusals = findRefusals(out);
  console.error('main.ts: no dossier.json written: buildDossier refuses this entry:');
  for (const line of refusals) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}
