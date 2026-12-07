// ฉากเกม 16bit: วาดทั้งฉากลง canvas ความละเอียดต่ำผืนเดียว (~255×154) แล้วขยายแบบพิกเซลคม
// เบากว่าวาดเป็น DOM/SVG มาก เพราะแต่ละเฟรมแค่แปะภาพที่วาดเตรียมไว้แล้ว — ข้อความไทยทั้งหมดอยู่นอก canvas (อ่านชัด + ตัวอักษรปรับขนาดได้)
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
type World = { items: Item[]; floors: { x0: number; x1: number; img: HTMLCanvasElement }[]; backdrop: HTMLCanvasElement };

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
  const floors: World['floors'] = [];
  let start = Math.floor(left);
  for (let x = start; x < right; x += 2) {
    if (x + 2 >= right || floorAt(x + 2) !== floorAt(start)) {
      floors.push({ x0: start, x1: x + 2, img: groundSprite(floorAt(start)) });
      start = x + 2;
    }
  }
  return { items, floors, backdrop: drawBackdrop(route, geo) };
}

// ท้องฟ้า + ดวงอาทิตย์ + เมฆ: วาดเป็นภาพนิ่งภาพเดียวต่อด่าน (ไม่ขยับ) แต่ละเฟรมแค่แปะทั้งแผ่น
function drawBackdrop(route: Route, geo: Geo): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = geo.VW;
  cv.height = geo.VH;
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
  return cv;
}

// อีโมตเหนือหัวคน: หัวใจลอยตอนตอบถูก
const HEART = ['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'];
const heart = () => {
  const p = new Pix(9, 8);
  HEART.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') p.px(x + 1, y + 1, c === 'w' ? '#ffd0dc' : '#f0405f'); }));
  return p.outline();
};

export type SceneState = { hero: CharKey; step: number; walking: boolean; happy: boolean; paused: boolean };

export const GameScene: React.FC<{ route: Route; geo: Geo; seed: number; camRef: React.RefObject<number>; state: SceneState; still: boolean }> = ({ route, geo, seed, camRef, state, still }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useLayoutEffect(() => {
    worldRef.current = buildWorld(route, geo, seed);
    // วาดท่าทางของทุกคนเตรียมไว้ก่อน จะได้ไม่สะดุดตอนเดิน
    const hero = stateRef.current.hero;
    for (let walk = 0; walk < 4; walk++) {
      charSprite(hero, { walk });
      if (geo.tuk >= 0) charSprite(route.encounters[geo.tuk].sprite, { walk });
    }
    for (const who of [hero, ...route.encounters.map((e) => e.sprite)]) {
      charSprite(who, {});
      charSprite(who, { breathe: true });
    }
    if (geo.tuk >= 0) sprite('tuktuk', drawTuktuk);
    groundSprite('wood');
  }, [route, geo, seed]);

  useEffect(() => {
    const ctx = ref.current?.getContext('2d', { ...SOFT, alpha: false });
    if (!ctx) return;
    const { VW, VH } = geo;
    const base = VH - PATH_TOP + 1; // ฐานของอาคาร
    const foot = VH - FEET;
    const mountains = sprite(`m-${route.hills}`, () => drawMountains(mix(route.hills, route.sky[1], 0.5)));
    const hills = sprite(`h-${route.hills}`, () => drawHills(route.hills));
    const love = sprite('heart', heart);

    const draw = (ms: number) => {
      const world = worldRef.current;
      if (!world) return;
      const s = stateRef.current;
      const t = still ? 0 : ms / 1000;
      const cam = Math.round(camRef.current ?? 0);
      const horizon = VH - GROUND_H;
      // รถไฟ: วิ่งไปพร้อมกล้องจนถึงสถานีปลายทาง (ตัวเอกยืนในตู้)
      const trainX = geo.train < 0 ? 0 : Math.min(geo.trainRun, Math.max(0, cam - geo.stopCam(geo.train)));
      const onTrain = trainX > 0 && trainX < geo.trainRun;
      const onTuk = geo.tuk >= 0 && cam > geo.tukBoard && cam < geo.tukPark;
      const rattle = !still && s.walking && onTuk ? Math.floor(cam / 12) % 2 : 0;

      ctx.drawImage(world.backdrop, 0, 0);
      const strip = (img: HTMLCanvasElement, k: number, y: number) => {
        let x = -(((Math.round(cam * k) % FAR_W) + FAR_W) % FAR_W);
        for (; x < VW; x += FAR_W) ctx.drawImage(img, x, y);
      };
      strip(mountains, 0.12, horizon - 58);
      strip(hills, 0.3, horizon - 40);

      // พื้น
      const ground = (x0: number, x1: number, img: HTMLCanvasElement, origin: number) => {
        const end = Math.min(x1, cam + VW);
        for (let x = Math.max(x0, cam); x < end; ) {
          const src = (((x - origin) % GROUND_W) + GROUND_W) % GROUND_W;
          const w = Math.min(GROUND_W - src, end - x);
          ctx.drawImage(img, src, 0, w, GROUND_H, x - cam, horizon, w, GROUND_H);
          x += w;
        }
      };
      for (const f of world.floors) if (f.x1 > cam && f.x0 < cam + VW) ground(f.x0, f.x1, f.img, 0);
      if (geo.train >= 0) {
        const c = geo.npcX(geo.train) + trainX; // พื้นในตู้รถไฟเคลื่อนไปกับรถ
        ground(c - TRAIN_LEFT, c + SET_W / 2, groundSprite('wood'), trainX);
      }
      // อาคาร/ของประกอบ
      for (const it of world.items) {
        const x = it.x + (it.onTrain ? trainX : 0) - cam;
        if (x + it.w > 0 && x < VW) ctx.drawImage(it.img, x, base - it.img.height);
      }

      const footShade = (cx: number, y: number, r: number) => {
        ctx.fillStyle = 'rgba(42,26,78,0.28)';
        ctx.fillRect(cx - r, y - 1, r * 2, 3);
        ctx.fillRect(cx - r + 3, y - 2, r * 2 - 6, 5);
      };
      const beat = Math.floor(t * 1.6);
      // รถตุ๊กตุ๊ก: จอดรอ → ตัวเอกเดินไปขึ้น (คนขับเดินไปด้วย) → วิ่งไปจอดส่งหน้าโรงพยาบาล
      const tukStarted = geo.tuk >= 0 && cam > geo.tukBoard;
      if (geo.tuk >= 0) {
        const cx = Math.min(Math.max(cam, geo.tukBoard), geo.tukPark) + geo.HX - cam;
        if (cx > -TUK_W && cx < VW + TUK_W) {
          const bottom = foot + 2 - (onTuk ? rattle : 0);
          footShade(cx, foot, 40);
          const rider = (who: CharKey, x: number) => {
            const rows = isKid(who) ? 38 : 30;
            ctx.drawImage(charSprite(who, {}), 0, 0, CHAR_W, rows, x - CX, bottom - TUK_RIM - rows + 1, CHAR_W, rows);
          };
          if (tukStarted) rider(route.encounters[geo.tuk].sprite, cx + 14);
          if (onTuk) rider(s.hero, cx - 18);
          ctx.drawImage(sprite('tuktuk', drawTuktuk), cx - TUK_W / 2, bottom - TUK_H);
        }
      }
      // คนที่เจอ (หันซ้ายมาหาตัวเอก)
      route.encounters.forEach((e, i) => {
        if (i === geo.tuk && tukStarted) return; // คนขับอยู่บนรถแล้ว
        const toCar = i === geo.tuk ? Math.max(0, (cam - geo.stopCam(i)) / (geo.tukBoard - geo.stopCam(i))) : 0;
        const sx = geo.npcX(i) + Math.round(toCar * TUK_AT) + (i === geo.train ? trainX : 0) - cam;
        if (sx < -60 || sx > VW + 60) return;
        footShade(sx, foot, 11);
        if (e.sprite === 'dogUncle') {
          footShade(sx + 33, foot, 10);
          ctx.drawImage(sprite(`dog-${beat % 2}`, () => drawDog(beat % 2)), sx + 18, foot - 18);
        }
        if (e.sprite === 'ballKid') ctx.drawImage(sprite('ball', drawBall), sx - 28, foot - 10 - (beat % 2) * 5);
        const happy = s.happy && i === s.step;
        const hop = happy ? Math.round(Math.abs(Math.sin(t * 5)) * 4) : 0;
        const img = charSprite(e.sprite, toCar > 0 ? { walk: ((Math.floor(cam / 9) % 4) + 4) % 4 } : { breathe: !still && (beat + i) % 2 === 1 });
        ctx.save();
        if (toCar > 0) ctx.translate(sx - CX, foot - FOOT - 1); // เดินไปที่รถ: หันขวา
        else {
          ctx.translate(sx + CX, foot - FOOT - 1 - hop);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(img, 0, 0);
        ctx.restore();
        if (happy) for (const k of [0, 1, 2]) {
          const rise = still ? 8 + k * 6 : (t * 14 + k * 11) % 32;
          ctx.drawImage(love, sx + (k % 2 ? 14 : -24) + Math.round(Math.sin(t * 2 + k) * 2), Math.round(foot - 18 - rise));
        }
      });
      if (onTuk) return; // ตัวเอกนั่งอยู่ในรถ
      // ตัวเอก (หันขวา)
      footShade(geo.HX, foot, 10);
      const walking = s.walking && !onTrain;
      const walk = walking ? ((Math.floor(cam / 9) % 4) + 4) % 4 : undefined;
      ctx.drawImage(charSprite(s.hero, walk === undefined ? { breathe: !still && beat % 2 === 0 } : { walk }), geo.HX - CX, foot - FOOT - 1);
      // ฝุ่นตอนเดิน
      if (walking) {
        ctx.fillStyle = '#f3e6c8';
        const k = ((Math.floor(cam / 3) % 6) + 6) % 6;
        ctx.fillRect(geo.HX - 12 - k, foot - 2 - Math.floor(k / 2), 2, 2);
        ctx.fillRect(geo.HX - 8 - k, foot - 1, 1, 1);
      }
    };

    let raf = 0;
    let timer = 0;
    let last = -100;
    // โหมดเบาสำหรับ Pi: เดิน = ไม่เกิน ~30 ภาพ/วินาที, ดีใจ = 5 ภาพ/วินาที, ยืนคุย = ~1.6 ภาพ/วินาที (แค่หายใจ), เปิดหน้าต่าง = หยุดวาด
    const loop = (ms: number) => {
      const { walking, happy, paused } = stateRef.current;
      if (!walking || ms - last >= 28) {
        draw(ms);
        last = ms;
      }
      if (walking) raf = requestAnimationFrame(loop);
      else if (!still && !paused) timer = window.setTimeout(() => { raf = requestAnimationFrame(loop); }, happy ? 200 : 620);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [route, geo, seed, still, camRef, state.walking, state.happy, state.step, state.hero, state.paused]);

  return <canvas ref={ref} width={geo.VW} height={geo.VH} aria-hidden="true" style={{ position: 'absolute', left: 0, bottom: 0, width: geo.VW * geo.P, height: geo.VH * geo.P, imageRendering: 'pixelated' }} />;
};
