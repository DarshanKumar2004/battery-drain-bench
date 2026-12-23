#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "drain_bench.h"
#define CHECK(x) do { if (!(x)) { printf("FAIL line %d: %s\n", __LINE__, #x); exit(1); } } while (0)
static uint32_t t;
static uint32_t clk(void) { return t; }
static drain_t d;
static void fresh(uint32_t mah) { memset(&d, 0, sizeof d); t = 0; drain_begin(&d, clk, mah); }
int main(void) {
  drain_part_stats_t s; drain_total_t a; char buf[1024], tiny[10]; int i, wifi, board; size_t n;

  /* 1 h: board 10 uA, Wi-Fi 100 mA for 36 s = 10 uAh and 1000 uAh. */
  fresh(1000); board = drain_add(&d, "board", 10, 50000); wifi = drain_add(&d, "wifi", 0, 100000);
  t += 1000; drain_on(&d, wifi); drain_on(&d, wifi); t += 36000; drain_off(&d, wifi); t = 3600000;
  CHECK(drain_part_stats(&d, wifi, &s) && s.used_uah == 1000 && s.on_ms == 36000 && s.switches == 1 && s.percent == 99 && !s.on);
  CHECK(drain_part_stats(&d, board, &s) && s.used_uah == 10 && s.percent == 1);
  drain_total(&d, &a); CHECK(a.used_uah == 1010 && a.average_ua == 1010 && a.left_uah == 998990 && a.hours_left == 989 && a.elapsed_ms == 3600000);

  /* JSON: exact text, and safe when the buffer is short or missing. */
  n = drain_json(&d, buf, sizeof buf); CHECK(n == strlen(buf));
  CHECK(!strcmp(buf, "{\"elapsed_ms\":3600000,\"used_uah\":1010,\"average_ua\":1010,\"left_uah\":998990,\"hours_left\":989,\"parts\":["
    "{\"name\":\"board\",\"on\":0,\"now_ua\":10,\"switches\":0,\"on_ms\":0,\"used_uah\":10,\"percent\":1},"
    "{\"name\":\"wifi\",\"on\":0,\"now_ua\":0,\"switches\":1,\"on_ms\":36000,\"used_uah\":1000,\"percent\":99}]}"));
  CHECK(drain_json(&d, tiny, sizeof tiny) == n && strlen(tiny) == 9 && !strncmp(tiny, buf, 9)); CHECK(drain_json(&d, NULL, 0) == n);

  /* Deep sleep: the clock restarts at 0, the struct survives, setup() runs again. */
  fresh(0); board = drain_add(&d, "board", 10, 40000); drain_on(&d, board); t = 1000; drain_off(&d, board); drain_slept(&d, 3599000);
  t = 0; drain_begin(&d, clk, 0); CHECK(drain_add(&d, "board", 10, 40000) == board && d.count == 1);
  drain_total(&d, &a); CHECK(a.elapsed_ms == 3600000 && a.used_uah == (40000ull * 1000 + 10ull * 3599000) / 3600000);
  CHECK(a.left_uah == 0 && a.hours_left == UINT32_MAX);

  /* Clock wrap. */
  memset(&d, 0, sizeof d); t = 0xFFFFFF00u; drain_begin(&d, clk, 0); wifi = drain_add(&d, "w", 0, 1000); drain_on(&d, wifi); t += 3600000;
  CHECK(t < 0xFFFFFF00u && drain_part_stats(&d, wifi, &s) && s.used_uah == 1000 && s.percent == 100);

  /* Ten years at 2 A does not overflow. */
  fresh(0); wifi = drain_add(&d, "w", 0, 2000000); drain_on(&d, wifi); for (i = 0; i < 3652; i++) { t += 86400000u; drain_update(&d); }
  CHECK(drain_part_stats(&d, wifi, &s) && s.used_uah == 2000000ull * 24 * 3652 && s.percent == 100);

  /* Measured current, limits, bad ids, reset, names that need escaping. */
  fresh(0); for (i = 0; i < DRAIN_MAX_PARTS; i++) { static char nm[DRAIN_MAX_PARTS][8]; sprintf(nm[i], "p%d", i); CHECK(drain_add(&d, nm[i], 5, 10) == i); }
  CHECK(drain_add(&d, "extra", 1, 2) == -1 && drain_add(&d, "p3", 5, 10) == 3);
  drain_on(&d, -1); drain_off(&d, 99); drain_set_ua(&d, -1, 5); CHECK(!drain_part_stats(&d, DRAIN_MAX_PARTS, &s));
  drain_set_ua(&d, 0, 7); drain_set_ua(&d, 0, 8); CHECK(drain_part_stats(&d, 0, &s) && s.on && s.switches == 1 && s.now_ua == 8);
  drain_set_ua(&d, 0, 5); CHECK(drain_part_stats(&d, 0, &s) && !s.on);
  t += 5000; drain_reset(&d); drain_total(&d, &a); CHECK(a.elapsed_ms == 0 && a.used_uah == 0 && a.average_ua == 0 && d.count == DRAIN_MAX_PARTS);
  fresh(0); drain_add(&d, "a\"b\\\n", 0, 1); drain_json(&d, buf, sizeof buf); CHECK(strstr(buf, "\"a\\\"b\\\\\""));

  /* Memory full of rubbish starts fresh. */
  memset(&d, 0xA5, sizeof d); drain_begin(&d, clk, 5); CHECK(d.count == 0 && d.elapsed_ms == 0);
  puts("C tests passed"); return 0;
}
