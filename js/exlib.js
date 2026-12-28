// Muscles, strength standards and the wider exercise library.
//
// Every exercise gets the muscles it works (primary counts as a full set on the muscle map, secondary as half)
// and, if it can be ranked, a strength standard: five boundaries for Bronze, Silver, Gold, Platinum and Diamond.
//   - weight exercises: estimated 1-rep max divided by bodyweight, for a 180 lb, 18-35 year-old male lifter
//     (scaled to you in strength.js). "db" = the number you type is ONE dumbbell, and the standard is per dumbbell.
//   - bodyweight exercises: reps in one set (added weight counts as extra reps).
// Harder lifts have smaller numbers, so 35 lb lateral raises rank far above 35 lb curls.
// The numbers are rough community strength standards, good for tracking your own progress - not lab data.

import { EXTRA, EXTRA_CUES, ALIASES } from './exmore.js';
import { makeDoc } from './search.js';

export { ALIASES };
export const MUSCLES = {
  chest: { name: 'Chest', region: 'Chest' },
  delts: { name: 'Shoulders', region: 'Shoulders' },
  reardelts: { name: 'Rear delts', region: 'Shoulders' },
  traps: { name: 'Traps', region: 'Back' },
  neck: { name: 'Neck', region: 'Back' },
  lats: { name: 'Lats', region: 'Back' },
  upperback: { name: 'Upper back', region: 'Back' },
  lowerback: { name: 'Lower back', region: 'Back' },
  biceps: { name: 'Biceps', region: 'Arms' },
  triceps: { name: 'Triceps', region: 'Arms' },
  forearms: { name: 'Forearms', region: 'Arms' },
  abs: { name: 'Abs', region: 'Core' },
  obliques: { name: 'Obliques', region: 'Core' },
  glutes: { name: 'Glutes', region: 'Legs' },
  quads: { name: 'Quads', region: 'Legs' },
  hams: { name: 'Hamstrings', region: 'Legs' },
  adductors: { name: 'Adductors', region: 'Legs' },
  calves: { name: 'Calves', region: 'Legs' },
};
export const REGIONS = ['Back', 'Chest', 'Core', 'Arms', 'Shoulders', 'Legs'];
export const EQUIPMENT = { barbell: 'Barbell', dumbbell: 'Dumbbell', cable: 'Cable', machine: 'Machine', body: 'Bodyweight', kettlebell: 'Kettlebell', band: 'Band', balance: 'BOSU / balance', other: 'Other' };

// Muscles + standards for the original D-line program exercises (defined in program.js)
// [primary, secondary, equipment, standard, flags]
const CORE_META = {
  'hang-clean': ['glutes,hams,traps,quads', 'upperback,delts,calves,lowerback', 'barbell', [0.45, 0.7, 0.95, 1.25, 1.55]],
  'power-clean': ['glutes,hams,traps,quads', 'upperback,lowerback,calves,delts', 'barbell', [0.5, 0.75, 1.0, 1.3, 1.6]],
  'push-press': ['delts,triceps', 'quads,glutes,traps,upperback', 'barbell', [0.45, 0.65, 0.9, 1.2, 1.55]],
  'box-jump': ['quads,glutes', 'calves,hams', 'body', null],
  'broad-jump': ['glutes,quads', 'hams,calves', 'body', null],
  'mb-chest-pass': ['chest,triceps', 'delts', 'other', null],
  'landmine-punch': ['delts,chest', 'triceps,obliques,quads', 'barbell', [0.15, 0.25, 0.4, 0.55, 0.7]],
  'kb-swing': ['glutes,hams', 'lowerback,abs,delts,forearms', 'kettlebell', [0.15, 0.25, 0.4, 0.55, 0.7]],
  'back-squat': ['quads,glutes', 'adductors,lowerback,hams,abs', 'barbell', [0.75, 1.25, 1.5, 2.25, 2.75]],
  'front-squat': ['quads', 'glutes,upperback,abs,adductors', 'barbell', [0.6, 0.95, 1.25, 1.75, 2.2]],
  'trap-dl': ['quads,glutes,hams', 'lowerback,traps,forearms,upperback', 'barbell', [1.0, 1.5, 2.0, 2.6, 3.1]],
  rdl: ['hams,glutes', 'lowerback,forearms,adductors', 'barbell', [0.7, 1.0, 1.4, 1.85, 2.3]],
  bss: ['quads,glutes', 'adductors,hams', 'dumbbell', [0.1, 0.2, 0.35, 0.5, 0.65], 'db'],
  'walk-lunge': ['quads,glutes', 'adductors,hams,calves', 'dumbbell', [0.1, 0.2, 0.35, 0.5, 0.65], 'db'],
  'hip-thrust': ['glutes', 'hams,quads', 'barbell', [0.6, 1.1, 1.7, 2.4, 3.1]],
  nordic: ['hams', 'calves,glutes', 'body', [1, 3, 6, 10, 15]],
  'sled-push': ['quads,glutes,calves', 'hams,delts,triceps,abs', 'other', null],
  bench: ['chest,triceps', 'delts', 'barbell', [0.5, 0.75, 1.0, 1.5, 2.0]],
  'incline-db': ['chest,delts', 'triceps', 'dumbbell', [0.18, 0.3, 0.45, 0.62, 0.82], 'db'],
  'cg-bench': ['triceps,chest', 'delts', 'barbell', [0.45, 0.65, 0.9, 1.25, 1.6]],
  ohp: ['delts,triceps', 'traps,upperback,abs', 'barbell', [0.35, 0.55, 0.75, 1.0, 1.3]],
  dips: ['chest,triceps', 'delts', 'body', [2, 8, 17, 27, 38]],
  pushup: ['chest,triceps', 'delts,abs', 'body', [5, 18, 32, 48, 66]],
  'bb-row': ['lats,upperback', 'reardelts,biceps,lowerback,forearms', 'barbell', [0.45, 0.7, 0.95, 1.35, 1.7]],
  'db-row': ['lats,upperback', 'reardelts,biceps,forearms', 'dumbbell', [0.2, 0.35, 0.55, 0.75, 1.0], 'db'],
  pullup: ['lats,upperback', 'biceps,forearms,reardelts,abs', 'body', [1, 5, 12, 20, 28]],
  'lat-pd': ['lats', 'upperback,biceps,reardelts', 'cable', [0.45, 0.7, 1.0, 1.3, 1.6]],
  'face-pull': ['reardelts,upperback', 'traps,delts', 'cable', [0.15, 0.28, 0.42, 0.6, 0.8]],
  'neck-4way': ['neck', 'traps', 'other', null],
  shrug: ['traps', 'forearms,upperback', 'barbell', [0.65, 1.05, 1.55, 2.15, 2.7]],
  farmer: ['forearms,traps', 'abs,obliques,quads,glutes', 'dumbbell', null],
  'plate-pinch': ['forearms', '', 'other', null],
  pallof: ['obliques,abs', 'glutes', 'cable', null],
  'ab-wheel': ['abs', 'lats,obliques,lowerback', 'other', [1, 6, 14, 24, 35]],
  plank: ['abs,obliques', 'lowerback,delts', 'body', null],
  hlr: ['abs', 'obliques,forearms,lats', 'body', [1, 6, 13, 21, 30]],
  getoff: ['quads,glutes,calves', 'hams', 'body', null],
  'hand-fight': ['forearms,delts', 'chest,triceps,upperback', 'other', null],
  'bag-drill': ['quads,glutes', 'calves,delts', 'other', null],
  'pro-agility': ['quads,glutes,calves', 'hams,adductors', 'body', null],
  'sprint-10': ['quads,glutes,hams,calves', '', 'body', null, 'cardio'],
  'sprint-40': ['hams,glutes,quads,calves', '', 'body', null, 'cardio'],
  mobility: ['glutes,adductors', 'hams', 'body', null, 'stretch'],
};

// The wider library: [id, name, category, type, equipment, primary, secondary, standard, flags, rest seconds]
// flags: db = per-dumbbell weight, cardio = counts half on the muscle map, stretch = not counted as training volume,
//        warm = warm-up / prehab work: counts half on the muscle map and gets no auto weight & reps
const R = (...a) => a;
const MORE = [
  // ---- chest / pressing ----
  R('incline-bench', 'Incline Bench Press', 'Upper Push', 'weight', 'barbell', 'chest,delts', 'triceps', [0.45, 0.65, 0.9, 1.2, 1.55], '', 150),
  R('decline-bench', 'Decline Bench Press', 'Upper Push', 'weight', 'barbell', 'chest,triceps', 'delts', [0.55, 0.8, 1.05, 1.5, 1.95], '', 150),
  R('db-bench', 'Dumbbell Bench Press', 'Upper Push', 'weight', 'dumbbell', 'chest,triceps', 'delts', [0.2, 0.35, 0.5, 0.7, 0.9], 'db', 120),
  R('floor-press', 'Floor Press', 'Upper Push', 'weight', 'barbell', 'chest,triceps', 'delts', [0.45, 0.7, 0.95, 1.35, 1.75], '', 120),
  R('pin-press', 'Bench Pin Press', 'Upper Push', 'weight', 'barbell', 'triceps,chest', 'delts', [0.45, 0.7, 0.95, 1.35, 1.75], '', 120),
  R('machine-chest', 'Machine Chest Press', 'Upper Push', 'weight', 'machine', 'chest,triceps', 'delts', [0.4, 0.65, 0.95, 1.35, 1.75], '', 90),
  R('db-fly', 'Dumbbell Fly', 'Upper Push', 'weight', 'dumbbell', 'chest', 'delts', [0.08, 0.15, 0.25, 0.38, 0.5], 'db', 75),
  R('incline-db-fly', 'Incline Dumbbell Fly', 'Upper Push', 'weight', 'dumbbell', 'chest', 'delts', [0.07, 0.14, 0.23, 0.35, 0.47], 'db', 75),
  R('cable-fly', 'Cable Fly', 'Upper Push', 'weight', 'cable', 'chest', 'delts', [0.15, 0.28, 0.45, 0.65, 0.85], '', 75),
  R('pec-deck', 'Pec Deck', 'Upper Push', 'weight', 'machine', 'chest', 'delts', [0.3, 0.55, 0.85, 1.2, 1.55], '', 75),
  R('diamond-pushup', 'Diamond Push-ups', 'Upper Push', 'body', 'body', 'triceps,chest', 'delts', [3, 12, 24, 38, 52], '', 60),
  R('archer-pushup', 'Archer Push-ups', 'Upper Push', 'body', 'body', 'chest', 'triceps,delts', [1, 4, 9, 15, 22], '', 60),
  R('bench-dips', 'Bench Dips', 'Upper Push', 'body', 'body', 'triceps', 'chest,delts', [5, 15, 28, 42, 60], '', 60),
  // assist machines: the number you type is the ASSISTANCE (counterweight) - less is harder. 'assist' flag.
  R('assisted-dip', 'Assisted Dip (machine)', 'Upper Push', 'weight', 'machine', 'chest,triceps', 'delts', null, 'assist', 90),
  R('fe-bench-dips', 'Feet-Elevated Bench Dips', 'Upper Push', 'body', 'body', 'triceps', 'chest,delts', [3, 11, 21, 33, 46], '', 60),
  R('std-pushup', 'Push-ups', 'Upper Push', 'body', 'body', 'chest,triceps', 'delts,abs', [5, 18, 32, 48, 66], '', 60),
  R('deficit-pushup', 'Deficit Push-ups', 'Upper Push', 'body', 'body', 'chest,triceps', 'delts,abs', [4, 15, 28, 42, 58], '', 60),
  R('sa-db-bench', 'Single-Arm Dumbbell Bench Press', 'Upper Push', 'weight', 'dumbbell', 'chest,triceps', 'delts,obliques,abs', [0.17, 0.3, 0.45, 0.63, 0.82], 'db', 90),
  // ---- shoulders ----
  R('db-press', 'Seated Dumbbell Shoulder Press', 'Shoulders', 'weight', 'dumbbell', 'delts,triceps', 'traps', [0.15, 0.25, 0.38, 0.52, 0.7], 'db', 120),
  R('arnold', 'Arnold Press', 'Shoulders', 'weight', 'dumbbell', 'delts', 'triceps', [0.12, 0.22, 0.34, 0.48, 0.64], 'db', 90),
  R('machine-press', 'Machine Shoulder Press', 'Shoulders', 'weight', 'machine', 'delts,triceps', '', [0.3, 0.5, 0.75, 1.05, 1.35], '', 90),
  R('btn-press', 'Behind the Neck Press', 'Shoulders', 'weight', 'barbell', 'delts,triceps', 'traps', [0.3, 0.5, 0.7, 0.95, 1.25], '', 120),
  R('z-press', 'Z Press', 'Shoulders', 'weight', 'barbell', 'delts,triceps', 'abs', [0.3, 0.45, 0.65, 0.9, 1.15], '', 120),
  R('landmine-press', 'Landmine Press', 'Shoulders', 'weight', 'barbell', 'delts,chest', 'triceps', [0.15, 0.25, 0.4, 0.55, 0.7], '', 90),
  R('hk-db-landmine', 'Half-Kneeling One-Arm Dumbbell Landmine Press', 'Shoulders', 'weight', 'dumbbell', 'delts,chest', 'triceps,obliques,abs', [0.12, 0.2, 0.32, 0.45, 0.6], 'db', 90),
  R('hk-cable-press', 'Half-Kneeling Angled Cable Press (landmine-style)', 'Shoulders', 'weight', 'cable', 'delts,chest', 'triceps,obliques,abs', [0.1, 0.18, 0.3, 0.42, 0.55], '', 75),
  R('pike-pushup', 'Pike Push-ups', 'Shoulders', 'body', 'body', 'delts,triceps', 'chest', [2, 8, 15, 24, 34], '', 60),
  R('lat-raise', 'Dumbbell Lateral Raise', 'Shoulders', 'weight', 'dumbbell', 'delts', 'traps', [0.05, 0.1, 0.17, 0.26, 0.36], 'db', 60),
  R('cable-lat-raise', 'Cable Lateral Raise', 'Shoulders', 'weight', 'cable', 'delts', '', [0.03, 0.07, 0.12, 0.18, 0.25], '', 60),
  R('front-raise', 'Dumbbell Front Raise', 'Shoulders', 'weight', 'dumbbell', 'delts', 'chest', [0.06, 0.12, 0.2, 0.3, 0.4], 'db', 60),
  R('bb-front-raise', 'Barbell Front Raise', 'Shoulders', 'weight', 'barbell', 'delts', 'chest', [0.15, 0.25, 0.38, 0.52, 0.68], '', 60),
  R('rear-fly', 'Rear Delt Fly', 'Shoulders', 'weight', 'dumbbell', 'reardelts', 'upperback', [0.05, 0.1, 0.17, 0.26, 0.36], 'db', 60),
  R('reverse-pec-deck', 'Reverse Pec Deck', 'Shoulders', 'weight', 'machine', 'reardelts', 'upperback', [0.25, 0.45, 0.7, 1.0, 1.3], '', 60),
  R('y-raise', 'Cable Y Raise', 'Shoulders', 'weight', 'cable', 'reardelts,traps', 'delts', [0.03, 0.07, 0.12, 0.18, 0.25], '', 60),
  R('upright-row', 'Barbell Upright Row', 'Shoulders', 'weight', 'barbell', 'delts,traps', 'biceps', [0.25, 0.45, 0.65, 0.9, 1.15], '', 90),
  R('cable-upright', 'Cable Upright Row', 'Shoulders', 'weight', 'cable', 'delts,traps', 'biceps', [0.25, 0.45, 0.65, 0.9, 1.15], '', 75),
  R('ext-rot', 'Cable External Rotation', 'Shoulders', 'weight', 'cable', 'reardelts', '', null, '', 45),
  R('db-ext-rot', 'Dumbbell External Rotation', 'Shoulders', 'weight', 'dumbbell', 'reardelts', '', null, 'db', 45),
  R('band-ext-rot', 'Band External Rotation', 'Shoulders', 'body', 'band', 'reardelts', '', null, 'warm', 45),
  // ---- back / pulling ----
  R('deadlift', 'Deadlift', 'Lower', 'weight', 'barbell', 'lowerback,glutes,hams', 'traps,forearms,quads,upperback,lats', [1.0, 1.5, 2.0, 2.5, 3.0], '', 180),
  R('sumo-dl', 'Sumo Deadlift', 'Lower', 'weight', 'barbell', 'glutes,quads,adductors', 'lowerback,hams,traps,forearms', [1.0, 1.45, 1.95, 2.45, 2.95], '', 180),
  R('good-morning', 'Good Morning', 'Lower', 'weight', 'barbell', 'hams,lowerback', 'glutes', [0.35, 0.55, 0.8, 1.1, 1.4], '', 120),
  R('pendlay-row', 'Pendlay Row', 'Upper Pull', 'weight', 'barbell', 'lats,upperback', 'reardelts,biceps,lowerback', [0.45, 0.7, 0.95, 1.3, 1.65], '', 120),
  R('tbar-row', 'T-Bar Row', 'Upper Pull', 'weight', 'barbell', 'lats,upperback', 'biceps,reardelts', [0.5, 0.75, 1.05, 1.45, 1.85], '', 120),
  R('yates-row', 'Yates Row', 'Upper Pull', 'weight', 'barbell', 'lats,upperback', 'biceps', [0.5, 0.75, 1.0, 1.4, 1.75], '', 120),
  R('cable-row', 'Seated Cable Row', 'Upper Pull', 'weight', 'cable', 'lats,upperback', 'biceps,reardelts', [0.45, 0.7, 1.0, 1.3, 1.65], '', 90),
  R('iso-row', 'Iso-Lateral Row (machine)', 'Upper Pull', 'weight', 'machine', 'lats,upperback', 'biceps', [0.45, 0.75, 1.05, 1.45, 1.85], '', 90),
  R('one-arm-pd', 'Single-Arm Lat Pulldown', 'Upper Pull', 'weight', 'cable', 'lats', 'biceps', [0.2, 0.35, 0.5, 0.68, 0.88], '', 75),
  R('straight-arm-pd', 'Straight-Arm Pulldown', 'Upper Pull', 'weight', 'cable', 'lats', 'triceps,abs', [0.2, 0.35, 0.55, 0.78, 1.0], '', 75),
  R('pullover', 'Dumbbell Pullover', 'Upper Pull', 'weight', 'dumbbell', 'lats,chest', 'triceps', [0.15, 0.28, 0.42, 0.6, 0.8], '', 75),
  R('assisted-pullup', 'Assisted Pull-up (machine)', 'Upper Pull', 'weight', 'machine', 'lats', 'biceps,upperback', null, 'assist', 90),
  R('assisted-chinup', 'Assisted Chin-up (machine)', 'Upper Pull', 'weight', 'machine', 'lats,biceps', 'upperback', null, 'assist', 90),
  R('chinup', 'Chin-ups', 'Upper Pull', 'body', 'body', 'lats,biceps', 'upperback,forearms', [1, 6, 13, 21, 29], '', 120),
  R('inverted-row', 'Inverted Row', 'Upper Pull', 'body', 'body', 'upperback,lats', 'biceps,reardelts', [3, 10, 18, 26, 35], '', 75),
  R('muscle-up', 'Muscle-ups', 'Upper Pull', 'body', 'body', 'lats,triceps,chest', 'biceps,delts,abs', [1, 2, 6, 12, 18], '', 120),
  R('db-shrug', 'Dumbbell Shrug', 'Neck & Grip', 'weight', 'dumbbell', 'traps', 'forearms', [0.25, 0.4, 0.6, 0.85, 1.1], 'db', 75),
  R('power-shrug', 'Barbell Power Shrug', 'Power', 'weight', 'barbell', 'traps', 'hams,glutes', [0.75, 1.15, 1.65, 2.25, 2.8], '', 120),
  R('back-ext', 'Back Extension', 'Lower', 'body', 'body', 'lowerback,glutes', 'hams', [8, 18, 28, 38, 50], '', 75),
  R('dead-hang', 'Dead Hang', 'Neck & Grip', 'time', 'body', 'forearms,lats', '', null, '', 60),
  // ---- legs ----
  R('box-squat', 'Box Squat', 'Lower', 'weight', 'barbell', 'quads,glutes', 'hams,lowerback,adductors', [0.7, 1.15, 1.45, 2.1, 2.6], '', 180),
  R('zercher', 'Zercher Squat', 'Lower', 'weight', 'barbell', 'quads,glutes', 'upperback,abs,biceps', [0.55, 0.9, 1.2, 1.65, 2.1], '', 150),
  R('goblet-squat', 'Goblet Squat', 'Lower', 'weight', 'dumbbell', 'quads,glutes', 'abs,adductors', [0.25, 0.45, 0.7, 1.0, 1.3], '', 90),
  R('leg-press', 'Leg Press', 'Lower', 'weight', 'machine', 'quads,glutes', 'adductors,hams', [1.0, 1.8, 2.8, 4.0, 5.2], '', 120),
  R('hack-squat', 'Hack Squat (machine)', 'Lower', 'weight', 'machine', 'quads', 'glutes', [0.6, 1.1, 1.7, 2.4, 3.0], '', 120),
  R('bb-lunge', 'Barbell Lunge', 'Lower', 'weight', 'barbell', 'quads,glutes', 'adductors,hams', [0.3, 0.55, 0.85, 1.2, 1.55], '', 90),
  R('reverse-lunge', 'Dumbbell Reverse Lunge', 'Lower', 'weight', 'dumbbell', 'quads,glutes', 'hams', [0.1, 0.2, 0.35, 0.5, 0.65], 'db', 90),
  R('split-squat', 'Dumbbell Split Squat', 'Lower', 'weight', 'dumbbell', 'quads,glutes', 'adductors', [0.1, 0.2, 0.35, 0.5, 0.65], 'db', 90),
  R('step-up', 'Dumbbell Step-up', 'Lower', 'weight', 'dumbbell', 'quads,glutes', 'hams,calves', [0.1, 0.2, 0.33, 0.48, 0.63], 'db', 90),
  R('pistol', 'Pistol Squat', 'Lower', 'body', 'body', 'quads,glutes', 'abs,calves', [1, 3, 8, 14, 20], '', 90),
  R('jump-squat', 'Jump Squat', 'Power', 'body', 'body', 'quads,glutes', 'calves', null, '', 60),
  R('wall-sit', 'Wall Sit', 'Lower', 'time', 'body', 'quads', 'glutes', null, '', 60),
  R('leg-ext', 'Leg Extension', 'Lower', 'weight', 'machine', 'quads', '', [0.35, 0.65, 1.0, 1.4, 1.85], '', 75),
  R('lying-leg-curl', 'Lying Leg Curl', 'Lower', 'weight', 'machine', 'hams', 'calves', [0.3, 0.5, 0.75, 1.05, 1.4], '', 75),
  R('seated-leg-curl', 'Seated Leg Curl', 'Lower', 'weight', 'machine', 'hams', '', [0.32, 0.55, 0.8, 1.1, 1.45], '', 75),
  R('db-rdl', 'Dumbbell Romanian Deadlift', 'Lower', 'weight', 'dumbbell', 'hams,glutes', 'lowerback', [0.2, 0.35, 0.55, 0.8, 1.05], 'db', 90),
  R('sl-rdl', 'Single-Leg Dumbbell RDL', 'Lower', 'weight', 'dumbbell', 'hams,glutes', 'lowerback,abs', [0.12, 0.22, 0.36, 0.52, 0.7], '', 75),
  R('glute-bridge', 'Barbell Glute Bridge', 'Lower', 'weight', 'barbell', 'glutes', 'hams', [0.5, 0.9, 1.4, 2.0, 2.6], '', 90),
  R('cable-kickback', 'Cable Glute Kickback', 'Lower', 'weight', 'cable', 'glutes', 'hams', [0.08, 0.15, 0.25, 0.37, 0.5], '', 60),
  R('hip-abd', 'Hip Abduction (machine)', 'Lower', 'weight', 'machine', 'glutes', '', [0.5, 0.8, 1.2, 1.65, 2.1], '', 60),
  R('hip-add', 'Hip Adduction (machine)', 'Lower', 'weight', 'machine', 'adductors', '', [0.5, 0.85, 1.25, 1.7, 2.2], '', 60),
  R('calf-raise', 'Standing Calf Raise', 'Lower', 'weight', 'machine', 'calves', '', [0.6, 1.0, 1.6, 2.3, 3.0], '', 60),
  R('seated-calf', 'Seated Calf Raise', 'Lower', 'weight', 'machine', 'calves', '', [0.35, 0.6, 0.95, 1.35, 1.8], '', 60),
  R('bw-calf', 'Bodyweight Calf Raise', 'Lower', 'body', 'body', 'calves', '', [10, 20, 30, 45, 60], '', 45),
  // ---- arms ----
  R('bb-curl', 'Barbell Curl', 'Arms', 'weight', 'barbell', 'biceps', 'forearms', [0.2, 0.4, 0.6, 0.85, 1.15], '', 75),
  R('ez-curl', 'EZ Bar Curl', 'Arms', 'weight', 'barbell', 'biceps', 'forearms', [0.2, 0.38, 0.57, 0.82, 1.1], '', 75),
  R('db-curl', 'Dumbbell Curl', 'Arms', 'weight', 'dumbbell', 'biceps', 'forearms', [0.1, 0.18, 0.28, 0.4, 0.55], 'db', 60),
  R('hammer-curl', 'Hammer Curl', 'Arms', 'weight', 'dumbbell', 'biceps,forearms', '', [0.11, 0.2, 0.3, 0.43, 0.58], 'db', 60),
  R('preacher-curl', 'EZ Bar Preacher Curl', 'Arms', 'weight', 'barbell', 'biceps', 'forearms', [0.15, 0.3, 0.45, 0.65, 0.9], '', 75),
  R('incline-curl', 'Incline Dumbbell Curl', 'Arms', 'weight', 'dumbbell', 'biceps', '', [0.08, 0.15, 0.24, 0.35, 0.48], 'db', 60),
  R('conc-curl', 'Concentration Curl', 'Arms', 'weight', 'dumbbell', 'biceps', '', [0.08, 0.16, 0.25, 0.36, 0.5], '', 60),
  R('spider-curl', 'Dumbbell Spider Curl', 'Arms', 'weight', 'dumbbell', 'biceps', '', [0.07, 0.14, 0.22, 0.32, 0.44], 'db', 60),
  R('zottman', 'Zottman Curl', 'Arms', 'weight', 'dumbbell', 'biceps,forearms', '', [0.08, 0.15, 0.24, 0.34, 0.46], 'db', 60),
  R('cable-curl', 'Cable Curl', 'Arms', 'weight', 'cable', 'biceps', 'forearms', [0.2, 0.35, 0.55, 0.78, 1.0], '', 60),
  R('bayesian-curl', 'Bayesian Cable Curl', 'Arms', 'weight', 'cable', 'biceps', '', [0.08, 0.15, 0.24, 0.34, 0.46], '', 60),
  R('machine-curl', 'Machine Bicep Curl', 'Arms', 'weight', 'machine', 'biceps', '', [0.2, 0.35, 0.55, 0.78, 1.0], '', 60),
  R('pushdown', 'Tricep Pushdown', 'Arms', 'weight', 'cable', 'triceps', '', [0.2, 0.35, 0.55, 0.8, 1.05], '', 60),
  R('cable-oh-ext', 'Cable Overhead Tricep Extension', 'Arms', 'weight', 'cable', 'triceps', '', [0.18, 0.3, 0.48, 0.7, 0.92], '', 60),
  R('oh-tri-ext', 'Dumbbell Overhead Tricep Extension', 'Arms', 'weight', 'dumbbell', 'triceps', '', [0.15, 0.25, 0.4, 0.6, 0.8], '', 60),
  R('skull-crusher', 'Skull Crusher (EZ bar)', 'Arms', 'weight', 'barbell', 'triceps', '', [0.15, 0.3, 0.5, 0.75, 1.0], '', 75),
  R('jm-press', 'JM Press', 'Arms', 'weight', 'barbell', 'triceps', 'chest', [0.3, 0.5, 0.75, 1.05, 1.35], '', 90),
  R('kickback', 'Dumbbell Tricep Kickback', 'Arms', 'weight', 'dumbbell', 'triceps', '', [0.05, 0.1, 0.17, 0.26, 0.35], 'db', 60),
  R('cable-tri-kickback', 'Cable Tricep Kickback', 'Arms', 'weight', 'cable', 'triceps', '', [0.04, 0.08, 0.14, 0.21, 0.29], '', 60),
  R('wrist-curl', 'Barbell Wrist Curl', 'Neck & Grip', 'weight', 'barbell', 'forearms', '', [0.15, 0.3, 0.5, 0.75, 1.0], '', 60),
  R('rev-curl', 'Reverse Curl', 'Arms', 'weight', 'barbell', 'forearms,biceps', '', [0.15, 0.28, 0.43, 0.62, 0.82], '', 60),
  R('wrist-roller', 'Wrist Roller', 'Neck & Grip', 'time', 'other', 'forearms', '', null, '', 60),
  R('chin-tuck', 'Chin Tuck Hold', 'Neck & Grip', 'time', 'body', 'neck', '', null, '', 30),
  // ---- core ----
  R('crunch', 'Crunches', 'Core', 'body', 'body', 'abs', '', [10, 25, 45, 70, 100], '', 45),
  R('situp', 'Sit-ups', 'Core', 'body', 'body', 'abs', '', [10, 22, 38, 55, 75], '', 45),
  R('decline-crunch', 'Decline Crunch', 'Core', 'body', 'body', 'abs', '', [8, 20, 35, 55, 80], '', 45),
  R('v-up', 'V-ups', 'Core', 'body', 'body', 'abs', '', [5, 12, 22, 34, 48], '', 45),
  R('toe-touch', 'Toe Touches', 'Core', 'body', 'body', 'abs', '', [10, 22, 38, 55, 75], '', 45),
  R('hkr', 'Hanging Knee Raise', 'Core', 'body', 'body', 'abs', 'forearms', [3, 10, 18, 28, 38], '', 60),
  R('lying-leg-raise', 'Lying Leg Raise', 'Core', 'body', 'body', 'abs', '', [5, 15, 28, 42, 60], '', 45),
  R('flutter-kicks', 'Flutter Kicks', 'Core', 'time', 'body', 'abs', 'quads', null, '', 30),
  R('cable-crunch', 'Cable Crunch', 'Core', 'weight', 'cable', 'abs', 'obliques', [0.3, 0.5, 0.8, 1.1, 1.4], '', 60),
  R('woodchopper', 'Cable Woodchopper', 'Core', 'weight', 'cable', 'obliques,abs', '', [0.15, 0.25, 0.4, 0.58, 0.78], '', 60),
  R('russian-twist', 'Russian Twist', 'Core', 'weight', 'other', 'obliques,abs', '', [0.04, 0.08, 0.14, 0.21, 0.28], '', 45),
  R('side-bend', 'Dumbbell Side Bend', 'Core', 'weight', 'dumbbell', 'obliques', '', [0.15, 0.3, 0.45, 0.65, 0.85], '', 45),
  R('side-plank', 'Side Plank', 'Core', 'time', 'body', 'obliques', 'abs', null, '', 30),
  R('dead-bug', 'Dead Bug', 'Core', 'body', 'body', 'abs', '', null, '', 30),
  R('mountain-climber', 'Mountain Climbers', 'Core', 'time', 'body', 'abs', 'delts,quads', null, 'cardio', 30),
  R('bear-crawl', 'Bear Crawl', 'Conditioning', 'dist', 'body', 'abs,delts', 'quads', null, 'cardio', 60),
  // ---- power / olympic ----
  R('clean', 'Clean', 'Power', 'weight', 'barbell', 'quads,glutes,traps', 'hams,upperback,lowerback', [0.55, 0.8, 1.05, 1.35, 1.65], '', 150),
  R('clean-jerk', 'Clean and Jerk', 'Power', 'weight', 'barbell', 'quads,glutes,delts', 'traps,triceps,hams', [0.5, 0.75, 1.0, 1.3, 1.6], '', 180),
  R('snatch', 'Snatch', 'Power', 'weight', 'barbell', 'glutes,hams,traps,delts', 'quads,upperback', [0.35, 0.55, 0.75, 1.0, 1.25], '', 150),
  R('db-snatch', 'Dumbbell Snatch', 'Power', 'weight', 'dumbbell', 'glutes,delts,hams', 'traps,quads', [0.15, 0.25, 0.4, 0.55, 0.7], '', 90),
  R('ball-slam', 'Med Ball Slam', 'Power', 'weight', 'other', 'lats,abs', 'delts,triceps', null, '', 60),
  // ---- cardio + sports (count half on the muscle map, not ranked) ----
  R('air-bike', 'Air Bike', 'Cardio', 'time', 'machine', 'quads', 'delts,hams', null, 'cardio', 60),
  R('cycling', 'Cycling', 'Cardio', 'time', 'other', 'quads', 'hams,calves', null, 'cardio', 60),
  R('rower', 'Rowing Machine', 'Cardio', 'time', 'machine', 'lats,quads', 'upperback,biceps', null, 'cardio', 60),
  R('run', 'Running', 'Cardio', 'time', 'body', 'quads,calves', 'hams,glutes', null, 'cardio', 60),
  R('jump-rope', 'Jump Rope', 'Cardio', 'time', 'other', 'calves', 'quads,forearms', null, 'cardio', 45),
  R('stairs', 'Stair Climber', 'Cardio', 'time', 'machine', 'glutes,quads', 'calves', null, 'cardio', 60),
  R('elliptical', 'Elliptical', 'Cardio', 'time', 'machine', 'quads', 'glutes', null, 'cardio', 60),
  R('swim', 'Swimming', 'Cardio', 'time', 'body', 'lats,delts', 'triceps,quads', null, 'cardio', 60),
  R('burpees', 'Burpees', 'Cardio', 'time', 'body', 'quads,chest', 'delts,abs', null, 'cardio', 60),
  R('battle-ropes', 'Battle Ropes', 'Cardio', 'time', 'other', 'delts,forearms', 'abs', null, 'cardio', 60),
  R('boxing', 'Boxing', 'Cardio', 'time', 'other', 'delts,obliques', 'triceps,calves', null, 'cardio', 60),
  R('basketball', 'Basketball', 'Cardio', 'time', 'other', 'quads,calves', 'glutes', null, 'cardio', 60),
  R('football', 'Football Practice', 'Cardio', 'time', 'other', 'quads,glutes', 'hams,delts', null, 'cardio', 60),
  // ---- mobility + stretching (not counted as training volume) ----
  R('couch-stretch', 'Couch Stretch', 'Mobility', 'time', 'body', 'quads', '', null, 'stretch', 30),
  R('pigeon', 'Pigeon Pose', 'Mobility', 'time', 'body', 'glutes', '', null, 'stretch', 30),
  R('childs-pose', "Child's Pose", 'Mobility', 'time', 'body', 'lowerback', 'lats', null, 'stretch', 30),
  R('cobra', 'Cobra Stretch', 'Mobility', 'time', 'body', 'abs', 'lowerback', null, 'stretch', 30),
  R('cat-cow', 'Cat-Cow', 'Mobility', 'time', 'body', 'lowerback', '', null, 'stretch', 30),
  R('ham-stretch', 'Lying Hamstring Stretch', 'Mobility', 'time', 'body', 'hams', '', null, 'stretch', 30),
  R('butterfly', 'Butterfly Stretch', 'Mobility', 'time', 'body', 'adductors', '', null, 'stretch', 30),
  R('shoulder-stretch', 'Across-Chest Shoulder Stretch', 'Mobility', 'time', 'body', 'reardelts', '', null, 'stretch', 30),
  R('chest-stretch', 'Doorway Chest Stretch', 'Mobility', 'time', 'body', 'chest', 'delts', null, 'stretch', 30),
  R('neck-stretch', 'Seated Neck Stretch', 'Mobility', 'time', 'body', 'neck', 'traps', null, 'stretch', 30),
  R('worlds-greatest', "World's Greatest Stretch", 'Mobility', 'time', 'body', 'glutes,adductors', 'hams', null, 'stretch', 30),
  R('leg-swings', 'Leg Swings', 'Mobility', 'time', 'body', 'hams,adductors', '', null, 'stretch', 30),
  R('arm-circles', 'Arm Circles', 'Mobility', 'time', 'body', 'delts', '', null, 'stretch', 30),
  R('ankle-circles', 'Ankle Circles', 'Mobility', 'time', 'body', 'calves', '', null, 'stretch', 30),
  R('foam-roll', 'Foam Rolling', 'Mobility', 'time', 'other', 'quads', 'hams,lats', null, 'stretch', 30),
  R('yoga', 'Yoga', 'Mobility', 'time', 'body', 'hams', 'lowerback,delts', null, 'stretch', 30),

  // ---- PT & rehab: prehab / physical-therapy work. 'warm' = counts half on the muscle map and the coach leaves
  // the weight and reps to you (your PT sets them). Bodyweight ones take optional added weight. ----
  // hips & glutes
  R('monster-walk', 'Band Monster Walk', 'PT & Rehab', 'body', 'band', 'glutes', 'quads,adductors', null, 'warm', 45),
  R('lateral-band-walk', 'Lateral Band Walk (Side Steps)', 'PT & Rehab', 'body', 'band', 'glutes', 'quads', null, 'warm', 45),
  R('bw-glute-bridge', 'Glute Bridge (bodyweight or banded)', 'PT & Rehab', 'body', 'body', 'glutes', 'hams,lowerback', null, 'warm', 45),
  R('sl-glute-bridge', 'Single-Leg Glute Bridge', 'PT & Rehab', 'body', 'body', 'glutes', 'hams', null, 'warm', 45),
  R('bridge-march', 'Glute Bridge March', 'PT & Rehab', 'body', 'body', 'glutes', 'abs,hams', null, 'warm', 45),
  R('clamshell', 'Clamshell (band)', 'PT & Rehab', 'body', 'band', 'glutes', '', null, 'warm', 30),
  R('side-leg-raise', 'Side-Lying Hip Abduction', 'PT & Rehab', 'body', 'body', 'glutes', '', null, 'warm', 30),
  R('fire-hydrant', 'Fire Hydrant', 'PT & Rehab', 'body', 'body', 'glutes', 'abs', null, 'warm', 30),
  R('donkey-kick', 'Quadruped Hip Extension (Donkey Kick)', 'PT & Rehab', 'body', 'body', 'glutes', 'hams', null, 'warm', 30),
  R('hip-hike', 'Hip Hike (Pelvic Drop)', 'PT & Rehab', 'body', 'body', 'glutes', 'obliques', null, 'warm', 30),
  R('copenhagen', 'Copenhagen Plank', 'PT & Rehab', 'time', 'body', 'adductors', 'obliques,abs', null, 'warm', 45),
  R('adductor-squeeze', 'Adductor Ball Squeeze', 'PT & Rehab', 'time', 'other', 'adductors', '', null, 'warm', 30),
  R('band-march', 'Band Hip Flexor March', 'PT & Rehab', 'body', 'band', 'abs', 'quads', null, 'warm', 30),
  // knees
  R('bw-step-up', 'Step-up (bodyweight or weighted)', 'PT & Rehab', 'body', 'body', 'quads,glutes', 'hams,calves', null, 'warm', 60),
  R('lateral-step-up', 'Lateral Step-up', 'PT & Rehab', 'body', 'body', 'quads,glutes', 'adductors', null, 'warm', 60),
  R('step-down', 'Step-down (eccentric)', 'PT & Rehab', 'body', 'body', 'quads', 'glutes', null, 'warm', 60),
  R('slr', 'Straight Leg Raise', 'PT & Rehab', 'body', 'body', 'quads', 'abs', null, 'warm', 30),
  R('quad-set', 'Quad Sets (isometric)', 'PT & Rehab', 'time', 'body', 'quads', '', null, 'warm', 20),
  R('tke', 'Terminal Knee Extension (band)', 'PT & Rehab', 'body', 'band', 'quads', '', null, 'warm', 30),
  R('mini-squat', 'Mini Squat', 'PT & Rehab', 'body', 'body', 'quads', 'glutes', null, 'warm', 45),
  R('spanish-squat', 'Spanish Squat (band)', 'PT & Rehab', 'time', 'band', 'quads', 'glutes', null, 'warm', 60),
  R('bosu-squat', 'BOSU Squat', 'PT & Rehab', 'body', 'balance', 'quads,glutes', 'abs,calves', null, 'warm', 60),
  R('heel-slide', 'Heel Slides', 'PT & Rehab', 'body', 'body', 'hams', 'quads', null, 'warm', 20),
  R('band-ham-curl', 'Band Hamstring Curl', 'PT & Rehab', 'body', 'band', 'hams', 'calves', null, 'warm', 30),
  R('bw-sl-rdl', 'Single-Leg RDL (bodyweight)', 'PT & Rehab', 'body', 'body', 'hams,glutes', 'lowerback,calves', null, 'warm', 45),
  // ankles, feet & balance
  R('ankle-4way', 'Band Ankle 4-Way', 'PT & Rehab', 'body', 'band', 'calves', '', null, 'warm', 30),
  R('heel-drop', 'Eccentric Heel Drop (off a step)', 'PT & Rehab', 'body', 'body', 'calves', '', null, 'warm', 45),
  R('tib-raise', 'Tibialis Raise', 'PT & Rehab', 'body', 'body', 'calves', '', null, 'warm', 30),
  R('towel-scrunch', 'Towel Scrunches', 'PT & Rehab', 'time', 'other', 'calves', '', null, 'warm', 20),
  R('sl-balance', 'Single-Leg Balance', 'PT & Rehab', 'time', 'body', 'calves', 'glutes,abs', null, 'warm', 20),
  R('bosu-balance', 'BOSU Single-Leg Balance', 'PT & Rehab', 'time', 'balance', 'calves', 'glutes,abs,quads', null, 'warm', 20),
  R('bosu-throw', 'BOSU Single-Leg Ball Throw (rebounder)', 'PT & Rehab', 'body', 'balance', 'calves,abs', 'glutes,delts,quads', null, 'warm', 45),
  R('star-excursion', 'Star Excursion (Y-Balance Reach)', 'PT & Rehab', 'body', 'body', 'glutes,quads', 'calves,abs', null, 'warm', 30),
  // core
  R('bear-elbow-knee', 'Bear Hold Elbow-to-Knee Touches', 'PT & Rehab', 'body', 'body', 'abs,obliques', 'delts,quads', null, 'warm', 45),
  R('bear-hold', 'Bear Plank Hold', 'PT & Rehab', 'time', 'body', 'abs', 'delts,quads', null, 'warm', 45),
  R('bird-dog', 'Bird Dog', 'PT & Rehab', 'body', 'body', 'abs,lowerback', 'glutes,delts', null, 'warm', 30),
  R('shoulder-tap', 'Plank Shoulder Taps', 'PT & Rehab', 'body', 'body', 'abs', 'obliques,delts', null, 'warm', 30),
  // shoulders & upper back
  R('band-pull-apart', 'Band Pull-Apart', 'PT & Rehab', 'body', 'band', 'reardelts,upperback', 'traps', null, 'warm', 30),
  R('band-int-rot', 'Band Internal Rotation', 'PT & Rehab', 'body', 'band', 'chest', 'delts', null, 'warm', 30),
  R('band-row', 'Band Row', 'PT & Rehab', 'body', 'band', 'upperback,lats', 'biceps,reardelts', null, 'warm', 30),
  R('ytw', 'Prone Y-T-W Raises', 'PT & Rehab', 'body', 'body', 'reardelts,upperback', 'traps', null, 'warm', 30),
  R('scap-squeeze', 'Shoulder Blade Squeezes', 'PT & Rehab', 'body', 'body', 'upperback', 'traps', null, 'warm', 20),
  R('wall-slide', 'Wall Slides', 'PT & Rehab', 'body', 'body', 'delts,upperback', 'traps', null, 'warm', 30),
  R('serratus-punch', 'Serratus Punch (band)', 'PT & Rehab', 'body', 'band', 'chest', 'delts', null, 'warm', 30),
  R('sleeper-stretch', 'Sleeper Stretch', 'PT & Rehab', 'time', 'body', 'reardelts', 'delts', null, 'stretch', 30),
  // PT stretches and mobility
  R('hip-flexor-stretch', 'Half-Kneeling Hip Flexor Stretch', 'PT & Rehab', 'time', 'body', 'quads', 'abs', null, 'stretch', 30),
  R('quad-stretch', 'Standing Quad Stretch', 'PT & Rehab', 'time', 'body', 'quads', '', null, 'stretch', 30),
  R('calf-stretch', 'Wall Calf Stretch', 'PT & Rehab', 'time', 'body', 'calves', '', null, 'stretch', 30),
  R('figure-four', 'Figure-4 Glute Stretch', 'PT & Rehab', 'time', 'body', 'glutes', 'lowerback', null, 'stretch', 30),
  R('open-book', 'Open Book (thoracic rotation)', 'PT & Rehab', 'time', 'body', 'upperback', 'chest,obliques', null, 'stretch', 20),
  R('ninety-ninety', '90/90 Hip Switches', 'PT & Rehab', 'time', 'body', 'glutes', 'adductors', null, 'stretch', 30),
  R('it-roll', 'Foam Roll IT Band / Quads', 'PT & Rehab', 'time', 'other', 'quads', 'glutes', null, 'stretch', 20),
  // machines you'll see at PT
  R('stationary-bike', 'Stationary Bike (upright or recumbent)', 'Cardio', 'time', 'machine', 'quads', 'hams,glutes,calves', null, 'cardio', 60),
  R('treadmill', 'Treadmill (walk, incline or run)', 'Cardio', 'time', 'machine', 'quads,calves', 'hams,glutes', null, 'cardio', 60),
  R('ube', 'Arm Bike (UBE)', 'Cardio', 'time', 'machine', 'delts', 'upperback,triceps', null, 'cardio', 60),
];

MORE.push(...EXTRA);   // the rest of the library (exmore.js)

const list = (s) => (s ? s.split(',') : []);

// Coaching cues for library exercises that have them
const CUES = {
  'flutter-kicks': ['On your back, hands under your hips, legs straight and a few inches off the floor', 'Kick up and down in small quick strokes, toes pointed', 'Low back stays pressed into the floor - raise the legs higher if it arches. Log the time'],
  'hk-cable-press': ['Pulley low behind you, half kneeling facing away - knee down on the same side as the pressing arm', 'Handle at your shoulder, press up and forward at about 45 degrees (the landmine angle), reach at the end', 'Squeeze the down-side glute, ribs down, don\'t let the cable twist you', 'One arm: reps per side. Both hands on one handle works too - log the stack weight'],
  'hk-db-landmine': ['One knee down - the knee on the same side as the dumbbell, other foot flat in front', 'Dumbbell at your shoulder, press up and slightly forward (about 45 degrees, like a landmine)', 'Squeeze the glute of the down knee, ribs down, no leaning or twisting', 'Weight is the one dumbbell; reps are per side - do your weaker side first'],
  'sa-db-bench': ['Free hand grips the bench, hips stay flat', 'Do your weaker side first, then match its reps', 'Weight is per dumbbell; reps are per side'],
  'deficit-pushup': ['Hands on dumbbells (or plates) so your chest sinks below your hands', 'Tight plank, elbows about 45 degrees', 'Slow down, drive up'],
  'std-pushup': ['Tight plank, squeeze glutes', 'Chest to an inch off the floor', 'Elbows about 45 degrees'],
  'fe-bench-dips': ['Hands on a bench, heels on another bench or box', 'Lower until upper arms are level', 'Shoulders down, not shrugged'],
  'db-ext-rot': ['Lie on your side, elbow pinned at 90 degrees', 'Rotate the weight up slowly, no swinging', 'Light weight - this is shoulder health work'],
  'band-ext-rot': ['Elbow tucked at your side, bent 90 degrees', 'Rotate your hand out against the band, slow back', 'Great warm-up before pressing'],
  // PT & rehab
  'monster-walk': ['Band around ankles or just above the knees', 'Half squat, feet hip-width, step forward and out at 45 degrees', 'Keep tension on the band the whole time - knees stay out'],
  'lateral-band-walk': ['Band around ankles or knees, half squat', 'Step sideways leading with the heel, toes forward', "Don't let the trail foot snap in - keep the band tight. Count steps each way"],
  'bw-glute-bridge': ['Feet flat, heels close to your butt', 'Drive through the heels, squeeze glutes at the top - no arching the low back', 'Band over the knees: push them out. Optional weight on the hips'],
  'sl-glute-bridge': ['One foot planted, other knee pulled in or leg straight', 'Hips stay level as you lift', 'Reps are per side'],
  'bridge-march': ['Hold a bridge, then lift one foot a few inches', 'Hips stay level and high - no dipping', 'Alternate sides slowly'],
  'clamshell': ['Lie on your side, hips and knees bent, band above the knees', 'Open the top knee, feet together, hips stacked', "Don't roll the hips back - small and controlled"],
  'side-leg-raise': ['Lie on your side, bottom knee bent', 'Lift the top leg slightly back, toes forward (not up)', 'Slow down - 2-3 seconds lowering'],
  'fire-hydrant': ['On hands and knees, back flat', 'Lift the knee out to the side without leaning', 'Squeeze the glute at the top'],
  'donkey-kick': ['On hands and knees, knee bent 90 degrees', 'Push the heel toward the ceiling without arching your back', 'Squeeze the glute, slow down'],
  'hip-hike': ['Stand on a step on one leg, other leg hanging off', 'Drop the free hip, then lift it above level using the standing hip', 'Standing knee stays straight'],
  'copenhagen': ['Top leg on a bench (knee for easier, ankle for harder)', 'Lift your hips into a straight side plank', 'Log the hold time; switch sides'],
  'adductor-squeeze': ['Ball or pillow between the knees, lying or sitting', 'Squeeze hard and hold 5-10 seconds', 'Log total time'],
  'band-march': ['Band around the feet, lying or standing', 'Drive one knee up against the band, slow down', 'Core tight, low back stays flat'],
  'bw-step-up': ['Whole foot on the box, knee over the middle of the foot', "Push through the top leg - don't spring off the bottom foot", 'Hold dumbbells to load it; reps per side'],
  'lateral-step-up': ['Stand beside the step, near foot on it', 'Push up through that heel, knee tracks over the toes', 'Lower slowly; reps per side'],
  'step-down': ['Stand on a step, lower the other heel to just tap the floor', 'Take 3 seconds down, knee stays in line with your toes', "Don't let the hip drop or the knee cave in"],
  'slr': ['Lie on your back, other knee bent', 'Tighten the quad, then lift the straight leg to the other knee height', 'Lower slowly - no bending the knee'],
  'quad-set': ['Leg straight, towel under the knee', 'Push the knee down into the towel, tighten the quad', 'Hold 5-10 seconds per rep; log total time'],
  'tke': ['Band behind the knee, anchored in front', 'Start slightly bent, then straighten fully against the band', 'Squeeze the quad 2 seconds at lockout'],
  'mini-squat': ['Feet shoulder-width, sit back a quarter of the way down', 'Knees over toes, weight in the heels', 'Pain-free range only'],
  'spanish-squat': ['Heavy band behind the knees, anchored low in front', 'Sit back into the band, shins vertical, torso upright', 'Hold 30-45 seconds - great for knee pain'],
  'bosu-squat': ['Feet on the BOSU (dome up is easier, flat side up is harder)', 'Squat slowly, knees out, chest up', 'Hold a light weight once you\'re steady'],
  'heel-slide': ['Lie on your back, slide the heel toward your butt', 'Bend as far as is comfortable, then slide back out', 'Slow and controlled'],
  'band-ham-curl': ['Lying face down, band around the ankle anchored low', 'Curl the heel toward your butt, slow back', 'Hips stay pressed down'],
  'bw-sl-rdl': ['Soft knee, hinge at the hip, other leg reaches back', 'Hips square to the floor, back flat', 'Reach toward the floor - balance first, then add weight'],
  'ankle-4way': ['Band around the forefoot', 'Push down, pull up, turn in, turn out - each one slow', 'Reps per direction'],
  'heel-drop': ['Balls of the feet on a step', 'Up on both feet, then lower on one over 3-4 seconds', 'Straight knee for the calf, bent knee for the lower calf / Achilles'],
  'tib-raise': ['Back against a wall, heels a foot out', 'Lift your toes as high as you can, slow down', 'Builds the shins - helps with shin splints'],
  'towel-scrunch': ['Seated, foot flat on a towel', 'Scrunch the towel toward you with your toes', 'Log time'],
  'sl-balance': ['Stand on one leg, slight knee bend', 'Make it harder: eyes closed, head turns, or a pillow', 'Log the hold per side'],
  'bosu-balance': ['One foot in the middle of the dome', 'Soft knee, hips level, eyes forward', 'Log the hold per side'],
  'bosu-throw': ['Stand on one leg on the BOSU, ball in both hands', 'Throw two-handed into the rebounder and catch it without losing balance', 'Count throws per leg; step closer or use a lighter ball to make it easier'],
  'star-excursion': ['Stand on one leg, reach the other foot forward, to the side and back', 'Tap lightly, stay balanced, return to center', 'Reps per direction, per leg'],
  'bear-elbow-knee': ['On hands and toes, knees an inch off the floor, back flat', 'Bring one elbow to the opposite knee, then switch', "Knees stay hovering - don't let the hips rock"],
  'bear-hold': ['Hands under shoulders, knees under hips, lift the knees an inch', 'Back flat, brace like you\'re about to get hit', 'Log the hold time'],
  'bird-dog': ['On hands and knees, back flat', 'Reach the opposite arm and leg out long, hold 2 seconds', "Don't let the hips rotate - slow alternating reps"],
  'shoulder-tap': ['High plank, feet wide', 'Tap the opposite shoulder without the hips swaying', 'Slow alternating reps'],
  'band-pull-apart': ['Band at shoulder height, arms straight', 'Pull it apart to your chest, squeeze shoulder blades', 'Slow back - no shrugging'],
  'band-int-rot': ['Elbow tucked at your side, bent 90 degrees, band anchored out to the side', 'Rotate your hand in across your belly', 'Slow both ways'],
  'band-row': ['Band anchored at chest height', 'Pull elbows back, squeeze shoulder blades together', 'Shoulders down, slow return'],
  'ytw': ['Lie face down (or on an incline bench), thumbs up', 'Raise arms into a Y, then a T, then a W', 'Light or no weight - squeeze the upper back'],
  'scap-squeeze': ['Sit or stand tall', 'Pull the shoulder blades back and down, hold 3-5 seconds', 'No shrugging'],
  'wall-slide': ['Back, head and forearms against the wall', 'Slide arms up overhead keeping contact, then back down', 'Ribs down, low back stays near the wall'],
  'serratus-punch': ['Band behind you, arm straight out in front', 'Push your fist further forward by moving the shoulder blade', 'Small motion - elbow stays straight'],
  'sleeper-stretch': ['Lie on the side being stretched, arm out at 90 degrees, elbow bent', 'Gently press the forearm toward the floor with the other hand', 'Light stretch only - never sharp pain'],
  'hip-flexor-stretch': ['Half kneeling, back knee on a pad', 'Squeeze the back glute and tuck the hips under', 'Lean forward slightly until the front of the hip stretches'],
  'quad-stretch': ['Stand tall, pull the heel to your butt', 'Knees together, hips pushed slightly forward', 'Hold a wall for balance'],
  'calf-stretch': ['Hands on a wall, back leg straight, heel down', 'Lean in until the calf stretches', 'Bend the back knee to stretch lower down'],
  'figure-four': ['On your back, ankle across the opposite knee', 'Pull the bottom leg toward your chest', 'Gentle - breathe into it'],
  'cat-cow': ['On hands and knees', 'Round the spine up, then let it sag and look up', 'Slow, with your breathing'],
  'open-book': ['Lie on your side, knees bent and stacked, arms out front', 'Open the top arm across to the other side, eyes follow the hand', 'Knees stay together'],
  'ninety-ninety': ['Sit with both knees bent 90 degrees to one side', 'Rotate both knees to the other side without using your hands', 'Tall chest; slow switches'],
  'it-roll': ['Roller under the outside of the thigh or the quads', 'Roll slowly, pause on tight spots', 'Log time'],
  'stationary-bike': ['Seat at hip height: slight knee bend at the bottom', 'Log the time; easy spin to warm up, harder intervals to train', 'Recumbent is easier on the back and knees'],
  'treadmill': ['Log the time', 'Walking at an incline is easy on the knees and great for cardio', 'Look forward, not down'],
  'assisted-pullup': ['Type the ASSIST weight (the counterweight) - less assist = harder', 'Full hang at the bottom, chin over the bar', 'The coach lowers the assist as you get stronger - at 0 you\'re doing real pull-ups'],
  'assisted-chinup': ['Type the ASSIST weight - less assist = harder', 'Palms facing you, full hang to chin over the bar', 'Drive elbows down to your ribs'],
  'assisted-dip': ['Type the ASSIST weight - less assist = harder', 'Lower until upper arms are about level, chest slightly forward', 'Shoulders down, no shrugging'],
  'ube': ['Seat so your arms are almost straight at the far point', 'Forward and backward; log the time', 'Smooth and steady'],
};

Object.assign(CUES, EXTRA_CUES);

export const MORE_EXERCISES = MORE.map(([id, name, cat, type, eq, , , , flags, rest]) => ({
  id, name, cat, type, rest, eq, cues: CUES[id] || [], why: '', ...(flags === 'db' ? { perHand: true } : {}), ...(flags === 'assist' ? { assist: true } : {}),
}));

// id -> { m: primary[], s: secondary[], eq, std, db, stretch, cardio }
export const EX_META = {};
for (const [id, [m, s, eq, std, flags]] of Object.entries(CORE_META)) {
  EX_META[id] = { m: list(m), s: list(s), eq, std, db: flags === 'db', stretch: flags === 'stretch', cardio: flags === 'cardio' };
}
for (const [id, , , , eq, m, s, std, flags] of MORE) {
  EX_META[id] = { m: list(m), s: list(s), eq, std, db: flags === 'db', stretch: flags === 'stretch', cardio: flags === 'cardio', warm: flags === 'warm', assist: flags === 'assist' };
}
// Assist machines: the weight you type is help, so the load you move is bodyweight minus it
export const isAssist = (id) => !!(EX_META[id] && EX_META[id].assist);

// The search entry for an exercise: its name, its other names, and (weaker) its muscles, equipment and category
const docCache = new Map();
export function exSearchDoc(e) {
  const k = e.id + '|' + e.name;
  let d = docCache.get(k);
  if (!d) {
    const meta = EX_META[e.id];
    const mus = meta ? [...meta.m, ...meta.s] : e.muscle ? [e.muscle] : [];
    const flat = /bench press/i.test(e.name) && !/incline|decline/i.test(e.name) ? ['flat bench press'] : [];
    d = makeDoc(e.name, [...(ALIASES[e.id] || '').split('|'), ...flat], [...mus.map((m) => (MUSCLES[m] ? MUSCLES[m].name : '')), meta ? EQUIPMENT[meta.eq] || '' : '', e.cat || '']);
    docCache.set(k, d);
  }
  return d;
}
