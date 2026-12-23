/* Battery drain bench: live power tracking for firmware.
 *
 * Tell it which components your project has and when they switch on and off.
 * It adds up the charge each one used, from the currents you give it.
 * It does not measure current itself. If you have a sensor such as an INA219,
 * pass its readings to drain_set_ua().
 *
 * No heap, no floating point, no dependencies. C99 and C++11.
 * MIT licence.
 */
#ifndef DRAIN_BENCH_H
#define DRAIN_BENCH_H

#include <stddef.h>
#include <stdint.h>

/* To change this, set it for the whole build (-DDRAIN_MAX_PARTS=16), not in one file. */
#ifndef DRAIN_MAX_PARTS
#define DRAIN_MAX_PARTS 8
#endif

#ifdef __cplusplus
extern "C" {
#endif

/* Returns milliseconds. It may wrap at 32 bits, like Arduino's millis(). */
typedef uint32_t (*drain_clock_fn)(void);

/* Private. Read these through drain_part_stats(). */
typedef struct {
  const char *name;
  uint32_t off_ua, on_ua, now_ua;
  uint32_t switches;
  uint64_t on_ms, ua_ms;
  uint8_t on;
} drain_part_t;

/* One per project. Make it static or global. On ESP32, add RTC_DATA_ATTR to keep it through deep sleep. */
typedef struct {
  uint32_t magic;
  drain_clock_fn clock;
  uint32_t last;
  uint32_t battery_mah;
  uint64_t elapsed_ms;
  uint8_t count;
  drain_part_t part[DRAIN_MAX_PARTS];
} drain_t;

typedef struct {
  const char *name;
  uint8_t on;
  uint32_t now_ua;    /* present current, microamps */
  uint32_t switches;  /* times it was switched on */
  uint64_t on_ms;     /* time spent on */
  uint64_t used_uah;  /* charge used, microamp hours */
  uint8_t percent;    /* share of all charge used so far */
} drain_part_stats_t;

typedef struct {
  uint64_t elapsed_ms;
  uint64_t used_uah;
  uint32_t average_ua;
  uint64_t left_uah;   /* 0 if no battery size was given */
  uint32_t hours_left; /* at the average so far. UINT32_MAX if unknown */
} drain_total_t;

/* Call once at startup. Starts fresh, or carries on if d kept its contents through deep sleep.
 * battery_mah is the capacity you can really use. Pass 0 if there is no battery to track. */
void drain_begin(drain_t *d, drain_clock_fn clock, uint32_t battery_mah);

/* Clears all counts and keeps the components. Call it after changing or charging the battery. */
void drain_reset(drain_t *d);

/* Adds a component, switched off, and returns its id. off_ua is its standby current.
 * Adding the same name again returns the same id, so this is safe to call after every wake.
 * name is not copied: use a string literal. Returns -1 if there is no room.
 * Every other function ignores a bad id. */
int drain_add(drain_t *d, const char *name, uint32_t off_ua, uint32_t on_ua);

void drain_on(drain_t *d, int id);
void drain_off(drain_t *d, int id);

/* Sets the present current directly: a measured value, or a level between off and on.
 * Anything above off_ua counts as on. */
void drain_set_ua(drain_t *d, int id, uint32_t ua);

/* Adds time that the clock did not count, at the present currents. Switch components off first.
 * Call it just before ESP32 deep sleep, or after an AVR power-down. Not needed if the clock keeps running. */
void drain_slept(drain_t *d, uint32_t ms);

/* Brings the counts up to date. The other functions do this for you. If none of them runs
 * for a long time, call this at least once every 49 days so the clock cannot wrap unseen. */
void drain_update(drain_t *d);

/* Returns 1, or 0 if the id is not valid. */
int drain_part_stats(drain_t *d, int id, drain_part_stats_t *out);
void drain_total(drain_t *d, drain_total_t *out);

/* Writes everything as one line of JSON, for a serial port, MQTT or HTTP.
 * Returns the length needed, like snprintf. If that is size or more, the text was cut short. */
size_t drain_json(drain_t *d, char *buf, size_t size);

#ifdef __cplusplus
}

/* Switches a component on for as long as the variable is in scope. */
class DrainScope {
 public:
  DrainScope(drain_t &d, int id) : d_(d), id_(id) { drain_on(&d_, id_); }
  ~DrainScope() { drain_off(&d_, id_); }
  DrainScope(const DrainScope &) = delete;
  DrainScope &operator=(const DrainScope &) = delete;
 private:
  drain_t &d_;
  int id_;
};
#endif
#endif
