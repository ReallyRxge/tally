"""Builds data/takeaway.csv from the restaurants' own published nutrition figures.
Usage: python3 -I tools/takeaways.py SOURCE_DIR data/takeaway.csv
SOURCE_DIR holds: n.json      https://www.nandos.co.uk/food/menu/page-data/index/page-data.json
                  pepes.html  https://pepes.co.uk/nutrition-allergens-uk/
                  kfc.pdf     https://brand-uk.assets.kfc.co.uk/nutrition-allergens.pdf
                  gp/*.html   product pages listed in https://www.greggs.com/sitemap.xml
                  bk.pdf      linked from https://www.burgerking.co.uk/nutritional-info
                  sp/*.html   product pages in https://www.subway.com/en-gb/sitemap.xml, saved as category__product.html
                  nutrition_pizzas.pdf, nutrition_sides-and-desserts.pdf   https://dominos.a.bigcontent.io/v1/static/...
Figures are per portion, copied and never estimated. po=1 means the restaurant gives no weight, so one portion is stored as 100 "g".
"""
import csv, glob, html, json, re, subprocess, sys
import pdfplumber
src, out = sys.argv[1].rstrip('/') + '/', sys.argv[2]
rows, skipped = [], []
def num(x):
    m = re.search(r'\d+(?:\.\d+)?', str(x).replace(',', '')); return float(m[0]) if m else None
def add(b, cat, n, k, p, c, f, sa=None, su=None, fi=None, sl=None, g=None, sn='portion'):
    n = re.sub(r'\s+', ' ', html.unescape(n).replace('’', "'").replace('–', '-').replace('\u200d', '')).strip(' #~∆*†◆'); n = re.sub(r'\s*[®™]|\s*\((?:New|Allergen)[^)]*\)', '', n).replace('NACHOS', 'Nachos').replace('Dominos Tandoori', 'Tandoori')
    n = re.sub(r'(\w)- ', r'\1 - ', n).replace('Chimmichurri', 'Chimichurri').replace('Mozarella', 'Mozzarella')
    if None in (k, p, c, f): skipped.append((b, n)); return
    m = 100 / g if g else 1; v = lambda x, d=2: '' if x is None else f'{round(x * m, d):g}'
    r = [n, b, cat, v(k), v(p), v(c), v(f), v(sa), v(su), v(fi), v(sl, 3), f'{g:g}' if g else 100, sn, '' if g else 1]
    if not any(x[:4] == r[:4] for x in rows): rows.append(r)

# Nando's
ALC = re.compile(r'Sagres|Sxollie|Pils|XPA|Pale Ale|Cider|Beer|Spier|Creative Block|Cara Viva', re.I)
for s in json.load(open(src + 'n.json'))['result']['data']['nandos']['menu']['sections']:
    cat = s['displayName']; kid = 'Kids' in cat
    for i in s['items']:
        n = i['displayName']; ni = i.get('nutritionalInfo') or {}; fs = ni.get('factsForPortionSizes') or []
        if ALC.search(n): continue
        if not fs: skipped.append(("Nando's", n)); continue
        if 'Platter' in cat: n += ' (chicken only, sides extra)'
        if n == '1/4 Chicken': n += ' (average of breast and leg)'
        for j, x in enumerate(fs):
            g = lambda k: None if x.get(k) is None else x[k] / 1000
            add("Nando's", 'Kids' if kid else cat, ('Kids ' if kid and 'Kid' not in n else '') + n + ([', regular', ', large'][j] if len(fs) == 2 else ''), x.get('energyKcal'), g('proteinMg'), g('totalCarbsMg'), g('fatMg'), g('saturatesMg'), g('sugarsMg'), g('fibreMg'), g('saltMg'))

# Pepe's
t = open(src + 'pepes.html', encoding='utf8').read()
for m in re.finditer(r'data-title="([^"]*)"[^>]*data-category="([^"]*)"[^>]*class="nutrition-table-item">(.*?)nutrition-table-footer', t, re.S):
    if re.search(r'Sauce.*250 ml|Salt Bottle', m[1]): continue   # shop bottles, not a serving
    d = {re.sub(r'<[^>]+>|[^A-Za-z() ]', '', a).strip(): num(re.sub('<[^>]+>', '', b)) for a, b in re.findall(r'ntc-name">(.*?)</strong>(.*?)</div>', m[3], re.S)}
    g = lambda k: next((v for a, v in d.items() if a.lower().startswith(k)), None)
    add("Pepe's", (re.split(r'[\s,]+', m[2].strip())[0] or 'Other').replace('pepes-', '').replace('-', ' ').capitalize(), m[1], g('kcal'), g('protein'), g('carb'), g('fat'), g('satur'), g('sugar'), None, g('salt'))

# KFC: two tables side by side, 13 columns each
for pg in pdfplumber.open(src + 'kfc.pdf').pages:
    for t in pg.extract_tables():
        if len(t[0]) != 26: continue
        for o in (0, 13):
            cat = ''
            for r in t:
                c = r[o:o + 13]; n = (c[0] or '').replace('\n', ' ')
                if c[4] and 'kcal' in c[4]: cat = n; continue
                if n and num(c[4]) is not None: add('KFC', cat, n, num(c[4]), num(c[9]), num(c[7]), num(c[5]), num(c[6]), num(c[8]), None, num(c[10]))

# Greggs: weights are given
for fn in sorted(glob.glob(src + 'gp/*.html')):
    s = open(fn, encoding='utf8').read(); ti = re.search(r'<h1[^>]*>(.*?)</h1>', s, re.S)
    x = re.sub(r'\s+', ' ', re.sub('<[^>]+>', ' ', re.sub(r'<(style|script).*?</\1>', '', s, flags=re.S)))
    m = re.search(r'Typical values Per 100g Per portion \(([\d.]+)g\)(.*?)(?:Allergens|Our Allergen)', x); n = re.sub('<[^>]+>', '', ti[1]) if ti else fn
    if not m: skipped.append(('Greggs', n)); continue
    g = lambda k: (lambda q: float(q[1]) if q else None)(re.search(k + r' <?&?l?t?;?\s*[\d.]+(?:kcal|g) <?&?l?t?;?\s*([\d.]+)', m[2]))
    add('Greggs', 'Menu', n, g('Energy kcal'), g('Protein'), g('Carbohydrate'), g('Fat'), g('of which Saturates'), g('of which Sugars'), g('Fibre'), g('Salt'), float(m[1]))

# Domino's pizzas: 28 rows each (14 standard mozzarella, 14 reduced fat). Only standard, per slice.
CR = [('Classic', 'LMSP'), ('Italian Style', 'LMS'), ('Double Decadence', 'LM'), ('Stuffed Crust', 'LM'), ('Thin & Crispy', 'LMP')]
SEQ = [(c, z) for c, s in CR for z in s]; SZ = {'Large': 'L', 'Medium': 'M', 'Small': 'S', 'Personal': 'P'}; LONG = {v: k.lower() for k, v in SZ.items()}
tsv = subprocess.run(['pdftotext', '-tsv', src + 'nutrition_pizzas.pdf', '-'], capture_output=True, text=True, check=True).stdout.split('\n')[1:]
pages = {}
for l in tsv:
    a = l.split('\t')
    if len(a) == 12 and not a[11].startswith('###'): pages.setdefault(int(a[1]), []).append(dict(x0=float(a[6]), top=float(a[7]), x1=float(a[6]) + float(a[8]), text=a[11]))
sizes = [z for _, z in SEQ]
for no in range(3, 18):
    w = pages[no]; lines = sorted([x for x in w if x['text'] in SZ], key=lambda x: x['top']); a = 0
    while a < len(lines):
        short = [SZ[x['text']] for x in lines[a:a + 26]] == (sizes[:-1] * 2); w1 = 13 if short else 14; blk = lines[a:a + w1]   # one pizza has no personal thin crust
        if [SZ[x['text']] for x in blk] != sizes[:w1]: print("Domino's page", no, 'row', a, 'does not fit the pattern', ''.join(SZ[x['text']] for x in lines[a:a + 28])); a += 1; continue
        full = [SZ[x['text']] for x in lines[a + w1:a + 2 * w1]] == sizes[:w1]; end = lines[a + 2 * w1 - 1] if full else lines[-1]
        lab = [x for x in w if x['x1'] < blk[0]['x0'] and blk[0]['top'] - 3 < x['top'] < end['top'] + 3]
        cx = min(x['x0'] for x in lab if x['text'] == 'Thin'); nm = ' '.join(x['text'] for x in sorted((x for x in lab if x['x1'] < cx - 14), key=lambda x: (round(x['top']), x['x0'])))
        for (c, z), l in zip(SEQ, blk):
            v = [num(x['text']) for x in sorted((x for x in w if x['x0'] > l['x1'] and abs(x['top'] - l['top']) < 2.5), key=lambda x: x['x0'])]
            if len(v) != 20 or None in v: skipped.append(("Domino's", f'{nm} {c} {z}: {len(v)} figures')); continue
            n = v[0] / v[10]
            if abs(n - round(n)) > .06 or not 4 <= round(n) <= 10: print("Domino's slices per pizza look wrong:", nm, c, z, round(n, 2))
            k, _, f, sa, cb, su, fi, p, sl, _ = v[10:]; add("Domino's", 'Pizza', f'{nm}, {LONG[z]} {c}', k, p, cb, f, sa, su, fi, sl, sn='slice')
        a += 2 * w1 if full else w1
# Domino's sides, dips and desserts. Its "piece" is often a quarter of the box, so the whole box is used.
HEAD = {'Sides': 'Sides', 'Dips': 'Dips', 'Desserts': 'Desserts', 'Wraps': 'Wraps', "Chick 'N' Dip": "Chick 'N' Dip"}; cat = 'Sides'
for pg in pdfplumber.open(src + 'nutrition_sides-and-desserts.pdf').pages[1:]:
    for l in pg.extract_text().split('\n'):
        l = re.sub(r'\s*®', '', l.strip()); cat = HEAD.get(l, cat)
        m = re.match(r'(.+?) (\d+) ((?:<?[\d.]+ ){10})\w+ (?:<?[\d.]+ ?){10}$', l)
        if m and ' IRL' not in m[1]:
            k, _, f, sa, cb, su, fi, p, sl, _ = map(num, m[3].split()); n = re.sub(r' UK$', '', m[1]); s = int(m[2]); dip = cat == 'Dips' or '0g)' in n
            if cat == 'Wraps' and 'Wrap' not in n: n += ' Wrap'
            add("Domino's", cat, n + (f' (whole {"pot" if dip else "box"}, serves {s})' if s > 1 else ''), k, p, cb, f, sa, su, fi, sl, sn='pot' if dip else 'wrap' if cat == 'Wraps' else 'box' if s > 1 else 'portion')


# Burger King: a serving row and a "per 100g" row for each product
cat = 'Beef'; lines = subprocess.run(['pdftotext', '-layout', src + 'bk.pdf', '-'], capture_output=True, text=True, check=True).stdout.replace('< ', '<').replace('\f', '\n').split('\n')
left = lambda l: re.sub(r'\s*(?:per 100g|\d+(?:\.\d+)?g\s).*$', '', l)
for i, l in enumerate(lines):
    m = re.search(r'\s(\d+(?:\.\d+)?)\s?g\s+(\d.*)$', l)
    if not m or 'per 100g' in l: continue
    nx = next((j for j in range(i + 1, min(i + 6, len(lines))) if re.search(r'per 100\s?g', lines[j])), None)
    if nx is None: skipped.append(('Burger King', l.strip()[:80])); continue
    parts = [left(l)] + [left(x) for x in lines[i + 1:nx + 1]]; c = re.match(r'([A-Z][A-Z &/,\'-]{3,})(?:\s{2,}|$)', parts[0])
    if c: cat = c[1].strip().capitalize(); parts[0] = parts[0][c.end():]
    n = ' '.join(x.strip() for x in parts if x.strip()); v = [0 if x.startswith('<') else num(x) for x in m[2].split()]   # traces, printed as < 0.5
    if cat == 'Kids' and n == 'Whopper Jr': continue   # listed under Beef too
    if len(v) != 10 or None in v: skipped.append(('Burger King', f'{n}: {len(v)} figures {m[2][:90]}')); continue
    k, _, f, sa, _, sl, cb, su, fi, p = v; n = n.replace('HD Exclusive Only', 'delivery only'); add('Burger King', cat, n, k, p, cb, f, sa, su, fi, sl, float(m[1]))

# Subway: the pages do not name the size. Most subs carry about 80 g of carbohydrate, twice a 6-inch saver sub,
# so 75 g or more is taken as a footlong and the 6-inch is half of it
for fn in sorted(glob.glob(src + 'sp/*[a-z0-9].html')):
    s = open(fn, encoding='utf8').read(); x = re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', ' ', s))); sec, slug = re.search(r'sp/(.*?)__(.*)\.html', fn).groups()
    ti = re.search(r'<title>(.*?)(?:\s*\|.*?)?</title>', s, re.S); n = html.unescape(ti[1]).strip() if ti else slug; m = re.search(r'Serving Size ([\d.]+)(.{0,260})', x)
    if not m: skipped.append(('Subway', n)); continue
    g = lambda k: (lambda q: float(q[1]) if q else None)(re.search(k + r' \((?:kcal|g)\) ([\d.]+)', m[2])); r = [g(k) for k in ('Energy', 'Protein', 'Carbohydrate', 'Fat', 'saturates', 'sugars', 'Fibre', 'Salt')]; w = float(m[1])
    if None in r[:4] and r[0] is not None and abs(r[0] - 4 * (r[1] or 0) - 4 * (r[2] or 0) - 9 * (r[3] or 0)) < max(12, r[0] * .1): r[1:4] = [y or 0 for y in r[1:4]]   # drinks leave zeros out: only filled in when the calories add up without them
    if sec == 'subs' and ('saver' in slug or glob.glob(src + 'sp/breakfast__' + slug + '.html')): continue   # listed again in the other section
    cat = {'subs': 'Subs', 'saver-subs': 'Saver subs', 'wraps': 'Wraps', 'salads': 'Salads', 'breakfast': 'Breakfast', 'jacket-potatoes': 'Jacket potatoes', 'sides-and-sauces': 'Sides', 'cookies-treats': 'Cookies and treats', 'drinks': 'Drinks'}[sec]; n = re.sub(r'^NEW\s+', '', n, flags=re.I)
    if sec == 'wraps' and 'wrap' not in n.lower(): n += ' Wrap'
    if sec == 'salads' and 'salad' not in n.lower(): n += ' Salad'
    if sec in ('subs', 'breakfast') and r[2] is not None and r[2] >= 75:
        add('Subway', cat, n + ', 6-inch (half a footlong)', *[y if y is None else y / 2 for y in r], w / 2, sn='6-inch sub'); add('Subway', cat, n + ', footlong', *r, w, sn='footlong')
    else: add('Subway', cat, n + (', 6-inch' if sec in ('subs', 'breakfast', 'saver-subs') else ''), *r, w)

with open(out, 'w', newline='') as h:
    w = csv.writer(h, lineterminator='\n'); w.writerow('n b cat k p c f sa su fi sl sg sn po'.split()); w.writerows(rows)
for b in dict.fromkeys(r[1] for r in rows): print(b, sum(r[1] == b for r in rows))
print('No figures published or readable:', len(skipped)); [print('  ', *s) for s in skipped]
print('Calories that do not match the rest:')
for r in rows:
    k, p, c, f = map(float, r[3:7]); e = 4 * p + 4 * c + 9 * f + 2 * float(r[9] or 0)
    if abs(k - e) > max(25, k * .15) or k > 900 and not r[13]: print('  ', r[1], '|', r[0], '| kcal', k, 'expected', round(e), 'p c f', p, c, f)
