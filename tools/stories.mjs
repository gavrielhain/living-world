// Writes docs/writing/stage1-narrator.md from real simulations. Usage: node tools/stories.mjs
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';

const dir = mkdtempSync(path.join(tmpdir(), 'stories-'));
const get = (t) => {
  const f = path.join(dir, t);
  const r = spawnSync('npx', ['vitest', 'run', t], { env: { ...process.env, LW_STORY: f }, encoding: 'utf8' });
  if (r.status) throw new Error(r.stdout + r.stderr);
  return readFileSync(f, 'utf8');
};
const near = get('narrator').split(/^# /m).filter((s) => s.trim());
const far = get('story');
const parts = far.split(/^# /m), last = near.at(-1);
const name = (s) => s.split('\n')[0].trim(), body = (s, n) => s.split('\n').slice(1).filter((l) => l.trim()).slice(0, n).join('\n');
writeFileSync('docs/writing/stage1-narrator.md', `# דוגמאות מהמספר של שלב 1

הכול נוצר מסימולציות אמיתיות, בלי תיקון ביד אחרי היצירה.

## חמישים טקסטים ברצף ליד תאים חיים (עולם: ${name(last)})

${body(last, 50)}

## הידיעות הראשונות של עולם שלם (עולם: ${name(parts[1])})

${body(parts[1].split(/^## /m)[0], 100)}

# מה קרה בינתיים: פרקים אחרי דילוג

${parts[0].trim()}
`);
