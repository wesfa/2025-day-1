// Exercise library + default off-season program for a defensive lineman (DE / DT).
// type controls what the two numbers in a set mean:
//   weight -> lb x reps     body -> +lb x reps (bodyweight, optional added load)
//   time   -> lb x seconds  dist -> lb x yards
// rest = default rest timer in seconds.

import { MORE_EXERCISES } from './exlib.js';

export const EX_CATS = ['Power', 'Lower', 'Upper Push', 'Upper Pull', 'Shoulders', 'Arms', 'Neck & Grip', 'Core', 'PT & Rehab', 'D-Line Drills', 'Conditioning', 'Cardio', 'Mobility'];

export const EXERCISES = [
  // ---- Power ----
  { id: 'hang-clean', name: 'Hang Power Clean', cat: 'Power', type: 'weight', rest: 150,
    cues: ['Bar at mid-thigh, chest over bar, hips back', 'Jump and shrug HARD - fast hips', 'Fast elbows, catch in a quarter squat'],
    why: 'Triple extension (ankles-knees-hips) is the same explosion you use firing out of your stance.' },
  { id: 'power-clean', name: 'Power Clean', cat: 'Power', type: 'weight', rest: 150,
    cues: ['Bar over mid-foot, flat back', 'Slow off the floor, fast past the knees', 'Catch high with elbows up'],
    why: 'Builds rate of force development - how fast you hit full power.' },
  { id: 'push-press', name: 'Push Press', cat: 'Power', type: 'weight', rest: 120,
    cues: ['Short dip, knees forward', 'Drive with legs, finish with arms', 'Lock out, head through'],
    why: 'Transfers leg drive into your hands - exactly what a long-arm / bull rush needs.' },
  { id: 'box-jump', name: 'Box Jump', cat: 'Power', type: 'body', rest: 60,
    cues: ['Arm swing, jump UP not forward', 'Land soft and quiet in an athletic stance', 'Step down, reset every rep'],
    why: 'Lower-body explosiveness without beating up your joints.' },
  { id: 'broad-jump', name: 'Broad Jump', cat: 'Power', type: 'body', rest: 60,
    cues: ['Load hips, big arm swing', 'Jump out at 45 degrees', 'Stick the landing'],
    why: 'Horizontal power = first-step explosion.' },
  { id: 'mb-chest-pass', name: 'Med Ball Chest Pass (punch)', cat: 'Power', type: 'weight', rest: 60,
    cues: ['From a staggered stance', 'Thumbs up, elbows tight - like a hand strike', 'Throw THROUGH the wall'],
    why: 'Trains a violent, fast punch to win first contact with the O-lineman.' },
  { id: 'landmine-punch', name: 'Landmine Punch Press', cat: 'Power', type: 'weight', rest: 60,
    cues: ['Start in a 3-point or 2-point stance', 'Drive off the back foot, punch the bar up and out', 'Each arm'],
    why: 'Mimics a single-arm stab / long-arm rush move.' },
  { id: 'kb-swing', name: 'Kettlebell Swing', cat: 'Power', type: 'weight', rest: 60,
    cues: ['Hinge, don\'t squat', 'Snap the hips, squeeze glutes', 'Bell floats to chest height'],
    why: 'Hip snap and posterior chain power.' },

  // ---- Lower ----
  { id: 'back-squat', name: 'Back Squat', cat: 'Lower', type: 'weight', rest: 180,
    cues: ['Big breath, brace your core', 'Knees out, sit between your hips', 'Drive up through mid-foot'],
    why: 'Base leg strength - anchoring against double teams starts here.' },
  { id: 'front-squat', name: 'Front Squat', cat: 'Lower', type: 'weight', rest: 150,
    cues: ['Elbows HIGH', 'Stay upright', 'Knees track over toes'],
    why: 'Upright torso strength - keeps you from getting folded at the point of attack.' },
  { id: 'trap-dl', name: 'Trap Bar Deadlift', cat: 'Lower', type: 'weight', rest: 180,
    cues: ['Push the floor away', 'Chest up, hips and shoulders rise together', 'Lock out with glutes'],
    why: 'Total-body strength with less back stress than a straight bar.' },
  { id: 'rdl', name: 'Romanian Deadlift', cat: 'Lower', type: 'weight', rest: 120,
    cues: ['Soft knees, push hips back', 'Bar slides down thighs', 'Feel the hamstring stretch, then squeeze'],
    why: 'Strong hamstrings = faster get-off and fewer pulls.' },
  { id: 'bss', name: 'Bulgarian Split Squat', cat: 'Lower', type: 'weight', rest: 90,
    cues: ['Back foot on bench', 'Drop straight down', 'Drive through the front heel (each leg)'],
    why: 'Single-leg strength and balance - you play on one leg a lot.' },
  { id: 'walk-lunge', name: 'Walking Lunge', cat: 'Lower', type: 'weight', rest: 90,
    cues: ['Long step, back knee kisses floor', 'Stay tall', 'Reps are per leg'],
    why: 'Leg drive and hip stability.' },
  { id: 'hip-thrust', name: 'Hip Thrust', cat: 'Lower', type: 'weight', rest: 90,
    cues: ['Shoulders on bench, chin tucked', 'Drive hips to full lockout', 'Pause 1 sec at the top'],
    why: 'Glute power for driving blockers backward.' },
  { id: 'nordic', name: 'Nordic Hamstring Curl', cat: 'Lower', type: 'body', rest: 90,
    cues: ['Anchor your heels', 'Lower as SLOW as you can', 'Catch yourself, push back up'],
    why: 'Best hamstring-injury prevention exercise there is.' },
  { id: 'sled-push', name: 'Sled Push (heavy)', cat: 'Lower', type: 'dist', rest: 90,
    cues: ['Low pad level - 45 degree body angle', 'Short choppy steps', 'Never stand up'],
    why: 'Literally your job: drive a heavy object off the ball with low pad level.' },

  // ---- Upper push ----
  { id: 'bench', name: 'Bench Press', cat: 'Upper Push', type: 'weight', rest: 180,
    cues: ['Shoulder blades pinched, feet planted', 'Touch lower chest, elbows ~45 degrees', 'Drive the bar back over your face'],
    why: 'Upper-body pressing strength to lock out blockers.' },
  { id: 'incline-db', name: 'Incline DB Press', cat: 'Upper Push', type: 'weight', rest: 90,
    cues: ['30-45 degree bench', 'Control down, press up and in', 'Weight is per dumbbell'],
    why: 'Pressing angle matches how you strike up and into a lineman\'s chest.' },
  { id: 'cg-bench', name: 'Close-Grip Bench', cat: 'Upper Push', type: 'weight', rest: 120,
    cues: ['Hands shoulder-width', 'Elbows tucked', 'Lockout strength'],
    why: 'Triceps = lockout. Keep blockers off your body.' },
  { id: 'ohp', name: 'Overhead Press', cat: 'Upper Push', type: 'weight', rest: 120,
    cues: ['Squeeze glutes, ribs down', 'Press straight up, head through', 'No leg drive'],
    why: 'Shoulder strength and stability.' },
  { id: 'dips', name: 'Dips', cat: 'Upper Push', type: 'body', rest: 90,
    cues: ['Lean slightly forward', 'Shoulders down, not shrugged', 'Full lockout'],
    why: 'Pressing strength and triceps.' },
  { id: 'pushup', name: 'Push-ups (plyo)', cat: 'Upper Push', type: 'body', rest: 60,
    cues: ['Tight plank', 'Explode so hands leave the floor', 'Land soft'],
    why: 'Fast upper-body power.' },

  // ---- Upper pull ----
  { id: 'bb-row', name: 'Barbell Row', cat: 'Upper Pull', type: 'weight', rest: 120,
    cues: ['Hinge to ~45 degrees, flat back', 'Pull to belly button', 'Squeeze shoulder blades'],
    why: 'Strong back = balanced shoulders and stronger bench.' },
  { id: 'db-row', name: 'One-Arm DB Row', cat: 'Upper Pull', type: 'weight', rest: 75,
    cues: ['Hand and knee on bench', 'Pull elbow to hip', 'Reps per arm'],
    why: 'Pulling strength for rip and swim moves.' },
  { id: 'pullup', name: 'Pull-ups', cat: 'Upper Pull', type: 'body', rest: 90,
    cues: ['Dead hang start', 'Chest to bar', 'Add weight when 3x10 is easy'],
    why: 'Lats and grip - control blockers once you grab them.' },
  { id: 'lat-pd', name: 'Lat Pulldown', cat: 'Upper Pull', type: 'weight', rest: 75,
    cues: ['Chest up', 'Pull to upper chest', 'Control the way up'],
    why: 'Back strength when pull-ups are maxed out.' },
  { id: 'face-pull', name: 'Face Pull', cat: 'Upper Pull', type: 'weight', rest: 60,
    cues: ['Rope at face height', 'Pull to your ears, thumbs back', 'Pause'],
    why: 'Keeps shoulders healthy with all the pressing and contact.' },

  // ---- Neck & grip ----
  { id: 'neck-4way', name: 'Neck 4-Way (harness/band/manual)', cat: 'Neck & Grip', type: 'body', rest: 45,
    cues: ['Front, back, left, right', 'Slow and controlled', 'Reps are per direction'],
    why: 'A strong neck is your #1 concussion and stinger protection in the trenches.' },
  { id: 'shrug', name: 'Barbell Shrug', cat: 'Neck & Grip', type: 'weight', rest: 75,
    cues: ['Straight up toward ears', 'Pause at top', 'No rolling'],
    why: 'Traps protect the neck on contact.' },
  { id: 'farmer', name: "Farmer's Carry", cat: 'Neck & Grip', type: 'dist', rest: 75,
    cues: ['Heavy DBs or trap bar', 'Tall posture, tight core', 'Weight is per hand'],
    why: 'Grip strength - grab and control a blocker\'s jersey.' },
  { id: 'plate-pinch', name: 'Plate Pinch Hold', cat: 'Neck & Grip', type: 'time', rest: 60,
    cues: ['Pinch two plates smooth-side out', 'Hold for time'],
    why: 'Finger strength for hand fighting.' },

  // ---- Core ----
  { id: 'pallof', name: 'Pallof Press', cat: 'Core', type: 'weight', rest: 45,
    cues: ['Stand sideways to the cable', 'Press out, don\'t let it twist you', 'Reps per side'],
    why: 'Anti-rotation core - stay square when a blocker tries to turn you.' },
  { id: 'ab-wheel', name: 'Ab Wheel Rollout', cat: 'Core', type: 'body', rest: 60,
    cues: ['Ribs down, glutes tight', 'Roll out only as far as you can control', 'Don\'t let your back sag'],
    why: 'Core stiffness to transfer force from legs to hands.' },
  { id: 'plank', name: 'Plank / Side Plank', cat: 'Core', type: 'time', rest: 45,
    cues: ['Straight line head to heels', 'Squeeze everything'],
    why: 'Core endurance for the 4th quarter.' },
  { id: 'hlr', name: 'Hanging Leg Raise', cat: 'Core', type: 'body', rest: 60,
    cues: ['No swinging', 'Curl pelvis up'],
    why: 'Lower ab strength and grip.' },

  // ---- D-line drills ----
  { id: 'getoff', name: '3-Point Stance Get-Offs (10 yd)', cat: 'D-Line Drills', type: 'dist', rest: 45,
    cues: ['Weight forward, eyes on the ball', 'React to movement - not sound', 'First step 6 inches, stay low'],
    why: 'Get-off is everything for a D-lineman. Win the snap, win the rep.' },
  { id: 'hand-fight', name: 'Hand Fighting (rip / swim / club)', cat: 'D-Line Drills', type: 'time', rest: 45,
    cues: ['Partner or bag', 'Violent hands, fast feet', 'Alternate moves each rep'],
    why: 'Pass-rush moves need reps to be automatic.' },
  { id: 'bag-drill', name: 'Bag Drill / Shed', cat: 'D-Line Drills', type: 'body', rest: 45,
    cues: ['Strike, lock out, shed', 'Keep feet moving', 'Finish past the bag'],
    why: 'Strike-and-shed for run defense.' },
  { id: 'pro-agility', name: 'Pro Agility (5-10-5)', cat: 'D-Line Drills', type: 'time', rest: 60,
    cues: ['Low hips at the turn', 'Plant outside foot', 'Log your time in seconds'],
    why: 'Change of direction for chasing down plays.' },

  // ---- Conditioning ----
  { id: 'sprint-10', name: '10-yd Sprint Starts', cat: 'Conditioning', type: 'dist', rest: 45,
    cues: ['From a stance', 'Drive arms, push the ground back'],
    why: 'Acceleration is what matters for linemen.' },
  { id: 'sprint-40', name: '40-yd Repeat Sprints', cat: 'Conditioning', type: 'dist', rest: 60,
    cues: ['~90% effort', 'Walk back = rest'],
    why: 'Game-like conditioning: ~5 sec of effort, short rest.' },
  { id: 'mobility', name: 'Hip Mobility Circuit (90/90, cossack, hip flexor)', cat: 'Conditioning', type: 'time', rest: 30,
    cues: ['Slow and controlled', 'Breathe into the stretch'],
    why: 'Hip mobility = lower pad level and fewer groin strains.' },
];

// the wider gym library (muscles + strength standards live in exlib.js)
EXERCISES.push(...MORE_EXERCISES);

export const EX_BY_ID = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

// sets x reps targets. reps is a string so you can write "5", "8-10", "30s", "10yd" etc.
export const DEFAULT_TEMPLATES = [
  { id: 't1', name: 'Day 1 - Lower Power', items: [
    { ex: 'hang-clean', sets: 5, reps: '3' },
    { ex: 'box-jump', sets: 4, reps: '3' },
    { ex: 'back-squat', sets: 5, reps: '5' },
    { ex: 'rdl', sets: 3, reps: '8' },
    { ex: 'walk-lunge', sets: 3, reps: '10/leg' },
    { ex: 'pallof', sets: 3, reps: '10/side' },
    { ex: 'neck-4way', sets: 2, reps: '12' },
  ] },
  { id: 't2', name: 'Day 2 - Upper Strength', items: [
    { ex: 'bench', sets: 5, reps: '5' },
    { ex: 'bb-row', sets: 4, reps: '8' },
    { ex: 'incline-db', sets: 3, reps: '10' },
    { ex: 'pullup', sets: 3, reps: '8' },
    { ex: 'landmine-punch', sets: 3, reps: '6/arm' },
    { ex: 'face-pull', sets: 3, reps: '15' },
    { ex: 'farmer', sets: 3, reps: '40yd' },
  ] },
  { id: 't3', name: 'Day 3 - Get-Off + Lower Strength', items: [
    { ex: 'getoff', sets: 8, reps: '10yd' },
    { ex: 'broad-jump', sets: 4, reps: '3' },
    { ex: 'trap-dl', sets: 5, reps: '5' },
    { ex: 'bss', sets: 3, reps: '8/leg' },
    { ex: 'nordic', sets: 3, reps: '5' },
    { ex: 'hip-thrust', sets: 3, reps: '10' },
    { ex: 'ab-wheel', sets: 3, reps: '10' },
  ] },
  { id: 't4', name: 'Day 4 - Upper Power + Hands', items: [
    { ex: 'push-press', sets: 5, reps: '3' },
    { ex: 'mb-chest-pass', sets: 4, reps: '5' },
    { ex: 'cg-bench', sets: 4, reps: '6' },
    { ex: 'db-row', sets: 4, reps: '10/arm' },
    { ex: 'dips', sets: 3, reps: '10' },
    { ex: 'hand-fight', sets: 5, reps: '30s' },
    { ex: 'shrug', sets: 3, reps: '10' },
    { ex: 'neck-4way', sets: 2, reps: '12' },
  ] },
  { id: 't5', name: 'Bonus - Conditioning + Mobility', items: [
    { ex: 'sled-push', sets: 6, reps: '20yd' },
    { ex: 'sprint-10', sets: 6, reps: '10yd' },
    { ex: 'pro-agility', sets: 4, reps: '1' },
    { ex: 'sprint-40', sets: 6, reps: '40yd' },
    { ex: 'mobility', sets: 1, reps: '10 min' },
  ] },
];

export const SET_LABELS = {
  weight: ['lb', 'reps'],
  body: ['+lb', 'reps'],
  time: ['lb', 'sec'],
  dist: ['lb', 'yds'],
};
