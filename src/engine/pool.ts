export interface Poolable {
  active: boolean;
}

/** Fixed-capacity object pool. Objects are pre-allocated; acquire() returns null when exhausted. */
export class Pool<T extends Poolable> {
  readonly active: T[] = [];
  private readonly free: T[] = [];

  constructor(factory: () => T, readonly capacity: number) {
    for (let i = 0; i < capacity; i++) {
      const o = factory();
      o.active = false;
      this.free.push(o);
    }
  }

  acquire(): T | null {
    const o = this.free.pop();
    if (!o) return null;
    o.active = true;
    this.active.push(o);
    return o;
  }

  /** Compacts the active list, returning inactive objects to the free list. */
  sweep(): void {
    const arr = this.active;
    let w = 0;
    for (let r = 0; r < arr.length; r++) {
      const o = arr[r] as T;
      if (o.active) arr[w++] = o;
      else this.free.push(o);
    }
    arr.length = w;
  }

  clear(): void {
    for (const o of this.active) {
      o.active = false;
      this.free.push(o);
    }
    this.active.length = 0;
  }

  get size(): number {
    return this.active.length;
  }
}
