// Готовое видео из рилса без голоса (17.12, решение Арины: «давай простое, чтобы сервис собирал целиком»): сцены из кадров.
// Чистые функции без сервера: экран по ним решает, предлагать ли видео. Лицо и съемка не нужны, ролик это фон и надписи.
import type { Kadr } from '../kadry'

// форматы, где в кадре ничего не играют; остальные (Вопрос и реакция, POV-сценка) нужно снимать
export const VIDEO_KODY = new Set(['ekran', 'slyshit'])
export const KADROV_MAX = 12, SEK_MAX = 55
// shapka: держится сверху весь ролик; krupno: слово-удар; metka: мелкая строка над текстом
export type Scena = { tekst: string; krupno?: string; metka?: string; strelka?: boolean; sek: number }
export type Scenariy = { shapka: string; sceny: Scena[]; vsego: number }

// Знаки, которых нет в нашем шрифте (эмодзи, стрелки), Satori качает из интернета и может зависнуть: оставляем только свои
const NE_NASHI = /[^\p{Script=Cyrillic}a-zA-Z0-9\s.,:;!?…«»“”„"'()[\]\-–—+=%№₽*/&@]/gu
// сначала приводим похожие знаки к своим: неразрывный дефис, «й» из двух знаков с Mac, апостроф; остальные чужие меняем на
// пробел, чтобы слова не слиплись (ревью 17.12)
const chist = (s: string) => s.normalize('NFC').replace(/[\u2010\u2011]/gu, '-').replace(/[\u2018\u2019]/gu, "'").replace(/\s*\[[^\]]*\]\s*/gu, ' ').replace(/\s*≠\s*/gu, ' не равно ').replace(NE_NASHI, ' ').replace(/[^\S\n]+/gu, ' ').replace(/ ([.,!?…])/gu, '$1').trim()
export const NADPIS_MAX = 160 // длиннее на экране не прочитать, и она вылезает из кадра
// у «Текста на экране» сцена и список целиком на одном кадре, как у живых (18.12): шрифт подбирается мельче, его ставят на паузу
export const NADPIS_MAX_EKRAN = 420
// «Говоришь психологу: “...”» целиком в кавычках: внешние кавычки это разметка модели, а не речь
const bezVneshnih = (s: string) => /^«[\s\S]*»$/u.test(s) && !/»[\s\S]*«/u.test(s.slice(1, -1)) ? s.slice(1, -1).trim() : s
const slov = (s: string) => (s.match(/[а-яёa-z0-9]+/giu) || []).length
// сколько держать: спокойно прочитать вслух; модель часто дает 2 секунды на десять слов
export const sekundNaChtenie = (t: string, ot?: number) => Math.min(8, Math.max(ot || 0, 2, Math.round((1 + slov(t) * 0.36) * 10) / 10))

// opisanie: у ролика есть описание, значит, в конце есть куда отправить человека
export function scenariy(kod: string, kadry: Kadr[] | null, opisanie = false): Scenariy | null {
  if (!VIDEO_KODY.has(kod) || !kadry || kadry.length < (kod === 'ekran' ? 1 : 2) || kadry.length > KADROV_MAX || kadry.some(k => !k.nadpis)) return null
  const t = kadry.map(k => bezVneshnih(chist(k.nadpis)))
  if (t.some(x => !x || x.length > (kod === 'ekran' ? NADPIS_MAX_EKRAN : NADPIS_MAX))) return null
  // «Как выглядит ...?» и список (18.12): у живых заголовок держится сверху весь ролик, список под ним
  const spisok = kod === 'ekran' && t.length === 2 && /^\s*1[.)]/u.test(t[1])
  const shapka = spisok ? t[0] : ''
  let sceny: Scena[]
  // сначала заголовок крупно, потом он уходит наверх (shapka держится со второй сцены), а под ним список
  if (spisok) sceny = [{ tekst: t[0], sek: Math.min(3, sekundNaChtenie(t[0])) }, { tekst: t[1], sek: Math.max(7, sekundNaChtenie(t[1], kadry[1].sekundy)) }]
  else if (kod === 'slyshit') {
    sceny = kadry.map((k, i) => {
      const m = t[i].match(/^([^:«“]{4,40}):\s*([\s\S]+)$/u)
      const tekst = m ? m[2].replace(/^“([\s\S]*)”$/u, '«$1»') : t[i]
      const vOpisanii = tekst.length < 40 && /в описании/iu.test(tekst)
      return { ...(m ? { metka: m[1] } : {}), tekst: vOpisanii ? 'Читай в описании' : tekst, ...(vOpisanii ? { strelka: true } : {}), sek: sekundNaChtenie(t[i], vOpisanii ? 4 : k.sekundy) }
    })
  } else sceny = kadry.map((k, i) => ({ tekst: t[i], sek: sekundNaChtenie(t[i], k.sekundy) }))
  // последнюю держим дольше: ролик идет по кругу, иначе конец съедается
  sceny[sceny.length - 1].sek = Math.round((sceny[sceny.length - 1].sek + 1) * 10) / 10
  const vsego = Math.round(sceny.reduce((a, s) => a + s.sek, 0) * 10) / 10
  return vsego > SEK_MAX ? null : { shapka, sceny, vsego }
}

export type Cvet = 'svoy' | 'siren' | 'krem' | 'shalfey' | 'noch'
// фон: цвет, видео по настроению («video:spokoyno») или фото психолога из каруселей
export type Fon = Cvet | `video:${string}` | 'foto'
export const FONY: { kod: Cvet; imya: string }[] = [
  { kod: 'svoy', imya: 'Твои цвета' }, { kod: 'siren', imya: 'Сирень' }, { kod: 'krem', imya: 'Крем' }, { kod: 'shalfey', imya: 'Шалфей' }, { kod: 'noch', imya: 'Темный' },
]
export const isFon = (x: unknown): x is Fon => FONY.some(f => f.kod === x) || x === 'foto' || (typeof x === 'string' && /^video:[a-z]{3,12}$/.test(x))
