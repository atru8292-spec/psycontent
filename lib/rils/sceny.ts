// Готовое видео из рилса без голоса (17.12, решение Арины: «давай простое, чтобы сервис собирал целиком»): сцены из кадров.
// Чистые функции без сервера: экран по ним решает, предлагать ли видео. Лицо и съемка не нужны, ролик это фон и надписи.
import type { Kadr } from '../kadry'

// форматы, где в кадре ничего не играют; остальные (Вопрос и реакция, POV-сценка) нужно снимать
export const VIDEO_KODY = new Set(['ekran', 'pov_assoc', 'slyshit'])
export const KADROV_MAX = 14, SEK_MAX = 75
// shapka: держится сверху весь ролик; krupno: слово-удар; metka: мелкая строка над текстом
export type Scena = { tekst: string; krupno?: string; metka?: string; strelka?: boolean; sek: number }
export type Scenariy = { shapka: string; sceny: Scena[]; vsego: number }

const chist = (s: string) => s.replace(/\s*\[[^\]]*\]\s*/gu, ' ').replace(/[ \t]+/gu, ' ').trim()
// «Говоришь психологу: “...”» целиком в кавычках: внешние кавычки это разметка модели, а не речь
const bezVneshnih = (s: string) => /^«[\s\S]*»$/u.test(s) && !/»[\s\S]*«/u.test(s.slice(1, -1)) ? s.slice(1, -1).trim() : s
const slov = (s: string) => (s.match(/[а-яёa-z0-9]+/giu) || []).length
// сколько держать: спокойно прочитать вслух; модель часто дает 2 секунды на десять слов
export const sekundNaChtenie = (t: string, ot?: number) => Math.min(8, Math.max(ot || 0, 2, Math.round((1 + slov(t) * 0.36) * 10) / 10))

export function scenariy(kod: string, kadry: Kadr[] | null): Scenariy | null {
  if (!VIDEO_KODY.has(kod) || !kadry || kadry.length < 2 || kadry.length > KADROV_MAX || kadry.some(k => !k.nadpis)) return null
  const t = kadry.map(k => bezVneshnih(chist(k.nadpis)))
  let shapka = '', sceny: Scena[]
  if (kod === 'pov_assoc') {
    shapka = t[0]
    sceny = kadry.map((k, i) => {
      if (!i) return { tekst: t[0], sek: sekundNaChtenie(t[0], 2.5) }
      // «УЖИН\nВключаю чужие разговоры», «ПАУЗА. Почему так долго?», «СТЫД «Что со мной не так?»»
      const m = t[i].match(/^([А-ЯЁ]{2,}(?:[ -][А-ЯЁ]{2,})*)(?:[\s.:,]+)([\s\S]+)$/u)
      return m ? { krupno: m[1], tekst: m[2].trim(), sek: sekundNaChtenie(t[i], k.sekundy) } : { tekst: t[i], sek: sekundNaChtenie(t[i], k.sekundy) }
    })
  } else if (kod === 'slyshit') {
    sceny = kadry.map((k, i) => {
      const m = t[i].match(/^([^:«“]{4,40}):\s*([\s\S]+)$/u)
      const tekst = m ? m[2].replace(/^“([\s\S]*)”$/u, '«$1»') : t[i]
      const vOpisanii = /в описании/iu.test(tekst)
      return { ...(m ? { metka: m[1] } : {}), tekst: vOpisanii ? 'Читай в описании' : tekst, ...(vOpisanii ? { strelka: true } : {}), sek: sekundNaChtenie(t[i], vOpisanii ? 4 : k.sekundy) }
    })
  } else sceny = kadry.map((k, i) => ({ tekst: t[i], sek: sekundNaChtenie(t[i], k.sekundy) }))
  // последнюю держим дольше: ролик идет по кругу, иначе конец съедается
  sceny[sceny.length - 1].sek = Math.round((sceny[sceny.length - 1].sek + 1) * 10) / 10
  const vsego = Math.round(sceny.reduce((a, s) => a + s.sek, 0) * 10) / 10
  return vsego > SEK_MAX ? null : { shapka, sceny, vsego }
}

export type Fon = 'svoy' | 'siren' | 'krem' | 'shalfey' | 'noch'
export const FONY: { kod: Fon; imya: string }[] = [
  { kod: 'svoy', imya: 'Твои цвета' }, { kod: 'siren', imya: 'Сирень' }, { kod: 'krem', imya: 'Крем' }, { kod: 'shalfey', imya: 'Шалфей' }, { kod: 'noch', imya: 'Темный' },
]
export const isFon = (x: unknown): x is Fon => FONY.some(f => f.kod === x)
