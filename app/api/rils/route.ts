// Готовое видео из рилса без голоса (17.12). GET: цвета ее каруселей для выбора фона. POST {postId, fon}: mp4 целиком.
// Только свой текст. Ролик нигде не храним: собрали, отдали, временные файлы стерли. Лимит материалов не тратит (модель не зовем).
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { CodedError, errTag } from '@/lib/safe-error'
import { loadBranding, type Branding } from '@/lib/carousel/server'
import { razobratKadry } from '@/lib/kadry'
import { cvetaFona, svoiCveta } from '@/lib/rils/cveta'
import { ffmpegPut } from '@/lib/rils/ffmpeg'
import { isFon, scenariy } from '@/lib/rils/sceny'
import { mozhnoVideo, sobratVideo, uchestVideo, Zanyato } from '@/lib/rils/video'
import { seedIz } from '@/lib/seed'
import { serverTrack } from '@/lib/track-server'

export const maxDuration = 120
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const net = (error: string, status: number) => NextResponse.json({ error }, { status })
const svoi = (b: Branding) => svoiCveta(b.myDesign?.colors) || svoiCveta(b.palette)

export async function GET() {
  const user = await getSessionUser()
  if (!user) return net('unauthorized', 401)
  try { return NextResponse.json({ svoi: svoi(await loadBranding(getSupabaseAdmin(), user.id)) }) } catch (e) { console.error('rils cveta:', errTag(e)); return net('server_error', 500) }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return net('unauthorized', 401)
  const body = await req.json().catch(() => null)
  const postId = String(body?.postId || ''), fon = body?.fon
  if (!UUID.test(postId) || !isFon(fon)) return net('bad_request', 400)
  if (!ffmpegPut()) return net('off', 404)
  const t0 = Date.now()
  try {
    const db = getSupabaseAdmin()
    const r = await db.from('generated_posts').select('check_result').eq('id', postId).eq('user_id', user.id).maybeSingle()
    if (r.error) throw new CodedError('rils_post')
    const m = r.data?.check_result?.zh13
    if (!m || typeof m.glavnoe !== 'string') return net('not_found', 404)
    // с правкой автора, если она есть
    const tekst = typeof m.pravka === 'string' ? m.pravka : m.glavnoe
    // на экране уже другой текст: правка еще сохраняется, экран спросит снова
    if (typeof body.v === 'number' && body.v !== seedIz(tekst)) return net('ne_sohraneno', 409)
    const s = scenariy(m.kod, razobratKadry(tekst, m.kakSnyat || [], m.kod), !!m.podpis)
    if (!s) return net('ne_podhodit', 422)
    if (!mozhnoVideo(user.id)) return net('slishkom_chasto', 429)
    const b = await loadBranding(db, user.id)
    const mp4 = await sobratVideo(user.id, s, cvetaFona(fon, svoi(b)), b.handle.replace(/[^a-zA-Z0-9._]/g, '').slice(0, 30), req.signal)
    uchestVideo(user.id)
    serverTrack(user.id, 'video_sobrano', { fon, sek: Math.round(s.vsego), ms: Date.now() - t0 })
    return new NextResponse(new Uint8Array(mp4), { headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(mp4.length), 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    if (e instanceof Zanyato) return net('zanyato', 503)
    if (!req.signal.aborted) console.error('rils video:', errTag(e))
    return net('server_error', 500)
  }
}
