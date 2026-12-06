import React, { useLayoutEffect, useRef } from 'react';
import { FONT_SIZE_CHANGE_EVENT } from './FontSizeControl';

// คำที่ตรวจจับได้ / คำล่าสุด ในกล่องขนาดตายตัว (เฉพาะ build ของ Pi) — แสดงที่ขนาดตามปุ่มปรับขนาดตัวอักษร
// แต่ถ้าคำนั้นกว้างเกินที่ว่างในกล่อง (เช่น "โรงพยาบาล" ขนาดใหญ่ในกล่องคำล่าสุด) ย่อเฉพาะคำนั้นให้พอดี
// คำสั้นจึงใหญ่ได้เต็มที่ กล่องไม่ขยาย และข้อความไม่ล้น
// วัดใหม่เมื่อคำเปลี่ยน เมื่อเปลี่ยนขนาดตัวอักษร และเมื่อฟอนต์โหลดเสร็จ (ก่อนโหลดเสร็จความกว้างคำยังไม่ใช่ค่าจริง)
// ที่ว่างที่ใช้ได้ = ความกว้างของกล่องแม่ (ไม่รวม padding) เว้นขอบข้างละ 2px ไม่ให้ตัวอักษรชิดขอบกล่องพอดี
export const FitWord: React.FC<{ text: string; style?: React.CSSProperties; className?: string }> = ({ text, style, className }) => {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = '';
      const parent = el.parentElement;
      if (!parent) return;
      const cs = getComputedStyle(parent);
      const avail = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 4;
      const natural = el.scrollWidth;
      if (avail > 0 && natural > avail) {
        el.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(el).fontSize) * (avail / natural) * 10) / 10}px`;
      }
    };
    fit();
    window.addEventListener(FONT_SIZE_CHANGE_EVENT, fit);
    let alive = true;
    document.fonts?.ready.then(() => alive && fit());
    return () => {
      alive = false;
      window.removeEventListener(FONT_SIZE_CHANGE_EVENT, fit);
    };
  }, [text]);

  return (
    <span ref={ref} className={className} style={{ whiteSpace: 'nowrap', ...style }}>
      {text}
    </span>
  );
};

export default FitWord;
