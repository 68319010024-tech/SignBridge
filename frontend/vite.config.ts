import { defineConfig, type Plugin } from 'vite'; import react from '@vitejs/plugin-react';
import { cpSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// ธีมสีแบบเลือกตอน build: ตั้ง SB_THEME=red ตอน build จะได้เว็บธีมแดง-ขาว-ทอง
// (#C3002F + #BC9945) สำหรับ /ai2/ — ถ้าไม่ตั้ง จะได้ธีมน้ำเงิน-ขาวเดิมของ /ai/
// ทุกอย่างเหมือนเดิม (plugin ไม่ทำอะไรเลย)
//
// วิธีทำ: สีในโปรเจกต์นี้เขียนเป็น inline style/CSS string ทั้งหมด (ไม่มีคลาสสีของ Tailwind)
// จึงแทนค่าสีน้ำเงินแต่ละเฉดเป็นเฉดแดง/ทองที่คู่กันตอน build ได้ตรงๆ โดยไม่ต้องแก้ไฟล์ใน src/
// ถ้าเพิ่มเฉดน้ำเงินใหม่ในโค้ด ต้องมาเพิ่มคู่สีในตารางนี้ด้วย ไม่งั้น /ai2/ จะยังเป็นสีน้ำเงิน
// สีที่มีความหมายเฉพาะ (สีหมวดคำ ม่วง/ส้ม/ฟ้า/เขียว, สีถูก/ผิด) ตั้งใจไม่เปลี่ยน
const RED_THEME_HEX: Record<string, string> = {
  // สีหลัก + ไล่สีของการ์ด/หัวกล่อง
  '#123a80': '#8f0022',
  '#0d47a1': '#c3002f',
  '#1a5aa8': '#b0002a',
  '#1662c4': '#d01e46',
  '#3b8fe0': '#e2486a',
  // ปลายแถบด้านบนและไอคอนเล็กๆ ใช้สีทองเป็นสีรอง
  '#4fa3e0': '#a9853a',
  '#6fbeef': '#bc9945',
  '#bfe1f9': '#e9dbb4',
  '#93c5fd': '#e3cf9c',
  // เส้นขอบ/scrollbar
  '#9cc0ea': '#e8a3b3',
  '#c7dbf5': '#f0c4cf',
  // พื้นอ่อนๆ (tint)
  '#dbeafe': '#f9dce3',
  '#dbeeff': '#fbe1e7',
  '#dce8f7': '#f6dde3',
  '#e3ecf7': '#f8e4e9',
  '#e7effa': '#f9e8ec',
  '#e8f0fa': '#fae8ec',
  '#e8f1fd': '#fbe8ec',
  '#eaf1fb': '#fbeaee',
  '#eef4fc': '#fcf0f2',
  '#eef5ff': '#fdf0f3',
  '#f0f7ff': '#fdf2f4',
  '#f4f8fd': '#fdf5f7',
  '#f6faff': '#fef8f9',
  '#f8fbff': '#fffafb',
};
const RED_THEME_RGB: [RegExp, string][] = [
  [/rgba\(\s*13\s*,\s*71\s*,\s*161\s*,/g, 'rgba(195, 0, 47,'],
  [/rgba\(\s*22\s*,\s*98\s*,\s*196\s*,/g, 'rgba(208, 30, 70,'],
];

function themePlugin(theme: string | undefined): Plugin {
  const hexPattern = new RegExp(`(${Object.keys(RED_THEME_HEX).join('|')})(?![0-9a-f])`, 'gi');
  return {
    name: 'signbridge-theme',
    enforce: 'pre',
    transform(code, id) {
      if (theme !== 'red' || !/\/src\/.*\.(tsx?|css)$/.test(id.split('?')[0].replace(/\\/g, '/'))) return null;
      let out = code.replace(hexPattern, (m) => RED_THEME_HEX[m.toLowerCase()]);
      for (const [pattern, to] of RED_THEME_RGB) out = out.replace(pattern, to);
      return out === code ? null : { code: out, map: null };
    },
  };
}

// WCAG 2.2 AA (contrast ตัวอักษร ≥ 4.5:1) เฉพาะ build ของ Raspberry Pi (SB_OFFLINE=1) — แข่งต่อระดับภาค
// แทนสีที่ contrast ไม่ผ่านด้วยเฉดเข้มขึ้นของสีเดิมตอน build (ทำงานหลัง themePlugin) build อื่น (/ai/, /ai2/ บนเซิร์ฟเวอร์) ไม่เปลี่ยน
// ค่าที่วัดได้: เทาเดิม #94a3b8 บนขาว 2.56, #64748b บนพื้นอ่อน 4.1-4.3 → #5b6b80 ≥ 4.69 ทุกพื้นในเว็บ
// เขียว #16a34a บนขาว 3.30 → #15803d 5.02 / แดง #dc2626 บนชมพูอ่อน 3.95 → #b91c1c 5.30 / ขาวบน #ef4444 3.76 → #dc2626 4.83
const PI_A11Y_HEX: Record<string, string> = {
  '#94a3b8': '#5b6b80',
  '#64748b': '#5b6b80',
  '#16a34a': '#15803d',
  '#22c55e': '#16a34a',
  '#dc2626': '#b91c1c',
  '#ef4444': '#dc2626',
};

function piA11yPlugin(offline: boolean): Plugin {
  const hexPattern = new RegExp(`(${Object.keys(PI_A11Y_HEX).join('|')})(?![0-9a-f])`, 'gi');
  return {
    name: 'signbridge-pi-a11y',
    enforce: 'pre',
    transform(code, id) {
      if (!offline || !/\/src\/.*\.(tsx?|css)$/.test(id.split('?')[0].replace(/\\/g, '/'))) return null;
      const out = code.replace(hexPattern, (m) => PI_A11Y_HEX[m.toLowerCase()]);
      return out === code ? null : { code: out, map: null };
    },
  };
}

// ปุ่มปรับขนาดตัวอักษร (เล็ก/กลาง/ใหญ่) บนแถบหัวเว็บ เฉพาะ build ของ Pi (SB_OFFLINE=1, ดู FontSizeControl.tsx)
// ขนาดตัวอักษรในโปรเจกต์นี้เขียนเป็น fontSize: '13px' (inline style) ทั้งหมด จึงแปลงตอน build เป็น
// fontSize: 'calc(13px * var(--sb-fs, 1))' — ตัวอักษรทั้งเว็บขยาย/ย่อตามตัวแปรตัวเดียว ส่วน width/height/padding
// ของกล่องเป็น px ตายตัว ไม่ถูกแตะ กล่องจึงขนาดเท่าเดิม ค่าที่ไม่ใช่ตัวเลขตรง ๆ (เช่น PI_RESULT_WORD_SIZE ของคำที่
// ตรวจจับได้ ซึ่งใหญ่เต็มกล่องอยู่แล้ว) ไม่ถูกแปลง
function piFontScalePlugin(offline: boolean): Plugin {
  return {
    name: 'signbridge-pi-font-scale',
    enforce: 'pre',
    transform(code, id) {
      if (!offline || !/\/src\/.*\.tsx$/.test(id.split('?')[0].replace(/\\/g, '/'))) return null;
      const out = code.replace(/fontSize:\s*[^,}\n]*/g, (expr) =>
        expr.replace(/'(\d+(?:\.\d+)?)px'/g, "'calc($1px * var(--sb-fs, 1))'")
      );
      return out === code ? null : { code: out, map: null };
    },
  };
}

// โลโก้บน header ของ /ai2/: วางไฟล์รูปไว้ใน src/assets/header-logos/ แล้วจะขึ้นเรียงตามชื่อไฟล์
// (เช่น 1-xxx.png, 2-xxx.png, 3-xxx.png) แทนไอคอนรูปมือ — ถ้าโฟลเดอร์ว่าง หรือเป็นธีมเดิม
// จะได้รายการว่าง แล้วหน้าเว็บกลับไปใช้ไอคอนรูปมือตามเดิม
const HEADER_LOGO_DIR = fileURLToPath(new URL('./src/assets/header-logos/', import.meta.url));
const HEADER_LOGO_ID = 'virtual:sb-header-logos';

function headerLogosPlugin(theme: string | undefined): Plugin {
  return {
    name: 'signbridge-header-logos',
    resolveId(id) {
      return id === HEADER_LOGO_ID ? '\0' + HEADER_LOGO_ID : null;
    },
    load(id) {
      if (id !== '\0' + HEADER_LOGO_ID) return null;
      const files = theme === 'red' && existsSync(HEADER_LOGO_DIR)
        ? readdirSync(HEADER_LOGO_DIR).filter((f) => /\.(png|jpe?g|svg|webp)$/i.test(f)).sort()
        : [];
      const imports = files.map((f, i) => `import logo${i} from '/src/assets/header-logos/${f}';`).join('\n');
      return `${imports}\nexport default [${files.map((_, i) => `logo${i}`).join(', ')}];`;
    },
  };
}

// build สำหรับ Raspberry Pi ที่ต้องใช้งานได้แม้ไม่มีอินเทอร์เน็ต (SB_OFFLINE=1, ดู docker-compose.pi.yml):
// คัดลอกไฟล์โมเดลเบลอพื้นหลัง (MediaPipe Selfie Segmentation) จาก node_modules มาไว้ใน dist/mediapipe/
// แทนการโหลดจาก cdn.jsdelivr.net — build ปกติไม่ทำอะไร
const SELFIE_SEG_DIR = fileURLToPath(new URL('./node_modules/@mediapipe/selfie_segmentation/', import.meta.url));

function offlineMediapipePlugin(offline: boolean): Plugin {
  let outDir = 'dist';
  return {
    name: 'signbridge-offline-mediapipe',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    writeBundle() {
      if (!offline) return;
      cpSync(SELFIE_SEG_DIR, `${outDir}/mediapipe/selfie_segmentation`, {
        recursive: true,
        filter: (src) => !/\.(md|ts|json)$/i.test(src),
      });
    },
  };
}

const SB_OFFLINE = process.env.SB_OFFLINE === '1';

// base: './' (relative) ทำให้ build เดียวกันนี้ใช้ได้ทั้งตอนรันที่ root
// (localhost:8080 ตอน dev/ทดสอบบนโน้ตบุ๊ค) และตอนถูกเสิร์ฟใต้ path ย่อยอย่าง
// /ai/ หรือ /ai2/ บนเซิร์ฟเวอร์ของโรงเรียน โดยไม่ต้อง build แยกสองรอบ
// __SB_RED_THEME__ ใช้ในโค้ดสำหรับจุดที่ /ai2/ ต่างจากการแทนสีตรงๆ (เช่น สีทองเฉพาะบางปุ่ม)
// ค่าเป็น true/false ตายตัวตอน build ฝั่งที่ไม่ได้ใช้จึงถูกตัดทิ้งไปจากไฟล์ที่ build ออกมา
export default defineConfig({
  base: './',
  define: {
    __SB_RED_THEME__: JSON.stringify(process.env.SB_THEME === 'red'),
    __SB_OFFLINE__: JSON.stringify(SB_OFFLINE),
  },
  plugins: [themePlugin(process.env.SB_THEME), piA11yPlugin(SB_OFFLINE), piFontScalePlugin(SB_OFFLINE),headerLogosPlugin(process.env.SB_THEME), offlineMediapipePlugin(SB_OFFLINE), react()],
});
