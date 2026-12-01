# -*- coding: utf-8 -*-
# Вычитка банка живых строк 01.12 (строка ситуации становится темой дня в плане, психолог видит ее как есть).
# Таблица было / стало / почему в vychitka.json (ее же читает scripts/test-zh13.ts). Правка последним слоем сборки:
# zhivye.py после живых строк 27.11, строк Арины и Инстаграма 28.11 меняет строку во всех списках темы
# (situacii, vokrug, situacii_dopisany, ot_ariny) в ANKETA-DANNYE.json, lib/anketa/dannye.json и ANKETA-DANNYE.md.
# Источники (v1.json, temy.py, neytral.py, zhivye-2026-11-2x/*.json) не трогаем: там строка стоит рядом с цитатой
# и ссылкой, а пересборка из них все равно проходит через эту таблицу. stalo null: строку убрать.
# Ключ, который не нашелся ни в одной теме (ни старой строки, ни новой), роняет сборку: опечатка или источник сменился.
import json, os

ZAMENY = {z['bylo']: z['stalo'] for z in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'vychitka.json'), encoding='utf-8'))['zameny']}

POLYA = ('situacii', 'vokrug', 'situacii_dopisany', 'ot_ariny')


def vychitat(d, norm, naideno):
    """Меняет строки тем по ZAMENY; после замены убирает повтор (иначе повторная сборка дописала бы
    старую строку Инстаграма, и после замены вышло бы две одинаковых)."""
    for g in d['gruppy']:
        for t in g['temy']:
            for pole in POLYA:
                if pole not in t:
                    continue
                out, est = [], set()
                for x in t[pole]:
                    if x in ZAMENY:
                        naideno.add(x)
                        x = ZAMENY[x]
                        if x is None:
                            continue
                    if norm(x) in est:
                        continue
                    est.add(norm(x))
                    out.append(x)
                t[pole] = out
                # повторная сборка поверх уже вычитанного файла: старой строки нет, есть новая
                naideno.update(k for k, v in ZAMENY.items() if v in out)
