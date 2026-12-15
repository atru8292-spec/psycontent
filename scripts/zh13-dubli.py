# -*- coding: utf-8 -*-
# Повторы в образцах генератора (15.12): один и тот же живой ролик лежал в dannye.json два-три раза из разных подборок
# (zh6-primery, live-bank, rils, insta), и писатель видел его чаще других. Оставляем одну, выправленную запись; kody
# (каким форматам образец) складываем, «мат» ставим, если он в оставленном тексте правда есть. Карусели не трогаем:
# там одна запись бывает сборкой из нескольких. Повторный запуск ничего не меняет.
# Запуск: python3 scripts/zh13-dubli.py [--pisat]   (без флага только показывает)
import json,re,sys
F='lib/generation/zh13/dannye.json'
PORYADOK=['zh6-primery','live-bank','voice-bank','insta','rils26','r1811','rils']
MAT=re.compile(r'(?<![а-яё])(?:ху[йеяию]|пизд|бля(?:[тд]|(?![а-яё]))|[её]б[алу]|за[её]б|от[её]б|на[её]б|вы[её]б|поху|нахуй|охуе|мудил|мудак|говн|конченн?)',re.I)
raw=open(F,encoding='utf-8').read(); D=json.loads(raw); o=D['obrazcy']
S=[set(re.findall(r'[а-яё]{4,}',x['tekst'].lower())) for x in o]
gr=list(range(len(o)))
def f(i):
    while gr[i]!=i: i=gr[i]
    return i
for i in range(len(o)):
    for j in range(i):
        if o[i]['format']=='carousel' or o[j]['format']=='carousel': continue
        a,b=S[i],S[j]
        if min(len(a),len(b))>8 and len(a&b)/min(len(a),len(b))>.6: gr[f(i)]=f(j)
g={}
for i in range(len(o)): g.setdefault(f(i),[]).append(i)
ubrat=set(); zamena={}
mesto=lambda i: next((n for n,p in enumerate(PORYADOK) if o[i]['id'].startswith(p+':')),99)
for v in g.values():
    if len(v)<2: continue
    k=min(v,key=mesto); x=o[k]
    kody=sorted({c for i in v for c in (o[i].get('kody') or [])})
    if kody: x['kody']=kody
    if any(o[i]['mat'] for i in v) and MAT.search(x['tekst']): x['mat']=True
    for i in v:
        for pole in ('huk','tema','metod'):
            if pole in o[i] and pole not in x: x[pole]=o[i][pole]
        if i!=k: ubrat.add(i); zamena[o[i]['id']]=x['id']
    print(x['id'],'|',x['podacha'],'| мат',x['mat'],'| kody',x.get('kody'),'<-',[o[i]['id'][:34] for i in v if i!=k])
print('было',len(o),'убираю',len(ubrat),'останется',len(o)-len(ubrat))
if '--pisat' in sys.argv and ubrat:
    D['obrazcy']=[x for i,x in enumerate(o) if i not in ubrat]
    otst=1 if raw.startswith('{\n ') and not raw.startswith('{\n  ') else 2 if raw.startswith('{\n  ') else None
    open(F,'w',encoding='utf-8').write(json.dumps(D,ensure_ascii=False,indent=otst)+('\n' if raw.endswith('\n') else ''))
    print('записано')
