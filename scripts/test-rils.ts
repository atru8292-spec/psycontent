// готовое видео из рилса без голоса: npx tsx scripts/test-rils.ts [--video] (--video собирает настоящий ролик, нужен ffmpeg)
import assert from 'node:assert/strict'
import { razobratKadry } from '../lib/kadry'
import { scenariy, sekundNaChtenie, VIDEO_KODY } from '../lib/rils/sceny'
import { cvetaFona, svoiCveta } from '../lib/rils/cveta'
import { argumenty, sobratVideo, Zanyato } from '../lib/rils/video'
import { klipDlya, klipyNastroeniya } from '../lib/rils/fony'
import { svoeFoto } from '../lib/carousel/svoya'
const s = (kod: string, t: string) => scenariy(kod, razobratKadry(t))
assert.equal(s('pov_assoc', 'Кадр 1: POV: нет пары\nКадр 2: УЖИН'), null, 'ассоциации убраны 17.12, видео из них не собираем')
const sl = s('slyshit', 'Кадр 1: «Говоришь психологу: “Ничего не хочется”»\nКадр 2: «Что слышит психолог: читать в описании»')!
assert.deepEqual([sl.sceny[0].metka, sl.sceny[0].tekst, sl.sceny[1].tekst, sl.sceny[1].strelka], ['Говоришь психологу', '«Ничего не хочется»', 'Читай в описании', true])
assert.equal(s('ekran', 'Кадр 1: «Да» и «нет»\nКадр 2: б')!.sceny[0].tekst, '«Да» и «нет»')
assert.equal(s('reakciya', 'Кадр 1: а\nКадр 2: б'), null, 'где играют, видео не собираем'); assert.equal(s('ekran', 'Просто текст'), null)
assert.equal(s('ekran', 'Кадр 1: а\nКадр 2: *молчит*'), null, 'кадр без надписи снимать человеку')
assert.ok(sekundNaChtenie('раз два три четыре пять шесть семь восемь девять десять', 2) > 4); assert.equal(sekundNaChtenie('да'), 2)
assert.equal(svoiCveta({ bg: '#FFFFFF', text: '#EEEEEE' }), null, 'нечитаемые цвета не берем'); assert.equal(cvetaFona('svoy', null), cvetaFona('siren', null))
// текст человека в команду не попадает: только имена наших файлов
assert.ok(!argumenty(s('ekran', "Кадр 1: '; rm -rf / #\nКадр 2: $(whoami)")!, { sceny: [{ x: 0, y: 0 }, { x: 0, y: 0 }] }, '/tmp/x').join(' ').match(/rm -rf|whoami/))
assert.ok(VIDEO_KODY.size === 2)
// ревью 17.12 вечер: путь фото только свой, клип только из лежащих на сервере, любой клип приводится к 1080x1920
const U = '11111111-1111-4111-8111-111111111111'
assert.ok(svoeFoto(U, `${U}/photo-1734400000000.jpg`) && svoeFoto(U, `${U}/avatar-1734400000000.png`))
for (const p of [`22222222-2222-4222-8222-222222222222/photo-1734400000000.jpg`, `${U}/../x/photo-1734400000000.jpg`, `${U}/%2e%2e/photo-1.jpg`, `${U}/slide-1734400000000.jpg`, `${U}/photo-1734400000000.jpg/../../a.jpg`, null, 5])
  assert.ok(!svoeFoto(U, p), String(p))
const vse = klipyNastroeniya('spokoyno').map(k => k.id)
for (let i = 0; i < 20; i++) assert.equal(klipDlya('spokoyno', 7, i, [vse[2]])!.id, vse[2], 'листаем только то, что есть')
assert.equal(klipDlya('spokoyno', 7, 0, []), null)
const sv = s('ekran', 'Кадр 1: а\nКадр 2: б')!
const arg = argumenty(sv, { sceny: [{ x: 0, y: 0 }, { x: 0, y: 0 }] }, '/tmp/x', { vid: 'video', put: '/opt/psycont-fony/1164.mp4' }).join(' ')
assert.ok(arg.includes('scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920') && arg.includes('-stream_loop -1 -threads 1 -i'), arg)
// ревью и проход новичком 17.12
assert.equal(s('ekran', `Кадр 1: а\nКадр 2: ${'слово '.repeat(40)}`), null, 'длинная надпись вылезает из кадра')
assert.equal(s('ekran', 'Кадр 1: Держись ❤️ ты\nКадр 2: усталость ≠ лень')!.sceny.map(x => x.tekst).join('|'), 'Держись ты|усталость не равно лень')
assert.equal(s('slyshit', 'Кадр 1: а\nКадр 2: Что слышит психолог: полный разбор в описании, а коротко тут усталость')!.sceny[1].strelka, undefined)
assert.equal(s('ekran', 'Кадр 1: как\u2011то так\nКадр 2: мои\u0306 дом→работа')!.sceny.map(x => x.tekst).join('|'), 'как-то так|мой дом работа')
;(async () => {
  if (process.argv.includes('--video')) { const moy = sobratVideo('u1', sl, cvetaFona('noch', null), 'psy')
    await assert.rejects(sobratVideo('u1', sl, cvetaFona('noch', null), 'psy'), Zanyato, 'один ролик на человека сразу')
    const b = await moy
    const ac = new AbortController(); const t0 = Date.now(); setTimeout(() => ac.abort(), 2500)
    await assert.rejects(sobratVideo('u2', sl, cvetaFona('krem', null), '', ac.signal)); assert.ok(Date.now() - t0 < 6000, 'ушел человек, сборка встала')
    assert.equal((await import('node:fs')).readdirSync((await import('node:os')).tmpdir()).filter(x => x.startsWith('psycont-rils-')).length, 0, 'папки стерты')
    assert.ok(b.length > 50000 && b.subarray(4, 8).toString() === 'ftyp', 'mp4'); console.log('ролик', Math.round(b.length / 1024), 'КБ') }
  console.log('видео: все проверки прошли')
})()
