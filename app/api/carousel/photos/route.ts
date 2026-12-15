// Фото психолога для каруселей: из жизни (до 6, для «Премиум» и «Скрапбук») и аватар («Записка»).
// Бакет приватный, путь user_id/..., загружает и отдает только сервер. Фото уже уменьшено в браузере.
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { loadBranding, PHOTO_BUCKET, MAX_PHOTOS } from '@/lib/carousel/server'
import { svoyaKartinka, tipKartinki } from '@/lib/carousel/svoya'
import { errTag } from '@/lib/safe-error'

export const runtime = 'nodejs'
const MAX_BYTES = 4 * 1024 * 1024
// картинок на слайдах у одного человека; перед отказом стираем те, что ни на одном слайде не стоят
const MAX_SLIDE = 80

async function mestoDlyaSlayda(db: ReturnType<typeof getSupabaseAdmin>, userId: string): Promise<boolean> {
  const { data, error } = await db.storage.from(PHOTO_BUCKET).list(userId, { limit: 1000, search: 'slide-' })
  if (error) return false
  const fayly = (data || []).map(f => `${userId}/${f.name}`).filter(p => svoyaKartinka(userId, p))
  if (fayly.length < MAX_SLIDE) return true
  const r = await db.from('carousel_designs').select('layout').eq('user_id', userId)
  if (r.error) return false // не знаем, что занято: ничего не стираем
  const nuzhny = new Set((r.data || []).flatMap((d: any) => (Array.isArray(d.layout) ? d.layout : []).flatMap((s: any) => [s?.pic?.l, s?.pic?.r])))
  // свежие (моложе часа) не трогаем: файл загружен, а на слайд мог еще не встать
  const lishnie = fayly.filter(p => !nuzhny.has(p) && Number(p.match(/slide-(\d+)/)?.[1]) < Date.now() - 3600_000)
  if (lishnie.length) await db.storage.from(PHOTO_BUCKET).remove(lishnie)
  return fayly.length - lishnie.length < MAX_SLIDE
}

async function signed(db: ReturnType<typeof getSupabaseAdmin>, paths: string[]) {
  if (!paths.length) return [] as { path: string; url: string }[]
  const { data } = await db.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 3600)
  return (data || []).filter(x => x.signedUrl).map(x => ({ path: x.path as string, url: x.signedUrl as string }))
}

export async function GET() {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  const db = getSupabaseAdmin()
  const b = await loadBranding(db, user.id)
  const [photos, avatar] = await Promise.all([signed(db, b.photoPaths), signed(db, b.avatarPath ? [b.avatarPath] : [])])
  return NextResponse.json({ photos, avatar: avatar[0] || null })
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  // slide: картинка на один слайд, в общий список фото не попадает; путь возвращаем, его запишет PATCH /api/carousel/design
  const kind = form?.get('kind') === 'avatar' ? 'avatar' : form?.get('kind') === 'slide' ? 'slide' : 'photo'
  if (!(file instanceof Blob)) return NextResponse.json({ error: 'Нет файла' }, { status: 400 })
  if (!['image/jpeg', 'image/png'].includes(file.type)) return NextResponse.json({ error: 'Нужна картинка JPG или PNG' }, { status: 400 })
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'Фото слишком большое' }, { status: 400 })

  const db = getSupabaseAdmin()
  const b = await loadBranding(db, user.id)
  if (kind === 'photo' && b.photoPaths.length >= MAX_PHOTOS) return NextResponse.json({ error: `Не больше ${MAX_PHOTOS} фото. Убери одно, чтобы добавить новое` }, { status: 400 })

  const bayty = Buffer.from(await file.arrayBuffer()), ext = tipKartinki(bayty)
  if (!ext) return NextResponse.json({ error: 'Не получилось открыть картинку. Попробуй другую, JPG или PNG' }, { status: 400 })
  if (kind === 'slide' && !(await mestoDlyaSlayda(db, user.id))) return NextResponse.json({ error: 'Картинок на слайдах уже много. Убери лишние в старых каруселях' }, { status: 400 })
  const path = `${user.id}/${kind}-${Date.now()}.${ext}`
  const up = await db.storage.from(PHOTO_BUCKET).upload(path, bayty, { contentType: ext === 'png' ? 'image/png' : 'image/jpeg', upsert: false })
  if (up.error) {
    console.error('photo upload:', errTag(up.error))
    return NextResponse.json({ error: 'Не получилось загрузить фото' }, { status: 500 })
  }
  if (kind === 'slide') return NextResponse.json({ path })
  if (kind === 'avatar') {
    if (b.avatarPath) await db.storage.from(PHOTO_BUCKET).remove([b.avatarPath])
    await db.from('onboarding_profiles').update({ avatar_path: path }).eq('user_id', user.id)
  } else {
    await db.from('onboarding_profiles').update({ carousel_photos: [...b.photoPaths, path] }).eq('user_id', user.id)
  }
  return GET()
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  const path = req.nextUrl.searchParams.get('path') || ''
  const db = getSupabaseAdmin()
  const b = await loadBranding(db, user.id)
  // удаляем только свое и только то, что есть в списке
  if (!path.startsWith(`${user.id}/`)) return NextResponse.json({ error: 'Нет такого фото' }, { status: 404 })
  if (path === b.avatarPath) {
    await db.from('onboarding_profiles').update({ avatar_path: null }).eq('user_id', user.id)
  } else if (b.photoPaths.includes(path)) {
    await db.from('onboarding_profiles').update({ carousel_photos: b.photoPaths.filter(p => p !== path) }).eq('user_id', user.id)
  } else {
    return NextResponse.json({ error: 'Нет такого фото' }, { status: 404 })
  }
  await db.storage.from(PHOTO_BUCKET).remove([path])
  return GET()
}
