#!/usr/bin/env python3
"""Build js/meals.js: exact supermarket products and the meals made from them.
Nutrition per 100 g is copied from data/uk (Open Food Facts, ODbL). Run from the repo root: python3 tools/build_meals.py"""
import csv, json, glob

# role: aisle, then per shop (a Aldi, t Tesco, s Sainsbury's): (barcode, name on the shelf, brand, [grams in one, what one is, scale, note])
P = {
 'egg': ('Eggs and fish', dict(a=('4088600170633','Large Free Range Eggs','Merevale',57,'egg'), t=('5051140150457','Large Free Range Eggs','Tesco',57,'egg'), s=('1298550','Large Free Range Eggs',"Sainsbury's",57,'egg'))),
 'white': ('Eggs and fish', dict(t=('5060150940002','Liquid Egg Whites 500g','Two Chicks'), s=('5060150940002','Liquid Egg Whites 500g','Two Chicks'))),
 'smoked': ('Eggs and fish', dict(a=('5057780013305','Scottish Smoked Salmon Slices','The Fishmonger'), t=('5051007151719','Smoked Salmon Slices','Tesco'), s=('508209','Smoked Salmon',"Sainsbury's"))),
 'tuna': ('Tins and jars', dict(a=('4088600407401','Tuna Chunks in Spring Water 145g','The Fishmonger',102,'tin, drained'), t=('3346686','Tuna Chunks in Spring Water 145g','Tesco',102,'tin, drained'), s=('1135602','Tuna Chunks in Spring Water 145g',"Sainsbury's",102,'tin, drained'))),
 'salmon': ('Eggs and fish', dict(a=('4061462190308','Salmon Fillets','Aldi',104,'fillet'), t=('5059697713811','Finest Scottish Salmon Fillets','Tesco',120,'fillet'), s=('508223','Skinless Scottish Salmon Fillets',"Sainsbury's",120,'fillet'))),
 'cod': ('Eggs and fish', dict(a=('4061466762112','Cod Fillets','The Fishmonger'), t=('5057008059573','2 Boneless Cod Fillets','Tesco'), s=('497701','Skinless & Boneless Cod Fillets',"Sainsbury's"))),
 # Ready-made snacks. Milk protein, whey and soya are fine here. Nothing with gelatine or collagen: that rules out Grenade and Aldi's own protein bars.
 'shake': ('Protein snacks', dict(a=('5000316000850','Chocolate Protein Shake 330ml','Pro Mlk',330,'carton'), t=('5000316001550','Chocolate Protein Shake 330ml','Pro Mlk',330,'carton'), s=('5000316001550','Chocolate Protein Shake 330ml','Pro Mlk',330,'carton'))),
 'berryshake': ('Protein snacks', dict(a=('5000316000867','Strawberry Protein Shake 330ml','Pro Mlk',330,'carton'))),
 'plant': ('Protein snacks', dict(t=('5060925295412','Huel Lite Chocolate 500ml','Huel',500,'bottle'), s=('5060925295375','Huel Lite Banana 500ml','Huel',500,'bottle'))),
 'bar': ('Protein snacks', dict(t=('5060501564604','Plant-Based Protein Bar, Cookie Dough 50g','Misfits',50,'bar'), s=('5060925293302','Complete Nutrition Bar, Peanut Caramel 55g','Huel',55,'bar'))),
 'balls': ('Protein snacks', dict(a=('8061356806335','Cocoa & Raspberry Protein Balls','Harvest Morn',45,'pack'))),
 # Halal: only chicken sold as halal. Aldi sells none that is certified, so its chicken meals become fish or eggs below.
 'chicken': ('Halal chicken', dict(t=('5016901002710','Halal Chicken Breast Fillets 1kg, frozen','Shazans'), s=('5056191600012','Halal Chicken Breast Fillets','Tariq Halal'))),
 'bread': ('Bread', dict(a=('4088600251615','Wholemeal Medium Sliced 800g','Village Bakery',40,'slice'), t=('283519002004','Brown Sourdough Bloomer 400g','Tesco',50,'slice'), s=('5063334012236','Taste the Difference Sourdough White Loaf',"Sainsbury's",50,'slice'))),
 'wrap': ('Bread', dict(a=('4088600111209','8 Wholemeal Tortilla Wraps','Village Bakery',62,'wrap'), t=('5057967342082','8 Wholemeal Tortilla Wraps','Tesco',61,'wrap'), s=('487610','8 Plain Tortilla Wraps','Stamford Street Co.',62,'wrap'))),
 'oats': ('Cupboard', dict(a=('4088600021096','Porridge Oats 1kg','Everyday Essentials'), t=('5000119095909','Scottish Porridge Oats 500g','Tesco'), s=('358156','Scottish Porridge Oats 1kg',"Sainsbury's"))),
 'oatmilk': ('Cupboard', dict(a=('4061462343483','Oat Drink No Added Sugar 1L','Acti Leaf'), t=('5057753940317','Oat Drink 1L','Tesco'), s=('5063334012250','Oat Drink 1L',"Sainsbury's"))),
 'rice': ('Cupboard', dict(a=('4088600392509','Classic Basmati Rice 1kg','Worldwide Foods',0,'',1,'cooked weight'), t=('5000119644435','Basmati Rice','Tesco',0,'',1,'cooked weight'), s=('5063334013301','Basmati White Rice 1kg',"Sainsbury's",0,'',1,'cooked weight'))),
 'pasta': ('Cupboard', dict(a=('4088600233765','Penne','Everyday Essentials',0,'',1,'cooked weight'), t=('5000119319821','Penne 500g','Tesco',0,'',1,'cooked weight'), s=('1278460','Penne Pasta',"Sainsbury's",0,'',1,'cooked weight'))),
 'noodles': ('Cupboard', dict(a=('4088600461243','Ready to Wok Rice Noodles 300g','Aldi'), t=('3264768','Rice Noodles 300g','Tesco'), s=('322782','Rice Noodles 250g',"Sainsbury's",0,'',1,'cooked weight'))),
 'spud': ('Fruit and veg', dict(a=('4088600188669','British Baking Potatoes',"Nature's Pick",0,'',1,'baked weight'), t=('3314463','Baking Potatoes, 4 pack','Tesco',0,'',1,'baked weight'), s=('1252415','Baking Potatoes, 4 pack',"Sainsbury's",0,'',1,'baked weight'))),
 'baby': ('Fruit and veg', dict(a=('4088600188720','British Baby New Potatoes 1kg','Aldi'), t=('3248546','Baby Potatoes','Tesco'), s=('536608','British Baby Potatoes 1kg',"Sainsbury's"))),
 'sweet': ('Fruit and veg', dict(a=('4088600193021','Sweet Potatoes 1kg','Aldi'), t=('3314500','Sweet Potatoes 1kg','Tesco'), s=('1191417','Sweet Potatoes',"Sainsbury's"))),
 'broccoli': ('Fruit and veg', dict(a=('4061459794304','Broccoli Florets','Aldi'), t=('241431001000','Broccoli Florets','Tesco'), s=('1851120','Broccoli',"Sainsbury's"))),
 'spinach': ('Fruit and veg', dict(a=('4088600443911','Leaf Spinach, frozen','Four Seasons'), t=('3328613','Baby Spinach 220g','Tesco'), s=('456524','Whole Leaf Spinach, frozen',"Sainsbury's"))),
 'salad': ('Fruit and veg', dict(a=('4088600524146','Mixed Leaf Salad',"Nature's Pick"), t=('3280546','British Mixed Leaf Salad','Tesco'), s=('414548','British Baby Leaf Salad',"Sainsbury's"))),
 'peppers': ('Fruit and veg', dict(a=('4088600354934','Wonky Mixed Peppers','Aldi'), t=('5031021130501','Sliced Mixed Peppers','Tesco'), s=('223362','Sweet Peppers, 3 pack',"Sainsbury's"))),
 'banana': ('Fruit and veg', dict(a=('4088600161143','Bananas',"Nature's Pick",100,'banana'), t=('10001882','Ripen at Home Bananas','Tesco',100,'banana'), s=('343510','Fairtrade Bananas',"Sainsbury's",100,'banana'))),
 'peas': ('Frozen', dict(a=('4088600221267','Garden Peas 900g','Four Seasons'), t=('5031021614711','Garden Peas','Tesco'), s=('1169447','Garden Peas 920g',"Sainsbury's"))),
 'beans': ('Frozen', dict(a=('4061459794267','Whole Green Beans','Four Seasons'), t=('5053526969837','Fine Whole Green Beans','Tesco'), s=('5063334027988','Whole Green Beans',"Sainsbury's"))),
 'berries': ('Frozen', dict(a=('4061462269455','Summer Fruits 500g','Four Seasons'), t=('5051008653618','Summer Fruits Mix','Tesco'), s=('263221','Frozen Summer Fruits',"Sainsbury's"))),
 'corn': ('Tins and jars', dict(a=('4088600547619','Supersweet Sweetcorn','Four Seasons'), t=('5050179136500','Sweetcorn in Water 200g','Tesco'), s=('514002','Supersweet Sweetcorn',"Sainsbury's"))),
 'kidney': ('Tins and jars', dict(a=('4088600316512','Red Kidney Beans in Water 400g','Four Seasons'), t=('5051790623363','Red Kidney Beans in Water 400g','Tesco'), s=('1162615','Red Kidney Beans in Water 400g',"Sainsbury's"))),
 'toms': ('Tins and jars', dict(a=('4088600478425','Chopped Tomatoes 400g','Cucina'), t=('5000436541431','Italian Chopped Tomatoes','Tesco'), s=('315845','Italian Chopped Tomatoes',"Sainsbury's"))),
 'coco': ('Tins and jars', dict(a=('4088600365077','Reduced Fat Coconut Milk 400ml','Aldi'), t=('5054269746730','Light Coconut Milk 400ml','Tesco'), s=('159425','Lighter Coconut Milk 400ml',"Sainsbury's"))),
 'thai': ('Tins and jars', dict(a=('4061462488528','Thai Red Curry Paste','Aldi'), t=('5057545735527','Red Thai Curry Paste','Tesco'), s=('1850277','Thai Inspired Red Curry Paste',"Sainsbury's"))),
 'chilli': ('Tins and jars', dict(t=('5054269746952','Sweet Chilli Sauce','Tesco'), s=('163019','Sweet Chilli Sauce',"Sainsbury's"))),
 'mayo': ('Tins and jars', dict(a=('4088600249513','Light Mayonnaise','Bramwells'), t=('5057753937904','Light Mayonnaise 450ml','Tesco'), s=('1239423','Light Mayonnaise',"Sainsbury's"))),
 'oil': ('Cupboard', dict(a=('4088600516431','Extra Virgin Olive Oil','Specially Selected'), t=('5000119511027','Olive Oil 1L','Tesco'), s=('387309','Light in Colour Olive Oil',"Sainsbury's"))),
}
# id, name, ingredients (role*count or role:grams), method. {shop: ...} swaps the ingredients at one shop.
M = [
 [('b1','Smoked salmon and scrambled eggs','egg*2 smoked:50 bread*1 spinach:50','Wilt the spinach and set it aside. Scramble the eggs gently in a non-stick pan, take them off while still soft, then pile everything on the toast.'),
  ('b2','High-protein berry porridge','oats:45 oatmilk:200 white:180 berries:80','Simmer the oats in the oat drink with a splash of water for 4 minutes. Turn the heat low, stir in the egg whites and keep stirring for 2 minutes until thick. They add no egg taste. Top with the berries.',{'a':('Berry porridge with boiled eggs','oats:40 oatmilk:150 berries:80 egg*2','Simmer the oats in the oat drink with a splash of water for 5 minutes and top with the berries. Boil the eggs for 7 minutes and have them on the side.')}),
  ('b3','Halal chicken and pepper omelette','egg*2 chicken:90 peppers:80 spinach:40 bread*1','Dice the chicken small and fry for 6 to 8 minutes until cooked through. Soften the peppers with it, add the spinach, then pour over the beaten eggs. Cook until just set and serve with the toast.',{'a':('Smoked salmon and pepper omelette','egg*2 smoked:60 peppers:80 spinach:40 bread*1','Soften the peppers for 3 minutes and add the spinach. Pour over the beaten eggs, cook until just set, then fold in the salmon and serve with the toast.')}),
  ('b4','Halal chicken and egg breakfast wrap','egg*2 chicken:70 spinach:40 wrap*1','Use chicken cooked the night before. Scramble the eggs with the spinach, warm the wrap for 10 seconds, then fill with the eggs and hot chicken and roll it up.',{'a':('Egg, spinach and tuna breakfast wrap','egg*2 tuna*1 spinach:40 wrap*1','Scramble the eggs with the spinach, stir in the drained tuna to warm it, then fill the wrap and roll it up.')})],
 [('l1','Tuna and sweetcorn jacket potato','spud:200 tuna*1 corn:50 mayo:20 salad:50','Microwave the potato for 8 to 10 minutes, then crisp it in a hot oven or air fryer. Mix the drained tuna, sweetcorn and mayo, and serve with the salad.'),
  ('l2','Loaded halal chicken salad wrap','wrap*1 chicken:160 peppers:60 salad:40 mayo:20','Season the chicken with paprika and garlic and cook at 200°C for 22 minutes, then slice. Spread the mayo on the wrap, add the chicken, sliced peppers and salad, and roll it tightly. Keeps in the fridge for a day.',{'a':('Paprika cod wrap','wrap*1 cod:190 peppers:60 salad:40 mayo:20','Rub the cod with paprika and garlic and bake at 200°C for 12 minutes. Spread the mayo on the wrap, flake in the cod, add the peppers and salad, and roll it up.')}),
  ('l3','Sweet chilli cod noodles','cod:200 noodles:150 peppers:120 beans:60 chilli:25 oil:5','Bake the cod at 200°C for 12 minutes. Stir-fry the peppers and beans in the oil for 4 minutes, add the noodles and sauce for a minute, then flake the cod over. There is no soy sauce in this one.',{'a':('Garlic and lime cod noodles','cod:200 noodles:160 peppers:120 beans:60 oil:8','Bake the cod at 200°C for 12 minutes. Stir-fry the peppers, beans, garlic and a little fresh chilli in the oil for 4 minutes, add the noodles and lime juice, then flake the cod over.')}),
  ('l4','Halal chicken burrito bowl','chicken:160 rice:125 kidney:80 corn:50 peppers:60 salad:30','Fry the diced chicken with paprika and cumin for 8 minutes until cooked through. Cook the rice, then top with the chicken, drained beans, sweetcorn, peppers and salad. Finish with lime.',{'a':('Tuna burrito bowl','tuna*2 rice:125 kidney:80 corn:50 peppers:60 salad:30','Cook the rice, then top with the drained tuna, beans, sweetcorn, peppers and salad. Finish with lime, paprika and cumin.')})],
 [('d1','Roast halal chicken, sweet potato and broccoli','chicken:220 sweet:230 broccoli:150 oil:5','Cube the sweet potato, toss it in the oil and paprika and roast at 200°C for 30 minutes. Add the seasoned chicken for the last 22 minutes. Steam the broccoli.',{'a':('Roast cod, sweet potato and broccoli','cod:240 sweet:230 broccoli:150 oil:5','Cube the sweet potato, toss it in the oil and paprika and roast at 200°C for 30 minutes. Add the seasoned cod for the last 14 minutes. Steam the broccoli.')}),
  ('d2','Baked salmon, baby potatoes and green beans','salmon*1 baby:200 beans:120','Boil the potatoes for 15 minutes and add the beans for the last 4. Bake the salmon at 200°C for 12 to 15 minutes with lemon and black pepper.'),
  ('d3','Lemon cod, crushed potatoes and peas','cod:200 baby:230 peas:120 oil:5','Bake the cod at 200°C for 12 to 15 minutes with lemon and garlic. Boil the potatoes until soft, crush them with the oil, and serve with the peas.'),
  ('d4','Thai red halal chicken and coconut curry','chicken:180 coco:120 thai:40 peppers:80 beans:80 rice:150','Fry the diced chicken in the paste for 5 minutes. Add the coconut milk, peppers and beans, simmer for 10 minutes until the chicken is cooked through, and serve over the rice.',{'a':('Thai red cod and coconut curry','cod:220 coco:120 thai:40 peppers:80 beans:80 rice:150','Fry the paste for a minute, add the coconut milk, peppers and beans and simmer for 6 minutes. Add the cod in chunks for 5 more minutes and serve over the rice.')}),
  ('d5','Halal chicken and tomato penne','chicken:180 toms:200 spinach:60 pasta:150 oil:5','Fry the diced chicken in the oil for 6 minutes. Add the tomatoes, garlic and basil, simmer for 10 minutes, then stir in the spinach and drained pasta.',{'a':('Tuna and tomato penne','tuna*2 toms:200 spinach:60 pasta:150 oil:5','Simmer the tomatoes in the oil with garlic and basil for 10 minutes. Stir in the spinach, drained tuna and pasta.')})],
 [('s1','Boiled eggs and berries','egg*2 berries:80','Boil the eggs for 7 minutes and cool them under the tap. Thaw the berries in the fridge overnight.'),
  ('s2','Protein shake and a banana','shake*1 banana*1','Chill the shake and give it a good shake first. Good within an hour or two of training.'),
  ('s3','Protein bar','bar*1','Ready to eat. Keep one in your gym bag.',{'a':('Protein shake and protein balls','shake*1 balls*1','Ready to eat and drink. Aldi’s own protein bars contain beef collagen, so they are left out.')}),
  ('s4','Dairy-free protein shake','plant*1','Vegan, made with pea protein. Chill it and shake it well.',{'a':('Strawberry protein shake and berries','berryshake*1 berries:100','Chill the shake. Thaw the berries in the fridge overnight, or blend them in from frozen.')})],
]
rows = {r['code']: r for f in glob.glob('data/uk/*.csv') for r in csv.DictReader(open(f, encoding='utf-8'))}
prods, order = {}, []
for role, (aisle, shops) in P.items():
    if aisle not in order: order.append(aisle)
    out = {'aisle': aisle}
    for s, t in shops.items():
        code, name, brand, unit, un, x, note = (*t, *(0, '', 1, '')[len(t) - 3:])
        r = rows[code]; v = {k: float(r[k] or 0) for k in ('k','p','c','f','sa','su','fi','sl')}
        est = 4*v['p'] + 4*v['c'] + 9*v['f'] + 2*v['fi']
        if abs(est - v['k']) > max(12, .15*v['k']): print('check', role, s, code, r['n'], v['k'], round(est))
        out[s] = {'code': code, 'n': name, 'b': brand, **v, **({'sg': unit, 'sn': un} if unit else {}), **({'x': x} if x != 1 else {}), **({'note': note} if note else {})}
    prods[role] = out
def parse(t): return [[i.split('*')[0], int(i.split('*')[1]), 1] if '*' in i else [i.split(':')[0], int(i.split(':')[1])] for i in t.split()]
meals = []
for slot in M:
    o = []
    for m in slot:
        d = {'id': m[0], 'n': m[1], 'i': parse(m[2]), 'how': m[3]}
        if len(m) > 4: d['at'] = {s: {'n': a, 'i': parse(b), 'how': c} for s, (a, b, c) in m[4].items()}
        o.append(d)
    meals.append(o)
j = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
open('js/meals.js', 'w', encoding='utf-8').write('/* Made by tools/build_meals.py: edit that, not this. Product data from Open Food Facts, ODbL. */\nconst MEAL_AISLES = ' + j(order) + ';\nconst MEAL_FOODS = {\n' + ',\n'.join(f'{k}: {j(v)}' for k, v in prods.items()) + '\n};\nconst MEAL_IDEAS = [\n' + ',\n'.join('[\n' + ',\n'.join(j(m) for m in s) + '\n]' for s in meals) + '\n];\n')
print(len(prods), 'ingredients,', sum(map(len, meals)), 'meals')
for s in 'ats':
    for slot in meals:
        for m in slot:
            it = m.get('at', {}).get(s, m)['i']; k = p = 0
            for i in it:
                f = prods[i[0]][s]; g = i[1] * f['sg'] if len(i) > 2 else i[1] * f.get('x', 1); k += f['k']*g/100; p += f['p']*g/100
            print(s, m['id'], round(k), round(p), round(p/k*100, 1), end=' | ')
    print()
