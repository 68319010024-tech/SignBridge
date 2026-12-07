// ข้อมูลมินิเกม "เดินทางเรียงประโยค" (เฉพาะ build ของ Pi): 5 เส้นทาง แต่ละเส้นทางเจอคน 3 คน
// เป้าหมาย: ฝึกลำดับคำในประโยคภาษาไทย (ประธาน → ปฏิเสธ → กริยา → กรรม → คำถามท้ายประโยค)
// แต่ละคนมีบทพูด 1-2 แบบ เกมสุ่มมาแบบหนึ่งทุกครั้งที่เล่น เล่นซ้ำจะได้ไม่เจอคำถามเดิมตลอด
// answers = ลำดับคำที่ถูก (มีได้หลายแบบ เช่น คำบอกเวลาไว้หน้าหรือท้ายประโยค) — ไม่ต้องใส่ ครับ/ค่ะ เกมเติมให้ท้ายประโยคเอง
// ask = คนนั้นถามเด็ก / situation = เด็กต้องเป็นฝ่ายถามเอง (บอกสถานการณ์โดยไม่เฉลยลำดับคำ คนนั้นจะทักก่อนด้วย greet)
// {me} = ผม/หนู, {name} = บ่าว/นุ้ย ตามตัวละครที่เลือก — คนอื่นห้ามเรียกเด็กว่า "หนู" (สับสนกับที่สาวนุ้ยใช้แทนตัวเอง)
// decoy = การ์ดหลอก 1 ใบ (เฉพาะเส้นทางสุดท้าย) ต้องไม่ทำให้เกิดประโยคอื่นที่ถูกได้ด้วย
import type { CharKey } from './characters';
import type { PropKey, SetKey } from './scenery';

export type Line = {
  ask?: string;
  situation?: string;
  greet?: string;
  answers: string[][];
  decoy?: string;
  reply: string;
};

// at/set = สถานที่ประจำตัวของคนนั้น (คนแรกอยู่ที่ต้นทาง คนสุดท้ายอยู่ที่ปลายทาง)
export type Encounter = { who: string; sprite: CharKey; at: string; set: SetKey; lines: Line[] };

export type PlaceKey = 'home' | 'school' | 'market' | 'hospital' | 'park' | 'library' | 'station' | 'grandma';
export const PLACES: Record<PlaceKey, { name: string; set: SetKey }> = {
  home: { name: 'บ้าน', set: 'home' },
  school: { name: 'โรงเรียน', set: 'school' },
  market: { name: 'ตลาด', set: 'market' },
  hospital: { name: 'โรงพยาบาล', set: 'hospital' },
  park: { name: 'สวนสาธารณะ', set: 'football' },
  library: { name: 'ห้องสมุด', set: 'library' },
  station: { name: 'สถานีรถไฟ', set: 'station' },
  grandma: { name: 'บ้านคุณยาย', set: 'grandma' },
};

// ฉากระหว่างทางแต่ละช่วง: [ก่อนคนที่ 1, คนที่ 1→2, คนที่ 2→3, หลังคนที่ 3]
export type Theme = 'houses' | 'street' | 'market' | 'park' | 'field' | 'rail';
export const THEME_PROPS: Record<Theme, PropKey[]> = {
  houses: ['house', 'tree', 'fence', 'flowers', 'bush', 'sign'],
  street: ['shop', 'lamp', 'shop', 'tree', 'bench', 'bush'],
  market: ['stall', 'shop', 'lamp', 'stall', 'flowers'],
  park: ['tree', 'bush', 'flowers', 'bench', 'tree', 'lamp'],
  field: ['palm', 'field', 'buffalo', 'bush', 'palm', 'field'],
  rail: ['pole', 'fence', 'palm', 'bush', 'field'],
};

// walk = เดินผ่านฉากตาม themes, platform = เดินตามชานชาลาไปขึ้นรถไฟ, train = นั่งรถไฟ, tuktuk = นั่งรถตุ๊กตุ๊ก, ward = เดินในโรงพยาบาล
export type Link = 'walk' | 'platform' | 'train' | 'tuktuk' | 'ward';

export type Route = {
  from: PlaceKey;
  to: PlaceKey;
  skill: string;
  sky: [string, string]; // สีท้องฟ้าตอนออกเดินทาง → ตอนถึงปลายทาง (ค่อยๆ เปลี่ยนระหว่างเดิน ใช้สีโทนเดียวกัน ไม่งั้นช่วงกลางจะเป็นสีเทา)
  skyTop: string; // สีฟ้าด้านบนสุด (ไล่ลงมาหาสี sky ที่ขอบฟ้า)
  sun: string;
  hills: string;
  themes: [Theme, Theme, Theme, Theme];
  links?: [Link, Link]; // วิธีเดินทาง [คนที่ 1→2, คนที่ 2→3]
  encounters: Encounter[];
};

export const ROUTES: Route[] = [
  {
    from: 'home',
    to: 'school',
    skill: 'ประธาน + กริยา',
    sky: ['#c4ebff', '#8fd3ff'],
    skyTop: '#4aa3ee',
    sun: '#ffd166',
    hills: '#9bc9a4',
    themes: ['houses', 'houses', 'street', 'street'],
    encounters: [
      {
        who: 'แม่', sprite: 'mom', at: 'หน้าบ้าน', set: 'home', lines: [
          { ask: '{name} เมื่อวานไม่สบาย วันนี้เป็นยังไงบ้างลูก', answers: [['{me}', 'สบายดี', 'แล้ว']], reply: 'แม่ค่อยโล่งใจหน่อย ไปโรงเรียนดีๆ นะลูก' },
          { ask: '{name} เมื่อเช้ากินข้าวไปนิดเดียวเอง หิวหรือเปล่าลูก', answers: [['{me}', 'หิว', 'นิดหน่อย']], reply: 'งั้นเอาขนมปังไปกินระหว่างทางนะลูก' },
        ],
      },
      {
        who: 'ลุงข้างบ้าน', sprite: 'neighborUncle', at: 'สวนผักข้างบ้าน', set: 'neighbor', lines: [
          { ask: 'อ้าว {name} สะพายกระเป๋าใบโตเชียว จะไปไหนแต่เช้าล่ะหลาน', answers: [['{me}', 'จะ', 'ไป', 'โรงเรียน']], reply: 'ขยันจริงๆ ตั้งใจเรียนนะหลาน' },
        ],
      },
      {
        who: 'คุณครู', sprite: 'teacher', at: 'โรงเรียน', set: 'school', lines: [
          { ask: 'สวัสดีจ้ะ {name} มาถึงเช้าจัง วันนี้มาโรงเรียนยังไงจ๊ะ', answers: [['{me}', 'เดิน', 'มา']], reply: 'เก่งมากเลย เข้าห้องเรียนกันเถอะจ้ะ' },
          { ask: 'สวัสดีจ้ะ {name} ครูอยากรู้จัง ชอบเรียนวิชาอะไรที่สุดจ๊ะ', answers: [['{me}', 'ชอบ', 'ภาษาไทย', 'ที่สุด']], reply: 'ครูดีใจจัง วันนี้เรามาเรียนภาษาไทยกันนะจ๊ะ' },
        ],
      },
    ],
  },
  {
    from: 'school',
    to: 'market',
    skill: 'คำว่า "ไม่" อยู่หน้ากริยา',
    sky: ['#fff0c2', '#ffd29d'],
    skyTop: '#f08a5a',
    sun: '#ffb703',
    hills: '#a3b18a',
    themes: ['houses', 'street', 'market', 'market'],
    encounters: [
      {
        who: 'เพื่อน', sprite: 'friendGirl', at: 'หน้าโรงเรียน', set: 'school', lines: [
          { ask: 'เลิกเรียนแล้ว {name} จะกลับบ้านเลยหรือเปล่า', answers: [['{me}', 'ยัง', 'ไม่', 'กลับ']], reply: 'อ๋อ จะไปตลาดต่อนี่เอง เที่ยวให้สนุกนะ!' },
          { ask: 'วันนี้ลมแรงจัง {name} หนาวไหม', answers: [['{me}', 'ไม่', 'หนาว', 'เลย']], reply: 'ดีแล้ว เดินไปตลาดระวังรถด้วยนะ' },
        ],
      },
      {
        who: 'ลุงขายข้าว', sprite: 'riceUncle', at: 'ร้านขายข้าว', set: 'rice', lines: [
          { ask: 'ข้าวหมูแดงร้อนๆ จ้า แวะกินข้าวก่อนไหมน้อง', answers: [['{me}', 'ยัง', 'ไม่', 'หิว']], reply: 'ไม่เป็นไร หิวเมื่อไหร่แวะมานะน้อง' },
        ],
      },
      {
        who: 'แม่ค้า', sprite: 'vendorAunt', at: 'ตลาด', set: 'market', lines: [
          { ask: 'น้ำส้มคั้นสดๆ จ้ะ ใส่น้ำแข็งด้วยไหมน้อง', answers: [['{me}', 'ไม่', 'เอา', 'น้ำแข็ง']], reply: 'ได้เลยจ้ะ นี่จ้ะ น้ำส้มไม่ใส่น้ำแข็ง' },
          { greet: 'ขนมอร่อยๆ จ้า เลือกดูก่อนได้นะน้อง', situation: 'ขนมชิ้นนี้น่ากินจัง แต่ไม่รู้ว่ากี่บาท ลองถามแม่ค้าดูดีกว่า', answers: [['ขนม', 'ชิ้นนี้', 'ราคา', 'เท่าไหร่'], ['ราคา', 'ขนม', 'ชิ้นนี้', 'เท่าไหร่']], reply: 'ชิ้นละ 10 บาทจ้ะ อร่อยนะ ลองดูสิ' },
        ],
      },
    ],
  },
  {
    from: 'market',
    to: 'hospital',
    skill: 'คำถามอยู่ท้ายประโยค',
    sky: ['#d6ecff', '#a8d0ff'],
    skyTop: '#5a9bea',
    sun: '#ffd166',
    hills: '#8fb8a8',
    themes: ['market', 'street', 'park', 'street'],
    links: ['tuktuk', 'ward'],
    encounters: [
      {
        who: 'ลุงคนขับรถ', sprite: 'driver', at: 'ป้ายจอดรถหน้าตลาด', set: 'taxi', lines: [
          { greet: 'นั่งรถไหมน้อง ลุงพาไปได้ทุกที่เลยนะ', situation: 'ปวดท้องจัง อยากไปโรงพยาบาล แต่ไม่รู้ว่าอยู่ตรงไหน ลองถามลุงดูดีกว่า', answers: [['โรงพยาบาล', 'อยู่', 'ที่ไหน']], reply: 'ตรงไปนิดเดียวเอง ขึ้นรถมาเลย เดี๋ยวลุงไปส่ง' },
          { ask: 'หน้าซีดเชียวน้อง ให้ลุงไปส่งที่ไหนดี', answers: [['{me}', 'อยาก', 'ไป', 'โรงพยาบาล']], reply: 'ได้เลย ขึ้นรถมา เดี๋ยวลุงรีบพาไป' },
        ],
      },
      {
        who: 'พยาบาล', sprite: 'nurse', at: 'โรงพยาบาล', set: 'hospital', lines: [
          { ask: 'สวัสดีจ้ะ เดินกุมท้องมาเชียว เป็นอะไรมาจ๊ะ', answers: [['{me}', 'ปวด', 'ท้อง', 'มาก']], reply: 'ไม่ต้องกลัวนะ เดินไปหาคุณหมอที่ห้องตรวจได้เลยจ้ะ' },
        ],
      },
      {
        who: 'คุณหมอ', sprite: 'doctor', at: 'ห้องตรวจ', set: 'exam', lines: [
          { ask: 'ไหน หมอขอตรวจหน่อยนะ วันนี้กินข้าวหรือยัง', answers: [['{me}', 'กิน', 'ข้าว', 'แล้ว']], reply: 'ดีมาก งั้นกินยานี้ แล้วพักผ่อนเยอะๆ นะ' },
          { greet: 'หมอตรวจแล้ว ไม่เป็นอะไรมาก กินยาแล้วดีขึ้นใช่ไหม', situation: 'หายปวดท้องแล้ว อยากกลับบ้านจัง ลองถามคุณหมอดูดีกว่า', answers: [['{me}', 'กลับ', 'บ้าน', 'ได้ไหม']], reply: 'ได้เลย กลับไปพักผ่อนเยอะๆ นะ' },
        ],
      },
    ],
  },
  {
    from: 'park',
    to: 'library',
    skill: 'คำบอกเวลา + ประโยคยาวขึ้น',
    sky: ['#caf0f8', '#90e0ef'],
    skyTop: '#35a7dc',
    sun: '#ffe066',
    hills: '#74c69d',
    themes: ['park', 'park', 'street', 'houses'],
    encounters: [
      {
        who: 'เพื่อนเตะบอล', sprite: 'ballKid', at: 'สนามเด็กเล่น', set: 'football', lines: [
          { ask: '{name}! มาเตะบอลกันไหม ขาดอีกคนพอดีเลย', answers: [['วันนี้', '{me}', 'ไม่', 'ว่าง'], ['{me}', 'ไม่', 'ว่าง', 'วันนี้']], reply: 'เสียดายจัง งั้นไว้วันหลังนะ' },
          { ask: '{name}! พรุ่งนี้ว่างไหม ไปกินไอศกรีมด้วยกันนะ', answers: [['พรุ่งนี้', '{me}', 'ว่าง', 'พอดี'], ['{me}', 'ว่าง', 'พรุ่งนี้', 'พอดี']], reply: 'เย้! งั้นพรุ่งนี้เจอกันนะ' },
        ],
      },
      {
        who: 'ลุงพาหมาเดินเล่น', sprite: 'dogUncle', at: 'ริมสระน้ำ', set: 'pond', lines: [
          { ask: 'เดินรีบเชียวหลาน จะไปทำอะไรล่ะ', answers: [['{me}', 'จะ', 'ไป', 'ยืม', 'หนังสือ']], reply: 'ดีจริงๆ ห้องสมุดอยู่ข้างหน้านี่เอง' },
          { ask: 'เจ้าตูบหอบแฮ่กๆ เลย หลานว่าวันนี้อากาศเป็นยังไง', answers: [['วันนี้', 'อากาศ', 'ร้อน', 'มาก'], ['อากาศ', 'วันนี้', 'ร้อน', 'มาก'], ['อากาศ', 'ร้อน', 'มาก', 'วันนี้']], reply: 'นั่นสิ ดื่มน้ำเยอะๆ นะหลาน' },
        ],
      },
      {
        who: 'บรรณารักษ์', sprite: 'librarian', at: 'ห้องสมุด', set: 'library', lines: [
          { ask: 'ยินดีต้อนรับจ้ะ น้องชอบอ่านหนังสือแบบไหนจ๊ะ', answers: [['{me}', 'ชอบ', 'อ่าน', 'นิทาน']], reply: 'งั้นตามพี่มาเลย มีนิทานสนุกๆ เพียบจ้ะ' },
        ],
      },
    ],
  },
  {
    from: 'station',
    to: 'grandma',
    skill: 'รวมทุกแบบ + การ์ดหลอก',
    sky: ['#ffd6a5', '#ffadad'],
    skyTop: '#8a5aa8',
    sun: '#ff7b00',
    hills: '#b5838d',
    themes: ['houses', 'rail', 'field', 'field'],
    links: ['platform', 'train'],
    encounters: [
      {
        who: 'นายสถานี', sprite: 'stationMaster', at: 'สถานีรถไฟ', set: 'station', lines: [
          { greet: 'สวัสดี จะขึ้นรถไฟเหรอหลาน', situation: 'รถไฟจอดอยู่แล้ว แต่ไม่รู้ว่าจะออกตอนไหน ลองถามนายสถานีดูดีกว่า', answers: [['รถไฟ', 'จะ', 'ออก', 'เมื่อไหร่'], ['เมื่อไหร่', 'รถไฟ', 'จะ', 'ออก']], decoy: 'หิว', reply: 'อีก 5 นาทีก็ออกแล้ว รีบขึ้นรถไฟเลยหลาน' },
          { ask: 'เดินทางคนเดียวเหรอ เก่งจัง จะไปหาใครล่ะหลาน', answers: [['{me}', 'จะ', 'ไป', 'หา', 'คุณยาย']], decoy: 'อร่อย', reply: 'ขึ้นขบวนนี้ได้เลย คุณยายต้องดีใจแน่ๆ' },
        ],
      },
      {
        who: 'แม่ค้าบนรถไฟ', sprite: 'trainVendor', at: 'บนรถไฟ', set: 'train', lines: [
          { ask: 'น้ำเย็นๆ ขนมอร่อยๆ จ้า รับอะไรดีจ๊ะน้อง', answers: [['{me}', 'ขอ', 'น้ำ', 'หนึ่ง', 'ขวด']], decoy: 'นอน', reply: 'นี่จ้ะ น้ำหนึ่งขวด เดินทางปลอดภัยนะจ๊ะ' },
        ],
      },
      {
        who: 'คุณยาย', sprite: 'grandma', at: 'บ้านคุณยาย', set: 'grandma', lines: [
          { ask: '{name}หลานยาย! นั่งรถไฟมาตั้งไกล เหนื่อยไหมลูก', answers: [['{me}', 'ไม่', 'เหนื่อย', 'เลย']], decoy: 'ตลาด', reply: 'เก่งจริงๆ มากินข้าวกัน ยายทำกับข้าวรอแล้ว' },
        ],
      },
    ],
  },
];

export type Hero = 'boy' | 'girl';
// ตัวเอก: name = ชื่อเต็ม, call = ชื่อที่คนรู้จักเรียก, me = สรรพนามแทนตัว
export const HEROES: Record<Hero, { name: string; call: string; me: string; trait: string; start: (to: string) => string }> = {
  boy: { name: 'น้องบ่าว', call: 'บ่าว', me: 'ผม', trait: 'ร่าเริง ชอบผจญภัย', start: (to) => `ผมพร้อมลุยแล้วครับ ไป${to}กันเลย!` },
  girl: { name: 'สาวนุ้ย', call: 'นุ้ย', me: 'หนู', trait: 'อ่อนหวาน ช่างสังเกต', start: (to) => `หนูพร้อมแล้วค่ะ ไป${to}กันนะคะ` },
};
// แทน {me} (ผม/หนู) และ {name} (บ่าว/นุ้ย) ในบทพูดตามตัวละครที่เลือก
export function lineFor(line: Line, hero: Hero): Line {
  const h = HEROES[hero];
  const fill = (t: string) => t.replaceAll('{me}', h.me).replaceAll('{name}', h.call);
  return { ...line, ask: line.ask && fill(line.ask), greet: line.greet && fill(line.greet), situation: line.situation && fill(line.situation), answers: line.answers.map((ws) => ws.map(fill)), reply: fill(line.reply) };
}
export const PARTICLE: Record<Hero, string> = { boy: 'ครับ', girl: 'ค่ะ' };
// เด็กผู้หญิงถามใช้ "คะ" (เสียงตรี) ตอบใช้ "ค่ะ" — situation คือข้อที่เด็กเป็นฝ่ายถามเสมอ
export const particleFor = (hero: Hero, line: Line): string => (hero === 'girl' && line.situation ? 'คะ' : PARTICLE[hero]);
export const HERO_SPRITE: Record<Hero, CharKey> = { boy: 'heroBoy', girl: 'heroGirl' };
