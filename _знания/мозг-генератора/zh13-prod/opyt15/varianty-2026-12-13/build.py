# -*- coding: utf-8 -*-
import json, random, html, sys
R = '/home/dev/workspaces/psycontent-git/_знания/мозг-генератора/zh13-prod/opyt15/V18/rezultaty.json'; OUT = sys.argv[1]
d = json.load(open(R, encoding='utf-8'))
temy = []
for x in d:
    if x['tema'] not in temy: temy.append(x['tema'])
random.seed(1813); kluch = {}; bloki = ''
for n, t in enumerate(temy, 1):
    vs = [x for x in d if x['tema'] == t]; random.shuffle(vs)
    kluch[str(n)] = {b: x['v'] for b, x in zip('АБВ', vs)}
    karty = ''.join(f'<div class="card"><div class="buk">{b}</div><div class="tx">{"".join(f"<p>{html.escape(l)}</p>" for l in x["tekst"].split(chr(10)) if l.strip())}</div></div>' for b, x in zip('АБВ', vs))
    knopki = ''.join(f'<button data-v="{b}">{b}</button>' for b in 'АБВ'[:len(vs)])
    bloki += f'<h2>{n}. {html.escape(t)}</h2>{karty}<div class="vyb" data-n="{n}"><span>Лучший:</span>{knopki}</div><input class="zam" data-n="{n}" placeholder="Почему (можно пропустить)">'
json.dump(kluch, open(f'{OUT}/kluch.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
page = f'''<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Три способа задания: какой лучше</title>
<style>body{{margin:0;background:#F5EFE4;color:#3B2A22;font:16px/1.55 Onest,system-ui,-apple-system,sans-serif}}main{{max-width:640px;margin:0 auto;padding:22px 16px 110px}}
h1{{font-size:23px;color:#33472B;margin:0 0 8px}}h2{{font-size:19px;color:#33472B;margin:30px 0 8px}}.zad{{background:#fff;border:2px solid #33472B;border-radius:16px;padding:12px 16px}}.zad p{{margin:6px 0}}
.card{{background:#fff;border:1px solid #E3DACB;border-radius:14px;padding:12px 14px;margin:10px 0}}.buk{{font-weight:700;color:#33472B;font-size:18px}}.tx p{{margin:6px 0}}
.vyb{{display:flex;gap:8px;align-items:center;margin-top:8px}}.vyb button{{min-width:56px;min-height:44px;border-radius:12px;border:1px solid #DCCBF2;background:#F4EEFA;font:inherit;font-weight:600}}.vyb button.on{{background:#33472B;color:#fff;border-color:#33472B}}
.zam{{width:100%;box-sizing:border-box;margin-top:8px;padding:9px 10px;border:1px solid #E3DACB;border-radius:10px;font:inherit;font-size:15px}}
.niz{{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid #E3DACB;padding:10px 16px}}.niz div{{max-width:640px;margin:0 auto;display:flex;gap:10px;align-items:center}}#str{{flex:1;font-size:13px;color:#6B6458;max-height:40px;overflow:auto}}#copy{{min-height:44px;padding:0 16px;border-radius:12px;border:0;background:#33472B;color:#fff;font:inherit}}</style></head><body><main>
<h1>Три способа задания: какой лучше</h1>
<div class="zad"><p>В каждой теме три «мысли в камеру», написанные тремя разными способами задания. Какой текст каким способом, не скажем, буквы перемешаны.</p><p>В каждой теме выбери лучший и, если хочешь, напиши почему. Потом «Скопировать ответы» и пришли мне.</p></div>
{bloki}</main><div class="niz"><div><span id="str">пока пусто</span><button id="copy">Скопировать ответы</button></div></div>
<script>
const v={{}},z={{}};
const upd=()=>{{const s=Object.keys(v).sort((a,b)=>a-b).map(n=>n+':'+v[n]+(z[n]?' ('+z[n]+')':'')).join('; ');document.getElementById('str').textContent=s||'пока пусто'}};
document.querySelectorAll('.vyb').forEach(b=>b.querySelectorAll('button').forEach(x=>x.onclick=()=>{{b.querySelectorAll('button').forEach(y=>y.classList.remove('on'));x.classList.add('on');v[b.dataset.n]=x.dataset.v;upd()}}));
document.querySelectorAll('.zam').forEach(i=>i.oninput=()=>{{z[i.dataset.n]=i.value.trim();if(!v[i.dataset.n])v[i.dataset.n]='?';upd()}});
document.getElementById('copy').onclick=()=>{{const t=document.getElementById('str').textContent;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>{{document.getElementById('copy').textContent='Скопировано'}}).catch(()=>{{prompt('Скопируй ответы:',t)}})}};
</script></body></html>'''
open(f'{OUT}/index.html', 'w', encoding='utf-8').write(page)
print('тем', len(temy))
