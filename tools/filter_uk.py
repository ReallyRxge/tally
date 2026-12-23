import sys,csv,json
csv.field_size_limit(10**9)
r=csv.reader(sys.stdin,delimiter='\t',quoting=csv.QUOTE_NONE)
h=next(r); ix={k:i for i,k in enumerate(h)}
want=['code','product_name','brands','countries_en','serving_size','serving_quantity','energy-kcal_100g','proteins_100g','carbohydrates_100g','fat_100g','saturated-fat_100g','sugars_100g','fiber_100g','salt_100g','unique_scans_n','completeness','categories_en']
print('\t'.join(want)); miss=[w for w in want if w not in ix]; print(miss,file=sys.stderr)
n=k=0
for row in r:
    n+=1
    if len(row)<len(h): continue
    c=row[ix['countries_en']]
    if 'United Kingdom' not in c: continue
    if not row[ix['product_name']] or not row[ix['energy-kcal_100g']]: continue
    print('\t'.join(row[ix[w]] if w in ix else '' for w in want)); k+=1
print(n,k,file=sys.stderr)
