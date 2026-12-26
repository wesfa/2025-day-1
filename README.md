# MACROS 98

A personal food, training and weight app (with a DE / DT lifting program built in). Quiet see-through panels with
amber line icons over an original pixel-art city on the water, with a giant hazy pyramid, glowing glyph signs and light
beams. The city follows the real sky where you live: sunrise, day, golden hour, sunset and night, with live clouds, rain,
snow, fog and storms. Formerly called Trenches.
It installs to your phone's home screen like a real app, works offline, and updates itself when new code is pushed.

**Live app:** https://wesfa.github.io/2025-day-1/ (after GitHub Pages is turned on, see below)

## What it does

| Screen | Features |
| --- | --- |
| **Today** | **Opens to the city:** when you open the app (or come back after 30+ minutes away) you see just the live pixel city - no panels, no taskbar. In the City scheme today's calories (and goal), protein, carbs and fat are spelled out in lit windows on the face of the tall tower on the left - same pixels and window colors as the art, so they read as part of the building; other schemes show them floating over the background. Tap anywhere to go in (turn it off in Control Panel → Look & sky; skipped mid-workout). Then: Daily weigh-in box, calories/protein/carbs/fat progress bars with a smaller fiber/sodium/potassium strip underneath, one-tap meal logging, "Coach says" food suggestions that look at every macro: it fills the ones you're under and steers clear of the ones you're over (carbs low and fat over → high-carb, low-fat picks with some protein), matches the protein/carb/fat split of what's still to go (on a bulk that means carbs first and fat spent a little at a time, never two fatty foods together), up to 4 foods with their total, favorites first, today's workout. Around a lift an extra block shows under those picks (never instead of them): in the 2 hours after a workout, a recovery meal - about 0.35 g of protein per kg of body weight from fast, complete proteins (shakes, chocolate milk, Greek yogurt, lean meat or fish) plus quick carbs (rice, bagels, fruit), light on fat; in the 2 hours before a lift (from the lift plan), pre-lift fuel sized to how soon you lift - a small meal (carbs + some protein) about 2 hours out, a light snack inside the hour, one quick thing in the last 30 minutes, all low in fat and fiber. It goes by the clock and the workout's times, not by when food was logged |
| **AI Food Scanner** | Snap a photo (up to 6 of the same meal: **+ Add photo** adds more after the first, ✕ removes one) and/or describe a meal; Claude lists each item with estimated calories, protein, carbs and fat and picks a pixel icon for it. Tap a photo to see it full screen (swipe or ‹ › between photos, tap to zoom). You review and edit before adding. Needs your own Claude API key |
| **Food** | Breakfast/Lunch/Dinner/Snacks diary (swipe a food left to delete it: one small tick the moment it's far enough, while your finger is still down, and letting go then deletes it, Undo in the tip; tap it to change the amount or meal), a little pixel icon next to every food so you can spot it at a glance, ~600 built-in foods plus every fast food mode menu item (~750 searchable), search that keeps up with fast typing and forgives typos and plurals ("bnan", "chiken", "bananas"), online search (Open Food Facts), barcode scanner, Recent, Favorites, saved meals, copy yesterday's meal, quick add, custom foods The food window shows what your servings actually are ("1 1/2 servings = 9 cherries (about 3/8 cup)"), the quick 1/2 / 1 / 1 1/2 / 2 / 3 buttons show their amounts, and an "or by amount" stepper lets you add or take away one at a time (a cherry, 1/4 cup, 1 oz) with servings and macros following. |
| **Gym** | 4-day DE/DT off-season program (power cleans, squats, bench, get-offs, hand fighting, neck work…) plus a library of ~250 exercises (barbell, dumbbell, cable, machine, bodyweight, band, BOSU, cardio, mobility) with muscles, equipment, coaching cues and a muscle filter. A **PT & Rehab** category holds physical-therapy work: band monster walks and lateral walks, glute bridges (bodyweight, single-leg, march), step-ups and step-downs, clamshells, TKEs, Spanish squats, Copenhagen planks, ankle 4-way, heel drops, balance work (single-leg, BOSU, BOSU single-leg rebounder throws, star excursion), bear holds with elbow-to-knee touches, bird dogs, band pull-aparts, Y-T-W, wall slides, PT stretches, plus the stationary bike, treadmill and arm bike. Rehab moves log your own reps or hold times (with optional weight) - the coach doesn't push weight on them, your PT sets those. **Assisted pull-ups, chin-ups and dips** (machine) log the assistance in an ASSIST column, and the RPE coach runs them in reverse: an easy set means less assist next set (10 lb steps, 5 lb once it's small), a grind means more, between workouts it takes assist away as you get stronger, and at 0 it tells you to move to the real thing. PRs and volume count the load you actually move (bodyweight minus assist). The workout logger has SET / PREV / LB / REPS rows: fields start empty, PREV shows that set from last time, ✓ turns the row green, **Add set** copies the last set's numbers (not done), and swiping a row left deletes it. Also progressive-overload tips, auto rest timer, PR detection, coaching cues, plate calculator (⋯ menu) and an editable program. **Add exercise** (in a workout or a program day) lets you tick several exercises - numbered in the order you pick them - and add them all at once; exercises move up or down (⋯ menu in a workout, ↑ ↓ in the program day editor). **Lift plan**: your usual week (which days you lift and when) plus changes for single dates (a Saturday lift at 10, a skipped Tuesday); the next 7 days show on Gym, the next two weeks in Plan my lifts. It makes every day a lift day or a rest day automatically (training-day calories and carbs follow), and drives a pre-lift fuel reminder (off / 45 min to 2 h before; it waits for the bell if it lands in class) and a "time to lift" push with the workout's name. Switching today on Today or adding a lift time to a weekend plan updates the plan too. **Log a past workout** (Gym): pick the day (yesterday by default, any day up to today), the program day, when you started and how long it took, then fill in sets in the normal logger - no clock or rest timer, and the coach and Prev column compare with the sessions before that day. It counts for that day everywhere (training-day calories, history, PRs, ranks). Any workout in History can be moved to another date with **Change date**. **Workout calendar** (Gym → History): a month grid of every workout you've logged (tagged D1, D2… by program day, with the month's workouts, sets and pounds), plus planned workouts and lift days ahead; ‹ › flips months. Days you trained show two tiny front/back body maps with the muscles you hit lit up (more sets = brighter). Tap a day with a workout and it opens straight to that workout (a day with two shows a list to pick from; an empty past day offers "Log a workout for this day"). **Workout details** is a full screen: the name, date and how long ago, a stats row (duration, volume, sets, distance when logged, and your week streak), a big front/back muscle map, one card per exercise with a Set / Lbs / Reps / RPE table (your best set and any PRs marked with a trophy; tap the exercise name for its info), notes, and a **Muscle focus** chart of which areas the workout hit. **Edit workout** opens it in the logger with every set checked: change weights, reps or RPE, uncheck a set to drop it, + Add set (copies the last one), add, remove or reorder exercises, edit notes, or tap *change* to fix the time or length - then **Save changes** (or **Cancel** to put it back exactly as it was). No clock, rest timer or live coaching while editing. **Copy** (in a workout's details) copies its exercises and every set (weight, reps, RPE); then tap any day to paste it: a past day logs it as done with the same sets (or **Edit sets first** opens it in the logger), today starts it with the weights and reps filled in (or adds it to the workout you have going, or logs it if you already did it), and a future day plans it as that day's workout at the time you pick - it shows on Gym and Today, the "time to lift" push names it, and that day becomes a lift day. Finishing it clears the plan |
| **RPE + auto weight & reps** | Each set has an **RPE** column: after you check a set off, a one-tap row asks how hard it was (6 = 4+ reps left ... 10 = nothing left). The coach then picks every set's weight x reps so it lands about 2 reps short of failure (RPE 8): grey numbers in the empty fields (tap the check to take them), **Add set** fills in the adjusted numbers (lighter after an all-out set; after an easy set at RPE 7 or below it goes up a weight whenever the reps still land in the range, and says why when the next dumbbell is too big a jump), and it says when 2-4 hard sets is enough. Dumbbells move in 5 lb steps, and the weight column reads **LB EACH** on dumbbell lifts (type one dumbbell's weight). Push-ups and bench dips progress by reps, not added weight. Between workouts it adds reps, then weight (faster when you had reps left), and goes 3% easier after a short night's sleep. Muscle-gain mode uses 6-10 reps for heavy barbell lifts, 8-12 for other compounds, 10-15 for single-muscle moves; Strength mode uses the program's reps. Explosive lifts keep the program's reps at RPE 7. Control Panel → More → Training |
| **Sleep** | "Going to bed" at night and "I'm up" in the morning (or type the times), plus how it felt. Last night, 7-day average, sleep debt against your goal (9 h for teen athletes by default), how steady your bedtime is, a 14-night chart, and the bedtime that gets you your goal before your alarm (one tap to use it). Reminders: log your sleep (with the weigh-in), wind down 30 min before bed, and bedtime. They follow your bedtime and wake-up time. The wind-down and bedtime pushes carry your sleep debt ("Wind down · 16h 30m sleep debt"), and when you owe sleep they move to tonight's recovery bedtime: enough sleep before your alarm for your goal plus a quarter of the debt (at most an hour extra), never before your "can't fall asleep before" time (9 PM by default, set on Sleep) and never later than your usual bedtime - reading time moves ahead of it too; a pushed message can't change once queued, so they're queued for the coming night only, once that morning's sleep is logged (or from 2 PM). The evening sleep card on Today shows the debt too |
| **Sleep sounds** | Start → Sleep Sounds (or the player on Sleep). Play one sound or any mix of 51 at once, each with its own volume slider, plus a master volume. **Noise:** white, pink, brown, black (almost silence), green, grey, blue. **Rain & water:** rain, light rain, heavy rain, rain on a tent, rain on a window, thunder, ocean waves, lake shore, stream, waterfall, underwater. **Nature:** crickets, cicadas, frogs, owls, loons, whale song, morning birds, wind, wind in trees, campfire, wind chimes, cave drips. **Drives & travel:** car in the rain, distant highway, train, plane cabin, boat, spaceship. **Home:** fan, air conditioner, clothes dryer, hair dryer, shower, clock, grandfather clock, heartbeat, womb, cat purring. **Calm tones:** deep hum, singing bowl, music box, delta and theta binaural beats (headphones). 16 ready-made mixes (Rainy night drive, Desert highway, Thunderstorm, Summer night, Night forest, Lake cabin...) and your own saved mixes. Sleep timer (15 min-2 h) fades out over the last minute. Keeps playing with the screen locked and with the silent switch on, with play/pause/stop on the lock screen; a speaker in the taskbar tray while it plays. Every sound is synthesized on the phone as a seamless 60-second loop (no recordings, no downloads, works offline); the last mix is kept so it starts right away next night |
| **Waiting, done nicely** | Anything that makes you wait shows a skeleton (soft pulsing blocks the shape of what's coming) that the real thing slides into, and the button you pressed fills up with progress, says what it's doing and stays locked so a second tap can't start it twice. Where the app can measure it the fill is real and shows a percent: photos getting ready for the AI scanner, sleep sounds being made (on the player and on the tile you tapped), phone-alert syncing, and update downloads (the new version reports each file it saves). Where it can't, it's an estimate that slows near the end and never claims to be done early: the AI scan (Getting ready, Sending photo, Reading your food, timed from your last few scans), barcode lookups, location and town search. Skeletons: app start-up, online food search results, the barcode food page (with Cancel), the camera starting, the AI estimate, and Restore Points |
| **Grocery list** | A smart list built from your last 7 days of logging. It shows protein, calories, sodium, fiber, potassium, fruit & veg servings and how much came from fast food and snacks, then picks ~20 items from a catalog of ~50 healthy staples (fresh and packaged: lean meats, eggs, Greek yogurt and yogurt cups, produce, frozen veggies, oats, rice, protein pasta, beans, nuts, protein bars, protein powder...) tilted toward what you're missing: too much sodium leaves salty items off and adds potassium-rich produce, low protein adds lean protein and protein powder, lots of fast food adds grab-and-go real food. Amounts scale with your targets. Each item has a plain description to find it on the shelf at **Wegmans** (first choice), **Trader Joe's** (second: its own-label items, and it says when TJ's usually doesn't carry something), **Aldi** (third: store brands like Kirkwood, Friendly Farms, Goldhen, Millville) or any store, plus why it's on the list. **Copy list** copies everything by section, and Rebuild after more logging. Your own extras (typed in, from "my staples", or the cart button on any food) go below. In the store: tap an item to check it off, press and hold to copy its name. |
| **Focus & weekends** | For the "I worked all week, so Saturday disappears" problem. **Weekend plan:** list your must-dos - as many as you need - and when your break starts (Friday night for Saturday); on Saturday and Sunday it's the first thing on Today, with check boxes. Type in the **Add a task** box under the list (on Today or the Focus screen) and tap + Add or press Enter to add one on the spot; the plan editor has **+ Add task** and an ✕ on each row. **This week:** a to-do list for Monday-Friday, on Today (weekdays, and on the weekend only while tasks are left) and on the Focus screen. Anything you didn't finish from Saturday's or Sunday's plan moves onto it automatically on Monday (marked "from Sat"), you can add as many tasks as you want, check them off or ✕ them, and finished ones clear when a new week starts. **Focus timer:** 15/25/45-minute blocks (pick a must-do to work on); the taskbar clock turns into the countdown, and when it ends it asks if you finished. **Break bank:** +15 min of guilt-free break per block, +30 per must-do; all must-dos done = free day. **Weekend reminders:** Friday 8:30 PM plan, 10 AM must-dos first, 1:30 PM after-lunch block, Sunday 7:30 PM check-in (each only fires while it still applies). **Sunday check-in:** two taps, shown in the weekly report with the week's focus blocks. **Gridlock** asks "must-dos first?" on weekend mornings (Play anyway works). **Quit streak:** a private day counter for anything you're cutting out - the name you give it only shows on the Focus screen - with a 10-minute ride-it-out timer for urges and a no-shame reset that keeps your best. **Urge & slip notes:** every urge you beat (after the timer, or with **I resisted one**) and every slip can carry what set it off: quick tags (bored, stressed, tired, lonely, upset, late night, in bed, on my phone) plus the trigger or root cause in your own words - optional, so Skip still counts the urge. The latest notes show under the streak, and **All notes & patterns** ranks your triggers (how often each was resisted vs. slipped) and the time of day urges hit most. Tap a note to change or delete it. Like the name, notes only show on the Focus screen. Start → Focus & Weekend |
| **Fast food mode** | Pick Chick-fil-A, McDonald's, Chipotle, Taco Bell, Wendy's, Subway, Panda Express, Burger King, Popeyes or Raising Cane's and a meal size: it builds the 3 orders that best fit what's left of today (protein first, calories near the budget, fat and sodium in check, breakfast items only before 10:30) and logs one in a tap. Each order says how many calories it leaves for the rest of today. Full menus too. Food screen, Today or the Start menu |
| **Ranks** | Every lift gets a rank from **Iron** to **Champion**, with divisions III / II / I. Your best set becomes an estimated 1-rep max (bodyweight moves use reps, and added weight counts extra). That's compared with standards for that exercise, so 35 lb lateral raises rank far above 35 lb curls, scaled to your bodyweight, height and age. Shows an overall rank, what weight x reps gets the next division, and a rank / estimated-max graph per lift. Workouts show your rank on each exercise, and finishing one announces rank-ups |
| **Muscles** | Pixel front/back muscle heatmap for the last 7, 14 or 30 days. Main muscles count a full set, helpers half, cardio half and stretching nothing. Also a Back / Chest / Core / Arms / Shoulders / Legs hexagon and sets per muscle |
| **Weight** | Daily log, 7-day average, pixel chart, goal progress, weekly trend, projected goal date. **Bulk quality** grades whether the gain is muscle or fat (A-D) from your pace (% of bodyweight per week), waist growth per pound, strength trend, protein days and workouts, with one fix. It turns into cut quality when your goal is lower. **Measurements**: waist (every 2 weeks), chest, arm, thigh, neck, and a rough tape-method body-fat estimate **Goal from your weight trend:** if the scale moves faster or slower than your planned pace, Today, Weight and the weekly report offer a one-tap "Use it". The new normal-day goal comes from what you actually eat (fully logged days over the last 2 weeks): never more than 500 kcal from that, never below 12 kcal per lb while bulking; lift days keep their extra, rest days hold that minimum; split between carbs and fat; previewed before you tap; undo in Control Panel → Targets. If the log looks incomplete it asks you to log drinks and sauces instead of changing anything. While a change is pending, Today, the Food diary and fast-food mode show what's left on the new goal. Weight, the weekly report and the grocery review all use this same pace check, so they never give opposite advice. Tap a past weigh-in to fix or delete it. |
| **Reminders** | Weekly school/work blocks plus dated exceptions (no school, early dismissal, out of town), reminders that move around them (after-school fuel, plus pre-lift fuel and time to lift from your lift plan), a 7-day preview, schedule-file import, real push notifications via the free **ntfy** app, or a calendar file |
| **Gridlock** | An original 8x8 block-puzzle game (Start menu or Today): drag three pieces at a time onto the grid, clear full rows and columns, chain clears for combos, and empty the board for a bonus. Saves your game and best score |
| **Control Panel** | Split into categories (Profile, Targets, Look & sky, AI scanner, Backup, More) so only one set of settings shows at a time; `#/settings?c=look` opens one directly. Profile, auto-calculated macro targets (or enter your own), 8 color schemes (default **City (live sky)**: the pixel city painted for the time of day and the weather, minimal panels and amber glyph icons; **Meadow**: pixel hill-and-sky with glossy blue windows; **Island**: pixel beach with twinkling water), backup export/import |

Macro targets: Mifflin-St Jeor BMR × training-phase activity factor, ±500 kcal per lb/week of goal change; ~1 g protein per lb, 25% fat, the rest carbs.
Fiber and potassium are daily goals by age and sex (fiber 38 g, potassium 3,000 mg for teen guys). Sodium is a 2,300 mg max with +1,000 mg on training days for sweat losses.
Built-in foods carry all three values, as do Open Food Facts results when the label lists them and AI estimates. Entries without them are counted and called out.

Training-day / rest-day targets (on by default): the same weekly total, shifted toward lift/practice days. Training and rest days are
15% of the average apart, and the difference is all carbs. Planned lift days come from Control Panel, a finished workout makes that day a
training day, and any day can be switched on Today.

## Put it on your phone

1. **Turn on GitHub Pages (one time):** repo **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   pick the branch the app lives on and the `/ (root)` folder, then **Save**. Wait about 1 minute.
2. **iPhone:** open the link in **Safari** → **Share** → **Add to Home Screen** → **Add**.
   **Android:** open it in **Chrome** → **⋮** → **Install app**.
3. Open it from the new icon and run the setup wizard.

> On iPhone the home-screen app keeps its own storage, separate from Safari. Always log from the icon.
> Data stays on the phone. Use **Control Panel → Export backup** now and then.
> **Removing the app from the home screen deletes its data.** To move to a new icon (for example to pick up a new app icon,
> which iPhones only fetch when you add the app): **Control Panel → Export backup** on the old icon, add the new icon, tap
> **Restore from a backup** on the first setup screen, check everything is there, then remove the old icon.

## Data safety

- Every save goes to `localStorage` and to an IndexedDB mirror (`js/vault.js`). At startup, if the main copy is missing, unreadable or older than the mirror, the app restores from the mirror. Unreadable data is set aside under another key, never overwritten.
- Restore points are taken automatically: before every app update and once a day (the last 14 are kept). **Control Panel → Restore points → Add back** merges one in.
- **Import backup** defaults to **Merge**, which adds what's missing and never deletes what's on the phone. **Replace** is still available and asks twice.

## Feel

- **Haptics:** important taps give a little tick: main buttons, the taskbar, the Start menu, meal buttons, suggestions,
  tabs, set check-offs and confirmations. Saving food or a weigh-in gives a double tick, and a new PR gives a triple.
  Swiping a food or a set left gives one small tick the moment it's far enough to delete, while your finger is still
  down; letting go then deletes it with no second buzz. Android uses the Vibration API. iPhone Safari has none, so on
  iOS 18+ the app uses the system tick of a hidden native switch: on newer iOS a real tap or drag has to flip it, so an
  invisible switch sits under the finger (rows you can swipe scroll the page themselves for touches that start on them).
  The technique follows the open-source [vibration](https://github.com/ilyassesalama/vibration) library (MIT); `js/haptics.js`
  is the app's own smaller version. Nothing buzzes if System Haptics is off in iPhone Settings → Sounds & Haptics.
  To turn the app's vibrations off, use **Control Panel → Look & sky → Appearance**.
- **Food icons:** every food (built-in, fast food menus, groceries, AI scans) shows a 12 x 12 pixel icon in the app's palette.
  Built-in and searched foods get one from their name (a list of name rules, then the food's category); the AI scanner
  picks one from the icon list for each item it finds, and renaming an item updates its icon.
- **Nutrient colours:** protein, carbs and fat (and fiber, sodium, potassium) keep their own colour in bars, labels and
  numbers everywhere. Under the City scheme that's blue, green and pink, so they stand out from the amber UI.

## How ranks work

Standards live in `js/exlib.js`: for each ranked exercise, the Bronze / Silver / Gold / Platinum / Diamond boundaries.
Weight exercises use a 1-rep max per pound of bodyweight for a 180 lb, 18-35 year-old male, per dumbbell where marked.
Bodyweight exercises use reps. `js/strength.js` scales them to you:

- **Bodyweight:** standards grow with (bodyweight / 180)^0.67, so heavier lifters need more total weight but less per pound.
- **Height, age and sex:** taller lifters get slightly lower bars for their longer levers, and so do teens, masters lifters and women.

Iron starts at zero, and Champion is 125% of Diamond. Each set's estimated max uses the Epley formula. Every workout
uses the bodyweight you'd logged by then. The numbers are rough community strength standards, meant for tracking your
own progress.

## Live sky

The skyline is a cyberpunk city of distinct shapes (`tools/skyline.py`): giant tree towers (a thick trunk under a lumpy canopy of rounded blocks), shafts crowned with offset slabs, blocks raised on long legs, domed halls with arched openings, sloping roofs with struts and big wedges. In front of them stands an old town: tiered houses under tiled roofs with upturned eaves, their window grids glowing warm after dark (the odd teal or pink room), AC units and balconies on the walls, waterfront shops with glowing fronts and striped awnings, and a wall of grid-windowed towers behind. An elevated train runs along the rail line every so often. Neon comes in amber, teal and pink, red paper lanterns hang along the chains, and a red-magenta aura rises behind the city after dark. Outlines are chopped rather than boxy: each building is cut into slabs that step in and out with ledges and overhangs, edges have chunks bitten out and units sticking out, and roofs carry clutter. Chains of lamps slung between the tallest tops and sparse dashes of light on dark facades. Light beams run up the full height of the sky and lines of light cross it, with a bright node where they meet (strongest after dark, faint by day). The water is cold - steel blue by day, slate at dusk, deep navy at night - and holds a washed reflection: every light stretched into a soft vertical streak, broken by ripple lines.

The moon is a thin ring whose lit part follows the real phase, and it follows its real path: it rises about 50 minutes later each day, so a full moon is up all night and a crescent hangs near the sun (amber after dark, pale when it's up in the daytime). Stars are a sparse, dim scatter.

The city moves: the water shimmers through four reflection frames and slowly drifts, shaded clouds drift across the sky (with a high wisp on cloudy days), little wooden fishing boats drift across the water (a rowboat with a fisherman and his rod and line, a sampan with a woven canopy and a pole fisher, a dinghy), their lanterns lit after dark, little air cars cross between the towers, birds flap through a 4-step wingbeat, stars twinkle, windows switch on and off, a neon sign flickers, beacons blink and a monorail pod glides along the light line. `tools/city_anim.py` draws the overlays from the same building maps as the scenery.

Seasons (`tools/city_season.py`): the season comes from the date (flipped south of the equator) and the temperature from the weather. Roof gardens grow on some of the decks and roofs and plants trail down from ledges and balconies - fresh green with pink blossom in spring, deep green in summer, gold, orange and red in autumn, bare in winter. Snow settles on every roof, deck and ledge in a cold winter (36 F or below), whenever it's freezing (30 F or below) or snowing, and the rooftop trees turn white with it. Control Panel > Look & sky can preview any time of day, weather and season.

The City scheme paints the same city five ways (dawn, day, golden hour, dusk, night) and cross-fades between them
through the day (`js/sky.js`). The sun arcs from sunrise to sunset and sets behind the skyline. At night the moon shows
as a thin ring of light that follows the real moon phase. Windows and signs light up as it gets dark.

- **Sunrise and sunset:** **Control Panel → Live sky → Use my location** (or **Find my town**). Without a location they're
  computed from a guess based on the phone's time zone.
- **Weather:** with a location, the current and hourly forecast come from [Open-Meteo](https://open-meteo.com)
  (free, no account) every 30 minutes while the app is open. That gives clouds, an overcast deck, fog, drizzle, rain,
  snow and thunderstorms (soft lightning, off with reduced motion). The forecast keeps working for a few hours offline.
- **Privacy:** the location is rounded to about 10 km and stored only on the phone. That rounded point is all that's sent
  to Open-Meteo. No food, weight or workout data is ever sent.
- **Preview:** Control Panel has *Preview time* and *Preview weather* to try any combination. Previews reset when the app closes.

## Notifications

iPhones don't let websites schedule alarms on their own, so the app gives you two options:

- **Phone alerts (recommended):** install the free **ntfy** app, then go to **Reminders → Set up phone alerts**. Each time you open Macros, it queues the next ~2 days of reminders on ntfy.sh.
  Only the reminder text ("Log lunch") is sent. Food and weight data never leave the phone.
- **Calendar file:** **Reminders → Download calendar file** adds repeating events with alerts to your calendar.

## Schedule files

**Reminders → Import schedule file** loads a JSON file (or pasted text) shaped like
`{"type": "macros-schedule", "busy": [{"label", "kind": "school"|"work"|"other", "days": [1..5], "start", "end"}], "dates": [{"label", "kind": "off"|"early"|"away", "from", "to", "end"}]}`.
School blocks in the file replace your school blocks, and dates are added or updated by `id`. Personal schedules are kept out of this public repo,
so they're shared as files instead of committed.

## AI Food Scanner

Tap **Snap a photo - AI logs it** on Today (also in Food, Add Food, and the Start menu). The photo is shrunk to about 1 MP on the phone,
then sent with your description straight to the Claude API (`claude-opus-5-5` by default; Sonnet 5.5 and Haiku 5.5 are selectable in Control Panel).
The answer comes back as structured JSON (`output_config.format`), with server-side refusal fallback enabled on Opus/Sonnet.

Setup: create an API key at **platform.claude.com** (Claude Console) with a little credit, and paste it into the scanner or **Control Panel → AI Food Scanner**.
Cost is roughly 2-3 cents per photo on Opus 5.5, and much less on Haiku. The key is stored in its own `localStorage` entry on the phone and is not part of backups.
Set a monthly spend limit in the Console. The app shows this month's scans and estimated spend.

## Updating

Every push to the deployed branch updates the live site. The installed app checks for updates when it opens and shows
**"Update available → Restart now"**.

**Dev note:** bump `VERSION` in `sw.js` (and `APP_VERSION` in `js/settings.js`) on every change, or phones keep the cached copy.

## Art

All art is original pixel art generated by `python3 tools/make_art.py` (Pillow):

- **Home-screen icon** (`tools/key_icon.py`): a simple 24 x 24 pixel painting of a boulder resting between two hazy
  peaks, an homage to the idea of Magritte's *The Glass Key*, drawn from scratch. Edit the text rows to change it.
- **City wallpaper** (`tools/city_art.py`, `tools/skyline.py`): pieces in `art/city/`, shown at 2 CSS px per art pixel.
  Behind the water are a giant hazy pyramid and far, mid and near skylines. The buildings include setback blocks,
  platforms on stems, tree-like pods, stilted blocks, slanted monoliths, works with tanks, cranes and spires. They're tied
  together by rails, an elevated deck and beaded cables. A tall foreground tower with a neon sign frames the left edge.
  The water carries reflections of the silhouettes and lights, and the dock has a figure with a lantern and a boat.
  Each layer is drawn once as colour *roles* and painted per time of day, so all five versions line up.
  Sun, ring moon, stars, embers, birds, clouds, fog, rain and snow sprites are generated too. Fixed seeds keep re-runs identical.
- **Muscle map** (`tools/body_art.py` → `js/body-grid.js`): an athletic, aesthetic front and back body (round delts, thick arms, narrow waist, sweeping quads) on a 45 x 80 grid (odd width, so it mirrors exactly around a centre column), one letter per muscle, drawn anatomy-chart style with light outlines and seams.
- **Food icons** (`tools/foodicons.py` → `js/foodart.js`): about 490 12 x 12 sprites (foods, drinks, packs and containers), drawn as text with one palette letter per pixel and shown as crisp SVG; `js/foodicons.js` matches food names to them. Run `python3 tools/foodicons.py preview.png` for a contact sheet.
- **Meadow and Island** pieces (`art/m-*.png` and the rest) are drawn as text, one character per pixel.

The amber icon set lives in `js/icons.js` (`DUSK`); the app switches to it when the City scheme is on.

## Tech

Plain HTML/CSS/JS ES modules with no build step and no dependencies. Tests: `node --test` (Node 22+). A service worker makes it work offline, and data is stored in `localStorage`.
Fonts: DotGothic16 and VT323 (SIL Open Font License). Food search: [Open Food Facts](https://world.openfoodfacts.org) (ODbL).
Barcode scanning uses the browser's BarcodeDetector, or the bundled `html5-qrcode` (Apache-2.0).
AI uses the official `@anthropic-ai/sdk` (Apache-2.0), bundled into `js/vendor/anthropic-sdk.js` with esbuild and loaded only when the scanner is used.
No third-party scripts load at runtime.

Test locally with `python3 -m http.server` and open http://localhost:8000.
