// Battery life model. Currents in mA unless the name says uA. Time in seconds.
// src: d = datasheet, m = measured by a third party, e = estimate.
const U = {
  esp32: 'https://documentation.espressif.com/esp32_datasheet_en.pdf',
  c3: 'https://www.scs.stanford.edu/~zyedidia/docs/pcb/esp32_c3_datasheet.pdf',
  e8266: 'https://documentation.espressif.com/0a-esp8266ex_datasheet_en.html',
  luc: 'https://lucidar.me/en/esp32/power-consumption-of-esp32/',
  gri: 'https://github.com/grillbaer/esp32-power-consumption-test',
  spark: 'https://learn.sparkfun.com/tutorials/reducing-arduino-power-consumption/all',
  pico: 'https://datasheets.raspberrypi.com/pico/pico-datasheet.pdf',
  pico2: 'https://pip-assets.raspberrypi.com/categories/1005-raspberry-pi-pico-2/documents/RP-008299-DS-3-pico-2-datasheet.pdf',
  nrf: 'https://docs.nordicsemi.com/r/bundle/ps_nrf52840/page/keyfeatures_html5.html',
  sx: 'https://cdn.sparkfun.com/assets/7/7/3/2/2/SX1276_Datasheet.pdf',
  bme: 'https://raw.githubusercontent.com/d2r2/go-bsbmp/master/docs/BST-BME280_DS001-12.pdf',
  ds18: 'https://www.analog.com/media/en/knowledge-bundles/ds18b20.md',
  mcp: 'https://www.farnell.com/datasheets/1784514.pdf',
  ams: 'https://wiki.adom.inc/kyle/ams1117',
  am312: 'https://forum.mysensors.org/topic/3658/pir-am312',
  e91: 'https://courses.egr.uh.edu/ECE/ECE2100/Archive/Spring%202024%20Honors/E91.pdf',
  l91: 'https://data.energizer.com/pdfs/L91.pdf'
};
// vmin/vmax: supply range at the board's own input. own: has its own regulator, so currents are already at the input.
const BOARDS = {
  esp32: {n:'ESP32 module, bare', sleep:10, cpu:50, wifi:[240,100], ble:130, vmin:3.0, vmax:3.6, radio:'wifi'},
  devkit: {n:'ESP32-DevKitC V4', sleep:3800, cpu:65, wifi:[240,100], ble:130, vmin:4.4, vmax:12, radio:'wifi', own:1, bare:'esp32'},
  nodemcu: {n:'NodeMCU ESP-32S', sleep:4700, cpu:64.6, wifi:[240,100], ble:130, vmin:4.4, vmax:12, radio:'wifi', own:1, bare:'esp32'},
  lolin: {n:'LOLIN32 V1.0.0', sleep:130, cpu:55.7, wifi:[240,100], ble:130, vmin:3.4, vmax:5.5, radio:'wifi', own:1, bare:'esp32'},
  firebeetle: {n:'FireBeetle ESP32 (DFR0478)', sleep:10, cpu:56, wifi:[240,100], ble:130, vmin:3.4, vmax:5.5, radio:'wifi', own:1},
  c3: {n:'ESP32-C3 module, bare', sleep:5, cpu:28, wifi:[335,84], vmin:3.0, vmax:3.6, radio:'wifi'},
  e8266: {n:'ESP8266 module, bare', sleep:20, cpu:15, wifi:[170,56], vmin:2.5, vmax:3.6, radio:'wifi'},
  nrf: {n:'nRF52840, bare', sleep:1.5, cpu:3.3, ble:8.1, vmin:1.7, vmax:3.6, radio:'ble'},
  m328: {n:'ATmega328P, bare, 3.3 V 8 MHz', sleep:6, cpu:4, vmin:2.7, vmax:5.5, radio:'lora'},
  uno: {n:'Arduino Uno', sleep:30000, cpu:45, vmin:7, vmax:12, radio:'lora', own:1, bare:'m328'},
  pico: {n:'Raspberry Pi Pico', sleep:1300, cpu:25, vmin:1.8, vmax:5.5, radio:'lora', own:1, at:5},
  pico2: {n:'Raspberry Pi Pico 2', sleep:148, cpu:12.4, vmin:1.8, vmax:5.5, radio:'lora', own:1, at:5}
};
const BATTS = {
  li18650: {n:'18650 Li-ion, 1 cell', cap:3000, v:3.7, full:4.2, empty:3.0, loss:20, pulse:3000},
  lipo: {n:'LiPo pouch, 1 cell', cap:1000, v:3.7, full:4.2, empty:3.0, loss:25, pulse:1000},
  lfp: {n:'18650 LiFePO4, 1 cell', cap:1500, v:3.2, full:3.6, empty:2.5, loss:20, pulse:3000},
  aa2: {n:'2 × AA alkaline', cap:2500, v:3.0, full:3.2, empty:1.8, loss:3, pulse:1000},
  aa3: {n:'3 × AA alkaline', cap:2500, v:4.5, full:4.8, empty:2.7, loss:3, pulse:1000},
  aa4: {n:'4 × AA alkaline', cap:2500, v:6.0, full:6.4, empty:3.6, loss:3, pulse:1000},
  l912: {n:'2 × AA lithium (L91)', cap:3000, v:3.0, full:3.6, empty:2.4, loss:1, pulse:2000},
  cr2032: {n:'CR2032 coin cell', cap:220, v:3.0, full:3.3, empty:2.0, loss:1, pulse:15},
  v9: {n:'9 V alkaline block', cap:500, v:9, full:9.6, empty:6, loss:3, pulse:300}
};
const REGS = {
  none: {n:'None, battery straight to 3.3 V pin', iq:0, drop:0, vin:99, max:1e9},
  mcp1700: {n:'MCP1700 LDO', iq:0.0016, drop:0.178, vin:6, max:250},
  ht7333: {n:'HT7333 LDO', iq:0.004, drop:0.17, vin:12, max:250},
  ams1117: {n:'AMS1117 LDO', iq:5, drop:1.1, vin:15, max:800},
  bb: {n:'Buck-boost converter, 90%', iq:0.015, drop:0, vin:5.5, max:1000, eff:0.9}
};
// on: extra mA in the "read sensors" step. off: uA at all other times while powered. fixed: cannot be switched off.
const PARTS = {
  bme280: {n:'BME280', on:0.714, off:0.1},
  ds18b20: {n:'DS18B20', on:1, off:0.75},
  dht22: {n:'DHT22', on:2.5, off:50},
  pir: {n:'AM312 motion sensor', on:0, off:14.2, fixed:1},
  soil: {n:'Capacitive soil probe', on:5, off:5000},
  oled: {n:'0.96 in OLED, on while reading', on:20, off:10},
  gps: {n:'GPS receiver, always on', on:0, off:40000},
  led: {n:'Power LED, always lit', on:0, off:1500, fixed:1}
};
const LORA = 29, TXSHARE = 0.2, YEAR = 365.25;

// Boards, batteries and regulators can be an id from the lists above or your own object of the same shape.
const pick = (list, k) => typeof k === 'object' ? k : list[k];

function stepMa(s, p) {
  const b = pick(BOARDS, s.board);
  if (p.ma != null) return p.ma;
  if (p.kind === 'wifi' && b.wifi) return b.wifi[1] + TXSHARE * (b.wifi[0] - b.wifi[1]);
  if (p.kind === 'ble' && b.ble) return b.ble;
  if (p.kind === 'lora') return b.cpu + LORA;
  if (p.kind === 'sens') return b.cpu + s.parts.reduce((a, k) => a + pick(PARTS, k).on, 0);
  return b.cpu;
}
function peakMa(s) {
  const b = pick(BOARDS, s.board);
  return Math.max(0, ...s.steps.map(p => p.ma == null && p.kind === 'wifi' && b.wifi ? b.wifi[0] : stepMa(s, p)));
}
function calc(s) {
  const b = pick(BOARDS, s.board), bat = pick(BATTS, s.batt), reg = b.own ? REGS.none : pick(REGS, s.reg);
  const scale = b.own ? (b.at ? b.at / bat.v : 1) : reg.eff ? 3.3 / (bat.v * reg.eff) : 1;
  const steps = s.steps.map(p => ({name: p.name, s: Math.max(0, p.s), ma: stepMa(s, p) * scale}));
  const awake = steps.reduce((a, p) => a + p.s, 0);
  const cycle = Math.max(s.every, awake, 0.001), asleep = cycle - awake;
  const perDay = 86400 / cycle, h = 1 / 3600;
  const sleepMa = (s.sleep == null ? b.sleep : s.sleep) / 1000 * scale;
  const drains = steps.map(p => ({n: p.name, d: p.ma * p.s * h * perDay, k: 'step'}));
  drains.push({n: b.own ? 'Board while asleep' : 'Chip while asleep', d: sleepMa * asleep * h * perDay, k: 'sleep'});
  // An idle sensor draws its standby current in every step; if gated, only while awake.
  let idle = 0;
  for (const k of s.parts) {
    const p = pick(PARTS, k), sec = s.gate && !p.fixed ? awake : cycle;
    const d = p.off / 1000 * scale * sec * h * perDay;
    if (!(s.gate && !p.fixed)) idle += p.off / 1000 * scale;
    drains.push({n: p.n + (p.fixed ? '' : ' on standby'), d, k: 'part', id: k});
  }
  if (reg.iq) drains.push({n: reg.n.split(',')[0] + ' overhead', d: reg.iq * 24, k: 'reg'});
  const D = drains.reduce((a, x) => a + x.d, 0);
  const C = s.cap * s.usable / 100;
  const kd = -Math.log(1 - Math.min(99, Math.max(0, s.loss)) / 100) / YEAR; // self-discharge per day
  const days = D <= 0 ? Infinity : kd > 0 ? Math.log(1 + kd * C / D) / kd : C / D;
  if (kd > 0 && isFinite(days)) drains.push({n: 'Battery self-discharge', d: Math.max(0, C / days - D), k: 'self'});
  drains.sort((x, y) => y.d - x.d);
  const total = drains.reduce((a, x) => a + x.d, 0);
  return {days, drains, total, avg: D / 24, awake, asleep, cycle, steps, floor: sleepMa + idle + reg.iq, C, peak: peakMa(s) * scale};
}
function check(s) {
  const b = pick(BOARDS, s.board), bat = pick(BATTS, s.batt), reg = b.own ? REGS.none : pick(REGS, s.reg), r = calc(s), out = [];
  const bad = t => out.push({bad: 1, t}), note = t => out.push({bad: 0, t});
  const v = x => x.toFixed(1) + ' V', drop = reg.eff ? 0 : reg.drop;
  if (r.awake > s.every) bad('The awake steps take longer than the wake interval, so it never sleeps.');
  if (r.peak > bat.pulse) bad(`Peaks of about ${Math.round(r.peak)} mA are more than this battery can deliver (about ${bat.pulse} mA). It will brown out and reset.`);
  if (!b.own && peakMa(s) > reg.max) bad(`Peaks of about ${Math.round(peakMa(s))} mA are over the ${reg.n.split(' ')[0]}'s ${reg.max} mA rating.`);
  if (!b.own && bat.full > reg.vin) bad(`A full battery is ${v(bat.full)}, over this regulator's ${v(reg.vin)} input limit.`);
  if ((b.own || s.reg === 'none') && bat.full > b.vmax + 0.01) bad(`A full battery is ${v(bat.full)}, over the board's ${v(b.vmax)} limit.`);
  if (!reg.eff && bat.v - drop < b.vmin) bad(`The board needs about ${v(b.vmin + drop)} in and this battery sits near ${v(bat.v)}. It may run erratically or not start.`);
  else if (!reg.eff && bat.empty - drop < b.vmin) note(`The supply gets too low at about ${v(b.vmin + drop)}, before the battery is empty at ${v(bat.empty)}. The usable capacity setting should allow for that.`);
  return out;
}
const clone = s => JSON.parse(JSON.stringify(s));
function bestReg(s) {
  let best = null;
  for (const k in REGS) {
    const t = clone(s); t.reg = k;
    if (check(t).some(c => c.bad)) continue;
    const d = calc(t).days;
    if (!best || d > best.d * 1.001) best = {k, d};
  }
  return best && best.k;
}
function fixes(s) {
  const b = pick(BOARDS, s.board), base = calc(s), out = [];
  const add = (t, f) => { const n = clone(s); if (f(n) === false) return; const d = calc(n).days; if (d > base.days * 1.05) out.push({t, s: n, days: d, x: d / base.days, bad: check(n).some(c => c.bad)}); };
  if (b.own && b.bare) for (const g of [b.bare]) add('', n => { n.board = g; n.sleep = null; const k = bestReg(n); if (!k) return false; n.reg = k; });
  const o = out[0]; if (o) o.t = `Swap the dev board for a bare ${pick(BOARDS, o.s.board).n.split(',')[0]}` + (o.s.reg === 'none' ? '' : ` plus ${REGS[o.s.reg].n.split(',')[0]}`);
  if (!b.own) { const k = bestReg(s); if (k && k !== s.reg) add(k === 'none' ? 'Drop the regulator and run straight from the battery' : `Change the regulator to ${REGS[k].n.split(',')[0]}`, n => { n.reg = k; }); }
  if (!s.gate && s.parts.some(k => !pick(PARTS, k).fixed)) add('Cut sensor power while asleep, using a MOSFET or a spare pin', n => { n.gate = true; });
  if (s.parts.includes('led')) add('Remove the power LED', n => { n.parts = n.parts.filter(k => k !== 'led'); });
  if (s.every > base.awake) add('Wake half as often', n => { n.every *= 2; });
  const i = s.steps.reduce((m, p, j) => base.steps[j].ma * base.steps[j].s > base.steps[m].ma * base.steps[m].s ? j : m, 0);
  if (s.steps[i]) add(`Halve the time spent on “${s.steps[i].name}”`, n => { n.steps[i].s /= 2; });
  return out.filter(x => !x.bad || check(s).some(c => c.bad)).sort((x, y) => y.days - x.days).slice(0, 4);
}
function target(s, days) {
  const D = calc(s), kd = -Math.log(1 - Math.min(99, Math.max(0, s.loss)) / 100) / YEAR;
  const need = D.avg * 24 * (kd > 0 ? (Math.exp(kd * days) - 1) / kd : days) / (s.usable / 100);
  const life = e => { const t = clone(s); t.every = e; return calc(t).days; };
  const max = 7 * 86400;
  let lo = Math.max(D.awake, 1), hi = max, every = null;
  if (life(lo) >= days) every = lo;
  else if (life(hi) >= days) { for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; life(m) >= days ? hi = m : lo = m; } every = hi; }
  return {need, every};
}
const START = {board:'devkit', batt:'li18650', cap:3000, usable:80, loss:20, reg:'mcp1700', every:900, sleep:null, gate:false, parts:['bme280'],
  steps:[{name:'Boot', kind:'cpu', s:0.5, ma:null}, {name:'Read sensors', kind:'sens', s:0.2, ma:null}, {name:'Send over Wi-Fi', kind:'wifi', s:3, ma:null}]};

// Fills in defaults and rejects anything it does not know, so a typo cannot give a silent wrong answer.
function project(o) {
  const s = Object.assign({board: 'esp32', batt: 'li18650', reg: 'mcp1700', usable: 80, every: 900, sleep: null, gate: false, parts: [], steps: []}, clone(o));
  for (const [f, list] of [['board', BOARDS], ['batt', BATTS], ['reg', REGS]]) if (!s[f] || typeof s[f] !== 'object' && !Object.hasOwn(list, s[f])) throw new Error(`Unknown ${f} "${s[f]}". Known: ${Object.keys(list).join(', ')}`);
  for (const k of s.parts) if (!k || typeof k !== 'object' && !Object.hasOwn(PARTS, k)) throw new Error(`Unknown part "${k}". Known: ${Object.keys(PARTS).join(', ')}`);
  const bat = pick(BATTS, s.batt), b = pick(BOARDS, s.board);
  s.cap ??= bat.cap; s.loss ??= bat.loss;
  s.steps = s.steps.map(p => Object.assign({name: 'Step', kind: 'cpu', ma: null}, p));
  for (const p of s.steps) {
    if (!['cpu', 'sens', 'wifi', 'ble', 'lora'].includes(p.kind)) throw new Error(`Step "${p.name}": unknown kind "${p.kind}"`);
    if (p.ma == null && (p.kind === 'wifi' || p.kind === 'ble') && !b[p.kind]) throw new Error(`Step "${p.name}": this board has no ${p.kind} radio. Give the step its own ma.`);
    if (!(p.s >= 0) || p.ma != null && !(p.ma >= 0)) throw new Error(`Step "${p.name}": s and ma must be zero or more`);
  }
  if (!(s.cap > 0) || !(s.usable > 0 && s.usable <= 100) || !(s.loss >= 0 && s.loss < 100) || !(s.every >= 0) || s.sleep != null && !(s.sleep >= 0)) throw new Error('cap, usable, loss, every or sleep is out of range');
  return s;
}
const estimate = o => calc(project(o));
const warnings = o => check(project(o)).map(c => ({serious: !!c.bad, text: c.t}));
const improvements = o => fixes(project(o)).map(f => ({text: f.t, days: f.days, times: f.x, project: f.s}));
const forTarget = (o, days) => target(project(o), days);

export {BOARDS, BATTS, REGS, PARTS, estimate, warnings, improvements, forTarget};
