// Lantern Duel — Three Bridges: entry point for make.fun (Node 22,
// standard library only, no build step). The game itself is the static
// site under game/; this program copies game/ and screenshots/ into the
// output directory and writes dossier.json with the vendored library.
//
// Local run:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally:
//   node serve.ts   →   http://localhost:8080

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition; only text_max_bytes shapes the
// dossier bytes, the rest make buildDossier refuse an entry the scorer
// would refuse, so a local run surfaces problems before submission.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Fail fast with a readable message instead of a stack trace when the
// entry beside this file is incomplete (missing page, no screenshots,
// an oversized screenshot the dossier would refuse anyway).
function preflight(): string[] {
  const problems: string[] = [];
  if (!existsSync(join(here, 'game', 'index.html'))) {
    problems.push('game/index.html is missing');
  }
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  if (shots.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > CAPS.screenshots.max) {
    problems.push(`screenshots/ has ${shots.length} files (max ${CAPS.screenshots.max}): ${shots.join(', ')}`);
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > CAPS.screenshots.max_bytes) {
      problems.push(`screenshots/${name} is ${bytes} bytes (max ${CAPS.screenshots.max_bytes})`);
    }
  }
  return problems;
}

const problems = preflight();
if (problems.length > 0) {
  console.error('main.ts: entry is not ready to hand in:');
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

let dossier: string;
try {
  dossier = buildDossier(out, CAPS);
} catch (err) {
  console.error(`main.ts: no dossier.json written: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
writeFileSync(join(out, 'dossier.json'), dossier);

const shotNames = readdirSync(join(out, 'screenshots')).sort();
console.log(`Lantern Duel entry copied to ${out}`);
console.log(`  screenshots: ${shotNames.join(', ')} (cover: ${shotNames[0]})`);
console.log(`  dossier.json: ${Buffer.byteLength(dossier)} bytes`);
