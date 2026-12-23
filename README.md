# Battery drain bench

How long will your ESP32, Arduino or sensor project last on a battery, and what is draining it?

**[Try it in your browser](https://darshankumar2004.github.io/WebPortfolioV2/battery-drain-bench/)**, or use it as a JavaScript library or a command line tool. No dependencies.

## Install

```sh
npm install github:DarshanKumar2004/battery-drain-bench
```

## Library

```js
import {estimate, warnings, improvements, forTarget} from 'battery-drain-bench';

const project = {
  board: 'esp32', batt: 'li18650', reg: 'mcp1700', parts: ['bme280'],
  every: 900,                                   // seconds between wakes
  steps: [
    {name: 'Boot', kind: 'cpu', s: 0.5},
    {name: 'Read sensors', kind: 'sens', s: 0.2},
    {name: 'Send over Wi-Fi', kind: 'wifi', s: 3}
  ]
};

estimate(project).days;        // about 197
estimate(project).drains;      // biggest first, in mAh a day
warnings(project);             // supply voltage and peak current problems
improvements(project);         // changes that help most, with the new life
forTarget(project, 365);       // battery size or wake interval for one year
```

Measured your own board? Pass `sleep` in microamps, or give any step its own `ma`. `board`, `batt`, `reg` and each entry in `parts` can also be your own object. The shapes are in `src/index.d.ts`.

## Command line

```sh
npx battery-drain project.json
npx battery-drain project.json --min-days 180   # fails if it lasts less, for CI
npx battery-drain --list                        # known boards, batteries and parts
```

There is a sample in `examples/weather-node.json`.

## How far to trust it

These are typical figures at room temperature, not promises. Each one is labelled as datasheet, measured or estimate, with links, at the bottom of the web page. Battery capacity, self-discharge and several board figures are estimates. Cold weather and battery ageing are not modelled. Put a meter in series and use your real sleep current when it matters.

## Development

`npm test` runs the checks. After changing `src/`, run `npm run build` to rebuild the page.

MIT licence. Built with Claude, Anthropic's AI model.
