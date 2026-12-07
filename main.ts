// Harbor League — entrypoint: hands the game in to /output.
// Copies game/ and screenshots/ out of this repository and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Node 22, standard library only; no network, no build step.
// Output directory: MAKEFUN_OUTPUT_DIR, then OUTPUT_PATH, then
// argv[2], then /output. Paths resolve from this file's directory,
// so the program works from any working directory.
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));

function outputDir(): string {
  const env = process.env.MAKEFUN_OUTPUT_DIR || process.env.OUTPUT_PATH;
  if (env && env.trim() !== '') return resolve(env);
  const arg = process.argv[2];
  if (arg && arg.trim() !== '') return resolve(arg);
  return '/output';
}

function copyTree(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  const names = readdirSync(src).sort();
  for (const name of names) {
    const from = join(src, name);
    const to = join(dest, name);
    const st = lstatSync(from);
    if (st.isSymbolicLink()) throw new Error(`refusing to copy symlink: ${from}`);
    if (st.isDirectory()) copyTree(from, to);
    else if (st.isFile()) copyFileSync(from, to);
  }
}

function main(): void {
  const out = outputDir();
  const gameSrc = join(REPO_ROOT, 'game');
  const shotsSrc = join(REPO_ROOT, 'screenshots');
  if (!existsSync(gameSrc) || !statSync(gameSrc).isDirectory()) {
    throw new Error(`game/ not found under ${REPO_ROOT}`);
  }
  if (!existsSync(shotsSrc) || !statSync(shotsSrc).isDirectory()) {
    throw new Error(`screenshots/ not found under ${REPO_ROOT}`);
  }
  mkdirSync(out, { recursive: true });
  // Start clean so a stale file from an earlier run can never leak in.
  const outGame = join(out, 'game');
  const outShots = join(out, 'screenshots');
  if (existsSync(outGame)) rmSync(outGame, { recursive: true, force: true });
  if (existsSync(outShots)) rmSync(outShots, { recursive: true, force: true });
  copyTree(gameSrc, outGame);
  copyTree(shotsSrc, outShots);
  const dossier = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shotCount = readdirSync(outShots).length;
  console.log(`harbor-league: wrote ${out} (game/ + ${shotCount} screenshots + dossier.json ${dossier.length} bytes)`);
}

main();
