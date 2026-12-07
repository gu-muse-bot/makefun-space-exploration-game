// VELA DRIFT — the program that hands this game in (Node 22, standard library only).
//
// What lives here: game/ is the playable game, plain static files a desktop browser
// loads offline (game/index.html plus its ES modules, no vendored library, no network
// request). screenshots/ holds the four real captures of that game running. This
// program's only job is to stage both folders into the output directory and ask the
// vendored make.fun library to write /output/dossier.json — the summary the judge
// reads — from exactly what got staged.
//
// Run it locally (outside the grader's container) with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// To play the game itself while developing, run `node serve.ts` and open
// http://localhost:8080.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Step 1 — where the entry lives, and where the staged copy goes.
// MAKEFUN_OUTPUT_DIR stands in for /output outside the grader's container.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Step 2 — the scorer's caps for this competition, from the kit's reference/gate.json.
// text_max_bytes is the only one that shapes the dossier text; the rest mirror the
// refusals the scorer would make (at most 4 screenshots, none over 256 KiB; game/
// at most 993 files and 48 MiB in total, no path under game/ over 1000 bytes).
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Step 3 — stage the entry: the whole game folder, then the screenshots beside it.
// The screenshots folder is optional on disk (the dossier builder will refuse an
// entry without images), so copy it only when it is there.
function stageEntry(root: string, out: string): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
  const shots = join(root, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(out, 'screenshots'), { recursive: true });
  }
}

// Step 4 — when buildDossier refuses, say why in plain words before exiting.
// buildDossier stops at the first problem it meets, so re-measure the staged copy
// here: how many screenshots there are and how big each one is, how many files
// game/ holds and how big they are together, and whether index.html is present.
// This only runs on the failure path; a successful run never reaches it.
function explainRefusal(out: string, err: Error): string {
  const lines: string[] = [`main.ts: no dossier.json written: ${err.message}`];
  const shotsDir = join(out, 'screenshots');
  if (!existsSync(shotsDir)) {
    lines.push('  dossier: screenshots/ is missing (the first image by name is the cover)');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    lines.push(`  dossier: screenshots/ holds ${shots.length} image(s) (max ${dossierCaps.screenshots.max})`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      const head = readFileSync(join(shotsDir, name)).subarray(0, 3);
      const kind = head[0] === 0xff && head[1] === 0xd8 ? 'JPEG' : head[0] === 0x89 && head[1] === 0x50 ? 'PNG' : 'not an image';
      lines.push(`  dossier: screenshots/${name}: ${bytes} bytes (max ${dossierCaps.screenshots.max_bytes}), ${kind}`);
    }
  }
  const gameDir = join(out, 'game');
  let files = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) {
        files += 1;
        bytes += lstatSync(path).size;
      }
    }
  };
  if (existsSync(gameDir)) {
    walk(gameDir);
    lines.push(`  dossier: game/ holds ${files} file(s) totalling ${bytes} bytes (max ${dossierCaps.game_max_files} files, ${dossierCaps.game_max_bytes} bytes)`);
    lines.push(existsSync(join(gameDir, 'index.html')) ? '  dossier: game/index.html is present' : '  dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  } else {
    lines.push('  dossier: game/ is missing');
  }
  return lines.join('\n');
}

// The run: stage, then write the dossier. A refusal is a failed entry, so print
// the explanation and leave with a non-zero exit code instead of a half-written one.
stageEntry(repoRoot, outputDir);
try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, dossierCaps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(explainRefusal(outputDir, err));
  process.exitCode = 1;
}
