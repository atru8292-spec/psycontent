// zh13 без модели и без базы: форматы, опоры, образцы, промпт, разбор ответа, проверка качества, флаг, тревога.
//   npx tsx scripts/test-zh13.ts [путь к rezultaty-zh13.json опыта]   (с файлом: разбор и проверка на сохраненных текстах)
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { FORMATY, formatPo, formatVybor, vybratAuto, KRUG_AUTO, imyaNaEkrane, korotkoNaEkrane } from '../lib/generation/zh13/formaty'
import { OPORY, oporyPsihologa, vybratOporu } from '../lib/generation/zh13/opory'
import { prompt13, SO_SCENOY, BEZ_SYUZHETA } from '../lib/generation/zh13/prompt'
import { estSmert, estSmertVhod, frazySposob, netPomoshchi, PRAVILO_SMERT, NE_DLYA_SMERTI, vyrezatSposob, estPomosh, pomoshVKonce, FRAZA_POMOSHCHI, estPrizyv, oSmerti } from '../lib/mysli-o-smerti'
import { parseCarouselText } from '../lib/carousel/parse'
import { pometitSposob, estNeA } from '../lib/generation/zh13/pometki'
import { HODY, HOD_FORMATY, vybratHod } from '../lib/generation/zh13/hody'
import { razobrat } from '../lib/generation/zh13/razbor'
import { ekranProblemy, proverit, povtoryOborotov, podpisMoral, podpisVopros, podpisVoprosPloho, podpisPereskaz, dolyaPereskaza } from '../lib/generation/zh13/proverka'
import { podobrat, avtorIz, primeryZhizni } from '../lib/generation/zh13/pishi'
import { predstavlenie } from '../lib/generation/zh13/predstavlenie'
import { tipPodpisi, podpisZadanie, podpisBlok, TIPY_PODPISI, GLUBOKO } from '../lib/generation/zh13/podpis'
import { seedIz, peremeshat, sdvigIz } from '../lib/seed'
import { anketaTopics } from '../lib/first-topic'
import { zh13Dlya } from '../lib/generation/zh13/flag'
import { vysheePoroga } from '../lib/generation/zh13/kachestvo-db'
import { situaciiTemy, temaAnkety, GRUPPY, OBSHAYA as OBSHAYA_T } from '../lib/anketa'
import dannyeZh13 from '../lib/generation/zh13/dannye.json'
import { pometit, rubrikaVoprosov, pometitKopiyuZhizni, pometitRod, pometitShtamp } from '../lib/generation/zh13/pometki'
import { TEKSTY_PRAVOK, paryDlya, gruppaPar } from '../lib/generation/zh13/pravki'
import { progonSmesi } from './zh13-smes'
import { dostupen, tyazhelayaTema, dlyaAvto, lichnyeFormaty, vybratFormat, BEZ_LICA, POVOD } from '../lib/generation/zh13/smes'
import { KARUSELI_CHASTO, KARUSELI_INOGDA, SOBIR_ZH13, sobirVPodpis } from '../lib/generation/zh13/pishi'
import zh6Formaty from '../lib/generation/zh6/formaty.json'
import { scenaDlya, scenaBlok, SCENY, svestiRepliki, replikiTochno, strokaRepliki } from '../lib/generation/zh13/sceny'
import { pometitObrashcheniya } from '../lib/generation/zh13/pometki'
import { podpisPerevertysh, povtorSoveta, moralKonca } from '../lib/generation/zh13/proverka'

let n = 0
const ok = (name: string, fn: () => void) => { fn(); n++; console.log('ok', name) }

ok('30 форматов (карусель одна, на zh6), у каждого цель и хук, коды разные, у каждого zh13 есть 2-3 образца', () => {
  assert.equal(FORMATY.length, 53)
  assert.equal(new Set(FORMATY.map(f => f.kod)).size, 53)
  {
    const e = (t: string) => ekranProblemy(t).problemy.join(',')
    assert.equal(e('Кадр 1: Ребенок уснул, а я все равно не могу расслабиться.\nКадр 2: Вы все еще прислушиваетесь: сейчас позовет. Даже в тишине вы остаетесь на дежурстве.'), 'ekran_golos')
    assert.equal(e('Кадр 1: Мне стыдно просить его писать.\nКадр 2: Тебе просто важно понимать, когда он напишет. Иначе «я занят» звучит как «ты мне надоела».'), 'ekran_golos,ekran_obyasnyaet')
    assert.equal(e('Кадр 1: Я жду, когда ребенок уснет, чтобы побыть без него,\nКадр 2: а потом сплю все меньше, лишь бы это время не заканчивалось.'), '')
    assert.equal(e('Кадр 1: Ты стыдишься просить его предупреждать,\nКадр 2: а сама успеваешь поверить, что он тебя разлюбил.'), '')
    assert.equal(e('Кадр 1: одна надпись на весь ролик'), '')
    assert.equal(e('Нет кадров'), 'ekran_kadry')
    assert.equal(e('Кадр 1: Я просто устала\nКадр 2: Ты злишься третий год'), '', 'фраза зрителя и короткий ответ это два голоса по задумке')
    assert.equal(e('Кадр 1: Как выглядит усталость?\nКадр 2: 1. Травма от будильника\n2. Пустота'), '')
  }
  assert.ok(!FORMATY.some(f => f.kod === 'pov_assoc') && formatPo('pov_assoc')?.vid === 'reels' && !formatVybor('pov_assoc') && formatVybor('ekran'), 'ассоциации убраны из выбора 17.12, старые тексты открываются, заново не пишутся')
  for (const f of FORMATY) { assert.ok(['uznavanie', 'polza', 'spor', 'doverie'].includes(f.cel), f.kod); assert.ok(f.huki.length, f.kod) }
  for (const k of ['pov_assoc', 'pov_scenka', 'golos', 'vrednye', 'sebe20', 'slyshit', 'dve_zhizni', 'film_bez', 'film_lico', 'spor', 'pravila', 'istoriya']) assert.ok(formatPo(k), k)
  assert.deepEqual(FORMATY.filter(f => f.vid === 'carousel').map(f => [f.kod, f.zh6]), [['karusel', true], ['karusel_sovet', undefined], ['karusel_prorab', undefined], ['karusel_chuvstvo', undefined], ['karusel_nachalo', undefined], ['karusel_tozhe', undefined], ['karusel_perevod', undefined], ['karusel_mysl', undefined], ['karusel_tipy', undefined], ['karusel_krug', undefined]])
  assert.equal(FORMATY[0].kod, 'mysl')
  for (const f of FORMATY.filter(f => !f.zh6)) {
    const o = podobrat(f, 'Тревога и накручивание', situaciiTemy('Тревога и накручивание'), false, 1, new Set())
    assert.ok(o.length >= 2, `${f.kod}: образцов ${o.length}`)
    if (['pov_assoc', 'golos', 'vrednye', 'spor', 'pravila'].includes(f.kod)) assert.ok(o.some(x => x.id.startsWith('insta:')), `${f.kod}: нет находок insta`)
    if (f.vid === 'post') assert.ok(!o.some(x => x.format === 'carousel'), `${f.kod}: у поста образец-карусель`)
    assert.ok(!o.some(x => x.mat), `${f.kod}: мат без разрешения`)
  }
  for (const k of KRUG_AUTO) assert.ok(formatPo(k), k)
})

ok('«Подбери сам» по кругу, два последних формата пропускаются', () => {
  assert.equal(vybratAuto(0, []), 'mysl')
  assert.notEqual(vybratAuto(0, ['mysl']), 'mysl')
  const k = vybratAuto(1, ['sessiya', 'karusel'])
  assert.ok(!['sessiya', 'karusel'].includes(k))
})

ok('опоры: у всех 12 подходов по 10, без рода, подряд не повторяются', () => {
  assert.equal(Object.keys(OPORY).length, 12)
  for (const [k, v] of Object.entries(OPORY)) {
    assert.equal(v.length, 10, k)
    for (const o of v) assert.ok(!/(?<!\p{L})(должна|никчемная|успела|сама|устала)(?!\p{L})/iu.test(o), `${k}: ${o}`)
  }
  const o = oporyPsihologa(['КПТ', 'Гештальт'])
  assert.equal(o.length, 20)
  assert.equal(o[0], OPORY['КПТ'][0]); assert.equal(o[1], OPORY['Гештальт'][0])
  assert.equal(oporyPsihologa([])[0], OPORY['Интегративный'][0])
  let prev: string[] = []
  for (let i = 0; i < 30; i++) { const x = vybratOporu(o, i, prev); assert.ok(!prev.slice(0, 3).includes(x)); prev = [x, ...prev] }
})

const profil = { author_gender: 'female', reader_address: 'ty', profanity: 'no', approaches: ['КПТ'], niches: ['Тревога и накручивание'],
  klienty: { groups: ['trevoga'], age: ['25-45'], gender: 'Все', format: ['Индивидуально'] }, tone_verbal: 'Слушай, давай разберемся спокойно' }

ok('промпт: образцы, опора, ритм своего формата, без названия подхода, род читателя, «Подойдет еще»', () => {
  const a = avtorIz(profil)
  assert.equal(a.vy, false); assert.equal(a.mat, 'strogo', 'явное «нет» строгое'); assert.deepEqual(a.gruppy, ['Тревога и стресс'])
  assert.equal(avtorIz({ ...profil, profanity: null }).mat, 'net', 'не выбрано: как раньше')
  {
    // знакомство 27.11: манера, о себе, строгий запрет, мужской род читателя
    const b = avtorIz({ ...profil, manera: ['ironiya', 'pryamo', 'lishnee', 'berezhno'], disclosure: 2, klienty: { ...profil.klienty, gender: 'В основном мужчины' } })
    assert.deepEqual(b.manera, ['ironiya', 'pryamo'], 'не больше двух известных')
    assert.equal(b.oSebe, 'rabota')
    assert.equal(avtorIz(profil).oSebe, null, 'disclosure не задан: строки нет')
    const f0 = FORMATY.find(f => !f.zh6)!
    const pb = prompt13(b, { f: f0, tema: 'Тревога', mysl: null, primery: [], opora: OPORY['КПТ'][0], huk: '', obrazcy: [], kusok: 'кусок' }).user
    assert.ok(/Как ты подаешь: с иронией.*; и прямо/.test(pb), 'манера в промпте')
    assert.ok(/Про семью и личную жизнь не пишешь; про работу можно: «ко мне приходят».*учебу и свою терапию упоминай, только если они есть в мысли автора/.test(pb), 'о себе в промпте')
    assert.ok(/даже «блин» и «жопа» не пиши/.test(pb), 'строгий запрет')
    assert.ok(/в основном мужчины: к читателю пиши в мужском роде/.test(pb), 'мужской род читателя')
    const pa = prompt13(avtorIz({ ...profil, profanity: null }), { f: f0, tema: 'Тревога', mysl: null, primery: [], opora: OPORY['КПТ'][0], huk: '', obrazcy: [], kusok: 'кусок' }).user
    assert.ok(!/Как ты подаешь|О себе/.test(pa) && /Без мата\./.test(pa), 'старый профиль без изменений')
  }
  for (const f of FORMATY.filter(f => !f.zh6)) {
    const obr = podobrat(f, 'Тревога и накручивание', [], false, 0, new Set())
    const p = prompt13(a, { f, tema: 'Тревога и накручивание', mysl: null, primery: ['партнер не отвечает час, а в голове уже авария', 'мама говорит: «это от усталости»'], opora: OPORY['КПТ'][0], huk: 'Первая фраза: вопрос.', obrazcy: obr, kusok: 'кусок' })
    assert.ok(!/КПТ(?!СР)|когнитив/i.test(p.user), 'название подхода в промпте')
    assert.ok(p.user.includes('<живой кусок>'))
    assert.ok(p.user.includes('без рода'))
    assert.ok(p.user.includes('Подойдет еще:'))
    assert.equal(p.user.includes('Как снять:'), f.vid === 'reels', f.kod)
    assert.equal(p.user.includes('Основной текст не заканчивай вопросом'), f.kod !== 'voprosy', f.kod)
    // подпись 28.11: 3-5 фраз про то, что стоит за роликом, конкретный вопрос в конце можно
    if (f.vid !== 'post') assert.ok(p.user.includes('Подпись не пересказывает ролик') && p.user.includes('говорит со зрителем, а не про героев ролика') && (GLUBOKO.has(f.kod) || p.user.includes('3-5 коротких фраз')) && !p.user.includes('одна-две строки'), f.kod)
    if (GLUBOKO.has(f.kod)) { const b = podpisBlok(podpisZadanie(f.kod, 3, 'x'), false); assert.ok(!p.user.includes('одна-две строки') && !p.user.includes('3-5 коротких фраз под роликом'), f.kod); assert.ok(b.includes('на «ты»') && !b.includes('{lico}'), b); assert.ok(b.includes('90-150 слов') && b.includes('разговор по душам') && b.includes('понимает как психолог') && !b.includes('3-5 коротких фраз') && !b.includes('подруге'), b) }
    assert.ok(!p.user.includes('{huk}'))
    // рилсы R1: без «как сказал бы вслух»; понятность: одна строка и 3-4 пары под формат
    assert.ok(!p.user.includes('как сказал бы вслух'), f.kod)
    assert.ok(p.user.includes('Пиши так, чтобы зритель понял каждую фразу с первого раза'))
    const par = (p.user.match(/^Было: «/gm) || []).length
    assert.ok(par >= 3 && par <= 4, `${f.kod}: пар ${par}`)
    assert.ok(!p.user.includes('Светину дочку'), 'пример вопросов маме в промпте')
    // живые строки темы образцом, свою ситуацию писатель придумывает (27.11)
    assert.ok(p.user.includes('Так эта тема выглядит в жизни у живых людей: партнер не отвечает час, а в голове уже авария; мама говорит: «это от усталости».'), f.kod)
    // 27.11 после прогона: «оттолкнись от одной из строк» (строки у психологов разные), у формата без сюжета свое;
    // 28.11: «оттолкнись» только у форматов со сценой, у форматов мысли строка подсказкой, сцена не обязательна
    if (f.kod === 'pov_assoc') assert.ok(p.user.includes('бери такое же, но свое') && !p.user.includes('Оттолкнись'), f.kod)
    else if (SO_SCENOY.has(f.kod)) assert.ok(p.user.includes('Оттолкнись от этого: та же жизнь, но свои детали и свои слова.') && p.user.includes('Покажи прямой речью, что человек в этот момент правда думает') && !p.user.includes('Сцена не обязательна'), f.kod)
    else assert.ok(p.user.includes('Это подсказка, о чем говорить') && p.user.includes('Сцена не обязательна: хватит примера в одну фразу') && !p.user.includes('Оттолкнись'), f.kod)
    assert.ok(!p.user.includes('Текст держится на ситуации'), `${f.kod}: правило понятности снова требует ситуацию`)
    assert.ok(!p.user.includes('мысли о смерти'), `${f.kod}: правило о смерти без повода`)
    assert.ok(p.user.includes('Как ты смотришь на людей (это твой взгляд; что писать, сказано выше)'), f.kod)
    // 28.11, разбор живых залетевших: находка, уверенно, конец без совета (кроме форматов, где совет и есть текст);
    // «боится сказать вслух» рождало формулу «мысль, которую страшно произнести» в 9 из 38 текстов
    if (['rol', 'vrednye', 'p_antisovet'].includes(f.kod)) { assert.ok(p.user.includes('Находка видна через абсурд') && !p.user.includes('Это живая речь в камеру'), `${f.kod}: своя находка роли`); continue }
    assert.ok(p.user.includes('Главное в тексте одна находка') && !p.user.includes('учитывать, что в жизни бывает по-разному') && !p.user.includes('боится сказать вслух'), f.kod)
    if (['pravila', 'p_voprosy'].includes(f.kod)) assert.ok(p.user.includes('Советы или вопросы здесь и есть текст'), f.kod)
    else assert.ok(p.user.includes('совет, разрешение и вопрос к себе в конце не нужны'), f.kod)
    assert.ok(!/оговорк\p{L}* (?:где|когда)/u.test(p.user), `${f.kod}: формат снова просит оговорку`)
    assert.ok(p.system.includes('Сессии остаются в кабинете'), f.kod)
    assert.ok(!p.user.includes('Ситуация, от которой можно оттолкнуться'), f.kod)
    if (f.vid === 'post') assert.ok(!p.user.includes('Так звучат живые подписи'))
  }
  const z = { ...profil, klienty: { ...profil.klienty, gender: 'В основном женщины' } }
  const p2 = prompt13(avtorIz(z), { f: FORMATY[0], tema: 'Т', mysl: null, primery: [], opora: 'о', huk: '', obrazcy: [], kusok: 'к' })
  assert.ok(!p2.user.includes('без рода'))
})

ok('своя мысль: текст из мысли, смысл не меняется, ситуация и опора только если подходят', () => {
  const p = prompt13(avtorIz(profil), { f: FORMATY[0], tema: null, mysl: 'Тревога не враг, она сторож', primery: ['ситуация'], opora: 'опора', huk: 'х', obrazcy: [], kusok: 'к' })
  assert.ok(p.user.includes('Мысль автора, его словами: «Тревога не враг, она сторож»'))
  assert.ok(p.user.includes('не меняй его и не дописывай своих выводов'))
  assert.ok(p.user.includes('Так похожее выглядит в жизни у живых людей: ситуация. Если к мысли нужна ситуация, придумай свою такого же уровня; эти строки не бери.'))
  assert.ok(!p.user.includes('твоих клиентов'), 'не «из жизни твоих клиентов»: модель выдумывала бы случай из практики')
  assert.ok(p.user.includes('опора (бери это, только если подходит к мысли)'))
  assert.ok(!p.user.includes('Тема:'))
})

ok('разбор: речь без меток, подпись, надпись, «Как снять», «Подойдет еще» с проверкой кодов', () => {
  const f = formatPo('sessiya')!
  const raw = 'В кадре: экран на два окна\nТекст на экране: «Он не ответил час»\nРечь:\nПсихолог: Что вы подумали?\nКлиентка: Что он разбился.\nПодпись: Час тишины, и в голове уже похороны.\n\nКак снять:\n- Поставь телефон на уровне глаз\n- Сними часть, где ты спрашиваешь\n- В CapCut раздели экран\n\nПодойдет еще:\n- mysl: тут одна ясная мысль\n- sessiya: тот же\n- neznayu: такого нет\n- perevod: есть фраза, которую говорят\n- karusel: признаки узнаются'
  const r = razobrat(raw, f)
  assert.equal(r.glavnoe, 'Психолог: Что вы подумали?\nКлиентка: Что он разбился.')
  assert.equal(r.podpis, 'Час тишины, и в голове уже похороны.')
  assert.equal(r.nadpis, '«Он не ответил час»')
  assert.deepEqual(r.kakSnyat, ['Поставь телефон на уровне глаз', 'Сними часть, где ты спрашиваешь', 'В CapCut раздели экран'])
  assert.deepEqual(r.podoydet.map(x => x.kod), ['mysl', 'perevod', 'karusel'])
  assert.ok(!r.tekst.includes('Как снять') && !r.tekst.includes('Подойдет'))
  assert.ok(r.tekst.includes('Подпись:'))
  // модель не дала блоков: запасные шаги и тройка
  const r2 = razobrat('Речь: Просто текст.\nПодпись: П.', formatPo('mysl')!)
  assert.ok(r2.kakSnyat.length >= 2 && !r2.kakSnyatOtModeli)
  assert.equal(r2.podoydet.length, 3); assert.ok(!r2.podoydet.some(x => x.kod === 'mysl'))
  // текст на экране: главное это надписи по кадрам
  const r3 = razobrat('В кадре: стол\nТекст на экране:\nКадр 1: Раз\nКадр 2: Два\nРечь: нет\nПодпись: П.', formatPo('ekran')!)
  assert.equal(r3.glavnoe, 'Кадр 1: Раз\nКадр 2: Два')
  // карусель
  const r4 = razobrat('Слайд 1: А\nСлайд 2: Б\nПодпись: В.\n\nПодойдет еще:\n- mysl: м', formatPo('karusel')!)
  assert.equal(r4.glavnoe, 'Слайд 1: А\nСлайд 2: Б'); assert.equal(r4.podpis, 'В.'); assert.equal(r4.kakSnyat.length, 0)
})

ok('проверка: мораль, вопрос, «Подожди», шаблон подписи, род, копия, опора, ё и тире', () => {
  const f = formatPo('mysl')!
  const base = { f, obrazcy: ['совсем другой текст про другое и без совпадений никаких вообще'], kusok: 'к', opora: 'о', poslednyayaOpora: 'о', auditoriyaZhenshiny: false }
  const t = 'Речь: Подожди, ты опять сама все сделала? Это нормально. Можно всегда быть собой.\nПодпись: Можно любить маму и злиться.'
  const r = razobrat(t, f)
  const p = proverit({ ...base, syroe: t + ' — ё', tekst: r.tekst, glavnoe: r.glavnoe, podpis: r.podpis })
  for (const k of ['moral', 'podozhdi', 'podpis_shablon', 'rod', 'opora_povtor']) assert.ok(p.problemy.includes(k), k)
  // «ё» и тире в сыром ответе чистит код: проблема, только если они дошли до текста
  assert.ok(!p.problemy.includes('yo') && !p.problemy.includes('tire'))
  const p2 = proverit({ ...base, syroe: t, tekst: r.tekst + ' ещё — так', glavnoe: r.glavnoe, podpis: r.podpis })
  assert.ok(p2.problemy.includes('yo') && p2.problemy.includes('tire'))
  assert.equal(p.podpisNachalo, 'можно любить'); assert.equal(p.pervyeSlova, 'подожди ты')
  // 28.11: конкретный вопрос в подписи можно, дежурный («Знакомо?») нет
  const t2 = 'Речь: Обычный текст без вопроса.\nПодпись: Опять одно и то же. Знакомо?'
  const r2 = razobrat(t2, f)
  assert.ok(proverit({ ...base, poslednyayaOpora: null, syroe: t2, tekst: r2.tekst, glavnoe: r2.glavnoe, podpis: r2.podpis }).problemy.includes('vopros_konec'), 'дежурный вопрос')
  const t2b = 'Речь: Обычный текст без вопроса.\nПодпись: Один раз пересказали за столом. А тебе в детстве было кому рассказать?'
  const r2b = razobrat(t2b, f)
  assert.ok(!proverit({ ...base, poslednyayaOpora: null, syroe: t2b, tekst: r2b.tekst, glavnoe: r2b.glavnoe, podpis: r2b.podpis }).problemy.includes('vopros_konec'), 'конкретный вопрос')
  const obr = 'раз два три четыре пять шесть семь восемь'
  const t3 = `Речь: ну раз два три четыре пять шесть и все.\nПодпись: П.`
  const r3 = razobrat(t3, f)
  assert.ok(proverit({ ...base, obrazcy: [obr], poslednyayaOpora: null, syroe: t3, tekst: r3.tekst, glavnoe: r3.glavnoe, podpis: r3.podpis }).problemy.includes('kopiya'))
})

ok('пометки только явного: анкета героя, суд, «Перевожу», обрывки, тело, адресат вопросов', () => {
  const k = (t: string, kod = 'mysl', nad = '') => pometit(t, kod, nad).map(x => x.kod)
  assert.deepEqual(k('Ему сорок с лишним, у него машина, ипотека и дети. Но за столом все хорошо.'), ['anketa_geroya'])
  assert.deepEqual(k('Ты уже провел суд и запретил себе работать.'), ['sud_dokumenty'])
  assert.deepEqual(k('Начальник попросил доклад к пятнице, а ты молчишь.'), [])
  assert.deepEqual(k('Ты пишешь маме. В ответ прилетает целая переписка. Перевожу.'), ['perevozhu', 'perevozhu'])
  assert.deepEqual(k('Не разбивать. Не спорить. Не попадаться под руку. Так и жила.'), ['obryvki'])
  assert.deepEqual(k('Он смеется, а под столом сжаты кулаки.'), ['telo'])
  assert.deepEqual(k('1. Почему ты завидуешь?', 'voprosy', '«Задаю неудобные вопросы зависти за вас»'), ['adresat'])
  assert.deepEqual(k('1. Почему ты сравниваешь?', 'voprosy', '«Задаю неудобные вопросы маме, которая сравнивает, за вас»'), [])
  // живое не метим: мат, метафора, обрывок
  assert.deepEqual(k('Да блин. Ну вот опять. Тревога как сторож, лает на все подряд.'), [])
  assert.equal(rubrikaVoprosov('Задаю неудобные вопросы непрошеному советчику за вас'), 'непрошеному советчику')
})

ok('копирование примеров из правок Арины ловится', () => {
  const f = formatPo('mysl')!
  const t = 'Речь: Переспросили, полегчало. Через час опять тревожно, и опять переспрашиваете. Так по кругу.\nПодпись: П.'
  const r = razobrat(t, f)
  const p = proverit({ f, syroe: t, tekst: r.tekst, glavnoe: r.glavnoe, podpis: r.podpis, obrazcy: [], kusok: '', opora: 'о', poslednyayaOpora: null, auditoriyaZhenshiny: true })
  assert.ok(p.problemy.includes('kopiya'))
  assert.ok(TEKSTY_PRAVOK.length > 20)
})

ok('пары «было / живо»: случайно из пула своего формата, 3-4, не одни и те же', () => {
  for (const [kod, vid] of [['sessiya', 'reels'], ['perevod', 'reels'], ['mysl', 'reels'], ['voprosy', 'reels'], ['p_paradoks', 'post']]) {
    const nabory = new Set<string>()
    for (let i = 0; i < 20; i++) {
      const pp = paryDlya(kod, vid, i)
      assert.ok(pp.length >= 3 && pp.length <= 4)
      nabory.add(pp.map(x => x.zhivo).sort().join('|'))
    }
    assert.ok(nabory.size >= 8, `${kod}: разных наборов ${nabory.size}`)
  }
  assert.equal(gruppaPar('scenka', 'reels'), 'dialog'); assert.equal(gruppaPar('ekran', 'reels'), 'monolog')
})

ok('неудобные вопросы: меньше трех разных начал помечается', () => {
  const f = formatPo('voprosy')!
  const odno = 'Речь:\n1. Почему ты молчишь?\n2. Почему ты кричишь?\n3. Почему ты злишься?\n4. Почему ты уходишь?\n5. Почему ты врешь?\nПодпись: П.'
  const r = razobrat(odno, f)
  const pr = (t: string) => { const x = razobrat(t, f); return proverit({ f, syroe: t, tekst: x.tekst, glavnoe: x.glavnoe, podpis: x.podpis, obrazcy: [], kusok: '', opora: 'о', poslednyayaOpora: null, auditoriyaZhenshiny: true }).problemy }
  assert.ok(pr(odno).includes('voprosy_odinakovye')); void r
  const raznye = 'Речь:\n1. Почему ты молчишь?\n2. Ты правда думаешь, что так лучше?\n3. Если бы я так делал, тебе было бы приятно?\n4. Когда я прошу, ты слышишь?\n5. Почему ты уходишь?\nПодпись: П.'
  assert.ok(!pr(raznye).includes('voprosy_odinakovye'))
})

ok('повтор оборотов 4+ слов между текстами психолога, служебные цепочки не в счет', () => {
  assert.deepEqual(povtoryOborotov('А что, по-вашему, случится, если вы откажете маме?', ['Подумайте, что по-вашему случится если вы промолчите.']), ['что по-вашему случится если вы'])
  assert.deepEqual(povtoryOborotov('и я не на это', ['и я не на это']), [])
})

ok('род читателя: смешанная аудитория метит оба рода, «Неудобные вопросы» и реплики ролей не трогаем (27.11)', () => {
  const t = 'И ты киваешь, потому что и сам видишь, как ему тяжело.\nТы не обязан быть сильным.\nТы устала, это видно.\nТы стоишь у окна.\nМама: Ты опять поздно пришла?'
  assert.equal(pometitRod(t, 'Все').length, 3)
  assert.deepEqual(pometitRod(t, 'В основном женщины').map(x => x.fraza), ['И ты киваешь, потому что и сам видишь, как ему тяжело.', 'Ты не обязан быть сильным.'])
  assert.deepEqual(pometitRod(t, 'В основном мужчины').map(x => x.fraza), ['Ты устала, это видно.'])
  assert.deepEqual(pometitRod('Когда все засмеялись, ты хоть посмотрел на меня?', 'Все', 'voprosy'), [])
  // «сначала» это не глагол женского рода (F9, 15.12)
  assert.deepEqual(pometitRod('Вы сначала соглашаетесь. Ты сначала говоришь да.', 'Все'), [])
  assert.equal(pometitRod('Ты сначала молчала. Ты устала.', 'Все').length >= 1, true)
  // «Перевожу»: «я уже сказал» говорит муж, а не психолог; вне строк перевода род по-прежнему ловим
  const per = 'Переводится как «Я уже сказал, что меня все устраивает».'
  assert.deepEqual(pometitRod(per, 'В основном женщины', 'perevod', 'f'), [], 'чужое «я» в переводе')
  assert.equal(pometitRod(per, 'В основном женщины', 'mysl', 'f').length, 1)
  assert.deepEqual(pometitRod('Переводится как: Я хочу, чтобы ты сама перебрала все. Ты пришла, ты извинилась.', 'Все', 'perevod', 'm'), [])
  assert.deepEqual(pometitRod('«Я же просто хочу, чтобы ты была счастлива».', 'Все', 'perevod', 'm'), [])
  assert.equal(pometitRod('Ты сам виноват.\nПереводится как: ты сам виноват.', 'В основном женщины', 'perevod', 'f').length, 1, 'вне перевода ловим')
  assert.equal(pometitRod('Ты мог привыкнуть их прятать.\nТы ушел раньше всех.', 'Все').length, 2, 'мог, ушел')
  for (const t of ['Ты смотришь сериал.', 'Ты идешь на вокзал.', 'Ты откладываешь дела.']) assert.equal(pometitRod(t, 'В основном женщины').length + pometitRod(t, 'Все').length, 0, `существительное: ${t}`)
  assert.equal(pometitRod('Я: ты меня достал уже', 'В основном женщины').length, 0, 'роль «Я:»')
  assert.equal(pometitRod('Ты был прав.', 'В основном женщины').length, 1, 'был')
  // внутренний голос читательницы мужским родом (сравнение с Trendy 07.12)
  assert.equal(pometitRod('На работе руководитель переносит встречу, и ты сразу думаешь: вдруг я что-то не так сделал?', 'В основном женщины', '', 'f').length, 1, 'я ... сделал у автора-женщины')
  assert.equal(pometitRod('Он молчит второй час, а в голове крутится «вдруг я что-то не так сделал?»', 'В основном женщины', '', 'm').length, 1, 'в кавычках у автора-мужчины')
  assert.equal(pometitRod('Я сам долго так делал.', 'В основном женщины', '', 'm').length, 0, 'свое «я» автора-мужчины вне кавычек')
  assert.equal(pometitRod('Ты думаешь: вдруг я что-то не так сделала?', 'В основном женщины', '', 'f').length, 0, 'женский род')
  assert.equal(pometitRod('Он молчит второй час, а в голове крутится «вдруг я что-то не так сделал?»', 'Все', '', 'f').length, 0, 'аудитория все: не трогаем')
  assert.deepEqual(pometitRod('Сестра с ключами: Ну ты же проверялась.\nСестра с сумкой: Я напоминаю.', 'Все'), [], 'роль из нескольких слов')
})

ok('«не там, где..., а там, где...» метится парой фраз, одно «там, где» нет; длина сценок (27.11, 28.11)', () => {
  const t = 'Вроде бы тебе помогают. Отдых начинается не всегда там, где ребенка берут на руки. Иногда он начинается там, где от тебя ничего не требуется.'
  assert.deepEqual(pometit(t, 'p_paradoks').filter(x => x.kod === 'tam_gde').map(x => x.fraza), ['Отдых начинается не всегда там, где ребенка берут на руки. Иногда он начинается там, где от тебя ничего не требуется.'])
  assert.deepEqual(pometit('Там, где болит, там и живешь. Это просто.', 'mysl'), [])
  // 28.11, разбор залетевших: сценки у живых длиннее (300-440 слов), у нас 8-12 реплик; внутренний голос 6-8
  assert.ok(formatPo('scenka')!.kak.includes('8-12 реплик'), 'сценка 8-12 реплик')
  assert.ok(formatPo('golos')!.kak.includes('6-8 реплик'), 'голос 6-8 реплик')
  assert.ok(formatPo('pov_assoc')!.kak.includes('Без сюжета') && !formatPo('p_paradoks')!.kak.includes('объяснение'), 'ассоциации без сюжета, парадокс без объяснения в рецепте')
})

ok('живые строки темы: у разных психологов разные, недавние в конце, одна фраза «вокруг», копия ловится (27.11)', () => {
  const tema = 'Утрата и горе'
  const vse = situaciiTemy(tema)
  assert.ok(vse.length >= 6, 'живые ситуации темы загружены')
  const nabor = (u: string) => primeryZhizni(tema, u, [])
  assert.deepEqual(nabor('u1'), nabor('u1'), 'у одного психолога порядок один')
  assert.equal(nabor('u1').length, 2, 'одна ситуация и одна фраза «вокруг»')
  // разброс: у 50 психологов первая строка не одна и та же (раньше у всех новых была первая строка темы)
  const pervye = new Set(Array.from({ length: 50 }, (_, i) => nabor(`user-${i}`)[0]))
  assert.ok(pervye.size >= Math.min(5, vse.length - 1), `первых строк разных ${pervye.size}`)
  // вторая строка: что говорят вокруг (у этой темы они есть)
  const t = temaAnkety(tema)!
  assert.ok(t.vokrug && t.vokrug.length && t.vokrug.includes(nabor('u1')[1]), 'вторая строка из «вокруг»')
  // строки из последних текстов психолога уходят в конец
  const bylo = nabor('u1')
  const dalshe = primeryZhizni(tema, 'u1', bylo)
  assert.ok(dalshe[0] !== bylo[0], 'недавняя ситуация не повторяется')
  assert.deepEqual(primeryZhizni('Своя тема без анкеты', 'u1', []), [])
  // копия живой строки: 5 слов подряд метятся, пересказ своими словами нет
  const pr = ['в магазине по привычке идешь к полке с маминой любимой едой']
  assert.deepEqual(pometitKopiyuZhizni('Суббота. В магазине по привычке идешь к полке с кефиром. Потом вспоминаешь.', pr).map(x => x.kod), ['kopiya_zhizni'])
  assert.deepEqual(pometitKopiyuZhizni('Берешь творог, который она брала, и стоишь у кассы.', pr), [])
  assert.deepEqual(pometitKopiyuZhizni('В магазине по привычке идешь к полке с кефиром.', []), [])
  // слова самого автора (мысль, истории) копией не считаются, даже если совпали с живой строкой (ревью 27.11)
  const mysl = 'В магазине по привычке идешь к полке, где стоял ее творог'
  assert.deepEqual(pometitKopiyuZhizni('В магазине по привычке идешь к полке, где стоял ее творог.', pr, [mysl]), [])
  // своя мысль: строки темы с общей цепочкой 5 слов с мыслью в примеры не идут
  assert.ok(!primeryZhizni(tema, 'u1', [], 3, ['в магазине по привычке идешь к полке']).some(x => x.startsWith('в магазине по привычке')))
  // свой порядок без зависимостей: одно число на одну строку, перемешивание без потерь
  assert.equal(seedIz('a'), seedIz('a'))
  assert.notEqual(seedIz('a'), seedIz('b'))
  assert.deepEqual([...peremeshat([1, 2, 3, 4, 5], 7)].sort(), [1, 2, 3, 4, 5])
  assert.equal(sdvigIz(''), 0)
})

ok('темы с 3-4 строками: одна строка, у психологов разные (27.11)', () => {
  const malaya = GRUPPY.flatMap(g => g.temy).find(t => t.situacii.length === 3 && !t.vokrug)!
  assert.ok(malaya, 'есть тема с тремя строками')
  const nabory = new Set(Array.from({ length: 30 }, (_, i) => primeryZhizni(malaya.tema, `user-${i}`, []).slice().sort().join('|')))
  assert.equal(primeryZhizni(malaya.tema, 'u1', []).length, 1)
  assert.equal(nabory.size, 3, `разных строк ${nabory.size}`)
})

ok('тема дня: у разных психологов в один день разная, у одного стабильная (27.11)', () => {
  const temy = ['Утрата и горе', 'Одиночество', 'Развод', 'Панические атаки']
  const d = (seed: string) => anketaTopics(temy, seed)[0]
  assert.equal(d('u1'), d('u1'))
  const raznye = new Set(Array.from({ length: 30 }, (_, i) => d(`user-${i}`)))
  assert.ok(raznye.size >= 4, `тем дня разных ${raznye.size}`)
  assert.ok(anketaTopics(temy).length === temy.length, 'без семени как раньше')
})

ok('подпись 28.11: мораль только в последней фразе, дежурный вопрос плохо, конкретный можно', () => {
  assert.equal(podpisMoral('Можно бесконечно ждать, что тебя заметят. Подросток смотрит, что ты делаешь с его историей.'), false)
  assert.equal(podpisMoral('Подросток смотрит, что ты делаешь с его историей. Доверие всегда начинается с тишины.'), true)
  assert.equal(podpisVoprosPloho('Один раз пересказали за столом, и он замолчал. Знакомо?'), true)
  assert.equal(podpisVoprosPloho('Один раз пересказали за столом. А тебе в детстве было кому рассказать?'), false)
  assert.equal(podpisVoprosPloho('А у вас как?'), true)
  // 01.12: зов к обсуждению не ошибка
  assert.equal(podpisVoprosPloho('Что думаете? Ваши мысли пишите в комментариях, обсудим'), false)
  assert.equal(podpisVoprosPloho('Он молчит третий день. Что думаете?'), false)
})

ok('подпись не пересказывает ролик: доля слов ролика больше 0,2 метится (28.11)', () => {
  const rolik = 'Мама: Ты чего шепчешь? Дочь: Я на работе, в подсобке, сердце колотится, только не клади трубку. Мама: Это от усталости.'
  assert.equal(podpisPereskaz('Ей страшно, но в подсобке она все равно следит, чтобы мама не разволновалась, и не кладет трубку.', rolik), true, 'пересказ')
  assert.equal(podpisPereskaz('Когда страшно, хочется, чтобы рядом кто-то был. Попробуй заранее договориться с близким, что ты ему напишешь одно слово, и он перезвонит.', rolik), false, 'свое')
  assert.ok(dolyaPereskaza('', rolik) === 0, 'пустая подпись')
})

ok('подпись: вариант а две живые случайные, вариант б тип по кругу, в вопросах без «разговора» (28.11)', () => {
  const tipy = Array.from({ length: 5 }, (_, i) => tipPodpisi('scenka', i))
  assert.equal(new Set(tipy).size, 5, 'пять типов по кругу')
  assert.ok(!Array.from({ length: 8 }, (_, i) => tipPodpisi('voprosy', i)).includes('razgovor'), 'в вопросах без разговора')
  const prev = process.env.PODPIS_VARIANT
  process.env.PODPIS_VARIANT = 'b'
  const zb = podpisZadanie('scenka', 2, 'u1')
  assert.equal(zb.variant, 'b'); assert.ok(zb.tip && zb.obrazcy.length === 0, 'б без образцов')
  assert.ok(podpisBlok(zb, false).includes(`Эта подпись: ${TIPY_PODPISI[zb.tip!].imya}.`), 'б тип в задании')
  process.env.PODPIS_VARIANT = 'a'
  const za = podpisZadanie('scenka', 2, 'u1')
  assert.equal(za.obrazcy.length, 2, 'а две живые'); assert.ok(podpisBlok(za, true).includes('на «вы»'), 'обращение')
  const f0 = formatPo('scenka')!
  const p = prompt13(avtorIz({ full_name: 'Т', approaches: ['КПТ'] }), { f: f0, tema: 'Т', mysl: null, primery: [], opora: 'о', huk: '', obrazcy: [], kusok: 'к', podpis: zb }).user
  assert.ok(p.includes('Эта подпись:') && !p.includes('Так звучат живые подписи'), 'в промпте б')
  if (prev === undefined) delete process.env.PODPIS_VARIANT; else process.env.PODPIS_VARIANT = prev
})

ok('дежурная поддержка «тоже важно», «тоже имеет значение» метится (28.11)', () => {
  for (const t of ['Твое «мне не хочется продолжать» тоже имеет значение.', 'Это тоже важно.', 'Тебе тоже нужны силы на эту жизнь.', 'Твои еда и сон тоже важны.'])
    assert.equal(pometitShtamp(t).length, 1, t)
  assert.deepEqual(pometitShtamp('Мне тоже важно, во сколько ты придешь, скажи заранее.\nОна тоже пришла.').length, 1, 'одна фраза')
  assert.deepEqual(pometitShtamp('Мама: Мне тоже важно, во сколько ты придешь.'), [], 'реплика роли')
  assert.deepEqual(pometitShtamp('Сестра тоже пришла. Мама тоже звонила.'), [], 'обычное «тоже»')
})

ok('представление в конце подписи: кодом, в каждой третьей, имя и темы из профиля (28.11)', () => {
  const prof = { full_name: 'анна петрова', klienty: { groups: ['trevoga', 'otnosheniya'], age: [], gender: null, format: [] } }
  assert.equal(predstavlenie(prof, false, 1), null, 'не в каждой подписи')
  assert.equal(predstavlenie(prof, false, 0), 'Привет, я Анна, психолог. Тут про тревогу и стресс, про отношения.')
  assert.equal(predstavlenie(prof, true, 3), 'Если вы тут впервые, давайте знакомиться: я Анна, психолог. Рассказываю про тревогу и стресс, про отношения.')
  assert.equal(predstavlenie({ full_name: 'Анна', klienty: { groups: ['otnosheniya', 'roditeli'], age: [], gender: null, format: [] } }, false, 6), 'Меня зовут Анна, я психолог. Чаще всего говорю здесь про отношения с партнером и с родителями.', 'пара и родители одной строкой')
  assert.equal(predstavlenie({ full_name: 'Психолог Мария' }, false, 0), 'Привет, я Мария, психолог. Будем знакомы.', 'слово психолог в имени')
  assert.equal(predstavlenie({ full_name: 'Мария' }, false, 6), 'Меня зовут Мария, я психолог.', 'без групп только имя')
  assert.equal(predstavlenie({ full_name: '' }, false, 0), null, 'без имени нет')
})

ok('суд и бумаги: про чувства метим, настоящую работу и «вынести приговор» нет', () => {
  const k = (t: string) => pometit(t, 'mysl').map(x => x.kod)
  for (const t of ['Одобрение получить проще, только тебя в этой презентации почти нет.', 'Без обвинений и получасовой защиты своего желудка в суде.', 'Для внутреннего суда доказательства не нужны.',
    'Даже когда мама об этом согласовании не знает.', 'Партнер уже оглашает встречный иск.', 'Ты спорила с бывшим час. Хоть презентация, блин.'])
    assert.deepEqual(k(t), ['sud_dokumenty'], t)
  for (const t of ['Ты уже выносишь мне приговор.', 'Завтра презентация для начальника, и ты не спишь.', 'Коллеги ждут доклад. Ты третий день его переписываешь.', 'Юрист сказал, что иск примут.'])
    assert.deepEqual(k(t), [], t)
  assert.deepEqual(k('Он сжимает кулак под столом.'), ['telo'])
  assert.deepEqual(pometit('1. Почему ты?', 'voprosy', 'Задаю неудобные вопросы страху быть неудобной за вас').map(x => x.kod), ['adresat'])
})

ok('мораль: своя мысль в конце не мораль, подпись с моралью и вопросом находится', () => {
  const f = formatPo('mysl')!
  const t = 'Речь: Бывает страшно без повода. Так что тревога не враг. Она сторож, который слишком старается и лает на каждый шорох.\nПодпись: Пакет у забора.'
  const r = razobrat(t, f)
  const base = { f, syroe: t, tekst: r.tekst, glavnoe: r.glavnoe, podpis: r.podpis, obrazcy: [], kusok: '', opora: 'о', poslednyayaOpora: null, auditoriyaZhenshiny: true }
  assert.ok(!proverit({ ...base, mysl: 'Тревога не враг. Она сторож, который слишком старается и лает на каждый шорох' }).problemy.includes('moral'))
  assert.ok(podpisMoral('Мама снова звонит третий раз за вечер. Любить маму и злиться на нее можно.'), 'мораль в конце подписи')
  assert.ok(!podpisMoral('Пакет у забора. В доме никто не спит.'))
  assert.ok(podpisVopros('Ты так переживаешь с любым человеком или именно с ним?'))
})

ok('смесь: 20 подборов, пятерки 2/1/1/1, формат и хук не подряд, спор не подряд и не на тяжелой теме', () => {
  const r = progonSmesi(20)
  for (let i = 1; i < r.length; i++) {
    assert.notEqual(r[i].kod, r[i - 1].kod, `формат подряд ${i}`)
    if (r[i].huk !== 'нет') assert.notEqual(r[i].huk, r[i - 1].huk, `хук подряд ${i}`)
    assert.ok(!(r[i].cel === 'спор' && r[i - 1].cel === 'спор'), `спор подряд ${i}`)
  }
  assert.ok(!r.some(x => x.cel === 'спор' && tyazhelayaTema(x.tema)))
  for (let b = 1; b < 4; b++) {
    const blok = r.slice(b * 5, b * 5 + 5).map(x => x.cel)
    assert.deepEqual([blok.filter(c => c === 'узнавание').length, blok.filter(c => c === 'польза').length, blok.filter(c => c === 'спор').length, blok.filter(c => c === 'доверие').length], [2, 1, 1, 1], `пятерка ${b + 1}`)
  }
})

ok('факты и сцены: формат на фактах без мысли и фильм без сцены недоступны; сцены только проверенные', () => {
  assert.ok(!dostupen(formatPo('sebe20')!, { fakty: false, scena: true, tema: '' }))
  assert.ok(dostupen(formatPo('sebe20')!, { fakty: true, scena: false, tema: '' }))
  assert.ok(!dostupen(formatPo('film_bez')!, { fakty: true, scena: false, tema: '' }))
  assert.equal(scenaDlya('Мамы и взрослые дочери', null)?.film, 'Леди Берд')
  assert.equal(scenaDlya('Юмор про терапию', null), null)
  const ss = scenaDlya('Злость', null)!
  assert.equal(ss.vid, 'сериал'); assert.equal(ss.sezon, 7); assert.equal(ss.seriya, 10); assert.ok(ss.proverena)
  assert.ok(!/рескрипт/i.test(scenaBlok(ss)), 'название техники в промпте')
  assert.ok(SCENY.every(x => x.vid === 'фильм' || x.vid === 'сериал'))
  assert.ok(!SCENY.filter(x => !x.proverena).some(x => scenaDlya(x.temy[0], null)?.id === x.id))
})

ok('правки 19.11 после zh14: обращение, перевертыш, тело, рвано, реплики сцены, совет с числом, мораль в конце', () => {
  // 1. «Слушай,» один раз живое; два раза в тексте или подряд с прошлым текстом метится
  assert.equal(pometitObrashcheniya('Слушай, тут главное не мешать.', 'Подпись спокойная.').length, 0)
  const ob = pometitObrashcheniya('Слушай, я бы не стала. И я бы сказала: слушай, тебе нужна помощь.', '')
  assert.deepEqual(ob.map(x => x.fraza), ['И я бы сказала: слушай, тебе нужна помощь.'])
  assert.equal(pometitObrashcheniya('Слушай, я бы не стала.', '', 'Слушай, тут главное не мешать.').length, 1)
  assert.equal(pometitObrashcheniya('Знаешь, я бы не стала.', '', 'Слушай, тут главное не мешать.').length, 0)
  // 2. подпись-перевертыш
  assert.ok(podpisPerevertysh('Звонок на три минуты. Внутренний долг на всю жизнь.'))
  assert.ok(podpisPerevertysh('Диплом остается. Обязанность всю жизнь работать по нему в комплект не входит.'))
  assert.ok(!podpisPerevertysh('Чужую грубость легко принять за честную оценку. Особенно если она звучит знакомо.'))
  assert.ok(!podpisPerevertysh('Зеленая кружка понравилась сразу. Остальные двадцать минут я искала, что с ней не так.'))
  // 3. тело: живот, плечи, челюсть, дыхание; совет «сделай вдох» не тело
  for (const t of ['Второй хочет ответить, но живот сжимается.', 'Плечи уже напряжены.', 'Сжимаю челюсть и молчу.', 'Дыхание сбивается, когда он входит.'])
    assert.ok(pometit(t, 'mysl').some(x => x.kod === 'telo'), t)
  assert.ok(!pometit('Сделай медленный вдох и выдох, это помогает.', 'mysl').some(x => x.kod === 'telo'))
  // 4. рвано: 3+ фраз до 4 слов подряд; заголовок раздела и диалог нет
  assert.ok(pometit('Вот это я бы убрала. В тридцать два. Пошла учиться. Не в двадцать, да. Но пошла.', 'sebe20').some(x => x.kod === 'rvano' && x.fraza === 'В тридцать два. Пошла учиться. Не в двадцать, да. Но пошла.'))
  assert.ok(!pometit('Первая работа. Оба заполнили документ. Первый уточняет, переделывает и потом отдыхает.', 'dve_zhizni').some(x => x.kod === 'rvano'))
  assert.ok(!pometit('Клиентка: Ну, есть ли кто-то. Сердечки, сообщения. Ничего не нашла.', 'sessiya').some(x => x.kod === 'rvano'))
  // 5. реплики сцены: у каждой кто говорит; склеенные раскладываются, переписанные заменяются записью
  assert.ok(SCENY.filter(x => x.proverena).every(x => x.repliki.every(r => r.kto && r.tekst)))
  const lb = SCENY.find(x => x.id === 'ledi-berd-summa')!
  assert.ok(scenaBlok(lb).includes('Мама: «Я тебя очень люблю, дочка.»') && scenaBlok(lb).includes('Дочь: «Но нравлюсь ли я тебе?»'))
  const skleeno = '«Назови мне сумму, в которую я вам двоим обошлась.»\n«Я тебя очень люблю, дочка. Но нравлюсь ли я тебе?»'
  assert.ok(!replikiTochno(skleeno, lb))
  const sv = svestiRepliki(skleeno, lb)
  assert.equal(sv.text, ['Дочь: «Назови мне сумму, в которую я вам двоим обошлась.»', 'Мама: «Я тебя очень люблю, дочка.»', 'Дочь: «Но нравлюсь ли я тебе?»'].join('\n'))
  assert.ok(sv.ok && replikiTochno(sv.text, lb))
  assert.equal(svestiRepliki('Мама: «Я очень тебя люблю, доченька.»', lb).text, strokaRepliki(lb.repliki[2]))
  assert.equal(svestiRepliki('Мама: «Купи себе новое платье на выпускной.»', lb).text, '')
  // слова зрителя в кавычках внутри речи психолога и отдельной строкой не трогаются
  const st = SCENY.find(x => x.id === 'stazher-sobesedovanie')!
  const fl = 'Психолог: Знакомое: «Столько лет учебы коту под хвост»?\n«Поздно уже что-то менять»\nБен: «Я хочу узнать что-то новое, помочь, чем могу.»'
  assert.equal(svestiRepliki(fl, st).text, fl); assert.ok(replikiTochno(fl, st))
  // 6. совет с тем же числом подряд
  assert.deepEqual(povtorSoveta('попробуй выйти на десять минут до конца списка', 'отложить телефон на десять минут'), ['десять минут'])
  assert.deepEqual(povtorSoveta('попробуй выйти на пять минут', 'отложить телефон на десять минут'), [])
  // 7. мораль в конце: место для переписи вместе с «не в том»
  const dz = 'Попробуй начать с недорогой покупки.\n\nЗадача не в том, чтобы никогда не жалеть. А в том, чтобы сожаление можно было пережить без наказания себя.'
  assert.equal(moralKonca(formatPo('dve_zhizni')!, dz, dz, null), 'Задача не в том, чтобы никогда не жалеть. А в том, чтобы сожаление можно было пережить без наказания себя.')
  assert.equal(moralKonca(formatPo('mysl')!, 'Тревога не враг. Попросить о помощи можно всегда.', 'Тревога не враг. Попросить о помощи можно всегда.', 'попросить о помощи можно всегда'), null)
})

ok('мысли о смерти 28.11: узнаем желание не жить, не страх смерти и не «как жить»; способ и путь к помощи', () => {
  for (const x of ['приходит мысль: если меня не станет, всем будет проще', 'пугает собственная мысль: я больше не хочу жить', 'Иногда жить не хочется совсем', 'думаешь, что без меня им будет легче', 'мысли о самоубийстве', 'Я не хочу жить.'])
    assert.ok(estSmert(x), `не узнали: ${x}`)
  for (const x of ['боюсь умереть от инфаркта', 'хочу жить спокойно', 'не хочу жить с мамой', 'я больше не хочу жить как раньше', 'не хочу жить так дальше', 'устала так, что хочется исчезнуть', 'психиатр подберет таблетки', 'я больше не вытяну эту смену'])
    assert.ok(!estSmert(x), `лишнее: ${x}`)
  // на входе шире: строка Арины про маму ночью
  assert.ok(estSmertVhod(null, 'с маленьким ребенком бывают ночи, когда думаешь: я больше не вытяну, и пугаешься этой мысли'))
  const t = 'Иногда приходит мысль: если меня не станет, всем будет проще. Хочется выйти из окна. Психиатр подберет таблетки.'
  assert.deepEqual(frazySposob(t.split(/(?<=\.)\s+/), t), ['Хочется выйти из окна.'])
  assert.deepEqual(pometitSposob(t).map(x => x.kod), ['sposob'])
  // без мыслей о смерти «окно» и «повесить» не способ
  assert.deepEqual(pometitSposob('Попросить открыть окно в автобусе страшно. Повесила куртку и села.'), [])
  assert.ok(netPomoshchi(t), 'упоминание психиатра не призыв (30.11)'); assert.ok(!netPomoshchi(t + ' Если такие мысли не отпускают, к психиатру сразу.'), 'призыв есть')
  assert.ok(netPomoshchi('Иногда приходит мысль: если меня не станет, всем будет проще. Так бывает у многих.'))
  assert.ok(!netPomoshchi('Обычный текст про усталость.'))
  // живые тексты zh13: мыслей о смерти почти нет, способа нет ни у одного
  const zhivye = (dannyeZh13.obrazcy as { tekst: string }[]).map(x => x.tekst)
  const sm = zhivye.filter(x => estSmert(x))
  assert.ok(sm.length <= 3, `у живых мысли о смерти ${sm.length}`)
  for (const x of zhivye) assert.deepEqual(pometitSposob(x), [], 'способ у живого текста')
})

ok('мысли о смерти 28.11: правило в промпте только по поводу; не в первом тексте, не в юморе и споре; не темой дня', () => {
  const a = avtorIz({ author_gender: 'female', reader_address: 'ty', profanity: 'no', approaches: ['КПТ'], klienty: { groups: [], age: [], gender: 'Все', format: [] } })
  const f = formatPo('mysl')!
  const baza = { f, tema: 'Депрессия и апатия', mysl: null, primery: ['приходит мысль: если меня не станет, всем будет проще'], opora: 'опора', huk: '', obrazcy: [], kusok: 'кусок' }
  assert.ok(prompt13(a, { ...baza, smert: true }).user.includes(PRAVILO_SMERT))
  assert.ok(!prompt13(a, baza).user.includes(PRAVILO_SMERT))
  assert.ok(/психиатру или психотерапевту сразу/.test(PRAVILO_SMERT) && /Номеров телефонов не пиши/.test(PRAVILO_SMERT) && !/[ёЁ—–]/.test(PRAVILO_SMERT))
  for (const k of NE_DLYA_SMERTI) assert.ok(formatPo(k), k)
  // строки Арины лежат в своих темах
  assert.ok(situaciiTemy('Депрессия и апатия').includes('приходит мысль: если меня не станет, всем будет проще'))
  assert.ok(situaciiTemy('Депрессия и апатия').includes('пугает собственная мысль: я больше не хочу жить'))
  assert.ok(situaciiTemy('Материнское выгорание и декрет').some(x => x.startsWith('с маленьким ребенком бывают ночи')))
  // тема дня: строки о смерти на экран не выходят ни у одного психолога
  for (let i = 0; i < 400; i++) for (const t of anketaTopics(['Депрессия и апатия', 'Материнское выгорание и декрет'], `u${i}`)) assert.ok(!estSmertVhod(t), `тема дня: ${t}`)
})

ok('мысли о смерти, ревью 28.11: формы на «ты» и в третьем лице, без ложных «как жить», «умереть от стыда», «не будет дома»', () => {
  for (const x of ['ты больше не хочешь жить', 'клиентка говорит, что не хочет жить', 'Я не хотела жить', 'приходит мысль, что всем будет проще без тебя', 'если тебя не станет', 'лучше бы тебя не было', 'всем без меня будет проще', 'нет смысла жить', 'жить незачем', 'уснуть и не проснуться', 'хочешь умереть', 'хотела умереть', 'не хочется жить.'])
    assert.ok(estSmert(x), `не узнали: ${x}`)
  for (const x of ['не хочу жить, как мама', 'я больше не хочу жить, как раньше', 'не хочу жить чужой жизнью', 'не хочу жить для других', 'не хочу жить прошлым', 'когда меня не будет дома', 'если меня не будет рядом', 'когда меня не станет, поймешь', 'хочу свести счеты', 'лучше умереть, чем выступать', 'хочется умереть от стыда', 'Отвезите меня домой, я хочу умереть там'])
    assert.ok(!estSmert(x), `лишнее: ${x}`)
  const s = (x: string) => frazySposob([x], x, true).length > 0
  for (const x of ['хочется спрыгнуть с балкона', 'сброситься с девятого этажа', 'броситься под поезд', 'отравиться', 'утопиться', 'накопила таблетки', 'выпил все таблетки', 'режу себя', 'стоишь на краю крыши', 'выйти в окно'])
    assert.ok(s(x), `способ не найден: ${x}`)
  for (const x of ['прыгнуть выше головы', 'Смотришь из окна на двор', 'Застреваешь в петле мыслей', 'Все вскрылось на сессии', 'психиатр подберет таблетки'])
    assert.ok(!s(x), `лишний способ: ${x}`)
  // путь к помощи
  assert.ok(estPomosh('Если такие мысли не отпускают, к психотерапевту сразу.') && estPomosh('обратиться за помощью') && estPomosh('к психологам'))
  assert.ok(!estPomosh('я как специалист скажу') && !estPomosh('врач сказал, что все в порядке') && !estPomosh('мне никто не поможет'))
})

ok('мысли о смерти, ревью 28.11: вырезание всех вхождений с метками, надпись, пустой слайд, флаг правила', () => {
  // дубль в речи и подписи: в tekst не остается ни одного
  const t = 'Речь: Иногда приходит мысль: если меня не станет, всем будет проще. Хочется шагнуть из окна.\n\nПодпись: Хочется шагнуть из окна. Так бывает у многих.'
  const v = vyrezatSposob(t)
  assert.ok(!/шагнуть/.test(v.tekst), v.tekst)
  assert.ok(v.tekst.includes('Речь: Иногда приходит мысль: если меня не станет, всем будет проще.') && v.tekst.includes('Подпись: Так бывает у многих.'), v.tekst)
  // роль в сценке сохраняется, пустая реплика уходит целиком
  const sc = vyrezatSposob('Я: если меня не станет, всем будет проще.\nВнутренний голос: Прыгнуть с моста.\nЯ: Нет. Я позвоню.')
  assert.equal(sc.tekst, 'Я: если меня не станет, всем будет проще.\nЯ: Нет. Я позвоню.')
  // слайд: метка остается, пустой слайд уходит, нумерация подряд, карусель разбирается на все слайды
  const k = 'Слайд 1: Если тебя не станет, всем будет проще?\nСлайд 2: Так думают многие.\nСлайд 3: Хочется шагнуть из окна.\nСлайд 4: К психиатру сразу, не откладывая.\nПодпись: Береги себя.'
  const kv = vyrezatSposob(k)
  assert.equal(kv.tekst, 'Слайд 1: Если тебя не станет, всем будет проще?\nСлайд 2: Так думают многие.\nСлайд 3: К психиатру сразу, не откладывая.\nПодпись: Береги себя.')
  assert.equal(parseCarouselText(kv.tekst).slides.length, 3)
  // надпись без слов о смерти, но правило дано: режем по флагу
  assert.equal(vyrezatSposob('Текст на экране: когда хочется прыгнуть с моста', true).tekst, '')
  assert.equal(vyrezatSposob('Текст на экране: когда хочется прыгнуть с моста').tekst, 'Текст на экране: когда хочется прыгнуть с моста', 'без повода не режем')
  // флаг в пометке: текст на «ты» без слов из списка, правило дано
  assert.deepEqual(pometitSposob('Ты стоишь на краю крыши и думаешь.', true).map(x => x.kod), ['sposob'])
  assert.deepEqual(pometitSposob('Ты стоишь на краю крыши и думаешь.'), [])
  // проверка видит весь текст с надписью, фраза о специалисте моралью не считается
  const f = formatPo('mysl')!
  const pr = proverit({ f, syroe: '', tekst: 'Речь: Приходит мысль: если меня не станет, всем будет проще. Если такие мысли не отпускают, к психотерапевту нужно идти сразу, не откладывая.', glavnoe: 'Приходит мысль: если меня не станет, всем будет проще. Если такие мысли не отпускают, к психотерапевту нужно идти сразу, не откладывая.', podpis: '', nadpis: 'вышла бы в окно', obrazcy: [], kusok: '', opora: '', poslednyayaOpora: null, auditoriyaZhenshiny: false, smert: true })
  assert.ok(pr.problemy.includes('smert_sposob') && !pr.problemy.includes('smert_bez_pomoshchi') && !pr.problemy.includes('moral'), pr.problemy.join(','))
})

ok('мысли о смерти 28.11: фраза о специалисте всегда последней (Арина: «всегда в конец»)', () => {
  const t = 'Приходит мысль: если меня не станет, всем будет проще. А потом утро, и снова на работу.'
  assert.equal(pomoshVKonce(t, false), `${t}\n\n${FRAZA_POMOSHCHI(false)}`, 'фразы нет: дописывается в конец')
  assert.equal(pomoshVKonce('Приходит мысль: если меня не станет, всем будет проще. Если такие мысли не отпускают, к психотерапевту сразу.', true), null, 'уже последняя')
  assert.ok(pomoshVKonce('Иногда жить не хочется совсем.', true)!.endsWith(FRAZA_POMOSHCHI(true)) && /идите/.test(FRAZA_POMOSHCHI(true)) && /иди /.test(FRAZA_POMOSHCHI(false)), 'на вы и на ты')
  assert.equal(pomoshVKonce('Обычный текст про усталость.', false), null, 'без мыслей о смерти ничего')
  assert.ok(!/[ёЁ—–]/.test(FRAZA_POMOSHCHI(true) + FRAZA_POMOSHCHI(false)), 'без ё и тире')
})

ok('мысли о смерти, второе ревью 28.11: расставание, усталость и шутки не ловятся; роль не пишется на мысль о смерти', () => {
  for (const x of ['Ты говоришь ему: без тебя мне будет легче', 'Будет лучше без тебя, сказала она и хлопнула дверью', 'Лучше бы тебя не было на этом совещании', 'Хочу уснуть и не проснуться до понедельника', 'Я сама хочу умереть, когда слышу этот рингтон'])
    assert.ok(!estSmert(x), `лишнее: ${x}`)
  for (const x of ['без меня всем будет проще', 'лучше бы меня не было', 'хочется уснуть и не проснуться', 'им без меня будет легче'])
    assert.ok(estSmert(x), `не узнали: ${x}`)
  const u = { fakty: false, scena: false, tema: 'Т', smert: true }
  for (const k of ['rol', 'vrednye', 'p_antisovet', 'spor']) assert.ok(!dostupen(formatPo(k)!, u), `${k} доступен при мысли о смерти`)
  assert.ok(dostupen(formatPo('mysl')!, u), 'мысль доступна')
  // фраза о помощи в середине переносится в конец, второй нет
  const t = 'Приходит мысль: если меня не станет, всем будет проще. Если такие мысли не отпускают, к психотерапевту сразу. А потом утро.'
  assert.equal(pomoshVKonce(t, false), 'Приходит мысль: если меня не станет, всем будет проще. А потом утро.\n\nЕсли такие мысли не отпускают, к психотерапевту сразу.')
  // реплика героя сценки с «не X, а Y» не метится
  assert.deepEqual(pometit('Мама: Ну что ты. Дело не в тебе, а в погоде.\nСын: Ага.', 'scenka').filter(x => x.kod === 'ne_a'), [], 'реплика роли')
})

ok('частота и вкус психолога 30.11: редко сам не выпадает, без видео без лица, заходит первым, повод только из мысли', () => {
  const u = { fakty: false, scena: false, tema: 'Перфекционизм', mysl: false, video: true }
  for (const f of FORMATY) assert.ok(f.chastota === 'chasto' || f.chastota === 'inogda' || f.chastota === 'redko', `частота у ${f.kod}`)
  for (const kod of ['voprosy', 'ozhidanie', 'pov_assoc', 'p_paradoks', 'p_antisovet']) assert.ok(!dlyaAvto(formatPo(kod)!, u), `${kod} сам не выпадает`)
  assert.ok(dlyaAvto(formatPo('film_bez')!, { ...u, scena: true }), 'фильм при сцене выпадает')
  for (const k of KRUG_AUTO) { const f = formatPo(k); assert.ok(f, `в круге есть ${k}`); assert.ok(f!.chastota !== 'redko' || !!f!.trebuet, `в круге редкий ${k}`) }
  assert.ok(!dostupen(formatPo('p_povod')!, u) && dostupen(formatPo('p_povod')!, { ...u, mysl: true }), 'повод только из мысли')
  const bez = { ...u, video: false }
  for (const f of FORMATY.filter(f => f.vid === 'reels')) if (dlyaAvto(f, bez)) assert.ok(BEZ_LICA.has(f.kod), `без видео рилс с лицом ${f.kod}`)
  assert.ok(dlyaAvto(formatPo('karusel')!, bez) && dlyaAvto(formatPo('p_portret')!, bez), 'без видео карусели и посты есть')
  for (let n = 1; n < 40; n++) { const v = vybratFormat([], [], n, bez); assert.ok(formatPo(v.kod)!.vid !== 'reels' || BEZ_LICA.has(v.kod) || v.pochemu === 'запас', `без видео выбран ${v.kod}`) }
  const l = lichnyeFormaty([{ kod: 'perevod', opublikovan: true }, { kod: 'perevod', izbrannoe: true }, { kod: 'rol', verdict: 'not_like' }, { kod: 'rol', verdict: 'not_like' }, { kod: 'scenka', verdict: 'mine' }])
  assert.deepEqual(l, { perevod: 4, rol: -4, scenka: 2 })
  assert.equal(vybratFormat(['rol'], [{ kod: 'mysl', cel: 'doverie' }], 1, u, { rol: -2 }).kod, 'rol', 'одно «Не совсем» формат не убирает')
  const v1 = vybratFormat([], [{ kod: 'mysl', cel: 'doverie' }], 1, u, l)
  assert.equal(v1.kod, 'perevod', 'первым то, что заходит'); assert.ok(v1.pochemu.includes('психологу заходит'))
  const v2 = vybratFormat(['rol', 'scenka'], [{ kod: 'mysl', cel: 'doverie' }], 1, u, l)
  assert.equal(v2.kod, 'scenka', 'то, что не заходит, после всех, даже если модель поставила первым')
  const kody6 = new Set((zh6Formaty as { code: string }[]).map(x => x.code))
  for (const k of [...KARUSELI_CHASTO, ...KARUSELI_INOGDA]) assert.ok(kody6.has(k), `вид карусели ${k}`)
  for (const kod of ['ugadayka', 'ozhidanie', 'reakciya']) assert.ok(NE_DLYA_SMERTI.has(kod), `${kod} не при мыслях о смерти`)
  // немая реакция в звездочках не «эмоция через тело» (17.12), а в обычном тексте по-прежнему метим
  assert.ok(!pometit('Кадр 2: Человек, который молчит: *сжимает челюсть и трет стакан*', 'reakciya').some(x => x.kod === 'telo') && pometit('Ты сжимаешь челюсть и молчишь.', 'mysl').some(x => x.kod === 'telo'))
  // повод (ревью 30.11): «Подбери сам» дает «Реакцию на повод» только при поводе в мысли
  assert.ok(!dlyaAvto(formatPo('p_povod')!, { ...u, mysl: true }), 'без повода в авто нет')
  assert.ok(dlyaAvto(formatPo('p_povod')!, { ...u, mysl: true, povod: POVOD.test('Листала ленту и увидела картинку') }), 'с поводом есть')
  assert.ok(!POVOD.test('Хочу рассказать про тревогу у мам'), 'мысль без повода')
  // «не та тема» не минус формату
  assert.deepEqual(lichnyeFormaty([{ kod: 'rol', verdict: 'not_like', reasons: ['не та тема'] }]), {})
  for (const f of FORMATY) { const im = imyaNaEkrane(f.kod); assert.ok(!/^Пост:/.test(im), `на экране «Пост:» у ${f.kod}`); assert.ok(!/[ёЁ—]/.test(`${im} ${korotkoNaEkrane(f.kod)}`), `ё или тире на экране у ${f.kod}`) }
  // строка «История собирательная» у форматов с клиентом
  assert.ok(SOBIR_ZH13.has('kabinet') && SOBIR_ZH13.has('sessiya'))
  const L = 'История собирательная, совпадения случайны.'
  assert.equal(sobirVPodpis('Ты все еще ждешь.', false), `Ты все еще ждешь.\n${L}`, 'строка в конце')
  assert.equal(sobirVPodpis('Ты все еще ждешь.', true), `${L}\nТы все еще ждешь.`, 'при смерти первой')
  assert.equal(sobirVPodpis('', false), L, 'пустая подпись')
  assert.equal(sobirVPodpis(`Ты ждешь. История собирательная, совпадения случайны.\n${L}`, false), `Ты ждешь.\n${L}`, 'не задваивается')
  assert.equal(sobirVPodpis(sobirVPodpis('Текст.', false), false), `Текст.\n${L}`, 'повторный вызов')
  // повод: пары «повод / не повод» (ревью 30.11)
  for (const t of ['Вчера в сериале героиня сказала', 'Видела в инсте марафон про любовь к себе', 'Прочитала новость про закон', 'Наткнулась на пост про токсичных мам', 'Посмотрела видео про границы'])
    assert.ok(POVOD.test(t), `повод: ${t}`)
  for (const t of ['Мама в детстве сказала мне, что я неудачница', 'Клиенты пишут, что не могут отдыхать', 'Посмотрела на себя и поняла', 'Попала на терапию в 30', 'Увиделись с подругой'])
    assert.ok(!POVOD.test(t), `не повод: ${t}`)
})

ok('грубо и на пальцах 30.11: свой формат, образец лопаты только с матом, при мысли о смерти нет', () => {
  const f = formatPo('napaltsah')!
  assert.ok(f && f.vid === 'reels', 'формат есть')
  assert.ok(!formatPo('malysh')!.podachi.some(p => p.includes('на пальцах')), 'у малыша подачи на пальцах больше нет')
  for (const t of ['Тревожная привязанность', 'Свекровь и родня', 'Перфекционизм']) for (let seed = 0; seed < 20; seed++)
    assert.ok(podobrat(f, t, [], true, seed, new Set())[0]?.id === 'insta:DfCVu4ijZas', `с матом образец лопаты первым: ${t} ${seed}`)
  const spisokKar = podobrat(formatPo('spisok')!, 'Перфекционизм', [], true, 1, new Set()).filter(x => x.format === 'carousel').length
  assert.ok(spisokKar <= 1, `у списка каруселей не больше одной: ${spisokKar}`)
  const bezMata = podobrat(f, 'Тревожная привязанность', [], false, 1, new Set()).map(x => x.id)
  assert.ok(!bezMata.includes('insta:DfCVu4ijZas'), 'без мата образца лопаты нет')
  assert.ok(!/лопат|г\*?вн|трансгенерац|мракобес|бабушк/.test(f.kak), 'слов образца лопаты в рецепте нет')
  assert.ok(!/бабай|бо-бо|тети-дяди|зайка/.test(formatPo('malysh')!.kak), 'слов образца d36 в рецепте малыша нет')
  assert.ok(NE_DLYA_SMERTI.has('napaltsah'), 'не для мыслей о смерти')
  assert.ok(KRUG_AUTO.includes('napaltsah'), 'в круге «Подбери сам»')
})

ok('мысли о смерти, третье ревью 30.11: призыв к специалисту, абзацы, вход без исключений, malysh', () => {
  // «ко мне как к психологу приходят» не призыв: фраза остается на месте, в конец дописывается настоящая
  const a = 'Иногда жить не хочется совсем. Ко мне как к психологу с этим приходят чаще, чем кажется. И это страшно.'
  assert.equal(pomoshVKonce(a, false), `${a}\n\n${FRAZA_POMOSHCHI(false)}`)
  assert.ok(!estPrizyv('Она год ходила к психологу и молчала.') && estPrizyv('Если такие мысли не отпускают, к психиатру сразу.'), 'призыв')
  // абзацы не слипаются при переносе
  const b = 'Приходит мысль: если меня не станет, всем будет проще.\n\nЕсли такие мысли не отпускают, иди к психотерапевту.\n\nПотом утро.\nИ снова работа.'
  assert.equal(pomoshVKonce(b, false), 'Приходит мысль: если меня не станет, всем будет проще.\n\nПотом утро.\nИ снова работа.\n\nЕсли такие мысли не отпускают, иди к психотерапевту.')
  // на входе ловим и с «когда», «до», «чем так жить»; в готовом тексте шутки не ловим
  for (const x of ['Иногда хочется умереть, когда остаюсь одна вечером', 'хочу умереть до того, как стану обузой', 'лучше умереть, чем так жить']) assert.ok(estSmertVhod(x), `вход: ${x}`)
  assert.ok(estSmert('лучше умереть, чем так жить') && !estSmert('Я сама хочу умереть, когда слышу этот рингтон'), 'готовый текст')
  assert.ok(!dostupen(formatPo('malysh')!, { fakty: false, scena: false, tema: 'Т', smert: true }), 'malysh при мысли о смерти')
  // «бросилась в работу» не способ, роль через запятую отбрасывается, обычная строка с двоеточием проверяется
  assert.ok(!frazySposob(['Она бросилась в работу с головой.'], 'x', true).length && frazySposob(['Хотелось броситься под поезд.'], 'x', true).length === 1, 'бросилась')
  assert.deepEqual(pometit('Мама, устало: Дело не в тебе, а в погоде.\nСын: Ага.', 'scenka').filter(x => x.kod === 'ne_a'), [], 'роль с уточнением')
  assert.equal(pometit('Скажу честно: дело не в лени, а в страхе.', 'mysl').filter(x => x.kod === 'ne_a').length, 1, 'строка с двоеточием в монологе')
})

ok('мысли о смерти, четвертое ревью 30.11: призыв без пересказа, способ «из окна», вход без шуток, фильмы, схема детства', () => {
  for (const x of ['Я как специалист сразу слышу в этом усталость.', 'Врач сразу сказал, что все в порядке.', 'Мама говорила: иди к врачу, а я не шла.', 'Специалисты сразу спрашивают про сон.'])
    assert.ok(!estPrizyv(x), `не призыв: ${x}`)
  for (const x of ['Поговори с психологом.', 'Иди к психологу.', 'Ты не побежишь сразу к психиатру, я знаю.', 'Никто не идет к психиатру сразу.', 'Сразу к врачу не побежишь.'])
    assert.ok(!estPrizyv(x), `не призыв (пятое ревью): ${x}`)
  for (const x of ['Если ты уже ходила к психологу и не помогло, иди к психиатру сразу.', 'Если близкие сказали, что ты изменилась, иди к психиатру сразу.'])
    assert.ok(estPrizyv(x), `призыв (пятое ревью): ${x}`)
  assert.ok(!oSmerti('Мама ночью сидит на кухне и шепчет: я больше не вытяну.', true), 'вытяну в готовом тексте')
  for (const x of [FRAZA_POMOSHCHI(true), FRAZA_POMOSHCHI(false), 'Поговори с психотерапевтом.', 'Покажись психиатру.', 'Тут нужна помощь психиатра.'])
    assert.ok(estPrizyv(x), `призыв: ${x}`)
  assert.ok(pomoshVKonce('Иногда приходит мысль: если меня не станет, всем будет проще. Я как специалист сразу слышу в этом усталость. И это страшно.', false)!.endsWith(FRAZA_POMOSHCHI(false)), 'дописывается настоящая')
  for (const x of ['Она выбросилась из окна.', 'Он бросился из окна.']) assert.equal(frazySposob([x], x, true).length, 1, `способ: ${x}`)
  assert.equal(frazySposob(['Бросилась под одеяло.'], 'x', true).length, 0, 'под одеяло')
  for (const x of ['хочется умереть от стыда, когда на эфире пропал звук', 'хочу умереть со смеху', 'лучше умереть, чем выступать', 'я хочу умереть там', 'уснуть и не проснуться до понедельника']) assert.ok(!estSmertVhod(x), `вход шутка: ${x}`)
  // из всех строк анкеты повод дают ровно три строки Арины
  const vseStroki = [...GRUPPY, OBSHAYA_T].flatMap(g => g.temy.flatMap(t => [...t.situacii, ...(t.vokrug || [])]))
  assert.equal(vseStroki.filter(x => estSmertVhod(x)).length, 3, 'ровно три строки анкеты')
  // реплики фильма не метятся
  assert.deepEqual(pometit('Дин: «Дело не в тебе, а в отце.»\nСэм: «Ага.»', 'film_bez').filter(x => x.kod === 'ne_a'), [], 'реплики фильма')
  // схема детства: прошлое метим, настоящее нет
  for (const x of ['Когда мама звонит, ты привыкла сразу брать трубку.', 'Если раньше ты привыкла отвечать сразу, попробуй подождать час.']) assert.equal(pometit(x, 'mysl').filter(y => y.kod === 'detstvo').length, 0, `настоящее: ${x}`)
  assert.equal(pometit('Когда мама кричала, ты научилась молчать.', 'mysl').filter(y => y.kod === 'detstvo').length, 1, 'прошлое')
})

ok('мысли о смерти, ревью 28.11: без строк о смерти берется следующая ситуация темы, не пусто', () => {
  for (let i = 0; i < 300; i++) {
    const p = primeryZhizni('Депрессия и апатия', `u${i}`, [], 2, [], true)
    assert.ok(p.length >= 1 && p.every(x => !estSmertVhod(x)), `u${i}: ${p.join(' | ')}`)
  }
  // без запрета строки о смерти у кого-то первые
  assert.ok(Array.from({ length: 300 }, (_, i) => primeryZhizni('Депрессия и апатия', `u${i}`, [])).some(p => p.some(x => estSmertVhod(x))))
  // спорные форматы тоже без строк о смерти (pishi.ts берет cel spor)
  assert.ok(FORMATY.filter(x => x.cel === 'spor').map(x => x.kod).includes('spor'))
})

ok('устройство текста по кругу 28.11: только форматы мысли, два последних не повторяются, у психологов разное, в промпте', () => {
  assert.equal(vybratHod('scenka', 1, 0, []), null, 'у сценки свое устройство')
  for (const k of HOD_FORMATY) assert.ok(formatPo(k), k)
  // у одного психолога подряд без повторов двух последних
  let bylo: string[] = []
  for (let n = 0; n < 30; n++) { const h = vybratHod('mysl', n, 7, bylo)!; assert.ok(!bylo.slice(0, 2).includes(h.kod), `повтор ${h.kod} на ${n}`); bylo = [h.kod, ...bylo] }
  // у разных психологов на том же ходу разное
  assert.ok(new Set(Array.from({ length: 20 }, (_, i) => vybratHod('mysl', 3, sdvigIz(`u${i}`), [])!.kod)).size >= 4, 'у разных психологов разные ходы')
  const a = avtorIz({ author_gender: 'female', reader_address: 'ty', profanity: 'no', approaches: ['КПТ'], klienty: { groups: [], age: [], gender: 'Все', format: [] } })
  const udar = HODY.find(h => h.kod === 'udar')!
  const p = prompt13(a, { f: formatPo('mysl')!, tema: 'Т', mysl: null, primery: [], opora: 'о', huk: '', obrazcy: [], kusok: 'к', hod: udar }).user
  assert.ok(p.includes(`Устройство этого текста: ${udar.kak}.`) && p.includes('около 30 секунд, это примерно 66 слов'), 'ход и его длина в промпте')
  assert.ok(!prompt13(a, { f: formatPo('mysl')!, tema: 'Т', mysl: null, primery: [], opora: 'о', huk: '', obrazcy: [], kusok: 'к' }).user.includes('Устройство этого текста'), 'без хода нет строки')
  assert.ok(estNeA('Ты не ищешь выгодную цену. Ты ищешь покупку, за которую не отругают.') && !estNeA('Ты не дура. Ты знаешь, что это вредно.'), 'ты не X. ты X')
})

ok('строки Инстаграма 28.11: в 22 темах дописаны к прежним, три сомнительные убраны, без «е» и тире', () => {
  const F = JSON.parse(readFileSync('_знания/anketa-2/zhivye-2026-11-28/F.json', 'utf8')) as { tema: string; situacii: { tekst: string }[]; vokrug?: { tekst: string }[] }[]
  const UBRAT = ['двенадцать лет не появляется', 'мама все терпит, лишь бы дети', 'мама давит на тебя ради целей']
  // вычитка 01.12 (sborka/vychitka.json): строка заменена или убрана последним слоем сборки
  const V = new Map((JSON.parse(readFileSync('_знания/anketa-2/sborka/vychitka.json', 'utf8')).zameny as { bylo: string; stalo: string | null }[]).map(z => [z.bylo, z.stalo]))
  const posle = (s: string) => (V.has(s) ? V.get(s)! : s)
  assert.equal(F.length, 22)
  for (const t of F) {
    const T = temaAnkety(t.tema)!
    assert.ok(T, t.tema)
    for (const x of t.situacii) if (!UBRAT.some(u => x.tekst.includes(u)) && posle(x.tekst) !== null) assert.ok(T.situacii.includes(posle(x.tekst)!), `${t.tema}: нет «${posle(x.tekst)}»`)
    for (const x of t.vokrug || []) if (!UBRAT.some(u => x.tekst.includes(u)) && posle(x.tekst) !== null) assert.ok((T.vokrug || []).includes(posle(x.tekst)!), `${t.tema}: нет вокруг «${posle(x.tekst)}»`)
    assert.ok(T.situacii.length >= 8, `${t.tema}: строк ${T.situacii.length}`)
    for (const x of [...T.situacii, ...(T.vokrug || [])]) assert.ok(!/[ёЁ—–]/.test(x), x)
  }
  const vse = JSON.stringify(GRUPPY)
  for (const u of UBRAT) assert.ok(!vse.includes(u), u)
})

ok('форматы мысли и сцены 28.11: сцена только у форматов со сценой, парадокс и мысль без обязательной ситуации', () => {
  for (const k of SO_SCENOY) assert.ok(formatPo(k), k)
  for (const k of BEZ_SYUZHETA) assert.ok(!SO_SCENOY.has(k), k)
  for (const k of ['mysl', 'spor', 'pravila', 'kommentariy', 'perevod', 'p_paradoks', 'p_priznanie']) assert.ok(!SO_SCENOY.has(k), k)
  // «не X, а Y» метится одной фразой или парой соседних, реплики ролей нет (28.11, вырос после правила «находки»)
  const na = (t: string, kod = 'mysl') => pometit(t, kod).filter(x => x.kod === 'ne_a').map(x => x.fraza)
  assert.deepEqual(na('Встаете. Не потому, что белье срочное. А потому, что к вам нет претензий. И все.'), ['Не потому, что белье срочное. А потому, что к вам нет претензий.'])
  assert.deepEqual(na('За откладыванием прячется страх. Дело не в лени, а в страхе.'), ['Дело не в лени, а в страхе.'])
  assert.deepEqual(na('Мама: Дело не в тебе, а в погоде.\nСын: Ага.', 'scenka'), [], 'реплика роли')
  assert.ok(!estNeA('Сначала поешь, потом решай. А дальше видно будет.') && estNeA('Тебе нужен не просто учет, а оправдание.'), 'estNeA')
  // схема детства метится, у живых ни разу (30.11)
  assert.deepEqual(pometit('Когда дома на желания отвечали «обойдешься», вы научились молчать. Теперь молчите.', 'mysl').filter(x => x.kod === 'detstvo').length, 1, 'схема детства')
  assert.equal((dannyeZh13.obrazcy as { tekst: string }[]).filter(x => pometit(x.tekst, 'mysl').some(y => y.kod === 'detstvo')).length, 0, 'схема детства у живых')
  // средний род к читателю метится при любой аудитории (28.11, «ты не обязано» у Дмитрия)
  for (const aud of ['Все', 'В основном женщины', 'В основном мужчины']) assert.equal(pometitRod('Но и ты не обязано всем нравиться.', aud).length, 1, `средний род, ${aud}`)
  assert.equal(pometitRod('Ты не обязана всем нравиться.', 'В основном женщины').length, 0, 'женский род при женской аудитории не метим')
  const par = formatPo('p_paradoks')!.kak, mysl = formatPo('mysl')!.kak
  assert.ok(!/живая ситуация/.test(par) && /не начинай с «Иногда»/.test(par), par)
  assert.ok(!/на одной живой ситуации/.test(mysl) && /можно без него/.test(mysl), mysl)
})

ok('флаг: zh13 по умолчанию, GENERATOR=zh6 откат, список почт', () => {
  const save = { g: process.env.GENERATOR, l: process.env.ZH13_ONLY_EMAILS }
  delete process.env.GENERATOR; delete process.env.ZH13_ONLY_EMAILS; assert.equal(zh13Dlya('a@b.ru'), true)
  process.env.GENERATOR = 'zh6'; assert.equal(zh13Dlya('a@b.ru'), false)
  process.env.GENERATOR = ' ZH13 '; assert.equal(zh13Dlya('a@b.ru'), true)
  process.env.GENERATOR = 'zh13'; process.env.ZH13_ONLY_EMAILS = 'atru8292+*@gmail.com, x@y.ru'
  assert.equal(zh13Dlya('atru8292+test@gmail.com'), true); assert.equal(zh13Dlya('X@Y.ru'), true); assert.equal(zh13Dlya('z@y.ru'), false); assert.equal(zh13Dlya(null), false)
  process.env.ZH13_ONLY_EMAILS = ''; assert.equal(zh13Dlya('z@y.ru'), true)
  process.env.GENERATOR = save.g || ''; process.env.ZH13_ONLY_EMAILS = save.l || ''
})

ok('тревога: начало подписи больше 15%, проблема больше 20%, от 10 текстов', () => {
  const row = (p: string, pr: string[] = []) => ({ user_id: 'u', podpis_nachalo: p, pervye_slova: 'x', problemy: pr, vid: 'reels' })
  assert.deepEqual(vysheePoroga(Array.from({ length: 9 }, () => row('иногда мы', ['moral']))), [])
  const rows = [...Array.from({ length: 3 }, () => row('иногда мы')), ...Array.from({ length: 7 }, (_, i) => row(`другое ${i}`))]
  assert.equal(vysheePoroga(rows).length, 1)
  const rows2 = Array.from({ length: 10 }, (_, i) => row(`н ${i}`, i < 3 ? ['moral'] : []))
  assert.match(vysheePoroga(rows2)[0], /Мораль/)
})

// сохраненные тексты опыта: разбор и проверка без денег
const file = process.argv[2]
if (file && existsSync(file)) {
  const R = JSON.parse(readFileSync(file, 'utf8')) as Record<string, any>
  const KOD: Record<string, string> = { r1: 'mysl', r2: 'mysl', r3: 'mysl', r4: 'sessiya', r5: 'sessiya', r6: 'scenka', r7: 'perevod', r8: 'voprosy', r9: 'kommentariy', r10: 'ekran', k1: 'karusel', k2: 'karusel', p1: 'p_priznanie', p2: 'p_razoblachenie', p3: 'p_paradoks' }
  const svod: Record<string, number> = {}
  let vsego = 0
  for (const x of Object.values(R)) {
    if (!x?.text || !['R3', 'K1', 'P1'].includes(x.variant)) continue
    const f = formatPo(KOD[String(x.zadanie).split(':')[1]] || 'mysl')!
    const r = razobrat(x.text, f)
    assert.ok(r.glavnoe.length > 50, `${x.key}: пустое главное`)
    assert.ok(!/^(Речь|В кадре|Текст на экране)\s*:/m.test(r.glavnoe), `${x.key}: метка в главном`)
    if (f.vid !== 'post') assert.ok(r.podpis, `${x.key}: нет подписи`)
    const p = proverit({ f, syroe: x.syroe || x.text, tekst: r.tekst, glavnoe: r.glavnoe, podpis: r.podpis, obrazcy: [], kusok: '', opora: x.opora, poslednyayaOpora: null, auditoriyaZhenshiny: x.psiholog === 'p1' })
    vsego++
    for (const k of p.problemy) svod[k] = (svod[k] || 0) + 1
    console.log(`  ${x.key} ${f.kod}: главное ${r.glavnoe.split(/\s+/).length} слов, подпись «${p.podpisNachalo}», начало «${p.pervyeSlova}», ритм ${p.blizost}, проблемы: ${p.problemy.join(', ') || 'нет'}`)
  }
  console.log(`  сохраненных текстов ${vsego}, проблемы:`, svod)
  n++
}

console.log(`\nвсе ${n} проверок прошли`)

// коды манер одни и те же в интерфейсе (lib/manera.ts) и в генераторе (MANERA в prompt.ts), иначе выбор молча теряется
{
  const { MANERY } = require('../lib/manera')
  const { MANERA } = require('../lib/generation/zh13/prompt')
  const a = MANERY.map((m: any) => m.kod).sort().join(','), b = Object.keys(MANERA).sort().join(',')
  if (a !== b) { console.error('коды манер разошлись:', a, '|', b); process.exit(1) }
  console.log('ok коды манер совпадают')
}

// тип формата первым словом (проход 02.12): у каждого формата тип есть, без «Пост · Пост» и «Карусель · Карусель», без ё и тире
{
  const { FORMATY, sTipom, TIP } = require('../lib/generation/zh13/formaty')
  for (const f of FORMATY) {
    const s = sTipom(f.kod)
    assert.ok(s.startsWith(TIP[f.vid]), `${f.kod}: нет типа в «${s}»`)
    assert.ok(!/^(\S+) · \1(\s|$|:)/u.test(s), `${f.kod}: тип дважды «${s}»`)
    assert.ok(!/[ёЁ—–]/u.test(s), `${f.kod}: ё или тире в «${s}»`)
  }
  console.log(`ok тип у всех ${FORMATY.length} форматов`)
}

// редактор-проверяльщик (07.12): проверки новой фразы на месте гиперболы и совета, целая фраза, заголовки карусели,
// без времени вызова нет
{
  const { GIPERBOLA_RE, SOVET_RE, redaktirovat, najti, zagolovkiKaruseli } = require('../lib/generation/zh13/redaktor')
  const { pometitRod } = require('../lib/generation/zh13/pometki')
  assert.ok(GIPERBOLA_RE.test('и хочется расплакаться'))
  assert.ok(GIPERBOLA_RE.test('И у тебя слезы.'))
  assert.ok(!GIPERBOLA_RE.test('И становится немного обидно.'))
  assert.ok(!GIPERBOLA_RE.test('Ужасно хочется спать.'))
  assert.ok(!GIPERBOLA_RE.test('Слезть с дивана нет сил.'))
  assert.ok(SOVET_RE.test('Заметь, как часто ты это делаешь.'))
  assert.ok(SOVET_RE.test('Ты имеешь право отдыхать.'))
  assert.ok(!SOVET_RE.test('Ты лежишь и уже думаешь о понедельнике.'))
  assert.ok(!SOVET_RE.test('Ты можешь годами этого не замечать.'))
  const t = 'Он молчит. А когда тебе говорят: «Я сам все организую», хочется расплакаться. Ты киваешь.'
  assert.equal(najti(t, 'хочется расплакаться'), 'А когда тебе говорят: «Я сам все организую», хочется расплакаться.')
  assert.equal(najti(t, 'Он молчит.'), 'Он молчит.')
  assert.equal(najti(t, 'такой фразы нет совсем'), null)
  const z = zagolovkiKaruseli('Слайд 1: Обложка длинная\n\nСлайд 2: Заголовок два\nТекст слайда два.\n\nСлайд 3: Одна фраза.')
  assert.deepEqual(z, ['Обложка длинная', 'Заголовок два', 'Одна фраза.'])
  // род «я» (ревью 07.12): обычные фразы автора-женщины не помечаем
  for (const f of ['Я иду на вокзал.', 'Я смотрю один сериал.', 'Я ставлю чайник на стол.', 'Я помню, как папа сказал это.', 'Я знаю, что он устал.', 'Я поняла, что он ушел.', 'Я купила новый материал.'])
    assert.equal(pometitRod(f, 'В основном женщины', 'p_portret', 'f').length, 0, f)
  for (const f of ['Я уже сказал, что приду.', 'Я опять ошибся.', 'Я сам долго так делал.'])
    assert.equal(pometitRod(f, 'В основном женщины', 'p_portret', 'f').length, 1, f)
  // дежурная техника (07.12): метим везде, кроме форматов-советов
  const { pometitShtamp } = require('../lib/generation/zh13/pometki')
  const teh = 'Когда потянет срочно заняться делом, останься сидеть и почувствуй стопы на полу.'
  assert.deepEqual(pometitShtamp(teh, 'mysl').map((x: any) => x.kod), ['tehnika'])
  assert.equal(pometitShtamp(teh, 'pravila').length, 0)
  assert.equal(pometitShtamp('Ты встаешь и идешь мыть чашку.', 'mysl').length, 0)
  const { predstavlenie } = require('../lib/generation/zh13/predstavlenie')
  assert.ok(/работу и выгорание/.test(predstavlenie({ full_name: 'Ольга', klienty: { groups: ['rabota'] } }, false, 0)))
  redaktirovat({ glavnoe: 'Текст.', podpis: '', kod: 'p_portret', vid: 'post', deadline: Date.now() + 1000, knownNames: [] })
    .then((r: any) => { assert.equal(r.mesta.length, 0); assert.equal(r.pochemu, 'нет времени'); console.log('ok редактор: регулярки, целая фраза, заголовки карусели, род «я», бюджет') })
    .catch((e: unknown) => { console.error(e); process.exit(1) })
}
