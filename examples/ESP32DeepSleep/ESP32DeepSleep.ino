// Keeps counting across ESP32 deep sleep, and prints the totals as JSON after each wake.
#include <drain_bench.h>
#include <esp_sleep.h>

static uint32_t clockMs() { return millis(); }

RTC_DATA_ATTR drain_t power;  // this memory survives deep sleep
const uint32_t SLEEP_MS = 60000;

void setup() {
  Serial.begin(115200);
  drain_begin(&power, clockMs, 2400);  // carries on after a wake
  int board = drain_add(&power, "board", 10, 50000);
  int wifi  = drain_add(&power, "wifi", 0, 78000);  // extra on top of the board
  drain_on(&power, board);

  drain_on(&power, wifi);
  delay(2000);  // connect and send here
  drain_off(&power, wifi);

  char json[512];
  drain_json(&power, json, sizeof json);
  Serial.println(json);
  Serial.flush();

  drain_off(&power, board);
  drain_slept(&power, SLEEP_MS);  // the clock restarts at zero after deep sleep
  esp_sleep_enable_timer_wakeup(SLEEP_MS * 1000ULL);
  esp_deep_sleep_start();
}

void loop() {}
