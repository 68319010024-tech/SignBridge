// ตัวละคร 16bit ของมินิเกม: วาดจากสัดส่วน + ทรงผม/หมวก + ชุด + ของที่ถือ แล้วตัดเส้นขอบ มีแสงเงา
// ทุกคนวาดหันขวา (คนที่เจอจะถูกกลับด้านให้หันมาหาตัวเอก) กระดาษ 44×58 เท้าอยู่ที่ y = FOOT, กึ่งกลางตัว x = CX
import { INK_LINE, Pix, tone } from './pixelKit';

export const CHAR_W = 44;
export const CHAR_H = 58;
export const CX = 20;
export const FOOT = 55;

export type CharKey =
  | 'heroBoy' | 'heroGirl'
  | 'mom' | 'neighborUncle' | 'teacher'
  | 'friendGirl' | 'riceUncle' | 'vendorAunt'
  | 'driver' | 'nurse' | 'doctor'
  | 'ballKid' | 'dogUncle' | 'librarian'
  | 'stationMaster' | 'trainVendor' | 'grandma';

type Hair = 'short' | 'spiky' | 'bald' | 'bun' | 'long' | 'pony' | 'pigtails' | 'bob';
type Hat = 'cap' | 'peak' | 'nurse' | 'ngob' | 'band';
type Spec = {
  kid?: boolean; skin: string; hair: Hair; hairC: string; hat?: Hat; hatC?: string;
  top: string; long?: boolean; // แขนยาว
  bottom: string; wear: 'pants' | 'shorts' | 'skirt' | 'dress' | 'sarong'; shoe: string;
  extra: string[];
};

const LIGHT = '#f6c99a', TAN = '#e0a570', DEEP = '#b9784a';
const CHARS: Record<CharKey, Spec> = {
  heroBoy: { kid: true, skin: LIGHT, hair: 'spiky', hairC: '#3a2418', top: '#f7f7fb', bottom: '#8a5a34', wear: 'shorts', shoe: '#3a3550', extra: ['bagRed', 'scarf'] },
  heroGirl: { kid: true, skin: LIGHT, hair: 'pigtails', hairC: '#3a2418', top: '#f7f7fb', bottom: '#2b3f8c', wear: 'skirt', shoe: '#3a3550', extra: ['bagPurple', 'bow', 'blush'] },
  mom: { skin: LIGHT, hair: 'bun', hairC: '#54301e', top: '#e8749a', bottom: '#6b4aa0', wear: 'dress', shoe: '#8a3b4e', extra: ['apron', 'blush', 'lips'] },
  neighborUncle: { skin: TAN, hair: 'bald', hairC: '#c9c9d2', top: '#f0a33c', bottom: '#4b5a78', wear: 'pants', shoe: '#54402e', extra: ['mustache', 'glasses', 'suspender', 'can'] },
  teacher: { skin: LIGHT, hair: 'long', hairC: '#2c1c20', top: '#62b6a5', long: true, bottom: '#2f4a66', wear: 'dress', shoe: '#2b2b3a', extra: ['glasses', 'book', 'lips', 'necklace'] },
  friendGirl: { kid: true, skin: TAN, hair: 'bob', hairC: '#221a26', top: '#f7f7fb', bottom: '#2b3f8c', wear: 'skirt', shoe: '#3a3550', extra: ['glasses', 'clip', 'bagGreen'] },
  riceUncle: { skin: TAN, hair: 'short', hairC: '#5a5560', top: '#d9573b', bottom: '#3d405b', wear: 'pants', shoe: '#54402e', extra: ['apron', 'mustache', 'towel', 'ladle'], hat: 'band', hatC: '#f7f7fb' },
  vendorAunt: { skin: TAN, hair: 'short', hairC: '#221a26', hat: 'ngob', hatC: '#dcae62', top: '#f28c48', bottom: '#7a4f93', wear: 'sarong', shoe: '#54402e', extra: ['basket', 'blush', 'lips'] },
  driver: { skin: DEEP, hair: 'short', hairC: '#221a26', hat: 'cap', hatC: '#2f6db5', top: '#e9edf5', bottom: '#34405e', wear: 'pants', shoe: '#2b2b3a', extra: ['vestBlue', 'mustache'] },
  nurse: { skin: LIGHT, hair: 'bun', hairC: '#3a2418', hat: 'nurse', top: '#f4fbff', bottom: '#e3f1fb', wear: 'dress', shoe: '#f4fbff', extra: ['blush', 'lips', 'clipboard'] },
  doctor: { skin: LIGHT, hair: 'short', hairC: '#2c1c20', top: '#fafcff', long: true, bottom: '#4a6fa5', wear: 'pants', shoe: '#2b2b3a', extra: ['glasses', 'coat', 'steth'] },
  ballKid: { kid: true, skin: DEEP, hair: 'spiky', hairC: '#221a26', top: '#e03e4e', bottom: '#23335c', wear: 'shorts', shoe: '#f7f7fb', extra: ['stripes'] },
  dogUncle: { skin: TAN, hair: 'short', hairC: '#b9b9c4', hat: 'band', hatC: '#e84a6f', top: '#23b58c', bottom: '#27749c', wear: 'shorts', shoe: '#f7f7fb', extra: ['mustache', 'jacket'] },
  librarian: { skin: LIGHT, hair: 'pony', hairC: '#7a4028', top: '#b99ad8', long: true, bottom: '#5b2a86', wear: 'dress', shoe: '#3a2a4a', extra: ['glasses', 'books', 'lips'] },
  stationMaster: { skin: TAN, hair: 'short', hairC: '#221a26', hat: 'peak', hatC: '#23305e', top: '#e9edf5', long: true, bottom: '#23305e', wear: 'pants', shoe: '#221a26', extra: ['tie', 'mustache', 'flag'] },
  trainVendor: { skin: TAN, hair: 'bun', hairC: '#221a26', top: '#ffb52e', bottom: '#a0522d', wear: 'sarong', shoe: '#54402e', extra: ['apron', 'tray', 'lips'] },
  grandma: { skin: LIGHT, hair: 'bun', hairC: '#dcdce6', top: '#c27a92', long: true, bottom: '#6d5a86', wear: 'sarong', shoe: '#54402e', extra: ['glasses', 'blush', 'cane', 'shawl', 'wrinkle'] },
};

export const isKid = (k: CharKey) => !!CHARS[k].kid;
// ความสูงจากเท้าถึงหัว (พิกเซลศิลป์) — ใช้วางบอลลูนคำพูด
export const charHeight = (k: CharKey) => (isKid(k) ? 43 : CHARS[k].hat || CHARS[k].hair === 'bun' ? 54 : 51);

export type Pose = { walk?: number; breathe?: boolean; blink?: boolean };

export function drawChar(key: CharKey, pose: Pose): Pix {
  const s = CHARS[key];
  const p = new Pix(CHAR_W, CHAR_H);
  const has = (e: string) => s.extra.includes(e);
  const walk = pose.walk;
  const legH = s.kid ? 9 : 14;
  const torH = s.kid ? 11 : 14;
  const hip = FOOT - 3 - legH + (walk !== undefined && walk % 2 ? -1 : 0);
  const sh = hip - torH;
  const hy = sh - 7 + (pose.breathe ? 1 : 0);
  const skinD = tone(s.skin, -0.22);
  const hairD = tone(s.hairC, -0.35), hairL = tone(s.hairC, 0.28);
  const topD = tone(s.top, -0.24), topL = tone(s.top, 0.3);
  const botD = tone(s.bottom, -0.28), botL = tone(s.bottom, 0.18);

  // ---- ผมด้านหลัง / กระเป๋า ----
  if (s.hair === 'long') p.rect(CX - 9, hy - 2, 17, 17, hairD).rect(CX - 9, hy - 2, 3, 18, s.hairC);
  if (s.hair === 'bob') p.ell(CX - 1, hy + 2, 10, 8, hairD);
  if (s.hair === 'pony') p.ell(CX - 10, hy + 3, 3, 7, s.hairC).rect(CX - 11, hy + 1, 1, 6, hairL).rect(CX - 10, hy - 4, 3, 2, '#e84a6f');
  if (s.hair === 'bun') p.ell(CX - 3, hy - 10, 4, 3, s.hairC).rect(CX - 5, hy - 11, 3, 1, hairL);
  if (s.hair === 'pigtails') for (const dx of [-11, 10]) p.ell(CX + dx, hy + 4, 2.5, 5, s.hairC).rect(CX + dx - 1, hy + 1, 1, 4, hairL).rect(CX + dx - 1, hy - 2, 3, 2, '#ff5c8a');
  const bag = has('bagRed') ? '#e0453f' : has('bagPurple') ? '#8a4fd0' : has('bagGreen') ? '#2fa36b' : null;
  if (bag) p.ell(CX - 8, sh + 6, 4, 6, bag).rect(CX - 11, sh + 7, 4, 3, tone(bag, -0.25)).rect(CX - 10, sh + 2, 2, 2, tone(bag, 0.35));

  // ---- ขา ----
  const off = walk === undefined ? [0, 0] : [[-4, 4], [-1, 1], [4, -4], [1, -1]][walk];
  for (const i of [0, 1]) {
    const lift = walk === undefined ? 0 : walk === 1 && i === 1 ? 2 : walk === 3 && i === 0 ? 2 : 0;
    const x0 = CX - 6 + i * 7;
    const cover = s.wear === 'pants' ? legH : s.wear === 'shorts' ? Math.round(legH * 0.5) : 0;
    const len = legH - lift;
    for (let y = 0; y < len; y++) {
      const x = x0 + Math.round((off[i] * y) / legH);
      const cloth = y < cover;
      const c = cloth ? s.bottom : s.skin;
      p.rect(x, hip + y, 5, 1, c).px(x + 4, hip + y, cloth ? botD : skinD).px(x, hip + y, cloth ? botL : s.skin);
      if (!cloth && s.kid && y > len - 4) p.rect(x, hip + y, 5, 1, '#f7f7fb');
    }
    const fx = x0 + off[i], fy = hip + len;
    p.rect(fx, fy, 6, 3, s.shoe).rect(fx, fy, 3, 1, tone(s.shoe, 0.3)).rect(fx, fy + 2, 7, 1, tone(s.shoe, -0.4));
  }

  // ---- แขนหลัง ----
  const swing = walk === undefined ? 0 : [3, 0, -3, 0][walk];
  const arm = (x: number, dx: number, dark: boolean) => {
    const len = torH - 1;
    const cut = s.long ? len - 3 : Math.round(len * 0.45);
    for (let y = 0; y < len; y++) {
      const ax = x + Math.round((dx * y) / len);
      const cloth = y < cut;
      p.rect(ax, sh + 1 + y, 4, 1, cloth ? (dark ? topD : s.top) : dark ? skinD : s.skin);
      p.px(ax + 3, sh + 1 + y, cloth ? tone(s.top, -0.36) : skinD);
    }
    p.rect(x + dx, sh + len - 1, 4, 3, dark ? skinD : s.skin);
  };
  arm(CX + 6, -swing, true);

  // ---- ตัว ----
  p.rect(CX - 6, sh, 13, torH + 1, s.top).rect(CX + 4, sh, 3, torH + 1, topD).rect(CX - 5, sh + 1, 2, torH - 3, topL);
  p.px(CX - 6, sh, null).px(CX + 6, sh, null);
  p.dither(CX + 2, sh + 2, 2, torH - 2, topD);
  if (s.wear === 'pants' || s.wear === 'shorts') p.rect(CX - 6, hip - 1, 13, 2, '#4a3428').rect(CX, hip - 1, 2, 2, '#f4c542');
  else {
    const len = s.wear === 'skirt' ? 6 : s.wear === 'dress' ? 8 : 11;
    for (let y = -2; y <= len; y++) {
      const half = 6 + Math.round(Math.max(0, y) * (s.wear === 'sarong' ? 0.12 : 0.42));
      for (let x = -half; x <= half; x++) p.px(CX + x, hip + y, x > half - 3 ? botD : x % 4 === 0 && y > 0 && s.wear !== 'sarong' ? botD : x < -half + 2 ? botL : s.bottom);
      if (y === len) p.rect(CX - half, hip + y, half * 2 + 1, 1, botD);
    }
    if (s.wear === 'sarong') for (let x = -6; x < 7; x += 3) p.rect(CX + x, hip + len - 3, 2, 1, '#ffd75e').px(CX + x + 1, hip + len - 5, '#ffd75e');
    p.rect(CX - 6, hip - 2, 13, 1, botD);
  }
  // คอเสื้อ
  p.rect(CX - 2, sh - 1, 6, 2, skinD).rect(CX - 1, sh + 1, 4, 1, skinD).px(CX, sh + 2, skinD).px(CX + 1, sh + 2, skinD);

  // ---- รายละเอียดชุด ----
  if (has('stripes')) for (let y = 3; y < torH - 1; y += 4) p.rect(CX - 6, sh + y, 13, 2, '#f7f7fb').rect(CX + 4, sh + y, 3, 2, '#c9cbe0');
  if (has('scarf')) p.rect(CX - 4, sh, 10, 2, '#e0453f').rect(CX, sh + 2, 2, 4, '#e0453f').px(CX + 2, sh + 3, '#a82838');
  if (has('bow')) p.rect(CX - 2, sh + 1, 2, 2, '#2b3f8c').rect(CX + 2, sh + 1, 2, 2, '#2b3f8c').rect(CX, sh + 1, 2, 5, '#3f58b8');
  if (bag) p.rect(CX - 5, sh, 2, torH - 2, tone(bag, -0.15));
  if (has('apron')) p.rect(CX - 4, sh + 5, 9, torH - 5 + 7, '#fff6df').rect(CX + 3, sh + 5, 2, torH + 2, '#dcc9ae').rect(CX - 3, sh, 1, 5, '#dcc9ae').rect(CX + 3, sh, 1, 5, '#dcc9ae').box(CX - 2, hip + 1, 5, 4, '#f3e2c0', '#cdb48c');
  if (has('suspender')) p.rect(CX - 4, sh, 2, torH, '#6b3b2a').rect(CX + 3, sh, 2, torH, '#6b3b2a');
  if (has('vestBlue')) p.rect(CX - 6, sh + 1, 4, torH - 2, '#2f6db5').rect(CX + 3, sh + 1, 4, torH - 2, '#234f8a').rect(CX - 5, sh + 4, 2, 2, '#ffd75e');
  if (has('jacket')) p.rect(CX, sh + 2, 1, torH - 3, '#f7f7fb').rect(CX - 6, sh + 6, 13, 1, '#f7f7fb');
  if (has('coat')) {
    p.rect(CX - 7, hip - 2, 5, 9, '#fafcff').rect(CX + 3, hip - 2, 5, 9, '#c7d2e6').rect(CX - 1, sh + 2, 4, torH - 2, '#6fa0d8').rect(CX - 2, sh + 1, 1, torH, '#c7d2e6').rect(CX + 3, sh + 1, 1, torH, '#a9b8d4').rect(CX - 6, hip + 1, 3, 1, '#a9b8d4');
    p.rect(CX + 1, sh + 2, 1, 7, '#b23a48');
  }
  if (has('steth')) p.line(CX - 3, sh, CX - 3, sh + 6, '#3a3550').line(CX + 4, sh, CX + 4, sh + 5, '#3a3550').line(CX - 3, sh + 6, CX, sh + 8, '#3a3550').line(CX + 4, sh + 5, CX, sh + 8, '#3a3550').ell(CX, sh + 9, 1, 1, '#cfd8e8');
  if (has('tie')) p.rect(CX, sh + 1, 2, 8, '#b23a48').rect(CX - 5, sh + 4, 3, 2, '#f4c542').px(CX + 4, sh + 3, '#f4c542').px(CX + 4, sh + 7, '#f4c542');
  if (has('towel')) p.rect(CX - 5, sh - 1, 3, 9, '#f7f7fb').rect(CX - 5, sh + 5, 3, 1, '#e0453f');
  if (has('shawl')) p.poly([[CX - 7, sh], [CX + 7, sh], [CX + 2, sh + 8], [CX - 1, sh + 8]], '#f0d6a8').line(CX - 5, sh + 2, CX, sh + 7, '#cda870');
  if (has('necklace')) p.px(CX - 1, sh + 3, '#f4c542').px(CX + 1, sh + 4, '#f4c542').px(CX + 3, sh + 3, '#f4c542');

  // ---- แขนหน้า + ของที่ถือ ----
  arm(CX - 9, swing, false);
  const hx = CX + 8, hyy = hip - 2; // มือขวา
  if (has('book')) p.box(hx - 1, hyy - 4, 8, 10, '#c22f3d').rect(hx + 1, hyy - 2, 4, 1, '#ffd75e').rect(hx + 6, hyy - 3, 1, 8, '#fff6df');
  if (has('books')) [['#c22f3d', 0], ['#2f8f7a', 3], ['#e0a030', 6]].forEach(([c, dy]) => p.box(hx - 4, hyy - 7 + Number(dy), 12, 4, String(c)).rect(hx + 5, hyy - 6 + Number(dy), 2, 2, '#fff6df'));
  if (has('basket')) p.ell(hx + 3, hyy - 2, 5, 5, '#8a5a2b').ell(hx + 3, hyy - 1, 3, 4, null).ell(hx + 1, hyy + 1, 2, 2, '#ef4b3f').ell(hx + 5, hyy + 1, 2, 2, '#ffb52e').ell(hx + 3, hyy, 2, 2, '#62b845').box(hx - 3, hyy + 2, 13, 7, '#c98d4b').rect(hx - 1, hyy + 4, 9, 1, '#8a5a2b').rect(hx - 1, hyy + 6, 9, 1, '#8a5a2b');
  if (has('clipboard')) p.box(hx - 2, hyy - 5, 8, 10, '#9a6a3c').rect(hx, hyy - 3, 4, 6, '#ffffff').rect(hx, hyy - 1, 3, 1, '#8aa0c0');
  if (has('ladle')) p.rect(hx + 1, hyy - 12, 1, 14, '#c9cfdb').ell(hx + 1, hyy - 13, 3, 2, '#dfe5ef');
  if (has('can')) p.box(hx - 1, hyy + 1, 9, 8, '#4d9fd0').rect(hx + 1, hyy - 1, 5, 1, INK_LINE).line(hx + 8, hyy + 4, hx + 12, hyy, '#347aa5').rect(hx, hyy + 2, 2, 5, '#93cdf0');
  if (has('tray')) p.box(hx - 4, hyy - 4, 16, 3, '#8a5a2b').rect(hx - 1, hyy - 10, 3, 6, '#58b4e8').rect(hx - 1, hyy - 11, 3, 1, '#ffffff').rect(hx + 4, hyy - 9, 3, 5, '#f28c48').ell(hx + 9, hyy - 6, 1.5, 2, '#62b845');
  if (has('flag')) p.rect(hx + 1, hyy - 14, 1, 18, '#6b4a30').rect(hx + 2, hyy - 14, 10, 7, '#2fa84f').rect(hx + 2, hyy - 9, 10, 2, '#1f7d3a');
  if (has('cane')) p.rect(hx + 3, hyy - 1, 2, FOOT - hyy + 1, '#8a5a2b').rect(hx, hyy - 2, 5, 2, '#a87040');

  // ---- หัว ----
  p.ell(CX - 8, hy + 2, 1.5, 2, skinD);
  p.ell(CX, hy, 8, 8, skinD).ell(CX - 1, hy - 1, 7.4, 7.6, s.skin).rect(CX - 4, hy + 5, 8, 2, s.skin);
  // ตา คิ้ว ปาก
  for (const ex of [CX - 3, CX + 4]) {
    if (pose.blink) p.rect(ex - 1, hy + 3, 3, 1, INK_LINE);
    else p.rect(ex - 1, hy, 3, 4, '#ffffff').rect(ex, hy, 2, 4, '#3a2030').px(ex + 1, hy + 1, '#ffffff');
    p.rect(ex - 1, hy - 2, 3, 1, hairD);
  }
  p.px(CX + 1, hy + 4, skinD);
  p.rect(CX - 1, hy + 6, 4, 1, has('lips') ? '#d8324a' : '#a3483f').px(CX - 2, hy + 5, '#a3483f').px(CX + 3, hy + 5, '#a3483f');
  if (has('blush') || s.kid) p.rect(CX - 6, hy + 4, 3, 1, '#f5957f').rect(CX + 5, hy + 4, 2, 1, '#f5957f');
  if (has('wrinkle')) p.px(CX - 5, hy + 6, skinD).px(CX + 5, hy + 6, skinD);
  if (has('mustache')) p.rect(CX - 2, hy + 5, 7, 2, s.hairC === '#221a26' ? '#33242c' : s.hairC).px(CX + 1, hy + 6, s.skin);
  if (has('glasses')) for (const ex of [CX - 5, CX + 2]) p.rect(ex, hy - 1, 6, 1, '#4a4460').rect(ex, hy + 4, 6, 1, '#4a4460').rect(ex, hy, 1, 4, '#4a4460').rect(ex + 5, hy, 1, 4, '#4a4460');

  // ---- ผมด้านหน้า ----
  const female = ['long', 'bob', 'pigtails', 'pony', 'bun'].includes(s.hair);
  for (let y = hy - 10; y <= hy + 6; y++) for (let x = CX - 9; x <= CX + 8; x++) {
    if (((x - (CX - 0.5)) / 9) ** 2 + ((y - hy) / 9.4) ** 2 > 1) continue;
    const dx = x - CX;
    let limit = -4 + (Math.abs(dx * 7) % 3 === 0 ? 1 : 0) + (female && dx < -2 ? 1 : 0);
    if (dx <= -6) limit = female ? 5 : 1;
    if (dx >= 7) limit = female ? 4 : -1;
    if (s.hair === 'bald') limit = dx <= -6 ? 2 : -99;
    if (y - hy <= limit) p.px(x, y, y - hy > limit - 1 || dx > 5 ? hairD : s.hairC);
  }
  if (s.hair !== 'bald') p.rect(CX - 4, hy - 7, 5, 1, hairL).rect(CX - 6, hy - 6, 3, 1, hairL).px(CX + 2, hy - 7, hairL);
  if (s.hair === 'spiky') for (const [dx, h] of [[-7, 2], [-4, 4], [0, 4], [3, 3], [6, 2]]) p.poly([[CX + dx - 2, hy - 7], [CX + dx + 3, hy - 7], [CX + dx + 2, hy - 7 - h]], s.hairC);
  if (s.hair === 'bald') p.rect(CX - 3, hy - 6, 3, 1, '#fff0d8');
  if (has('clip')) p.rect(CX + 3, hy - 6, 4, 2, '#ffd23e');

  // ---- หมวก ----
  const hc = s.hatC ?? '#ffffff', hd = tone(hc, -0.28), hl = tone(hc, 0.35);
  const dome = (c: string) => { for (let y = hy - 11; y <= hy - 4; y++) for (let x = CX - 10; x <= CX + 9; x++) if (((x - CX + 0.5) / 9.5) ** 2 + ((y - hy + 1) / 10) ** 2 <= 1) p.px(x, y, x > CX + 4 ? hd : c); p.rect(CX - 5, hy - 9, 4, 1, hl); };
  if (s.hat === 'cap') { dome(hc); p.rect(CX, hy - 4, 14, 2, hd).rect(CX - 1, hy - 8, 4, 3, '#ffd75e'); }
  if (s.hat === 'peak') { dome(hc); p.rect(CX - 10, hy - 6, 19, 2, '#d8324a').rect(CX - 1, hy - 9, 4, 3, '#f4c542').rect(CX - 3, hy - 4, 15, 2, '#15152a'); }
  if (s.hat === 'nurse') p.poly([[CX - 6, hy - 6], [CX + 6, hy - 6], [CX + 8, hy - 12], [CX - 7, hy - 12]], '#ffffff').rect(CX, hy - 11, 2, 4, '#2fa36b').rect(CX - 1, hy - 10, 4, 2, '#2fa36b').rect(CX - 6, hy - 6, 13, 1, '#c7d2e6');
  if (s.hat === 'ngob') { p.poly([[CX - 15, hy - 3], [CX + 15, hy - 3], [CX + 5, hy - 11], [CX - 4, hy - 11]], hc); for (let i = -12; i <= 12; i += 4) p.line(CX + i / 3, hy - 11, CX + i, hy - 4, i > 2 ? hd : hl); p.rect(CX - 14, hy - 4, 29, 1, hd); }
  if (s.hat === 'band') p.rect(CX - 9, hy - 5, 18, 2, hc).rect(CX + 4, hy - 5, 5, 2, hd).rect(CX - 11, hy - 4, 2, 4, hd);

  return p.outline();
}

// ---- ของคู่ตัวที่ขยับได้ ----
export function drawDog(f: number): Pix {
  const p = new Pix(28, 20), c = '#d99a50', d = tone(c, -0.28);
  p.line(22, 9, 25, f ? 3 : 6, c).line(23, 9, 26, f ? 3 : 6, c);
  for (const x of [8, 11, 18, 21]) p.rect(x, 13, 2, 5, x % 2 ? c : d);
  p.ell(15, 11, 8, 4, c).rect(9, 13, 13, 2, d).ell(7, 7, 5, 4, c).rect(2, 8, 4, 3, '#f3d3a0').px(1, 8, INK_LINE).px(2, 8, INK_LINE).rect(5, 5, 2, 2, INK_LINE).px(5, 5, '#ffffff').rect(9, 3, 3, 6, d).rect(9, 10, 3, 2, '#e0453f').rect(3, 11, 2, f ? 2 : 1, '#f5727f');
  return p.outline();
}
export function drawBall(): Pix {
  const p = new Pix(12, 12);
  p.ell(5.5, 5.5, 4, 4, '#f7f7fb').rect(4, 4, 3, 3, '#2a2a3a').rect(2, 8, 2, 1, '#2a2a3a').rect(8, 7, 1, 2, '#2a2a3a').px(5, 2, '#2a2a3a').px(8, 3, '#2a2a3a').dither(6, 7, 3, 3, '#b9bcd0');
  return p.outline();
}
