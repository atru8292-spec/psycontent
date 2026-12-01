# -*- coding: utf-8 -*-
# Живые ситуации 27.11 (решение Арины): у 23 тем анкеты не было живых находок, ситуации были дописаны нами
# («0 · дописано»), и генератор раздувал их в притянутые сцены. Пять агентов собрали из живых рассказов
# (письма психологу и обсуждения читателей Т-Ж, Сноб, Мел, Пикабу, e1.ru) по 7-8 ситуаций на тему и фразы
# «что говорят вокруг», у каждой строки цитата и ссылка: _знания/anketa-2/zhivye-2026-11-27/{P,A-E}.json.
# Скрипт кладет их в ANKETA-DANNYE.json, lib/anketa/dannye.json и ANKETA-DANNYE.md: ситуации темы = только живые
# (только строки с дословной цитатой из рассказа; наши старые строки убраны: у «подтвердившихся» была одна ссылка без
# цитаты, и в отчете агента «пора бы уже» не подтвердилась, а в файле стояла как подтвержденная), фразы вокруг полем vokrug.
# Без вызовов модели, повторный запуск дает тот же результат.  python3 zhivye.py
import json, os, re
from vychitka import ZAMENY, vychitat

HERE = os.path.dirname(os.path.abspath(__file__))
ANK = os.path.join(HERE, '..')
REPO = os.path.join(HERE, '..', '..', '..')
SRC = os.path.join(ANK, 'zhivye-2026-11-27')

def chk(s):
    s = s.strip()
    assert s and 'ё' not in s and 'Ё' not in s and '—' not in s and '–' not in s, s
    return s

def norm(s):
    return re.sub(r'[«»"\s]', '', s).lower()

zhivye = {}
for f in 'PABCDE':
    for t in json.load(open(os.path.join(SRC, f + '.json'), encoding='utf-8')):
        sit = [chk(x['tekst']) for x in t.get('situacii', [])]
        vok = [chk(x['tekst']) for x in t.get('vokrug', [])]
        urls = sorted({x.get('istochnik') for x in t.get('situacii', []) + t.get('vokrug', []) if str(x.get('istochnik', '')).startswith('https://')})
        uniq = []
        for x in sit:
            if norm(x) not in {norm(y) for y in uniq}:
                uniq.append(x)
        zhivye[norm(t['tema'])] = {'tema': t['tema'], 'situacii': uniq, 'vokrug': vok, 'istochniki': urls}

# Живые строки от Арины: добавляются в тему как есть, с пометкой источника и даты.
# 27.11 (комментарий к оценкам текстов): окно в автобусе. 28.11 (Арина «да ок»): мысли о смерти без способа, их агент
# Инстаграма выбросил; генератор ставит к ним правило безопасности (lib/mysli-o-smerti.ts).
DOP = [
    ('Страх чужого мнения и осуждения', 'попросить открыть окно в душном автобусе или сказать таксисту остановиться, и приходится себя перебарывать', '27.11'),
    ('Материнское выгорание и декрет', 'с маленьким ребенком бывают ночи, когда думаешь: я больше не вытяну, и пугаешься этой мысли', '28.11'),
    ('Депрессия и апатия', 'приходит мысль: если меня не станет, всем будет проще', '28.11'),
    ('Депрессия и апатия', 'пугает собственная мысль: я больше не хочу жить', '28.11'),
]

# Строки Инстаграма 28.11 (агент в браузере Арины по заданию _знания/zadaniya/PROMPT-insta-mysli-i-rilsy-2026-11-27.md,
# сырой отчет _знания/разборы/insta-zhivye-stroki-2026-11-27.md, перевод в строки zhivye-2026-11-28/F.json): дописываются
# в конец к прежним строкам темы. Убраны три (решение Арины 28.11): бабушка, отказавшаяся от внуков, редкая и не про советы;
# две строки «Мам и дочерей», которые агент переписал из обращения к дочери в поступки мамы, в цитате их нет.
SRC2 = os.path.join(ANK, 'zhivye-2026-11-28', 'F.json')
UBRAT = {
    'вторая бабушка заявляет: «это теперь только твои внуки» и двенадцать лет не появляется',
    'мама все терпит, лишь бы дети росли в полной семье',
    'мама давит на тебя ради целей и называет это мотивацией',
}
insta = {}
ubrano = 0
for t in json.load(open(SRC2, encoding='utf-8')):
    vzyat = lambda xs: [x for x in xs if x['tekst'] not in UBRAT]
    sit, vok = vzyat(t.get('situacii', [])), vzyat(t.get('vokrug', []))
    ubrano += len(t.get('situacii', [])) + len(t.get('vokrug', [])) - len(sit) - len(vok)
    urls = sorted({x.get('istochnik') for x in sit + vok if str(x.get('istochnik', '')).startswith('https://')})
    insta[norm(t['tema'])] = {'situacii': [chk(x['tekst']) for x in sit], 'vokrug': [chk(x['tekst']) for x in vok], 'istochniki': urls}
assert ubrano == len(UBRAT), f'убрано {ubrano} из {len(UBRAT)}: строка UBRAT не совпала с F.json'

def dopisat(xs, novye):
    est = {norm(y) for y in xs}
    for x in novye:
        if norm(x) not in est:
            xs.append(x)
            est.add(norm(x))
    return xs

def dopolnit(t, polnyy):
    for tema, x, data in DOP:
        if tema != t['tema']:
            continue
        x = chk(x)
        dopisat(t['situacii'], [x])
        if polnyy:
            dopisat(t.setdefault('ot_ariny', []), [x])

NAIDENO = set()
for x, y in ZAMENY.items():
    if y is not None:
        chk(y)

def primenit(path, polnyy):
    d = json.load(open(path, encoding='utf-8'))
    nashli = set()
    for g in d['gruppy']:
        for t in g['temy']:
            z = zhivye.get(norm(t['tema']))
            if z:
                # копии: иначе обе выгрузки и md делили бы один список и строки Арины попадали бы в него дважды
                nashli.add(norm(t['tema']))
                t['situacii'] = list(z['situacii'])
                t['vokrug'] = list(z['vokrug'])
                if polnyy:
                    t['istochniki'] = z['istochniki']
                    t['zhivye'] = '2026-11-27'
                    t.pop('net_nahodok', None)
                    t.pop('dopisano', None)
            # строки Арины после замены живыми 27.11 (иначе замена их стирает: «Материнское выгорание» из тем 27.11)
            dopolnit(t, polnyy)
    # строки Инстаграма после живых 27.11 и строк Арины, повторный запуск ничего не удваивает
    nashli2 = set()
    for g in d['gruppy']:
        for t in g['temy']:
            z = insta.get(norm(t['tema']))
            if not z:
                continue
            nashli2.add(norm(t['tema']))
            dopisat(t['situacii'], z['situacii'])
            if z['vokrug']:
                dopisat(t.setdefault('vokrug', []), z['vokrug'])
            if polnyy:
                t['istochniki_insta'] = z['istochniki']
                t['insta'] = '2026-11-28'
    ne2 = set(insta) - nashli2
    assert not ne2, f'темы Инстаграма не нашлись в {path}: {ne2}'
    ne = set(zhivye) - nashli
    assert not ne, f'темы не нашлись в {path}: {ne}'
    # вычитка 01.12 последним слоем (sborka/vychitka.py): иначе пересборка вернула бы старые строки
    vychitat(d, norm, NAIDENO)
    if polnyy:
        d['zhivye'] = 'ситуации 23 тем без находок заменены живыми 27.11 (zhivye-2026-11-27, sborka/zhivye.py)'
    json.dump(d, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return len(nashli)

n1 = primenit(os.path.join(ANK, 'ANKETA-DANNYE.json'), True)
n2 = primenit(os.path.join(REPO, 'lib', 'anketa', 'dannye.json'), False)

# ANKETA-DANNYE.md: блок темы «**Тема** (0 · дописано)» и его строки «- ...» заменяем живыми
md_path = os.path.join(ANK, 'ANKETA-DANNYE.md')
L = open(md_path, encoding='utf-8').read().split('\n')
out, i, n3 = [], 0, 0
while i < len(L):
    m = re.match(r'^\*\*(.+?)\*\* \(', L[i])
    z = zhivye.get(norm(m.group(1))) if m else None
    if z:
        n3 += 1
        out.append(f'**{z["tema"]}** (живые 27.11 · источников {len(z["istochniki"])})')
        out += [f'- {x}' for x in z['situacii']]
        out += [f'- вокруг: {x}' for x in z['vokrug']]
        out.append('- источники: zhivye-2026-11-27')
        i += 1
        while i < len(L) and L[i].startswith('- '):
            i += 1
        continue
    out.append(L[i])
    i += 1
def vstavit(tema, stroki):
    for j, l in enumerate(out):
        if l.startswith(f'**{tema}**'):
            k = j + 1
            while k < len(out) and out[k].startswith('- ') and not out[k].startswith('- находки:') and not out[k].startswith('- источники:'):
                k += 1
            for x in stroki:
                if x not in out[j:k]:
                    out.insert(k, x)
                    k += 1
            return True
    return False
for tema, x, data in DOP:
    assert vstavit(tema, [f'- {x} (Арина {data})']), tema
for t in json.load(open(SRC2, encoding='utf-8')):
    z = insta[norm(t['tema'])]
    assert vstavit(t['tema'], [f'- {x} (Инстаграм 28.11)' for x in z['situacii']] + [f'- вокруг: {x} (Инстаграм 28.11)' for x in z['vokrug']]), t['tema']
# вычитка 01.12 в md: та же таблица, строка «- текст (пометка)» или «- вокруг: текст (пометка)»; повтор в теме убираем
PRIM = re.compile(r'^- (вокруг: )?(.*?)( \((?:дописано|Инстаграм 28\.11|Арина [\d.]+)\))?$')
out2, vidno = [], set()
for l in out:
    if not l.startswith('- '):
        if l.startswith('**') or l.startswith('#'):
            vidno = set()
        out2.append(l)
        continue
    m = PRIM.match(l)
    if m and m.group(2) in ZAMENY:
        y = ZAMENY[m.group(2)]
        if y is None:
            continue
        l = '- ' + (m.group(1) or '') + y + (m.group(3) or '')
        m = PRIM.match(l)
    klyuch = (m.group(1) or '') + norm(m.group(2)) if m else l
    if klyuch in vidno:
        continue
    vidno.add(klyuch)
    out2.append(l)
out = out2
txt = '\n'.join(out)
POMETKA = 'Пометка «живые 27.11»: у темы не было находок, ситуации и фразы «вокруг» собраны из живых рассказов людей 27.11, источники в zhivye-2026-11-27.'
if POMETKA not in txt:
    txt = txt.replace('В скобках у темы число находок.', 'В скобках у темы число находок. ' + POMETKA, 1)
POMETKA2 = 'Строки с пометкой «Инстаграм 28.11» из комментариев под публикациями психологов, цитаты и ссылки в zhivye-2026-11-28/F.json.'
if POMETKA2 not in txt:
    txt = txt.replace(POMETKA, POMETKA + ' ' + POMETKA2, 1)
open(md_path, 'w', encoding='utf-8').write(txt)
ne_vychitka = {k for k, v in ZAMENY.items() if v is not None} - NAIDENO
assert not ne_vychitka, f'вычитка: строки не нашлись ни в одной теме: {ne_vychitka}'
print('вычитка: замен', len(ZAMENY))
print('тем в ANKETA-DANNYE.json', n1, '| в lib/anketa/dannye.json', n2, '| в md', n3)
print('ситуаций', sum(len(z['situacii']) for z in zhivye.values()), '| вокруг', sum(len(z['vokrug']) for z in zhivye.values()))
print('Инстаграм: тем', len(insta), '| ситуаций', sum(len(z['situacii']) for z in insta.values()), '| вокруг', sum(len(z['vokrug']) for z in insta.values()), '| убрано', ubrano)
