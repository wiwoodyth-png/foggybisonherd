// Saves a copy of the live crew list and picks. This only reads. It never writes.
// Usage: node tools/backup-data.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = await readFile(path.join(ROOT, 'index.html'), 'utf8');
const base = html.match(/const FB_URL = '([^']+)'/)[1];
const node = html.match(/const DATA_NODE = '([^']+)'/)[1];

const res = await fetch(`${base}${node}.json`);
if (!res.ok) throw new Error(`Database answered HTTP ${res.status}. Nothing was saved.`);
const data = await res.json();
if (!data) throw new Error('The database node is empty. Nothing was saved.');

const dir = path.join(ROOT, 'data-backup');
await mkdir(dir, { recursive: true });
const file = path.join(dir, `backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
await writeFile(file, JSON.stringify(data, null, 2));
console.log(`Saved ${(data.people || []).length} people to ${file}`);
console.log('This file has real names in it. data-backup/ is in .gitignore, so keep it out of the public repo.');
