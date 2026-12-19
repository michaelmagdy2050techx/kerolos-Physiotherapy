/**
 * Stylised anatomy figure built from simple shapes (no external assets).
 * Each view is a list of regions with an id, label and shape in SVG units.
 * A 3D renderer can later consume the same region ids, so saved data stays compatible.
 */
export type Shape = { e: [number, number, number, number] } | { r: [number, number, number, number, number] }; // ellipse cx,cy,rx,ry | rect x,y,w,h,radius
export type Region = { id: string; en: string; ar: string; shape: Shape };
export type ViewDef = { width: number; height: number; regions: Region[] };

const E = (cx: number, cy: number, rx: number, ry: number): Shape => ({ e: [cx, cy, rx, ry] });
const R = (x: number, y: number, w: number, h: number, r = 6): Shape => ({ r: [x, y, w, h, r] });

/** Mirror a shape across the figure's vertical axis (x = ox + 100). */
const mirror = (s: Shape, ox: number): Shape =>
  'e' in s ? { e: [2 * (ox + 100) - s.e[0], s.e[1], s.e[2], s.e[3]] } : { r: [2 * (ox + 100) - s.r[0] - s.r[2], s.r[1], s.r[2], s.r[3], s.r[4]] };

type Slot = { id: string; en: string; ar: string; shape: (ox: number) => Shape; pair?: boolean };

/** Build regions for a figure at x-offset `ox`. Paired slots produce _r/_l regions; `viewerLeftIs` says which side is on the viewer's left. */
function figure(slots: Slot[], ox: number, viewerLeftIs: 'r' | 'l', prefix: string): Region[] {
  const side = { r: { en: 'Right', ar: 'الأيمن' }, l: { en: 'Left', ar: 'الأيسر' } };
  const other = viewerLeftIs === 'r' ? 'l' : 'r';
  return slots.flatMap((s) => {
    const base = s.shape(ox);
    if (!s.pair) return [{ id: `${prefix}.${s.id}`, en: s.en, ar: s.ar, shape: base }];
    return [
      { id: `${prefix}.${s.id}_${viewerLeftIs}`, en: `${s.en} (${side[viewerLeftIs].en})`, ar: `${s.ar} ${side[viewerLeftIs].ar}`, shape: base },
      { id: `${prefix}.${s.id}_${other}`, en: `${s.en} (${side[other].en})`, ar: `${s.ar} ${side[other].ar}`, shape: mirror(base, ox) },
    ];
  });
}

const FRONT: Slot[] = [
  { id: 'head', en: 'Head', ar: 'الرأس', shape: (o) => E(o + 100, 36, 21, 26) },
  { id: 'neck', en: 'Neck', ar: 'الرقبة', shape: (o) => R(o + 90, 60, 20, 18, 5) },
  { id: 'shoulder', en: 'Shoulder', ar: 'الكتف', pair: true, shape: (o) => E(o + 67, 90, 16, 12) },
  { id: 'chest', en: 'Chest', ar: 'الصدر', pair: true, shape: (o) => R(o + 81, 82, 19, 40, 8) },
  { id: 'abdomen', en: 'Abdomen', ar: 'البطن', shape: (o) => R(o + 81, 124, 38, 50, 8) },
  { id: 'hip', en: 'Hip / groin', ar: 'الحوض / الفخذ الأعلى', pair: true, shape: (o) => R(o + 80, 176, 20, 24, 8) },
  { id: 'upper_arm', en: 'Upper arm', ar: 'العضد', pair: true, shape: (o) => E(o + 58, 126, 10, 24) },
  { id: 'elbow', en: 'Elbow', ar: 'الكوع', pair: true, shape: (o) => E(o + 54, 157, 8, 7) },
  { id: 'forearm', en: 'Forearm', ar: 'الساعد', pair: true, shape: (o) => E(o + 50, 186, 8.5, 21) },
  { id: 'hand', en: 'Wrist / hand', ar: 'الرسغ / اليد', pair: true, shape: (o) => E(o + 46, 220, 9, 12) },
  { id: 'thigh', en: 'Thigh', ar: 'الفخذ', pair: true, shape: (o) => E(o + 88, 238, 13, 34) },
  { id: 'knee', en: 'Knee', ar: 'الركبة', pair: true, shape: (o) => E(o + 88, 282, 10, 9) },
  { id: 'shin', en: 'Shin', ar: 'الساق', pair: true, shape: (o) => E(o + 88, 322, 9, 29) },
  { id: 'foot', en: 'Ankle / foot', ar: 'الكاحل / القدم', pair: true, shape: (o) => E(o + 86, 362, 11, 9) },
];

const BACK: Slot[] = [
  { id: 'head', en: 'Back of head', ar: 'مؤخرة الرأس', shape: (o) => E(o + 100, 36, 21, 26) },
  { id: 'cervical', en: 'Cervical spine', ar: 'الفقرات العنقية', shape: (o) => R(o + 90, 60, 20, 18, 5) },
  { id: 'shoulder', en: 'Posterior shoulder', ar: 'الكتف الخلفي', pair: true, shape: (o) => E(o + 67, 90, 16, 12) },
  { id: 'scapula', en: 'Scapula', ar: 'لوح الكتف', pair: true, shape: (o) => R(o + 81, 82, 19, 36, 8) },
  { id: 'thoracic', en: 'Thoracic spine', ar: 'الفقرات الصدرية', shape: (o) => R(o + 81, 120, 38, 24, 6) },
  { id: 'lumbar', en: 'Lower back (lumbar)', ar: 'أسفل الظهر (القطنية)', shape: (o) => R(o + 81, 146, 38, 28, 6) },
  { id: 'glute', en: 'Buttock', ar: 'الأرداف', pair: true, shape: (o) => R(o + 80, 176, 20, 24, 8) },
  { id: 'upper_arm', en: 'Back of arm', ar: 'خلف العضد', pair: true, shape: (o) => E(o + 58, 126, 10, 24) },
  { id: 'elbow', en: 'Elbow', ar: 'الكوع', pair: true, shape: (o) => E(o + 54, 157, 8, 7) },
  { id: 'forearm', en: 'Forearm', ar: 'الساعد', pair: true, shape: (o) => E(o + 50, 186, 8.5, 21) },
  { id: 'hand', en: 'Back of hand', ar: 'ظهر اليد', pair: true, shape: (o) => E(o + 46, 220, 9, 12) },
  { id: 'hamstring', en: 'Back of thigh', ar: 'خلف الفخذ', pair: true, shape: (o) => E(o + 88, 238, 13, 34) },
  { id: 'knee', en: 'Back of knee', ar: 'خلف الركبة', pair: true, shape: (o) => E(o + 88, 282, 10, 9) },
  { id: 'calf', en: 'Calf', ar: 'بطن الساق', pair: true, shape: (o) => E(o + 88, 322, 9, 29) },
  { id: 'heel', en: 'Heel / Achilles', ar: 'الكعب / وتر أكيليس', pair: true, shape: (o) => E(o + 86, 362, 11, 9) },
];

const MUSCLES_FRONT: Slot[] = [
  { id: 'head', en: 'Head', ar: 'الرأس', shape: (o) => E(o + 100, 36, 21, 26) },
  { id: 'scm', en: 'Sternocleidomastoid', ar: 'القصية الترقوية الخشائية', pair: true, shape: (o) => R(o + 90, 60, 9, 20, 4) },
  { id: 'deltoid', en: 'Deltoid', ar: 'الدالية', pair: true, shape: (o) => E(o + 66, 94, 14, 14) },
  { id: 'pectoralis', en: 'Pectoralis major', ar: 'الصدرية الكبرى', pair: true, shape: (o) => R(o + 80, 84, 20, 30, 10) },
  { id: 'rectus_abdominis', en: 'Rectus abdominis', ar: 'المستقيمة البطنية', shape: (o) => R(o + 90, 118, 20, 58, 6) },
  { id: 'oblique', en: 'External oblique', ar: 'المائلة الخارجية', pair: true, shape: (o) => R(o + 79, 120, 10, 50, 5) },
  { id: 'biceps', en: 'Biceps', ar: 'ذات الرأسين العضدية', pair: true, shape: (o) => E(o + 58, 128, 9, 20) },
  { id: 'forearm_flexors', en: 'Forearm flexors', ar: 'قابضات الساعد', pair: true, shape: (o) => E(o + 50, 182, 8, 22) },
  { id: 'hip_flexors', en: 'Hip flexors', ar: 'قابضات الورك', pair: true, shape: (o) => R(o + 84, 178, 14, 18, 6) },
  { id: 'quadriceps', en: 'Quadriceps', ar: 'رباعية الرؤوس', pair: true, shape: (o) => E(o + 86, 240, 11, 34) },
  { id: 'adductors', en: 'Adductors', ar: 'العضلات المقربة', pair: true, shape: (o) => E(o + 97, 222, 4, 18) },
  { id: 'tibialis', en: 'Tibialis anterior', ar: 'الظنبوبية الأمامية', pair: true, shape: (o) => E(o + 86, 322, 7, 28) },
];

const MUSCLES_BACK: Slot[] = [
  { id: 'trapezius', en: 'Trapezius', ar: 'شبه المنحرفة', shape: (o) => R(o + 78, 62, 44, 36, 14) },
  { id: 'rhomboids', en: 'Rhomboids', ar: 'المعينية', pair: true, shape: (o) => R(o + 88, 100, 11, 22, 4) },
  { id: 'posterior_deltoid', en: 'Posterior deltoid', ar: 'الدالية الخلفية', pair: true, shape: (o) => E(o + 66, 94, 14, 14) },
  { id: 'latissimus', en: 'Latissimus dorsi', ar: 'الظهرية العريضة', pair: true, shape: (o) => R(o + 77, 112, 12, 42, 6) },
  { id: 'erector_spinae', en: 'Erector spinae', ar: 'ناصبة الفقار', shape: (o) => R(o + 91, 124, 18, 50, 6) },
  { id: 'triceps', en: 'Triceps', ar: 'ثلاثية الرؤوس العضدية', pair: true, shape: (o) => E(o + 58, 128, 9, 20) },
  { id: 'forearm_extensors', en: 'Forearm extensors', ar: 'باسطات الساعد', pair: true, shape: (o) => E(o + 50, 182, 8, 22) },
  { id: 'gluteus_maximus', en: 'Gluteus maximus', ar: 'الألوية الكبرى', pair: true, shape: (o) => R(o + 80, 178, 20, 24, 9) },
  { id: 'gluteus_medius', en: 'Gluteus medius', ar: 'الألوية الوسطى', pair: true, shape: (o) => E(o + 76, 172, 6, 8) },
  { id: 'hamstrings', en: 'Hamstrings', ar: 'أوتار الركبة الخلفية', pair: true, shape: (o) => E(o + 88, 242, 12, 34) },
  { id: 'gastrocnemius', en: 'Gastrocnemius', ar: 'التوأمية الساقية', pair: true, shape: (o) => E(o + 88, 310, 10, 20) },
  { id: 'soleus', en: 'Soleus / Achilles', ar: 'النعلية / وتر أكيليس', pair: true, shape: (o) => E(o + 87, 346, 6, 14) },
];

export const VIEWS: Record<'FRONT' | 'BACK' | 'MUSCLE', ViewDef> = {
  FRONT: { width: 200, height: 380, regions: figure(FRONT, 0, 'r', 'front') },
  BACK: { width: 200, height: 380, regions: figure(BACK, 0, 'l', 'back') },
  MUSCLE: {
    width: 400,
    height: 380,
    regions: [...figure(MUSCLES_FRONT, 0, 'r', 'm.front'), ...figure(MUSCLES_BACK, 200, 'l', 'm.back')],
  },
};

export const regionLabel = (view: keyof typeof VIEWS, id: string, lang: 'ar' | 'en') => {
  const r = VIEWS[view].regions.find((x) => x.id === id);
  return r ? r[lang] : id;
};
