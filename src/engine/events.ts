import type { AbilityId, BossKind, EnemyKind, MutatorId, TowerKind } from '../types';

/** Simulation -> presentation events. The sim never reads these back. */
export type GameEvent =
  | { t: 'fire'; tower: TowerKind; x: number; y: number }
  | { t: 'hit'; x: number; y: number; color: string }
  | { t: 'explode'; x: number; y: number; r: number; fire: boolean }
  | { t: 'pulse'; x: number; y: number; r: number; color: string }
  | { t: 'beam'; x1: number; y1: number; x2: number; y2: number; power: number }
  | { t: 'bolt'; x1: number; y1: number; x2: number; y2: number; hits: number }
  | { t: 'zap'; pts: number[]; heavy: boolean }
  | { t: 'damage'; x: number; y: number; amount: number; crit: boolean }
  | { t: 'death'; kind: EnemyKind; x: number; y: number; bounty: number; boss: boolean; gilded?: boolean }
  | { t: 'leak'; lives: number; kind: EnemyKind }
  | { t: 'gold'; x: number; y: number; amount: number }
  | { t: 'waveStart'; wave: number; boss: BossKind | null; mutators: MutatorId[] }
  | { t: 'waveClear'; wave: number; bonus: number; interest: number; heal: number }
  | { t: 'bossSpawn'; kind: BossKind }
  | { t: 'bossAbility'; kind: BossKind; name: string; x: number; y: number; r: number }
  /** A Bell Echo died and its broken note cracked Vespera. */
  | { t: 'discord'; x1: number; y1: number; x2: number; y2: number; amount: number }
  | { t: 'burrow'; x: number; y: number; up: boolean; big: boolean }
  | { t: 'regrow'; x: number; y: number }
  | { t: 'plateBreak'; x: number; y: number; left: number }
  | { t: 'bossTelegraph'; kind: BossKind; name: string; x: number; y: number; r: number; dur: number }
  | { t: 'mirror'; x: number; y: number; dmg: 'physical' | 'magic' }
  | { t: 'shrine'; idx: number; choice: 'life' | 'slow' | 'gold'; x: number; y: number }
  | { t: 'shrineReady'; idx: number; x: number; y: number }
  | { t: 'freeze'; x: number; y: number }
  | { t: 'heal'; x: number; y: number }
  | { t: 'ward'; x: number; y: number }
  | { t: 'summon'; x: number; y: number }
  | { t: 'phase'; x: number; y: number }
  | { t: 'build'; x: number; y: number; tower: TowerKind }
  | { t: 'upgrade'; x: number; y: number }
  | { t: 'sell'; x: number; y: number; refund: number }
  | { t: 'crown'; x: number; y: number }
  | { t: 'levelUp'; x: number; y: number; level: number }
  | { t: 'veteran'; x: number; y: number; rank: number }
  | { t: 'ability'; id: AbilityId; x: number; y: number }
  | { t: 'starfall'; x: number; y: number }
  | { t: 'boon'; id: string }
  | { t: 'shake'; amount: number }
  | { t: 'reaction'; name: string; x: number; y: number; color: string }
  | { t: 'courierEscaped'; x: number; y: number }
  | { t: 'victory' }
  | { t: 'defeat' }
  | { t: 'error'; message: string };
