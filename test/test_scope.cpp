#include <cstdio>
#include "drain_bench.h"
static uint32_t t;
static uint32_t clk() { return t; }
static drain_t d;
int main() {
  drain_begin(&d, clk, 0);
  const int id = drain_add(&d, "radio", 0, 3600);
  { DrainScope on(d, id); t += 1000000; }
  t += 1000000;
  drain_part_stats_t s;
  if (!drain_part_stats(&d, id, &s) || s.on_ms != 1000000 || s.used_uah != 1000 || s.on) { std::puts("FAIL"); return 1; }
  std::puts("C++ test passed");
}
