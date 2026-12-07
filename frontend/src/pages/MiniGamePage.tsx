// มินิเกม "เดินทางเรียงประโยค" แบบ 16bit — เฉพาะ build ของ Raspberry Pi (/ai2/ บน Pi, __SB_OFFLINE__)
// ไม่ใช้กล้องและไม่ใช้ AI: เด็ก (9-12 ปี) เลือกตัวละครชาย/หญิง → เลือกเส้นทาง 1 ใน 5 → เดินไปเรื่อยๆ (ฉากเลื่อนตาม)
// เจอคนทีละคน 3 คน คนนั้นพูด/ถามเป็นบอลลูนเหนือหัว แล้วเด็กกดเปิดหน้าต่าง (popup) ลาก/แตะการ์ดคำเรียงเป็นประโยคภาษาไทย
// ลงท้ายด้วย ครับ/ค่ะ ตามเพศที่เลือก — ข้อมูลเส้นทาง/ประโยคอยู่ใน components/minigame/miniGameData.ts
//
// คนแต่ละคนยืนอยู่ที่สถานที่ของตัวเอง (แม่หน้าบ้าน แม่ค้าที่ตลาด หมอในห้องตรวจ ฯลฯ)
// ฉากทั้งหมดวาดลง canvas ผืนเดียวใน components/minigame/GameScene.tsx (ไม่ re-render React ทุกเฟรม จึงลื่นบน Pi และไม่โดนโหมดเบา)
//
// เข้าถึงได้ตาม WCAG 2.2 AA: ทุกการลากทำได้ด้วยการแตะแทน (2.5.7) และคีย์บอร์ด (การ์ดเป็นปุ่ม), หน้าต่างเรียงประโยคเป็น dialog
// ที่ย้ายโฟกัสเข้าไปและปิดด้วย Esc ได้, ไม่มีการจับเวลา (เด็กกดไปต่อเอง), ไม่มีอะไรกะพริบ, ถูก/ผิดบอกด้วย ✓/✗ + ข้อความ,
// ไม่มีเสียง (ผู้ใช้หลักเป็นเด็กหูหนวก), บทพูดอ่านผ่าน aria-live และเคารพ prefers-reduced-motion (ข้ามการเดิน)
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Character, FEET, GameScene, PlaceArt, geometry } from '../components/minigame/GameScene';
import { charHeight } from '../components/minigame/characters';
import { HEROES, HERO_SPRITE, PARTICLE, PLACES, ROUTES, lineFor, particleFor, type Hero, type Line } from '../components/minigame/miniGameData';

type Card = { id: number; text: string };
type Board = { slots: (Card | null)[]; bank: Card[]; locked: boolean[]; wrong: boolean[] };
type Phase = 'intro' | 'walking' | 'talk' | 'checking' | 'correct' | 'arrived';
type Screen = 'hero' | 'routes' | 'play';

const HERO_KEY = 'sb-minigame-hero';


// สีชุดหน้าต่างเกม (ตัวอักษรทุกคู่ contrast ≥ 4.5:1)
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

const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// คำตอบที่ถูกทุกแบบ (เติม ครับ/ค่ะ ท้ายประโยค)
const acceptedFor = (line: Line, hero: Hero) => line.answers.map((words) => [...words, particleFor(hero, line)]);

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

// ---------- ชิ้นส่วนหน้าตา 16bit ----------
const pixelPanel: React.CSSProperties = {
  background: `linear-gradient(#3148a0, ${NAVY})`,
  color: '#ffffff',
  border: '4px solid #f4e3b0',
  boxShadow: `0 0 0 4px ${NAVY}, 0 8px 0 4px rgba(20,16,48,0.35)`,
  borderRadius: '10px',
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
        background: variant === 'primary' ? `linear-gradient(#ffe680, ${YELLOW} 50%, #f5ac00)` : 'linear-gradient(#ffffff, #e3e8f4)',
        border: `3px solid ${INK}`,
        borderRadius: '10px',
        boxShadow: `inset 0 3px 0 rgba(255,255,255,0.7), 0 5px 0 ${variant === 'primary' ? '#8a5a00' : '#6b7690'}`,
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
        borderRadius: '14px',
        boxShadow: '0 5px 0 rgba(20,16,48,0.35)',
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
        <div style={{ position: 'absolute', left: tail - 6, bottom: '-16px', width: '12px', height: '12px', backgroundColor: '#f1f5ff', border: `3px solid ${INK}`, borderRadius: '50%' }} />
        <div style={{ position: 'absolute', left: tail - 14, bottom: '-30px', width: '8px', height: '8px', backgroundColor: '#f1f5ff', border: `3px solid ${INK}`, borderRadius: '50%' }} />
      </>
    )}
  </div>
);

// CSS ของเกม: ปุ่มยุบตอนกด, ปุ่มที่ต้องกดต่อขยับขึ้นลงช้าๆ ให้เด็กสังเกต (โหมดเบา .sb-lite ย่อแอนิเมชันทั้งเว็บเหลือ 1ms
// แต่ปุ่มนี้เป็นชิ้นเล็ก selector ยาวกว่าจึงชนะ) — ปิดเมื่อผู้ใช้ตั้งลดการเคลื่อนไหว
const GAME_CSS = `
.sb-mg-btn:active:not(:disabled) { transform: translateY(4px); box-shadow: 0 1px 0 ${INK} !important; }
.sb-mg-card { touch-action: none; user-select: none; -webkit-user-select: none; }
@keyframes sb-mg-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
.sb-mg-bob, .sb-lite .sb-mg-bob { animation: sb-mg-bob 1.4s ease-in-out infinite !important; animation-duration: 1.4s !important; animation-iteration-count: infinite !important; }
@media (prefers-reduced-motion: reduce) { .sb-mg-bob, .sb-lite .sb-mg-bob { animation: none !important; } }
`;

// ---------- ตัวเกม ----------
export const MiniGamePage: React.FC = () => {
  const [screen, setScreen] = useState<Screen>('hero');
  const [hero, setHero] = useState<Hero>(() => readJSON<Hero>(HERO_KEY, 'boy'));

  // ระหว่างเดินทาง
  const [routeIdx, setRouteIdx] = useState(0);
  const [lineIdx, setLineIdx] = useState<number[]>([]); // บทพูดที่สุ่มได้ของแต่ละคน
  const [seed, setSeed] = useState(1);
  const [step, setStep] = useState(0); // คนที่กำลังคุยด้วย (0..2)
  const [phase, setPhase] = useState<Phase>('intro');
  const [popupOpen, setPopupOpen] = useState(false);
  const [board, setBoard] = useState<Board>({ slots: [], bank: [], locked: [], wrong: [] });
  const [learned, setLearned] = useState<string[]>([]); // ประโยคที่เรียงได้แล้ว (ทบทวนตอนถึงปลายทาง)

  // ฉาก
  const sceneRef = useRef<HTMLDivElement>(null);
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
  const line = useMemo(() => lineFor(enc.lines[lineIdx[step] ?? 0], hero), [enc, lineIdx, step, hero]);
  const particle = particleFor(hero, line);
  const heroSprite = HERO_SPRITE[hero];

  const geo = useMemo(() => geometry(size.w, size.h, route), [size, route]);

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

  // ขนาดจอเปลี่ยน/เริ่มเส้นทางใหม่: วางฉากตรงจุดที่ยืนอยู่
  useLayoutEffect(() => {
    if (screen === 'play' && phase !== 'walking') camRef.current = geo.stopCam(stopRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo, screen, routeIdx, seed]);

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

  // ---------- เลือกตัวละคร / เส้นทาง ----------
  const chooseHero = (h: Hero) => {
    setHero(h);
    writeJSON(HERO_KEY, h);
    setScreen('routes');
  };

  const backToRoutes = () => {
    clearTimers();
    setPopupOpen(false);
    setScreen('routes');
  };

  const startRoute = (idx: number) => {
    clearTimers();
    setRouteIdx(idx);
    setLineIdx(ROUTES[idx].encounters.map((e) => Math.floor(Math.random() * e.lines.length)));
    setSeed(Math.floor(Math.random() * 1e9));
    setStep(0);
    stopRef.current = -1;
    setPhase('intro');
    setPopupOpen(false);
    setLearned([]);
    setBoard({ slots: [], bank: [], locked: [], wrong: [] });
    setScreen('play');
  };

  // เดินไปหาคนที่ next (หรือไปถึงปลายทางถ้าครบแล้ว) — ฉากเลื่อนด้วยความเร็วคงที่
  const walkTo = (next: number) => {
    clearTimers();
    const arriving = next >= n;
    const from = camRef.current;
    const to = geo.stopCam(next);
    setPhase('walking');
    setPopupOpen(false);
    const begin = performance.now();
    const finish = () => {
      stopRef.current = next;
      camRef.current = to;
      if (arriving) {
        setPhase('arrived');
        return;
      }
      setStep(next);
      setBoard(newBoard(lineFor(route.encounters[next].lines[lineIdx[next] ?? 0], hero), hero));
        setPhase('talk');
    };
    if (prefersReducedMotion()) {
      finish();
      return;
    }
    // เดินทีละช่วง (เดิน → นั่งรถ → เดิน) ตอนนั่งรถออกตัวและจอดแบบนุ่มๆ
    const legs = geo.legsTo(next);
    let leg = 0;
    let legFrom = from;
    let legBegin = begin;
    const tick = (now: number) => {
      const { to: legTo, speed, ride } = legs[leg];
      const dur = (Math.abs(legTo - legFrom) / speed) * 1000 * (ride ? 1.25 : 1);
      const t = dur > 0 ? Math.min(1, Math.max(0, (now - legBegin) / dur)) : 1;
      camRef.current = legFrom + (legTo - legFrom) * (ride ? t * t * (3 - 2 * t) : t);
      if (t >= 1) {
        leg += 1;
        if (leg >= legs.length) {
          finish();
          return;
        }
        legFrom = legTo;
        legBegin = now;
      }
      rafRef.current = requestAnimationFrame(tick);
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
      setBoard({ ...b, locked: b.slots.map(() => true), wrong: b.slots.map(() => false) });
      setLearned((cur) => [...cur, texts.join(' ')]);
      setPhase('correct');
      later(() => setPopupOpen(false), 1100); // ให้เห็น ✓ ครบทุกช่องก่อน แล้วปิดหน้าต่างไปดูคนนั้นตอบกลับ
      return;
    }
    // ผิด: ช่องที่ผิดขึ้น ✗ ช่องที่ถูกขึ้น ✓ ค้างไว้ สักครู่การ์ดที่ผิดเด้งกลับกอง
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
              aria-label={`${HEROES[h].name} ${h === 'boy' ? 'เด็กผู้ชาย' : 'เด็กผู้หญิง'} ${HEROES[h].trait} แทนตัวว่า ${HEROES[h].me}`}
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', padding: '20px 30px', minWidth: '210px',
                backgroundColor: h === 'boy' ? '#cfe8ff' : '#ffd9e8', border: `4px solid ${INK}`, borderRadius: '14px', boxShadow: `inset 0 4px 0 rgba(255,255,255,0.8), 0 6px 0 ${INK}`,
                cursor: 'pointer', fontFamily: 'inherit', color: INK, touchAction: 'manipulation',
              }}
            >
              <Character who={HERO_SPRITE[h]} scale={4} />
              <span style={{ fontSize: '24px', fontWeight: 800 }}>{HEROES[h].name}</span>
              <span style={{ fontSize: '17px', fontWeight: 800, color: '#7a2e00' }}>{HEROES[h].trait}</span>
              <span style={{ fontSize: '16px', fontWeight: 700 }}>แทนตัวว่า “{HEROES[h].me}” ลงท้าย “{h === 'boy' ? 'ครับ' : 'ค่ะ / คะ'}”</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ---------- หน้าจอ: เลือกเส้นทาง ----------
  if (screen === 'routes') {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '18px', padding: '4px' }}>
        <style>{GAME_CSS}</style>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: '18px' }}>
          <Character who={heroSprite} scale={1.6} />
          <div style={{ ...pixelPanel, padding: '8px 22px' }}>
            <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 800 }}>วันนี้{HEROES[hero].name}จะไปไหนดีนะ?</h1>
            <p style={{ margin: '2px 0 0 0', fontSize: '16px', fontWeight: 700, color: YELLOW }}>แตะเลือกเส้นทางที่อยากไปได้เลย</p>
          </div>
          <PixelButton variant="plain" onClick={() => setScreen('hero')}>เปลี่ยนตัวละคร</PixelButton>
        </div>

        <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '980px' }}>
          {ROUTES.map((rt, i) => (
            <button
              key={i}
              type="button"
              className="sb-mg-btn"
              onClick={() => startRoute(i)}
              aria-label={`จาก${PLACES[rt.from].name} ไป${PLACES[rt.to].name}`}
              style={{
                width: '300px', padding: '10px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px',
                background: 'linear-gradient(#ffffff, #fff3d0)', border: `4px solid ${INK}`, borderRadius: '14px', boxShadow: `0 6px 0 ${INK}`,
                color: INK, fontFamily: 'inherit', cursor: 'pointer', touchAction: 'manipulation',
              }}
            >
              <PlaceArt set={PLACES[rt.to].set} width={264} />
              <span style={{ fontSize: '19px', fontWeight: 800, lineHeight: 1.35, whiteSpace: 'nowrap' }}>{PLACES[rt.from].name} → {PLACES[rt.to].name}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ---------- หน้าจอ: ระหว่างเดินทาง ----------
  const talking = phase === 'talk' || phase === 'checking' || phase === 'correct';
  const isLast = step === n - 1;
  const doneCount = phase === 'arrived' ? n : phase === 'correct' ? step + 1 : phase === 'intro' ? 0 : step;
  const verb = line.ask ? 'ตอบ' : 'ถาม';
  // วิธีไปหาคนถัดไป (ตอนกำลังเดินทาง step ยังเป็นคนก่อนหน้า)
  const link = phase === 'intro' || (phase === 'walking' && stopRef.current < 0) ? undefined : route.links?.[step];
  const goLabel = isLast ? `ไป${PLACES[route.to].name} ▶` : link === 'tuktuk' ? 'ขึ้นรถตุ๊กตุ๊ก ▶' : link === 'platform' ? 'ขึ้นรถไฟ ▶' : link === 'train' ? 'นั่งรถไฟต่อ ▶' : link === 'ward' ? 'ไปห้องตรวจ ▶' : 'เดินต่อ ▶';
  const travelText = link === 'tuktuk' ? 'นั่งรถไปโรงพยาบาล...' : link === 'train' ? 'นั่งรถไฟไปหาคุณยาย...' : link === 'platform' ? 'กำลังขึ้นรถไฟ...' : link === 'ward' ? 'กำลังไปห้องตรวจ...' : 'กำลังเดินทาง...';

  // บอลลูนเหนือหัว: คนที่เจอพูด/ถาม (ตอบถูกแล้ว = ตอบกลับ), ตัวเอกพูดประโยคที่เรียงได้ (เขียนติดกันแบบภาษาไทยจริง)
  const npcSays = talking ? (phase === 'correct' ? line.reply : line.ask ?? line.greet ?? '') : '';
  const heroBubble: { text: string; kind: 'say' | 'think' } | null =
    phase === 'intro' ? { text: HEROES[hero].start(PLACES[route.to].name), kind: 'say' }
    : phase === 'correct' && !popupOpen ? { text: board.slots.map((c) => c?.text ?? '').join(''), kind: 'say' }
    : (phase === 'talk' || phase === 'checking') && line.situation ? { text: line.situation, kind: 'think' }
    : null;

  const announce =
    phase === 'intro' ? `ออกเดินทางจาก${PLACES[route.from].name} ไป${PLACES[route.to].name}`
    : phase === 'walking' ? travelText
    : phase === 'arrived' ? `ถึง${PLACES[route.to].name}แล้ว เยี่ยมมาก`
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
        <PixelButton variant="plain" onClick={backToRoutes}>ออกจากเส้นทาง</PixelButton>
      </div>

      {/* ฉาก 16bit เลื่อนได้ */}
      <div ref={sceneRef} style={{ position: 'relative', flex: 1, minHeight: '380px', overflow: 'hidden', border: `4px solid ${INK}`, borderRadius: '10px' }}>
        <GameScene route={route} geo={geo} seed={seed} camRef={camRef} still={prefersReducedMotion()} state={{ hero: heroSprite, step, walking: phase === 'walking', happy: phase === 'correct' && !popupOpen }} />

        {/* ป้ายชื่อสถานที่ */}
        <div style={{ ...pixelPanel, position: 'absolute', left: 18, top: 18, padding: '6px 16px', fontSize: '18px', fontWeight: 800, zIndex: 3 }}>
          {phase === 'walking' ? travelText : `📍 ${talking ? enc.at : phase === 'intro' ? PLACES[route.from].name : PLACES[route.to].name}`}
        </div>

        {/* บอลลูนเหนือหัว (ตัวละครอยู่ใน canvas) */}
        {npcSays && (
          <div style={{ position: 'absolute', left: geo.NX * geo.P, bottom: (FEET + charHeight(enc.sprite)) * geo.P - 8, width: 0, height: 0, zIndex: 2 }}>
            <Bubble name={enc.who} text={npcSays} maxWidth={geo.bubbleMax} left={-48} tail={48} />
          </div>
        )}
        {heroBubble && (
          <div style={{ position: 'absolute', left: geo.HX * geo.P, bottom: (FEET + charHeight(heroSprite)) * geo.P - 8, width: 0, height: 0, zIndex: 2 }}>
            <Bubble name={heroBubble.kind === 'think' ? `${HEROES[hero].name}ต้องถามเอง` : undefined} text={heroBubble.text} kind={heroBubble.kind} maxWidth={geo.bubbleMax} left={-70} tail={70} />
          </div>
        )}

        {/* ปุ่มในฉาก */}
        <div style={{ position: 'absolute', right: 18, top: 16, zIndex: 4 }}>
          {phase === 'intro' && <PixelButton ref={actionRef} big bob onClick={() => walkTo(0)}>เริ่มเดิน ▶</PixelButton>}
          {(phase === 'talk' || phase === 'checking') && !popupOpen && <PixelButton ref={actionRef} big bob onClick={() => setPopupOpen(true)}>✏️ เรียงประโยค{verb}</PixelButton>}
          {phase === 'correct' && !popupOpen && <PixelButton ref={actionRef} big bob onClick={() => walkTo(step + 1)}>{goLabel}</PixelButton>}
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
            style={{ width: '100%', maxWidth: '980px', backgroundColor: '#fffdf6', border: `4px solid ${NAVY}`, borderRadius: '14px', boxShadow: `inset 0 0 0 4px #f4e3b0, 0 8px 0 rgba(20,16,48,0.5)`, padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={{ background: 'linear-gradient(#8fd0f7, #e4f6ff)', border: `3px solid ${INK}`, borderRadius: '8px', padding: '3px', flexShrink: 0 }}>
                <Character who={enc.sprite} scale={1.5} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flex: 1 }}>
                <span id="sb-mg-popup-title" style={{ fontSize: '16px', fontWeight: 800, color: '#7a2e00' }}>
                  {line.ask ? `${enc.who} ถามว่า` : `${HEROES[hero].name}ต้องถาม${enc.who}เอง`}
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
                    style={{ position: 'relative', minWidth: '110px', minHeight: '64px', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: bg, border: `4px ${card ? 'solid' : 'dashed'} ${borderColor}`, borderRadius: '10px' }}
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

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', minHeight: '64px', padding: '10px', backgroundColor: '#dfe7f5', border: `3px solid ${NAVY}`, borderRadius: '10px' }} aria-label="กองการ์ดคำ" role="group">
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
                  style={{ minWidth: '96px', minHeight: '56px', padding: '4px 16px', background: `linear-gradient(#ffffff, ${PAPER} 40%, #f5e2ae)`, border: `3px solid ${INK}`, borderRadius: '10px', boxShadow: '0 5px 0 #8a6a2a', fontFamily: 'inherit', fontSize: '22px', fontWeight: 800, color: INK, cursor: 'grab', opacity: ghost?.card.id === card.id ? 0.35 : 1 }}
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
              <PlaceArt set={PLACES[route.to].set} width={240} />
              <Character who={heroSprite} scale={2} />
            </div>
            <h2 id="sb-mg-done-title" style={{ margin: 0, fontSize: '40px', fontWeight: 800, color: YELLOW }}>เยี่ยมมาก!</h2>
            <p style={{ margin: 0, fontSize: '22px', fontWeight: 800 }}>{HEROES[hero].name}ถึง{PLACES[route.to].name}แล้ว</p>
            <ol aria-label="ประโยคที่เรียงได้" style={{ margin: 0, padding: '10px 18px', listStyle: 'none', backgroundColor: '#fffdf6', color: INK, borderRadius: '8px', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {learned.map((sentence, i) => (
                <li key={i} style={{ fontSize: '17px', fontWeight: 800 }}>✓ {sentence}</li>
              ))}
            </ol>
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '6px' }}>
              <PixelButton big onClick={backToRoutes}>เลือกเส้นทางอื่น</PixelButton>
              <PixelButton variant="plain" onClick={() => startRoute(routeIdx)}>เล่นเส้นทางนี้อีกครั้ง</PixelButton>
            </div>
          </div>
        </div>
      )}

      {/* การ์ดที่กำลังลาก (ตามนิ้ว) */}
      {ghost && (
        <div
          aria-hidden="true"
          style={{ position: 'fixed', left: ghost.x, top: ghost.y, transform: 'translate(-50%, -50%) rotate(-3deg)', pointerEvents: 'none', zIndex: 1000, minWidth: '96px', padding: '12px 16px', backgroundColor: YELLOW, border: `3px solid ${INK}`, borderRadius: '10px', boxShadow: '0 8px 0 rgba(20,16,48,0.4)', fontSize: '22px', fontWeight: 800, color: INK, textAlign: 'center' }}
        >
          {ghost.card.text}
        </div>
      )}
    </div>
  );
};

export default MiniGamePage;
