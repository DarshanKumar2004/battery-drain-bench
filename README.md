# Battery drain bench

Track what is using your battery while your project runs. Add the library to your firmware, tell it about your components, and ask for the stats whenever you want them.

There is also a [battery life estimator](https://darshankumar2004.github.io/WebPortfolioV2/battery-drain-bench/) for planning a project before you build it.

## Track a live project

```cpp
#include <drain_bench.h>

static uint32_t clockMs() { return millis(); }
drain_t power;
int radio;

void setup() {
  drain_begin(&power, clockMs, 2400);            // usable battery capacity, mAh
  radio = drain_add(&power, "radio", 1, 29000);  // name, off and on current in microamps
}

void loop() {
  drain_on(&power, radio);
  sendData();
  drain_off(&power, radio);

  char json[512];
  drain_json(&power, json, sizeof json);         // send it over serial, MQTT or HTTP
}
```

```json
{"elapsed_ms":3600000,"used_uah":1010,"average_ua":1010,"left_uah":2398990,"hours_left":2375,"parts":[{"name":"radio","on":0,"now_ua":1,"switches":12,"on_ms":36000,"used_uah":290,"percent":29}]}
```

(The output is shortened to one component.)

### Add it to your project

- **Git submodule, any CMake project:** `git submodule add https://github.com/DarshanKumar2004/battery-drain-bench`, then `add_subdirectory(battery-drain-bench)` and link `drain_bench`.
- **ESP-IDF:** add the submodule inside your `components` folder.
- **PlatformIO:** `lib_deps = https://github.com/DarshanKumar2004/battery-drain-bench.git`
- **Arduino IDE:** download the repository as a ZIP, then Sketch, Include Library, Add .ZIP Library.
- **Anything else:** copy `src/drain_bench.h` and `src/drain_bench.c`.

### Functions

| Function | What it does |
|---|---|
| `drain_begin` | Starts tracking, or carries on after deep sleep |
| `drain_add` | Adds a component and returns its id |
| `drain_on`, `drain_off` | Records a component switching |
| `drain_set_ua` | Sets a component's current, such as a reading from an INA219 |
| `drain_slept` | Adds sleep time that the clock missed |
| `drain_part_stats` | Charge used, time on, switch count and share for one component |
| `drain_total` | Charge used, average current, charge left and hours left |
| `drain_json` | All of it as one line of JSON |
| `drain_reset` | Clears the counts after a battery change |

In C++, `DrainScope on(power, radio);` keeps a component on until the end of the block.

### Good to know

- It adds up the currents you give it. It does not measure them, so the results are only as good as those figures. Use datasheet values to start, then your own readings.
- Give each component only its own current. If the board uses 50 mA and Wi-Fi takes that to 128 mA, enter Wi-Fi as 78 mA.
- It uses no heap and no floating point. It holds 8 components unless you build with `-DDRAIN_MAX_PARTS=16` or similar.
- For ESP32 deep sleep, put `RTC_DATA_ATTR` on the `drain_t` and call `drain_slept` just before sleeping. See `examples/ESP32DeepSleep`.
- It is not safe to call from an interrupt, or from two tasks at once without your own lock.

## Plan a project

The estimator is a JavaScript library and a command line tool, with no dependencies.

```sh
npm install github:DarshanKumar2004/battery-drain-bench
npx battery-drain project.json --min-days 180   # fails if it lasts less, for CI
npx battery-drain --list                        # known boards, batteries and parts
```

```js
import {estimate, warnings, improvements, forTarget} from 'battery-drain-bench';
estimate({board: 'esp32', batt: 'li18650', every: 900, steps: [{name: 'Send', kind: 'wifi', s: 3}]}).days;
```

`examples/weather-node.json` is a sample project, and `js/index.d.ts` describes every field. Figures are typical values at room temperature. Each is labelled as datasheet, measured or estimate at the bottom of the web page.

## Development

`test/firmware.sh` tests the firmware library on your computer. `npm test` tests the estimator. After changing `js/`, run `npm run build`.

MIT licence. Built with Claude, Anthropic's AI model.
