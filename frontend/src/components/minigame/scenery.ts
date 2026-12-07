// ฉาก 16bit ของมินิเกม: สถานที่ประจำตัวของคนแต่ละคน (SETS), ของประกอบระหว่างทาง (PROPS), พื้นทางเดิน และภูเขา/ป่าไกลๆ
// SETS กว้าง 240 สูง 112 — คนยืนหน้ากึ่งกลางภาพ (บังช่วง x 100-140) จึงวางของสำคัญไว้สองข้าง
import { INK_LINE, Pix, mix, seeded, tone } from './pixelKit';

export const SET_W = 240;
export const SET_H = 112;
const G = SET_H; // ระดับพื้นของฉาก

// ---------- ชิ้นส่วนที่ใช้ซ้ำ ----------
function wall(p: Pix, x: number, y: number, w: number, h: number, c: string, kind: 'plaster' | 'wood' | 'brick' | 'tile' | 'plank' = 'plaster') {
  const d = tone(c, -0.14);
  p.rect(x - 1, y, w + 2, h, INK_LINE).rect(x, y, w, h, c);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (kind === 'wood' && j % 6 === 5) p.px(x + i, y + j, d);
    if (kind === 'plank' && i % 7 === 6) p.px(x + i, y + j, d);
    if (kind === 'tile' && (i % 10 === 9 || j % 10 === 9)) p.px(x + i, y + j, d);
    if (kind === 'brick' && (j % 5 === 4 || (i + (Math.floor(j / 5) % 2) * 5) % 10 === 9)) p.px(x + i, y + j, d);
    if (kind === 'plaster' && (i * 7 + j * 13) % 97 === 0) p.rect(x + i, y + j, 2, 1, d);
  }
  p.tint(x, y, w, 3, -0.25).dither(x, y + 3, w, 2, tone(c, -0.25));
  p.tint(x + w - 6, y, 6, h, -0.1).tint(x, y, 2, h, 0.25).tint(x, y + h - 4, w, 4, -0.18);
}
function roof(p: Pix, x: number, y: number, top: number, bot: number, h: number, c: string) {
  for (let j = 0; j < h; j++) {
    const w = Math.round(top + ((bot - top) * j) / (h - 1));
    const x0 = Math.round(x - w / 2);
    for (let i = 0; i < w; i++) {
      const row = Math.floor(j / 5);
      let col = row % 2 ? c : tone(c, 0.1);
      if (j % 5 === 4) col = tone(c, -0.3);
      else if ((x0 + i + row * 4) % 8 === 0) col = tone(c, -0.2);
      if (i > w * 0.78) col = tone(col, -0.16);
      p.px(x0 + i, y + j, col);
    }
    p.px(x0 - 1, y + j, INK_LINE).px(x0 + w, y + j, INK_LINE);
  }
  p.rect(Math.round(x - top / 2), y - 1, top, 1, INK_LINE).rect(Math.round(x - top / 2), y, top, 2, tone(c, 0.3));
  p.rect(Math.round(x - bot / 2) - 1, y + h, bot + 2, 3, tone(c, -0.4)).rect(Math.round(x - bot / 2) - 1, y + h + 2, bot + 2, 1, INK_LINE);
}
function win(p: Pix, x: number, y: number, w: number, h: number, frame = '#ffffff', curtain?: string) {
  p.box(x - 2, y - 2, w + 4, h + 4, frame).rect(x, y, w, h, '#6fb9e8').rect(x, y, w, Math.floor(h / 2), '#9ad6f5');
  for (let i = 0; i < Math.min(w, h) - 2; i++) p.px(x + w - 2 - i, y + i, '#d8f2ff').px(x + w - 3 - i, y + i, '#d8f2ff');
  if (curtain) p.rect(x, y, 3, h, curtain).rect(x + w - 3, y, 3, h, curtain).rect(x, y, w, 2, tone(curtain, -0.2));
  p.rect(x + Math.floor(w / 2), y, 1, h, frame).rect(x - 3, y + h + 2, w + 6, 2, tone(frame, -0.3));
}
function door(p: Pix, x: number, y: number, w: number, h: number, c: string) {
  p.box(x - 2, y - 2, w + 4, h + 2, tone(c, 0.35)).box(x, y, w, h, c)
    .rect(x + 3, y + 3, w - 6, Math.floor(h * 0.35), tone(c, -0.25)).rect(x + 3, y + Math.floor(h * 0.52), w - 6, Math.floor(h * 0.36), tone(c, -0.25))
    .rect(x + w - 4, y + Math.floor(h / 2), 2, 2, '#ffd75e');
}
function awning(p: Pix, x: number, y: number, w: number, h: number, a: string, b: string) {
  for (let i = 0; i < w; i++) {
    const c = Math.floor(i / 8) % 2 ? a : b;
    const scallop = [2, 1, 0, 0, 0, 0, 1, 2][i % 8];
    for (let j = 0; j < h - scallop; j++) p.px(x + i, y + j, j < 2 ? tone(c, 0.3) : j > h - 5 ? tone(c, -0.22) : c);
    p.px(x + i, y + h - scallop, INK_LINE);
  }
  p.rect(x, y - 1, w, 1, INK_LINE).rect(x - 1, y, 1, h - 1, INK_LINE).rect(x + w, y, 1, h - 1, INK_LINE);
}
function leafBall(p: Pix, cx: number, cy: number, r: number, c: string, rand: () => number) {
  p.ell(cx, cy, r + 1, r + 1, tone(c, -0.6)).ell(cx, cy, r, r, tone(c, -0.3)).ell(cx - 1, cy - 1, r - 1, r - 1, c).ell(cx - r * 0.3, cy - r * 0.35, r * 0.55, r * 0.5, tone(c, 0.22));
  for (let i = 0; i < r * 3; i++) {
    const a = rand() * 6.28, q = rand() * r * 0.9;
    const x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q;
    const col = y < cy - r * 0.2 ? tone(c, 0.42) : tone(c, -0.4);
    p.px(x, y, col).px(x + 1, y, col);
  }
}
function tree(p: Pix, x: number, base: number, size: number, c = '#3f9c45', fruit?: string) {
  const rand = seeded(x * 31 + size);
  const th = Math.round(size * 1.1);
  p.rect(x - 4, base - th, 9, th, INK_LINE).rect(x - 3, base - th, 7, th, '#8a5a34').rect(x + 1, base - th, 3, th, '#65402a').rect(x - 2, base - th, 1, th, '#b07c4c');
  p.poly([[x - 7, base], [x + 8, base], [x + 3, base - 6], [x - 3, base - 6]], '#65402a');
  const cy = base - th - Math.round(size * 0.35);
  leafBall(p, x - Math.round(size * 0.6), cy + 4, Math.round(size * 0.55), c, rand);
  leafBall(p, x + Math.round(size * 0.6), cy + 4, Math.round(size * 0.55), tone(c, -0.1), rand);
  leafBall(p, x, cy - Math.round(size * 0.35), Math.round(size * 0.7), c, rand);
  if (fruit) for (let i = 0; i < 6; i++) p.rect(Math.round(x + (rand() - 0.5) * size * 1.5), Math.round(cy + (rand() - 0.4) * size * 0.6), 3, 3, fruit);
}
function palm(p: Pix, x: number, base: number, h: number) {
  for (let j = 0; j < h; j++) {
    const dx = Math.round(Math.sin(j / h) * 5);
    p.rect(x + dx - 1, base - j, 6, 1, INK_LINE).rect(x + dx, base - j, 4, 1, j % 4 === 0 ? '#6e4a30' : '#a0744a').px(x + dx + 3, base - j, '#7b5535');
  }
  const tx = x + 6, ty = base - h;
  for (const [dx, dy] of [[-20, 8], [-18, -4], [-9, -12], [8, -12], [18, -4], [20, 8], [-10, 13], [12, 13]])
    for (let t = 0; t <= 1; t += 0.03) {
      const x2 = tx + dx * t, y2 = ty + dy * t - Math.sin(t * 3.1) * 5;
      p.rect(x2, y2, 2, Math.max(1, Math.round(5 * (1 - t))), t % 0.12 < 0.06 ? '#2f8a48' : '#46ad54').px(x2, y2, '#86d465');
    }
  p.ell(tx - 2, ty + 4, 2.5, 2.5, '#7a4d2a').ell(tx + 4, ty + 5, 2.5, 2.5, '#92602f').px(tx + 3, ty + 4, '#c98d4b');
}
function bush(p: Pix, x: number, base: number, r: number, c = '#3f9c45', berry?: string) {
  const rand = seeded(x * 17 + r);
  leafBall(p, x - r, base - r + 2, r - 1, c, rand);
  leafBall(p, x + r, base - r + 2, r - 1, c, rand);
  leafBall(p, x, base - r, r, c, rand);
  if (berry) for (let i = 0; i < 7; i++) p.rect(x + (rand() - 0.5) * r * 3, base - 3 - rand() * r, 2, 2, berry);
}
function flowers(p: Pix, x: number, base: number, w: number, cols = ['#ef4b6a', '#ffd23e', '#c77dff', '#ffffff']) {
  const rand = seeded(x + w);
  for (let i = 0; i < w; i++) p.rect(x + i, base - 2 - Math.floor(rand() * 3), 1, 5, i % 4 ? '#3f9c45' : '#2d7a3a');
  for (let i = 2; i < w; i += 6) {
    const c = cols[Math.floor(rand() * cols.length)], y = base - 6 - Math.floor(rand() * 4);
    p.rect(x + i, y, 1, base - y, '#2d7a3a').px(x + i - 1, y, c).px(x + i + 1, y, c).px(x + i, y - 1, c).px(x + i, y + 1, tone(c, -0.2)).px(x + i, y, c === '#ffd23e' ? '#e07b20' : '#ffe9a0');
  }
}
function fence(p: Pix, x: number, base: number, w: number, c = '#f4efe2') {
  const d = tone(c, -0.28);
  p.rect(x, base - 11, w, 2, c).rect(x, base - 9, w, 1, d).rect(x, base - 5, w, 2, c).rect(x, base - 3, w, 1, d);
  for (let i = 0; i < w; i += 7) p.rect(x + i, base - 14, 4, 14, c).rect(x + i + 3, base - 13, 1, 13, d).rect(x + i + 1, base - 15, 2, 1, c);
}
function lamp(p: Pix, x: number, base: number, h = 52) {
  p.rect(x - 1, base - h, 3, h, '#3b4260').rect(x - 1, base - h, 1, h, '#6a7398').rect(x - 4, base - 3, 9, 3, '#2d3350');
  p.ell(x, base - h - 4, 5, 5, '#ffe9a0').ell(x - 1, base - h - 5, 2, 2, '#ffffff').rect(x - 5, base - h - 10, 11, 2, '#3b4260').rect(x - 3, base - h + 1, 7, 2, '#3b4260');
}
function bench(p: Pix, x: number, base: number, w = 30) {
  p.rect(x + 2, base - 8, 3, 8, '#3b4260').rect(x + w - 5, base - 8, 3, 8, '#3b4260');
  for (const y of [18, 14]) p.rect(x, base - y, w, 3, '#b5713a').rect(x, base - y, w, 1, '#dba065');
  p.rect(x, base - 9, w, 3, '#b5713a').rect(x, base - 9, w, 1, '#dba065').rect(x, base - 6, w, 1, '#6e4426');
}
function crate(p: Pix, x: number, base: number, w: number, fruit: string) {
  for (let i = 5; i < w - 4; i += 5) p.ell(x + i, base - 14, 2.4, 2.4, fruit).px(x + i - 1, base - 15, tone(fruit, 0.6));
  for (let i = 3; i < w - 2; i += 5) p.ell(x + i, base - 11, 2.6, 2.6, fruit).px(x + i - 1, base - 12, tone(fruit, 0.6)).px(x + i + 2, base - 10, tone(fruit, -0.35));
  p.box(x, base - 10, w, 10, '#b5804a').rect(x + 1, base - 7, w - 2, 1, '#7d5430').rect(x + 1, base - 4, w - 2, 1, '#7d5430').rect(x + 1, base - 9, w - 2, 1, '#d8a86c');
}
function shelf(p: Pix, x: number, y: number, w: number, h: number) {
  p.box(x, y, w, h, '#5a3826').rect(x + 1, y + 1, 2, h - 2, '#8a5a3a').rect(x + w - 3, y + 1, 2, h - 2, '#442818');
  const rand = seeded(x * 7 + y);
  const cols = ['#c9384a', '#3a6fb8', '#e0a030', '#3f9c6a', '#8a56b8', '#d8d0bc', '#d8743a'];
  for (let sy = y + 3; sy + 12 < y + h; sy += 15) {
    let bx = x + 4;
    while (bx < x + w - 6) {
      const bw = 2 + Math.floor(rand() * 3), bh = 8 + Math.floor(rand() * 4), c = cols[Math.floor(rand() * cols.length)];
      p.rect(bx, sy + 12 - bh, bw, bh, c).rect(bx, sy + 12 - bh, 1, bh, tone(c, 0.3)).rect(bx, sy + 14 - bh, bw, 1, tone(c, 0.5));
      bx += bw + (rand() > 0.85 ? 3 : 0);
    }
    p.rect(x + 2, sy + 12, w - 4, 2, '#a06c44').rect(x + 2, sy + 14, w - 4, 1, '#3a2014');
  }
}
function stall(p: Pix, x: number, base: number, w: number, a: string, f1: string, f2: string) {
  p.rect(x + 2, base - 50, 3, 50, '#8a5a34').rect(x + w - 5, base - 50, 3, 50, '#65402a').rect(x + 5, base - 44, w - 10, 32, '#5c4456');
  for (let i = 8; i < w - 8; i += 9) p.rect(x + i, base - 44, 1, 6, '#d8c29a').ell(x + i, base - 36, 2.5, 3, i % 2 ? '#ffd23e' : '#7bc043');
  awning(p, x - 3, base - 60, w + 6, 16, a, '#fff6e4');
  const half = Math.floor((w - 4) / 2);
  crate(p, x + 2, base - 12, half, f1);
  crate(p, x + 2 + half, base - 12, half, f2);
  p.box(x, base - 13, w, 13, '#b5713a').rect(x + 1, base - 12, w - 2, 2, '#e0a868');
  for (let i = 6; i < w - 1; i += 8) p.rect(x + i, base - 9, 1, 8, '#8a5028');
}
function pot(p: Pix, x: number, base: number, c = '#c8693a') {
  for (const [dx, dy] of [[-5, -9], [5, -9], [0, -13], [-3, -12], [3, -12]]) p.line(x, base - 7, x + dx, base - 7 + dy, '#3f9c45').ell(x + dx, base - 7 + dy, 2, 2, '#57b84f');
  p.poly([[x - 5, base - 8], [x + 5, base - 8], [x + 3, base], [x - 3, base]], c).rect(x - 5, base - 8, 11, 2, tone(c, 0.3));
}
// ป้ายกากบาทเขียว (ไม่ใช้กาชาดแดงซึ่งเป็นเครื่องหมายสงวน)
function cross(p: Pix, x: number, y: number) {
  p.box(x - 10, y - 10, 20, 20, '#1f9e68').rect(x - 3, y - 7, 6, 14, '#ffffff').rect(x - 7, y - 3, 14, 6, '#ffffff');
}
function clock(p: Pix, x: number, y: number, r: number) {
  p.ell(x, y, r + 2, r + 2, INK_LINE).ell(x, y, r + 1, r + 1, '#e0a030').ell(x, y, r, r, '#fffdf4').rect(x, y - r + 2, 1, r - 1, INK_LINE).rect(x, y, r - 2, 1, '#c9384a');
}
function houseFull(p: Pix, x: number, base: number, w: number, roofC: string, wallC: string, kind: 'plaster' | 'wood') {
  wall(p, x, base - 48, w, 48, wallC, kind);
  p.box(x + w - 34, base - 96, 12, 24, '#b0603f').rect(x + w - 36, base - 97, 16, 4, '#8a4630'); // ปล่องไฟ
  roof(p, x + w / 2, base - 84, Math.round(w * 0.5), w + 22, 34, roofC);
  p.rect(x - 1, base - 5, w + 2, 5, '#8d8798').rect(x - 1, base - 5, w + 2, 1, '#c3bdcc');
}
// ตัวอาคารโรงพยาบาล เปิดผนังให้เห็นข้างใน — ขอบซ้ายขวาต่อกับชิ้นถัดไปได้สนิท (โถง → ทางเดิน → ห้องตรวจ)
function hospitalShell(p: Pix, w: number, room: string, low: string, sign = false) {
  wall(p, -10, G - 100, w + 20, 100, '#f7fbff', 'tile');
  p.rect(0, G - 104, w, 5, '#3f8fc0').rect(0, G - 104, w, 2, '#8fcbe8');
  for (let x = 12; x + 16 < w; x += 32) if (!sign || Math.abs(x + 8 - w / 2) > 20) win(p, x, G - 92, 16, 13, '#c4dcec', '#a8e0d0');
  if (sign) cross(p, w / 2, G - 86);
  p.rect(0, G - 72, w, 6, '#3f8fc0').rect(0, G - 66, w, 66, room).rect(0, G - 66, w, 3, tone(room, -0.25)).rect(0, G - 24, w, 24, low).rect(0, G - 25, w, 1, tone(low, -0.25));
}
// ตู้รถไฟมองจากข้างนอก (สูงเท่าฉากในตู้ ต่อกันได้)
function coach(p: Pix, x: number, w: number) {
  p.rect(x, G - 5, w, 2, '#8d98ae').rect(x, G - 3, w, 3, '#6b4a30').rect(x, G - 93, w, 1, INK_LINE).rect(x, G - 92, w, 84, '#2f7fb0').rect(x, G - 91, w, 10, '#8fa3b8').rect(x, G - 91, w, 3, '#c5d3e2').rect(x, G - 81, w, 4, '#f4c542').rect(x, G - 77, w, 3, '#8fcbe8').rect(x, G - 34, w, 4, '#f4c542').rect(x, G - 14, w, 6, '#1f5a82').rect(x, G - 8, w, 1, INK_LINE).rect(x, G - 92, 2, 84, INK_LINE);
  for (const dx of [8, 32]) win(p, x + dx, G - 66, 14, 22, '#dfe8f2', '#d9573b');
  p.box(x + 56, G - 70, 18, 60, '#e8edf4').rect(x + 60, G - 64, 10, 22, '#9ad6f5').rect(x + 58, G - 36, 14, 1, '#9aa5b9').rect(x + 69, G - 36, 2, 6, '#f4c542');
  for (const dx of [12, 28, 50, 66]) p.ell(x + dx, G - 6, 5, 5, '#22222e').ell(x + dx, G - 6, 2, 2, '#9aa5b9');
}

// ชิ้นต่อฉาก: วางเรียงติดกันระหว่างสถานที่ ให้ฉากต่อเนื่อง
export type TileKey = 'coach' | 'loco' | 'entrance' | 'ward' | 'halt';
export const TILE_W: Record<TileKey, number> = { coach: 80, loco: 84, entrance: 90, ward: 160, halt: 170 };
const TILES: Record<TileKey, (p: Pix) => void> = {
  coach: (p) => coach(p, 0, 80),
  loco(p) {
    coach(p, 0, 80);
    p.rect(54, G - 77, 26, 69, '#2f7fb0').rect(54, G - 34, 26, 4, '#f4c542').rect(54, G - 14, 26, 6, '#1f5a82');
    win(p, 60, G - 66, 14, 18, '#dfe8f2');
    p.rect(78, G - 91, 2, 83, '#1f5a82').rect(80, G - 80, 2, 72, '#d8323f').ell(79, G - 26, 4, 4, '#fff6c8').rect(80, G - 14, 4, 6, '#3b4260');
  },
  entrance(p) {
    hospitalShell(p, 90, '#d5eef2', '#b7dfe0');
    p.rect(0, G - 104, 2, 104, INK_LINE).rect(2, G - 98, 4, 98, '#dfe8f2');
    p.rect(14, G - 60, 62, 60, '#7b8aa0');
    for (const x of [17, 47]) p.rect(x, G - 57, 26, 57, '#bfe6f7').line(x + 4, G - 14, x + 20, G - 46, '#eafaff').line(x + 5, G - 14, x + 21, G - 46, '#eafaff').rect(x + (x < 30 ? 21 : 3), G - 34, 2, 12, '#5a6688');
    p.rect(6, G - 70, 78, 8, '#1f9e68').rect(6, G - 70, 78, 2, '#62c898').rect(42, G - 70, 3, 8, '#ffffff').rect(39, G - 67, 9, 2, '#ffffff');
    pot(p, 8, G);
    pot(p, 82, G);
  },
  halt: (p) => drawHalt(p),
  ward(p) {
    hospitalShell(p, 160, '#d5eef2', '#b7dfe0');
    for (const x of [14, 108]) {
      p.box(x - 2, G - 54, 30, 54, '#8fb8c0').box(x, G - 52, 26, 52, '#e8dcc0').rect(x + 7, G - 46, 12, 14, '#9ad6f5').rect(x + 20, G - 26, 3, 3, '#8a9ab0');
      p.box(x + 5, G - 62, 16, 7, '#1f9e68').rect(x + 12, G - 61, 2, 5, '#ffffff').rect(x + 10, G - 59, 6, 1, '#ffffff');
    }
    p.box(50, G - 58, 26, 20, '#ffffff').ell(58, G - 49, 4, 4, '#ff8fa8').rect(65, G - 53, 8, 2, '#9ab0c8').rect(65, G - 48, 8, 2, '#9ab0c8');
    for (const x of [48, 66]) p.rect(x, G - 24, 16, 12, '#4d9fd0').rect(x, G - 24, 16, 2, '#93cdf0').rect(x - 1, G - 12, 18, 4, '#347aa5').rect(x + 1, G - 8, 2, 8, '#5a6688').rect(x + 12, G - 8, 2, 8, '#5a6688');
    clock(p, 93, G - 48, 5);
    pot(p, 94, G);
    pot(p, 148, G, '#4d9fd0');
  },
};
function drawHalt(p: Pix) {
  tree(p, 140, G, 22, '#3f9c45', '#ffb52e');
  p.rect(22, G - 52, 84, 52, '#f5dfae').rect(22, G - 52, 84, 4, '#c9a868');
  for (let x = 28; x < 106; x += 8) p.rect(x, G - 48, 1, 48, '#e0c48c');
  p.rect(18, G - 60, 5, 60, '#8a5a34').rect(106, G - 60, 5, 60, '#65402a');
  roof(p, 64, G - 82, 70, 124, 22, '#b23a48');
  win(p, 32, G - 42, 16, 16, '#8a4630', '#fff6e4');
  door(p, 84, G - 38, 16, 38, '#6b3e26');
  bench(p, 50, G, 30);
  // ป้ายสถานี (รูปบ้าน)
  p.rect(122, G - 40, 2, 40, '#5a6688').rect(142, G - 40, 2, 40, '#5a6688').box(117, G - 50, 32, 18, '#ffffff').rect(118, G - 49, 30, 3, '#2f7fb0').poly([[126, G - 40], [140, G - 40], [133, G - 46]], '#b23a48').rect(129, G - 40, 9, 6, '#d8a868');
  fence(p, 150, G, 20);
  flowers(p, 112, G - 2, 36);
  pot(p, 8, G);
}
export function drawTile(key: TileKey): Pix {
  const p = new Pix(TILE_W[key], SET_H);
  TILES[key](p);
  return p.outline();
}

// รถตุ๊กตุ๊ก (หันขวา) ช่องคนนั่งโปร่ง ให้วาดคนไว้ข้างหลังได้
export const TUK_W = 92;
export const TUK_H = 70;
export const TUK_RIM = 26; // ขอบตัวถังสูงจากพื้น (คนนั่งโผล่พ้นเส้นนี้)
export function drawTuktuk(): Pix {
  const p = new Pix(TUK_W, TUK_H);
  const B = TUK_H - 1;
  p.rect(5, B - 58, 3, 36, '#3b4260').rect(45, B - 58, 3, 36, '#3b4260').line(72, B - 58, 80, B - 26, '#3b4260').line(73, B - 58, 81, B - 26, '#3b4260').line(74, B - 58, 82, B - 26, '#9ad6f5');
  p.poly([[0, B - 57], [80, B - 57], [72, B - 66], [8, B - 66]], '#f4c542').rect(0, B - 59, 80, 3, '#c9384a').rect(12, B - 65, 52, 1, '#fff0b0');
  p.poly([[3, B - 9], [86, B - 9], [86, B - 18], [80, B - 26], [3, B - 26]], '#2f6db5');
  p.rect(4, B - 26, 74, 2, '#6aa5e0').rect(5, B - 18, 40, 2, '#f4c542').rect(4, B - 11, 82, 2, '#234f8a').rect(46, B - 24, 1, 13, '#234f8a').ell(84, B - 19, 3, 3, '#fff6c8').rect(3, B - 22, 2, 4, '#e0343f');
  for (const x of [18, 72]) p.ell(x, B - 8, 7, 7, '#22222e').ell(x, B - 8, 3, 3, '#b9c0d0').ell(x, B - 8, 1, 1, '#4a4a5a');
  return p.outline();
}

// ---------- สถานที่ ----------
export type SetKey = 'home' | 'neighbor' | 'school' | 'rice' | 'market' | 'taxi' | 'hospital' | 'exam' | 'football' | 'pond' | 'library' | 'station' | 'train' | 'grandma';

const SETS: Record<SetKey, (p: Pix) => void> = {
  home(p) {
    tree(p, 34, G, 26, '#3f9c45', '#ef4b3f');
    houseFull(p, 66, G, 118, '#d0503f', '#fbe6bf', 'wood');
    win(p, 78, G - 36, 18, 16, '#ffffff', '#f08aa8');
    flowers(p, 76, G - 12, 24);
    door(p, 142, G - 36, 18, 36, '#8a4f2a');
    p.rect(136, G - 4, 30, 4, '#b9b2c4');
    win(p, 169, G - 34, 10, 14, '#ffffff', '#f08aa8');
    p.ell(125, G - 66, 7, 7, INK_LINE).ell(125, G - 66, 6, 6, '#ffffff').ell(125, G - 66, 4, 4, '#9ad6f5').rect(125, G - 71, 1, 11, '#ffffff').rect(120, G - 66, 11, 1, '#ffffff');
    p.rect(198, G - 20, 3, 20, '#8a5a34').box(192, G - 28, 15, 10, '#d0503f').rect(194, G - 25, 8, 2, '#ffd75e');
    fence(p, 2, G, 56);
    fence(p, 208, G, 31);
    flowers(p, 60, G - 2, 40);
    flowers(p, 170, G - 2, 24);
    bush(p, 222, G - 2, 8, '#3f9c45', '#ff8fb0');
  },
  neighbor(p) {
    houseFull(p, 12, G, 88, '#3a7fb0', '#f7dfe0', 'plaster');
    win(p, 24, G - 36, 16, 16, '#ffffff', '#6aa5e0');
    door(p, 58, G - 36, 18, 36, '#6b4a8a');
    tree(p, 214, G - 8, 20, '#55a630', '#ffb52e');
    fence(p, 104, G - 8, 130, '#d9a868');
    // หุ่นไล่กา
    p.rect(168, G - 56, 3, 48, '#8a5a34').rect(153, G - 44, 33, 3, '#8a5a34').poly([[160, G - 46], [179, G - 46], [183, G - 22], [156, G - 22]], '#d8743a').rect(164, G - 38, 4, 4, '#ffd23e');
    p.ell(169, G - 53, 6, 6, '#f3d3a0').rect(166, G - 54, 2, 2, INK_LINE).rect(171, G - 54, 2, 2, INK_LINE).rect(167, G - 50, 5, 1, '#a3483f').poly([[158, G - 57], [181, G - 57], [174, G - 67], [165, G - 67]], '#dcae62');
    // แปลงผัก
    p.rect(140, G - 10, 96, 10, '#7a4f30').rect(140, G - 10, 96, 2, '#9a6a42');
    for (let i = 0; i < 6; i++) {
      const x = 148 + i * 15;
      leafBall(p, x, G - 12, 5, i % 2 ? '#62b845' : '#8fd05a', seeded(i));
      if (i % 2) p.ell(x + 2, G - 11, 2, 2, '#ef4b3f');
    }
    flowers(p, 100, G - 2, 38);
  },
  school(p) {
    tree(p, 22, G, 18, '#3f9c45');
    wall(p, 20, G - 74, 200, 74, '#fdeec2');
    roof(p, 120, G - 98, 170, 220, 22, '#d8743a');
    wall(p, 98, G - 92, 44, 92, '#fff6dc');
    roof(p, 120, G - 110, 8, 58, 18, '#c9562f');
    clock(p, 120, G - 78, 7);
    for (const y of [64, 34]) for (const x of [28, 52, 76, 148, 172, 196]) win(p, x, G - y, 14, 16, '#ffffff');
    p.rect(20, G - 43, 78, 3, '#d8a868').rect(142, G - 43, 78, 3, '#d8a868');
    p.rect(96, G - 46, 48, 4, '#d8743a').rect(106, G - 40, 28, 40, '#5a3826').rect(108, G - 38, 11, 38, '#9a6a42').rect(121, G - 38, 11, 38, '#8a5a34');
    // เสาธงชาติ
    p.box(205, G - 101, 4, 101, '#dfe6f0').box(184, G - 100, 22, 14, '#ffffff');
    ['#e0343f', '#ffffff', '#2b3f8c', '#2b3f8c', '#ffffff', '#e0343f'].forEach((c, i) => p.rect(185, G - 99 + i * 2, 20, 2, c));
    for (const x of [30, 66, 160, 204]) bush(p, x, G - 2, 6, '#4aa84f');
    flowers(p, 40, G - 2, 18);
    flowers(p, 172, G - 2, 22);
  },
  rice(p) {
    wall(p, 18, G - 100, 204, 100, '#f3c880', 'brick');
    for (const x of [34, 74, 112, 150, 190]) win(p, x, G - 92, 16, 14, '#8a4630', '#fff6e4');
    p.rect(14, G - 102, 212, 5, '#8a4630');
    p.rect(26, G - 52, 188, 52, '#6b4338').rect(26, G - 52, 188, 4, '#432822');
    for (let i = 0; i < 2; i++) {
      p.rect(64, G - 36 + i * 10, 36, 2, '#b5804a');
      for (let k = 0; k < 4; k++) p.ell(68 + k * 9, G - 39 + i * 10, 2.5, 2, ['#f7f7fb', '#9ad6f5', '#ef8a4b'][(k + i) % 3]);
    }
    awning(p, 14, G - 68, 212, 18, '#d9433b', '#fff6e4');
    // เคาน์เตอร์ หม้อหุงข้าว จานข้าว
    p.box(30, G - 20, 72, 20, '#c98d4b').rect(31, G - 19, 70, 3, '#e8bc80').rect(34, G - 12, 64, 2, '#8a5a34');
    p.box(36, G - 34, 22, 14, '#b9c3d4').rect(38, G - 32, 5, 10, '#e6edf7').rect(34, G - 36, 26, 3, '#8d98ae').ell(47, G - 38, 2, 1, '#3b4260');
    p.ell(84, G - 22, 10, 3, '#ffffff').ell(84, G - 25, 7, 3, '#fff8ea').ell(81, G - 27, 2, 1, '#ffd23e');
    for (const x of [152, 190]) {
      p.rect(x + 8, G - 14, 3, 14, '#8a5a34').rect(x - 4, G - 17, 28, 4, '#d8743a').rect(x - 4, G - 17, 28, 1, '#f5a468');
      p.rect(x - 9, G - 9, 9, 3, '#3a7fb0').rect(x - 6, G - 6, 2, 6, '#234f8a').ell(x + 6, G - 20, 4, 2, '#ffffff').ell(x + 6, G - 21, 2, 1, '#ef8a4b');
    }
    for (const x of [36, 148, 206]) p.rect(x, G - 50, 1, 5, INK_LINE).ell(x, G - 40, 4, 5, '#e0343f').rect(x - 2, G - 44, 2, 8, '#ff7a66').rect(x - 2, G - 34, 5, 2, '#f4c542');
    pot(p, 225, G);
    pot(p, 12, G);
  },
  market(p) {
    p.rect(4, G - 72, 232, 72, '#8a6a7a');
    for (let i = 0; i < 12; i++) p.rect(10 + i * 19, G - 62, 12, 40, i % 2 ? '#7a5a6e' : '#96788a');
    p.tint(4, G - 72, 232, 14, -0.35);
    for (const x of [8, 84, 152, 228]) p.rect(x, G - 84, 5, 84, '#7b8aa0').rect(x, G - 84, 2, 84, '#aebacb');
    roof(p, 120, G - 106, 190, 238, 28, '#2f9a86');
    for (let i = 0; i < 12; i++) {
      const x = 18 + i * 18;
      p.rect(x, G - 74, 1, 4, INK_LINE).ell(x, G - 68, 2, 2, '#ffe9a0').poly([[x + 5, G - 74], [x + 13, G - 74], [x + 9, G - 66]], ['#ef4b6a', '#ffd23e', '#4d9fd0'][i % 3]);
    }
    stall(p, 14, G, 66, '#e0453f', '#ef4b3f', '#ffb52e');
    stall(p, 160, G, 66, '#3a8fd0', '#7bc043', '#c77dff');
    crate(p, 84, G, 18, '#ffd23e');
    crate(p, 140, G, 18, '#ef4b3f');
  },
  taxi(p) {
    wall(p, 4, G - 92, 82, 92, '#c9dff0', 'brick');
    p.rect(1, G - 94, 88, 5, '#5a7fa8');
    for (const x of [14, 38, 62]) win(p, x, G - 84, 14, 14, '#ffffff', '#f4c542');
    stall(p, 12, G, 62, '#f28c48', '#ef4b3f', '#7bc043');
    // ศาลารอรถ
    p.rect(97, G - 58, 45, 40, '#bfe6f7').line(104, G - 24, 126, G - 56, '#eafaff').line(105, G - 24, 127, G - 56, '#eafaff').rect(94, G - 64, 3, 64, '#5a6688').rect(142, G - 64, 3, 64, '#5a6688').rect(88, G - 70, 64, 6, '#2f6db5').rect(88, G - 70, 64, 2, '#6aa5e0');
    bench(p, 102, G, 36);
    p.rect(157, G - 60, 2, 60, '#5a6688').ell(158, G - 64, 8, 8, INK_LINE).ell(158, G - 64, 7, 7, '#f4c542').rect(154, G - 67, 9, 5, '#2b3f8c').rect(155, G - 62, 2, 2, INK_LINE).rect(160, G - 62, 2, 2, INK_LINE);
  },
  hospital(p) {
    hospitalShell(p, SET_W, '#d5eef2', '#b7dfe0', true);
    p.box(24, G - 60, 44, 24, '#ffffff').ell(34, G - 48, 5, 5, '#ff8fa8').rect(43, G - 54, 20, 2, '#9ab0c8').rect(43, G - 49, 16, 2, '#9ab0c8').rect(43, G - 44, 12, 2, '#9ab0c8');
    p.box(22, G - 26, 74, 26, '#4fb0a0').rect(20, G - 28, 78, 4, '#e6f7f4').rect(28, G - 18, 60, 2, '#8fd8cc').rect(28, G - 10, 60, 2, '#8fd8cc');
    p.box(74, G - 43, 18, 13, '#3b4260').rect(76, G - 41, 14, 9, '#8fe0f5').rect(81, G - 30, 4, 2, '#3b4260').ell(34, G - 31, 4, 3, '#ffffff').rect(34, G - 36, 1, 3, '#3f9c45').ell(34, G - 37, 2, 1, '#ef4b6a');
    clock(p, 158, G - 52, 6);
    for (let i = 0; i < 3; i++) {
      const x = 150 + i * 20;
      p.rect(x, G - 24, 16, 12, '#4d9fd0').rect(x, G - 24, 16, 2, '#93cdf0').rect(x - 2, G - 12, 19, 4, '#347aa5').rect(x + 1, G - 8, 2, 8, '#5a6688').rect(x + 12, G - 8, 2, 8, '#5a6688');
    }
    pot(p, 217, G);
    p.box(178, G - 60, 34, 24, '#ffe9a0').ell(188, G - 50, 4, 4, '#62b845').ell(199, G - 48, 5, 5, '#ef4b3f').rect(181, G - 41, 28, 1, '#c98d4b');
  },
  exam(p) {
    hospitalShell(p, SET_W, '#e6f3df', '#c9e2c4', true);
    // ผนังกั้นห้องตรวจ + ขอบอาคารด้านขวา
    p.rect(0, G - 66, 8, 66, '#8fb8a0').rect(0, G - 66, 2, 66, '#c4e0cc').rect(8, G - 66, 1, 66, INK_LINE).rect(230, G - 104, 8, 104, '#dfe8f2').rect(238, G - 104, 2, 104, INK_LINE);
    // แผ่นวัดสายตา
    p.box(26, G - 60, 28, 36, '#ffffff');
    [[1, 8], [2, 6], [3, 4], [4, 3]].forEach(([n, s], r) => {
      const total = n * s + (n - 1) * 2, y = G - 57 + [0, 11, 20, 27][r];
      for (let i = 0; i < n; i++) p.rect(40 - Math.floor(total / 2) + i * (s + 2), y, s, s, '#2b2b3a').rect(41 - Math.floor(total / 2) + i * (s + 2), y + 1, s - 1, Math.max(1, s - 2), '#ffffff');
    });
    // ตู้ยา
    p.box(62, G - 60, 36, 60, '#dfe8f2').rect(64, G - 58, 32, 56, '#c2e6f2');
    for (const y of [44, 30, 16, 3]) {
      p.rect(64, G - y, 32, 1, '#8a9ab0');
      for (let i = 0; i < 6; i++) p.rect(66 + i * 5, G - y - 6, 3, 6, ['#ef4b6a', '#4d9fd0', '#ffb52e', '#62b845'][(i + y) % 4]).rect(66 + i * 5, G - y - 7, 3, 1, '#ffffff');
    }
    p.rect(79, G - 58, 1, 56, '#8a9ab0');
    // เตียง ม่าน สายน้ำเกลือ จอวัดชีพจร
    p.rect(150, G - 64, 74, 2, '#8a9ab0');
    for (let x = 200; x < 224; x++) p.rect(x, G - 62, 1, 48, x % 6 < 3 ? '#8fd8cc' : '#6fc0b4');
    p.box(162, G - 56, 28, 20, '#16324a').line(165, G - 46, 170, G - 46, '#6ff0a8').line(170, G - 46, 173, G - 52, '#6ff0a8').line(173, G - 52, 176, G - 41, '#6ff0a8').line(176, G - 41, 178, G - 46, '#6ff0a8').line(178, G - 46, 186, G - 46, '#6ff0a8');
    p.rect(152, G - 8, 3, 8, '#5a6688').rect(216, G - 8, 3, 8, '#5a6688').box(148, G - 20, 76, 12, '#e6edf7').rect(149, G - 22, 74, 6, '#6fb9e8').rect(149, G - 22, 74, 2, '#a8dcf5').ell(159, G - 25, 8, 3, '#ffffff').rect(146, G - 34, 3, 30, '#8a9ab0');
    p.rect(142, G - 58, 1, 56, '#8a9ab0').box(138, G - 60, 9, 14, '#c8f0ff');
  },
  football(p) {
    tree(p, 34, G, 28, '#3f9c45');
    tree(p, 206, G, 28, '#55a630');
    tree(p, 92, G, 18, '#2f8a5a');
    // กระดานลื่น
    p.rect(40, G - 44, 3, 44, '#e0343f').rect(58, G - 44, 3, 44, '#e0343f');
    for (let y = 6; y < 44; y += 7) p.rect(43, G - y, 15, 2, '#ffd23e');
    p.rect(38, G - 46, 26, 4, '#4d9fd0');
    for (let i = 0; i < 38; i++) p.rect(62 + i, G - 44 + i, 2, 6, '#ffb52e').px(62 + i, G - 44 + i, '#ffe08a');
    // ประตูฟุตบอล
    p.rect(150, G - 40, 60, 40, '#4c9a55');
    for (let i = 0; i < 60; i += 4) p.line(150 + i, G - 40, 150 + i, G - 1, '#dfe6ee');
    for (let j = 2; j < 40; j += 4) p.line(150, G - j, 210, G - j, '#dfe6ee');
    p.rect(147, G - 43, 4, 43, '#ffffff').rect(209, G - 43, 4, 43, '#ffffff').rect(147, G - 43, 66, 4, '#ffffff').rect(147, G - 40, 66, 1, '#9aa8bc').rect(150, G - 40, 1, 40, '#9aa8bc');
    bush(p, 122, G - 2, 8, '#4aa84f', '#ff8fb0');
    flowers(p, 2, G - 2, 34);
    flowers(p, 214, G - 2, 24);
  },
  pond(p) {
    tree(p, 32, G, 26, '#2f8a5a');
    tree(p, 210, G, 24, '#3f9c45', '#ff8fb0');
    tree(p, 188, G, 20, '#55a630');
    p.ell(62, G - 9, 44, 8, '#9a8a6a').ell(62, G - 9, 41, 7, '#3a7fb0').ell(62, G - 9, 39, 5, '#4fa8d8').ell(58, G - 11, 28, 2, '#86d0f0');
    p.rect(40, G - 6, 10, 1, '#dff6ff').rect(72, G - 7, 12, 1, '#dff6ff').ell(86, G - 9, 5, 2, '#3f9c45').ell(88, G - 11, 2, 1, '#ff8fb0').ell(34, G - 7, 4, 1, '#3f9c45');
    p.ell(58, G - 14, 6, 3, '#ffffff').ell(63, G - 19, 2.5, 2.5, '#ffffff').rect(66, G - 19, 3, 1, '#f28c48').px(64, G - 20, INK_LINE);
    bench(p, 150, G, 34);
    lamp(p, 142, G, 54);
    bush(p, 116, G - 2, 7, '#4aa84f');
    flowers(p, 188, G - 2, 34);
  },
  library(p) {
    wall(p, 12, G - 76, 216, 76, '#efe4d2', 'brick');
    roof(p, 120, G - 110, 10, 230, 32, '#7f5a9a');
    p.box(109, G - 98, 22, 16, '#fff6df').rect(112, G - 95, 7, 10, '#c9384a').rect(121, G - 95, 7, 10, '#3a6fb8');
    p.rect(22, G - 68, 196, 68, '#f6dfb0').rect(22, G - 68, 196, 4, '#c49a68');
    shelf(p, 26, G - 63, 46, 63);
    shelf(p, 168, G - 63, 46, 63);
    shelf(p, 76, G - 63, 26, 48);
    win(p, 143, G - 56, 16, 24, '#a06c44', '#7f5a9a');
    p.box(76, G - 16, 26, 16, '#9a6038').rect(74, G - 18, 30, 4, '#c98d4b').rect(80, G - 22, 12, 4, '#c9384a').rect(82, G - 25, 9, 3, '#3a6fb8');
    p.ell(152, G - 22, 6, 6, '#4d9fd0').ell(150, G - 24, 2, 2, '#62b845').ell(154, G - 20, 2, 2, '#62b845').rect(151, G - 15, 3, 3, '#8a5a34').box(140, G - 12, 24, 12, '#9a6038').rect(139, G - 13, 26, 3, '#c98d4b');
    for (const x of [14, 218]) p.rect(x, G - 74, 8, 74, '#fff8ea').rect(x + 5, G - 74, 3, 74, '#cbb99a').rect(x - 2, G - 76, 12, 4, '#fff8ea').rect(x - 2, G - 4, 12, 4, '#cbb99a');
  },
  station(p) {
    wall(p, 16, G - 70, 124, 70, '#f5dfae', 'plank');
    roof(p, 78, G - 94, 90, 146, 24, '#b23a48');
    wall(p, 62, G - 92, 32, 22, '#fff2cc');
    roof(p, 78, G - 108, 4, 44, 16, '#b23a48');
    clock(p, 78, G - 82, 6);
    win(p, 26, G - 50, 18, 18, '#8a4630');
    win(p, 116, G - 50, 16, 18, '#8a4630');
    door(p, 56, G - 42, 20, 42, '#6b3e26');
    p.box(84, G - 46, 24, 22, '#3b2a34').rect(86, G - 44, 20, 14, '#ffe9a0').rect(82, G - 26, 28, 4, '#c98d4b');
    bench(p, 20, G, 30);
    // ขบวนรถจอดที่ชานชาลา
    coach(p, 160, 80);
    p.rect(148, G - 66, 3, 66, '#3b4260').box(143, G - 80, 13, 22, '#22222e').ell(149, G - 75, 3, 3, '#5a2a2a').ell(149, G - 66, 3, 3, '#4cf08a');
    pot(p, 138, G);
  },
  train(p) {
    p.box(0, G - 92, 240, 92, '#2f7fb0').rect(1, G - 91, 238, 10, '#8fa3b8').rect(1, G - 91, 238, 3, '#c5d3e2').rect(1, G - 81, 238, 4, '#f4c542');
    p.rect(4, G - 76, 232, 76, '#f3e6c8').rect(4, G - 76, 232, 4, '#b9a682').rect(4, G - 26, 232, 26, '#c9945a').rect(4, G - 27, 232, 2, '#8a5a34');
    for (let x = 8; x < 236; x += 6) p.rect(x, G - 24, 1, 24, '#b07c46');
    for (const x of [16, 72, 128, 184]) {
      // กระจกโปร่ง เห็นวิวข้างนอกเลื่อนผ่านตอนรถไฟวิ่ง
      p.box(x - 2, G - 68, 44, 34, '#8a9ab0').rect(x, G - 66, 40, 30, null);
      p.rect(x + 20, G - 66, 1, 30, '#8a9ab0').rect(x, G - 66, 5, 18, '#d9573b').rect(x + 35, G - 66, 5, 18, '#d9573b').rect(x - 2, G - 69, 44, 3, '#a83a2a');
    }
    for (const x of [10, 60, 152, 202]) p.box(x + 8, G - 15, 24, 8, '#2f9a86').rect(x + 9, G - 14, 22, 2, '#62c8b4').box(x, G - 34, 10, 34, '#2f9a86').rect(x + 1, G - 33, 3, 32, '#62c8b4').rect(x + 26, G - 7, 3, 7, '#3b4260');
    for (let x = 16; x < 232; x += 20) p.rect(x, G - 75, 1, 4, '#6b5a4a').rect(x - 2, G - 72, 5, 3, '#8a7a5a');
  },
  grandma(p) {
    palm(p, 18, G - 1, 74);
    tree(p, 211, G, 24, '#3f9c45', '#ffb52e');
    // ใต้ถุนบ้านไม้ยกพื้น
    p.rect(56, G - 30, 132, 30, '#4a3428').dither(56, G - 30, 132, 30, '#5c4434');
    for (const x of [58, 92, 138, 182]) p.rect(x, G - 32, 6, 32, '#8a5a34').rect(x, G - 32, 2, 32, '#b07c4c');
    p.box(66, G - 12, 24, 12, '#8a5a34').rect(64, G - 14, 28, 3, '#c98d4b');
    wall(p, 56, G - 68, 132, 38, '#b87a48', 'plank');
    p.rect(50, G - 32, 144, 5, '#8a5a34').rect(50, G - 32, 144, 2, '#d8a86c');
    win(p, 68, G - 56, 18, 16, '#6b4428', '#f3d3a0');
    door(p, 112, G - 58, 18, 26, '#6b3e26');
    win(p, 160, G - 56, 18, 16, '#6b4428', '#f3d3a0');
    roof(p, 122, G - 106, 14, 160, 36, '#8f4a32');
    for (const s of [-1, 1]) p.line(122 + s * 7, G - 107, 122 + s * 80, G - 70, '#f4c542').line(122 + s * 7, G - 106, 122 + s * 80, G - 69, '#c98d20').line(122 + s * 80, G - 70, 122 + s * 85, G - 77, '#f4c542');
    for (let i = 0; i < 7; i++) p.rect(142 + i * 5, G - 28 + i * 4, 12, 3, '#c98d4b').rect(142 + i * 5, G - 25 + i * 4, 12, 1, '#6b4428');
    p.ell(204, G - 9, 9, 8, '#7a4a3a').ell(201, G - 11, 4, 5, '#a86a50').rect(197, G - 18, 15, 3, '#5a3428'); // โอ่งน้ำ
    flowers(p, 26, G - 2, 26);
    bush(p, 48, G - 2, 6, '#4aa84f', '#ffd23e');
  },
};

export function drawSet(key: SetKey): Pix {
  const p = new Pix(SET_W, SET_H);
  SETS[key](p);
  return p.outline();
}

// พื้นทางเดินหน้าสถานที่
export type FloorKey = 'dirt' | 'pave' | 'tile' | 'wood' | 'platform' | 'rail';
export const SET_FLOOR: Record<SetKey, FloorKey> = {
  home: 'dirt', neighbor: 'dirt', school: 'pave', rice: 'pave', market: 'pave', taxi: 'pave', hospital: 'tile', exam: 'tile',
  football: 'dirt', pond: 'dirt', library: 'wood', station: 'platform', train: 'wood', grandma: 'dirt',
};

// ---------- ของประกอบระหว่างทาง ----------
export type PropKey = 'tree' | 'palm' | 'bush' | 'flowers' | 'fence' | 'lamp' | 'shop' | 'house' | 'stall' | 'bench' | 'pole' | 'field' | 'sign' | 'buffalo';
const PROPS: Record<PropKey, { w: number; h: number; draw: (p: Pix, v: number) => void }> = {
  tree: { w: 76, h: 92, draw: (p, v) => tree(p, 37, 92, 24 + v * 2, ['#3f9c45', '#55a630', '#2f8a5a'][v], [undefined, '#ffb52e', '#ef4b3f'][v]) },
  palm: { w: 60, h: 106, draw: (p, v) => palm(p, 24, 105, 66 + v * 8) },
  bush: { w: 46, h: 26, draw: (p, v) => bush(p, 23, 24, 7 + v, ['#3f9c45', '#62b845', '#2f8a5a'][v], ['#ff8fb0', '#ffffff', '#ffd23e'][v]) },
  flowers: { w: 48, h: 16, draw: (p, v) => flowers(p, 2, 13, 44, [['#ef4b6a', '#ffd23e'], ['#c77dff', '#ffffff'], ['#ff8fb0', '#ffb52e']][v]) },
  fence: { w: 60, h: 18, draw: (p, v) => fence(p, 2, 18, 56, ['#f4efe2', '#d9a868', '#b5804a'][v]) },
  lamp: { w: 16, h: 72, draw: (p) => lamp(p, 8, 72) },
  bench: { w: 36, h: 22, draw: (p) => bench(p, 2, 22) },
  pole: {
    w: 30, h: 100,
    draw: (p) => {
      p.rect(13, 4, 4, 96, '#8a6a4a').rect(13, 4, 1, 96, '#b5926a').rect(2, 12, 26, 3, '#6b4a30').rect(5, 22, 20, 3, '#6b4a30');
      for (const x of [3, 13, 25]) p.rect(x, 8, 3, 4, '#dfe8f2');
    },
  },
  field: {
    w: 84, h: 18,
    draw: (p, v) => {
      p.rect(1, 4, 82, 14, v ? '#6ab84a' : '#d0b848').rect(1, 14, 82, 4, '#79bfd8').rect(1, 14, 82, 1, '#c4ecf7');
      for (let r = 2; r >= 0; r--) for (let x = 3 + (r % 2) * 3; x < 78; x += 6) {
        const y = 16 - r * 4, a = v ? '#8fd05a' : '#e8d05a', b = v ? '#4fa83f' : '#c0a030';
        p.line(x + 2, y, x, y - 5, a).line(x + 2, y, x + 4, y - 5, b).line(x + 2, y, x + 2, y - 6, a);
      }
    },
  },
  stall: { w: 76, h: 64, draw: (p, v) => stall(p, 6, 64, 62, ['#e0453f', '#2f9a86', '#f28c48'][v], ['#ef4b3f', '#ffd23e', '#7bc043'][v], ['#7bc043', '#c77dff', '#ffb52e'][v]) },
  sign: { w: 36, h: 40, draw: (p) => p.rect(15, 10, 4, 30, '#8a5a34').poly([[2, 4], [26, 4], [33, 10], [26, 17], [2, 17]], '#d8a868').rect(3, 5, 22, 1, '#f5d4a0').rect(6, 9, 14, 3, '#6b4428').rect(20, 7, 2, 7, '#6b4428').rect(22, 9, 2, 3, '#6b4428') },
  buffalo: {
    w: 54, h: 34,
    draw: (p) => {
      const c = '#6a6678';
      for (const x of [14, 19, 34, 40]) p.rect(x, 20, 4, 13, tone(c, -0.2));
      p.ell(28, 17, 17, 7, c).ell(26, 13, 12, 2, tone(c, 0.25)).ell(9, 18, 6, 5, c).rect(3, 20, 5, 3, '#9a96a8').rect(8, 16, 2, 2, INK_LINE);
      p.line(10, 12, 18, 6, '#e8e0cc').line(10, 13, 18, 7, '#cbbfa8').line(6, 12, 1, 6, '#e8e0cc').line(45, 15, 48, 26, c);
    },
  },
  shop: {
    w: 88, h: 104,
    draw: (p, v) => {
      const c = ['#f3c880', '#d8b8e0', '#a8d8d0'][v], a = ['#d9433b', '#3a6fb8', '#e08a30'][v];
      wall(p, 4, 6, 78, 98, c, v === 1 ? 'plaster' : 'brick');
      p.rect(1, 3, 84, 5, tone(c, -0.4));
      for (const x of [12, 35, 58]) win(p, x, 15, 15, 15, '#ffffff', a);
      p.rect(10, 60, 44, 44, '#54384a').rect(12, 66, 40, 24, '#ffe2a0');
      for (let i = 0; i < 4; i++) p.rect(15 + i * 9, 82 - (i % 2) * 5, 6, 8 + (i % 2) * 5, ['#ef4b6a', '#4d9fd0', '#62b845', '#c77dff'][(i + v) % 4]);
      door(p, 61, 66, 16, 38, tone(a, -0.3));
      p.box(20, 37, 46, 10, a).rect(25, 40, 36, 3, '#ffffff');
      for (let x = 28; x < 60; x += 6) p.rect(x, 40, 1, 3, a);
      awning(p, 2, 48, 82, 15, a, '#fff6e4');
    },
  },
  house: {
    w: 116, h: 104,
    draw: (p, v) => {
      houseFull(p, 14, 104, 86, ['#3a7fb0', '#6a9a4e', '#8a6ab0'][v], ['#fdeec2', '#fbe0e4', '#e2f2ee'][v], v ? 'plaster' : 'wood');
      win(p, 24, 68, 16, 16, '#ffffff', '#f08aa8');
      door(p, 54, 68, 17, 36, '#8a4f2a');
      win(p, 81, 70, 12, 14, '#ffffff', '#f08aa8');
      flowers(p, 18, 101, 30);
    },
  },
};
export const propWidth = (k: PropKey) => PROPS[k].w;
export function drawProp(key: PropKey, variant: number): Pix {
  const spec = PROPS[key];
  const p = new Pix(spec.w, spec.h);
  spec.draw(p, variant);
  return p.outline();
}

// ---------- พื้น (ต่อกันทุก 64 พิกเซล) : หญ้าหลัง 16 + ทางเดิน 18 + หญ้าหน้า 12 = สูง 46 ----------
export const GROUND_W = 64;
export const GROUND_H = 46;
export const PATH_TOP = 30; // ขอบบนทางเดิน วัดจากขอบล่าง
export function drawGround(floor: FloorKey): Pix {
  const p = new Pix(GROUND_W, GROUND_H);
  const rand = seeded(floor.length * 99);
  p.rect(0, 0, 64, 46, '#63b04a').rect(0, 0, 64, 2, '#8fd05a').dither(0, 2, 64, 3, '#8fd05a').dither(0, 11, 64, 5, '#4f9a42');
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(rand() * 60), y = 4 + Math.floor(rand() * 9);
    p.px(x, y, '#3f8a3a').px(x + 2, y, '#3f8a3a').px(x + 1, y + 1, '#3f8a3a');
  }
  const c = { dirt: '#dcb778', pave: '#c3bccb', tile: '#dcebf0', wood: '#c08a54', platform: '#b7b0a8', rail: '#9a8f88' }[floor];
  const d = tone(c, -0.2), l = tone(c, 0.35);
  p.rect(0, 16, 64, 18, c).rect(0, 16, 64, 1, tone(c, -0.5)).rect(0, 17, 64, 1, l);
  if (floor === 'dirt') {
    for (let i = 0; i < 22; i++) {
      const x = Math.floor(rand() * 62), y = 19 + Math.floor(rand() * 12);
      p.rect(x, y, 2, 1, d).px(x, y - 1, l);
    }
    for (let x = 0; x < 64; x += 3) p.rect(x, 15 + (x % 2), 1, 2, '#3f8a3a');
  } else if (floor === 'rail') {
    for (let i = 0; i < 60; i++) p.px(Math.floor(rand() * 64), 18 + Math.floor(rand() * 14), i % 2 ? d : l);
    for (let x = 2; x < 64; x += 8) p.rect(x, 19, 4, 13, '#6b4a30');
    for (const y of [21, 28]) p.rect(0, y, 64, 2, '#c5ccd8').rect(0, y + 2, 64, 1, '#5a6272');
  } else if (floor === 'wood') {
    for (let y = 21; y < 34; y += 5) {
      p.rect(0, y, 64, 1, d);
      for (let x = (y * 7) % 32; x < 64; x += 32) p.rect(x, y - 4, 1, 4, d);
    }
  } else if (floor === 'tile') {
    for (let y = 18; y < 32; y++) for (let x = 0; x < 64; x++) if ((Math.floor(x / 8) + Math.floor((y - 18) / 5)) % 2) p.px(x, y, '#b9d6e0');
  } else {
    for (let j = 0; j < 3; j++) {
      p.rect(0, 22 + j * 5, 64, 1, d);
      for (let x = (j % 2) * 8; x < 64; x += 16) p.rect(x, 18 + j * 5, 1, 4, d).rect(x + 1, 18 + j * 5, 1, 4, l);
    }
    if (floor === 'platform') p.rect(0, 28, 64, 3, '#f4c542').dither(0, 28, 64, 3, '#d8a020');
  }
  if (floor === 'wood' || floor === 'tile') {
    // ในอาคาร/ในตู้รถไฟ: ขอบหน้าเป็นพื้นต่อ ไม่ใช่หญ้า
    p.rect(0, 32, 64, 2, d).rect(0, 34, 64, 12, tone(c, -0.3)).rect(0, 34, 64, 1, tone(c, -0.6)).rect(0, 35, 64, 1, c);
    for (let x = 0; x < 64; x += 16) p.rect(x, 36, 1, 10, tone(c, -0.45));
    return p;
  }
  p.rect(0, 32, 64, 2, tone(c, -0.35)).rect(0, 34, 64, 12, '#4f9a42').rect(0, 34, 64, 1, '#2f6a34').rect(0, 35, 64, 2, '#79c455').dither(0, 37, 64, 2, '#79c455').dither(0, 42, 64, 4, '#3c7f3a');
  for (let i = 0; i < 12; i++) {
    const x = Math.floor(rand() * 60), y = 38 + Math.floor(rand() * 6);
    p.px(x, y, '#8fd05a').px(x + 2, y, '#8fd05a').px(x + 1, y + 1, '#8fd05a');
  }
  return p;
}

// ---------- ชั้นไกล (ต่อกันเป็นแถบยาว) ----------
export const FAR_W = 320;
export function drawMountains(c: string): Pix {
  const p = new Pix(FAR_W, 64);
  const peaks = [[30, 44, 60], [110, 58, 80], [190, 40, 56], [265, 54, 76], [350, 44, 60], [-55, 54, 76]];
  for (const [cx, h, half] of peaks) for (let y = 0; y < h; y++) {
    const w = Math.round((half * y) / h) + ((y * 5) % 3);
    for (let i = -w; i <= w; i++) {
      const ridge = Math.round(Math.sin(y * 0.5) * 3) + y * 0.15;
      p.px(cx + i, 64 - h + y, i > ridge ? tone(c, -0.14) : y < 10 ? tone(c, 0.45) : tone(c, 0.1));
    }
  }
  return p.dither(0, 46, FAR_W, 18, tone(c, 0.3));
}
export function drawHills(c: string): Pix {
  const p = new Pix(FAR_W, 46);
  const rand = seeded(5);
  const height = (x: number) => 20 + 7 * Math.sin((x / FAR_W) * Math.PI * 6) + 3 * Math.sin((x / FAR_W) * Math.PI * 14);
  for (let x = 0; x < FAR_W; x++) {
    const h = Math.round(height(x));
    p.rect(x, 46 - h, 1, h, c).rect(x, 46 - h, 1, 2, tone(c, 0.3));
  }
  p.dither(0, 34, FAR_W, 12, tone(c, 0.2));
  for (let i = 0; i < 30; i++) {
    const x = Math.round(10 + rand() * (FAR_W - 20)), y = Math.round(46 - height(x) + 4), r = 4 + Math.floor(rand() * 4);
    p.rect(x, y, 1, 6, tone(c, -0.5)).ell(x, y - 2, r, r, tone(c, -0.32)).ell(x - 1, y - 3, r - 2, r - 2, tone(c, -0.16));
  }
  return p;
}
export function drawCloud(v: number): Pix {
  const p = new Pix(60, 24);
  const blobs = v ? [[14, 15, 10, 6], [28, 10, 12, 8], [44, 15, 11, 6]] : [[18, 13, 12, 7], [36, 14, 14, 6]];
  blobs.forEach(([x, y, a, b]) => p.ell(x, y + 2, a, b, '#c4d8f0'));
  blobs.forEach(([x, y, a, b]) => p.ell(x, y, a, b, '#ffffff'));
  return p.dither(4, 16, 54, 3, '#dfeaf8');
}
export function drawSun(c: string): Pix {
  return new Pix(34, 34).ell(16, 16, 13, 13, mix(c, '#ffffff', 0.1)).ell(15, 15, 11, 11, mix(c, '#ffffff', 0.4)).ell(14, 14, 7, 7, mix(c, '#ffffff', 0.7));
}
