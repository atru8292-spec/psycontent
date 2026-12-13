# -*- coding: utf-8 -*-
import json, re, random, html, sys
R = '/home/dev/workspaces/psycontent-git'; OUT = sys.argv[1]
D = json.load(open(f'{R}/lib/generation/zh13/dannye.json', encoding='utf-8'))
LAB = re.compile(r'^\s*(Речь|Текст на экране|Подпись|Надпись|Кадр \d+)\s*:\s*', re.M)
import re as _re
_bad = _re.compile(r'хуй|хуе|пизд|еба|ебн|бля|говн|заеб|сук[аи]|подпис|директ|@|#|http|нарцисс|Меня зовут|клубник', _re.I)
_mz = json.load(open('/tmp/claude-1001/-home-dev-workspaces-psy-vera/b74ebad1-c96b-417b-aadb-e179adb4ab38/scratchpad/mysl-zhivye.json', encoding='utf-8'))
_videla = _re.compile(r'не обязаны любить свое тело|мама никогда не изменится|Как меня бесит|никогда не смогу жить с мужчиной|Тема закрыта|навскидку|Пу-пу-пу|Жаворонки|Моей маме 90|депрессия у сильных|Все депрессия', _re.I)
_bylo = {'insta:DfPrzYAI2tj','rils26:DdlRu2Isy5M','insta:Ddim9eaxFOc','rils26:Dbvf8Gdoxvk.txt','insta:DfEpa72gNlE','rils26:DbpkHjvtjjq','insta:DfPFEGVtWIs','insta:DfhyRdCMwcV'}
_ok = [o['id'] for o in _mz if not _bad.search(o['tekst']) and not _videla.search(o['tekst']) and o['id'] not in _bylo and 120 <= len(o['tekst'].split()) <= 260 and o['id'].startswith('insta')]
random.seed(77); ZHIVYE = random.sample(sorted(set(_ok)), 5)
po_id = {o['id']: o['tekst'] for o in D['obrazcy']}
def chist(t):
    t = LAB.sub('', t).replace('ё', 'е').replace('Ё', 'Е')
    t = re.sub(r'[\U0001F300-\U0001FAFF☀-➿]', '', t)
    return re.sub(r'[ \t]+', ' ', t).strip()
zh = [('живой', i, chist(po_id[i])) for i in ZHIVYE]
nashi_all = json.load(open(f'{R}/_знания/мозг-генератора/zh13-prod/opyt15/M10a/rezultaty.json', encoding='utf-8'))
random.seed(1414)
nashi = [('наш', x['key'], chist(x['glavnoe'])) for x in random.sample(nashi_all, 5)]
vse = zh + nashi; random.seed(2027); random.shuffle(vse)
kluch = {str(n): {'kto': k, 'id': i} for n, (k, i, _) in enumerate(vse, 1)}
json.dump(kluch, open(f'{OUT}/kluch.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
def abz(t): return ''.join(f'<p>{html.escape(l)}</p>' for l in t.split('\n') if l.strip())
karty = ''.join(f'''<div class="card" id="k{n}"><div class="nom">{n}</div><div class="tx">{abz(t)}</div>
<div class="vybor" data-n="{n}"><button data-v="Ж">Живой психолог</button><button data-v="Н">Нейросеть</button></div>
<input class="zam" data-n="{n}" placeholder="Чем выдал себя (можно пропустить)"></div>''' for n, (_, _, t) in enumerate(vse, 1))
page = f'''<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Живой или нейросеть: мысль в камеру</title>
<style>body{{margin:0;background:#F5EFE4;color:#3B2A22;font:16px/1.55 Onest,system-ui,-apple-system,sans-serif}}main{{max-width:640px;margin:0 auto;padding:22px 16px 120px}}
h1{{font-size:24px;color:#33472B;margin:0 0 8px}}.zad{{background:#fff;border:2px solid #33472B;border-radius:16px;padding:12px 16px}}.zad p{{margin:6px 0}}
.card{{background:#fff;border:1px solid #E3DACB;border-radius:14px;padding:12px 14px;margin:14px 0}}.nom{{font-weight:600;color:#33472B}}.tx p{{margin:6px 0}}
.vybor{{display:flex;gap:8px;margin-top:10px}}.vybor button{{flex:1;min-height:44px;border-radius:12px;border:1px solid #DCCBF2;background:#F4EEFA;color:#3B2A22;font:inherit;cursor:pointer}}
.vybor button.on{{background:#33472B;color:#fff;border-color:#33472B}}.zam{{width:100%;box-sizing:border-box;margin-top:8px;padding:9px 10px;border:1px solid #E3DACB;border-radius:10px;font:inherit;font-size:15px}}
.niz{{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid #E3DACB;padding:10px 16px}}.niz div{{max-width:640px;margin:0 auto;display:flex;gap:10px;align-items:center}}
#str{{flex:1;font-size:13px;color:#6B6458;max-height:40px;overflow:auto}}#copy{{min-height:44px;padding:0 16px;border-radius:12px;border:0;background:#33472B;color:#fff;font:inherit}}</style></head><body><main>
<h1>Живой или нейросеть: мысль в камеру</h1>
<div class="zad"><p>Тут 10 коротких роликов психологов «мысль в камеру». Часть написали живые психологи, часть наша нейросеть. Сколько каких, не скажем.</p>
<p>Читай и отмечай: живой психолог или нейросеть. Долго не думай, отвечай по первому чувству. Если видно, чем текст выдал себя, напиши пару слов.</p>
<p>В конце нажми «Скопировать ответы» и пришли мне.</p></div>
{karty}
</main><div class="niz"><div><span id="str">пока пусто</span><button id="copy">Скопировать ответы</button></div></div>
<script>
const v={{}},z={{}};
const upd=()=>{{const s=Object.keys(v).sort((a,b)=>a-b).map(n=>n+':'+v[n]+(z[n]?' ('+z[n]+')':'')).join('; ');document.getElementById('str').textContent=s?('Отмечено '+Object.keys(v).length+' из 10. '+s):'пока пусто'}};
document.querySelectorAll('.vybor').forEach(b=>b.querySelectorAll('button').forEach(x=>x.onclick=()=>{{b.querySelectorAll('button').forEach(y=>y.classList.remove('on'));x.classList.add('on');v[b.dataset.n]=x.dataset.v;upd()}}));
document.querySelectorAll('.zam').forEach(i=>i.oninput=()=>{{z[i.dataset.n]=i.value.trim();if(!v[i.dataset.n])v[i.dataset.n]='?';upd()}});
document.getElementById('copy').onclick=()=>{{const t=document.getElementById('str').textContent;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>{{document.getElementById('copy').textContent='Скопировано'}}).catch(()=>{{prompt('Скопируй ответы:',t)}})}};
</script></body></html>'''
open(f'{OUT}/index.html', 'w', encoding='utf-8').write(page)
print('живых', sum(1 for k in kluch.values() if k['kto']=='живой'), 'наших', sum(1 for k in kluch.values() if k['kto']=='наш'))
print('ids', ZHIVYE); print('звездочки или мат в наших:', [k for k,_,t in nashi if re.search(r'\*|бл[яь]|хрен', t, re.I)])
