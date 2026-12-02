// Упаковка профиля на сервере: стиль (как у ее каруселей), картинки сторис и обложек, данные для экрана.
// Картинки через ImageResponse (Satori), как у каруселей; фото ее аватара из приватного бакета.
import { ImageResponse } from 'next/og'
import type { SupabaseClient } from '@supabase/supabase-js'
import { fontsFor } from '../carousel/fonts'
import { brandVersion, loadBranding, photoDataUrl, type Branding } from '../carousel/server'
import { renderStory, renderCover, SW, SH, COVER, type Ikona, type Story } from '../stories/render'
import type { Palette, TemplateStyle } from '../carousel/styles'
import type { Krug, Upakovka } from './sborka'

export type Stil = { style: TemplateStyle; colors: Partial<Palette> | null; fontPair: number }
// стиль профиля: выбранный в упаковке, иначе ее «мое оформление» каруселей, иначе Заметки с ее палитрой
export function stilDlya(b: Branding, u: Upakovka): Stil {
  const style = u.stil?.style || b.myDesign?.style || 't_zametki'
  const colors = b.myDesign && b.myDesign.style === style ? b.myDesign.colors : b.palette
  const fontPair = u.stil?.fontPair ?? (b.myDesign?.style === style ? b.myDesign.fontPair : 0)
  return { style, colors: colors || null, fontPair }
}
// версия оформления для адреса картинок: смена фото, палитры или «моего оформления» дает новый адрес (грабли 6 каруселей)
export const versiyaOformleniya = (b: Branding, u: Upakovka) => `${u.versiya || 0}-${brandVersion(b)}-${stilDlya(b, u).style}`
export const KRUG_IMYA: Record<Krug, string> = { terapiya: 'Терапия', obomne: 'Обо мне' }
export const KRUG_IKONA: Record<Krug, Ikona> = { terapiya: 'terapiya', obomne: 'obomne' }

export async function pngStory(db: SupabaseClient, userId: string, u: Upakovka, krug: Krug, n: number, b?: Branding): Promise<ArrayBuffer | null> {
  const st = u.krugi?.[krug]
  const story: Story | undefined = st?.[n - 1]
  if (!st || !story) return null
  const br = b || await loadBranding(db, userId)
  const stil = stilDlya(br, u)
  // только аватар (ревью 02.12: loadImages в Премиуме тянул все фото каруселей ради одного)
  const foto = story.rol === 'foto' && br.avatarPath ? await photoDataUrl(db, br.avatarPath) : null
  const el = renderStory({ story, nomer: n, vsego: st.length, krug: KRUG_IMYA[krug], style: stil.style, colors: stil.colors, fontPair: stil.fontPair, foto, imya: u.fakty?.imya || br.fullName, data: dataSegodnya() })
  return new ImageResponse(el, { width: SW, height: SH, fonts: await fontsFor(stil.style) }).arrayBuffer()
}
export async function pngCover(db: SupabaseClient, userId: string, u: Upakovka, ikona: Ikona, b?: Branding): Promise<ArrayBuffer> {
  const br = b || await loadBranding(db, userId)
  const stil = stilDlya(br, u)
  const el = renderCover({ ikona, style: stil.style, colors: stil.colors, fontPair: stil.fontPair, bukva: u.fakty?.imya || br.fullName })
  return new ImageResponse(el, { width: COVER, height: COVER, fonts: await fontsFor(stil.style) }).arrayBuffer()
}
// дата для шапки Заметок: сегодняшняя по Москве («2 декабря»)
function dataSegodnya(): string {
  return new Date(Date.now() + 3 * 3600000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' })
}

// картинок не больше 200 за 10 минут на человека (ревью 02.12: Satori ест процессор, сервер общий с Razbor);
// экран круга за раз берет до 9 сторис с обложкой, правка и превью столько же
const risunki = new Map<string, number[]>()
export function mozhnoRisovat(userId: string, n: number): boolean {
  const t = Date.now(), x = (risunki.get(userId) || []).filter(v => t - v < 600000)
  if (x.length + n > 200) return false
  if (risunki.size > 2000) for (const [k, v] of risunki) if (!v.some(z => t - z < 600000)) risunki.delete(k)
  risunki.set(userId, [...x, ...Array(n).fill(t)]); return true
}

// аватар психолога для схемы профиля на экране (02.12): файл из приватного бакета, только свой
export async function avatarFoto(db: SupabaseClient, userId: string): Promise<{ data: Buffer; type: string } | null> {
  const b = await loadBranding(db, userId)
  if (!b.avatarPath) return null
  const url = await photoDataUrl(db, b.avatarPath)
  const m = url?.match(/^data:([^;]+);base64,(.+)$/)
  return m ? { type: m[1], data: Buffer.from(m[2], 'base64') } : null
}
