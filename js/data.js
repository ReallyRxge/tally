/* Exercise library and ready-made programs. */
/* name | primary | secondary (comma) | equipment | type
   types: wr weight+reps · bw bodyweight (+added)+reps · as assisted (help weight)+reps · r reps only
          t time · wt weight+time · wd weight+distance · dt distance+time */
const EX_RAW = `
Barbell bench press|Chest|Triceps,Front delts|Barbell|wr
Incline barbell bench press|Chest|Front delts,Triceps|Barbell|wr
Decline barbell bench press|Chest|Triceps|Barbell|wr
Close-grip bench press|Triceps|Chest,Front delts|Barbell|wr
Dumbbell bench press|Chest|Triceps,Front delts|Dumbbell|wr
Incline dumbbell press|Chest|Front delts,Triceps|Dumbbell|wr
Dumbbell fly|Chest||Dumbbell|wr
Machine chest press|Chest|Triceps,Front delts|Machine|wr
Incline machine press|Chest|Front delts,Triceps|Machine|wr
Smith machine bench press|Chest|Triceps,Front delts|Smith machine|wr
Incline Smith machine press|Chest|Front delts,Triceps|Smith machine|wr
Pec deck|Chest||Machine|wr
Cable fly|Chest||Cable|wr
Low-to-high cable fly|Chest|Front delts|Cable|wr
Push-up|Chest|Triceps,Front delts|Bodyweight|bw
Chest dip|Chest|Triceps,Front delts|Bodyweight|bw
Overhead press|Front delts|Triceps,Side delts|Barbell|wr
Push press|Front delts|Triceps,Quads|Barbell|wr
Seated dumbbell shoulder press|Front delts|Triceps,Side delts|Dumbbell|wr
Arnold press|Front delts|Side delts,Triceps|Dumbbell|wr
Machine shoulder press|Front delts|Triceps,Side delts|Machine|wr
Smith machine shoulder press|Front delts|Triceps,Side delts|Smith machine|wr
Dumbbell lateral raise|Side delts||Dumbbell|wr
Cable lateral raise|Side delts||Cable|wr
Machine lateral raise|Side delts||Machine|wr
Upright row|Side delts|Traps|Barbell|wr
Front raise|Front delts||Dumbbell|wr
Reverse pec deck|Rear delts||Machine|wr
Dumbbell rear delt fly|Rear delts||Dumbbell|wr
Cable rear delt fly|Rear delts||Cable|wr
Face pull|Rear delts|Traps|Cable|wr
Rope pushdown|Triceps||Cable|wr
Bar pushdown|Triceps||Cable|wr
Overhead cable triceps extension|Triceps||Cable|wr
Dumbbell overhead triceps extension|Triceps||Dumbbell|wr
Skull crusher|Triceps||EZ bar|wr
Triceps dip|Triceps|Chest|Bodyweight|bw
Triceps kickback|Triceps||Dumbbell|wr
Deadlift|Lower back|Glutes,Hamstrings,Traps|Barbell|wr
Rack pull|Lower back|Traps,Glutes|Barbell|wr
Barbell row|Upper back|Lats,Biceps|Barbell|wr
Pendlay row|Upper back|Lats,Biceps|Barbell|wr
T-bar row|Upper back|Lats,Biceps|Machine|wr
Chest-supported row|Upper back|Lats,Biceps|Machine|wr
Chest-supported dumbbell row|Upper back|Lats,Biceps|Dumbbell|wr
One-arm dumbbell row|Lats|Upper back,Biceps|Dumbbell|wr
Seated cable row|Upper back|Lats,Biceps|Cable|wr
Machine row|Upper back|Lats,Biceps|Machine|wr
Pull-up|Lats|Biceps,Upper back|Bodyweight|bw
Chin-up|Lats|Biceps|Bodyweight|bw
Assisted pull-up|Lats|Biceps,Upper back|Machine|as
Assisted dip|Chest|Triceps|Machine|as
Lat pulldown|Lats|Biceps,Upper back|Cable|wr
Close-grip lat pulldown|Lats|Biceps|Cable|wr
Single-arm lat pulldown|Lats|Biceps|Cable|wr
Straight-arm pulldown|Lats||Cable|wr
Barbell shrug|Traps||Barbell|wr
Dumbbell shrug|Traps||Dumbbell|wr
Back extension|Lower back|Glutes,Hamstrings|Bodyweight|bw
Good morning|Hamstrings|Lower back,Glutes|Barbell|wr
Barbell curl|Biceps|Forearms|Barbell|wr
EZ-bar curl|Biceps|Forearms|EZ bar|wr
Dumbbell curl|Biceps|Forearms|Dumbbell|wr
Incline dumbbell curl|Biceps||Dumbbell|wr
Hammer curl|Biceps|Forearms|Dumbbell|wr
Preacher curl|Biceps||EZ bar|wr
Machine preacher curl|Biceps||Machine|wr
Cable curl|Biceps||Cable|wr
Bayesian cable curl|Biceps||Cable|wr
Concentration curl|Biceps||Dumbbell|wr
Reverse curl|Forearms|Biceps|EZ bar|wr
Wrist curl|Forearms||Dumbbell|wr
Back squat|Quads|Glutes,Lower back|Barbell|wr
Front squat|Quads|Glutes|Barbell|wr
Smith machine squat|Quads|Glutes|Smith machine|wr
Hack squat|Quads|Glutes|Machine|wr
Pendulum squat|Quads|Glutes|Machine|wr
Goblet squat|Quads|Glutes|Dumbbell|wr
Leg press|Quads|Glutes|Machine|wr
Leg extension|Quads||Machine|wr
Bulgarian split squat|Quads|Glutes|Dumbbell|wr
Walking lunge|Quads|Glutes,Hamstrings|Dumbbell|wr
Reverse lunge|Glutes|Quads|Dumbbell|wr
Step-up|Quads|Glutes|Dumbbell|wr
Romanian deadlift|Hamstrings|Glutes,Lower back|Barbell|wr
Dumbbell Romanian deadlift|Hamstrings|Glutes,Lower back|Dumbbell|wr
Stiff-leg deadlift|Hamstrings|Glutes,Lower back|Barbell|wr
Sumo deadlift|Glutes|Quads,Hamstrings,Lower back|Barbell|wr
Trap-bar deadlift|Quads|Glutes,Hamstrings,Lower back|Barbell|wr
Lying leg curl|Hamstrings||Machine|wr
Seated leg curl|Hamstrings||Machine|wr
Nordic curl|Hamstrings||Bodyweight|bw
Hip thrust|Glutes|Hamstrings|Barbell|wr
Glute bridge|Glutes|Hamstrings|Barbell|wr
Machine hip thrust|Glutes|Hamstrings|Machine|wr
Cable glute kickback|Glutes||Cable|wr
Cable pull-through|Glutes|Hamstrings|Cable|wr
Hip abduction machine|Glutes||Machine|wr
Hip adduction machine|Adductors||Machine|wr
Standing calf raise|Calves||Machine|wr
Seated calf raise|Calves||Machine|wr
Leg press calf raise|Calves||Machine|wr
Cable crunch|Abs||Cable|wr
Machine crunch|Abs||Machine|wr
Crunch|Abs||Bodyweight|bw
Sit-up|Abs||Bodyweight|bw
Hanging leg raise|Abs|Forearms|Bodyweight|bw
Captain's chair knee raise|Abs||Bodyweight|bw
Ab wheel rollout|Abs|Lats|Bodyweight|bw
Russian twist|Abs||Bodyweight|wr
Cable woodchop|Abs||Cable|wr
Pallof press|Abs||Cable|wr
Plank|Abs||Bodyweight|t
Side plank|Abs||Bodyweight|t
Weighted plank|Abs||Bodyweight|wt
Dead hang|Forearms|Lats|Bodyweight|t
Farmer's walk|Forearms|Traps,Abs|Dumbbell|wd
Sled push|Quads|Glutes,Calves|Machine|wd
Kettlebell swing|Glutes|Hamstrings|Kettlebell|wr
Clean and press|Front delts|Quads,Glutes,Traps|Barbell|wr
Power clean|Quads|Traps,Glutes,Hamstrings|Barbell|wr
Burpee|Cardio|Chest,Quads|Bodyweight|r
Box jump|Quads|Calves|Bodyweight|r
Treadmill|Cardio||Cardio|dt
Outdoor run|Cardio||Cardio|dt
Incline walk|Cardio||Cardio|dt
Stationary bike|Cardio||Cardio|dt
Rowing machine|Cardio|Upper back|Cardio|dt
Elliptical|Cardio||Cardio|dt
Stair climber|Cardio|Glutes|Cardio|t
Skipping rope|Cardio|Calves|Cardio|t`;
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const EXERCISES = EX_RAW.trim().split('\n').map(l => {
  const [name, m, sec, eq, type] = l.split('|');
  return { id: slug(name), name, m, sec: sec ? sec.split(',') : [], eq, type };
});
const MUSCLES = ['Chest', 'Front delts', 'Side delts', 'Rear delts', 'Triceps', 'Biceps', 'Forearms', 'Lats', 'Upper back', 'Traps', 'Lower back', 'Abs', 'Quads', 'Hamstrings', 'Glutes', 'Adductors', 'Calves', 'Cardio'];
const EQUIPMENT = ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Smith machine', 'EZ bar', 'Kettlebell', 'Bodyweight', 'Cardio', 'Other'];
const TYPES = {
  wr: { label: 'Weight and reps', f: ['w', 'r'] }, bw: { label: 'Bodyweight and reps', f: ['w', 'r'] },
  as: { label: 'Assisted bodyweight', f: ['w', 'r'] }, r: { label: 'Reps only', f: ['r'] },
  t: { label: 'Time', f: ['s'] }, wt: { label: 'Weight and time', f: ['w', 's'] },
  wd: { label: 'Weight and distance', f: ['w', 'd'] }, dt: { label: 'Distance and time', f: ['d', 's'] },
};
/* Day line: exercise | sets | reps | rest seconds | superset letter */
const D = (name, kind, txt) => ({ name, kind, items: txt.trim().split('\n').map(l => {
  const [n, sets, reps, rest, ss] = l.trim().split('|');
  return { ex: slug(n), n: +sets, reps, rest: +rest, ss: ss || '' };
}) });
const PROGRAMS = [
  { id: 'ppl6', name: 'Push pull legs', days: 6, mins: 65, level: 'Best if you like training most days',
    blurb: 'Six sessions, every muscle trained twice. The first round is heavier, the second is lighter with more reps. Rest on day seven, or whenever you need it: the plan waits for you.',
    list: [
      D('Push A', 'push', `Barbell bench press|4|5-8|180
        Seated dumbbell shoulder press|3|8-10|120
        Incline dumbbell press|3|8-12|120
        Dumbbell lateral raise|4|12-20|75|A
        Rope pushdown|4|10-15|75|A
        Overhead cable triceps extension|2|10-15|75`),
      D('Pull A', 'pull', `Barbell row|4|6-8|150
        Lat pulldown|3|8-12|120
        Seated cable row|3|8-12|120
        Face pull|3|12-20|75|A
        EZ-bar curl|3|8-12|75|A
        Hammer curl|2|10-15|75`),
      D('Legs A', 'legs', `Back squat|4|5-8|180
        Romanian deadlift|3|8-10|150
        Leg press|3|10-15|120
        Lying leg curl|3|10-15|90
        Standing calf raise|4|10-15|60|A
        Cable crunch|3|10-15|60|A`),
      D('Push B', 'push', `Overhead press|4|6-10|150
        Incline machine press|3|8-12|120
        Cable fly|3|12-15|90
        Cable lateral raise|4|12-20|75|A
        Skull crusher|3|10-12|75|A
        Triceps dip|2|8-15|90`),
      D('Pull B', 'pull', `Pull-up|4|6-10|150
        Chest-supported row|3|8-12|120
        One-arm dumbbell row|3|10-12|90
        Reverse pec deck|3|12-20|75|A
        Incline dumbbell curl|3|10-12|75|A
        Dumbbell shrug|2|10-15|75`),
      D('Legs B', 'legs', `Hack squat|4|8-12|150
        Hip thrust|3|8-12|120
        Bulgarian split squat|3|8-12|90
        Leg extension|3|12-15|75|A
        Seated leg curl|3|10-15|75|A
        Seated calf raise|4|12-20|60|B
        Hanging leg raise|3|8-15|60|B`)] },
  { id: 'ul4', name: 'Upper lower', days: 4, mins: 70, level: 'Best balance of results and recovery',
    blurb: 'Four sessions that still train everything twice a week. Easier to recover from in a calorie deficit. Two on, one off, two on works well.',
    list: [
      D('Upper A', 'upper', `Barbell bench press|4|5-8|180
        Barbell row|4|6-8|150
        Seated dumbbell shoulder press|3|8-10|120
        Lat pulldown|3|8-12|120
        Dumbbell lateral raise|3|12-20|60
        EZ-bar curl|3|8-12|75|A
        Rope pushdown|3|10-15|75|A`),
      D('Lower A', 'lower', `Back squat|4|5-8|180
        Romanian deadlift|3|8-10|150
        Leg press|3|10-15|120
        Seated leg curl|3|10-15|90
        Standing calf raise|4|10-15|60|A
        Cable crunch|3|10-15|60|A`),
      D('Upper B', 'upper', `Incline dumbbell press|4|8-12|120
        Pull-up|4|6-10|150
        Seated cable row|3|8-12|120
        Cable fly|3|12-15|75
        Cable lateral raise|3|12-20|60|A
        Reverse pec deck|3|12-20|60|A
        Incline dumbbell curl|3|10-12|75|B
        Overhead cable triceps extension|3|10-15|75|B`),
      D('Lower B', 'lower', `Trap-bar deadlift|3|5-8|180
        Hack squat|3|8-12|150
        Hip thrust|3|8-12|120
        Leg extension|3|12-15|75|A
        Lying leg curl|3|10-15|75|A
        Seated calf raise|4|12-20|60|B
        Hanging leg raise|3|8-15|60|B`)] },
  { id: 'ppul5', name: 'Push pull legs + upper lower', days: 5, mins: 65, level: 'Halfway house',
    blurb: 'One round of push, pull and legs, then an upper and a lower day. Everything twice a week, with two rest days.',
    list: [['ppl6', 0], ['ppl6', 1], ['ppl6', 2], ['ul4', 2], ['ul4', 3]] },
  { id: 'fb3', name: 'Full body', days: 3, mins: 60, level: 'Best for starting out or a busy week',
    blurb: 'Three full-body sessions with a rest day between each. Every muscle trained two or three times a week.',
    list: [
      D('Full body A', 'full', `Back squat|3|5-8|180
        Barbell bench press|3|5-8|180
        Seated cable row|3|8-12|120
        Lying leg curl|3|10-15|75|A
        Dumbbell lateral raise|3|12-20|75|A
        Plank|3|30-60s|60`),
      D('Full body B', 'full', `Romanian deadlift|3|6-10|150
        Overhead press|3|6-10|150
        Lat pulldown|3|8-12|120
        Leg press|3|10-15|120
        EZ-bar curl|3|8-12|75|A
        Rope pushdown|3|10-15|75|A`),
      D('Full body C', 'full', `Leg press|3|8-12|150
        Incline dumbbell press|3|8-12|120
        Chest-supported row|3|8-12|120
        Hip thrust|3|8-12|120
        Reverse pec deck|3|12-20|60|A
        Standing calf raise|3|10-15|60|A`)] },
];
PROGRAMS[2].list = PROGRAMS[2].list.map(([p, i]) => { const d = PROGRAMS.find(x => x.id === p).list[i]; return { ...d, name: d.name.replace(/ [AB]$/, '') }; });

/* Everyday foods with friendly names and portion sizes. Per 100 g:
   name|kcal|protein|carbs|fat|sat|sugar|fibre|salt|portion g|portion name. Standard reference values, rounded. */
const STAPLES_RAW = `
Chicken breast, cooked|165|31|0|3.6|1|0|0|0.19|150|breast
Chicken breast, raw|120|22.5|0|2.6|0.6|0|0|0.11|170|breast
Chicken thigh, skinless, cooked|179|24.8|0|8.2|2.3|0|0|0.27|100|thigh
Turkey breast, cooked|147|30|0|2.1|0.6|0|0|0.25|120|serving
Beef mince 5% fat, raw|124|21.4|0|5|2.3|0|0|0.17|125|serving
Beef mince 12% fat, raw|176|20|0|10.7|4.3|0|0|0.17|125|serving
Sirloin steak, cooked|183|29|0|7.1|2.7|0|0|0.15|200|steak
Pork loin chop, cooked|206|29|0|9.4|3.3|0|0|0.15|150|chop
Bacon back, grilled|215|29|0|11|4.2|0|0|2.8|25|rasher
Ham, sliced|113|19|1.5|3.5|1.2|1|0|2|30|slice
Salmon fillet, cooked|206|22|0|12.4|2.5|0|0|0.15|130|fillet
Cod, cooked|105|22.8|0|0.9|0.2|0|0|0.2|140|fillet
Tuna in spring water, drained|113|25|0|1|0.3|0|0|0.8|110|tin
Prawns, cooked|99|24|0.2|0.3|0.1|0|0|0.6|100|serving
Egg, whole|143|12.6|0.7|9.5|3.1|0.4|0|0.36|58|egg
Egg white|52|10.9|0.7|0.2|0|0.7|0|0.42|33|white
Tofu, firm|144|17.3|2.8|8.7|1.3|0.6|2.3|0.03|100|serving
Whey protein powder|390|78|7|5|3|5|0|0.5|30|scoop
Milk, semi-skimmed|50|3.6|4.8|1.8|1.1|4.8|0|0.11|200|glass
Milk, whole|64|3.4|4.7|3.6|2.3|4.7|0|0.11|200|glass
Milk, skimmed|35|3.5|5|0.1|0.1|5|0|0.11|200|glass
Greek yoghurt, 0% fat|57|10.3|3.6|0.2|0.1|3.2|0|0.1|170|pot
Greek yoghurt, full fat|97|9|3.9|5|3.2|3.9|0|0.1|170|pot
Cottage cheese|98|11.1|3.4|4.3|1.7|2.7|0|0.7|100|serving
Cheddar cheese|416|25.4|0.1|34.9|21.7|0.1|0|1.8|30|slice
Mozzarella|280|22|2.2|20|12|1|0|1|30|serving
Butter|744|0.6|0.6|82|52|0.6|0|1.5|10|knob
White rice, cooked|130|2.7|28.2|0.3|0.1|0.1|0.4|0|180|serving
White rice, dry|365|7.1|80|0.7|0.2|0.1|1.3|0|65|serving
Brown rice, cooked|112|2.3|23.5|0.8|0.2|0.4|1.8|0|180|serving
Basmati rice, dry|354|8.5|78|0.8|0.2|0.2|1.2|0|65|serving
Pasta, cooked|158|5.8|30.9|0.9|0.2|0.6|1.8|0|200|serving
Pasta, dry|371|13|74.7|1.5|0.3|2.7|3.2|0.02|75|serving
Porridge oats, dry|379|13.2|67.7|6.5|1.1|1|10.1|0|40|serving
Bread, white|265|9|49|3.2|0.7|5|2.7|1.1|40|slice
Bread, wholemeal|247|13|41|3.4|0.7|6|7|1.1|40|slice
Bagel, plain|275|10.5|53|1.6|0.4|6|2.3|1.1|90|bagel
Tortilla wrap|312|8.2|51|8|3|3|3.5|1.6|62|wrap
Rice cake|387|8.2|81.5|2.8|0.6|0.9|4.2|0.1|8|cake
Potato, boiled|87|1.9|20.1|0.1|0|0.9|1.8|0|200|serving
Potato, baked with skin|93|2.5|21.2|0.1|0|1.2|2.2|0.03|200|potato
Sweet potato, baked|90|2|20.7|0.2|0|6.5|3.3|0.09|180|potato
Oven chips, cooked|162|2.5|27|5|0.6|0.5|2.6|0.2|165|serving
Couscous, cooked|112|3.8|23.2|0.2|0|0.1|1.4|0|150|serving
Quinoa, cooked|120|4.4|21.3|1.9|0.2|0.9|2.8|0|150|serving
Baked beans|81|4.8|13|0.4|0.1|4.7|3.9|0.6|200|half tin
Kidney beans, tinned|105|7.5|16|0.6|0.1|1|6.5|0.6|120|half tin
Chickpeas, tinned|128|7.7|16.1|2.6|0.3|0.4|5.4|0.5|120|half tin
Lentils, cooked|116|9|20.1|0.4|0.1|1.8|7.9|0|150|serving
Hummus|237|7.8|15|17.8|2.6|0.6|5.5|1|50|serving
Banana|89|1.1|22.8|0.3|0.1|12.2|2.6|0|118|banana
Apple|52|0.3|13.8|0.2|0|10.4|2.4|0|180|apple
Orange|47|0.9|11.8|0.1|0|9.4|2.4|0|140|orange
Strawberries|32|0.7|7.7|0.3|0|4.9|2|0|100|serving
Blueberries|57|0.7|14.5|0.3|0|10|2.4|0|80|serving
Grapes|69|0.7|18.1|0.2|0.1|15.5|0.9|0|80|handful
Avocado|160|2|8.5|14.7|2.1|0.7|6.7|0.02|100|half
Broccoli, cooked|35|2.4|7.2|0.4|0.1|1.4|3.3|0.1|80|serving
Spinach, raw|23|2.9|3.6|0.4|0.1|0.4|2.2|0.2|30|handful
Carrots, raw|41|0.9|9.6|0.2|0|4.7|2.8|0.17|80|carrot
Peas, cooked|84|5.4|15.6|0.2|0|5.9|5.5|0|80|serving
Tomato|18|0.9|3.9|0.2|0|2.6|1.2|0.01|85|tomato
Cucumber|15|0.7|3.6|0.1|0|1.7|0.5|0|80|serving
Red pepper|31|1|6|0.3|0|4.2|2.1|0.01|160|pepper
Onion|40|1.1|9.3|0.1|0|4.2|1.7|0.01|110|onion
Mushrooms|22|3.1|3.3|0.3|0.1|2|1|0.01|80|serving
Green beans, cooked|35|1.9|7.9|0.3|0.1|3.6|3.2|0|80|serving
Olive oil|884|0|0|100|13.8|0|0|0|14|tbsp
Peanut butter|597|25|13|51|8|6|6|0.8|15|tbsp
Almonds|579|21.2|21.6|49.9|3.8|4.4|12.5|0|30|handful
Cashews|553|18.2|30.2|43.9|7.8|5.9|3.3|0.03|30|handful
Honey|304|0.3|82.4|0|0|82.1|0.2|0.01|21|tbsp
Jam|250|0.4|62|0.1|0|60|1|0.05|15|tbsp
Sugar, white|387|0|100|0|0|100|0|0|4|tsp
Mayonnaise|680|1|0.6|75|6|0.5|0|1.5|15|tbsp
Ketchup|101|1|27.4|0.1|0|21.3|0.3|2.3|15|tbsp
Dark chocolate 70%|598|7.8|45.9|42.6|24.5|24|10.9|0.05|20|squares
Milk chocolate|535|7.7|59.4|29.7|18.5|51.5|3.4|0.2|25|squares
Orange juice|45|0.7|10.4|0.2|0|8.4|0.2|0|200|glass
Cola|42|0|10.6|0|0|10.6|0|0|330|can
Diet cola|0.4|0|0|0|0|0|0|0.02|330|can
Coffee, black|1|0.1|0|0|0|0|0|0|250|mug
Tea, black|1|0|0.3|0|0|0|0|0|250|mug
Beer, lager 4%|34|0.3|2.6|0|0|0.2|0|0.01|568|pint
Wine, red|85|0.1|2.6|0|0|0.6|0|0.01|175|glass`;
const FKEYS = ['k', 'p', 'c', 'f', 'sa', 'su', 'fi', 'sl'];
const STAPLES = STAPLES_RAW.trim().split('\n').map(l => {
  const a = l.split('|'), o = { n: a[0] };
  FKEYS.forEach((k, i) => o[k] = +a[i + 1]);
  o.sg = +a[9]; o.sn = a[10]; o.src = 'staple'; return o;
});
if (typeof module !== 'undefined') module.exports = { EXERCISES, MUSCLES, TYPES, PROGRAMS, STAPLES, FKEYS, slug };
