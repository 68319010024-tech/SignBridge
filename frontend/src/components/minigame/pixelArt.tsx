// ภาพพิกเซลแบบ 8bit ของมินิเกม (เฉพาะ build ของ Pi) — วาดเองทั้งหมดด้วย SVG ไม่มีไฟล์รูป จึงเบาและคมทุกขนาดจอ
// แต่ละภาพเป็นแถวตัวอักษร: 1 ตัวอักษร = 1 พิกเซล, '.' = โปร่งใส, ตัวอื่นแปลงเป็นสีผ่าน palette
// ตัวละครประกอบจาก "ชั้น" ซ้อนกัน: ร่างพื้นฐาน (ผู้ใหญ่/เด็ก) + ทรงผม/หมวก + หน้า (แว่น หนวด แก้มแดง) + ชุด + ของที่ถือ
// ในชั้นซ้อน '.' = ไม่เปลี่ยน, '~' = ลบพิกเซลเดิมออก (เช่น เปลี่ยนกางเกงเป็นกระโปรง)
import React from 'react';

export type Palette = Record<string, string>;
type Layer = Record<number, string>;

// วาดภาพพิกเซลเป็น <svg> — รวมพิกเซลสีเดียวกันที่ติดกันในแถวเป็น rect เดียว ให้ Pi วาดน้อยลง
export const PixelArt: React.FC<{ rows: string[]; palette: Palette; scale: number; flip?: boolean; style?: React.CSSProperties }> = React.memo(({ rows, palette, scale, flip, style }) => {
  const width = rows[0].length;
  const rects: React.ReactNode[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < width) {
      const ch = row[x];
      let end = x + 1;
      while (end < width && row[end] === ch) end++;
      const color = palette[ch];
      if (ch !== '.' && color) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={end - x} height={1} fill={color} />);
      x = end;
    }
  });
  return (
    <svg
      viewBox={`0 0 ${width} ${rows.length}`}
      width={width * scale}
      height={rows.length * scale}
      shapeRendering="crispEdges"
      aria-hidden="true"
      style={{ display: 'block', transform: flip ? 'scaleX(-1)' : undefined, ...style }}
    >
      {rects}
    </svg>
  );
});

function compose(base: string[], layers: Layer[]): string[] {
  const out = base.map((r) => r.split(''));
  for (const layer of layers) {
    for (const [key, row] of Object.entries(layer)) {
      const y = Number(key);
      for (let x = 0; x < row.length; x++) {
        const c = row[x];
        if (c === '.') continue;
        out[y][x] = c === '~' ? '.' : c;
      }
    }
  }
  return out.map((r) => r.join(''));
}

const repeat = (rows: number[], row: string): Layer => Object.fromEntries(rows.map((r) => [r, row]));

// ---------- ร่างพื้นฐาน ----------
// s ผิว, e ตา, m ปาก, t เสื้อ, p กางเกง, f รองเท้า
const ADULT = [
  '................',
  '................',
  '....ssssssss....',
  '....ssssssss....',
  '....ssssssss....',
  '....ssessess....',
  '....ssssssss....',
  '....sssmmsss....',
  '.....ssssss.....',
  '......ssss......',
  '...tttttttttt...',
  '..tttttttttttt..',
  '..tttttttttttt..',
  '..tttttttttttt..',
  '..tttttttttttt..',
  '..stttttttttts..',
  '...pppppppppp...',
  '...pppppppppp...',
  '...pppp..pppp...',
  '...pppp..pppp...',
  '...pppp..pppp...',
  '...pppp..pppp...',
  '...pppp..pppp...',
  '...ffff..ffff...',
];
const KID = [
  '................',
  '....ssssssss....',
  '...ssssssssss...',
  '...ssssssssss...',
  '...ssessssess...',
  '...scsssssscs...',
  '....sssmmsss....',
  '.....ssssss.....',
  '....tttttttt....',
  '...tttttttttt...',
  '...tttttttttt...',
  '...tttttttttt...',
  '...stttttttts...',
  '....pppppppp....',
  '....pppppppp....',
  '....ppp..ppp....',
  '....sss..sss....',
  '....sss..sss....',
  '....fff..fff....',
];
// ท่าก้าวขา (สลับกับท่ายืนตอนเดิน)
const KID_STEP: Layer = {
  15: '~~~ppp~~~~ppp~~~',
  16: '~~~sss~~~~sss~~~',
  17: '~~sss~~~~~~sss~~',
  18: '~~fff~~~~~~fff~~',
};

// ---------- ชั้นของผู้ใหญ่ (กว้าง 16 สูง 24) ----------
const A = {
  hairShort: { 1: '.....hhhhhh.....', 2: '....hhhhhhhh....', 3: '...hhhhhhhhhh...', 4: '...h........h...' },
  hairBun: { 0: '.......hh.......', 1: '......hhhh......', 2: '....hhhhhhhh....', 3: '...hhhhhhhhhh...', 4: '...h........h...', 5: '...h........h...' },
  hairLong: { 1: '.....hhhhhh.....', 2: '....hhhhhhhh....', 3: '...hhhhhhhhhh...', 4: '...hh......hh...', ...repeat([5, 6, 7, 8, 9, 10, 11], '...h........h...') },
  hairPony: { 1: '.....hhhhhh.....', 2: '....hhhhhhhh....', 3: '...hhhhhhhhhh...', 4: '...h........hh..', 5: '............hh..', 6: '.............h..' },
  capHat: { 0: '....HHHHHHHH....', 1: '...HHHHHHHHHH...', 2: '...HHHHHHHHHHHHH', 3: '...hh......hh...' },
  peakHat: { 0: '....HHHHHHHH....', 1: '...HHHHYYHHHH...', 2: '..kkkkkkkkkkkk..', 3: '...h........h...' },
  nurseHat: { 1: '.....WWWWWW.....', 2: '....WWWRRWWW....', 3: '...hhhhhhhhhh...', 4: '...h........h...' },
  ngob: { 0: '.......HH.......', 1: '.....HHHHHH.....', 2: '...HHHHHHHHHH...', 3: '.HHHHHHHHHHHHHH.', 4: '...h........h...' },
  headband: { 3: '...RRRRRRRRRR...' },
  glasses: { 5: '.....geggeg.....' },
  mustache: { 7: '.....MMMMMM.....' },
  blush: { 6: '.....c....c.....' },
  dress: {
    16: '...dddddddddd...', 17: '...dddddddddd...', 18: '..dddddddddddd..', 19: '..dddddddddddd..', 20: '.dddddddddddddd.',
    21: '~~~~ss~~~~ss~~~~', 22: '~~~~ss~~~~ss~~~~', 23: '~~~fff~~~~fff~~~',
  },
  apron: { 11: '......a..a......', ...repeat([12, 13, 14, 15, 16, 17, 18], '.....aaaaaa.....') },
  coat: {
    10: '......nnnn......', 11: '....k..nn..k....', 12: '....k......k....', 13: '.....k....k.....', 14: '......kkkk......',
    16: '..ttpppppppptt..', 17: '..ttpppppppptt..',
  },
  tie: { 10: '.......RR.......', 11: '.......RR.......', 12: '......RRRR......', 13: '.......RR.......', 14: '.....Y....Y.....' },
  vest: repeat([11, 12, 13, 14], '..vvv......vvv..'),
  towel: { 10: '...WW...........' },
  book: { 13: '............bbb.', 14: '............bWb.', 15: '............bWb.', 16: '............bbb.' },
  bookStack: { 12: '......bbbb......', 13: '.....RRRRRR.....', 14: '.....GGGGGG.....', 15: '.....bbbbbb.....' },
  basket: { 15: '............KKKK', 16: '............KooK', 17: '............KKKK' },
  tray: { 11: '...........n.o..', 12: '...........n.o..', 13: '..........kkkkkk' },
  flag: { 10: '..............RR', 11: '..............RR', 12: '..............k.', 13: '..............k.', 14: '..............k.' },
  cane: { 14: '.............ww.', ...repeat([15, 16, 17, 18, 19, 20, 21, 22, 23], '..............w.') },
} satisfies Record<string, Layer>;

// ---------- ชั้นของเด็ก (กว้าง 16 สูง 19) ----------
const K = {
  hairBoy: { 0: '....hhhhhhhh....', 1: '...hhhhhhhhhh...', 2: '..hhhhhhhhhhhh..', 3: '..hhhhhhhhhhhh..', 4: '..h..........h..' },
  hairSpiky: { 0: '...h.h.hh.h.h...', 1: '...hhhhhhhhhh...', 2: '..hhhhhhhhhhhh..', 3: '..hhh.hhhh.hhh..' },
  hairPigtails: {
    0: '....hhhhhhhh....', 1: '...hhhhhhhhhh...', 2: '..hhhhhhhhhhhh..', 3: '.RhhhhhhhhhhhhR.',
    4: 'hh............hh', 5: 'hh............hh', 6: 'hh............hh', 7: '.h............h.',
  },
  hairBob: { 0: '....hhhhhhhh....', 1: '...hhhhhhhhhh...', 2: '..hhhhhhhhhhYY..', 3: '..hhhhhhhhhhhh..', 4: '..hh........hh..', 5: '..hh........hh..', 6: '..h..........h..' },
  glasses: { 4: '....geg..geg....' },
  backpack: { 8: '....B......B....', 9: '..BBB......BBB..', 10: '..BB........BB..', 11: '..BB........BB..' },
  stripes: { 9: '...SSSSSSSSSS...', 11: '...SSSSSSSSSS...' },
  skirt: { 13: '...dddddddddd...', 14: '..dddddddddddd..', 15: '~~~~sss~~sss~~~~' },
  skirtStep: { 13: '...dddddddddd...', 14: '..dddddddddddd..', 15: '~~~sss~~~~sss~~~' },
} satisfies Record<string, Layer>;

const BASE_PALETTE: Palette = {
  s: '#f1c27d', e: '#1f1f2e', m: '#a83232', c: '#f4978e', f: '#2b2b2b', g: '#9aa5b1', k: '#2b2b2b',
  W: '#ffffff', R: '#d62828', Y: '#ffc300', w: '#8b5a2b', b: '#5d4037', K: '#a0522d', o: '#f77f00',
  n: '#1e2a5a', G: '#2a9d8f', M: '#3b2416', B: '#e63946', S: '#ffffff', a: '#ffffff', v: '#2a9d8f',
};

// ---------- ของที่อยู่ข้างตัวละคร (หมา ลูกบอล รถ รถเข็นขายข้าว แปลงดอกไม้) ----------
const DOG = [
  '.dd.........',
  'dddd........',
  'dkddd......d',
  'kddddddddddd',
  '.dddddddddd.',
  '.dddddddddd.',
  '.d.d....d.d.',
  '.d.d....d.d.',
];
const BALL = ['.kkkk.', 'kWkWWk', 'kkWkWk', 'kWWkWk', '.kkkk.'];
const CAR = [
  '....ccccccccc.........',
  '...cwwwwcwwwwc........',
  '..cwwwwwcwwwwwc.......',
  'ccccccccccccccccccccc.',
  'cccccccccccccccccccccc',
  'yccccccccccccccccccccc',
  'cccccccccccccccccccccc',
  'ccckkkkcccccccckkkkccc',
  '...kkkk........kkkk...',
  '....kk..........kk....',
];
const RICE_CART = [
  '....RRRRRRRRRRRR....',
  '..RRWWRRWWRRWWRRWW..',
  '.RRWWRRWWRRWWRRWWRR.',
  '.........k..........',
  '.........k..........',
  '.........k..........',
  '.........k..........',
  '.GGGGGGGGGGGGGGGGGG.',
  '.GWWWWWWWWWWWWWWWWG.',
  '.GWoWWoWWoWWoWWoWWG.',
  '.GGGGGGGGGGGGGGGGGG.',
  '.bbbbbbbbbbbbbbbbbb.',
  '.bbbbbbbbbbbbbbbbbb.',
  '.b................b.',
  '.b...kk......kk...b.',
  '.....kk......kk.....',
];
const FLOWERS = ['.R...Y...P..', 'RYR.YRY.PYP.', '.R...Y...P..', '.G...G...G..', 'GGGGGGGGGGGG'];

export type CompanionKey = 'dog' | 'ball' | 'car' | 'cart' | 'flowers';
export const COMPANIONS: Record<CompanionKey, { rows: string[]; palette: Palette }> = {
  dog: { rows: DOG, palette: { d: '#c68642', k: '#3b2416' } },
  ball: { rows: BALL, palette: { k: '#1f1f2e', W: '#ffffff' } },
  car: { rows: CAR, palette: { c: '#ff70a6', w: '#bde0fe', k: '#1f1f2e', y: '#ffd60a' } },
  cart: { rows: RICE_CART, palette: { R: '#d62828', W: '#ffffff', k: '#555555', G: '#9ad1d4', o: '#f4a261', b: '#8b5a2b' } },
  flowers: { rows: FLOWERS, palette: { R: '#e63946', Y: '#ffd60a', P: '#c77dff', G: '#2e8b3e' } },
};

// ---------- ตัวละคร ----------
export type CharKey =
  | 'heroBoy' | 'heroGirl'
  | 'mom' | 'neighborUncle' | 'teacher'
  | 'friendGirl' | 'riceUncle' | 'vendorAunt'
  | 'driver' | 'nurse' | 'doctor'
  | 'ballKid' | 'dogUncle' | 'librarian'
  | 'stationMaster' | 'trainVendor' | 'grandma';

type CharDef = { kid?: boolean; layers: Layer[]; stepLayers?: Layer[]; palette: Palette; companion?: { key: CompanionKey; side: 'left' | 'right' } };

const CHARS: Record<CharKey, CharDef> = {
  heroBoy: { kid: true, layers: [K.hairBoy, K.backpack], palette: { h: '#2a1a12', t: '#ffffff', p: '#1e2a5a', B: '#e63946' } },
  heroGirl: { kid: true, layers: [K.hairPigtails, K.backpack, K.skirt], stepLayers: [K.hairPigtails, K.backpack, K.skirtStep], palette: { h: '#2a1a12', t: '#ffffff', d: '#1e2a5a', R: '#ff4d6d', B: '#7b2cbf' } },
  mom: { layers: [A.hairBun, A.dress, A.apron, A.blush], palette: { h: '#3b2416', t: '#e07a9b', d: '#5b3a8c', a: '#fff8e1' } },
  neighborUncle: { layers: [A.hairShort, A.mustache, A.glasses], palette: { h: '#bdbdbd', M: '#9e9e9e', t: '#f2a541', p: '#4b4b4b', s: '#e0ac69' }, companion: { key: 'flowers', side: 'left' } },
  teacher: { layers: [A.hairLong, A.glasses, A.dress, A.book], palette: { h: '#2a1a12', t: '#9fd3c7', d: '#2f4858', b: '#c1121f' } },
  friendGirl: { kid: true, layers: [K.hairBob, K.glasses, K.skirt], palette: { h: '#1c1c1c', Y: '#ffd60a', t: '#ffffff', d: '#1e2a5a', s: '#c68642' } },
  riceUncle: { layers: [A.hairShort, A.mustache, A.apron, A.towel], palette: { h: '#555555', M: '#333333', t: '#e76f51', p: '#3d405b', s: '#c68642' }, companion: { key: 'cart', side: 'right' } },
  vendorAunt: { layers: [A.ngob, A.dress, A.basket, A.blush], palette: { H: '#d4a373', h: '#1c1c1c', t: '#f4a261', d: '#6d597a' } },
  driver: { layers: [A.capHat, A.vest], palette: { H: '#264653', h: '#1c1c1c', t: '#ffffff', v: '#2a9d8f', p: '#264653', s: '#8d5524' }, companion: { key: 'car', side: 'right' } },
  nurse: { layers: [A.nurseHat, A.dress], palette: { h: '#1c1c1c', t: '#d8f3f8', d: '#d8f3f8', f: '#ffffff', W: '#ffffff' } },
  doctor: { layers: [A.hairShort, A.glasses, A.coat], palette: { h: '#2a1a12', t: '#f8f9fa', p: '#4a6fa5', n: '#4a6fa5' } },
  ballKid: { kid: true, layers: [K.hairSpiky, K.stripes], palette: { h: '#1c1c1c', t: '#e63946', S: '#ffffff', p: '#1d3557', s: '#8d5524' }, companion: { key: 'ball', side: 'left' } },
  dogUncle: { layers: [A.hairShort, A.headband, A.mustache], palette: { h: '#9e9e9e', R: '#ef476f', t: '#06d6a0', p: '#118ab2', M: '#9e9e9e' }, companion: { key: 'dog', side: 'right' } },
  librarian: { layers: [A.hairPony, A.glasses, A.dress, A.bookStack], palette: { h: '#4a2c2a', t: '#cdb4db', d: '#5a189a', b: '#264653' } },
  stationMaster: { layers: [A.peakHat, A.tie, A.flag], palette: { H: '#14213d', k: '#000000', h: '#1c1c1c', t: '#ffffff', p: '#14213d' } },
  trainVendor: { layers: [A.hairBun, A.dress, A.apron, A.tray], palette: { h: '#1c1c1c', t: '#ffb703', d: '#8d5524', n: '#457b9d', k: '#6c584c' } },
  grandma: { layers: [A.hairBun, A.glasses, A.blush, A.dress, A.cane], palette: { h: '#e0e0e0', t: '#b5838d', d: '#6d6875' } },
};

const rowsCache = new Map<string, string[]>();
export function charRows(key: CharKey, step = false): string[] {
  const id = `${key}-${step}`;
  const hit = rowsCache.get(id);
  if (hit) return hit;
  const def = CHARS[key];
  const base = def.kid ? (step ? compose(KID, [KID_STEP]) : KID) : ADULT;
  const rows = compose(base, step && def.stepLayers ? def.stepLayers : def.layers);
  rowsCache.set(id, rows);
  return rows;
}
const paletteCache = new Map<CharKey, Palette>();
export function charPalette(key: CharKey): Palette {
  let p = paletteCache.get(key);
  if (!p) {
    p = { ...BASE_PALETTE, ...CHARS[key].palette };
    paletteCache.set(key, p);
  }
  return p;
}
export const charCompanion = (key: CharKey) => CHARS[key].companion;
export const isKid = (key: CharKey) => !!CHARS[key].kid;

export const Character: React.FC<{ who: CharKey; scale: number; step?: boolean }> = ({ who, scale, step }) => (
  <PixelArt rows={charRows(who, step)} palette={charPalette(who)} scale={scale} />
);

// ---------- สถานที่ต้นทาง/ปลายทาง (กว้าง 16 สูง 16) ----------
export type PlaceKey = 'home' | 'school' | 'market' | 'hospital' | 'park' | 'library' | 'station' | 'grandma';

const HOUSE = [
  '.......rr.......',
  '......rrrr......',
  '.....rrrrrr.....',
  '....rrrrrrrr....',
  '...rrrrrrrrrr...',
  '..rrrrrrrrrrrr..',
  '.rrrrrrrrrrrrrr.',
  '..wwwwwwwwwwww..',
  '..wggwwwwwwggw..',
  '..wggwwwwwwggw..',
  '..wwwwwddwwwww..',
  '..wwwwwddwwwww..',
  '..wwwwwddwwwww..',
  '..wwwwwddwwwww..',
  '..wwwwwddwwwww..',
  'kkkkkkkkkkkkkkkk',
];
const SCHOOL = [
  '.......ffRR.....',
  '.......ffRRRR...',
  '.......ff.......',
  '.rrrrrrrrrrrrrr.',
  '.wwwwwwwwwwwwww.',
  '.wggwggwwggwggw.',
  '.wggwggwwggwggw.',
  '.wwwwwwwwwwwwww.',
  '.wggwggwwggwggw.',
  '.wggwggwwggwggw.',
  '.wwwwwwwwwwwwww.',
  '.wggwwwddwwwggw.',
  '.wggwwwddwwwggw.',
  '.wwwwwwddwwwwww.',
  '.wwwwwwddwwwwww.',
  'kkkkkkkkkkkkkkkk',
];
const MARKET = [
  '................',
  '................',
  '................',
  '.rwrwrwrwrwrwrw.',
  'rwrwrwrwrwrwrwrw',
  'rwrwrwrwrwrwrwrw',
  '.b............b.',
  '.b............b.',
  '.b............b.',
  '.b.oo.gg.oo.gg.b',
  '.bbbbbbbbbbbbbbb',
  '.bwwwwwwwwwwwwwb',
  '.bwwwwwwwwwwwwwb',
  '.bwwwwwwwwwwwwwb',
  '.b............b.',
  'kkkkkkkkkkkkkkkk',
];
const HOSPITAL = [
  '................',
  '.rrrrrrrrrrrrrr.',
  '.wwwwwwccwwwwww.',
  '.wwwwwwccwwwwww.',
  '.wwwwccccccwwww.',
  '.wwwwccccccwwww.',
  '.wwwwwwccwwwwww.',
  '.wwwwwwccwwwwww.',
  '.wwwwwwwwwwwwww.',
  '.wggwggwwggwggw.',
  '.wggwggwwggwggw.',
  '.wwwwwwwwwwwwww.',
  '.wggwwddddwwggw.',
  '.wwwwwddddwwwww.',
  '.wwwwwddddwwwww.',
  'kkkkkkkkkkkkkkkk',
];
const PARK = [
  '...llll.........',
  '..llllll....ll..',
  '.llllllll..llll.',
  '.llllllll.llllll',
  '.llllllll.llllll',
  '..llllll..llllll',
  '...llll....llll.',
  '....bb......bb..',
  '....bb......bb..',
  '....bb......bb..',
  '....bb..........',
  '....bb..rrrrrr..',
  '....bb..wwwwww..',
  '....bb..r....r..',
  '....bb..r....r..',
  'kkkkkkkkkkkkkkkk',
];
const LIBRARY = [
  '.......rr.......',
  '.....rrrrrr.....',
  '...rrrrrrrrrr...',
  '.rrrrrrrrrrrrrr.',
  '.wwwwwwwwwwwwww.',
  '.wwwwbbbbbbwwww.',
  '.wwwwbggggbwwww.',
  '.wwwwbbbbbbwwww.',
  '.wwwwwwwwwwwwww.',
  '.ww.ww.ww.ww.ww.',
  '.ww.ww.ww.ww.ww.',
  '.ww.ww.dd.ww.ww.',
  '.ww.ww.dd.ww.ww.',
  '.ww.ww.dd.ww.ww.',
  'rrrrrrrrrrrrrrrr',
  'kkkkkkkkkkkkkkkk',
];
const STATION = [
  '................',
  '......cccc......',
  '.....cwwwwc.....',
  '.....cwwbwc.....',
  '.rrrrcwbbwcrrrr.',
  'rrrrrrccccrrrrrr',
  '.wwwwwwwwwwwwww.',
  '.wggwwwwwwwwggw.',
  '.wggwwwwwwwwggw.',
  '.wwwwwwddwwwwww.',
  '.wwwwwwddwwwwww.',
  '.wwwwwwddwwwwww.',
  '.wwwwwwddwwwwww.',
  'bbbbbbbbbbbbbbbb',
  '.b..b..b..b..b..',
  'kkkkkkkkkkkkkkkk',
];

export const PLACES: Record<PlaceKey, { name: string; rows: string[]; palette: Palette }> = {
  home: { name: 'บ้าน', rows: HOUSE, palette: { r: '#c0392b', w: '#f5deb3', g: '#7ec8e3', d: '#6b3e1e', k: '#4a7c2c' } },
  school: { name: 'โรงเรียน', rows: SCHOOL, palette: { f: '#555555', R: '#d62828', r: '#b5651d', w: '#fff3c4', g: '#7ec8e3', d: '#6b3e1e', k: '#4a7c2c' } },
  market: { name: 'ตลาด', rows: MARKET, palette: { r: '#e63946', w: '#ffffff', b: '#8b5a2b', o: '#f4a261', g: '#57a639', k: '#4a7c2c' } },
  hospital: { name: 'โรงพยาบาล', rows: HOSPITAL, palette: { r: '#3d6fb6', w: '#ffffff', c: '#d62828', g: '#7ec8e3', d: '#4f6d8a', k: '#4a7c2c' } },
  park: { name: 'สวนสาธารณะ', rows: PARK, palette: { l: '#2e8b3e', b: '#7a4a1e', r: '#b5651d', w: '#d9a066', k: '#4a7c2c' } },
  library: { name: 'ห้องสมุด', rows: LIBRARY, palette: { r: '#8d6e63', w: '#f1ebe1', b: '#6a1b9a', g: '#ffd166', d: '#5d4037', k: '#4a7c2c' } },
  station: { name: 'สถานีรถไฟ', rows: STATION, palette: { c: '#5d4037', w: '#ffffff', b: '#333333', r: '#b23a48', g: '#7ec8e3', d: '#6b3e1e', k: '#4a7c2c' } },
  grandma: { name: 'บ้านคุณยาย', rows: HOUSE, palette: { r: '#7b4b2a', w: '#d9b38c', g: '#7ec8e3', d: '#4e2a12', k: '#4a7c2c' } },
};

export const Place: React.FC<{ place: PlaceKey; scale: number }> = ({ place, scale }) => (
  <PixelArt rows={PLACES[place].rows} palette={PLACES[place].palette} scale={scale} />
);

// ---------- ของประกอบฉากระหว่างทาง ----------
const TREE = [
  '....GGGGGG....',
  '..GGGGGGGGGG..',
  '.GGGgGGGGGGGG.',
  'GGGgggGGGGGGGG',
  'GGGGgGGGGGgGGG',
  'GGGGGGGGGggGGG',
  'GGGGGGGGGGGGGG',
  '.GGGGGGGGGGGG.',
  '..GGGGGGGGGG..',
  '....GGbbGG....',
  '......bb......',
  '......bb......',
  '......bb......',
  '......bb......',
  '......bb......',
  '......bb......',
  '......bb......',
  '.....bbbb.....',
];
const PALM = [
  '..GG....GG..',
  '.GGGG..GGGG.',
  'GG..GGGG..GG',
  'G....GG....G',
  '.....bb.....',
  '.....BB.....',
  '.....bb.....',
  '.....BB.....',
  '.....bb.....',
  '.....BB.....',
  '.....bb.....',
  '.....BB.....',
  '.....bb.....',
  '.....BB.....',
  '.....bb.....',
  '....bbbb....',
];
const BUSH = ['...GGGGGG...', '.GGGGgGGGGG.', 'GGGgGGGGgGGG', 'GGGGGGGGGGGG', 'GGGGGGGGGGGG', '.GGGGGGGGGG.'];
const FENCE = [
  '.W...W...W...W..',
  'WWW.WWW.WWW.WWW.',
  'WWWWWWWWWWWWWWWW',
  '.W...W...W...W..',
  '.W...W...W...W..',
  'WWWWWWWWWWWWWWWW',
  '.W...W...W...W..',
];
const LAMP = ['.kkkk.', 'kYYYYk', '.kkkk.', ...Array(18).fill('..kk..'), '.kkkk.'];
const SHOP = [
  'wwwwwwwwwwwwwwwwwwww',
  'wggwwggwwggwwggwwggw',
  'wggwwggwwggwwggwwggw',
  'wwwwwwwwwwwwwwwwwwww',
  'wggwwggwwggwwggwwggw',
  'wggwwggwwggwwggwwggw',
  'wwwwwwwwwwwwwwwwwwww',
  'RRRRRRRRRRRRRRRRRRRR',
  'RWWRWRWWRRWRWWRWRWWR',
  'RRRRRRRRRRRRRRRRRRRR',
  'aAaAaAaAaAaAaAaAaAaA',
  '.aAaAaAaAaAaAaAaAaA.',
  'wkkkkkkkkkkkkkkkkkkw',
  'wkkkkkkkkkkkkkkkkkkw',
  'wkkkkkkkkkkkkkkkkkkw',
  'wkkkkkkkkkkkkkkkkkkw',
  'wkoooooookkoooooookw',
  'wkkkkkkkkkkkkkkkkkkw',
  'wkkkkkkkkkkkkkkkkkkw',
  'wwwwwwwwwwwwwwwwwwww',
];
const BENCH = ['bbbbbbbbbbbbbb', '..............', 'bbbbbbbbbbbbbb', '.k..........k.', '.k..........k.', '.k..........k.'];
const POLE = ['kkkkkkkkkk', '....kk....', 'kkkkkkkkkk', ...Array(23).fill('....kk....')];
const FIELD = [
  'G..G..G..G..G..G..G..G..',
  'GG.GG.GG.GG.GG.GG.GG.GG.',
  'uuuuuuuuuuuuuuuuuuuuuuuu',
  'uGuuGuuGuuGuuGuuGuuGuuGu',
  'uuuuuuuuuuuuuuuuuuuuuuuu',
];

export type PropKey = 'tree' | 'palm' | 'bush' | 'flowers' | 'fence' | 'lamp' | 'shop' | 'house' | 'stall' | 'bench' | 'pole' | 'field';
export const PROPS: Record<PropKey, { rows: string[]; palettes: Palette[]; scale: number }> = {
  tree: { rows: TREE, scale: 6, palettes: [{ G: '#2e8b3e', g: '#57cc99', b: '#7a4a1e' }, { G: '#3a7d44', g: '#9ef01a', b: '#6b3e1e' }, { G: '#55a630', g: '#aacc00', b: '#7a4a1e' }] },
  palm: { rows: PALM, scale: 7, palettes: [{ G: '#2d6a4f', b: '#8b5a2b', B: '#6b4423' }] },
  bush: { rows: BUSH, scale: 5, palettes: [{ G: '#2e8b3e', g: '#57cc99' }, { G: '#386641', g: '#a7c957' }] },
  flowers: { rows: FLOWERS, scale: 5, palettes: [COMPANIONS.flowers.palette, { R: '#ff8fab', Y: '#ffffff', P: '#ffb703', G: '#2e8b3e' }] },
  fence: { rows: FENCE, scale: 5, palettes: [{ W: '#ffffff' }, { W: '#d4a373' }] },
  lamp: { rows: LAMP, scale: 6, palettes: [{ k: '#3d405b', Y: '#ffd60a' }] },
  shop: {
    rows: SHOP, scale: 6,
    palettes: [
      { w: '#f6bd60', g: '#bde0fe', R: '#d62828', W: '#ffffff', a: '#ffffff', A: '#2a9d8f', k: '#5c4033', o: '#f77f00' },
      { w: '#cdb4db', g: '#bde0fe', R: '#1d3557', W: '#ffffff', a: '#ffffff', A: '#e63946', k: '#5c4033', o: '#80b918' },
      { w: '#a8dadc', g: '#ffffff', R: '#e76f51', W: '#ffffff', a: '#ffffff', A: '#f4a261', k: '#4a4e69', o: '#ffd60a' },
    ],
  },
  house: {
    rows: HOUSE, scale: 7,
    palettes: [
      { r: '#2e86ab', w: '#fff3c4', g: '#7ec8e3', d: '#6b3e1e', k: '#4a7c2c' },
      { r: '#6a994e', w: '#fde2e4', g: '#7ec8e3', d: '#6b3e1e', k: '#4a7c2c' },
      { r: '#8d6e63', w: '#e0f2f1', g: '#7ec8e3', d: '#4e2a12', k: '#4a7c2c' },
    ],
  },
  stall: {
    rows: MARKET, scale: 7,
    palettes: [
      { r: '#2a9d8f', w: '#ffffff', b: '#8b5a2b', o: '#e63946', g: '#ffd60a', k: '#4a7c2c' },
      { r: '#f77f00', w: '#ffffff', b: '#8b5a2b', o: '#57a639', g: '#e63946', k: '#4a7c2c' },
    ],
  },
  bench: { rows: BENCH, scale: 5, palettes: [{ b: '#b5651d', k: '#3d405b' }] },
  pole: { rows: POLE, scale: 6, palettes: [{ k: '#6b4423' }] },
  field: { rows: FIELD, scale: 6, palettes: [{ G: '#80b918', u: '#90e0ef' }] },
};

// ภูเขา/เนินไกลๆ (ชั้นหลังสุด เลื่อนช้ากว่าพื้น) และเมฆ
export const HILLS = [
  '..............hhhhhh....................',
  '...........hhhhhhhhhhhh.................',
  '.........hhhhhhhhhhhhhhhh...............',
  '......hhhhhhhhhhhhhhhhhhhhh....hhhhh....',
  '....hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh..',
  '..hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh.',
  'hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh',
];
export const CLOUD_ROWS = ['...wwww.....', '.wwwwwwww...', 'wwwwwwwwwwww', '.wwwwwwwwww.'];
export const SUN_ROWS = ['...YYYY...', '.YYYYYYYY.', '.YYYYYYYY.', 'YYYYYYYYYY', 'YYYYYYYYYY', 'YYYYYYYYYY', 'YYYYYYYYYY', '.YYYYYYYY.', '.YYYYYYYY.', '...YYYY...'];
