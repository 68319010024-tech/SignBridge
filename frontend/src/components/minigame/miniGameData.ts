// ข้อมูลมินิเกม "เดินทางเรียงประโยค" (เฉพาะ build ของ Pi): 5 เส้นทาง แต่ละเส้นทางเจอคน 3 คน
// เป้าหมาย: ฝึกลำดับคำในประโยคภาษาไทย (ประธาน → ปฏิเสธ → กริยา → กรรม → คำถามท้ายประโยค)
// แต่ละคนมีบทพูด 1-2 แบบ เกมสุ่มมาแบบหนึ่งทุกครั้งที่เล่น เล่นซ้ำจะได้ไม่เจอคำถามเดิมตลอด
// answers = ลำดับคำที่ถูก (มีได้หลายแบบ เช่น คำบอกเวลาไว้หน้าหรือท้ายประโยค) — ไม่ต้องใส่ ครับ/ค่ะ เกมเติมให้ท้ายประโยคเอง
// ask = คนนั้นถามเด็ก / situation = เด็กต้องเป็นฝ่ายถามเอง (บอกสถานการณ์โดยไม่เฉลยลำดับคำ คนนั้นจะทักก่อนด้วย greet)
// decoy = การ์ดหลอก 1 ใบ (เฉพาะเส้นทางสุดท้าย) ต้องไม่ทำให้เกิดประโยคอื่นที่ถูกได้ด้วย
import type { CharKey, PlaceKey, PropKey } from './pixelArt';

export type Line = {
  ask?: string;
  situation?: string;
  greet?: string;
  answers: string[][];
  decoy?: string;
  reply: string;
};

export type Encounter = { who: string; sprite: CharKey; lines: Line[] };

// ฉากระหว่างทางแต่ละช่วง (ช่วงที่ 1 = ต้นทาง → คนที่ 1, ..., ช่วงที่ 4 = คนที่ 3 → ปลายทาง)
export type Theme = 'houses' | 'street' | 'market' | 'park' | 'field' | 'rail';
export const THEME_PROPS: Record<Theme, PropKey[]> = {
  houses: ['house', 'tree', 'fence', 'flowers', 'bush', 'tree'],
  street: ['shop', 'lamp', 'shop', 'tree', 'bush'],
  market: ['stall', 'stall', 'shop', 'lamp', 'flowers'],
  park: ['tree', 'bush', 'flowers', 'bench', 'tree', 'palm'],
  field: ['palm', 'field', 'pole', 'bush', 'palm', 'field'],
  rail: ['pole', 'fence', 'palm', 'bush', 'pole'],
};

export type Route = {
  from: PlaceKey;
  to: PlaceKey;
  skill: string;
  sky: [string, string]; // สีท้องฟ้าตอนออกเดินทาง → ตอนถึงปลายทาง (ค่อยๆ เปลี่ยนระหว่างเดิน ใช้สีโทนเดียวกัน ไม่งั้นช่วงกลางจะเป็นสีเทา)
  sun: string;
  hills: string;
  themes: [Theme, Theme, Theme, Theme];
  encounters: Encounter[];
};

export const ROUTES: Route[] = [
  {
    from: 'home',
    to: 'school',
    skill: 'ประธาน + กริยา',
    sky: ['#c4ebff', '#8fd3ff'],
    sun: '#ffd166',
    hills: '#9bc9a4',
    themes: ['houses', 'houses', 'street', 'street'],
    encounters: [
      {
        who: 'แม่', sprite: 'mom', lines: [
          { ask: 'ลูกสบายดีไหม', answers: [['ฉัน', 'สบายดี']], reply: 'ดีจ้ะ เดินทางระวังรถด้วยนะลูก' },
          { ask: 'หิวหรือเปล่าลูก', answers: [['ฉัน', 'หิว']], reply: 'เอ้า เอาขนมปังไปกินระหว่างทางนะ' },
        ],
      },
      { who: 'ลุงข้างบ้าน', sprite: 'neighborUncle', lines: [{ ask: 'จะไปไหนจ๊ะหลาน', answers: [['ฉัน', 'ไป', 'โรงเรียน']], reply: 'ตั้งใจเรียนนะ' }] },
      {
        who: 'คุณครู', sprite: 'teacher', lines: [
          { ask: 'มาทำอะไรจ๊ะ', answers: [['ฉัน', 'มา', 'เรียน']], reply: 'เก่งมาก เข้าห้องเรียนได้เลยจ้ะ' },
          { ask: 'ชอบอะไรจ๊ะ', answers: [['ฉัน', 'ชอบ', 'หนังสือ']], reply: 'ดีมาก ห้องสมุดมีหนังสือเยอะเลยนะ' },
        ],
      },
    ],
  },
  {
    from: 'school',
    to: 'market',
    skill: 'คำว่า "ไม่" อยู่หน้ากริยา',
    sky: ['#fff0c2', '#ffd29d'],
    sun: '#ffb703',
    hills: '#a3b18a',
    themes: ['street', 'street', 'market', 'market'],
    encounters: [
      {
        who: 'เพื่อน', sprite: 'friendGirl', lines: [
          { ask: 'กลับบ้านเลยไหม', answers: [['ฉัน', 'ไป', 'ตลาด']], reply: 'งั้นไปด้วยกัน!' },
          { ask: 'หนาวไหม', answers: [['ฉัน', 'ไม่', 'หนาว']], reply: 'ดีเลย งั้นไปเดินตลาดกัน' },
        ],
      },
      { who: 'ลุงขายข้าว', sprite: 'riceUncle', lines: [{ ask: 'กินข้าวไหมหนู', answers: [['ฉัน', 'ไม่', 'กิน']], reply: 'ไม่เป็นไร หิวเมื่อไหร่แวะมานะ' }] },
      {
        who: 'แม่ค้า', sprite: 'vendorAunt', lines: [
          { ask: 'จะเอาอะไรจ๊ะ', answers: [['ฉัน', 'ต้องการ', 'น้ำ']], reply: 'นี่จ้ะ น้ำเย็นๆ หนึ่งขวด' },
          { greet: 'มาซื้ออะไรจ๊ะหนู', situation: 'หนูอยากซื้อขนม แต่ไม่รู้ว่าต้องจ่ายกี่บาท ลองถามแม่ค้าดูสิ', answers: [['ขนม', 'นี้', 'ราคา', 'เท่าไหร่']], reply: 'ชิ้นละ 10 บาทจ้ะ' },
        ],
      },
    ],
  },
  {
    from: 'market',
    to: 'hospital',
    skill: 'คำถามอยู่ท้ายประโยค',
    sky: ['#d6ecff', '#a8d0ff'],
    sun: '#ffd166',
    hills: '#8fb8a8',
    themes: ['market', 'street', 'field', 'street'],
    encounters: [
      {
        who: 'ลุงคนขับรถ', sprite: 'driver', lines: [
          { greet: 'จะไปไหนหนู', situation: 'หนูหาโรงพยาบาลไม่เจอ ลองถามลุงคนขับรถดูสิ', answers: [['โรงพยาบาล', 'อยู่', 'ที่ไหน']], reply: 'อยู่ตรงไปอีกนิดเดียว ลุงไปส่งเอง' },
          { ask: 'ไปทำอะไรที่โรงพยาบาล', answers: [['ฉัน', 'ไป', 'หา', 'หมอ']], reply: 'ขึ้นรถมาเลย หายไวๆ นะ' },
        ],
      },
      { who: 'พยาบาล', sprite: 'nurse', lines: [{ ask: 'เป็นอะไรมาจ๊ะ', answers: [['ฉัน', 'ปวด', 'ท้อง']], reply: 'นั่งรอตรงนี้ เดี๋ยวคุณหมอตรวจให้นะ' }] },
      {
        who: 'คุณหมอ', sprite: 'doctor', lines: [
          { ask: 'กินข้าวหรือยัง', answers: [['ฉัน', 'กิน', 'ข้าว', 'แล้ว']], reply: 'ดีมาก กินยานี้แล้วจะหายนะ' },
          { greet: 'วันนี้รู้สึกดีขึ้นไหม', situation: 'หนูหายปวดท้องแล้ว อยากกลับบ้าน ลองขออนุญาตคุณหมอดูสิ', answers: [['ฉัน', 'กลับ', 'บ้าน', 'ได้', 'ไหม']], reply: 'ได้เลย พักผ่อนเยอะๆ นะ' },
        ],
      },
    ],
  },
  {
    from: 'park',
    to: 'library',
    skill: 'คำบอกเวลา + ประโยค 4 คำ',
    sky: ['#caf0f8', '#90e0ef'],
    sun: '#ffe066',
    hills: '#74c69d',
    themes: ['park', 'park', 'field', 'street'],
    encounters: [
      {
        who: 'เพื่อนเตะบอล', sprite: 'ballKid', lines: [
          { ask: 'มาเล่นบอลด้วยกันไหม', answers: [['วันนี้', 'ฉัน', 'ไม่', 'ว่าง'], ['ฉัน', 'ไม่', 'ว่าง', 'วันนี้']], reply: 'ไม่เป็นไร ไว้วันหลังนะ' },
          { ask: 'กินไอศกรีมด้วยกันไหม', answers: [['ฉัน', 'ไม่', 'เอา']], reply: 'ได้ งั้นเราเล่นบอลต่อนะ' },
        ],
      },
      {
        who: 'ลุงพาหมาเดินเล่น', sprite: 'dogUncle', lines: [
          { ask: 'หนูจะไปไหน', answers: [['ฉัน', 'จะ', 'ไป', 'ห้องสมุด']], reply: 'ห้องสมุดอยู่ข้างหน้านี่เอง' },
          { ask: 'วันนี้อากาศเป็นยังไง', answers: [['วันนี้', 'อากาศ', 'ร้อน', 'มาก'], ['อากาศ', 'วันนี้', 'ร้อน', 'มาก'], ['อากาศ', 'ร้อน', 'มาก', 'วันนี้']], reply: 'จริงด้วย ดื่มน้ำเยอะๆ นะ' },
        ],
      },
      { who: 'บรรณารักษ์', sprite: 'librarian', lines: [{ ask: 'ชอบอ่านอะไร', answers: [['ฉัน', 'ชอบ', 'อ่าน', 'นิทาน']], reply: 'นิทานอยู่ชั้นนี้จ้ะ เลือกได้เลย' }] },
    ],
  },
  {
    from: 'station',
    to: 'grandma',
    skill: 'รวมทุกแบบ + การ์ดหลอก',
    sky: ['#ffd6a5', '#ffadad'],
    sun: '#ff7b00',
    hills: '#b5838d',
    themes: ['rail', 'field', 'field', 'houses'],
    encounters: [
      {
        who: 'นายสถานี', sprite: 'stationMaster', lines: [
          { greet: 'สวัสดีจ้ะหนู', situation: 'หนูรอรถไฟนานแล้ว อยากรู้ว่ารถไฟจะมาตอนไหน ลองถามนายสถานีดูสิ', answers: [['รถไฟ', 'มา', 'เมื่อไหร่']], decoy: 'หิว', reply: 'อีก 5 นาทีรถไฟก็มาแล้ว' },
          { ask: 'หนูจะไปไหน', answers: [['ฉัน', 'ไป', 'หา', 'คุณยาย']], decoy: 'หนังสือ', reply: 'ขึ้นขบวนนี้เลย คุณยายต้องดีใจแน่ๆ' },
        ],
      },
      { who: 'แม่ค้าบนรถไฟ', sprite: 'trainVendor', lines: [{ ask: 'รับอะไรดีจ๊ะ', answers: [['ฉัน', 'ต้องการ', 'น้ำ', 'หนึ่ง', 'ขวด']], decoy: 'ไป', reply: 'นี่จ้ะ เดินทางปลอดภัยนะ' }] },
      { who: 'คุณยาย', sprite: 'grandma', lines: [{ ask: 'เหนื่อยไหมลูก', answers: [['ฉัน', 'ไม่', 'เหนื่อย', 'เลย']], decoy: 'ตลาด', reply: 'ยายดีใจที่หลานมาหานะ' }] },
    ],
  },
];

export type Hero = 'boy' | 'girl';
export const PARTICLE: Record<Hero, string> = { boy: 'ครับ', girl: 'ค่ะ' };
export const HERO_SPRITE: Record<Hero, CharKey> = { boy: 'heroBoy', girl: 'heroGirl' };

// ดาวที่ได้ = จำนวนคนที่ตอบถูกตั้งแต่ครั้งแรก (3 คน → 3 ดาว, 2 คน → 2 ดาว, น้อยกว่านั้น → 1 ดาว)
export const starsFor = (firstTry: number): number => (firstTry >= 3 ? 3 : firstTry >= 2 ? 2 : 1);
