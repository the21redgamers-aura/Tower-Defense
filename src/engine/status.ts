import type { Enemy, Tower } from './entities';

export function canBeControlled(e: Enemy): boolean {
  // Storm Harpies ride the wind: no slow, freeze or stun ever sticks.
  return e.phaseT <= 0 && e.kind !== 'harpy';
}

export function applyPoison(e: Enemy, dps: number, dur: number, stacks: number, src: Tower | null): void {
  if (dps <= 0 || stacks <= 0) return;
  e.poisonStacks = Math.min(10, e.poisonStacks + stacks);
  e.poisonDps = Math.max(e.poisonDps, dps);
  e.poisonT = Math.max(e.poisonT, dur);
  e.poisonSrc = src;
}

export function applyBurn(e: Enemy, dps: number, dur: number, src: Tower | null): void {
  if (dps <= 0) return;
  if (dps >= e.burnDps || e.burnT <= 0) {
    e.burnDps = dps;
    e.burnSrc = src;
  }
  e.burnT = Math.max(e.burnT, dur);
}

/** Returns true if this application caused a freeze. */
export function applyChill(e: Enemy, slow: number, dur: number, build: number): boolean {
  if (slow <= 0 || !canBeControlled(e)) return false;
  e.slow = Math.max(e.slow, Math.min(0.6, slow));
  e.slowT = Math.max(e.slowT, dur);
  if (build > 0) {
    e.chill += build;
    e.chillT = 3;
    if (e.chill >= 5) {
      e.chill = 0;
      return applyFreeze(e, 1.0, false);
    }
  }
  return false;
}

/** Freeze with 2.5s immunity afterwards. Bosses receive a 50% slow instead. */
export function applyFreeze(e: Enemy, dur: number, force: boolean): boolean {
  if (!canBeControlled(e)) return false;
  if (e.boss) {
    e.slow = Math.max(e.slow, force ? 0.6 : 0.5);
    e.slowT = Math.max(e.slowT, dur);
    return false;
  }
  if (e.freezeImmT > 0 && !force) {
    e.slow = Math.max(e.slow, 0.5);
    e.slowT = Math.max(e.slowT, 1);
    return false;
  }
  e.frozenT = Math.max(e.frozenT, dur);
  e.freezeImmT = e.frozenT + 2.5;
  return true;
}

export function applyShred(e: Enemy, n: number): void {
  if (n <= 0) return;
  e.shred = Math.min(5, e.shred + n);
  e.shredT = 4;
}

export function applyStun(e: Enemy, dur: number): void {
  if (dur <= 0 || !canBeControlled(e)) return;
  let d = e.boss ? dur * 0.25 : dur;
  if (e.stunResT > 0) d *= 0.5;
  e.stunT = Math.max(e.stunT, d);
  e.stunResT = e.stunT + 1.5;
}

export function applyVuln(e: Enemy, amt: number, dur: number): void {
  if (amt <= 0) return;
  e.vuln = Math.max(e.vuln, amt);
  e.vulnT = Math.max(e.vulnT, dur);
}

export function speedFactor(e: Enemy): number {
  if (e.frozenT > 0 || e.stunT > 0 || e.castT > 0) return 0;
  let f = e.phaseT > 0 ? 1 : 1 - e.slow;
  if (e.lungeT > 0) f *= 1.8;
  if (e.enraged) f *= 1.4;
  if (e.lanternT > 0) f *= 1.2;
  if (e.burrowT > 0) f *= e.boss ? 1.4 : 1.6;
  return f;
}

/** Ticks timers. Returns total DoT damage per type so the caller can apply it with attribution. */
export function tickStatusTimers(e: Enemy, dt: number): void {
  if (e.slowT > 0 && (e.slowT -= dt) <= 0) e.slow = 0;
  if (e.chillT > 0 && (e.chillT -= dt) <= 0) e.chill = 0;
  if (e.frozenT > 0) e.frozenT -= dt;
  if (e.freezeImmT > 0) e.freezeImmT -= dt;
  if (e.shredT > 0 && (e.shredT -= dt) <= 0) e.shred = 0;
  if (e.stunT > 0) e.stunT -= dt;
  if (e.stunResT > 0) e.stunResT -= dt;
  if (e.vulnT > 0 && (e.vulnT -= dt) <= 0) e.vuln = 0;
  if (e.phaseT > 0) e.phaseT -= dt;
  if (e.castT > 0) e.castT -= dt;
  if (e.lungeT > 0) e.lungeT -= dt;
  if (e.lanternT > 0) e.lanternT -= dt;
  if (e.hitFlash > 0) e.hitFlash -= dt;
}
