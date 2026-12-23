#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {estimate, warnings, improvements, BOARDS, BATTS, REGS, PARTS} from '../src/index.js';
const a = process.argv.slice(2), file = a.find(x => !x.startsWith('-'));
if (a.includes('--list')) {
  for (const [t, o] of Object.entries({board: BOARDS, batt: BATTS, reg: REGS, parts: PARTS})) { console.log(t); for (const k in o) console.log(`  ${k.padEnd(12)}${o[k].n}`); }
} else if (!file) {
  console.log('Usage: battery-drain project.json [--json] [--min-days N]\n       battery-drain --list\n\n--min-days makes it exit with an error when the battery lasts less than N days, for use in CI.');
  process.exitCode = a.includes('--help') ? 0 : 1;
} else try {
  const p = JSON.parse(readFileSync(file, 'utf8')), r = estimate(p), w = warnings(p), i = a.indexOf('--min-days'), min = i < 0 ? 0 : +a[i + 1];
  if (i >= 0 && !(min > 0)) throw new Error('--min-days needs a number of days');
  if (a.includes('--json')) console.log(JSON.stringify({...r, warnings: w}, null, 2));
  else {
    console.log(`Lasts about ${r.days < 3 ? (r.days * 24).toFixed(1) + ' hours' : Math.round(r.days) + ' days'}, average ${r.avg.toPrecision(3)} mA\n`);
    for (const d of r.drains) if (d.d > 0) console.log(`${(d.d / r.total * 100).toFixed(1).padStart(5)}%  ${d.n}`);
    for (const x of w) console.log(`\n${x.serious ? 'Problem' : 'Note'}: ${x.text}`);
    const f = improvements(p); if (f.length) console.log('\nWhat would help most'); for (const x of f) console.log(`  ${Math.round(x.days)} days: ${x.text}`);
  }
  if (r.days < min) { console.error(`\nLasts less than ${min} days`); process.exitCode = 2; }
} catch (e) { console.error(e.message); process.exitCode = 1; }
