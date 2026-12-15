import type { EnemyKind, TowerKind } from '../types';
import { ENEMY_ART, STATUS_ICONS } from './enemyArt';
import { flipped, fromMatrix, glowSprite, makeCanvas, outlined, silhouette, walkFrame } from './pixel';
import { drawTowerSprite } from './towerArt';

export interface EnemySpriteSet {
  frames: HTMLCanvasElement[];
  framesL: HTMLCanvasElement[];
  flash: HTMLCanvasElement;
  flashL: HTMLCanvasElement;
  frozen: HTMLCanvasElement;
  frozenL: HTMLCanvasElement;
  w: number;
  h: number;
}

const CROWN = ['y.y.y', 'yyyyy', 'yRyGy', 'yyyyy'];
const GUARDIAN = ['..LLLL..', '.LLlLLL.', '.LLLLlL.', '..bbbb..', '.bbybyb.', '.bbbbbb.', 'b.bbbb.b', '..b..b..', '..b..b..'];
const TREANT = [
  '....LLLLLLLL....', '..LLLLlLLLLLLL..', '.LLlLLLLLLlLLLL.', '.LLLLLLLLLLLLLL.', '..LLLbbbbbbLLL..',
  '....bbbbbbbb....', '...bbybbbbybb...', '...bbbbbbbbbb...', '.bbbbbmmmmbbbbb.', 'bb.bbbbbbbbbb.bb',
  'b..bbbbbbbbbb..b', '...bbbbbbbbbb...', '...bbbb..bbbb...', '...bbb....bbb...', '..bbbb....bbbb..',
];
const TREE_PAL = { L: '#3f9a3a', l: '#7fd05f', b: '#6b4a2b', y: '#ffcc33', m: '#4a8a3a' };
const CROWN_PAL = { y: '#ffd23a', R: '#ff3a5a', G: '#3affc8' };

/** Lazily builds and caches every procedural sprite. */
export class SpriteCache {
  private readonly enemies = new Map<EnemyKind, EnemySpriteSet>();
  private readonly towers = new Map<string, HTMLCanvasElement>();
  private readonly glows = new Map<string, HTMLCanvasElement>();
  private readonly statuses = new Map<string, HTMLCanvasElement>();
  private readonly urls = new Map<string, string>();
  private keepSprite: HTMLCanvasElement | null = null;
  private guardianSprite: HTMLCanvasElement | null = null;
  private treantSprite: HTMLCanvasElement | null = null;
  private crownSprite: HTMLCanvasElement | null = null;

  enemy(kind: EnemyKind): EnemySpriteSet {
    let s = this.enemies.get(kind);
    if (s) return s;
    const art = ENEMY_ART[kind];
    const base = art.frames.map((f) => outlined(fromMatrix(f, art.pal)));
    if (art.frames.length === 1 && art.frames[0]) base.push(outlined(fromMatrix(walkFrame(art.frames[0], art.legRows), art.pal)));
    const first = base[0] as HTMLCanvasElement;
    s = {
      frames: base,
      framesL: base.map(flipped),
      flash: silhouette(first, '#ffffff'),
      flashL: flipped(silhouette(first, '#ffffff')),
      frozen: silhouette(first, '#9ee7ff'),
      frozenL: flipped(silhouette(first, '#9ee7ff')),
      w: first.width,
      h: first.height,
    };
    this.enemies.set(kind, s);
    return s;
  }

  tower(kind: TowerKind, tier: number, a: number, b: number): HTMLCanvasElement {
    const key = `${kind}:${tier}:${a}:${b}`;
    let c = this.towers.get(key);
    if (!c) {
      c = drawTowerSprite(kind, tier, a, b);
      this.towers.set(key, c);
    }
    return c;
  }

  glow(color: string): HTMLCanvasElement {
    let g = this.glows.get(color);
    if (!g) {
      g = glowSprite(color, 32);
      this.glows.set(color, g);
    }
    return g;
  }

  status(name: string): HTMLCanvasElement | null {
    let s = this.statuses.get(name);
    if (s) return s;
    const def = STATUS_ICONS[name];
    if (!def) return null;
    s = outlined(fromMatrix(def.rows, def.pal));
    this.statuses.set(name, s);
    return s;
  }

  guardian(big: boolean): HTMLCanvasElement {
    if (big) {
      if (!this.treantSprite) this.treantSprite = outlined(fromMatrix(TREANT, TREE_PAL));
      return this.treantSprite;
    }
    if (!this.guardianSprite) this.guardianSprite = outlined(fromMatrix(GUARDIAN, TREE_PAL));
    return this.guardianSprite;
  }

  crown(): HTMLCanvasElement {
    if (!this.crownSprite) this.crownSprite = outlined(fromMatrix(CROWN, CROWN_PAL));
    return this.crownSprite;
  }

  /** The 2x2-tile Astral Keep (32x36 art px). */
  keep(): HTMLCanvasElement {
    if (this.keepSprite) return this.keepSprite;
    const [c, ctx] = makeCanvas(32, 38);
    const r = (x: number, y: number, w: number, h: number, col: string): void => {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, w, h);
    };
    const wall = '#d8d2c0';
    const dark = '#a59e8a';
    r(2, 18, 28, 18, wall);
    r(22, 18, 8, 18, dark);
    for (let x = 2; x < 30; x += 4) r(x, 16, 2, 2, wall);
    r(0, 10, 8, 26, wall);
    r(24, 10, 8, 26, dark);
    for (const x of [0, 4, 24, 28]) r(x, 8, 3, 2, x < 20 ? wall : dark);
    r(11, 6, 10, 30, '#e8e2d2');
    r(17, 6, 4, 30, '#bdb6a2');
    for (const x of [11, 15, 19]) r(x, 4, 2, 2, '#e8e2d2');
    r(13, 26, 6, 10, '#4a3a2a');
    r(14, 25, 4, 1, '#4a3a2a');
    r(3, 14, 2, 3, '#2a2440');
    r(27, 14, 2, 3, '#2a2440');
    r(15, 12, 2, 3, '#2a2440');
    r(3, 20, 3, 6, '#3a6fd8');
    r(26, 20, 3, 6, '#3a6fd8');
    r(4, 22, 1, 2, '#ffd23a');
    r(27, 22, 1, 2, '#ffd23a');
    // astral crystal
    r(15, 0, 2, 4, '#7fe0ff');
    r(14, 1, 4, 2, '#bff3ff');
    r(15, 0, 1, 1, '#ffffff');
    this.keepSprite = outlined(c);
    return this.keepSprite;
  }

  /** Data URL of a sprite for use in DOM <img> (HUD, inspector, codex). */
  iconUrl(key: string, make: () => HTMLCanvasElement): string {
    let u = this.urls.get(key);
    if (!u) {
      u = make().toDataURL();
      this.urls.set(key, u);
    }
    return u;
  }

  towerIcon(kind: TowerKind, tier = 1, a = 0, b = 0): string {
    return this.iconUrl(`t:${kind}:${tier}:${a}:${b}`, () => this.tower(kind, tier, a, b));
  }

  enemyIcon(kind: EnemyKind): string {
    return this.iconUrl(`e:${kind}`, () => this.enemy(kind).frames[0] as HTMLCanvasElement);
  }

  statusIcon(name: string): string {
    return this.iconUrl(`s:${name}`, () => this.status(name) ?? makeCanvas(1, 1)[0]);
  }
}

export const sprites = new SpriteCache();
