// Готовое видео из рилса без голоса (17.12). GET ?post=&fon=: первый кадр для выбора фона. POST {postId, fon}: mp4 целиком.
// Только свой текст. Ролик нигде не храним: собрали, отдали, временные файлы стерли. Лимит материалов не тратит (модель не зовем).
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { errTag } from '@/lib/safe-error'
import { loadBranding, type Branding } from '@/lib/carousel/server'
import { razobratKadry } from '@/lib/kadry'
import { isFon, scenariy, type Scenariy } from '@/lib/rils/sceny'
import { cvetaFona, kadrPng, mozhnoVideo, sobratVideo, Zanyato } from '@/lib/rils/video'
import { ffmpegPut } from '@/lib/rils/ffmpeg'
import { mozhnoRisovat } from '@/lib/upakovka/server'
import { serverTrack } from '@/lib/track-server'

export const maxDuration = 120
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const net = (error: string, status: number) => NextResponse.json({ error }, { status })

async function dannye(userId: string, postId: string): Promise<{ s: Scenariy; b: Branding } | null> {
  const db = getSupabaseAdmin()
  const r = await db.from('generated_posts').select('check_result').eq('id', postId).eq('user_id', userId).maybeSingle()
  if (r.error) throw new Error(`rils_post ${errTag(r.error)}`)
  const m = r.data?.check_result?.zh13
  if (!m || typeof m.glavnoe !== 'string') return null
  // с правкой автора, если она есть
  const s = scenariy(m.kod, razobratKadry(typeof m.pravka === 'string' ? m.pravka : m.glavnoe, m.kakSnyat || [], m.kod))
  return s ? { s, b: await loadBranding(db, userId) } : null
}
const svoi = (b: Branding) => b.myDesign?.colors || b.palette

export async function GET(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return net('unauthorized', 401)
  const post = req.nextUrl.searchParams.get('post') || '', fon = req.nextUrl.searchParams.get('fon')
  if (!UUID.test(post) || !isFon(fon)) return net('bad_request', 400)
  if (!mozhnoRisovat(user.id, 1)) return net('slishkom_chasto', 429)
  try {
    const d = await dannye(user.id, post)
    // «Твои цвета» только у тех, у кого они есть и читаются
    if (!d || (fon === 'svoy' && cvetaFona('svoy', svoi(d.b)) === cvetaFona('siren', null))) return net('not_found', 404)
    return new NextResponse(new Uint8Array(await kadrPng(d.s, cvetaFona(fon, svoi(d.b)), d.b.handle)), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=86400' } })
  } catch (e) { console.error('rils kadr:', errTag(e)); return net('server_error', 500) }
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
    const d = await dannye(user.id, postId)
    if (!d) return net('ne_podhodit', 422)
    if (!mozhnoVideo(user.id)) return net('slishkom_chasto', 429)
    const mp4 = await sobratVideo(d.s, cvetaFona(fon, svoi(d.b)), d.b.handle)
    serverTrack(user.id, 'video_sobrano', { fon, sek: Math.round(d.s.vsego), ms: Date.now() - t0 })
    return new NextResponse(new Uint8Array(mp4), { headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(mp4.length), 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    if (e instanceof Zanyato) return net('zanyato', 503)
    console.error('rils video:', errTag(e))
    return net('server_error', 500)
  }
}
