// Lentera Rimba entrypoint: hand the static game, its screenshots and the
// dossier to the grader output directory (MAKEFUN_OUTPUT_DIR locally).
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(out, { recursive: true });
for (const name of ['game', 'screenshots']) {
  const src = join(here, name);
  const dst = join(out, name);
  if (!existsSync(src)) throw new Error(`missing ${name}/ beside main.ts`);
  rmSync(dst, { recursive: true, force: true });
  cpSync(src, dst, { recursive: true });
}

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`Lentera Rimba: game + screenshots copied to ${out}, dossier ${dossier.length} bytes`);
