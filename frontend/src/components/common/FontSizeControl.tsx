import React, { useRef, useState } from 'react';
import { ALargeSmall } from 'lucide-react';

// ปุ่มปรับขนาดตัวอักษร (เล็ก/กลาง/ใหญ่) บนแถบหัวเว็บ — เฉพาะ build ของ Raspberry Pi (__SB_OFFLINE__)
// ตั้งค่าตัวแปร CSS --sb-fs ที่ <html> ซึ่งทุก fontSize ในเว็บคูณอยู่ (piFontScalePlugin ใน vite.config.ts)
// กล่องทุกกล่องใช้ขนาด px ตายตัว จึงขยาย/ย่อได้แค่ตัวอักษร กล่องเท่าเดิม
// ค่าที่เลือกจำไว้ใน localStorage — ปิดเปิดเครื่อง/รีโหลดหน้าแล้วยังเป็นขนาดเดิม
// ขนาด "ใหญ่" เลือกไว้ที่ 1.15 เท่า: ทดสอบทุกหน้าที่ 1280x800 แล้วไม่มีข้อความล้นกล่อง
// คำที่ตรวจจับได้ / คำล่าสุด (สิ่งที่ผู้ใช้ต้องอ่านมากที่สุด) ปรับมากกว่าส่วนอื่น: --sb-word-fs 30 / 36 / 46px
// 46px สูงสุดที่บรรทัด (46 x 1.2 = 55px) ยังพอดีช่องคำในกล่องสูง 116px (เหลือ 58px ใต้หัวกล่อง)
// คำยาวที่กว้างเกินกล่องจะถูกย่อให้พอดีเฉพาะคำนั้น (FitWord.tsx)
const LEVELS = [
  { label: 'เล็ก', scale: 0.9, word: '30px' },
  { label: 'กลาง', scale: 1, word: '36px' },
  { label: 'ใหญ่', scale: 1.15, word: '46px' },
];
// แจ้งคอมโพเนนต์ที่ต้องวัดขนาดใหม่ (FitWord) ว่าเปลี่ยนขนาดตัวอักษรแล้ว
export const FONT_SIZE_CHANGE_EVENT = 'sb-font-size-change';
const DEFAULT_LEVEL = 1;
const STORAGE_KEY = 'sb-font-size-level';

const readLevel = (): number => {
  try {
    const v = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isInteger(v) && v >= 0 && v < LEVELS.length && localStorage.getItem(STORAGE_KEY) !== null ? v : DEFAULT_LEVEL;
  } catch {
    return DEFAULT_LEVEL;
  }
};

const applyLevel = (level: number) => {
  document.documentElement.style.setProperty('--sb-fs', String(LEVELS[level].scale));
  document.documentElement.style.setProperty('--sb-word-fs', LEVELS[level].word);
  window.dispatchEvent(new Event(FONT_SIZE_CHANGE_EVENT));
};

// เรียกใน main.tsx ก่อนวาดหน้าเว็บ — ไม่ให้เห็นตัวอักษรขนาดกลางแวบหนึ่งก่อนเปลี่ยนเป็นขนาดที่เลือกไว้
export const applyStoredFontSize = () => applyLevel(readLevel());

// ปุ่ม 3 ช่อง (เล็ก | กลาง | ใหญ่) ในแคปซูลเดียว แถบสีขาวเลื่อนซ้าย-ขวาไปอยู่ใต้ช่องที่เลือก
// กดที่ช่อง หรือปัดนิ้ว/ลากเมาส์ไปซ้าย-ขวาบนแคปซูลเพื่อลด/เพิ่มทีละขั้น
// ความกว้างช่องคงที่ ข้อความเปลี่ยนขนาดตามที่เลือก แต่แคปซูลและป้ายสถานะข้าง ๆ ไม่ขยับ
const SEG_W = 46;
const SEG_H = 30;
const PAD = 3;
const SWIPE_PX = 24;
// ป้าย "ตัวอักษร" ด้านซ้าย บอกผู้ใช้ที่เห็นครั้งแรกว่าปุ่มนี้ไว้ทำอะไร — ขนาดคงที่ (ไม่ใช่ตัวเลข px ตรง ๆ
// piFontScalePlugin จึงไม่แปลง) แคปซูลจึงกว้างเท่าเดิมทุกระดับ ไม่ดันปุ่มให้เลื่อนออกจากใต้นิ้ว
const LABEL_FONT_SIZE = '12.5px';

export const FontSizeControl: React.FC = () => {
  const [level, setLevel] = useState(readLevel);
  const swipeStartX = useRef<number | null>(null);
  // ปัดจบบนช่องเดียวกับที่เริ่ม เบราว์เซอร์จะส่ง click ตามมาด้วย — ข้าม click นั้น ไม่ให้เลื่อนกลับ
  const swiped = useRef(false);

  const change = (next: number) => {
    if (next < 0 || next >= LEVELS.length || next === level) return;
    setLevel(next);
    applyLevel(next);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // ไม่มี localStorage — ใช้ได้เฉพาะรอบนี้
    }
  };

  return (
    <div
      role="group"
      aria-label="ขนาดตัวอักษร"
      onPointerDown={(e) => { swipeStartX.current = e.clientX; }}
      onPointerUp={(e) => {
        const start = swipeStartX.current;
        swipeStartX.current = null;
        if (start === null) return;
        const dx = e.clientX - start;
        swiped.current = Math.abs(dx) >= SWIPE_PX;
        if (swiped.current) change(level + (dx > 0 ? 1 : -1));
      }}
      onPointerCancel={() => { swipeStartX.current = null; }}
      style={{ position: 'relative', display: 'flex', alignItems: 'center', padding: `${PAD}px`, backgroundColor: '#8f0022', border: '1px solid rgba(255,255,255,0.28)', borderRadius: '9999px', marginRight: '10px', flexShrink: 0, touchAction: 'none' }}
    >
      <span aria-hidden="true" style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '0 8px 0 9px', color: '#ffffff', fontSize: LABEL_FONT_SIZE, fontWeight: 700, whiteSpace: 'nowrap' }}>
        <ALargeSmall style={{ width: '18px', height: '18px', flexShrink: 0 }} />
        ตัวอักษร
      </span>
      {/* เส้นคั่นแนวตั้ง แยกป้าย "ตัวอักษร" ออกจากช่องเลือกขนาด */}
      <span aria-hidden="true" style={{ width: '1px', height: '18px', backgroundColor: 'rgba(255,255,255,0.6)', marginRight: '4px', flexShrink: 0 }} />
      {/* ช่องเลือก 3 ช่อง + แถบที่เลื่อน (ช่องที่เลือก) */}
      <div style={{ position: 'relative', display: 'flex' }}>
      <span
        aria-hidden="true"
        className="sb-fs-thumb"
        style={{ position: 'absolute', top: 0, left: 0, width: `${SEG_W}px`, height: `${SEG_H}px`, borderRadius: '9999px', backgroundColor: '#ffffff', transform: `translateX(${level * SEG_W}px)`, transition: 'transform 0.2s ease' }}
      />
      {LEVELS.map((l, i) => {
        const active = i === level;
        return (
          <button
            key={l.label}
            type="button"
            onClick={() => {
              if (swiped.current) {
                swiped.current = false;
                return;
              }
              change(i);
            }}
            aria-pressed={active}
            style={{ position: 'relative', width: `${SEG_W}px`, height: `${SEG_H}px`, padding: 0, border: 'none', borderRadius: '9999px', background: 'transparent', color: active ? '#8f0022' : '#ffffff', fontFamily: 'inherit', fontSize: '12.5px', fontWeight: 800, lineHeight: 1, cursor: 'pointer' }}
          >
            {l.label}
          </button>
        );
      })}
      </div>
    </div>
  );
};

export default FontSizeControl;
