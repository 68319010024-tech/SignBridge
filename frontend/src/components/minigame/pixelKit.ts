// ชุดวาดภาพพิกเซล 16bit ของมินิเกม (เฉพาะ build ของ Pi) — วาดลง buffer ทีละพิกเซล (ไม่มี anti-alias) แล้วแปลงเป็น canvas
// ภาพทุกชิ้นวาดครั้งเดียวแล้วเก็บไว้ใช้ซ้ำ ระหว่างเล่นจึงแค่ drawImage ไม่กี่สิบชิ้นต่อเฟรม

const parse = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const hex = (v: number[]) => '#' + v.map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('');
export const mix = (a: string, b: string, t: number) => {
  const pa = parse(a), pb = parse(b);
  return hex(pa.map((v, i) => v + (pb[i] - v) * t));
};
// เงา/แสงแบบเลื่อนเฉดสี: เงาออกม่วงน้ำเงิน แสงออกเหลืองอุ่น (เอกลักษณ์ของภาพยุค 16bit)
export const tone = (c: string, k: number) => (k < 0 ? mix(c, '#2a1f4e', -k) : mix(c, '#fff4c8', k));

export const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const INK_LINE = '#2a1a2e';

// วาดด้วย CPU ตรงๆ: ภาพเล็กมาก (~250×150) เร็วกว่าส่งให้ GPU ของ Pi ทีละชิ้น
export const SOFT: CanvasRenderingContext2DSettings = { willReadFrequently: true };

export class Pix {
  w: number;
  h: number;
  d: (string | null)[];
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.d = new Array(w * h).fill(null);
  }
  get(x: number, y: number) {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.d[y * this.w + x];
  }
  px(x: number, y: number, c: string | null) {
    x = Math.round(x); y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c;
    return this;
  }
  rect(x: number, y: number, w: number, h: number, c: string | null) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
    return this;
  }
  // กรอบ + พื้นใน
  box(x: number, y: number, w: number, h: number, fill: string, line = INK_LINE) {
    return this.rect(x, y, w, h, line).rect(x + 1, y + 1, w - 2, h - 2, fill);
  }
  ell(cx: number, cy: number, rx: number, ry: number, c: string | null) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
        if (((x - cx) / (rx + 0.35)) ** 2 + ((y - cy) / (ry + 0.35)) ** 2 <= 1) this.px(x, y, c);
    return this;
  }
  poly(pts: number[][], c: string) {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) this.px(x, y, c);
    }
    return this;
  }
  line(x1: number, y1: number, x2: number, y2: number, c: string) {
    const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
    for (let i = 0; i <= n; i++) this.px(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n, c);
    return this;
  }
  // ไล่เฉดแบบจุดสลับ (dither)
  dither(x: number, y: number, w: number, h: number, c: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((x + i + y + j) % 2 === 0 && this.get(x + i, y + j)) this.px(x + i, y + j, c);
    return this;
  }
  // ย้อมเฉพาะพิกเซลที่มีสีอยู่แล้ว
  tint(x: number, y: number, w: number, h: number, k: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const c = this.get(x + i, y + j);
      if (c) this.px(x + i, y + j, tone(c, k));
    }
    return this;
  }
  put(src: Pix, x: number, y: number) {
    for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) {
      const c = src.d[j * src.w + i];
      if (c) this.px(x + i, y + j, c);
    }
    return this;
  }
  outline(c = INK_LINE) {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++)
      if (!this.get(x, y) && (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1))) add.push(y * this.w + x);
    add.forEach((i) => { this.d[i] = c; });
    return this;
  }
  toCanvas(): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const ctx = cv.getContext('2d', SOFT)!;
    const img = ctx.createImageData(this.w, this.h);
    const memo = new Map<string, number[]>();
    this.d.forEach((c, i) => {
      if (!c) return;
      let v = memo.get(c);
      if (!v) memo.set(c, (v = parse(c)));
      img.data[i * 4] = v[0]; img.data[i * 4 + 1] = v[1]; img.data[i * 4 + 2] = v[2]; img.data[i * 4 + 3] = 255;
    });
    ctx.putImageData(img, 0, 0);
    return cv;
  }
}
