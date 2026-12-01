// Контент-план v2 без базы и без модели: npx tsx scripts/test-kontent-plan.ts
import assert from 'node:assert/strict'
import { sobrat, semkaIz, temyPlana, drugayaStroka, hranimoeIz, staryyPlan, nachaloNedeli, krugFormatov, strokiTemy, PRAVILA, BEZ_LICA_PLAN, SEMKA_STROKI, type Vhod } from '../lib/kontent-plan/plan'
import { formatPo } from '../lib/generation/zh13/formaty'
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

ok('главная тема чаще всех, первый текст новичка постом, круг новичка из 4 форматов', () => {
  const t = temyPlana(sTemami.slice(0, 6))
  const o = sobrat(vhod({ niches: sTemami.slice(0, 6) }))
  const gl = o.vse.filter(s => s.tema === t.glavnaya).length
  assert.ok(gl >= 5, `главная ${gl} из ${o.vse.length}`)
  assert.equal(formatPo(sobrat(vhod({ nTekstov: 0 })).segodnya!.kod)!.vid, 'post', 'первый постом')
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

void seedIz
console.log(`все ${n} проверок контент-плана прошли`)
