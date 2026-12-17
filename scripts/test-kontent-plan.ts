// Контент-план v2 без базы и без модели: npx tsx scripts/test-kontent-plan.ts
import assert from 'node:assert/strict'
import { sobrat, semkaIz, temyPlana, graniPlana, TERAPIYA, temyIzProfilya, drugayaStroka, hranimoeIz, staryyPlan, nachaloNedeli, krugFormatov, strokiTemy, PRAVILA, BEZ_LICA_PLAN, SEMKA_STROKI, type Vhod } from '../lib/kontent-plan/plan'
import { formatPo, NE_NA_TYAZHELOM } from '../lib/generation/zh13/formaty'
import { dostupen } from '../lib/generation/zh13/smes'
import { tyazhelo19 } from '../lib/generation/zh13/tyazhelo'
import { osnovaIz, vstavitPriglashenie, strokaPriglasheniya, kogoIz, predlozhitRubriku, zhestkayaReklama } from '../lib/kontent-plan/osnova'
import { proverenyeVarianty } from '../lib/kontent-plan/osnova-ai'
import { dozvoleny } from '../lib/kontent-plan/semka'
import { GRUPPY, gruppaTemy } from '../lib/anketa'
import { estNeA } from '../lib/generation/zh13/pometki'
import { NE_DLYA_SMERTI, estSmertVhod } from '../lib/mysli-o-smerti'
import { peremeshat, seedIz } from '../lib/seed'
import { buildAuthorSettings } from '../lib/generation/settings'

let n = 0
const ok = (name: string, fn: () => void) => { fn(); n++; console.log('ok', name) }
const vseTemy = GRUPPY.flatMap(g => g.temy.map(t => t.tema))
const sTemami = vseTemy.filter(t => strokiTemy(t).length)
const vhod = (o: Partial<Vhod> = {}): Vhod => ({ userId: 'u1', niches: sTemami.slice(0, 4), semka: 'v_kadre', lichno: {}, nTekstov: 10, napisany: [], zanyatye: [], propuski: [], ...o })

ok('способ съемки из профиля и его же понимает генератор', () => {
  assert.equal(semkaIz('Пока без видео'), 'bez_lica'); assert.equal(semkaIz(''), 'bez_lica'); assert.equal(semkaIz(null), 'bez_lica')
  assert.equal(semkaIz('Голосом за кадром'), 'golos'); assert.equal(semkaIz('Снимаю видео'), 'v_kadre')
  for (const [s, str] of Object.entries(SEMKA_STROKI)) {
    assert.equal(semkaIz(str), s, `строка ${str}`)
    assert.equal(buildAuthorSettings({ video_attitude: str } as any).snimaetVideo, s === 'v_kadre', `генератор ${str}`)
  }
})

ok('темы плана: только со строками, главная первая, соседи из ее группы', () => {
  assert.ok(sTemami.length >= 10, `тем со строками ${sTemami.length}`)
  const t = temyPlana(['нет такой темы', ...sTemami.slice(0, 5)])
  assert.equal(t.glavnaya, sTemami[0])
  for (const s of t.sosedi) assert.equal(gruppaTemy(s), gruppaTemy(sTemami[0]))
  assert.equal(temyPlana(['нет такой темы']).glavnaya, null)
  assert.equal(sobrat(vhod({ niches: ['нет такой темы'] })).segodnya, null)
})

ok('100 психологов: без лица и голосом ни одного рилса с лицом, у снимающих каждый четвертый легкий, формат не подряд', () => {
  for (let i = 0; i < 100; i++) {
    const niches = peremeshat(sTemami, i).slice(0, 2 + (i % 6))
    const semka = (['bez_lica', 'golos', 'v_kadre'] as const)[i % 3]
    const o = sobrat(vhod({ userId: `u${i}`, niches, semka, nTekstov: i % 12 }))
    assert.ok(o.vse.length >= 5, `слотов ${o.vse.length} у ${i}`)
    const strok = new Set<string>()
    o.vse.forEach((s, j) => {
      const f = formatPo(s.kod)!
      assert.ok(f, s.kod)
      assert.ok(!f.trebuet, `план не ставит формат с требованием: ${s.kod}`)
      assert.ok(f.chastota !== 'redko' || BEZ_LICA_PLAN.includes(s.kod), `редкий ${s.kod}`)
      if (semka !== 'v_kadre' && f.vid === 'reels') assert.ok(BEZ_LICA_PLAN.includes(s.kod), `рилс с лицом ${s.kod} у ${semka}`)
      if (j > 0) assert.notEqual(s.kod, o.vse[j - 1].kod, `подряд ${s.kod}`)
      assert.ok(!strok.has(s.stroka), 'строка повторилась'); strok.add(s.stroka)
      assert.ok(!estNeA(s.stroka), `«не X, а Y» в строке: ${s.stroka}`)
      if (estSmertVhod(s.stroka, s.tema)) assert.ok(!NE_DLYA_SMERTI.has(s.kod) && f.cel !== 'spor', `юмор при смерти ${s.kod}`)
      if (s.metka === 'legkiy') assert.ok(BEZ_LICA_PLAN.includes(s.kod))
    })
    if (semka === 'v_kadre' && i % 12 >= PRAVILA.novichok_do) assert.ok(o.vse.some(s => s.metka === 'legkiy'), 'легкий день есть')
  }
})

ok('ревью 17.12: план и «Другая тема» не дают шутку на тяжелой теме, новый формат план не сдвигает', () => {
  const usl = (s: { tema: string; stroka: string }) => ({ fakty: false, scena: false, tema: s.tema, video: true, smert: estSmertVhod(s.stroka, s.tema), tyazhelo: tyazhelo19({ tema: s.tema, primery: [s.stroka] }) })
  let drugih = 0
  for (let i = 0; i < 300; i++) {
    const niches = peremeshat(sTemami, i).slice(0, 2 + (i % 8)), v = vhod({ userId: `t${i}`, niches, semka: 'v_kadre', nTekstov: 6 + i % 60 })
    for (const s of sobrat(v).vse) {
      assert.notEqual(s.kod, 'reakciya', 'план сам ее не ставит')
      if (NE_NA_TYAZHELOM.has(s.kod)) assert.ok(dostupen(formatPo(s.kod)!, usl(s)), `${s.kod} на «${s.tema}»`)
      const d = drugayaStroka(v, { ...s, kod: 'reakciya' }, [])
      if (d) { drugih++; assert.ok(dostupen(formatPo('reakciya')!, usl(d)), `другая тема: ${d.tema}`) }
    }
  }
  assert.ok(drugih > 100)
  assert.ok(dozvoleny('v_kadre').includes('reakciya') && !dozvoleny('bez_lica').includes('reakciya'), 'в «Другой формат» есть, без видео нет')
})

ok('грани главной темы в 8 из 10, первый текст новичка постом, круг новичка из 4 форматов', () => {
  const g = graniPlana(sTemami.slice(0, 6))
  const o = sobrat(vhod({ niches: sTemami.slice(0, 6) }))
  const gl = o.vse.filter(s => g.grani.includes(s.tema)).length
  assert.ok(gl >= 8 || !g.drugie.length, `грани ${gl} из ${o.vse.length}`)
  assert.equal(formatPo(sobrat(vhod({ nTekstov: 0 })).segodnya!.kod)!.vid, 'post', 'первый постом')
  for (let i = 0; i < 30; i++) assert.equal(formatPo(sobrat(vhod({ userId: `f${i}`, niches: peremeshat(sTemami, i).slice(0, 6), nTekstov: 0 })).segodnya!.kod)!.cel, 'uznavanie', 'первый пост не спор')
  assert.ok(krugFormatov('v_kadre', {}, 0).length <= 4)
  const k = krugFormatov('v_kadre', {}, 0)
  assert.ok(k.some(x => formatPo(x)!.vid === 'reels') && k.some(x => formatPo(x)!.vid === 'post'), `новичку и рилс, и пост: ${k}`)
  assert.equal(krugFormatov('v_kadre', { perevod: 6 }, 20)[0], 'perevod', 'что заходит, первым')
  assert.ok(!krugFormatov('v_kadre', { rol: -4 }, 20).includes('rol'), 'что не заходит, вон')
})

ok('написанные и занятые строки не повторяются, пропуск уходит в конец, невзятый до 7 дней первым', () => {
  const v0 = vhod()
  const o0 = sobrat(v0)
  const s0 = o0.segodnya!
  const now = Date.parse('2026-12-01T12:00:00Z')
  const napisan = { slot: s0.id, tema: s0.tema, stroka: s0.stroka, kod: s0.kod, postId: 'p1', created: '2026-11-29T10:00:00Z', vzyat: false }
  const o1 = sobrat({ ...v0, napisany: [napisan], now })
  assert.equal(o1.nezabran?.postId, 'p1', 'невзятый первым')
  assert.ok(!o1.vse.some(s => s.stroka === s0.stroka), 'написанная строка не повторяется')
  assert.equal(sobrat({ ...v0, napisany: [{ ...napisan, created: '2026-11-20T10:00:00Z' }], now }).nezabran, null, 'старше 7 дней не держим')
  assert.equal(sobrat({ ...v0, napisany: [{ ...napisan, vzyat: true }], now }).nezabran, null, 'взятый не держим')
  const o2 = sobrat({ ...v0, propuski: [s0.id] })
  assert.notEqual(o2.segodnya!.id, s0.id); assert.equal(o2.vse[o2.vse.length - 1].id, s0.id, 'пропуск в конце')
  const o3 = sobrat({ ...v0, zanyatye: [s0.stroka] })
  assert.ok(!o3.vse.some(s => s.stroka === s0.stroka), 'строка из текстов мимо плана не повторяется')
  const d = drugayaStroka(v0, s0, [])!
  assert.ok(d && d.stroka !== s0.stroka && d.kod === s0.kod, 'другая тема: другая строка, тот же формат')
  // очередь стабильна: те же данные, тот же план
  assert.deepEqual(sobrat(v0).vse.map(s => s.id), o0.vse.map(s => s.id))
})

ok('хранимое: массив старого плана не v2, мусор отбрасывается', () => {
  assert.deepEqual(hranimoeIz([{ day: 1 }]), { versiya: 'v2', propuski: [], ritm: 2, staryy: [{ day: 1 }] })
  assert.deepEqual(hranimoeIz([]), { versiya: 'v2', propuski: [], ritm: 2 })
  assert.deepEqual(hranimoeIz({ versiya: 'v2', propuski: ['sabc', 'DROP TABLE', 5], ritm: 4 }), { versiya: 'v2', propuski: ['sabc'], ritm: 4 })
  assert.equal(hranimoeIz({ ritm: 7 }).ritm, 2)
  // неделя с понедельника по Москве: вторник 01.12 15:00 МСК -> понедельник 30.11 00:00 МСК
  assert.equal(new Date(nachaloNedeli(Date.parse('2026-12-01T12:00:00Z'))).toISOString(), '2026-11-29T21:00:00.000Z')
})

ok('ревью 01.12: старый план сохраняется, первый текст не на строке о смерти, другая тема подходит к формату', () => {
  const star = [{ day: 1, topic: 'а', done: true }]
  const h = hranimoeIz(star)
  assert.deepEqual(h.staryy, star, 'массив уходит в staryy')
  assert.deepEqual(staryyPlan({ ...h, propuski: ['sabc'] }), star, 'откат флага вернет старый план')
  assert.deepEqual(staryyPlan(star), star); assert.deepEqual(staryyPlan(null), [])
  // темы, где есть строки о мыслях о смерти
  const sm = sTemami.filter(t => strokiTemy(t).some(x => estSmertVhod(x, t)))
  assert.ok(sm.length, 'есть темы со строками о смерти')
  // у не новичка строки о смерти в плане есть, но с запретом юмора и спора
  assert.ok(Array.from({ length: 60 }, (_, i) => sobrat(vhod({ userId: `m${i}`, niches: [sm[i % sm.length]], nTekstov: 3 })).vse).flat().some(x => x.zapret), 'строки о смерти вернулись после первого текста')
  for (let i = 0; i < 200; i++) {
    const o = sobrat(vhod({ userId: `n${i}`, niches: [sm[i % sm.length]], nTekstov: 0 }))
    assert.ok(o.segodnya && !estSmertVhod(o.segodnya.stroka, o.segodnya.tema), `первый текст на строке о смерти у n${i}`)
    // у новичка любой слот может стать первым (пропуск, «Весь план»): строк о смерти нет ни в одном
    for (const s1 of o.vse) assert.ok(!estSmertVhod(s1.stroka, s1.tema), `новичок n${i}: строка о смерти в очереди`)
    const d1 = drugayaStroka(vhod({ userId: `n${i}`, niches: [sm[i % sm.length]], nTekstov: 0 }), { ...o.segodnya!, kod: 'p_portret' }, [])
    if (d1) assert.ok(!estSmertVhod(d1.stroka, d1.tema), `новичок n${i}: другая тема о смерти`)
    for (const s0 of o.vse) {
      if (estSmertVhod(s0.stroka, s0.tema)) assert.ok(s0.zapret?.includes('rol') && s0.zapret.includes('p_razoblachenie'), 'запрет юмора и спора')
      else assert.equal(s0.zapret, undefined)
    }
  }
  const t = sm[0]
  const v = vhod({ niches: [t] })
  let s0 = { id: 'sx', tema: t, stroka: strokiTemy(t)[0], kod: 'rol', metka: null }
  for (let i = 0; i < strokiTemy(t).length + 2; i++) {
    const d = drugayaStroka(v, s0, [])
    if (!d) break
    assert.ok(!estSmertVhod(d.stroka, d.tema), 'роль не получает строку о смерти')
    s0 = { ...s0, stroka: d.stroka }
  }
})

ok('строки банка, которые видит психолог: без «не X, а Y», без ё и тире', () => {
  const plohie = sTemami.flatMap(t => strokiTemy(t)).filter(s => /[ёЁ—–]/.test(s))
  assert.equal(plohie.length, 0, plohie.slice(0, 3).join(' | '))
})

ok('v3: смесь задач, грани из «Основы», рубрика, спора у новичка нет', () => {
  const grani = sTemami.slice(3, 9)
  const v = vhod({ niches: sTemami.slice(0, 12), grani, nTekstov: 12, rubrika: { imya: 'Что слышит психолог', kak: '', kod: 'slyshit' }, semka: 'bez_lica' })
  const o = sobrat(v)
  assert.ok(o.vse.filter(s => grani.includes(s.tema)).length >= 8, 'грани 8 из 10')
  const vidy = o.vse.map(s => s.vid)
  assert.ok(vidy.filter(x => x === 'uznat' || x === 'rubrika').length >= 4, `узнать: ${vidy}`)
  assert.ok(vidy.filter(x => x === 'polza').length >= 2, `польза: ${vidy}`)
  const r = o.vse.find(s => s.vid === 'rubrika')
  assert.ok(r && r.kod === 'slyshit' && r.rubrika === 'Что слышит психолог', 'выпуск рубрики своим форматом')
  for (const s0 of o.vse) {
    const f = formatPo(s0.kod)!
    if (s0.vid === 'polza') assert.equal(f.cel, 'polza', s0.kod)
    if (s0.vid === 'spor') assert.equal(f.cel, 'spor', s0.kod)
    if (s0.vid === 'terapiya') assert.ok(TERAPIYA.includes(s0.kod), s0.kod)
  }
  // у новичка спора нет
  for (let i = 0; i < 30; i++) assert.ok(!sobrat(vhod({ userId: `sp${i}`, niches: peremeshat(sTemami, i).slice(0, 8), nTekstov: 0 })).vse.slice(0, PRAVILA.novichok_do).some(s => s.vid === 'spor'), 'спор у новичка')
})

ok('v3: приглашения по правилу: не раньше 6-го текста, 7 дней между, не больше 3 в месяц', () => {
  const now = Date.parse('2026-12-01T09:00:00Z')
  const grani = sTemami.slice(0, 5)
  for (const ritm of [1, 2, 4] as const) {
    for (let i = 0; i < 40; i++) {
      const v = vhod({ userId: `pr${i}`, niches: sTemami.slice(0, 10), grani, nTekstov: i % 9, priglashat: true, ritm, now })
      const o = sobrat(v)
      const shag = 7 / ritm
      const pr = o.vse.map((s, j) => ({ s, j })).filter(x => x.s.prigl)
      for (const x of pr) {
        assert.ok(v.nTekstov + x.j + 1 >= PRAVILA.prigl.sTeksta, `рано: текст ${v.nTekstov + x.j + 1}`)
        assert.equal(x.s.vid, 'uznat', 'только на узнать себя')
        assert.ok(grani.includes(x.s.tema), 'только на боль')
      }
      for (let k = 1; k < pr.length; k++) assert.ok((pr[k].j - pr[k - 1].j) * shag >= 7 - 1e-9, `чаще недели при ритме ${ritm}`)
      // не больше трех в любом календарном месяце по датам слотов
      const mes = new Map<string, number>()
      for (const x of pr) { const d = new Date(now + x.j * shag * 86400000 + 3 * 3600000); const m = `${d.getUTCFullYear()}-${d.getUTCMonth()}`; mes.set(m, (mes.get(m) || 0) + 1) }
      for (const [m, c] of mes) assert.ok(c <= 3, `${c} в месяце ${m}`)
    }
  }
  const v = vhod({ niches: sTemami.slice(0, 10), grani, nTekstov: 10, priglashat: true, ritm: 2, now })
  const o = sobrat(v)
  const p1 = o.vse.find(s => s.prigl)
  assert.ok(p1, 'приглашение есть у опытного')
  assert.ok(!sobrat({ ...v, priglashat: false }).vse.some(s => s.prigl), 'выключено: нет')
  // прошлое приглашение по плану 3 дня назад: следующее не раньше чем через 7 дней
  const bylo = { slot: 'sx1', tema: grani[0], stroka: 'x', kod: 'ekran', postId: 'p1', created: new Date(now - 3 * 86400000).toISOString(), vzyat: true, prigl: true }
  const o2 = sobrat({ ...v, napisany: [bylo] })
  const j2 = o2.vse.findIndex(s => s.prigl)
  assert.ok(j2 < 0 || 3 + j2 * 3.5 >= 7, `после прошлого приглашения рано: слот ${j2}`)
})

ok('основа: хранимое чистится, приглашение встает в конец подписи перед «История собирательная», у поста абзацем', () => {
  const t = sTemami[0]
  const o = osnovaIz({ bol: 'Для тех — кто всё тянет', grani: [t, 'нет такой', 5], zapis: { kak: 'tg', adres: '@anna_psy' }, priglasheniya: ['Приходите, скидка 20%', 'С этим я работаю'], rubrika: { imya: 'X', kod: 'нет' }, mysor: 1 })
  assert.equal(o.bol, 'Для тех, кто все тянет')
  assert.deepEqual(o.grani, [t])
  assert.deepEqual(o.priglasheniya, ['С этим я работаю'], 'реклама вырезана')
  assert.equal(o.rubrika, undefined, 'рубрика с несуществующим форматом не берется')
  assert.equal((o as any).mysor, undefined)
  assert.equal(osnovaIz({ zapis: { kak: 'tg', adres: 'https://site.ru, скидка 50%' } }).zapis?.adres, undefined, 'адрес не ник не хранится')
  assert.equal(osnovaIz({ zapis: { kak: 'direct', adres: '@anna_psy' } }).zapis?.adres, undefined, 'у директа адреса нет')
  assert.equal(strokaPriglasheniya({ ...o, zapis: { kak: 'net' } }, 0), null, 'некуда вести: нет приглашения')
  assert.equal(strokaPriglasheniya(o, 0), 'С этим я работаю. Записаться можно в Telegram: @anna_psy.')
  const r = vstavitPriglashenie({ tekst: 'Текст ролика\n\nПодпись: Про это.\nИстория собирательная', glavnoe: 'Текст ролика', podpis: 'Про это.\nИстория собирательная' }, 'reels', 'Приходите.')
  assert.equal(r.podpis, 'Про это.\n\nПриходите.\nИстория собирательная')
  assert.ok(r.tekst.endsWith('Приходите.\nИстория собирательная'))
  const p = vstavitPriglashenie({ tekst: 'Заголовок\n\nТело поста', glavnoe: 'Заголовок\n\nТело поста', podpis: '' }, 'post', 'Приходите.')
  assert.equal(p.tekst, 'Заголовок\n\nТело поста\n\nПриходите.')
  const pusto = vstavitPriglashenie({ tekst: 'Ролик\n\nПодпись:', glavnoe: 'Ролик', podpis: '' }, 'reels', 'Приходите.')
  assert.ok(pusto.tekst.endsWith('Подпись: Приходите.'), pusto.tekst)
  for (const x of ['Последние места в декабре', 'Гарантирую результат', 'Лучший психолог города', 'Цена 3000 руб']) assert.ok(zhestkayaReklama(x), x)
  assert.ok(!zhestkayaReklama('С таким ко мне часто приходят'))
})

ok('основа: фразы модели через код, рубрика по съемке и вкусу', () => {
  const temy = sTemami.slice(0, 8)
  const v = proverenyeVarianty([
    { fraza: 'для женщин, которые все тянут на себе', grani: [...temy.slice(0, 4), 'чужая тема'] },
    { fraza: 'для взрослых из деструктивных семей', grani: temy },
    { fraza: 'для взрослых из деструктивных семей, которые боятся крика', grani: temy },
    { fraza: 'для тех, у кого тревожное расстройство', grani: temy },
    { fraza: 'для тех, кому важен не результат, а процесс', grani: temy },
    { fraza: 'людям, которые устали', grani: temy },
    { fraza: 'Для женщин, которые все тянут на себе.', grani: temy },
    { fraza: 'для мам, которые уже злятся на любое «мам', grani: temy },
    { fraza: 'для тех, кто головой все понимает, но ничего не меняется', grani: temy },
    { fraza: 'для женщин, которые устали быть сильными', grani: temy },
  ], temy)
  // копия примера целиком выкинута, а та же ниша своими словами проходит (живые шапки 02.12: ярлык из жизни)
  assert.equal(v.length, 2, JSON.stringify(v))
  assert.equal(v[0].fraza, 'Для женщин, которые все тянут на себе')
  assert.equal(v[1].fraza, 'Для взрослых из деструктивных семей, которые боятся крика')
  assert.deepEqual(v[0].grani, temy.slice(0, 4))
  assert.equal(kogoIz('Для взрослых из деструктивных семей'), 'для взрослых из деструктивных семей')
  assert.equal(kogoIz('Для тех, кто все тянет'), '')
  const r1 = predlozhitRubriku({ mozhno: dozvoleny('bez_lica'), lichno: {} })!
  assert.ok(dozvoleny('bez_lica').includes(r1.kod), r1.kod)
  const r2 = predlozhitRubriku({ mozhno: dozvoleny('v_kadre'), lichno: { vrednye: 6 }, bol: 'Для мам подростков, которые боятся' })!
  assert.equal(r2.kod, 'vrednye'); assert.equal(r2.imya, 'Вредные советы для мам подростков')
  assert.notEqual(predlozhitRubriku({ mozhno: dozvoleny('v_kadre'), lichno: {}, krome: [r2.kod] })?.kod, undefined)
  assert.equal(predlozhitRubriku({ mozhno: [], lichno: {} }), null)
})

ok('старые анкеты: темы свободным текстом находят похожие темы анкеты, иначе группы', () => {
  assert.deepEqual(temyIzProfilya({ niches: [sTemami[0], 'свое что-то'] }), [sTemami[0]])
  const t = temyIzProfilya({ niches: ['Тревожность и панические атаки у взрослых'] })
  assert.ok(t.length && t.every(x => strokiTemy(x).length), `похожие: ${t}`)
  assert.ok(t.some(x => /тревог|паник/i.test(x)), `по словам: ${t}`)
  const g = temyIzProfilya({ niches: ['zzz'], klienty: { groups: ['deti'] } })
  assert.ok(g.length && g.every(x => gruppaTemy(x) === 'deti'), `группы: ${g}`)
  assert.deepEqual(temyIzProfilya({}), [])
})

void seedIz
console.log(`все ${n} проверок контент-плана прошли`)
