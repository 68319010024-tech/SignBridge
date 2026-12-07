// ฉากเกม 16bit: วาดฉากเป็นแผ่น canvas ความละเอียดต่ำครั้งเดียวต่อด่าน (ขยายแบบพิกเซลคม) แล้วตอนเดินแค่เลื่อนแผ่นด้วย transform
// จึงลื่น 60 ภาพ/วินาทีแม้บน Pi — ระหว่างเดินวาดใหม่แค่ตัวละครตัวเล็กๆ ตอนเปลี่ยนท่า ไม่ได้วาดทั้งฉาก
// ข้อความไทยทั้งหมดอยู่นอก canvas (อ่านชัด + ตัวอักษรปรับขนาดได้)
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { CHAR_H, CHAR_W, CX, FOOT, drawBall, drawChar, drawDog, isKid, type CharKey, type Pose } from './characters';
import { FAR_W, GROUND_H, GROUND_W, PATH_TOP, SET_FLOOR, SET_H, SET_W, TILE_W, TUK_H, TUK_RIM, TUK_W, drawCloud, drawGround, drawHills, drawMountains, drawProp, drawSet, drawSun, drawTile, drawTuktuk, propWidth, type FloorKey, type SetKey, type TileKey } from './scenery';
import { THEME_PROPS, type Link, type Route, type Theme } from './miniGameData';
import { Pix, SOFT, mix, seeded } from './pixelKit';

// ---------- คลังภาพที่วาดแล้ว ----------
const cache = new Map<string, HTMLCanvasElement>();
function sprite(id: string, make: () => Pix): HTMLCanvasElement {
  let cv = cache.get(id);
  if (!cv) cache.set(id, (cv = make().toCanvas()));
  return cv;
}
const charSprite = (who: CharKey, pose: Pose) => sprite(`c-${who}-${pose.walk ?? 'i'}-${pose.breathe ? 1 : 0}-${pose.blink ? 1 : 0}`, () => drawChar(who, pose));
const tileSprite = (key: TileKey) => sprite(`t-${key}`, () => drawTile(key));
const groundSprite = (f: FloorKey) => sprite(`g-${f}`, () => drawGround(f));
const setSprite = (key: SetKey) => sprite(`s-${key}`, () => drawSet(key));

// ภาพนิ่งสำหรับใช้ในหน้าเมนู/หน้าต่าง (ตัดเฉพาะส่วน sx,sy,sw,sh ของภาพ)
const Still: React.FC<{ src: () => HTMLCanvasElement; id: string; sx: number; sy: number; sw: number; sh: number; scale: number }> = ({ src, id, sx, sy, sw, sh, scale }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, sw, sh);
    ctx.drawImage(src(), sx, sy, sw, sh, 0, 0, sw, sh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, sx, sy, sw, sh]);
  return <canvas ref={ref} width={sw} height={sh} aria-hidden="true" style={{ display: 'block', width: sw * scale, height: sh * scale, imageRendering: 'pixelated' }} />;
};
export const Character: React.FC<{ who: CharKey; scale: number }> = ({ who, scale }) => {
  const top = isKid(who) ? 11 : 0;
  return <Still id={who} src={() => charSprite(who, {})} sx={1} sy={top} sw={CHAR_W - 2} sh={CHAR_H - top} scale={scale} />;
};
export const PlaceArt: React.FC<{ set: SetKey; width: number }> = ({ set, width }) => {
  const sw = 160;
  return (
    <div style={{ background: 'linear-gradient(#8fd0f7, #e4f6ff 70%, #79c455 70%)', border: '2px solid #2a1a2e', borderRadius: '6px', overflow: 'hidden', flexShrink: 0 }}>
      <Still id={set} src={() => setSprite(set)} sx={(SET_W - sw) / 2} sy={0} sw={sw} sh={SET_H} scale={width / sw} />
    </div>
  );
};

// ---------- ตำแหน่งในโลกของเกม (หน่วย = พิกเซลศิลป์, 1 หน่วย = P พิกเซลจอ) ----------
// ตัวเอกยืนที่ HX บนจอเสมอ ฉากเลื่อนผ่านไป คนที่ i ยืนหน้าสถานที่ของตัวเอง ห่างกัน L (มากกว่า 1 จอ จึงเห็นทีละคน)
export const FEET = 20; // เท้าอยู่สูงจากขอบล่างเท่านี้
export type Leg = { to: number; speed: number; ride?: boolean };
const WALK = 105; // พิกเซลศิลป์/วินาที
const WARDS = 2, COACHES = 2; // จำนวนชิ้นต่อฉากในโรงพยาบาล / ตู้รถไฟที่ชานชาลา
const TRAIN_LEFT = SET_W * 1.5; // ในตู้รถไฟ 2 ตู้: ตู้ที่ตัวเอกยืน + ตู้ที่แม่ค้ายืน
const TRAIN_RIGHT = SET_W / 2 + TILE_W.loco;
const TUK_AT = 84; // รถตุ๊กตุ๊กจอดห่างจากคนขับ
export function geometry(W: number, H: number, route: Route) {
  const count = route.encounters.length;
  const links: Link[] = route.links ?? ['walk', 'walk'];
  const P = Math.max(2, Math.floor(H / 140));
  const VW = Math.ceil(W / P), VH = Math.ceil(H / P);
  const HX = Math.round(VW * 0.18), NX = Math.round(VW * 0.62);
  const L = Math.max(Math.round(VW * 1.9), 470);
  const len: Record<Link, number> = {
    walk: L,
    tuktuk: L + VW,
    train: L + VW * 2 + 200,
    ward: SET_W + WARDS * TILE_W.ward,
    platform: SET_W / 2 + COACHES * TILE_W.coach + TRAIN_LEFT,
  };
  const xs = [NX];
  links.forEach((k) => xs.push(xs[xs.length - 1] + len[k]));
  const npcX = (i: number) => xs[i];
  const camStart = -Math.round(VW * 0.3);
  const camEnd = npcX(count - 1) + 34 - HX;
  const stopCam = (s: number) => (s < 0 ? camStart : s >= count ? camEnd : npcX(s) - NX);
  // จุดขึ้น/ลงรถ (ตำแหน่งกล้อง) — ฉากทุกอย่างคำนวณจากตำแหน่งกล้องล้วนๆ
  const tuk = links.indexOf('tuktuk');
  const train = links.indexOf('train');
  const tukBoard = tuk < 0 ? 0 : npcX(tuk) + TUK_AT - HX;
  const tukPark = tuk < 0 ? 0 : stopCam(tuk + 1) - 95;
  const trainRun = train < 0 ? 0 : len.train - TRAIN_RIGHT - TILE_W.halt - SET_W / 2; // ระยะที่รถไฟวิ่ง เหลือให้เดินลงชานชาลาไปบ้านคุณยาย
  // ช่วงการเดินทางไปหาคนที่ next: เดิน / นั่งรถ
  const legsTo = (next: number): Leg[] => {
    const to = stopCam(next);
    if (tuk >= 0 && next === tuk + 1) return [{ to: tukBoard, speed: WALK }, { to: tukPark, speed: 190, ride: true }, { to, speed: WALK }];
    if (train >= 0 && next === train + 1) return [{ to: stopCam(train) + trainRun, speed: 230, ride: true }, { to, speed: WALK }];
    return [{ to, speed: WALK }];
  };
  return { P, VW, VH, HX, NX, links, npcX, camStart, camEnd, stopCam, legsTo, tuk, tukBoard, tukPark, train, trainRun, bubbleMax: Math.min(420, (NX - HX) * P - 40) };
}
export type Geo = ReturnType<typeof geometry>;

type Item = { x: number; w: number; img: HTMLCanvasElement; onTrain?: boolean };
type Floor = { x0: number; x1: number; img: HTMLCanvasElement };
type World = { items: Item[]; floors: Floor[]; left: number; right: number };

const THEME_FLOOR: Record<Theme, FloorKey> = { houses: 'dirt', street: 'pave', market: 'pave', park: 'dirt', field: 'dirt', rail: 'dirt' };

// จัดของระหว่างทางตามบรรยากาศแต่ละช่วง โดยเว้นที่ให้สถานที่ของแต่ละคน
function buildWorld(route: Route, geo: Geo, seed: number): World {
  const rand = seeded(seed);
  const items: Item[] = [];
  const n = route.encounters.length;
  const left = geo.camStart - 20;
  const right = geo.camEnd + geo.VW + 20;
  for (let s = 0; s <= n; s++) {
    const kinds = THEME_PROPS[route.themes[s]];
    const link = s > 0 && s < n ? geo.links[s - 1] : 'walk';
    let x = s === 0 ? left : geo.npcX(s - 1) + SET_W / 2 + 4;
    const x1 = s === n ? right : geo.npcX(s) - SET_W / 2 - 4 - (geo.links[s] === 'ward' ? TILE_W.entrance : 0) - (link === 'train' ? TILE_W.halt : 0);
    // ฉากต่อเนื่อง: ตู้รถไฟตลอดชานชาลา / ทางเดินในโรงพยาบาล
    if (link === 'platform' || link === 'ward') {
      const [tile, count]: [TileKey, number] = link === 'ward' ? ['ward', WARDS] : ['coach', COACHES];
      for (let k = 0; k < count; k++) items.push({ x: geo.npcX(s - 1) + SET_W / 2 + k * TILE_W[tile], w: TILE_W[tile], img: tileSprite(tile) });
      continue;
    }
    let last = '';
    while (x < x1) {
      const fit = kinds.filter((k) => k !== last && x + propWidth(k) <= x1);
      if (!fit.length) break;
      const kind = fit[Math.floor(rand() * fit.length)];
      const v = Math.floor(rand() * 3);
      items.push({ x: Math.round(x), w: propWidth(kind), img: sprite(`p-${kind}-${v}`, () => drawProp(kind, v)) });
      x += propWidth(kind) + 2 + rand() * 18;
      last = kind;
    }
  }
  route.encounters.forEach((e, i) => {
    const x = geo.npcX(i) - SET_W / 2;
    const onTrain = i === geo.train;
    if (onTrain) items.push({ x: x - SET_W, w: SET_W, img: setSprite(e.set), onTrain }, { x: x + SET_W, w: TILE_W.loco, img: tileSprite('loco'), onTrain });
    if (geo.links[i] === 'ward') items.push({ x: x - TILE_W.entrance, w: TILE_W.entrance, img: tileSprite('entrance') });
    if (i > 0 && geo.links[i - 1] === 'train') items.push({ x: x - TILE_W.halt, w: TILE_W.halt, img: tileSprite('halt') }); // สถานีที่ลงรถไฟ ติดบ้านคุณยาย
    items.push({ x, w: SET_W, img: setSprite(e.set), onTrain });
  });
  const floorAt = (x: number): FloorKey => {
    if (geo.train >= 0) {
      const t = geo.npcX(geo.train);
      if (x >= t - TRAIN_LEFT && x < t + geo.trainRun + SET_W / 2) return 'rail';
      if (x >= t && x < geo.npcX(geo.train + 1) - SET_W / 2) return 'platform';
    }
    for (let i = 0; i < n; i++) if (Math.abs(x - geo.npcX(i)) <= SET_W / 2 + (geo.links[i] === 'ward' && x < geo.npcX(i) ? TILE_W.entrance : 0)) return SET_FLOOR[route.encounters[i].set];
    let s = 0;
    while (s < n && x > geo.npcX(s)) s++;
    const link = s > 0 && s < n ? geo.links[s - 1] : 'walk';
    return link === 'ward' ? 'tile' : link === 'platform' ? 'platform' : THEME_FLOOR[route.themes[s]];
  };
  // พื้นทางเดิน: รวมช่วงที่เป็นพื้นชนิดเดียวกันไว้เลย (พื้นในตู้รถไฟวาดทับทีหลัง เพราะเคลื่อนไปกับรถ)
  const floors: Floor[] = [];
  let start = Math.floor(left);
  for (let x = start; x < right; x += 2) {
    if (x + 2 >= right || floorAt(x + 2) !== floorAt(start)) {
      floors.push({ x0: start, x1: x + 2, img: groundSprite(floorAt(start)) });
      start = x + 2;
    }
  }
  return { items, floors, left: Math.floor(left), right };
}

// ท้องฟ้า + ดวงอาทิตย์ + เมฆ: วาดเป็นภาพนิ่งภาพเดียวต่อด่าน (ไม่ขยับ) วางไว้หลังสุด
function drawBackdrop(cv: HTMLCanvasElement, route: Route, geo: Geo) {
  const ctx = cv.getContext('2d', SOFT)!;
  const horizon = geo.VH - GROUND_H;
  const bands = 14;
  const bh = Math.ceil(horizon / bands);
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = mix(route.skyTop, mix(route.sky[0], route.sky[1], 0.5), i / (bands - 1));
    ctx.fillRect(0, i * bh, geo.VW, bh);
    if (i > 0) for (let x = i % 2; x < geo.VW; x += 2) ctx.fillRect(x, i * bh - 1, 1, 1);
  }
  ctx.drawImage(drawSun(route.sun).toCanvas(), Math.round(geo.VW * 0.42), 10);
  [[0.04, 22], [0.24, 40], [0.5, 30], [0.74, 12], [0.9, 38]].forEach(([fx, y], i) => ctx.drawImage(sprite(`cloud-${i % 2}`, () => drawCloud(i % 2)), Math.round(fx * geo.VW), y));
}

// อีโมตเหนือหัวคน: หัวใจลอยตอนตอบถูก
const HEART = ['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'];
const heart = () => {
  const p = new Pix(9, 8);
  HEART.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') p.px(x + 1, y + 1, c === 'w' ? '#ffd0dc' : '#f0405f'); }));
  return p.outline();
};

export type SceneState = { hero: CharKey; step: number; walking: boolean; happy: boolean; paused: boolean };

const CHUNK = 256; // ความกว้างแผ่นฉาก
const NPC_W = 116, NPC_H = 80, NPC_CX = 56, NPC_FOOT = 72; // แผ่นของคนที่เจอ (เผื่อหมา/บอล/หัวใจ)
const HERO_W = 64, HERO_CX = 36;
const mod = (v: number, n: number) => ((v % n) + n) % n;

const footShade = (ctx: CanvasRenderingContext2D, cx: number, y: number, r: number) => {
  ctx.fillStyle = 'rgba(42,26,78,0.28)';
  ctx.fillRect(cx - r, y - 1, r * 2, 3);
  ctx.fillRect(cx - r + 3, y - 2, r * 2 - 6, 5);
};
// ปูพื้น x0..x1 ลงแผ่นที่ขอบซ้ายอยู่ตำแหน่ง origin
const layGround = (ctx: CanvasRenderingContext2D, f: Floor, origin: number, width: number, y: number) => {
  const end = Math.min(f.x1, origin + width);
  for (let x = Math.max(f.x0, origin); x < end; ) {
    const src = mod(x, GROUND_W);
    const w = Math.min(GROUND_W - src, end - x);
    ctx.drawImage(f.img, src, 0, w, GROUND_H, x - origin, y, w, GROUND_H);
    x += w;
  }
};

type Stage = { place: (cam: number) => void; paint: (cam: number, t: number) => void };

// สร้างแผ่นฉากทั้งหมดของด่านลงใน root แล้วคืนฟังก์ชันเลื่อนฉาก (place) กับเปลี่ยนท่าตัวละคร (paint)
function buildStage(root: HTMLElement, route: Route, geo: Geo, seed: number, still: boolean, getState: () => SceneState): Stage {
  const { P, VW, VH } = geo;
  const world = buildWorld(route, geo, seed);
  const horizon = VH - GROUND_H;
  const base = VH - PATH_TOP + 1; // ฐานของอาคาร
  const foot = VH - FEET;

  // layer = แผ่นที่เลื่อนได้เอง (ยิ่งน้อยยิ่งลื่น) / canvas ข้างในอยู่กับที่ในแผ่นนั้น
  const layer = (w: number, parent: HTMLElement = root) => {
    const el = document.createElement('div');
    Object.assign(el.style, { position: 'absolute', left: '0', top: '0', width: `${w * P}px`, height: `${VH * P}px`, willChange: 'transform' });
    parent.appendChild(el);
    return { el, w, x: NaN, y: 0, shown: true };
  };
  type Layer = ReturnType<typeof layer>;
  const add = (parent: HTMLElement, w: number, h: number, left = 0, top = 0) => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    Object.assign(cv.style, { position: 'absolute', left: `${left * P}px`, top: `${top * P}px`, width: `${w * P}px`, height: `${h * P}px`, imageRendering: 'pixelated' });
    parent.appendChild(cv);
    return { cv, ctx: cv.getContext('2d', SOFT)!, key: '' };
  };
  type Plate = ReturnType<typeof add>;
  // เลื่อนแผ่นไปที่ x (พิกเซลศิลป์ มีเศษได้ → ปัดเป็นพิกเซลจอ จึงลื่นกว่าขยับทีละพิกเซลศิลป์)
  const move = (p: Layer, x: number, y = 0) => {
    const show = x + p.w > -CHUNK && x < VW + CHUNK;
    if (show !== p.shown) {
      p.shown = show;
      p.el.style.display = show ? '' : 'none';
    }
    const sx = Math.round(x * P), sy = y * P;
    if (show && (sx !== p.x || sy !== p.y)) {
      p.x = sx;
      p.y = sy;
      p.el.style.transform = `translate3d(${sx}px,${sy}px,0)`;
    }
  };

  drawBackdrop(add(root, VW, VH).cv, route, geo);
  const strip = (img: HTMLCanvasElement, y: number) => {
    const w = (Math.ceil(VW / FAR_W) + 1) * FAR_W;
    const l = layer(w);
    const p = add(l.el, w, img.height, 0, y);
    for (let x = 0; x < w; x += FAR_W) p.ctx.drawImage(img, x, 0);
    return l;
  };
  const mountains = strip(sprite(`m-${route.hills}`, () => drawMountains(mix(route.hills, route.sky[1], 0.5))), horizon - 58);
  const hills = strip(sprite(`h-${route.hills}`, () => drawHills(route.hills)), horizon - 40);

  // แผ่นฉากหลักแผ่นเดียว: พื้น + อาคาร + ของประกอบ + คนที่ยืนอยู่กับที่
  const ground = layer(Math.ceil(world.right - world.left));
  for (let x = world.left; x < world.right; x += CHUNK) {
    const p = add(ground.el, CHUNK, VH, x - world.left);
    for (const fl of world.floors) if (fl.x1 > x && fl.x0 < x + CHUNK) layGround(p.ctx, fl, x, CHUNK, horizon);
    for (const it of world.items) if (!it.onTrain && it.x + it.w > x && it.x < x + CHUNK) p.ctx.drawImage(it.img, it.x - x, base - it.img.height);
  }

  // ขบวนรถไฟ (เคลื่อนไปกับกล้องตอนวิ่ง) มีแม่ค้าอยู่ในแผ่นเดียวกัน
  let train: { l: Layer; x: number } | null = null;
  if (geo.train >= 0) {
    const w = TRAIN_LEFT + TRAIN_RIGHT;
    const x = geo.npcX(geo.train) - TRAIN_LEFT;
    const l = layer(w);
    const p = add(l.el, w, VH);
    layGround(p.ctx, { x0: 0, x1: TRAIN_LEFT + SET_W / 2, img: groundSprite('wood') }, 0, w, horizon);
    for (const it of world.items) if (it.onTrain) p.ctx.drawImage(it.img, it.x - x, base - it.img.height);
    train = { l, x };
  }

  const tukH = TUK_H + 6;
  const tukLayer = geo.tuk >= 0 ? layer(TUK_W) : null;
  const tuk = tukLayer && add(tukLayer.el, TUK_W, tukH, 0, foot + 4 - tukH);
  const driver = geo.tuk >= 0 ? layer(NPC_W) : null;
  const npcs = route.encounters.map((_, i) => {
    const top = foot - NPC_FOOT;
    if (i === geo.tuk && driver) return add(driver.el, NPC_W, NPC_H, 0, top);
    if (i === geo.train && train) return add(train.l.el, NPC_W, NPC_H, TRAIN_LEFT - NPC_CX, top);
    return add(ground.el, NPC_W, NPC_H, geo.npcX(i) - NPC_CX - world.left, top);
  });
  const heroLayer = layer(HERO_W);
  const hero = add(heroLayer.el, HERO_W, CHAR_H + 2, 0, foot - FOOT - 1);
  const love = sprite('heart', heart);

  // วาดท่าทางเตรียมไว้ก่อน จะได้ไม่สะดุดตอนเดิน
  const heroKey = getState().hero;
  for (let walk = 0; walk < 4; walk++) {
    charSprite(heroKey, { walk });
    if (geo.tuk >= 0) charSprite(route.encounters[geo.tuk].sprite, { walk });
  }
  for (const who of [heroKey, ...route.encounters.map((e) => e.sprite)]) {
    charSprite(who, {});
    charSprite(who, { breathe: true });
  }

  // สถานะทั้งหมดคำนวณจากตำแหน่งกล้อง
  const at = (cam: number) => {
    const trainX = geo.train < 0 ? 0 : Math.min(geo.trainRun, Math.max(0, cam - geo.stopCam(geo.train)));
    return {
      trainX,
      onTrain: trainX > 0 && trainX < geo.trainRun,
      onTuk: geo.tuk >= 0 && cam > geo.tukBoard && cam < geo.tukPark,
      tukStarted: geo.tuk >= 0 && cam > geo.tukBoard,
      toCar: geo.tuk < 0 ? 0 : Math.min(1, Math.max(0, (cam - geo.stopCam(geo.tuk)) / (geo.tukBoard - geo.stopCam(geo.tuk)))),
    };
  };

  const place = (cam: number) => {
    const a = at(cam);
    move(mountains, -mod(cam * 0.12, FAR_W));
    move(hills, -mod(cam * 0.3, FAR_W));
    move(ground, world.left - cam);
    if (train) move(train.l, train.x + a.trainX - cam);
    if (tukLayer) {
      const rattle = a.onTuk && getState().walking && !still ? Math.floor(cam / 12) % 2 : 0;
      move(tukLayer, Math.min(Math.max(cam, geo.tukBoard), geo.tukPark) + geo.HX - cam - TUK_W / 2, -rattle);
    }
    if (driver) move(driver, a.tukStarted ? -9999 : geo.npcX(geo.tuk) + a.toCar * TUK_AT - cam - NPC_CX); // คนขับขึ้นรถแล้ว = ซ่อน
    move(heroLayer, a.onTuk ? -9999 : geo.HX - HERO_CX);
  };

  // วาดใหม่เฉพาะตัวที่ท่าเปลี่ยน
  const repaint = (p: Plate, key: string, draw: (ctx: CanvasRenderingContext2D) => void) => {
    if (p.key === key) return;
    p.key = key;
    p.ctx.clearRect(0, 0, p.cv.width, p.cv.height);
    draw(p.ctx);
  };

  const paint = (cam: number, t: number) => {
    const s = getState();
    const a = at(cam);
    const beat = still ? 0 : Math.floor(t * 1.6);
    const gait = mod(Math.floor(cam / 9), 4);

    if (tuk) repaint(tuk, `${a.tukStarted}${a.onTuk}${s.hero}`, (ctx) => {
      const cx = TUK_W / 2, bottom = tukH - 2;
      footShade(ctx, cx, bottom - 2, 40);
      const rider = (who: CharKey, x: number) => {
        const rows = isKid(who) ? 38 : 30;
        ctx.drawImage(charSprite(who, {}), 0, 0, CHAR_W, rows, x - CX, bottom - TUK_RIM - rows + 1, CHAR_W, rows);
      };
      if (a.tukStarted) rider(route.encounters[geo.tuk].sprite, cx + 14);
      if (a.onTuk) rider(s.hero, cx - 18);
      ctx.drawImage(sprite('tuktuk', drawTuktuk), 0, bottom - TUK_H);
    });

    route.encounters.forEach((e, i) => {
      const toCar = i === geo.tuk && a.toCar > 0;
      if (s.walking && !toCar && npcs[i].key.startsWith('b')) return; // ระหว่างเดินไม่ต้องวาดคนอื่นใหม่
      const happy = s.happy && i === s.step;
      const breathe = !still && (beat + i) % 2 === 1;
      repaint(npcs[i], toCar ? `w${gait}` : happy ? `h${still ? 0 : t}` : `b${beat % 2}`, (ctx) => {
        footShade(ctx, NPC_CX, NPC_FOOT, 11);
        if (e.sprite === 'dogUncle') {
          footShade(ctx, NPC_CX + 33, NPC_FOOT, 10);
          ctx.drawImage(sprite(`dog-${beat % 2}`, () => drawDog(beat % 2)), NPC_CX + 18, NPC_FOOT - 18);
        }
        if (e.sprite === 'ballKid') ctx.drawImage(sprite('ball', drawBall), NPC_CX - 28, NPC_FOOT - 10 - (beat % 2) * 5);
        if (toCar) {
          ctx.drawImage(charSprite(e.sprite, { walk: gait }), NPC_CX - CX, NPC_FOOT - FOOT - 1); // เดินไปที่รถ: หันขวา
          return;
        }
        ctx.save();
        ctx.translate(NPC_CX + CX, NPC_FOOT - FOOT - 1 - (happy && !still ? Math.round(Math.abs(Math.sin(t * 5)) * 4) : 0));
        ctx.scale(-1, 1); // หันซ้ายมาหาตัวเอก
        ctx.drawImage(charSprite(e.sprite, { breathe }), 0, 0);
        ctx.restore();
        if (happy) for (const k of [0, 1, 2]) {
          const rise = still ? 8 + k * 6 : (t * 14 + k * 11) % 32;
          ctx.drawImage(love, NPC_CX + (k % 2 ? 14 : -24) + Math.round(Math.sin(t * 2 + k) * 2), Math.round(NPC_FOOT - 18 - rise));
        }
      });
    });

    const walking = s.walking && !a.onTrain;
    repaint(hero, walking ? `${s.hero}w${gait}` : `${s.hero}b${beat % 2}`, (ctx) => {
      footShade(ctx, HERO_CX, FOOT + 1, 10);
      ctx.drawImage(charSprite(s.hero, walking ? { walk: gait } : { breathe: !still && beat % 2 === 0 }), HERO_CX - CX, 0);
      if (walking) {
        ctx.fillStyle = '#f3e6c8'; // ฝุ่นตอนเดิน
        ctx.fillRect(HERO_CX - 13 - gait * 2, FOOT - 1 - gait, 2, 2);
      }
    });
  };
  return { place, paint };
}

export const GameScene: React.FC<{ route: Route; geo: Geo; seed: number; camRef: React.RefObject<number>; state: SceneState; still: boolean }> = ({ route, geo, seed, camRef, state, still }) => {
  const ref = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.replaceChildren();
    const stage = buildStage(root, route, geo, seed, still, () => stateRef.current);
    stageRef.current = stage;
    stage.place(camRef.current ?? 0);
    stage.paint(camRef.current ?? 0, 0);
  }, [route, geo, seed, still, camRef]);

  useEffect(() => {
    let raf = 0;
    let timer = 0;
    // เดิน = เลื่อนแผ่นทุกเฟรม, ดีใจ = 5 ภาพ/วินาที, ยืนคุย = ~1.6 ภาพ/วินาที (แค่หายใจ), เปิดหน้าต่าง = หยุด
    const loop = (ms: number) => {
      const cam = camRef.current ?? 0;
      const { walking, happy, paused } = stateRef.current;
      stageRef.current?.place(cam);
      stageRef.current?.paint(cam, ms / 1000);
      if (walking) raf = requestAnimationFrame(loop);
      else if (!still && !paused) timer = window.setTimeout(() => { raf = requestAnimationFrame(loop); }, happy ? 200 : 620);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [route, geo, seed, still, camRef, state.walking, state.happy, state.step, state.hero, state.paused]);

  return <div ref={ref} aria-hidden="true" style={{ position: 'absolute', left: 0, bottom: 0, width: geo.VW * geo.P, height: geo.VH * geo.P, overflow: 'hidden', contain: 'strict' }} />;
};
