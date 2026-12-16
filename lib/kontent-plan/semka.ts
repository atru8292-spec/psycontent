// Способ съемки и разрешенные плану форматы (контент-план v2, 01.12). Легкий модуль без банка строк: его берут и экраны.
import { FORMATY, type Format13 } from '../generation/zh13/formaty'

export type Semka = 'bez_lica' | 'golos' | 'v_kadre'
// Способ съемки из профиля (video_attitude пишет знакомство и Профиль строкой). Пусто или «Решу потом» = без лица:
// рилс с лицом тому, кто не снимает, хуже, чем ролик без лица тому, кто снимает (критик 01.12)
// строки те, что понимает генератор (settings.ts snimaetVideo) и тумблер Профиля
export const SEMKA_STROKI: Record<Semka, string> = { bez_lica: 'Пока без видео', golos: 'Голосом за кадром', v_kadre: 'Снимаю видео' }
export function semkaIz(videoAttitude: unknown): Semka {
  const v = String(videoAttitude || '')
  if (/за\s+кадром/iu.test(v)) return 'golos'
  if (/снимаю\s+видео|в\s+кадре/iu.test(v) && !/не\s+снима|без/iu.test(v)) return 'v_kadre'
  return 'bez_lica'
}

// без лица в плане: надписи на экране (film_bez только при сцене, ее план не ищет), карусель и посты
export const BEZ_LICA_PLAN = ['ekran', 'slyshit']
export const POSTY = ['p_razoblachenie', 'p_portret', 'p_otvet', 'p_udar', 'p_fraza', 'p_razlichenie', 'p_perevod', 'p_priznanie']
// форматы, которые план может поставить сам: без фактов, сцены и повода (их требует мысль автора), не «редко»
const vPlan = (f: Format13) => !f.trebuet && f.chastota !== 'redko'

export function dozvoleny(semka: Semka): string[] {
  if (semka !== 'v_kadre') return [...BEZ_LICA_PLAN, 'karusel', 'karusel_sovet', 'karusel_prorab', 'karusel_chuvstvo', 'karusel_perevod', 'karusel_nachalo', ...POSTY]
  return FORMATY.filter(vPlan).map(f => f.kod)
}

