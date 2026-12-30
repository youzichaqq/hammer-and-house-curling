// Hammer & House hand-in program (Node 22, standard library only).
// The game is the static site under game/; this program copies game/ and
// screenshots/ beside itself into the output directory and writes
// dossier.json with the kit's vendored buildDossier, exactly as the
// competition's gate will rebuild it.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Local play:   node serve.ts   then open the printed address.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });

// Screenshots in the repository may be base64 text rather than image bytes
// (they were uploaded through a text-only channel). Copy each one out as a
// real image: if the bytes are not JPEG/PNG/WebP but decode from base64 to
// one of those, write the decoded bytes; otherwise copy the file as-is.
function isImageBytes(bytes: Buffer): boolean {
  const jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png =
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const webp =
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP';
  return jpeg || png || webp;
}

function screenshotBytes(path: string): Buffer {
  const raw = readFileSync(path);
  if (isImageBytes(raw)) return raw;
  const text = raw.toString('utf8').replace(/\s+/g, '');
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(text) && text.length % 4 === 0) {
    const decoded = Buffer.from(text, 'base64');
    if (isImageBytes(decoded)) return decoded;
  }
  return raw;
}

if (existsSync(join(here, 'screenshots'))) {
  for (const name of readdirSync(join(here, 'screenshots'))) {
    writeFileSync(join(out, 'screenshots', name), screenshotBytes(join(here, 'screenshots', name)));
  }
}

// The gate's caps: dossier text, screenshot count/size, and game/ limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written to', out);
} catch (err) {
  console.error('buildDossier refused:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
