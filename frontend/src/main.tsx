import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './styles/globals.css';
import { IS_LITE_UI, initDeviceProfile } from './utils/lowPowerDevice';
import { applyStoredFontSize } from './components/common/FontSizeControl';

// build สำหรับ Pi แบบออฟไลน์: ใช้ฟอนต์ที่อยู่ในเว็บเอง แทนการโหลดจาก Google Fonts
if (__SB_OFFLINE__) import('./styles/offlineFonts');
// build สำหรับ Pi: กรอบโฟกัสตามหลัก WCAG 2.2 AA (build อื่นไม่มีไฟล์นี้)
if (__SB_OFFLINE__) import('./styles/piA11y.css');
// build สำหรับ Pi: ขนาดตัวอักษรที่ผู้ใช้เลือกไว้ (ปุ่มบนแถบหัวเว็บ) ตั้งก่อนวาดหน้าเว็บ
if (__SB_OFFLINE__) applyStoredFontSize();

// ตรวจว่าเป็น Pi ก่อนวาดหน้าเว็บ (ต้องถาม Chromium แบบ async — ดู lowPowerDevice.ts)
initDeviceProfile().finally(() => {
  // /ai2/ บน Pi + จอ 1280x800: ปิดแอนิเมชัน/เงา (ดู .sb-lite ใน globals.css)
  if (IS_LITE_UI) document.documentElement.classList.add('sb-lite');

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
});
