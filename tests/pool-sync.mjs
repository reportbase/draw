// Checks that pool-engine.js, which ball.html rolls its ball with, is still wander's, word for word. Wander's is the source: change it
// there, then copy the file here. Not a part of npm test, since it needs the other repo.
//
//   node tests/pool-sync.mjs                                        compares with wander on GitHub (main)
//   POOL_ENGINE=../wander/pool-engine.js node tests/pool-sync.mjs   compares with a local copy
import { readFile } from 'node:fs/promises';
const mine = await readFile(new URL('../pool-engine.js', import.meta.url), 'utf8'), local = process.env.POOL_ENGINE;
const theirs = local ? await readFile(local, 'utf8') : await (await fetch('https://raw.githubusercontent.com/reportbase/wander/main/pool-engine.js')).text();
if (theirs.length < 10000) { console.error("could not load wander's pool-engine.js (" + theirs.length + ' characters)'); process.exit(1); }
if (mine === theirs) { console.log("ok   pool-engine.js is wander's"); process.exit(0); }
const a = mine.split('\n'), b = theirs.split('\n');
let i = 0;
while (a[i] === b[i]) i++;
console.error(`pool-engine.js differs from wander's at line ${i + 1}: copy wander's here`);
process.exit(1);
