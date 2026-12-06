// มินิเกม "เดินทางเรียงประโยค" แบบ 8bit — เฉพาะ build ของ Raspberry Pi (/ai2/ บน Pi, __SB_OFFLINE__)
// ไม่ใช้กล้องและไม่ใช้ AI: เด็ก (9-12 ปี) เลือกตัวละครชาย/หญิง → สุ่มเส้นทาง 1 ใน 5 → เดินไปเรื่อยๆ (ฉากเลื่อนตาม)
// เจอคนทีละคน 3 คน คนนั้นพูด/ถามเป็นบอลลูนเหนือหัว แล้วเด็กกดเปิดหน้าต่าง (popup) ลาก/แตะการ์ดคำเรียงเป็นประโยคภาษาไทย
// ลงท้ายด้วย ครับ/ค่ะ ตามเพศที่เลือก — ข้อมูลเส้นทาง/ประโยคอยู่ใน components/minigame/miniGameData.ts
//
// ฉากเลื่อนด้วย requestAnimationFrame แล้วแก้ transform ของชั้นฉากตรงๆ (ไม่ re-render React ทุกเฟรม) จึงลื่นบน Pi
// และไม่โดนโหมดเบา (.sb-lite ปิด transition) — ชั้นหลังเลื่อนช้ากว่าชั้นหน้า (parallax) สีฟ้าค่อยๆ เปลี่ยนตามระยะทาง
// ต้นไม้/ร้าน/บ้านระหว่างทางสุ่มตำแหน่งใหม่ทุกครั้งที่ออกเดินทาง แต่ละช่วงทางมีบรรยากาศต่างกัน (บ้าน ถนน ตลาด สวน ทุ่งนา ทางรถไฟ)
//
// เข้าถึงได้ตาม WCAG 2.2 AA: ทุกการลากทำได้ด้วยการแตะแทน (2.5.7) และคีย์บอร์ด (การ์ดเป็นปุ่ม), หน้าต่างเรียงประโยคเป็น dialog
// ที่ย้ายโฟกัสเข้าไปและปิดด้วย Esc ได้, ไม่มีการจับเวลา (เด็กกดไปต่อเอง), ไม่มีอะไรกะพริบ, ถูก/ผิดบอกด้วย ✓/✗ + ข้อความ,
// ไม่มีเสียง (ผู้ใช้หลักเป็นเด็กหูหนวก), บทพูดอ่านผ่าน aria-live และเคารพ prefers-reduced-motion (ข้ามการเดิน)
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CLOUD_ROWS, SUN_ROWS, COMPANIONS, Character, HILLS, PLACES, PROPS, PixelArt, Place, charCompanion, type CharKey } from '../components/minigame/pixelArt';
import { HERO_SPRITE, PARTICLE, ROUTES, THEME_PROPS, starsFor, type Hero, type Line, type Route } from '../components/minigame/miniGameData';

type Card = { id: number; text: string };
type Board = { slots: (Card | null)[]; bank: Card[]; locked: boolean[]; wrong: boolean[] };
type Phase = 'intro' | 'walking' | 'talk' | 'checking' | 'correct' | 'arrived';
type Screen = 'hero' | 'spin' | 'play';

const HERO_KEY = 'sb-minigame-hero';
const BEST_KEY = 'sb-minigame-best';
const LAST_KEY = 'sb-minigame-last';

const WALK_SPEED = 380; // px/วินาที

// สีชุด 8bit (ตัวอักษรทุกคู่ contrast ≥ 4.5:1)
const INK = '#1d1d1d';
const NAVY = '#1d2b53';
const YELLOW = '#ffcc00';
const PAPER = '#fff8e1';

const readJSON = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const writeJSON = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* โหมดส่วนตัว/พื้นที่เต็ม: ไม่บันทึกก็เล่นต่อได้ */
  }
};

const shuffle = <T,>(items: T[]): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

// สุ่มแบบกำหนด seed ได้ (ฉากเดิมไม่สุ่มใหม่ทุกครั้งที่ re-render)
const seededRandom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const mixColor = (a: string, b: string, t: number) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
};

const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// คำตอบที่ถูกทุกแบบ (เติม ครับ/ค่ะ ท้ายประโยค)
const acceptedFor = (line: Line, hero: Hero) => line.answers.map((words) => [...words, PARTICLE[hero]]);

// การ์ด: คำในประโยค + ครับ/ค่ะ + การ์ดหลอก (ถ้ามี) สลับลำดับโดยไม่ให้บังเอิญเรียงถูกอยู่แล้ว
function newBoard(line: Line, hero: Hero): Board {
  const accepted = acceptedFor(line, hero);
  const words = [...accepted[0], ...(line.decoy ? [line.decoy] : [])];
  const cards = words.map((text, id) => ({ id, text }));
  let bank = shuffle(cards);
  for (let tries = 0; tries < 20 && accepted.some((ans) => ans.join('|') === bank.map((c) => c.text).join('|')); tries++) {
    bank = shuffle(cards);
  }
  const n = accepted[0].length;
  return { slots: Array(n).fill(null), bank, locked: Array(n).fill(false), wrong: Array(n).fill(false) };
}

// ตำแหน่งในโลกของเกม (ขึ้นกับความกว้างฉาก W): ตัวเอกยืนที่ HX บนจอเสมอ ฉากเลื่อนผ่านไป
// คนที่ i อยู่ห่างกัน 1 ความกว้างจอ (L) จึงเห็นทีละคน ตอนคุยกัน คนนั้นอยู่ที่ NX บนจอ
// ขนาดพิกเซล (U) ปรับตามความสูงฉาก: จอ Pi (ฉากสูง ~600px) ได้ U = 8 → ตัวละครผู้ใหญ่สูง 192px
function geometry(W: number, H: number, count: number) {
  const U = Math.min(8, Math.max(5, Math.floor(H / 76)));
  const HX = Math.round(Math.max(140, W * 0.14));
  const NX = Math.round(W * 0.58);
  const L = Math.max(W, 720);
  const npcWorld = (i: number) => NX + (i + 1) * L;
  const endWorld = NX + (count + 1) * L;
  const camEnd = endWorld - HX - U * 25;
  const stopCam = (s: number) => (s < 0 ? 0 : s >= count ? camEnd : (s + 1) * L);
  return {
    W, U, HX, NX, L, npcWorld, endWorld, camEnd, stopCam,
    worldWidth: endWorld + W + 400,
    bubbleMax: Math.min(400, NX - HX - 40),
    feet: Math.round(U * 7.6), // เท้าตัวละครอยู่กลางทางเดิน
    front: Math.round(U * 5.6), // หญ้าด้านหน้าทางเดิน
    pathTop: Math.round(U * 13.3), // ขอบบนของทางเดิน = ที่ตั้งของบ้าน/ร้าน
    groundH: Math.round(U * 20.3), // พื้นหญ้าด้านหลังทางเดินถึงเส้นขอบฟ้า
  };
}
type Geo = ReturnType<typeof geometry>;

// ---------- ชิ้นส่วนหน้าตา 8bit ----------
const pixelPanel: React.CSSProperties = {
  backgroundColor: NAVY,
  color: '#ffffff',
  border: '4px solid #ffffff',
  boxShadow: `0 0 0 4px ${NAVY}`,
  borderRadius: '2px',
};

const PixelButton = React.forwardRef<HTMLButtonElement, { onClick: () => void; children: React.ReactNode; variant?: 'primary' | 'plain'; big?: boolean; disabled?: boolean; bob?: boolean }>(
  ({ onClick, children, variant = 'primary', big, disabled, bob }, ref) => (
    <button
      ref={ref}
      type="button"
      className={`sb-mg-btn${bob ? ' sb-mg-bob' : ''}`}
      onClick={onClick}
      disabled={disabled}
      style={{
        fontFamily: 'inherit',
        fontSize: big ? '22px' : '16px',
        fontWeight: 800,
        color: INK,
        backgroundColor: variant === 'primary' ? YELLOW : '#ffffff',
        border: `4px solid ${INK}`,
        borderRadius: '2px',
        boxShadow: `4px 4px 0 ${INK}`,
        padding: big ? '12px 28px' : '8px 18px',
        minHeight: big ? '60px' : '48px',
        cursor: disabled ? 'default' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        touchAction: 'manipulation',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </button>
  )
);

const Stars: React.FC<{ count: number; size?: number }> = ({ count, size = 22 }) => (
  <span aria-label={`${count} ดาว จาก 3`} role="img" style={{ fontSize: `${size}px`, letterSpacing: '2px', lineHeight: 1 }}>
    {[0, 1, 2].map((i) => (
      <span key={i} aria-hidden="true" style={{ color: i < count ? '#e09f00' : '#9aa5b1' }}>{i < count ? '★' : '☆'}</span>
    ))}
  </span>
);

const SrOnly: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>{children}</div>
);

// บอลลูนคำพูดเหนือหัว (say) หรือบอลลูนความคิด (think = สถานการณ์ที่หนูต้องถามเอง)
const Bubble: React.FC<{ name?: string; text: string; kind?: 'say' | 'think'; maxWidth: number; left: number; tail: number }> = ({ name, text, kind = 'say', maxWidth, left, tail }) => (
  <div aria-hidden="true" style={{ position: 'absolute', bottom: 'calc(100% + 18px)', left, width: 'max-content', maxWidth, zIndex: 3 }}>
    <div
      style={{
        backgroundColor: kind === 'think' ? '#f1f5ff' : '#ffffff',
        border: `4px ${kind === 'think' ? 'dashed' : 'solid'} ${INK}`,
        boxShadow: `4px 4px 0 ${INK}`,
        padding: '8px 14px',
        color: INK,
      }}
    >
      {name && <div style={{ fontSize: '15px', fontWeight: 800, color: '#7a2e00', marginBottom: '2px' }}>{name}</div>}
      <div style={{ fontSize: '21px', fontWeight: 800, lineHeight: 1.4 }}>{text}</div>
    </div>
    {kind === 'say' ? (
      <div style={{ position: 'absolute', left: tail - 9, bottom: '-14px', width: '18px', height: '18px', backgroundColor: '#ffffff', borderRight: `4px solid ${INK}`, borderBottom: `4px solid ${INK}`, transform: 'rotate(45deg)' }} />
    ) : (
      <>
        <div style={{ position: 'absolute', left: tail - 6, bottom: '-16px', width: '12px', height: '12px', backgroundColor: '#f1f5ff', border: `3px solid ${INK}` }} />
        <div style={{ position: 'absolute', left: tail - 14, bottom: '-30px', width: '8px', height: '8px', backgroundColor: '#f1f5ff', border: `3px solid ${INK}` }} />
      </>
    )}
  </div>
);

// CSS ของเกม: ปุ่มยุบตอนกด, ปุ่มที่ต้องกดต่อขยับขึ้นลงช้าๆ ให้เด็กสังเกต (โหมดเบา .sb-lite ย่อแอนิเมชันทั้งเว็บเหลือ 1ms
// แต่ปุ่มนี้เป็นชิ้นเล็ก selector ยาวกว่าจึงชนะ) — ปิดเมื่อผู้ใช้ตั้งลดการเคลื่อนไหว
const GAME_CSS = `
.sb-mg-btn:active:not(:disabled) { transform: translate(3px, 3px); box-shadow: 1px 1px 0 ${INK} !important; }
.sb-mg-card { touch-action: none; user-select: none; -webkit-user-select: none; }
@keyframes sb-mg-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
.sb-mg-bob, .sb-lite .sb-mg-bob { animation: sb-mg-bob 1.4s ease-in-out infinite !important; animation-duration: 1.4s !important; animation-iteration-count: infinite !important; }
@media (prefers-reduced-motion: reduce) { .sb-mg-bob, .sb-lite .sb-mg-bob { animation: none !important; } }
`;

// ฉากระหว่างทาง: ต้นไม้/ร้าน/บ้าน ฯลฯ ตามบรรยากาศของแต่ละช่วง วางเว้นที่ยืนของคนที่เจอ
function buildScenery(route: Route, geo: Geo, seed: number): React.ReactNode[] {
  const rand = seededRandom(seed);
  const out: React.ReactNode[] = [];
  const n = route.encounters.length;
  for (let s = 0; s <= n; s++) {
    const theme = route.themes[Math.min(s, route.themes.length - 1)];
    const kinds = THEME_PROPS[theme];
    let x = s === 0 ? geo.HX + geo.U * 28 : geo.npcWorld(s - 1) + geo.U * 50;
    const x1 = s < n ? geo.npcWorld(s) - geo.U * 25 : geo.endWorld - 60;
    // จุดที่ตัวเอกยืนคุยในช่วงนี้: ไม่วางของสูงๆ ไว้ข้างหลังหัว (ดูเหมือนใส่หมวก)
    const heroAt = geo.stopCam(s) + geo.HX;
    x += rand() * 60;
    while (x < x1) {
      const kind = kinds[Math.floor(rand() * kinds.length)];
      const spec = PROPS[kind];
      const scale = Math.round((spec.scale * geo.U) / 6);
      const w = spec.rows[0].length * scale;
      if (x + w > x1) break;
      if (x < heroAt + geo.U * 22 && x + w > heroAt - geo.U * 6) {
        x = heroAt + geo.U * 22;
        continue;
      }
      const palette = spec.palettes[Math.floor(rand() * spec.palettes.length)];
      out.push(
        <div key={`p${s}-${Math.round(x)}`} style={{ position: 'absolute', left: Math.round(x), bottom: kind === 'field' ? geo.pathTop - 2 : geo.pathTop + Math.round(geo.U * 0.8) }}>
          <PixelArt rows={spec.rows} palette={palette} scale={scale} />
        </div>
      );
      x += w + geo.U * 4 + rand() * geo.U * 24;
    }
  }
  return out;
}

// คนที่เจอ + ของประจำตัว (รถ หมา ลูกบอล ฯลฯ) — memo ไว้ ไม่วาดใหม่ระหว่างเดิน
const Npc: React.FC<{ who: CharKey; scale: number }> = React.memo(({ who, scale }) => {
  const comp = charCompanion(who);
  const spec = comp ? COMPANIONS[comp.key] : null;
  const compScale = comp && (comp.key === 'ball' || comp.key === 'flowers') ? scale - 1 : scale;
  return (
    <>
      <Character who={who} scale={scale} />
      {comp && spec && (
        <div aria-hidden="true" style={{ position: 'absolute', bottom: comp.key === 'ball' ? -2 : 0, ...(comp.side === 'right' ? { left: 16 * scale + 10 } : { right: 16 * scale + 6 }) }}>
          <PixelArt rows={spec.rows} palette={spec.palette} scale={compScale} />
        </div>
      )}
    </>
  );
});

// ---------- ตัวเกม ----------
export const MiniGamePage: React.FC = () => {
  const [screen, setScreen] = useState<Screen>('hero');
  const [hero, setHero] = useState<Hero>(() => readJSON<Hero>(HERO_KEY, 'boy'));
  const [best, setBest] = useState<number[]>(() => readJSON<number[]>(BEST_KEY, [0, 0, 0, 0, 0]));

  // หน้าสุ่มเส้นทาง
  const [spinIdx, setSpinIdx] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);

  // ระหว่างเดินทาง
  const [routeIdx, setRouteIdx] = useState(0);
  const [lineIdx, setLineIdx] = useState<number[]>([]); // บทพูดที่สุ่มได้ของแต่ละคน
  const [seed, setSeed] = useState(1);
  const [step, setStep] = useState(0); // คนที่กำลังคุยด้วย (0..2)
  const [phase, setPhase] = useState<Phase>('intro');
  const [popupOpen, setPopupOpen] = useState(false);
  const [walkFrame, setWalkFrame] = useState(false);
  const [board, setBoard] = useState<Board>({ slots: [], bank: [], locked: [], wrong: [] });
  const [missedThisOne, setMissedThisOne] = useState(false);
  const [firstTry, setFirstTry] = useState(0);
  const [lastStars, setLastStars] = useState(0);

  // ฉาก
  const sceneRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const hillsRef = useRef<HTMLDivElement>(null);
  const cloudsRef = useRef<HTMLDivElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);
  const camRef = useRef(0);
  const stopRef = useRef(-1); // จุดที่ยืนอยู่: -1 = ต้นทาง, 0..2 = คนที่ i, 3 = ปลายทาง
  const rafRef = useRef(0);
  const [size, setSize] = useState({ w: 1000, h: 600 });

  const actionRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  // ลากการ์ด
  const dragRef = useRef<{ card: Card; from: 'bank' | number; x: number; y: number; moved: boolean } | null>(null);
  // หลังลากเสร็จ เบราว์เซอร์อาจส่ง click ตามมา (หรือไม่ส่งถ้าปุ่มถูกย้ายไปแล้ว) จึงกัน click แค่ช่วงสั้นๆ หลังปล่อยนิ้ว
  const suppressClickUntilRef = useRef(0);
  const [ghost, setGhost] = useState<{ card: Card; x: number; y: number } | null>(null);

  const timersRef = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => {
    timersRef.current.push(window.setTimeout(fn, ms));
  };
  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    cancelAnimationFrame(rafRef.current);
  };
  useEffect(() => clearTimers, []);

  const route = ROUTES[routeIdx];
  const n = route.encounters.length;
  const enc = route.encounters[Math.min(step, n - 1)];
  const line = enc.lines[lineIdx[step] ?? 0];
  const particle = PARTICLE[hero];
  const heroSprite = HERO_SPRITE[hero];

  const geo = useMemo(() => geometry(size.w, size.h, n), [size, n]);

  // วัดความกว้างฉาก
  useLayoutEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    const measure = () => setSize((cur) => (cur.w === el.clientWidth && cur.h === el.clientHeight ? cur : { w: el.clientWidth, h: el.clientHeight }));
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [screen]);

  // เลื่อนฉากไปที่ตำแหน่ง x (แก้ style ตรงๆ ไม่ผ่าน React)
  const applyCam = (x: number) => {
    camRef.current = x;
    if (worldRef.current) worldRef.current.style.transform = `translate3d(${-x}px,0,0)`;
    if (hillsRef.current) hillsRef.current.style.transform = `translate3d(${-x * 0.3}px,0,0)`;
    if (cloudsRef.current) cloudsRef.current.style.transform = `translate3d(${-x * 0.12}px,0,0)`;
    if (skyRef.current) skyRef.current.style.backgroundColor = mixColor(route.sky[0], route.sky[1], Math.min(1, Math.max(0, x / geo.camEnd)));
  };

  // ขนาดจอเปลี่ยน/เริ่มเส้นทางใหม่: วางฉากตรงจุดที่ยืนอยู่
  useLayoutEffect(() => {
    if (screen === 'play' && phase !== 'walking') applyCam(geo.stopCam(stopRef.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo, screen, routeIdx, seed]);

  // ท่าเดินสลับขา ระหว่างเดินเท่านั้น
  useEffect(() => {
    if (phase !== 'walking') {
      setWalkFrame(false);
      return;
    }
    const t = window.setInterval(() => setWalkFrame((f) => !f), 170);
    return () => window.clearInterval(t);
  }, [phase]);

  // เปิด popup → โฟกัสการ์ดใบแรก / ปิด → โฟกัสปุ่มในฉาก (สำหรับคนใช้คีย์บอร์ด)
  useEffect(() => {
    if (popupOpen) popupRef.current?.querySelector<HTMLButtonElement>('button[data-mg-bank]')?.focus();
    else if (screen === 'play') actionRef.current?.focus({ preventScroll: true });
  }, [popupOpen, screen, phase]);

  // ระหว่างเปิดหน้าต่าง: Esc ปิดได้จากทุกที่ และถ้าโฟกัสหลุด (ปุ่มการ์ดที่โฟกัสอยู่ถูกย้าย/ลบไป) ดึงกลับเข้ามาในหน้าต่าง
  useEffect(() => {
    if (!popupOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase === 'talk') setPopupOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [popupOpen, phase]);
  useEffect(() => {
    const dlg = popupRef.current;
    if (!popupOpen || !dlg || dlg.contains(document.activeElement)) return;
    (dlg.querySelector<HTMLButtonElement>('button[data-mg-bank]:not(:disabled)') ?? dlg).focus();
  }, [board, popupOpen]);

  // ---------- เลือกตัวละคร / สุ่มเส้นทาง ----------
  const chooseHero = (h: Hero) => {
    setHero(h);
    writeJSON(HERO_KEY, h);
    setPicked(null);
    setSpinIdx(null);
    setScreen('spin');
  };

  const spin = () => {
    if (spinning) return;
    clearTimers();
    const last = readJSON<number>(LAST_KEY, -1);
    const choices = ROUTES.map((_, i) => i).filter((i) => i !== last);
    const target = choices[Math.floor(Math.random() * choices.length)];
    setPicked(null);
    if (prefersReducedMotion()) {
      setSpinIdx(target);
      setPicked(target);
      return;
    }
    // ไล่ไฮไลต์ทีละเส้นทาง ช้าลงเรื่อยๆ จนหยุดที่เส้นที่สุ่มได้ (~2 วินาที ไม่กะพริบทั้งจอ)
    const start = spinIdx ?? 0;
    let total = 10;
    while ((start + total) % ROUTES.length !== target) total++;
    setSpinning(true);
    let elapsed = 0;
    for (let k = 1; k <= total; k++) {
      elapsed += 70 + 12 * k;
      const idx = (start + k) % ROUTES.length;
      later(() => {
        setSpinIdx(idx);
        if (k === total) {
          setSpinning(false);
          setPicked(target);
        }
      }, elapsed);
    }
  };

  const backToSpin = () => {
    clearTimers();
    setPopupOpen(false);
    setPicked(null);
    setSpinIdx(null);
    setScreen('spin');
  };

  const startRoute = (idx: number) => {
    clearTimers();
    writeJSON(LAST_KEY, idx);
    setRouteIdx(idx);
    setLineIdx(ROUTES[idx].encounters.map((e) => Math.floor(Math.random() * e.lines.length)));
    setSeed(Math.floor(Math.random() * 1e9));
    setStep(0);
    stopRef.current = -1;
    setPhase('intro');
    setPopupOpen(false);
    setFirstTry(0);
    setMissedThisOne(false);
    setBoard({ slots: [], bank: [], locked: [], wrong: [] });
    setScreen('play');
  };

  // เดินไปหาคนที่ next (หรือไปถึงปลายทางถ้าครบแล้ว) — ฉากเลื่อนด้วยความเร็วคงที่
  const walkTo = (next: number) => {
    clearTimers();
    const arriving = next >= n;
    const from = camRef.current;
    const to = geo.stopCam(next);
    const dur = prefersReducedMotion() ? 0 : (Math.abs(to - from) / WALK_SPEED) * 1000;
    setPhase('walking');
    setPopupOpen(false);
    const begin = performance.now();
    const finish = () => {
      stopRef.current = next;
      applyCam(to);
      if (arriving) {
        const stars = starsFor(firstTry);
        setLastStars(stars);
        const nextBest = best.map((b, i) => (i === routeIdx ? Math.max(b, stars) : b));
        setBest(nextBest);
        writeJSON(BEST_KEY, nextBest);
        setPhase('arrived');
        return;
      }
      setStep(next);
      setBoard(newBoard(route.encounters[next].lines[lineIdx[next] ?? 0], hero));
      setMissedThisOne(false);
      setPhase('talk');
    };
    if (dur === 0) {
      finish();
      return;
    }
    const tick = (now: number) => {
      const t = Math.min(1, (now - begin) / dur);
      applyCam(from + (to - from) * t);
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
      else finish();
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  // ---------- วาง/เอาการ์ดออก ----------
  const checkBoard = (b: Board) => {
    const accepted = acceptedFor(line, hero);
    const texts = b.slots.map((c) => c?.text ?? '');
    // เทียบกับคำตอบแบบที่ใกล้ที่สุด (กรณีมีหลายลำดับที่ถูก เช่น คำบอกเวลาไว้หน้า/ท้าย)
    const target = accepted.reduce((bestAns, ans) =>
      ans.filter((w, i) => w === texts[i]).length > bestAns.filter((w, i) => w === texts[i]).length ? ans : bestAns
    );
    const wrong = texts.map((w, i) => w !== target[i]);
    if (!wrong.some(Boolean)) {
      if (!missedThisOne) setFirstTry((k) => k + 1);
      setBoard({ ...b, locked: b.slots.map(() => true), wrong: b.slots.map(() => false) });
      setPhase('correct');
      later(() => setPopupOpen(false), 1100); // ให้เห็น ✓ ครบทุกช่องก่อน แล้วปิดหน้าต่างไปดูคนนั้นตอบกลับ
      return;
    }
    // ผิด: ช่องที่ผิดขึ้น ✗ ช่องที่ถูกขึ้น ✓ ค้างไว้ สักครู่การ์ดที่ผิดเด้งกลับกอง
    setMissedThisOne(true);
    setBoard({ ...b, wrong, locked: b.locked.map((l, i) => l || !wrong[i]) });
    setPhase('checking');
    later(() => {
      setBoard((cur) => {
        const back = cur.slots.filter((c, i): c is Card => !!c && wrong[i]);
        return { ...cur, slots: cur.slots.map((c, i) => (wrong[i] ? null : c)), bank: [...cur.bank, ...back], wrong: cur.wrong.map(() => false) };
      });
      setPhase('talk');
    }, 1400);
  };

  const commit = (next: Board) => {
    setBoard(next);
    if (next.slots.every(Boolean)) checkBoard(next);
  };

  // ย้ายการ์ดไปช่อง slot (ถ้าช่องมีการ์ดอยู่: มาจากกองการ์ด → การ์ดเดิมกลับกอง / มาจากอีกช่อง → สลับกัน)
  const placeCard = (card: Card, from: 'bank' | number, slot: number) => {
    if (phase !== 'talk' || board.locked[slot] || from === slot) return;
    const slots = [...board.slots];
    let bank = board.bank.filter((c) => c.id !== card.id);
    const occupant = slots[slot];
    if (from === 'bank') {
      if (occupant) bank = [...bank, occupant];
    } else {
      slots[from] = occupant;
    }
    slots[slot] = card;
    commit({ ...board, slots, bank });
  };

  const returnToBank = (slot: number) => {
    const card = board.slots[slot];
    if (phase !== 'talk' || !card || board.locked[slot]) return;
    const slots = [...board.slots];
    slots[slot] = null;
    commit({ ...board, slots, bank: [...board.bank, card] });
  };

  // แตะการ์ดในกอง → ลงช่องว่างช่องแรก
  const tapBankCard = (card: Card) => {
    const slot = board.slots.findIndex((c, i) => !c && !board.locked[i]);
    if (slot >= 0) placeCard(card, 'bank', slot);
  };

  const onCardPointerDown = (e: React.PointerEvent, card: Card, from: 'bank' | number) => {
    if (phase !== 'talk' || (typeof from === 'number' && board.locked[from])) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = { card, from, x: e.clientX, y: e.clientY, moved: false };
  };
  const onCardPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) d.moved = true;
    if (d.moved) setGhost({ card: d.card, x: e.clientX, y: e.clientY });
  };
  const onCardPointerUp = (e: React.PointerEvent) => {
    const d = dragRef.current;
    dragRef.current = null;
    setGhost(null);
    if (!d || !d.moved) return; // แตะเฉยๆ → ให้ onClick จัดการ (ใช้ได้กับคีย์บอร์ดด้วย)
    suppressClickUntilRef.current = performance.now() + 400;
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-mg-slot]');
    if (target) {
      placeCard(d.card, d.from, Number(target.getAttribute('data-mg-slot')));
    } else if (typeof d.from === 'number') {
      returnToBank(d.from); // ลากการ์ดออกจากช่องไปปล่อยที่อื่น = เอาคืนกอง
    }
  };
  const onCardPointerCancel = () => {
    dragRef.current = null;
    setGhost(null);
  };
  const clickGuard = (fn: () => void) => () => {
    if (performance.now() < suppressClickUntilRef.current) return;
    fn();
  };

  // ---------- ฉาก (สร้างครั้งเดียวต่อเส้นทาง/ขนาดจอ — ไม่วาดใหม่ระหว่างเดิน) ----------
  const scenery = useMemo(() => buildScenery(route, geo, seed), [route, geo, seed]);
  const hills = useMemo(() => {
    const hs = Math.round((geo.U * 4) / 3);
    const w = HILLS[0].length * hs;
    const count = Math.ceil((geo.W + geo.camEnd * 0.3 + 400) / w);
    return Array.from({ length: count }, (_, i) => (
      <div key={i} style={{ position: 'absolute', left: i * w, bottom: 0 }}>
        <PixelArt rows={HILLS} palette={{ h: route.hills }} scale={hs} flip={i % 2 === 1} />
      </div>
    ));
  }, [geo, route]);
  const clouds = useMemo(() => {
    const rand = seededRandom(seed + 7);
    const out: React.ReactNode[] = [];
    const span = geo.W + geo.camEnd * 0.12 + 400;
    for (let x = rand() * 200; x < span; x += 260 + rand() * 300) {
      out.push(
        <div key={Math.round(x)} style={{ position: 'absolute', left: Math.round(x), top: Math.round(14 + rand() * 90) }}>
          <PixelArt rows={CLOUD_ROWS} palette={{ w: '#ffffff' }} scale={rand() > 0.5 ? geo.U : geo.U - 1} />
        </div>
      );
    }
    return out;
  }, [geo, seed]);

  // ---------- หน้าจอ: เลือกตัวละคร ----------
  if (screen === 'hero') {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '22px', padding: '8px' }}>
        <style>{GAME_CSS}</style>
        <div style={{ ...pixelPanel, padding: '14px 28px', textAlign: 'center' }}>
          <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 800, letterSpacing: '1px' }}>เกมเดินทางเรียงประโยค</h1>
          <p style={{ margin: '6px 0 0 0', fontSize: '17px', fontWeight: 700, color: YELLOW }}>เลือกตัวละครของเราก่อนออกเดินทาง</p>
        </div>
        <div style={{ display: 'flex', gap: '28px', flexWrap: 'wrap', justifyContent: 'center' }}>
          {(['boy', 'girl'] as const).map((h) => (
            <button
              key={h}
              type="button"
              className="sb-mg-btn"
              onClick={() => chooseHero(h)}
              aria-label={h === 'boy' ? 'เด็กผู้ชาย พูดลงท้ายว่า ครับ' : 'เด็กผู้หญิง พูดลงท้ายว่า ค่ะ'}
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', padding: '20px 30px', minWidth: '210px',
                backgroundColor: h === 'boy' ? '#cfe8ff' : '#ffd9e8', border: `4px solid ${INK}`, borderRadius: '2px', boxShadow: `6px 6px 0 ${INK}`,
                cursor: 'pointer', fontFamily: 'inherit', color: INK, touchAction: 'manipulation',
              }}
            >
              <Character who={HERO_SPRITE[h]} scale={8} />
              <span style={{ fontSize: '24px', fontWeight: 800 }}>{h === 'boy' ? 'เด็กผู้ชาย' : 'เด็กผู้หญิง'}</span>
              <span style={{ fontSize: '16px', fontWeight: 700 }}>พูดลงท้ายว่า “{PARTICLE[h]}”</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ---------- หน้าจอ: สุ่มเส้นทาง ----------
  if (screen === 'spin') {
    const pickedRoute = picked !== null ? ROUTES[picked] : null;
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '20px', padding: '8px' }}>
        <style>{GAME_CSS}</style>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <Character who={heroSprite} scale={5} />
          <div style={{ ...pixelPanel, padding: '10px 20px' }}>
            <p style={{ margin: 0, fontSize: '22px', fontWeight: 800 }}>วันนี้จะไปไหนดีนะ?</p>
            <p style={{ margin: '2px 0 0 0', fontSize: '16px', fontWeight: 700, color: YELLOW }}>กดสุ่ม แล้วดูว่าได้เส้นทางไหน</p>
          </div>
        </div>

        <div role="list" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
          {ROUTES.map((r, i) => {
            const lit = spinIdx === i;
            return (
              <div
                key={i}
                role="listitem"
                aria-current={picked === i ? 'true' : undefined}
                style={{
                  width: '176px', padding: '10px 8px', backgroundColor: lit ? YELLOW : '#ffffff', border: `4px solid ${INK}`, borderRadius: '2px',
                  boxShadow: lit ? `0 0 0 4px #ffffff, 0 0 0 8px ${INK}` : `4px 4px 0 ${INK}`, color: INK,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px' }}>
                  <Place place={r.from} scale={3} />
                  <span aria-hidden="true" style={{ fontSize: '20px', fontWeight: 800, marginBottom: '12px' }}>→</span>
                  <Place place={r.to} scale={3} />
                </div>
                <span style={{ fontSize: '15px', fontWeight: 800, textAlign: 'center', lineHeight: 1.35, whiteSpace: 'nowrap' }}>
                  จาก{PLACES[r.from].name}
                  <br />
                  ไป{PLACES[r.to].name}
                </span>
                <Stars count={best[i] ?? 0} size={18} />
              </div>
            );
          })}
        </div>

        <SrOnly>{pickedRoute ? `ได้เส้นทาง ${PLACES[pickedRoute.from].name} ไป ${PLACES[pickedRoute.to].name}` : spinning ? 'กำลังสุ่ม' : ''}</SrOnly>

        {pickedRoute ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
            <p style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: INK }}>
              ได้เส้นทาง: {PLACES[pickedRoute.from].name} → {PLACES[pickedRoute.to].name}
            </p>
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', justifyContent: 'center' }}>
              <PixelButton big onClick={() => startRoute(picked!)}>ออกเดินทาง! ▶</PixelButton>
              <PixelButton variant="plain" onClick={spin}>🎲 สุ่มใหม่</PixelButton>
            </div>
          </div>
        ) : (
          <PixelButton big onClick={spin} disabled={spinning}>{spinning ? 'กำลังสุ่ม...' : '🎲 สุ่มสถานที่'}</PixelButton>
        )}

        <PixelButton variant="plain" onClick={() => { clearTimers(); setSpinning(false); setScreen('hero'); }}>เปลี่ยนตัวละคร</PixelButton>
      </div>
    );
  }

  // ---------- หน้าจอ: ระหว่างเดินทาง ----------
  const talking = phase === 'talk' || phase === 'checking' || phase === 'correct';
  const isLast = step === n - 1;
  const doneCount = phase === 'arrived' ? n : phase === 'correct' ? step + 1 : phase === 'intro' ? 0 : step;
  const verb = line.ask ? 'ตอบ' : 'ถาม';

  // บอลลูนเหนือหัว: คนที่เจอพูด/ถาม (ตอบถูกแล้ว = ตอบกลับ), ตัวเอกพูดประโยคที่เรียงได้ (เขียนติดกันแบบภาษาไทยจริง)
  const npcSays = talking ? (phase === 'correct' ? line.reply : line.ask ?? line.greet ?? '') : '';
  const heroBubble: { text: string; kind: 'say' | 'think' } | null =
    phase === 'intro' ? { text: `ไป${PLACES[route.to].name}กันเถอะ!`, kind: 'say' }
    : phase === 'correct' && !popupOpen ? { text: board.slots.map((c) => c?.text ?? '').join(''), kind: 'say' }
    : (phase === 'talk' || phase === 'checking') && line.situation ? { text: line.situation, kind: 'think' }
    : null;

  const announce =
    phase === 'intro' ? `ออกเดินทางจาก${PLACES[route.from].name} ไป${PLACES[route.to].name}`
    : phase === 'walking' ? 'กำลังเดิน'
    : phase === 'arrived' ? `ถึง${PLACES[route.to].name}แล้ว ได้ ${lastStars} ดาว`
    : phase === 'correct' ? `ถูกต้อง ${enc.who} ตอบว่า ${line.reply}`
    : `${enc.who} พูดว่า ${npcSays}${line.situation ? ` สถานการณ์: ${line.situation}` : ''}`;

  const hint =
    phase === 'checking' ? 'ยังไม่ถูก ✗ คำที่มีกากบาทจะกลับไปที่กอง ลองใหม่นะ'
    : phase === 'correct' ? 'ถูกต้อง! เก่งมาก ✓'
    : `ลากหรือแตะการ์ด เรียงเป็นประโยค${verb}${enc.who} (ลงท้ายด้วย “${particle}”)`;

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px', minHeight: 0, position: 'relative' }}>
      <style>{GAME_CSS}</style>
      <SrOnly>{announce}</SrOnly>

      {/* แถบบน: เส้นทาง + ความคืบหน้า */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '18px', fontWeight: 800, color: INK }}>{PLACES[route.from].name} → {PLACES[route.to].name}</span>
        <span style={{ fontSize: '14px', fontWeight: 700, color: '#3d4a5c' }}>ฝึก: {route.skill}</span>
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: '15px', fontWeight: 800, color: INK }} aria-label={`คุยแล้ว ${doneCount} จาก ${n} คน`}>
          {route.encounters.map((_, i) => (
            <span key={i} aria-hidden="true" style={{ display: 'inline-block', width: '18px', height: '18px', marginLeft: '5px', border: `3px solid ${INK}`, backgroundColor: i < doneCount ? '#2a9d8f' : '#ffffff', verticalAlign: 'middle' }} />
          ))}
          <span style={{ marginLeft: '8px' }}>{doneCount}/{n}</span>
        </span>
        <PixelButton variant="plain" onClick={backToSpin}>ออกจากเส้นทาง</PixelButton>
      </div>

      {/* ฉาก 8bit เลื่อนได้ */}
      <div ref={sceneRef} style={{ position: 'relative', flex: 1, minHeight: '380px', overflow: 'hidden', border: `4px solid ${INK}` }}>
        <div ref={skyRef} aria-hidden="true" style={{ position: 'absolute', inset: 0, backgroundColor: route.sky[0] }} />
        <div aria-hidden="true" style={{ position: 'absolute', left: Math.round(geo.W * 0.36), top: 24 }}><PixelArt rows={SUN_ROWS} palette={{ Y: route.sun }} scale={geo.U} /></div>
        <div ref={cloudsRef} aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, height: '100%', willChange: 'transform' }}>{clouds}</div>
        <div ref={hillsRef} aria-hidden="true" style={{ position: 'absolute', left: 0, bottom: geo.groundH - 4, willChange: 'transform' }}>{hills}</div>

        {/* โลกของเกม: พื้น + ของประกอบฉาก + ต้นทาง/ปลายทาง + คนที่เจอ */}
        <div ref={worldRef} style={{ position: 'absolute', left: 0, bottom: 0, top: 0, width: geo.worldWidth, willChange: 'transform' }}>
          <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: geo.pathTop, height: geo.groundH - geo.pathTop, backgroundColor: '#6ab04c' }} />
          <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: geo.front, height: geo.pathTop - geo.front, backgroundColor: '#d9b77a', backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 56px, #c9a465 56px 66px)', borderTop: '4px solid #b08a4e', borderBottom: '4px solid #b08a4e', boxSizing: 'border-box' }} />
          <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: geo.front, backgroundColor: '#5a9e3a', backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 22px, #4f8f33 22px 28px)' }} />

          <div aria-hidden="true">{scenery}</div>

          <div aria-hidden="true" style={{ position: 'absolute', left: geo.HX - 16 * Math.round(geo.U * 1.5) - 8, bottom: geo.pathTop - 4 }}><Place place={route.from} scale={Math.round(geo.U * 1.5)} /></div>
          <div aria-hidden="true" style={{ position: 'absolute', left: geo.endWorld, bottom: geo.pathTop - 4 }}><Place place={route.to} scale={Math.round(geo.U * 1.5)} /></div>

          {route.encounters.map((e, i) => (
            <div key={i} style={{ position: 'absolute', left: geo.npcWorld(i), bottom: geo.feet }}>
              <div style={{ position: 'relative' }}>
                <Npc who={e.sprite} scale={geo.U} />
                {i === step && npcSays && <Bubble name={e.who} text={npcSays} maxWidth={geo.bubbleMax} left={-40} tail={40 + geo.U * 8} />}
              </div>
            </div>
          ))}
        </div>

        {/* ตัวเอก (อยู่กับที่บนจอ ฉากเลื่อนผ่าน) */}
        <div style={{ position: 'absolute', left: geo.HX, bottom: geo.feet, zIndex: 2 }}>
          <div style={{ position: 'relative' }}>
            <Character who={heroSprite} scale={geo.U} step={walkFrame} />
            {heroBubble && <Bubble name={heroBubble.kind === 'think' ? 'หนูต้องถามเอง' : undefined} text={heroBubble.text} kind={heroBubble.kind} maxWidth={geo.bubbleMax} left={-24} tail={24 + geo.U * 8} />}
          </div>
        </div>

        {/* ปุ่มในฉาก */}
        <div style={{ position: 'absolute', right: 18, top: 16, zIndex: 4 }}>
          {phase === 'intro' && <PixelButton ref={actionRef} big bob onClick={() => walkTo(0)}>เริ่มเดิน ▶</PixelButton>}
          {(phase === 'talk' || phase === 'checking') && !popupOpen && <PixelButton ref={actionRef} big bob onClick={() => setPopupOpen(true)}>✏️ เรียงประโยค{verb}</PixelButton>}
          {phase === 'correct' && !popupOpen && <PixelButton ref={actionRef} big bob onClick={() => walkTo(step + 1)}>{isLast ? `ไป${PLACES[route.to].name} ▶` : 'เดินต่อ ▶'}</PixelButton>}
        </div>
      </div>

      {/* หน้าต่างเรียงประโยค */}
      {popupOpen && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 20, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: '16px', backgroundColor: 'rgba(10,15,30,0.45)' }}>
          <div
            ref={popupRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sb-mg-popup-title"
            tabIndex={-1}
            style={{ width: '100%', maxWidth: '980px', backgroundColor: '#ffffff', border: `4px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '12px' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={{ backgroundColor: '#eef2f7', border: `3px solid ${INK}`, padding: '3px', flexShrink: 0 }}>
                <Character who={enc.sprite} scale={3} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flex: 1 }}>
                <span id="sb-mg-popup-title" style={{ fontSize: '16px', fontWeight: 800, color: '#7a2e00' }}>
                  {line.ask ? `${enc.who} ถามว่า` : `หนูต้องถาม${enc.who}เอง`}
                </span>
                <span style={{ fontSize: '22px', fontWeight: 800, color: INK, lineHeight: 1.4 }}>{line.ask ? `“${line.ask}”` : line.situation}</span>
              </div>
              {phase === 'talk' && <PixelButton variant="plain" onClick={() => setPopupOpen(false)}>✕ ดูฉาก</PixelButton>}
            </div>

            <p style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: phase === 'checking' ? '#b91c1c' : phase === 'correct' ? '#15803d' : INK }}>{hint}</p>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              {board.slots.map((card, i) => {
                const isWrong = board.wrong[i];
                const isLocked = board.locked[i];
                const bg = isWrong ? '#ffe3e3' : isLocked ? '#d8f3dc' : card ? PAPER : '#ffffff';
                const borderColor = isWrong ? '#b91c1c' : isLocked ? '#15803d' : card ? INK : '#5b6b80';
                return (
                  <div
                    key={i}
                    data-mg-slot={i}
                    style={{ position: 'relative', minWidth: '110px', minHeight: '64px', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: bg, border: `4px ${card ? 'solid' : 'dashed'} ${borderColor}`, borderRadius: '2px' }}
                  >
                    {card ? (
                      <button
                        type="button"
                        className="sb-mg-card"
                        aria-label={`${card.text} ช่องที่ ${i + 1}${isWrong ? ' ผิด' : isLocked ? ' ถูกแล้ว' : ' แตะเพื่อเอาออก'}`}
                        onPointerDown={(e) => onCardPointerDown(e, card, i)}
                        onPointerMove={onCardPointerMove}
                        onPointerUp={onCardPointerUp}
                        onPointerCancel={onCardPointerCancel}
                        onClick={clickGuard(() => returnToBank(i))}
                        style={{ width: '100%', minHeight: '56px', padding: '4px 14px', background: 'transparent', border: 'none', fontFamily: 'inherit', fontSize: '22px', fontWeight: 800, color: INK, cursor: isLocked ? 'default' : 'grab', opacity: ghost?.card.id === card.id ? 0.35 : 1 }}
                      >
                        {card.text}
                        {(isLocked || isWrong) && (
                          <span aria-hidden="true" style={{ position: 'absolute', top: '-12px', right: '-10px', width: '24px', height: '24px', lineHeight: '20px', textAlign: 'center', fontSize: '15px', fontWeight: 800, color: '#ffffff', backgroundColor: isWrong ? '#b91c1c' : '#15803d', border: `2px solid ${INK}` }}>
                            {isWrong ? '✗' : '✓'}
                          </span>
                        )}
                      </button>
                    ) : (
                      <span style={{ fontSize: '18px', fontWeight: 800, color: '#5b6b80' }}>{i + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', minHeight: '64px', padding: '10px', backgroundColor: '#e9eef5', border: `4px solid ${INK}` }} aria-label="กองการ์ดคำ" role="group">
              {board.bank.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  data-mg-bank=""
                  className="sb-mg-card sb-mg-btn"
                  aria-label={`การ์ด ${card.text}`}
                  onPointerDown={(e) => onCardPointerDown(e, card, 'bank')}
                  onPointerMove={onCardPointerMove}
                  onPointerUp={onCardPointerUp}
                  onPointerCancel={onCardPointerCancel}
                  onClick={clickGuard(() => tapBankCard(card))}
                  disabled={phase !== 'talk'}
                  style={{ minWidth: '96px', minHeight: '56px', padding: '4px 16px', backgroundColor: PAPER, border: `4px solid ${INK}`, borderRadius: '2px', boxShadow: `4px 4px 0 ${INK}`, fontFamily: 'inherit', fontSize: '22px', fontWeight: 800, color: INK, cursor: 'grab', opacity: ghost?.card.id === card.id ? 0.35 : 1 }}
                >
                  {card.text}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ถึงปลายทาง */}
      {phase === 'arrived' && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backgroundColor: 'rgba(10,15,30,0.45)' }}>
          <div role="dialog" aria-modal="true" aria-labelledby="sb-mg-done-title" style={{ ...pixelPanel, padding: '20px 36px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px' }}>
              <Place place={route.to} scale={7} />
              <Character who={heroSprite} scale={5} />
            </div>
            <h2 id="sb-mg-done-title" style={{ margin: 0, fontSize: '28px', fontWeight: 800 }}>ถึง{PLACES[route.to].name}แล้ว!</h2>
            <Stars count={lastStars} size={40} />
            <p style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: YELLOW }}>ตอบถูกตั้งแต่ครั้งแรก {firstTry} จาก {n} คน</p>
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '6px' }}>
              <PixelButton big onClick={backToSpin}>🎲 สุ่มเส้นทางใหม่</PixelButton>
              <PixelButton variant="plain" onClick={() => startRoute(routeIdx)}>เล่นเส้นทางนี้อีกครั้ง</PixelButton>
            </div>
          </div>
        </div>
      )}

      {/* การ์ดที่กำลังลาก (ตามนิ้ว) */}
      {ghost && (
        <div
          aria-hidden="true"
          style={{ position: 'fixed', left: ghost.x, top: ghost.y, transform: 'translate(-50%, -50%) rotate(-3deg)', pointerEvents: 'none', zIndex: 1000, minWidth: '96px', padding: '12px 16px', backgroundColor: YELLOW, border: `4px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, fontSize: '22px', fontWeight: 800, color: INK, textAlign: 'center' }}
        >
          {ghost.card.text}
        </div>
      )}
    </div>
  );
};

export default MiniGamePage;
