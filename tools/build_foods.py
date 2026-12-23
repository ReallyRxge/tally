#!/usr/bin/env python3
"""Builds data/ from two open datasets.
  1. Open Food Facts CSV export (ODbL), already filtered to United Kingdom products (see README).
  2. tempo-food-db JSON (CC-BY-4.0; USDA SR Legacy).
usage: build_foods.py uk.tsv tempolife-foods.json outdir"""
import sys,csv,json,re,os,html
csv.field_size_limit(10**9)
tsv,tempo,out=sys.argv[1:4]
def f(x):
    try: v=float(x); return v if v>=0 else None
    except: return None
def g(v): return '' if v is None else ('%.2f'%v if v<1 else '%.1f'%v).rstrip('0').rstrip('.') or '0'
drop={}; rows={}
def bad(k): drop[k]=drop.get(k,0)+1
with open(tsv,newline='',encoding='utf-8') as fh:
    for r in csv.DictReader(fh,delimiter='\t',quoting=csv.QUOTE_NONE):
        code=re.sub(r'\D','',r['code']).lstrip('0')
        if not 6<=len(code)<=14: bad('code'); continue
        k,p,c,fa=[f(r[x]) for x in('energy-kcal_100g','proteins_100g','carbohydrates_100g','fat_100g')]
        if None in(k,p,c,fa): bad('missing macros'); continue
        if k>910 or max(p,c,fa)>100 or p+c+fa>106: bad('impossible'); continue
        m=4*p+4*c+9*fa; cat=r['categories_en'].lower()
        alc=re.search('alcohol|beer|wine|spirit|cider|liqueur|sweetener|polyol|gum',cat)
        if m>1.5*k+30: bad('kcal too low for macros'); continue
        if k>1.6*m+40 and not alc: bad('kcal too high for macros'); continue
        name=re.sub(r'\s+',' ',html.unescape(r['product_name'])).strip()[:80]
        brand=re.sub(r'\s+',' ',html.unescape(r['brands']).split(',')[0]).strip()[:30]
        if len(name)<2: bad('name'); continue
        sg=f(r['serving_quantity']); sg=sg if sg and 1<=sg<=1000 else None
        x=[f(r[a]) for a in('saturated-fat_100g','sugars_100g','fiber_100g','salt_100g')]
        x=[v if v is not None and v<=100 else None for v in x]
        scans=int(f(r['unique_scans_n']) or 0)
        rows[code]=(scans,[code,name,brand,g(k),g(p),g(c),g(fa)]+[g(v) for v in x]+[g(sg)])
HEAD=['code','n','b','k','p','c','f','sa','su','fi','sl','sg']
os.makedirs(out+'/uk',exist_ok=True)
sh={}
for code,(s,r) in rows.items(): sh.setdefault(code[-2:],[]).append((s,r))
for i in range(100):
    key='%02d'%i
    with open(f'{out}/uk/{key}.csv','w',newline='',encoding='utf-8') as fh:
        w=csv.writer(fh,lineterminator='\n'); w.writerow(HEAD)
        w.writerows(r for s,r in sorted(sh.get(key,[]),key=lambda t:-t[0]))
top=sorted(rows.values(),key=lambda t:-t[0])[:12000]
with open(out+'/popular.csv','w',newline='',encoding='utf-8') as fh:
    w=csv.writer(fh,lineterminator='\n'); w.writerow(HEAD); w.writerows(r for s,r in top)
seen=set(); n=0
with open(out+'/generic.csv','w',newline='',encoding='utf-8') as fh:
    w=csv.writer(fh,lineterminator='\n'); w.writerow(HEAD)
    for x in json.load(open(tempo,encoding='utf-8')):
        if x['category']=='Eesti toidud' or x['kcal_per_100g'] is None: continue
        v=[x[a] for a in('kcal_per_100g','protein_g','carbs_g','fat_g')]
        if None in v: continue
        key=(x['name'].lower(),round(v[0]/8))
        if key in seen: continue
        seen.add(key); n+=1
        w.writerow(['',x['name'],x['brand'] or '']+[g(a) for a in v]+[g(x[a]) for a in('saturated_fat_g','sugar_g','fiber_g','salt_g')]+[''])
print('kept',len(rows),'generic',n,'popular',len(top),'min scans',top[-1][0],'dropped',drop)
