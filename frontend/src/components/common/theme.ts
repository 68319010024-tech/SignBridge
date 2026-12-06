// สีธีมหลักของระบบ (น้ำเงิน) สำหรับการ์ดแบบ "หัวไล่สี" — ใช้ร่วมกันทุกหน้า แก้ที่นี่ที่เดียว
export const BLUE_GRADIENT = 'linear-gradient(135deg, #0d47a1 0%, #1662c4 55%, #3b8fe0 100%)';
export const BLUE_GLOW = 'rgba(22, 98, 196, 0.35)';
export const CARD_SHADOW = '0 10px 30px -14px rgba(13,71,161,0.22)';
export const CARD_HOVER_SHADOW = `0 22px 44px -16px ${BLUE_GLOW}, 0 0 0 2px ${BLUE_GLOW}`;

// สไตล์ร่วมของการ์ดหัวไล่สี: ลอยขึ้นตอน hover, ลายน้ำขยับ, ลูกศรเลื่อน, โผล่ทีละใบตอนเปิดหน้า
export const HERO_CARD_STYLES = `
  @keyframes sb-hero-in { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
  .sb-hero-card { opacity: 0; animation: sb-hero-in 0.45s ease-out forwards; transition: transform 0.3s ease, box-shadow 0.3s ease; }
  .sb-hero-card:hover { transform: translateY(-6px); box-shadow: ${CARD_HOVER_SHADOW} !important; }
  .sb-hero-card:active { transform: translateY(-2px) scale(0.98); }
  .sb-hero-card .sb-hero-watermark { transition: transform 0.5s ease, opacity 0.5s ease; }
  .sb-hero-card:hover .sb-hero-watermark { transform: rotate(-8deg) scale(1.1); opacity: 0.26; }
  .sb-hero-card .sb-hero-arrow { transition: transform 0.25s ease; }
  .sb-hero-card:hover .sb-hero-arrow { transform: translateX(4px); }
  @keyframes sb-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
  .sb-hero-bubble { animation: sb-float 6s ease-in-out infinite; }
`;

// สีทองของเว็บ /ai2/ (ธีมแดง-ทอง) ใช้คู่กับ __SB_RED_THEME__ สำหรับจุดที่ต้องการเน้นเป็นสีทอง
export const GOLD = '#bc9945';
// build ของ Pi (WCAG 2.2 AA): ตัวอักษรขาวบนทองเดิมได้ contrast แค่ 2.0-3.9 → ใช้ทองเข้มที่ได้ ≥ 5.0 ตลอดแถบ
export const GOLD_GRADIENT = __SB_OFFLINE__
  ? 'linear-gradient(135deg, #6b5218 0%, #7a5f1f 50%, #8a6a22 100%)'
  : 'linear-gradient(135deg, #9c7c32 0%, #bc9945 55%, #d2b673 100%)';
export const GOLD_GLOW = 'rgba(188, 153, 69, 0.55)';
// แถบหัวเว็บ /ai2/: ไล่เฉดแดง #C3002F แบบเดียวกับแถบน้ำเงินของ /ai/ (เข้ม → เข้มกว่า → กลาง → อ่อน → อ่อนสุด)
export const RED_TOPBAR_GRADIENT = 'linear-gradient(120deg, #c3002f 0%, #8f0022 28%, #b0002a 55%, #e2486a 82%, #ef7f97 100%)';
// ปุ่มรอง/สวิตช์/ป้ายสถานะในกล่องกล้องของ /ai2/: พื้นทองอ่อน + ตัวอักษรทองเข้ม (ทอง #BC9945 บนพื้นอ่อนอ่านยาก)
export const GOLD_TINT = '#fbf6ea';
export const GOLD_TINT_HOVER = '#f6edd6';
export const GOLD_TINT_BORDER = '#efe2c2';
export const GOLD_SOFT = '#f4ecd6';
// Pi: #9c7c32 บนพื้นทองอ่อนได้ 3.33 → #6b531a ได้ 6.19
export const GOLD_TEXT = __SB_OFFLINE__ ? '#6b531a' : '#9c7c32';

// ---------------------------------------------------------------------------
// เฉพาะ build ของ Raspberry Pi (__SB_OFFLINE__) — คำแนะนำกรรมการก่อนแข่งระดับภาค + WCAG 2.2 AA
// build อื่นได้ค่าเดิมทุกตัว (ค่าคงที่ตอน build ฝั่งที่ไม่ใช้ถูกตัดทิ้ง)
// ---------------------------------------------------------------------------
// คำที่ตรวจจับได้ / คำล่าสุด: ดำ (17.9:1) ขนาดเท่ากัน ใหญ่กว่าเดิม (เดิม 30px / 22px) แต่ยังพอดีกล่องสูง 116px
// คำที่กว้างเกินกล่อง (เช่น "โรงพยาบาล" ที่ขนาดใหญ่ในกล่องคำล่าสุดกว้าง 220px) ถูกย่อให้พอดีเฉพาะคำนั้น (FitWord.tsx)
export const PI_RESULT_WORD_COLOR = '#0f172a';
// ขนาดจริงมาจากปุ่มปรับขนาดตัวอักษร (FontSizeControl: 30 / 36 / 46px) — ค่าเริ่มต้นขนาดกลาง 36px
export const PI_RESULT_WORD_SIZE = 'var(--sb-word-fs, 36px)';
// หมายเหตุ: จุดที่ build อื่นต้องได้ไฟล์เหมือนเดิมทุกไบต์ ให้เขียน __SB_OFFLINE__ ? ... : ... ตรงจุดที่ใช้
// (ถ้าเป็นค่าคงที่แยกไว้ที่นี่ build อื่นจะมีตัวแปรเพิ่มขึ้นมา แม้ค่าจะเหมือนเดิม)
