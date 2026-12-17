// Цвета фонов ролика. Без сервера: превью фонов экран рисует сам на CSS (ревью 17.12: картинки с сервера вешали сайт)
import { contrast, isDark, mix, type Palette } from '../carousel/styles'
import type { Fon } from './sceny'

// ten: текст поверх живого видео или фото, нужна тень
export type Cveta = { bg: string; text: string; pyatna: string[]; akcent: string; ten?: boolean }
export const CVETA: Record<'siren' | 'krem' | 'shalfey' | 'noch', Cveta> = {
  siren: { bg: '#EDE4F7', text: '#3B2A22', pyatna: ['#C3A6E6', '#F8F2E8', '#D9C4F0'], akcent: '#33472B' },
  krem: { bg: '#F5EFE4', text: '#3B2A22', pyatna: ['#E8D3BC', '#EDE4F7', '#FBF7EF'], akcent: '#33472B' },
  shalfey: { bg: '#DDE2CC', text: '#2F2A20', pyatna: ['#B6BF9D', '#F5EFE4', '#C9D1B2'], akcent: '#33472B' },
  noch: { bg: '#2A211C', text: '#F5EFE4', pyatna: ['#3E5234', '#4A3B5C', '#3B2A22'], akcent: '#C3A6E6' },
}
// цвета ее каруселей; нечитаемую пару не берем
export function svoiCveta(p: Partial<Palette> | null | undefined): Cveta | null {
  if (!p?.bg || !p.text || contrast(p.bg, p.text) < 4.5) return null
  const a = p.accent || p.text, t = isDark(p.bg) ? '#FFFFFF' : '#000000'
  return { bg: p.bg, text: p.text, pyatna: [mix(p.bg, a, 0.3), mix(p.bg, t, 0.06), mix(p.bg, a, 0.16)], akcent: contrast(p.bg, a) >= 3 ? a : p.text }
}

export const NA_VIDEO: Cveta = { bg: '#1B1512', text: '#FFFFFF', pyatna: [], akcent: '#EDE4F7', ten: true }
export const cvetaFona = (fon: Fon, svoi: Cveta | null): Cveta => (fon === 'foto' || fon.startsWith('video:') ? NA_VIDEO : fon === 'svoy' ? svoi : CVETA[fon as keyof typeof CVETA]) || CVETA.siren
