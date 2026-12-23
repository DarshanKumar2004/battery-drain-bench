// Tracks a board, a sensor and a radio, and prints the running totals every 10 seconds.
// Change the currents to your own parts' figures. They are in microamps.
#include <drain_bench.h>

static uint32_t clockMs() { return millis(); }

drain_t power;
int board, sensor, radio;
uint32_t lastReport;

void setup() {
  Serial.begin(115200);
  drain_begin(&power, clockMs, 2400);             // battery capacity you can use, in mAh
  board  = drain_add(&power, "board", 6, 14000);  // name, off, on
  sensor = drain_add(&power, "sensor", 1, 1000);
  radio  = drain_add(&power, "radio", 1, 29000);
  drain_on(&power, board);
}

void loop() {
  drain_on(&power, sensor);
  delay(200);                    // read your sensor here
  drain_off(&power, sensor);

  {
    DrainScope on(power, radio); // on until the closing brace
    delay(50);                   // send your data here
  }

  if (millis() - lastReport >= 10000) {
    lastReport = millis();
    drain_total_t total;
    drain_total(&power, &total);
    Serial.print("Average uA: ");
    Serial.print(total.average_ua);
    Serial.print("  hours left: ");
    Serial.println(total.hours_left);

    for (int id = 0; id < 3; id++) {
      drain_part_stats_t part;
      drain_part_stats(&power, id, &part);
      Serial.print(part.name);
      Serial.print(": ");
      Serial.print(part.percent);
      Serial.println("%");
    }
  }
  delay(750);
}
