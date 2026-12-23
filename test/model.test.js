import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync, spawnSync} from 'node:child_process';
import {BOARDS, BATTS, REGS, PARTS, estimate, warnings, improvements, forTarget} from '../src/index.js';
const near = (x, y, t = 0.01) => assert.ok(Math.abs(x / y - 1) < t, `${x} is not near ${y}`);
const base = {board: 'esp32', reg: 'none', cap: 1000, usable: 100, loss: 0, every: 3600, steps: [{name: 'x', s: 3.6, ma: 100}]};
const node = {board: 'devkit', parts: ['bme280'], steps: [{kind: 'cpu', s: 0.5}, {kind: 'sens', s: 0.2}, {kind: 'wifi', s: 3}]};
test('matches a hand calculation', () => near(estimate(base).days, 1000 / (0.1 * 24 + 0.01 * 24 * 3596.4 / 3600)));
test('self-discharge matches a day by day simulation', () => {
  const p = {...base, loss: 50}, r = estimate(p), D = r.avg * 24, k = Math.LN2 / 365.25;
  let q = 1000, d = 0; while (q > 0) { q -= (D + k * q) / 100; d += 0.01; }
  near(r.days, d); near(r.total * r.days, 1000);
});
test('an AMS1117 alone flattens an 18650 in under 25 days', () => assert.ok(estimate({...base, cap: 3000, reg: 'ams1117'}).days <= 25));
test('buck-boost converts by power', () => near(estimate({...base, reg: 'bb'}).steps[0].ma, 100 * 3.3 / (3.7 * 0.9)));
test('target answers give the target life', () => {
  const p = {...node, board: 'esp32'};
  near(estimate({...p, cap: forTarget(p, 365).need}).days, 365);
  near(estimate({...p, every: forTarget(p, 1000).every}).days, 1000);
  assert.equal(forTarget(node, 3650).every, null);
});
test('warns that a coin cell cannot run Wi-Fi', () => assert.ok(warnings({...node, board: 'esp32', batt: 'cr2032', reg: 'none'}).some(w => w.serious && /brown out/.test(w.text))));
test('every combination works and every improvement improves', () => {
  for (const board in BOARDS) for (const batt in BATTS) for (const reg in REGS) for (const parts of [[], Object.keys(PARTS)]) {
    const p = {board, batt, reg, parts, steps: [{s: 1}, {kind: 'sens', s: 1}]}, r = estimate(p);
    assert.ok(r.days > 0 && isFinite(r.days)); warnings(p);
    for (const f of improvements(p)) assert.ok(f.text && f.days > r.days);
  }
});
test('takes your own board and rejects typos', () => {
  near(estimate({...base, board: {n: 'Mine', sleep: 10, cpu: 20, vmin: 3, vmax: 3.6}}).days, estimate(base).days);
  assert.throws(() => estimate({board: 'esp23'}), /Unknown board/);
  assert.throws(() => estimate({board: 'pico', steps: [{kind: 'wifi', s: 1}]}), /no wifi/);
});
test('command line', () => {
  const run = (...a) => spawnSync(process.execPath, ['bin/cli.js', 'examples/weather-node.json', ...a], {encoding: 'utf8'});
  assert.match(run().stdout, /Lasts about \d+ days/); assert.equal(run('--min-days', '30').status, 0); assert.equal(run('--min-days', '9999').status, 2);
});
test('docs page is up to date', () => { const f = 'docs/index.html', was = readFileSync(f, 'utf8'); execFileSync(process.execPath, ['build.js']); assert.equal(readFileSync(f, 'utf8'), was); });
