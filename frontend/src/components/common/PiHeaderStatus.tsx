import React from 'react';
import FontSizeControl from './FontSizeControl';

// มุมขวาของแถบหัวเว็บ เฉพาะ build ของ Raspberry Pi (__SB_OFFLINE__): ปุ่มปรับขนาดตัวอักษร + ป้ายสถานะระบบ
// ป้ายเหมือนของเดิมใน StudentDashboard ต่างแค่พื้นแดงเข้ม — ตัวอักษรขาวบนพื้นโปร่งแสงเดิมทับปลายแถบสีชมพู
// ได้ contrast แค่ 2.6:1 (WCAG 2.2 AA ต้อง 4.5:1) ส่วนพื้น #8f0022 ได้ 9.6:1
// แยกเป็นคอมโพเนนต์ของ Pi ทั้งก้อน เพื่อให้ build อื่น (/ai/, /ai2/ บนเซิร์ฟเวอร์) ได้ไฟล์เดิมทุกไบต์
// ข้อความในป้ายสถานะไม่ขยาย/ย่อตามปุ่มขนาดตัวอักษร (ใช้ค่าคงที่ ไม่ใช่ '12.5px' ตรง ๆ piFontScalePlugin จึงไม่แปลง)
// ไม่งั้นป้ายจะกว้างขึ้นแล้วดันปุ่มขนาดตัวอักษรให้เลื่อนออกจากใต้นิ้วทันทีที่กด
const STATUS_FONT_SIZE = '12.5px';

export const PiHeaderStatus: React.FC<{
  isCameraOn: boolean;
  wsStatus: 'connecting' | 'connected' | 'disconnected';
  isMobileView: boolean;
}> = ({ isCameraOn, wsStatus, isMobileView }) => {
  const live = isCameraOn && wsStatus === 'connected';
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
      {!isMobileView && <FontSizeControl />}
      {/* บนจอมือถือ/แท็บเล็ตย่อเหลือแค่จุดสี ไม่ใส่ข้อความ เพราะพื้นที่แคบจนไปทับชื่อแอพ */}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#8f0022', border: '1px solid rgba(255,255,255,0.28)', borderRadius: '9999px', padding: isMobileView ? '8px' : '6px 14px', flexShrink: 0 }}>
        <span
          style={{
            width: '9px',
            height: '9px',
            borderRadius: '50%',
            backgroundColor: live ? '#4ade80' : '#f87171',
            boxShadow: live ? '0 0 8px #4ade80' : '0 0 8px #f87171'
          }}
          className={live ? 'sb-live-dot' : ''}
        />
        {!isMobileView && (
          <span style={{ fontSize: STATUS_FONT_SIZE, fontWeight: '700', color: '#ffffff', whiteSpace: 'nowrap' }}>
            {!isCameraOn
              ? 'กล้องปิดอยู่'
              : wsStatus === 'connected'
                ? 'ระบบพร้อมใช้งาน'
                : wsStatus === 'connecting'
                  ? 'กำลังเชื่อมต่อเซิร์ฟเวอร์...'
                  : 'ขาดการเชื่อมต่อเซิร์ฟเวอร์'}
          </span>
        )}
      </div>
    </div>
  );
};

export default PiHeaderStatus;
