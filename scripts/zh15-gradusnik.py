# -*- coding: utf-8 -*-
# Градусник (12.12): одни и те же числа у живых психологов и у наших прогонов. Не запреты, а измерение: видно,
# ближе ли вариант генератора к живым. Запуск: python3 scripts/zh15-gradusnik.py [папка_прогона ...]
# папка: имя внутри _знания/мозг-генератора/zh13-prod/opyt15 (A, G, G55) или путь к папке с rezultaty.json.
# Без аргументов: A, B, G, G55, GK. Числа грубые (регулярки), на 5-10 текстах это направление, а не приговор.
import json, re, glob, os, statistics as st, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OP = f'{REPO}/_знания/мозг-генератора/zh13-prod/opyt15'
D = json.load(open(f'{REPO}/lib/generation/zh13/dannye.json', encoding='utf-8'))
ROLE = re.compile(r'^\s*[А-ЯЁA-Z][а-яёa-z]*(?: [а-яё]+){0,2}(?:,[^:\n]{0,40})?:\s*', re.M)
METKA = re.compile(r'^\s*(Слайд \d+|Экран \d+|Текст на экране|Надпись|Речь|Подпись)[^:\n]*:\s*', re.M | re.I)
def chist(t):
    t = METKA.sub('', t or ''); t = ROLE.sub('', t)
    return re.sub(r'[ \t]+', ' ', t).strip()
def frazy(t):
    return [f.strip() for f in re.split(r'(?<=[.!?…])\s+|\n+', t) if re.search(r'[а-яё]', f, re.I)]
def slova(t): return re.findall(r'[а-яёa-z]+(?:-[а-яё]+)?', t.lower())
TY = re.compile(r'(?<![а-яё])(ты|тебя|тебе|тобой|твой|твоя|твое|твоё|твои|твоих|твоим|твоей|твоего|твоему)(?![а-яё])', re.I)
RABOTA = re.compile(r'(?<![а-яё])(работ|начальн|коллег|офис|отчет|отчёт|созвон|дедлайн|заказчик|планерк|совещан)', re.I)
TERMIN = re.compile(r'(привязанност|избегани|проекци|гиперконтрол|беспомощност|созависим|травм|диссоциац|самооценк|тревожност|выгорани|психосоматик|триггер|абьюз|газлайтинг|нарцисс|руминац|катастрофиз|ПТСР|КПТСР|интроект|ресентимент|алекситими|фрустрац|депресси|панич|обсесс|компульс|регуляци|нервн[а-я]* систем|миндалин|кортизол|дофамин)', re.I)
NEXA = re.compile(r'(?<![а-яё])не (?:в |про |просто |потому)?[^.,!?\n]{1,40}, а (?![а-яё]*\s*(?:потом|еще|ещё))', re.I)
STANOV = re.compile(r'(?<![а-яё])станов(?:ится|ятся|ишься)', re.I)
SLUSHAY = re.compile(r'^(Слушай|Смотри|Знаешь|Представь)', re.I)
PROF = re.compile(r'(ко мне (?:часто )?приход|на консультаци|на сессии|в терапии|в кабинете|клиент|как психолог|я психолог|в практике|в работе с)', re.I)
SOVET = re.compile(r'(?<![а-яё])(?:не\s+люблю|против|злит|бесит|раздражает|терпеть\s+не\s+могу)[^.!?\n]{0,30}совет', re.I)
KANC = re.compile(r'(?<![а-яё])(?:является|являются|являлся|являлась|ситуаци[яиюейм]\w*|следует|возникает|возникают|формирует(?:ся)?|формируются|происходит|осуществл\w*|данн(?:ый|ая|ое|ые|ого|ом|ой)|в\s+рамках|в\s+случае|в\s+связи\s+с|на\s+фоне|с\s+целью|по\s+причине|приводит\s+к)(?![а-яё])', re.I)
OGOVORKI = re.compile(r'(?<![а-яё])(?:может\s+быть|иногда|часто|бывает|наверное|мне\s+кажется|я\s+считаю)(?![а-яё])', re.I)
PSY_NAZ = re.compile(r'психологи\s+(?:называют|это\s+называют)', re.I)
MORAL = re.compile(r'(?<![а-яё])(можно|нужно|важно|значит|нормально|разрешить|позволь|просто|начни|попробуй|главное)(?![а-яё])', re.I)
def mery(teksty):
    r = {'n': 0, 'fraza': [], 'korotkie': 0, 'vsego_fraz': 0, 'ty': 0, 'slov': 0, 'dvoetoch': 0, 'rabota': 0, 'termin': 0, 'nexa': 0, 'stanov': 0, 'slushay': 0, 'prof': 0, 'moral': 0, 'vopros_konec': 0, 'dlina': [], 'sovet': 0, 'psynaz': 0, 'ogovorki': 0, 'kanc': 0}
    for t0 in teksty:
        t = chist(t0); fr = frazy(t); sl = slova(t)
        if len(sl) < 15: continue
        r['n'] += 1; r['dlina'].append(len(sl))
        dl = [len(slova(f)) for f in fr if slova(f)]
        r['fraza'] += dl; r['vsego_fraz'] += len(dl); r['korotkie'] += sum(1 for x in dl if x <= 4)
        r['ty'] += len(TY.findall(t)); r['slov'] += len(sl)
        r['dvoetoch'] += len(re.findall(r':(?!\s*[«"])', re.sub(r'«[^»]*»', '', t)))
        r['rabota'] += bool(RABOTA.search(t)); r['termin'] += bool(TERMIN.search(t)); r['nexa'] += len(NEXA.findall(t)); r['sovet'] += len(SOVET.findall(t)); r['psynaz'] += len(PSY_NAZ.findall(t)); r['ogovorki'] += len(OGOVORKI.findall(t)); r['kanc'] += len(KANC.findall(t))
        r['stanov'] += len(STANOV.findall(t)); r['slushay'] += sum(1 for f in fr if SLUSHAY.search(f)); r['prof'] += bool(PROF.search(t))
        posl = fr[-1] if fr else ''
        r['moral'] += bool(MORAL.search(posl)) and not posl.endswith('?'); r['vopros_konec'] += posl.endswith('?')
    n = r['n'] or 1; w = r['slov'] or 1
    return {'текстов': r['n'],
            'слов в тексте (медиана)': round(st.median(r['dlina'])) if r['dlina'] else 0,
            'слов во фразе (сред.)': round(st.mean(r['fraza']), 1) if r['fraza'] else 0,
            'фраз до 4 слов, %': round(100 * r['korotkie'] / max(r['vsego_fraz'], 1)),
            '«ты» на 100 слов': round(100 * r['ty'] / w, 1),
            'двоеточий не перед цитатой, на 100 слов': round(100 * r['dvoetoch'] / w, 2),
            'про работу, % текстов': round(100 * r['rabota'] / n),
            'есть термин, % текстов': round(100 * r['termin'] / n),
            'психолог от себя, % текстов': round(100 * r['prof'] / n),
            '«не X, а Y» на текст': round(r['nexa'] / n, 2),
            'оговорок (иногда, часто, может быть, я считаю) на 100 слов': round(100 * r['ogovorki'] / max(1, r['slov']), 2),
            'канцелярит (является, ситуация, следует, возникает) на 100 слов': round(100 * r['kanc'] / max(1, r['slov']), 2),
            '«против совета» на текст': round(r['sovet'] / n, 2),
            '«психологи называют» на текст': round(r['psynaz'] / n, 2),
            '«становится» на текст': round(r['stanov'] / n, 2),
            '«Слушай/Смотри» на текст': round(r['slushay'] / n, 2),
            'конец уроком, % текстов': round(100 * r['moral'] / n),
            'конец вопросом, % текстов': round(100 * r['vopros_konec'] / n)}
zhivye_rils = [o['tekst'] for o in D['obrazcy'] if o['id'].split(':')[0] in ('rils', 'rils26', 'insta')]
zhivye_post = []
for f in glob.glob(f'{REPO}/_знания/живые-посты/*.txt'):
    if 'memes' in f: continue
    zhivye_post += [p.split('\n', 1)[1] if '\n' in p else '' for p in re.split(r'^=====[^\n]*\n?', open(f, encoding='utf-8').read(), flags=re.M) if p.strip()]
def nashi(d, vid=None):
    p = f'{d}/rezultaty.json' if os.path.isdir(d) else f'{OP}/{d}/rezultaty.json'
    if not os.path.exists(p): return []
    a = json.load(open(p, encoding='utf-8'))
    return [x.get('glavnoe') or x.get('tekst') or '' for x in a if (vid is None or x.get('vid') == vid)]
papki = sys.argv[1:] or ['A', 'B', 'G', 'G55', 'GK']
stolby = [('Живые рилсы', zhivye_rils), ('Живые посты', zhivye_post)] + [(os.path.basename(d.rstrip('/')), nashi(d)) for d in papki]
tab = [(n, mery(t)) for n, t in stolby]
klyuchi = list(tab[0][1].keys())
print('| мера | ' + ' | '.join(n for n, _ in tab) + ' |'); print('|---' * (len(tab) + 1) + '|')
for k in klyuchi: print(f'| {k} | ' + ' | '.join(str(m[k]) for _, m in tab) + ' |')
