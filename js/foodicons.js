import { pxImg } from './pximg.js';
// Little pixel food icons next to food names, so you can spot a food at a glance.
// The art lives in foodart.js (made by tools/foodicons.py). Here every food gets matched to one: the AI scanner picks
// an icon for each food it adds (food.ico); everything else is matched by name, then by category, then by its macros.
import { FOOD_ART, FOOD_PAL } from './foodart.js';

export const ICON_KEYS = Object.keys(FOOD_ART);
const has = (k) => Object.prototype.hasOwnProperty.call(FOOD_ART, k);

// First match wins, so specific names come before general ones ("chicken salad" before "chicken").
const RULES = [
  // ---- sauces, snacks and sides whose names contain other foods' words
  [/^(blue|bleu) cheese|^caesar dressing|^thousand island/, 'dressing_white'],
  [/^buffalo sauce/, 'buffalo'],
  [/^teriyaki sauce/, 'teriyaki'],
  [/^sweet chili/, 'sweet_chili'],
  [/^alfredo sauce/, 'alfredo'],
  [/^marinara|^pasta sauce|^pizza sauce/, 'marinara'],
  [/^honey mustard/, 'honey_mustard'],
  [/cheez-?it|goldfish|cheese cracker|peanut butter cracker|pb cracker|cracker sandwich/, 'crackers_cheese'],
  [/cheetos|cheese puff|cheese curl/, 'cheese_puffs'],
  [/popcorn|skinnypop/, (n) => /air|plain|skinny/.test(n) ? 'popcorn_bowl' : 'popcorn'],
  [/pita chip|bagel chip/, 'chips_white'],
  [/tortilla chip|corn chip|fritos/, (n) => /nacho|dorito/.test(n) ? 'chips_red' : 'tortilla_chip'],
  [/fruit cup|mandarin.*canned|canned fruit|fruit cocktail|peaches.*cup/, 'fruit_cup'],
  [/protein box|bento|snack box/, 'bento'],
  [/egg noodle/, 'pasta_plain'],
  [/(hamburger|burger|brioche|slider) buns?/, 'bun'],
  [/hot ?dog buns?/, 'hotdog_bun'],
  [/hamburger patty|beef patty|burger patty/, (n) => /veggie|plant|beyond|impossible|black bean/.test(n) ? 'patty_veg' : 'patty'],
  [/super greens/, 'mixed_veg'],
  [/mozzarella sticks|mozz sticks|fried cheese/, 'fish_sticks'],
  [/onion rings?/, 'onion_rings'],

  // ---- drinks that would otherwise match a food word
  [/milkshake|blizzard|frosty|malt\b/, (n) => /oreo|cookie|cream ?& ?cookie|cookies/.test(n) ? 'milkshake_cookie' : /choc/.test(n) ? 'milkshake_choc' : 'milkshake'],
  [/frap+uccino|frappe/, 'frappe'],
  [/bubble tea|boba|milk tea/, 'boba'],
  [/smoothie/, (n) => /protein|whey|pb|peanut/.test(n) ? 'smoothie_protein' : /green|spinach|kale/.test(n) ? 'smoothie_green' : 'smoothie_berry'],
  [/chocolate milk|choc(olate)? (whole|lowfat|2%)? ?milk/, 'milk_choc'],
  [/hot chocolate|hot cocoa|cocoa\b/, 'cocoa'],
  [/iced latte|iced (vanilla|caramel|mocha)/, 'iced_latte'],
  [/cold brew/, 'cold_brew'],
  [/iced coffee/, 'iced_coffee'],
  [/latte|cappuccino|macchiato|mocha|flat white/, 'latte'],
  [/coffee creamer|creamer/, 'cream'],
  [/coffee.*(cream|milk|sugar)/, 'coffee_cream'],
  [/coffee|espresso|americano/, 'coffee'],
  [/green tea|matcha/, (n) => /arizona|can\b|bottle/.test(n) ? 'tea_can' : 'green_tea'],
  [/sweet tea/, 'tea_sweet'],
  [/iced tea|unsweet.*tea|\btea\b/, 'tea_iced'],
  [/kombucha/, 'kombucha'],
  [/vitamin ?water/, 'vitamin_water'],
  [/coconut water/, 'coconut_water'],
  [/kefir/, 'kefir'],
  [/pre-?workout/, 'preworkout'],
  [/electrolyte|liquid i\.?v|drink mix|lmnt/, 'electrolyte'],
  [/pedialyte/, 'sports_pink'],
  [/body ?armor/, 'sports_purple'],
  [/powerade/, 'sports_blue'],
  [/gatorade.*zero|g zero/, 'sports_green'],
  [/gatorade/, 'sports_orange'],
  [/sports drink.*(zero|sugar.?free)/, 'sports_purple'],
  [/sports drink/, 'sports_red'],
  [/red bull/, 'energy_blue'],
  [/zero ultra|monster.*(white|zero)|ghost energy/, 'energy_white'],
  [/monster/, 'energy'],
  [/celsius|bang\b|c4 energy|alani|prime energy/, 'energy_red'],
  [/energy drink/, 'energy'],
  [/mountain dew|mtn dew/, 'soda_citrus'],
  [/sprite|lemon-?lime|7 ?up|starry/, 'soda_lemon'],
  [/root beer/, 'soda_root'],
  [/ginger ale/, 'soda_ginger'],
  [/fanta|orange soda|sunkist/, 'soda_orange'],
  [/diet (soda|coke|pepsi)|coke zero|pepsi zero|zero sugar (soda|coke)/, 'soda_diet'],
  [/\bsoda\b|\bcola\b|\bcoke\b|pepsi|dr\.? ?pepper/, 'soda_cola'],
  [/sparkling water|seltzer|la ?croix|bubly|club soda/, 'sparkling'],
  [/lemonade/, 'lemonade'],
  [/orange juice|\boj\b/, 'juice_oj'],
  [/apple juice|apple cider/, 'juice_apple'],
  [/grape juice/, 'juice_grape'],
  [/cranberry juice|cran.*cocktail/, 'juice_cran'],
  [/juice box|capri/, 'juice_box'],
  [/juice/, 'juice_oj'],
  [/^water\b|(bottle|glass|cup) of water|water bottle|bottled water|^ice water/, 'water'],

  // ---- protein powders, shakes, bars
  [/creatine/, 'creatine'],
  [/pb2|peanut butter powder|powdered peanut/, 'pb_powder'],
  [/mass gainer|weight gainer|gainer/, 'gainer'],
  [/plant protein|pea protein|vegan protein/, 'powder_plant'],
  [/casein/, 'powder_white'],
  [/isolate/, 'powder_blue'],
  [/protein powder|whey|scoop of protein/, 'powder'],
  [/core power/, 'rtd_red'],
  [/premier protein/, 'rtd_navy'],
  [/muscle milk/, 'rtd_shake'],
  [/oikos pro.*drink|yogurt drink|drinkable yogurt/, 'rtd_green'],
  [/protein shake.*42|42g.*shake/, 'rtd_choc'],
  [/protein shake|protein drink|ready-to-drink|\brtd\b|fairlife/, (n) => /fairlife/.test(n) && !/shake/.test(n) ? 'milk_uf' : 'rtd_shake'],
  [/protein chips/, 'protein_chips'],
  [/protein cookie|lenny/, 'protein_cookie'],
  [/protein (pancake|flapjack)|kodiak.*pancake/, 'pancakes'],
  [/protein waffle|kodiak.*waffle/, 'waffle'],
  [/protein pasta|chickpea pasta|lentil pasta/, 'pasta_plain'],
  [/quest.*bar/, 'bar_white'],
  [/pure protein/, 'bar_red'],
  [/barebells/, 'bar_dark'],
  [/built (protein )?bar|built puff/, 'bar_purple'],
  [/clif builder/, 'bar_orange'],
  [/clif/, 'bar_gold'],
  [/rxbar|kind bar|larabar/, 'bar_clear'],
  [/nature valley|granola bar|oat bar/, 'bar_green'],
  [/nutri-?grain|cereal bar|breakfast bar/, 'bar_purple'],
  [/protein bar|\bbar\b.*protein|one bar|grenade/, 'bar_blue'],

  // ---- desserts and sweets
  [/ice cream sandwich/, 'ice_cream_sandwich'],
  [/halo top|light ice cream|\bpint\b/, 'pint'],
  [/frozen yogurt|froyo/, 'froyo'],
  [/ice cream|gelato|soft serve|sundae|cone/, (n) => /choc/.test(n) ? 'ice_cream_choc' : /straw|berry/.test(n) ? 'ice_cream_berry' : 'ice_cream'],
  [/popsicle|ice pop|freeze pop|fudgsicle/, 'popsicle'],
  [/cheesecake/, 'cheesecake'],
  [/cupcake/, 'cupcake'],
  [/pot pie/, 'pot_pie'],
  [/shepherd|cottage pie/, 'shepherd_pie'],
  [/creme pie|cream pie|little debbie|swiss roll|snack cake|zebra cake|twinkie|ho ho/, 'snack_cake'],
  [/\bpie\b|cobbler/, 'pie'],
  [/brownie/, 'brownie'],
  [/\bcake\b/, 'cake'],
  [/honey bun|cinnamon roll|sticky bun/, 'honey_bun'],
  [/donut|doughnut/, (n) => /choc/.test(n) ? 'donut_choc' : /glaze/.test(n) ? 'donut_glazed' : 'donut'],
  [/toaster pastr|pop-?tart/, 'toaster_pastry'],
  [/rice (crispy|krispie) treat|krispies treat/, 'crispy_treat'],
  [/oreo|sandwich cookie/, 'oreo'],
  [/chips ahoy/, 'chips_ahoy'],
  [/oatmeal (raisin )?cookie/, 'cookie_oat'],
  [/cookie/, 'cookie'],
  [/reese|peanut butter cup/, 'pb_cup'],
  [/kit ?kat|wafer/, 'wafer_bar'],
  [/twix|caramel bar|milky way/, 'caramel_bar'],
  [/snickers|candy bar|baby ruth|3 musketeers/, 'candy_bar'],
  [/dark chocolate/, 'dark_choc'],
  [/m&m|m & m|chocolate candies/, 'candy_choc'],
  [/chocolate bar|hershey|milk chocolate/, 'choc_bar'],
  [/gummy bear|gummies|gummy/, 'gummy_bear'],
  [/fruit snack/, 'fruit_snacks'],
  [/skittles|starburst|candy|sour patch|jolly rancher|nerds/, 'candy'],
  [/pudding/, 'pudding'],
  [/jell-?o|gelatin/, 'jello'],

  // ---- breakfast
  [/egg bite/, 'egg_bites'],
  [/egg salad/, 'scoop_egg'],
  [/egg white|liquid egg/, (n) => /sandwich|grill|muffin|wrap/.test(n) ? 'breakfast_sandwich' : 'egg_whites'],
  [/mcmuffin|breakfast sandwich|egg.*(sandwich|muffin)|sandwich.*egg/, 'breakfast_sandwich'],
  [/croissant.*(egg|sausage|bacon|ham|sandwich)|(egg|sausage|bacon|ham).*croissant/, 'croissant_sandwich'],
  [/biscuit.*(egg|sausage|bacon|chicken|ham)|(egg|sausage|bacon|chicken|ham).*biscuit/, 'biscuit_sandwich'],
  [/bagel.*(egg|bacon|sausage)|(egg|bacon|sausage).*bagel/, 'bagel_egg'],
  [/bagel.*(lox|salmon)/, 'bagel_lox'],
  [/bagel bite/, 'bagel_bites'],
  [/bagel.*cream cheese|cream cheese.*bagel/, 'bagel_cc'],
  [/bagel/, (n) => /wheat|everything|pumpernickel/.test(n) ? 'bagel_wheat' : 'bagel'],
  [/breakfast burrito|wake-?up wrap|breakfast wrap/, 'breakfast_burrito'],
  [/omelet|omelette|frittata/, 'omelet'],
  [/scrambled/, 'scrambled'],
  [/hard-?boiled|boiled egg|deviled/, 'egg_boiled'],
  [/fried egg|sunny side|over easy/, 'egg_fried'],
  [/\beggs?\b/, 'egg'],
  [/french toast/, 'french_toast'],
  [/(?<!no )syrup/, (n) => /maple/.test(n) ? 'maple' : 'syrup'],
  [/pancake|flapjack/, 'pancakes'],
  [/waffle fries/, 'fries_waffle'],
  [/waffle/, 'waffle'],
  [/overnight oats/, 'overnight_oats'],
  [/oat ?milk/, 'milk_oat'],
  [/oatmeal|\boats\b|porridge|steel-cut/, 'oatmeal'],
  [/cream of wheat|grits|polenta/, 'grits'],
  [/honey nut/, 'cereal_honey'],
  [/cheerios/, 'cereal_rings'],
  [/frosted flakes|corn flakes|cornflakes/, 'cereal_flakes'],
  [/cinnamon toast crunch/, 'cereal_cinnamon'],
  [/raisin bran|bran flakes|all-?bran/, 'cereal_bran'],
  [/mini-?wheats|shredded wheat/, 'cereal_wheat'],
  [/lucky charms/, 'cereal_charms'],
  [/rice krispies/, 'cereal_rice'],
  [/fruity pebbles|froot loops|trix|cap'?n crunch/, 'cereal_fruity'],
  [/magic spoon|protein cereal|cocoa puffs|cocoa pebbles|chocolate cereal/, 'cereal_choc'],
  [/granola/, 'granola'],
  [/cereal/, 'cereal_box'],

  // ---- sandwiches, burgers, fast food mains
  [/pb ?& ?j|pbj|peanut butter (and|&) jelly|uncrustable/, 'sandwich_pbj'],
  [/famous bowl/, 'famous_bowl'],
  [/poke/, 'poke'],
  [/chicken (&|and) rice|chicken.*rice bowl|^rice bowl|teriyaki bowl/, 'chicken_rice'],
  [/burrito bowl|chipotle.*bowl|power bowl|protein bowl|(chicken|steak|carnitas|barbacoa|sofritas|veggie) bowl|bowl \(rice|cava|sweetgreen/, 'burrito_bowl'],
  [/bibimbap|donburi|gyudon|katsu ?don|grain bowl|rice bowl/, 'rice_bowl'],
  [/gyro|shawarma|kebab|souvlaki/, 'wrap'],
  [/\bblt\b/, 'sandwich_blt'],
  [/tuna (salad )?sandwich|tuna melt/, 'sandwich_tuna'],
  [/tuna salad/, 'scoop'],
  [/chicken salad \(|chicken.*salad.*(veg|beans|greens|lettuce)/, 'salad'],
  [/chicken salad/, 'scoop'],
  [/grilled cheese/, 'grilled_cheese'],
  [/turkey.*sandwich|sandwich.*turkey/, 'sandwich_turkey'],
  [/cheesesteak|steak & cheese|steak and cheese/, 'cheesesteak'],
  [/sloppy joe/, 'sloppy_joe'],
  [/roast beef sandwich|classic roast beef|beef (sandwich|slider)|french dip|beef on weck/, 'beef_sandwich'],
  [/subway|jimmy john|jersey mike|firehouse|\bsub\b|hoagie|hero sandwich|turkey tom|footlong|6"/, (n) => /cookie/.test(n) ? 'cookie' : /bowl/.test(n) ? 'salad' : 'sub'],
  [/chicken.*(sandwich|burger|slider)|mcchicken|mccrispy|royal crispy|crispy chicken/, 'burger_chicken'],
  [/veggie burger|black bean burger|beyond|impossible|plant-based/, 'patty_veg'],
  [/big mac|double.*(burger|cheese|pounder|patty|stack)|dave'?s double|mcdouble|baconator|stacker/, (n) => /chicken/.test(n) ? 'burger_chicken' : 'burger_double'],
  [/burger|whopper|quarter pounder|dave'?s single|shackburger|cheeseburger|jr\.? cheese/, 'burger'],
  [/hot ?dog with bun|hot ?dog.*bun|chili dog|brat.*bun/, (n) => /brat/.test(n) ? 'brat_bun' : 'hotdog'],
  [/hot ?dog|frank/, 'frank'],
  [/corn ?dog/, 'corndog'],
  [/hot pocket|calzone|stromboli|empanada/, 'hot_pocket'],
  [/pizza roll/, 'pizza_rolls'],
  [/pizza|flatbread pizza/, (n) => /pepperoni|sausage|meat|supreme/.test(n) ? 'pizza' : /veg|margherita/.test(n) ? 'pizza_veg' : 'pizza_cheese'],
  [/crunchwrap/, 'crunchwrap'],
  [/frozen burrito|bean (& |and )cheese burrito/, 'frozen_burrito'],
  [/burrito/, 'burrito'],
  [/\bwrap\b|cool wrap/, 'wrap'],
  [/quesadilla/, 'quesadilla'],
  [/taquito|flauta/, 'taquitos'],
  [/taco|gordita|chalupa/, 'taco'],
  [/nacho/, 'nachos'],
  [/sandwich|panini|melt\b|club\b/, 'sandwich'],
  [/fajita/, 'fajitas'],
  [/sushi|california roll|maki|nigiri/, 'sushi'],
  [/bento|protein box|snack box/, 'bento'],
  [/lunchable/, 'lunchbox'],
  [/frozen meal|lean cuisine|healthy choice|tv dinner|smart ones/, 'frozen_meal'],
  [/meal prep|chicken, rice & broccoli/, 'meal_prep'],
  [/steak.*potato/, 'steak_potato'],
  [/salmon.*(rice|veg|plate|dinner)/, 'salmon_plate'],
  [/orange chicken|sesame chicken|general tso|sweet (and|&) sour/, 'takeout_orange'],
  [/chow mein|lo mein|pad thai|yakisoba/, 'takeout_noodle'],
  [/fried rice/, 'fried_rice'],
  [/stir-?fry vegetables|stir-?fry veg/, 'stirfry_veg'],
  [/stir-?fry|kung pao|broccoli beef|beef (&|and) broccoli|string bean chicken|black pepper.*steak|mongolian/, (n) => /broccoli|string bean|veg/.test(n) ? 'stirfry_veg' : 'stirfry'],
  [/honey walnut shrimp|coconut shrimp|popcorn shrimp|fried shrimp|shrimp.*(fried|breaded)/, 'shrimp_fried'],
  [/teriyaki chicken|grilled teriyaki/, 'chicken'],
  [/takeout|chinese food|panda express/, 'takeout'],

  // ---- pasta, soups, casseroles
  [/cup noodle|cup of noodle|cup ramen/, 'cup_noodles'],
  [/ramen|pho|udon/, 'ramen'],
  [/rice noodle|noodle bowl/, 'noodles'],
  [/mac (&|and|n) cheese|macaroni (&|and) cheese|mac ?n ?cheese/, 'mac'],
  [/lasagna/, 'lasagna'],
  [/pasta salad|macaroni salad/, 'pasta_salad'],
  [/potato salad/, 'potato_salad'],
  [/\bsalad\b/, (n) => /^salad (greens|mix)/.test(n) ? 'leafy' : /caesar/.test(n) ? 'caesar' : /fruit/.test(n) ? 'fruit_cup' : /cole|slaw/.test(n) ? 'coleslaw' : 'salad'],
  [/meatball/, (n) => /spaghetti|pasta|sub/.test(n) ? (/sub/.test(n) ? 'sub' : 'spaghetti_meatballs') : 'meatballs'],
  [/alfredo/, (n) => /sauce/.test(n) && !/chicken|pasta|fettuccine/.test(n) ? 'alfredo' : 'pasta_alfredo'],
  [/pesto (pasta|penne)|pasta.*pesto/, 'pasta_pesto'],
  [/meat sauce|bolognese|spaghetti.*meat|baked ziti/, 'pasta_meat'],
  [/spaghetti squash/, 'squash'],
  [/spaghetti|marinara pasta|pasta.*(marinara|red sauce|tomato)/, 'pasta'],
  [/marinara|pasta sauce|tomato sauce|pizza sauce/, 'marinara'],
  [/pasta|penne|rotini|fettuccine|linguine|egg noodle|macaroni|ziti|noodles/, 'pasta_plain'],
  [/chicken noodle soup|noodle soup/, 'soup_noodle'],
  [/tomato soup|tomato bisque/, 'soup_tomato'],
  [/chili/, (n) => /sauce/.test(n) ? 'sweet_chili' : 'chili'],
  [/stew|gumbo|curry|masala|korma|tikka|vindaloo/, 'stew'],
  [/soup|chowder|broth|bisque/, 'soup'],
  [/meatloaf/, 'meatloaf'],
  [/pot roast/, 'pot_roast'],
  [/casserole|enchilada/, 'lasagna'],

  // ---- meat, fish, eggs
  [/rotisserie|whole chicken|roast(ed)? chicken/, 'roast_chicken'],
  [/buffalo wing|hot wing|wings.*(buffalo|hot|bbq|sauce)/, 'wing_buffalo'],
  [/boneless wing/, 'nuggets'],
  [/wing(s|stop)?\b/, (n) => /sauce/.test(n) ? 'buffalo' : 'wing'],
  [/nugget|popcorn chicken/, 'nuggets'],
  [/\btenders?\b|strips|finger|chick-n-strips/, (n) => /grilled chicken strip/.test(n) ? 'chicken' : 'tenders'],
  [/drumstick|chicken leg/, (n) => /fried|breaded|kfc|popeyes/.test(n) ? 'drumstick' : 'drumstick_roast'],
  [/(chicken|breast).*(fried|breaded|crispy)|fried chicken|original recipe|kfc|popeyes|chicken breast \(classic\)/, 'drumstick'],
  [/chicken thigh.*skin\b|thigh, with skin|with skin/, 'drumstick_roast'],
  [/canned chicken|chicken, canned/, 'chicken_can'],
  [/ground (turkey|chicken)/, 'ground_turkey'],
  [/ground (beef|pork|bison|lamb)|taco meat|hamburger meat/, 'ground_meat'],
  [/pulled pork|carnitas|barbacoa/, 'pulled_pork'],
  [/\bribs?\b/, 'ribs'],
  [/pork chop|pork tenderloin|pork loin/, 'pork_chop'],
  [/lamb/, 'lamb_chop'],
  [/ham steak|canadian bacon|back bacon/, 'canadian_bacon'],
  [/turkey bacon/, 'bacon_turkey'],
  [/bacon/, 'bacon'],
  [/(turkey|chicken) sausage|chicken apple sausage/, 'sausage_light'],
  [/italian sausage|kielbasa|chorizo|andouille|smoked sausage/, 'sausage_red'],
  [/sausage|bratwurst|\bbrat\b/, 'sausage'],
  [/salami|soppressata/, 'salami'],
  [/pepperoni/, 'pepperoni'],
  [/bologna/, 'deli_bologna'],
  [/roast beef|pastrami|corned beef|deli beef/, 'deli_beef'],
  [/deli|lunch meat|cold cut/, (n) => /ham/.test(n) ? 'deli_ham' : 'deli_turkey'],
  [/\bham\b/, 'deli_ham'],
  [/jerky/, 'jerky'],
  [/meat stick|beef stick|slim jim|chomps/, 'meat_stick'],
  [/tuna steak|\bahi\b|seared tuna/, 'tuna_steak'],
  [/steak|carne asada|bulgogi|beef tips|sirloin|ribeye|filet|flank|brisket|tri-?tip|beef\b/, (n) => /raw/.test(n) ? 'steak_raw' : 'steak'],
  [/turkey breast|turkey, roast|roasted turkey|oven-roasted turkey/, 'chicken'],
  [/chicken|turkey/, 'chicken'],
  [/smoked salmon|lox/, 'smoked_salmon'],
  [/salmon, canned|canned salmon/, 'salmon_can'],
  [/salmon/, 'salmon'],
  [/tuna pouch|tuna packet/, 'tuna_pouch'],
  [/tuna/, 'tuna_can'],
  [/sardine|anchov/, 'sardines'],
  [/fish stick|fish finger/, 'fish_sticks'],
  [/catfish|fish.*(fried|breaded)|fried fish|fish (&|and) chips|filet-o-fish/, 'fish_fried'],
  [/tilapia|cod\b|halibut|haddock|pollock|flounder|white fish/, 'fish_white'],
  [/fish|mahi|trout|bass|snapper|swordfish/, 'fish'],
  [/shrimp|prawn/, 'shrimp'],
  [/crab|lobster|crawfish/, 'crab'],
  [/scallop|clam|oyster|mussel/, 'scallop'],
  [/tofu/, 'tofu'],
  [/tempeh/, 'tempeh'],
  [/seitan/, 'seitan'],
  [/edamame|snap pea|snow pea|pea pod/, 'pod'],

  // ---- dairy
  [/yogurt tube|go-?gurt/, 'yogurt_tube'],
  [/skyr|icelandic/, 'yogurt_skyr'],
  [/parfait|yogurt.*(berry|fruit|flavored|vanilla|strawberry|blueberry)|flavored yogurt/, 'yogurt_berry'],
  [/yogurt|yoghurt/, 'yogurt'],
  [/ultra-?filtered/, (n) => /choc/.test(n) ? 'milk_choc' : 'milk_uf'],
  [/almond milk/, 'milk_almond'],
  [/soy ?milk/, 'milk_soy'],
  [/heavy cream|half (&|and) half|whipping cream/, 'cream'],
  [/whipped cream|cool whip|reddi/, 'whipped'],
  [/cooking spray|pam\b/, 'cooking_spray'],
  [/skim milk|nonfat milk|milk, skim|fat-free milk/, 'milk_skim'],
  [/1% milk|milk, 1%/, 'milk_1'],
  [/2% milk|milk, 2%|reduced fat milk/, 'milk_2'],
  [/\bmilk\b/, 'milk'],
  [/cottage cheese/, 'cottage'],
  [/cream cheese/, 'cream_cheese'],
  [/sour cream/, 'sour_cream'],
  [/string cheese|cheese stick/, 'string_cheese'],
  [/babybel/, 'babybel'],
  [/shredded cheese|mexican blend|cheese, shredded/, 'shredded_cheese'],
  [/american cheese|cheese slice|kraft single/, 'cheese_slice'],
  [/pepper ?jack/, 'pepperjack'],
  [/swiss|gruyere/, 'swiss'],
  [/mozzarella|provolone|burrata/, 'mozz'],
  [/parmesan|romano/, 'parmesan'],
  [/feta|goat cheese|queso fresco/, 'feta'],
  [/ricotta/, 'ricotta'],
  [/queso|cheese dip|nacho cheese|cheese sauce/, 'queso'],
  [/cheddar|colby|cheese\b/, 'cheddar'],
  [/^(salted |unsalted |whipped )?butter\b(?! ?(nut|bean|milk|cup|finger))|^(peanut|almond|cashew|nut|sun) ?butter/, (n) => /peanut/.test(n) ? 'pb' : /almond|cashew|sun ?butter|nut butter/.test(n) ? 'almond_butter' : /toast/.test(n) ? 'toast' : 'butter'],

  // ---- breads and grains
  [/toast/, (n) => /texas/.test(n) ? 'toast' : 'toast'],
  [/croissant/, 'croissant'],
  [/biscuit/, 'biscuit'],
  [/english muffin/, 'english_muffin'],
  [/muffin/, 'muffin'],
  [/brioche|hamburger bun|burger bun|\bbun\b/, 'bun'],
  [/dinner roll|\broll\b|hawaiian/, 'roll'],
  [/cornbread/, 'cornbread'],
  [/naan|pita\b|pita bread|flatbread/, 'naan'],
  [/corn tortilla/, 'tortilla_corn'],
  [/(wheat|low-carb|carb balance|spinach).*tortilla|tortilla.*(wheat|low-carb)/, 'tortilla_wheat'],
  [/tortilla/, 'tortilla'],
  [/rye|pumpernickel/, 'bread_rye'],
  [/whole wheat bread|wheat bread|bread.*(wheat|whole grain)|whole grain|multigrain|dave'?s killer|ezekiel|sprouted/, 'bread_wheat'],
  [/bread|sourdough|baguette/, 'bread'],
  [/brown rice/, 'rice_brown'],
  [/spanish rice|mexican rice|yellow rice|jollof/, 'rice_spanish'],
  [/red beans (&|and) rice/, 'beans_red'],
  [/\brice\b(?! cake| krispie| crispy)/, 'rice'],
  [/quinoa/, 'quinoa'],
  [/couscous|bulgur|farro/, 'couscous'],
  [/rice cake|rice crisp/, 'rice_cake'],
  [/saltine/, 'saltines'],
  [/ritz|club cracker|town house/, 'ritz'],
  [/triscuit|wheat thin/, 'triscuit'],
  [/graham|animal cracker/, (n) => /animal/.test(n) ? 'crackers' : 'graham'],
  [/cracker/, 'crackers'],
  [/pretzel/, 'pretzel'],

  // ---- potatoes
  [/sweet potato fries|sweet fries/, 'fries_sweet'],
  [/curly fries/, 'fries_curly'],
  [/fries|french fry|cajun fries/, 'fries'],
  [/tater tot|\btots\b/, 'tots'],
  [/hash ?brown/, 'hashbrown'],
  [/mashed potato|potatoes.*gravy/, 'mashed'],
  [/stuffing|dressing, bread/, 'stuffing'],
  [/sweet potato|yam/, 'sweet_potato'],
  [/red potato|baby potato|new potato|fingerling/, 'potatoes_small'],
  [/roasted potato|home fries|potato wedge/, 'roasted_potatoes'],
  [/potato chip|lay'?s|kettle|ruffles/, (n) => /kettle/.test(n) ? 'chips_black' : 'chips'],
  [/potato/, 'potato'],

  // ---- chips and snacks
  [/pringles|chip can/, 'chip_can'],
  [/doritos|nacho chip/, 'chips_red'],
  [/takis|hot fries/, 'chips_purple'],
  [/sun ?chips|multigrain chip/, 'chips_green'],
  [/veggie straw|veggie chip/, 'veggie_straws'],
  [/funyuns|onion ring/, 'chips_orange'],
  [/chips|crisps/, 'chips'],
  [/seaweed|nori/, 'seaweed'],
  [/trail mix/, 'trail_mix'],
  [/mixed nuts|nut mix/, 'nuts'],

  // ---- fruit
  [/applesauce pouch|fruit pouch|gogo squeez/, 'applesauce_pouch'],
  [/applesauce|apple sauce/, 'applesauce'],
  [/pineapple/, 'pineapple'],
  [/apple slice/, 'apple_slices'],
  [/green apple|granny smith/, 'apple_green'],
  [/apple/, 'apple'],
  [/banana/, 'banana'],
  [/clementine|mandarin|tangerine|cutie/, 'clementine'],
  [/grapefruit/, 'grapefruit'],
  [/orange/, 'orange'],
  [/\braisins?\b/, 'raisins'],
  [/green grape/, 'grapes_green'],
  [/grape/, 'grapes'],
  [/strawberr/, 'strawberry'],
  [/blueberr/, 'blueberries'],
  [/raspberr/, 'raspberries'],
  [/blackberr/, 'blackberries'],
  [/dried (mango|cranberr|apricot|fruit|cherr)|craisins|prune/, 'dried_fruit'],
  [/mixed berries|berries|berry/, 'berries_bowl'],
  [/cherry tomato|grape tomato/, 'cherry_tomatoes'],
  [/cherr/, 'cherries'],
  [/mango/, 'mango'],
  [/watermelon/, 'watermelon'],
  [/cantaloupe|melon/, (n) => /honeydew/.test(n) ? 'honeydew' : 'cantaloupe'],
  [/honeydew/, 'honeydew'],
  [/papaya/, 'papaya'],
  [/pomegranate/, 'pomegranate'],
  [/\bdates?\b|medjool/, 'dates'],
  [/\bpears?\b/, 'pear'],
  [/nectarine/, 'nectarine'],
  [/peach|apricot/, 'peach'],
  [/plum/, 'plum'],
  [/kiwi/, 'kiwi'],
  [/lemon|lime/, 'lemon'],

  // ---- vegetables
  [/caesar salad/, 'caesar'],
  [/coleslaw|slaw/, 'coleslaw'],
  [/salad greens|spring mix|lettuce|romaine|arugula/, 'leafy'],
  [/salad/, 'salad'],
  [/broccoli/, 'broccoli'],
  [/cauliflower/, 'cauliflower'],
  [/brussels/, 'brussels'],
  [/green bean|string bean/, 'green_beans'],
  [/asparagus/, 'asparagus'],
  [/corn on the cob|\bcob\b|elote/, 'corn'],
  [/\bcorn\b/, 'corn_bowl'],
  [/mixed veg|frozen veg|vegetable medley|veggies/, 'mixed_veg'],
  [/baby carrot/, 'baby_carrots'],
  [/carrot/, 'carrot'],
  [/kale|collard/, 'kale'],
  [/spinach|greens|chard/, 'leafy'],
  [/cabbage/, 'cabbage'],
  [/avocado/, (n) => /toast/.test(n) ? 'toast' : 'avocado'],
  [/guacamole|guac/, 'guac'],
  [/bell pepper|sweet pepper|\bpeppers?\b/, 'bell_pepper'],
  [/tomato/, 'tomato'],
  [/pickle/, (n) => /chips|jar/.test(n) ? 'pickles' : 'pickle'],
  [/cucumber/, 'cucumber'],
  [/zucchini/, 'zucchini'],
  [/celery/, 'celery'],
  [/onion/, 'onion'],
  [/mushroom/, 'mushroom'],
  [/\bpeas\b/, 'peas_bowl'],
  [/squash|pumpkin(?! seed)/, 'squash'],
  [/beet/, 'beet'],
  [/olive oil/, 'olive_oil'],
  [/olive/, 'olives'],

  // ---- beans and seeds
  [/black bean/, 'beans_black'],
  [/refried/, 'beans_refried'],
  [/pinto/, 'beans_pinto'],
  [/kidney|red bean/, 'beans_red'],
  [/baked bean|pork (&|and) beans/, 'beans_baked'],
  [/chickpea|garbanzo/, 'chickpeas'],
  [/hummus/, 'hummus'],
  [/lentil/, 'lentils'],
  [/beans/, 'beans_pinto'],
  [/sunflower seed/, 'seeds'],
  [/pumpkin seed|pepitas/, 'pumpkin_seeds'],
  [/chia/, 'chia'],
  [/flax|hemp seed/, 'flax'],
  [/seeds/, 'seeds'],

  // ---- nuts and spreads
  [/peanut butter|\bpb\b/, 'pb'],
  [/almond butter|cashew butter|nut butter|sunbutter/, 'almond_butter'],
  [/nutella|hazelnut spread/, 'nutella'],
  [/almond/, 'almond'],
  [/cashew/, 'cashew'],
  [/walnut|pecan/, 'walnut'],
  [/pistachio/, 'pistachios'],
  [/peanut/, 'peanuts'],
  [/\bnuts?\b|macadamia|hazelnut/, 'nuts'],
  [/honey mustard/, 'honey_mustard'],
  [/honey/, 'honey'],
  [/jam|jelly|preserves|marmalade/, (n) => /straw|rasp|cherry/.test(n) ? 'jam_red' : 'jam'],
  [/sugar|sweetener/, 'sugar'],

  // ---- sauces and oils
  [/ketchup/, 'ketchup'],
  [/mustard/, 'mustard'],
  [/bbq|barbecue/, 'bbq'],
  [/mayo|aioli/, 'mayo'],
  [/ranch/, 'ranch'],
  [/sriracha/, 'sriracha'],
  [/buffalo/, 'buffalo'],
  [/hot sauce|tabasco|frank'?s red/, 'hot_sauce'],
  [/soy sauce|tamari/, 'soy_sauce'],
  [/teriyaki/, 'teriyaki'],
  [/sweet chili/, 'sweet_chili'],
  [/chick-fil-a sauce|cane'?s sauce|polynesian|dipping sauce|special sauce/, 'honey_mustard'],
  [/caesar dressing|blue cheese|bleu cheese|thousand island/, 'dressing_white'],
  [/balsamic/, 'balsamic'],
  [/dressing|vinaigrette/, 'dressing'],
  [/pesto/, 'pesto'],
  [/gravy/, 'gravy'],
  [/tartar/, 'tartar'],
  [/tzatziki|raita/, 'tzatziki'],
  [/salsa|pico/, 'salsa'],
  [/coconut oil/, 'coconut_oil'],
  [/oil/, 'veg_oil'],
];

// Fallback by the food's category
const BY_CAT = {
  Protein: 'chicken', 'Shakes & Bars': 'shaker', Dairy: 'milk', Carbs: 'rice', Fruit: 'apple', Veggies: 'broccoli',
  'Fats & Sauces': 'nuts', Meals: 'meal_prep', 'Fast Food': 'takeout', Snacks: 'chips', Drinks: 'water',
};

// Last resort: guess from the macros (and whether it's a drink)
function byMacros(f) {
  const cal = Math.max(1, (+f.p || 0) * 4 + (+f.c || 0) * 4 + (+f.f || 0) * 9);
  const drink = /fl ?oz|\bml\b|bottle|\bcan\b|glass/.test(String(f.serving || '').toLowerCase());
  if (drink) return (+f.p || 0) >= 15 ? 'rtd_shake' : (+f.cal || 0) < 20 ? 'water' : 'juice_oj';
  if ((+f.p || 0) * 4 / cal >= 0.4) return 'chicken';
  if ((+f.f || 0) * 9 / cal >= 0.55) return 'nuts';
  if ((+f.c || 0) * 4 / cal >= 0.6) return (+f.fib || 0) >= 3 ? 'apple' : 'rice';
  return 'meal_prep';
}

// Restaurant names are matched apart from the item, so "Taco Bell Nachos" is nachos, not a taco
const CHAIN = /^(chick-fil-a|mcdonald'?s|chipotle|taco bell|wendy'?s|subway|panda express|burger king|popeyes|raising cane'?s|five guys|domino'?s|pizza hut|papa john'?s|little caesars|starbucks|dunkin'?|arby'?s|kfc|wingstop|shake shack|jimmy john'?s|jersey mike'?s|firehouse subs|dairy queen|cava|sonic|whataburger|in-n-out|culver'?s|zaxby'?s|bojangles|qdoba|panera|jack in the box)\s+/;

function match(n) {
  for (const [re, k] of RULES) {
    if (re.test(n)) return typeof k === 'function' ? k(n) : k;
  }
  return null;
}

const memo = new Map();
export function iconByName(name) {
  const n = String(name || '').toLowerCase().trim();
  if (!n) return null;
  if (memo.has(n)) return memo.get(n);
  let key;
  const ch = n.match(CHAIN);
  if (ch) {
    const rest = n.slice(ch[0].length);
    if (/subway|jimmy john|jersey mike|firehouse/.test(ch[1])) key = /cookie/.test(rest) ? 'cookie' : /chips/.test(rest) ? 'chips' : /bowl|salad/.test(rest) ? 'salad' : /wrap/.test(rest) ? 'wrap' : 'sub';
    else if (/chipotle|taco bell|qdoba/.test(ch[1]) && /^chips\b/.test(rest)) key = 'tortilla_chip';
    else key = match(rest) || match(n);
  } else key = match(n);
  if (key && !has(key)) key = null;
  memo.set(n, key);
  return key;
}

// The icon key for a food (or diary entry): what the AI picked, else matched from its name, category or macros
export function foodIcon(f) {
  if (!f) return 'meal_prep';
  if (f.ico && has(f.ico)) return f.ico;
  return iconByName(f.name) || (f.short && iconByName(f.short)) || (has(BY_CAT[f.cat]) ? BY_CAT[f.cat] : null) || byMacros(f);
}

const svgCache = {};
function svgFor(key) {
  if (svgCache[key]) return svgCache[key];
  const s = FOOD_ART[key];
  let rects = '';
  for (let y = 0; y < 12; y++) {
    let x = 0;
    while (x < 12) {
      const ch = s[y * 12 + x];
      if (ch === '.') { x++; continue; }
      let run = 1;
      while (x + run < 12 && s[y * 12 + x + run] === ch) run++;
      rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${FOOD_PAL[ch]}"/>`;
      x += run;
    }
  }
  return (svgCache[key] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" shape-rendering="crispEdges">${rects}</svg>`);
}

// <span class="f-ico"> with the food's pixel icon. size in CSS px (24 = each art pixel drawn 2x2).
export function foodIco(f, size) {
  const key = typeof f === 'string' ? (has(f) ? f : 'meal_prep') : foodIcon(f);
  const st = size && size !== 24 ? ` style="--fi:${size}px"` : '';
  return `<span class="f-ico" data-ico="${key}" aria-hidden="true"${st}>${pxImg(svgFor(key), { fill: true })}</span>`;
}

// For the AI scanner prompt: the icon names grouped loosely so the model can pick the closest one
export function iconListForPrompt() {
  return ICON_KEYS.join(', ');
}
