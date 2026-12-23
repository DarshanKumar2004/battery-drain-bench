export interface Board { n: string; sleep: number; cpu: number; wifi?: [number, number]; ble?: number; vmin: number; vmax: number; own?: 1; at?: number; bare?: string; radio?: string }
export interface Battery { n: string; cap: number; v: number; full: number; empty: number; loss: number; pulse: number }
export interface Regulator { n: string; iq: number; drop: number; vin: number; max: number; eff?: number }
export interface Part { n: string; on: number; off: number; fixed?: 1 }
export interface Step { name?: string; kind?: 'cpu' | 'sens' | 'wifi' | 'ble' | 'lora'; /** seconds */ s: number; /** overrides the board's figure */ ma?: number | null }
export interface Project {
  board?: string | Board; batt?: string | Battery; reg?: string | Regulator; parts?: (string | Part)[];
  /** mAh */ cap?: number; /** percent of cap you can really use */ usable?: number; /** self-discharge, percent a year */ loss?: number;
  /** seconds from one wake to the next */ every?: number; /** measured sleep current, microamps */ sleep?: number | null;
  /** sensor power is cut while asleep */ gate?: boolean; steps?: Step[];
}
export interface Drain { n: string; /** mAh a day */ d: number; k: 'step' | 'sleep' | 'part' | 'reg' | 'self'; id?: string | Part }
export interface Estimate { days: number; /** average mA */ avg: number; /** mAh a day, self-discharge included */ total: number; drains: Drain[]; awake: number; asleep: number; cycle: number; peak: number; floor: number; C: number; steps: { name: string; s: number; ma: number }[] }
export const BOARDS: Record<string, Board>; export const BATTS: Record<string, Battery>; export const REGS: Record<string, Regulator>; export const PARTS: Record<string, Part>;
export function estimate(p: Project): Estimate;
export function warnings(p: Project): { serious: boolean; text: string }[];
export function improvements(p: Project): { text: string; days: number; times: number; project: Project }[];
export function forTarget(p: Project, days: number): { /** mAh */ need: number; /** seconds, or null if impossible */ every: number | null };
