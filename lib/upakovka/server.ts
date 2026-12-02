// Упаковка профиля на сервере: стиль (как у ее каруселей), картинки сторис и обложек, данные для экрана.
// Картинки через ImageResponse (Satori), как у каруселей; фото ее аватара из приватного бакета.
import { ImageResponse } from 'next/og'
import type { SupabaseClient } from '@supabase/supabase-js'
import { fontsFor } from '../carousel/fonts'
import { loadBranding, loadImages, type Branding } from '../carousel/server'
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
export const KRUG_IMYA: Record<Krug, string> = { terapiya: 'Терапия', obomne: 'Обо мне' }
export const KRUG_IKONA: Record<Krug, Ikona> = { terapiya: 'terapiya', obomne: 'obomne' }

export async function pngStory(db: SupabaseClient, userId: string, u: Upakovka, krug: Krug, n: number, b?: Branding): Promise<ArrayBuffer | null> {
  const st = u.krugi?.[krug]
  const story: Story | undefined = st?.[n - 1]
  if (!st || !story) return null
  const br = b || await loadBranding(db, userId)
  const stil = stilDlya(br, u)
  const foto = story.rol === 'foto' ? (await loadImages(db, br, stil.style)).avatar : null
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
