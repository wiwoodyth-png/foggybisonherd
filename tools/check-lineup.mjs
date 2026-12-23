// Checks the lineup data inside index.html for mistakes a person would miss.
// Usage: node tools/check-lineup.mjs [path/to/index.html]
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = process.argv[2] || path.join(ROOT, 'index.html');
const html = await readFile(file, 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const cut = script.indexOf('/* ---------- state ---------- */');
if (cut < 0) throw new Error('Could not find the state marker comment that ends the lineup data.');
const { STAGES, ACTS, GENRES } = vm.runInNewContext(script.slice(0, cut) + '\n({STAGES, ACTS, GENRES})');

const errors = [];
const ids = new Set();
const genres = new Set(GENRES.map(g => g.name));
let total = 0;
for (const [day, acts] of Object.entries(ACTS)) {
  const stages = new Set((STAGES[day] || []).map(([id]) => id));
  for (const a of acts) {
    total++;
    const who = `${day} ${a.name} (${a.id})`;
    if (ids.has(a.id)) errors.push(`${who}: duplicate id`);
    ids.add(a.id);
    if (!stages.has(a.stage)) errors.push(`${who}: unknown stage ${a.stage}`);
    if (!genres.has(a.genre)) errors.push(`${who}: unknown genre ${a.genre}`);
    if (!(a.e > a.s)) errors.push(`${who}: ends before it starts`);
  }
  for (const stage of stages) {
    const list = acts.filter(a => a.stage === stage).sort((x, y) => x.s - y.s);
    list.slice(1).forEach((a, i) => { if (a.s < list[i].e) errors.push(`${day} ${stage}: ${list[i].name} overlaps ${a.name}`); });
  }
}
console.log(`${total} set times checked in ${path.relative(process.cwd(), file)}`);
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
console.log('No duplicate ids, unknown stages, unknown genres, bad times or overlaps.');
console.log('This cannot catch a band on the wrong stage. Compare against the posters for that.');
