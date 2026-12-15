import type { EnemyKind } from '../types';
import type { Palette } from './pixel';

export interface EnemyArt {
  frames: readonly (readonly string[])[];
  pal: Palette;
  legRows: number;
  alpha?: number;
}

const goblin: EnemyArt = {
  legRows: 2,
  pal: { g: '#2f7a2b', G: '#5cbf4a', y: '#ffe14a', r: '#7a1f1f', b: '#7a5530', k: '#3a2414' },
  frames: [[
    '..g......g..',
    '..gg.GG.gg..',
    '...gGGGGg...',
    '...GyGGyG...',
    '...GGGGGG...',
    '....GrrG....',
    '...bbbbbb...',
    '..GbbbbbbG..',
    '..G.bbbb.G..',
    '....b..b....',
    '....k..k....',
  ]],
};

const dreadhound: EnemyArt = {
  legRows: 2,
  pal: { D: '#3b2f52', d: '#5b4a85', k: '#1a1426', y: '#ff3d3d' },
  frames: [[
    '..........k...',
    '..........kk..',
    '.k.......kDDk.',
    'kDDkkkkkkDDDDy',
    '.kDDDDDDDDDDDk',
    '..DDDDDDDDDDk.',
    '..DdDDdDDDdD..',
    '..D.D....D.D..',
    '..k.k....k.k..',
  ]],
};

const orc: EnemyArt = {
  legRows: 2,
  pal: { I: '#7d8491', i: '#4f5562', G: '#5a9a3c', y: '#ffdf3a', t: '#f2f2e6', k: '#22252b' },
  frames: [[
    '....kkkkkk....',
    '...kIIIIIIk...',
    '...IGGGGGGI...',
    '...IGyGGyGI...',
    '...IGtGGtGI...',
    '..IIIIIIIIII..',
    '.GIIiIIIIiIIG.',
    '.GIIIIIIIIIIG.',
    '.GGIIIiiIIIGG.',
    '...IIIIIIII...',
    '...II....II...',
    '...ii....ii...',
    '...kk....kk...',
  ]],
};

const wraith: EnemyArt = {
  legRows: 2,
  alpha: 0.85,
  pal: { W: '#c6e8ff', w: '#7fa8d6', k: '#1b2340' },
  frames: [[
    '....wwww....',
    '...wWWWWw...',
    '..wWkWWkWw..',
    '..wWWWWWWw..',
    '..wWWkkWWw..',
    '.wWWWWWWWWw.',
    'wWWWWWWWWWWw',
    '.wWWWWWWWWw.',
    '..wWWWWWWw..',
    '..wWWWWWw...',
    '...wWWWw....',
    '....wWw.....',
    '.....w......',
  ]],
};

const necromancer: EnemyArt = {
  legRows: 2,
  pal: { P: '#4b2a6b', p: '#6a3d94', s: '#e8e2cf', e: '#5dff8a', O: '#5dff8a', o: '#a8ffbf', '|': '#6b4a2b', k: '#1c1026' },
  frames: [[
    '..........o.',
    '....PPPP.oOo',
    '...PPPPPP.o.',
    '...PsssP..|.',
    '...PeseP..|.',
    '...PsssP..|.',
    '..PPPPPPPP|.',
    '.PPpPPPPpP|.',
    '.PPpPPPPpPP.',
    '..PPPPPPPP|.',
    '..PPpPPpPP|.',
    '..PPPPPPPP..',
    '...PP..PP...',
    '...kk..kk...',
  ]],
};

const skeleton: EnemyArt = {
  legRows: 3,
  pal: { B: '#e9e4d0', b: '#a59f88', k: '#1a1a1a' },
  frames: [[
    '...BBBB...',
    '..BBBBBB..',
    '..BkBBkB..',
    '...BBBB...',
    '....bb....',
    '..BBBBBB..',
    '.B.BbbB.B.',
    '.B.BBBB.B.',
    '...BbbB...',
    '...B..B...',
    '...B..B...',
    '..bb..bb..',
  ]],
};

const cultist: EnemyArt = {
  legRows: 1,
  pal: { R: '#9b1c2a', r: '#c7364a', k: '#1a0a0e', y: '#ff9c9c' },
  frames: [[
    '....RRRR....',
    '...RRRRRR...',
    '..RRkkkkRR..',
    '..RRkykyRR..',
    '..RRRkkRRR..',
    '...RRRRRR...',
    '..RRrRRrRR..',
    '.RRRrRRrRRR.',
    '.RRRRrrRRRR.',
    '..RRRRRRRR..',
    '..RRrRRrRR..',
    '..RRRRRRRR..',
    '...kk..kk...',
  ]],
};

const gargoyle: EnemyArt = {
  legRows: 0,
  pal: { G: '#8a8f99', g: '#5c606b', s: '#4a4f5c', y: '#ff5040' },
  frames: [
    [
      's..............s',
      'ss............ss',
      'sss...gggg...sss',
      '.sss.gGyyGg.sss.',
      '..ssgGGGGGGgss..',
      '...sgGGGGGGgs...',
      '.....gGGGGg.....',
      '.....gG..Gg.....',
      '....gg....gg....',
    ],
    [
      '................',
      '......gggg......',
      '.....gGyyGg.....',
      '...sgGGGGGGgs...',
      '..ssgGGGGGGgss..',
      '.sss.gGGGGg.sss.',
      'sss..gG..Gg..sss',
      'ss..gg....gg..ss',
      's..............s',
    ],
  ],
};

const ogre: EnemyArt = {
  legRows: 2,
  pal: { O: '#7d8f3f', o: '#5f6e2f', b: '#a6b85a', B: '#c9d97a', y: '#ffef5a', t: '#f0eada', k: '#2b2a16' },
  frames: [[
    '......OOOOOO......',
    '.....OOOOOOOO.....',
    '.....OyOOOOyO.....',
    '.....OOOttOOO.....',
    '...OOOOOOOOOOOO...',
    '..OOOOOOOOOOOOOO..',
    '.OOoOOOOOOOOOOoOO.',
    '.OOoOObbbbbbOOoOO.',
    '.OO.OObbBBbbOO.OO.',
    '.OO.OObbBBbbOO.OO.',
    '....OObbbbbbOO....',
    '....OOOOOOOOOO....',
    '.....OOOOOOOO.....',
    '.....OOO..OOO.....',
    '.....OOO..OOO.....',
    '.....kkk..kkk.....',
  ]],
};

const golem: EnemyArt = {
  legRows: 2,
  pal: { O: '#3a3448', k: '#14111c', r: '#58c7ff', c: '#8fe9ff' },
  frames: [[
    '.....kkkkkk.....',
    '....kOOOOOOk....',
    '....kOcOOcOk....',
    '....kOOOOOOk....',
    '..kkkkOOOOkkkk..',
    '.kOOOOOOOOOOOOk.',
    'kOOOrOOOOOOrOOOk',
    'kOOOOOOrrOOOOOOk',
    'kOOkOOOrrOOOkOOk',
    'kOOkOOOOOOOOkOOk',
    '.kk.kOOOOOOk.kk.',
    '....kOOOOOOk....',
    '....kOOkkOOk....',
    '...kOOk..kOOk...',
    '...kkkk..kkkk...',
  ]],
};

const spiderling: EnemyArt = {
  legRows: 1,
  pal: { S: '#3a2c44', r: '#ff4060', k: '#140f18' },
  frames: [[
    'k.k....k.k',
    '.k.kSSk.k.',
    '..kSSSSk..',
    'kkSSrSrSkk',
    '..kSSSSk..',
    '.k.k..k.k.',
    'k.k....k.k',
  ]],
};

const arachna: EnemyArt = {
  legRows: 2,
  pal: { A: '#4a2a5e', a: '#6d3f8a', r: '#b0203a', R: '#ff5a6a', e: '#ff2a2a', k: '#1b1024' },
  frames: [[
    '..k..k........k..k..',
    '...k..k......k..k...',
    'k...k..k....k..k...k',
    '.k...k.kAAAAk.k...k.',
    '..k...kAeAAeAk...k..',
    '...kkkAAaAAaAAkkk...',
    'kkk..kAAAAAAAAk..kkk',
    '...kkAAArrrrAAAkk...',
    '..k..AAArRRrAAA..k..',
    '.k..kAAAArrAAAAk..k.',
    'k..k.AAAAAAAAAA.k..k',
    '...k..AAAAAAAA..k...',
    '..k....kAAAAk....k..',
    '.k......kAAk......k.',
    'k........kk........k',
  ]],
};

const malakor: EnemyArt = {
  legRows: 1,
  pal: {
    y: '#ffd23a', R: '#ff3a5a', G: '#3aff9a', s: '#e6e0c8', k: '#120a1a', t: '#2a2a2a', P: '#2f1f4a', p: '#5a3a8a',
    o: '#7affc8', O: '#e0fff0', '|': '#5b4a3a',
  },
  frames: [[
    '..y..y..y.......',
    '..yyyyyyy....oo.',
    '..yRyGyRy...oOOo',
    '..sssssss...oOOo',
    '..sksssks....oo.',
    '..sssssss....|..',
    '...sstss.....|..',
    '..PPPPPPPPP..|..',
    '.PPPpPPPpPPPP|..',
    'PPPPpPPPpPPPPP..',
    'PsPPpPPPpPPPsP..',
    'PssPPPPPPPPPss..',
    'PP.PPpPPpPP.PP..',
    '...PPpPPpPP..|..',
    '...PPPPPPPP..|..',
    '..PPPpPPpPPP.|..',
    '..PPPPPPPPPP....',
    '.PPPpPPPPpPPP...',
    '.PPPPPPPPPPPP...',
    '..kkk....kkk....',
  ]],
};

const dreadlord: EnemyArt = {
  legRows: 2,
  pal: { r: '#5a0f1a', h: '#d9cfb8', D: '#3d0f1c', d: '#6a1a2c', y: '#ffb020', t: '#ff4020', m: '#ff6a1a', k: '#14060a' },
  frames: [[
    'r.....hh......hh.....r',
    'rr....hhh....hhh....rr',
    'rrr....hDDDDDDh....rrr',
    'rrrr...DDyDDyDD...rrrr',
    '.rrrr..DDDDDDDD..rrrr.',
    '..rrrrDDDDttDDDDrrrr..',
    '...rrrDDDDDDDDDDrrr...',
    '....rDDDDDDDDDDDDr....',
    '....DDDdDDDDDDdDDD....',
    '...DDDDdDDmmDDdDDDD...',
    '...DD.DDDDmmDDDD.DD...',
    '...DD.DDDDDDDDDD.DD...',
    '...dd.DDDDDDDDDD.dd...',
    '......DDDDDDDDDD......',
    '......DDDd..dDDD......',
    '......DDD....DDD......',
    '.....DDDD....DDDD.....',
    '.....kkkk....kkkk.....',
  ]],
};

export const ENEMY_ART: Readonly<Record<EnemyKind, EnemyArt>> = {
  goblin, dreadhound, orc, wraith, necromancer, skeleton, cultist, gargoyle, ogre, golem, spiderling, arachna, malakor, dreadlord,
};

export const STATUS_ICONS: Readonly<Record<string, { rows: string[]; pal: Palette }>> = {
  poison: { rows: ['..g..', '.ggg.', 'gGggg', 'ggggg', '.ggg.'], pal: { g: '#6bdc3c', G: '#d8ffb0' } },
  burn: { rows: ['..r..', '.ry..', '.ryr.', 'ryyyr', '.rrr.'], pal: { r: '#ff5a1a', y: '#ffd23a' } },
  chill: { rows: ['b.b.b', '.bbb.', 'bbwbb', '.bbb.', 'b.b.b'], pal: { b: '#7fdcff', w: '#ffffff' } },
  freeze: { rows: ['wwwww', 'wbbbw', 'wbwbw', 'wbbbw', 'wwwww'], pal: { b: '#7fdcff', w: '#e8fbff' } },
  shred: { rows: ['ss.ss', 's.s.s', 'ss.ss', '.s.s.', '..s..'], pal: { s: '#c0c6d0' } },
  stun: { rows: ['y...y', '.y.y.', '..y..', '.y.y.', 'y...y'], pal: { y: '#ffe95a' } },
  vuln: { rows: ['..o..', '..o..', '..o..', '.....', '..o..'], pal: { o: '#ff9a2a' } },
  shield: { rows: ['wwwww', 'w...w', 'w...w', '.w.w.', '..w..'], pal: { w: '#cfe8ff' } },
};
