import { FIXED_DT, MAX_FRAME_DT, MAX_STEPS_PER_FRAME } from './constants';

/**
 * Fixed-timestep accumulator. Frame delta is clamped, multiplied by game speed, and consumed in
 * exact FIXED_DT steps, so 1x/2x/3x run identical math. Returns the interpolation alpha.
 */
export class FixedLoop {
  private acc = 0;
  speed = 1;

  constructor(private readonly step: () => void) {}

  advance(frameDt: number): number {
    const dt = Math.min(MAX_FRAME_DT, Math.max(0, frameDt));
    this.acc += dt * this.speed;
    let steps = 0;
    while (this.acc >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
      this.step();
      this.acc -= FIXED_DT;
      steps++;
    }
    if (steps >= MAX_STEPS_PER_FRAME) this.acc = Math.min(this.acc, FIXED_DT);
    return this.acc / FIXED_DT;
  }

  reset(): void {
    this.acc = 0;
  }
}
