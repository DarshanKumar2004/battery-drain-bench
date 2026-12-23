#include "drain_bench.h"

#include <string.h>

/* The size is part of the mark, so a firmware update that changes the layout starts fresh. */
#define MAGIC (0xBA77E000UL ^ (uint32_t)sizeof(drain_t))
#define UA_MS_PER_UAH 3600000UL

static void add_time(drain_t *d, uint32_t ms) {
  uint8_t i;
  d->elapsed_ms += ms;
  for (i = 0; i < d->count; i++) {
    drain_part_t *p = &d->part[i];
    p->ua_ms += (uint64_t)p->now_ua * ms;
    if (p->on) p->on_ms += ms;
  }
}

static drain_part_t *find(drain_t *d, int id) {
  return id >= 0 && id < d->count ? &d->part[id] : NULL;
}

void drain_begin(drain_t *d, drain_clock_fn clock, uint32_t battery_mah) {
  if (d->magic != MAGIC || d->count > DRAIN_MAX_PARTS) {
    memset(d, 0, sizeof *d);
    d->magic = MAGIC;
  }
  d->clock = clock;
  d->battery_mah = battery_mah;
  d->last = clock();
}

void drain_update(drain_t *d) {
  uint32_t now = d->clock();
  add_time(d, now - d->last); /* unsigned, so a wrapped clock still gives the right gap */
  d->last = now;
}

void drain_reset(drain_t *d) {
  uint8_t i;
  d->last = d->clock();
  d->elapsed_ms = 0;
  for (i = 0; i < d->count; i++) {
    d->part[i].ua_ms = d->part[i].on_ms = 0;
    d->part[i].switches = d->part[i].on;
  }
}

int drain_add(drain_t *d, const char *name, uint32_t off_ua, uint32_t on_ua) {
  uint8_t i;
  drain_part_t *p;
  drain_update(d);
  for (i = 0; i < d->count; i++) {
    if (strcmp(d->part[i].name, name) == 0) break;
  }
  if (i == DRAIN_MAX_PARTS) return -1;
  p = &d->part[i];
  if (i == d->count) {
    memset(p, 0, sizeof *p);
    d->count++;
  }
  p->name = name;
  p->off_ua = off_ua;
  p->on_ua = on_ua;
  p->now_ua = off_ua;
  p->on = 0;
  return i;
}

static void set(drain_t *d, int id, uint32_t ua, uint8_t on) {
  drain_part_t *p = find(d, id);
  if (!p) return;
  drain_update(d);
  if (on && !p->on) p->switches++;
  p->on = on;
  p->now_ua = ua;
}

void drain_on(drain_t *d, int id) {
  drain_part_t *p = find(d, id);
  if (p) set(d, id, p->on_ua, 1);
}

void drain_off(drain_t *d, int id) {
  drain_part_t *p = find(d, id);
  if (p) set(d, id, p->off_ua, 0);
}

void drain_set_ua(drain_t *d, int id, uint32_t ua) {
  drain_part_t *p = find(d, id);
  if (p) set(d, id, ua, ua > p->off_ua);
}

void drain_slept(drain_t *d, uint32_t ms) {
  drain_update(d);
  add_time(d, ms);
}

static uint64_t all_ua_ms(const drain_t *d) {
  uint64_t sum = 0;
  uint8_t i;
  for (i = 0; i < d->count; i++) sum += d->part[i].ua_ms;
  return sum;
}

static void part_stats(const drain_t *d, const drain_part_t *p, drain_part_stats_t *out) {
  uint64_t sum = all_ua_ms(d);
  out->name = p->name;
  out->on = p->on;
  out->now_ua = p->now_ua;
  out->switches = p->switches;
  out->on_ms = p->on_ms;
  out->used_uah = p->ua_ms / UA_MS_PER_UAH;
  /* Dividing the total first keeps this inside 64 bits. */
  out->percent = sum == 0 ? 0 : sum < 1000000UL ? (uint8_t)((p->ua_ms * 100 + sum / 2) / sum)
                                               : (uint8_t)((p->ua_ms + sum / 200) / (sum / 100));
  if (out->percent > 100) out->percent = 100;
}

int drain_part_stats(drain_t *d, int id, drain_part_stats_t *out) {
  const drain_part_t *p = find(d, id);
  if (!p) return 0;
  drain_update(d);
  part_stats(d, p, out);
  return 1;
}

void drain_total(drain_t *d, drain_total_t *out) {
  uint64_t sum, full = (uint64_t)d->battery_mah * 1000, h;
  drain_update(d);
  sum = all_ua_ms(d);
  out->elapsed_ms = d->elapsed_ms;
  out->used_uah = sum / UA_MS_PER_UAH;
  out->average_ua = d->elapsed_ms ? (uint32_t)(sum / d->elapsed_ms) : 0;
  out->left_uah = full > out->used_uah ? full - out->used_uah : 0;
  h = d->battery_mah && out->average_ua ? out->left_uah / out->average_ua : UINT32_MAX;
  out->hours_left = h > UINT32_MAX ? UINT32_MAX : (uint32_t)h;
}

/* A tiny writer, because printf on small chips often lacks 64-bit numbers. */
typedef struct { char *buf; size_t size, len; } out_t;

static void ch(out_t *o, char c) {
  if (o->len + 1 < o->size) o->buf[o->len] = c;
  o->len++;
}

static void str(out_t *o, const char *s) {
  while (*s) ch(o, *s++);
}

static void num(out_t *o, const char *key, uint64_t v) {
  char t[20];
  uint8_t n = 0;
  str(o, key);
  do { t[n++] = (char)('0' + (int)(v % 10)); v /= 10; } while (v);
  while (n) ch(o, t[--n]);
}

static void quoted(out_t *o, const char *s) {
  ch(o, '"');
  for (; *s; s++) {
    if ((unsigned char)*s < 0x20) continue;
    if (*s == '"' || *s == '\\') ch(o, '\\');
    ch(o, *s);
  }
  ch(o, '"');
}

size_t drain_json(drain_t *d, char *buf, size_t size) {
  out_t o;
  drain_total_t t;
  drain_part_stats_t s;
  uint8_t i;
  o.buf = buf; o.size = size; o.len = 0;
  drain_total(d, &t);
  num(&o, "{\"elapsed_ms\":", t.elapsed_ms);
  num(&o, ",\"used_uah\":", t.used_uah);
  num(&o, ",\"average_ua\":", t.average_ua);
  if (d->battery_mah) num(&o, ",\"left_uah\":", t.left_uah);
  if (t.hours_left != UINT32_MAX) num(&o, ",\"hours_left\":", t.hours_left);
  str(&o, ",\"parts\":[");
  for (i = 0; i < d->count; i++) {
    part_stats(d, &d->part[i], &s);
    str(&o, i ? ",{\"name\":" : "{\"name\":");
    quoted(&o, s.name);
    num(&o, ",\"on\":", s.on);
    num(&o, ",\"now_ua\":", s.now_ua);
    num(&o, ",\"switches\":", s.switches);
    num(&o, ",\"on_ms\":", s.on_ms);
    num(&o, ",\"used_uah\":", s.used_uah);
    num(&o, ",\"percent\":", s.percent);
    ch(&o, '}');
  }
  str(&o, "]}");
  if (size) buf[o.len < size ? o.len : size - 1] = '\0';
  return o.len;
}
