import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryRoot = process.env.MAKEFUN_BOT_DIR
  ? resolve(process.env.MAKEFUN_BOT_DIR)
  : fileURLToPath(new URL('.', import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryAssets(srcRoot: string, dstRoot: string): void {
  mkdirSync(dstRoot, { recursive: true });
  cpSync(join(srcRoot, 'game'), join(dstRoot, 'game'), { recursive: true });
  const dstShots = join(dstRoot, 'screenshots');
  mkdirSync(dstShots, { recursive: true });
  const srcShots = join(srcRoot, 'screenshots');
  if (existsSync(srcShots)) {
    cpSync(srcShots, dstShots, { recursive: true });
  }
}

copyEntryAssets(entryRoot, outputDir);

try {
  const dossierBytes = buildDossier(outputDir, dossierCaps);
  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossierBytes);
  const parsed = JSON.parse(new TextDecoder().decode(dossierBytes));
  console.log(`Wrote ${dossierPath} (${parsed.images?.length ?? 0} screenshots, ${dossierBytes.length} bytes)`);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`Dossier build failed (${error.limit ?? 'validation'}): ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
