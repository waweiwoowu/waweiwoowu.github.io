// Puts Boardless's own Avalon into site/avalon.js: the rules, the screens and how its computer players decide, as they
// are in a release. After a release that changed one of them, put its number here and run: node scripts/boardless.mjs
//
// The page has no build step, so the result is in git. Only this script needs the internet, for the code and for esbuild.
import {execSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const VERSION = 'v0.3.3';
const REPO = 'https://github.com/waweiwoowu/boardless-bot';

/** All that the page needs of it. The bundler leaves out the rest. */
const NEEDED = `
export {deriveRng, isRejection} from '@boardless/engine';
export {avalonRules as rules} from './packages/game-avalon/src/rules.ts';
export {DEFAULT_SETTINGS} from './packages/game-avalon/src/settings.ts';
export {avalonUi as ui} from './packages/game-avalon/src/ui.ts';
export {cardFor, merlinGuess, teamFor, voteFor} from './apps/ai/src/games/avalon/rules.ts';
`;

/**
 * Boardless reads a table's stored settings with zod, a library that is bigger than the game. The page stores none. So
 * this stands in for it, and answers every call with itself.
 */
const ZOD = `
const nothing = new Proxy(() => {}, {get: () => nothing, apply: () => nothing});
export {nothing as z};
`;

const folder = mkdtempSync(join(tmpdir(), 'boardless-'));
try {
  const answer = await fetch(`${REPO}/archive/refs/tags/${VERSION}.tar.gz`);
  if (!answer.ok) throw new Error(`${REPO} has no ${VERSION}: ${answer.status}`);
  writeFileSync(join(folder, 'boardless.tar.gz'), Buffer.from(await answer.arrayBuffer()));
  writeFileSync(join(folder, 'needed.js'), NEEDED);
  writeFileSync(join(folder, 'zod.js'), ZOD);
  const run = (command) => execSync(command, {cwd: folder, stdio: ['ignore', 'ignore', 'inherit']});
  run('tar -xzf boardless.tar.gz --strip-components=1');
  run([
    'npx --yes esbuild@0.28.2 needed.js --bundle --format=esm --target=es2022 --charset=utf8 --log-level=warning --outfile=avalon.js',
    '--alias:zod=./zod.js --alias:@boardless/engine=./packages/engine/src/index.ts --alias:@boardless/game-avalon=./packages/game-avalon/src/roles.ts',
  ].join(' '));
  const code = readFileSync(join(folder, 'avalon.js'), 'utf8');
  const head = `// Avalon from Boardless ${VERSION}: ${REPO}\n// MIT License, Copyright (c) 2026 waweiwoowu. Made by scripts/boardless.mjs: don't change it here.\n\n`;
  writeFileSync(join(import.meta.dirname, '../site/avalon.js'), head + code);
  console.log(`site/avalon.js: Boardless ${VERSION}, ${Math.round(code.length / 1000)} kB`);
} finally {
  rmSync(folder, {recursive: true, force: true, maxRetries: 10, retryDelay: 200});
}
