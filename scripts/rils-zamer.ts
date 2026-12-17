// Замер сборки самого длинного ролика на живом фоне (ревью 17.12: на сервере сайта рядом чужой проект, 4 ядра).
// На сервере: cd /var/www/psycont && npx tsx@4.19.2 scripts/rils-zamer.ts   (FONY_DIR по умолчанию /opt/psycont-fony)
// Ничего не пишет в базу и не хранит ролик: только время и размер.
import { razobratKadry } from '../lib/kadry'
import { scenariy, SEK_MAX } from '../lib/rils/sceny'
import { cvetaFona } from '../lib/rils/cveta'
import { sobratVideo } from '../lib/rils/video'
import { videoFony } from '../lib/rils/klip'

const fraza = 'Я жду, когда ребенок уснет, чтобы наконец побыть без него, а потом сплю все меньше'
;(async () => {
  const fon = videoFony(1)[0]
  if (!fon) { console.log('клипов нет: проверь FONY_DIR'); process.exit(1) }
  // набираем кадры, пока ролик не упрется в предел длины
  let n = 2, s = scenariy('ekran', razobratKadry(Array.from({ length: n }, (_, i) => `Кадр ${i + 1}: ${fraza}`).join('\n'), [], 'ekran'))!
  for (;;) {
    const t = scenariy('ekran', razobratKadry(Array.from({ length: n + 1 }, (_, i) => `Кадр ${i + 1}: ${fraza}`).join('\n'), [], 'ekran'))
    if (!t) break
    s = t; n++
  }
  console.log(`кадров ${s.sceny.length}, ролик ${s.vsego} с (предел ${SEK_MAX}), фон ${fon.kod} клип ${fon.klip.id}`)
  for (const [imya, f] of [['цвет', { vid: 'cvet' as const }], ['живой фон', { vid: 'video' as const, klip: fon.est.length ? `${process.env.FONY_DIR || '/opt/psycont-fony'}/${fon.klip.id}.mp4` : '' }]] as const) {
    const t0 = Date.now()
    try {
      const b = await sobratVideo(`zamer-${imya}`, s, cvetaFona(f.vid === 'video' ? 'video:spokoyno' : 'siren', null), 'psy', undefined, f)
      console.log(`${imya}: ${((Date.now() - t0) / 1000).toFixed(1)} с, ${Math.round(b.length / 1024)} КБ`)
    } catch (e) { console.log(`${imya}: ошибка через ${((Date.now() - t0) / 1000).toFixed(1)} с`, (e as Error)?.name) }
  }
})()
