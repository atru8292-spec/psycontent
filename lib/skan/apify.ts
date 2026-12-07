// Скан блога по нику (07.12, решения Арины: ведет блог, значит скан; не ведет, значит анкета). Только сервер.
// Два актора Apify параллельно: профиль (шапка, 12 последних постов с каруселями и фото) и рилсы (30 роликов
// с просмотрами: у профильного актора просмотров нет). Из ответа берем только нужное: тексты комментариев,
// чужие аватарки, музыку и прочее сюда не попадают и нигде не хранятся.
// Ошибки отдаются кодом: экран сам говорит человеку, что случилось, и уводит в анкету.

export type TipPosta = 'rils' | 'karusel' | 'foto'
export type Post = {
  kod: string              // shortCode
  tip: TipPosta
  data: string             // ISO
  avtor: string            // ownerUsername: в ленте бывают чужие ролики в соавторстве
  zakrep: boolean
  prosmotry: number | null // только рилсы из актора рилсов
  layki: number | null     // null или 0 при скрытых лайках
  komm: number
  podpis: string
  dlit: number | null      // секунды ролика
  audio?: string           // адрес звука ролика (для расшифровки героя)
  oblozhka?: string        // картинка обложки (надпись на рилсе, первый слайд)
  slaidy?: string[]        // картинки слайдов карусели
  reklama?: boolean        // платное партнерство: такой пост не хвалим и не считаем
}
export type Profil = {
  nik: string
  imya: string
  shapka: string
  podpischiki: number
  vsegoPostov: number | null
  biznesKategoriya: string | null
  ssylki: { url: string; podpis: string }[]  // ссылки в шапке
  avatar: string | null                    // адрес аватара (подписанный, живет несколько дней: сохранять к себе)
}
export type Skan = { profil: Profil; posty: Post[] }
export type SkanOshibka = 'net_klyucha' | 'plohoy_nik' | 'ne_nayden' | 'zakryt' | 'ogranichen' | 'sboy'

const API = 'https://api.apify.com/v2/acts'
const PROFIL = 'apify~instagram-profile-scraper'
const RILSY = 'apify~instagram-reel-scraper'

// «@nik», «nik», «instagram.com/nik/», «https://www.instagram.com/nik?igsh=...» → «nik»
export function nikIz(vvod: string): string | null {
  let s = String(vvod || '').trim()
  const m = s.match(/instagram\.com\/([^/?#\s]+)/i)
  if (m) s = m[1]
  s = s.replace(/^@+/, '').trim().toLowerCase()
  if (!/^[a-z0-9._]{1,30}$/.test(s) || /^\.|\.$/.test(s) || /\.\./.test(s)) return null
  if (['p', 'reel', 'reels', 'stories', 'explore', 'accounts'].includes(s)) return null
  return s
}

const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null)
const str = (x: unknown): string => (typeof x === 'string' ? x : '')

function tipIz(x: any): TipPosta {
  if (x?.type === 'Video' || x?.productType === 'clips') return 'rils'
  if (x?.type === 'Sidecar') return 'karusel'
  return 'foto'
}

export function postIz(x: any): Post | null {
  const kod = str(x?.shortCode)
  const data = str(x?.timestamp)
  if (!kod || !data) return null
  const tip = tipIz(x)
  const kartinki = Array.isArray(x?.images) ? x.images.filter((u: unknown) => typeof u === 'string') : []
  return {
    kod, tip, data,
    avtor: str(x?.ownerUsername).toLowerCase(),
    zakrep: x?.isPinned === true,
    prosmotry: tip === 'rils' ? num(x?.videoPlayCount) ?? num(x?.videoViewCount) : null,
    layki: num(x?.likesCount),
    komm: num(x?.commentsCount) ?? 0,
    podpis: str(x?.caption).slice(0, 4000),
    dlit: num(x?.videoDuration),
    ...(tip === 'rils' && str(x?.audioUrl) ? { audio: str(x.audioUrl) } : {}),
    ...(str(x?.displayUrl) ? { oblozhka: str(x.displayUrl) } : {}),
    ...(tip === 'karusel' && kartinki.length ? { slaidy: kartinki.slice(0, 10) } : {}),
    ...(x?.paidPartnership === true || x?.isPaidPartnership === true ? { reklama: true } : {}),
  }
}

export function profilIz(p: any): Profil {
  return {
    nik: str(p?.username).toLowerCase(),
    imya: str(p?.fullName).slice(0, 120),
    shapka: str(p?.biography).slice(0, 600),
    podpischiki: num(p?.followersCount) ?? 0,
    vsegoPostov: num(p?.postsCount),
    biznesKategoriya: str(p?.businessCategoryName) || null,
    ssylki: (Array.isArray(p?.externalUrls) ? p.externalUrls : [])
      .map((x: any) => ({ url: str(x?.url).slice(0, 300), podpis: str(x?.title).slice(0, 80) })).filter((x: { url: string }) => x.url)
      .concat(!Array.isArray(p?.externalUrls) && str(p?.externalUrl) ? [{ url: str(p.externalUrl).slice(0, 300), podpis: '' }] : []).slice(0, 5),
    avatar: str(p?.profilePicUrlHD) || str(p?.profilePicUrl) || null,
  }
}

// ответ профильного актора → ошибка или профиль; рилсы домешиваются отдельно (sobrat)
export function proverkaProfilya(arr: unknown): { oshibka: SkanOshibka } | { p: any } {
  const p = Array.isArray(arr) ? arr[0] : null
  if (!p || (!p.username && !p.id)) return { oshibka: 'ne_nayden' }
  const err = `${p.error || ''} ${p.errorDescription || ''}`.trim()
  if (p.isRestrictedProfile || /restricted/i.test(err)) return { oshibka: 'ogranichen' }
  if (/not[_\s]*found|does not exist|no such/i.test(err)) return { oshibka: 'ne_nayden' }
  if (p.private === true) return { oshibka: 'zakryt' }
  if (err) return { oshibka: 'sboy' }
  return { p }
}

// профиль + рилсы: свежая версия поста из актора рилсов главнее (у нее есть просмотры), остальное из профиля
export function sobrat(profilRaw: any, rilsyRaw: unknown): Skan {
  const po = new Map<string, Post>()
  for (const x of Array.isArray(profilRaw?.latestPosts) ? profilRaw.latestPosts : []) {
    const p = postIz({ ...x, ownerUsername: x?.ownerUsername || profilRaw?.username })
    if (p) po.set(p.kod, p)
  }
  for (const x of Array.isArray(rilsyRaw) ? rilsyRaw : []) {
    const p = postIz(x)
    if (!p) continue
    const byl = po.get(p.kod)
    po.set(p.kod, byl ? { ...byl, ...p, zakrep: byl.zakrep || p.zakrep, podpis: p.podpis || byl.podpis } : p)
  }
  return { profil: profilIz(profilRaw), posty: [...po.values()].sort((a, b) => b.data.localeCompare(a.data)) }
}

async function zapusk(actor: string, input: unknown, token: string, timeoutMs: number): Promise<unknown> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(`${API}/${actor}/run-sync-get-dataset-items?timeout=${Math.max(10, Math.floor(timeoutMs / 1000) - 5)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: ctrl.signal,
    })
    if (!res.ok) throw new Error(`apify_${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(t)
  }
}

// Шаг «Это ты?»: только профиль (около 5 с, дешево); рилсы запускаем после подтверждения (ревью 07.12: при закрытом
// профиле не платить за рилсы, чужой ник не разбирать)
export async function skanProfil(vvod: string, o: { token?: string; timeoutMs?: number } = {}): Promise<{ ok: true; profil: Profil; posty: Post[] } | { ok: false; oshibka: SkanOshibka }> {
  const token = o.token ?? process.env.APIFY_TOKEN
  if (!token) return { ok: false, oshibka: 'net_klyucha' }
  const nik = nikIz(vvod)
  if (!nik) return { ok: false, oshibka: 'plohoy_nik' }
  try {
    const pp = proverkaProfilya(await zapusk(PROFIL, { usernames: [nik] }, token, o.timeoutMs ?? 45_000))
    if ('oshibka' in pp) return { ok: false, oshibka: pp.oshibka }
    const s = sobrat(pp.p, [])
    return { ok: true, profil: s.profil, posty: s.posty }
  } catch {
    return { ok: false, oshibka: 'sboy' }
  }
}
export async function skanRilsy(nik: string, o: { token?: string; timeoutMs?: number } = {}): Promise<unknown[] | null> {
  const token = o.token ?? process.env.APIFY_TOKEN
  if (!token) return null
  try {
    const r = await zapusk(RILSY, { username: [nik], resultsLimit: 30 }, token, o.timeoutMs ?? 90_000)
    return Array.isArray(r) ? r : null
  } catch {
    return null
  }
}

export async function skanirovat(vvod: string, o: { token?: string; timeoutMs?: number } = {}): Promise<{ ok: true; skan: Skan } | { ok: false; oshibka: SkanOshibka }> {
  const token = o.token ?? process.env.APIFY_TOKEN
  if (!token) return { ok: false, oshibka: 'net_klyucha' }
  const nik = nikIz(vvod)
  if (!nik) return { ok: false, oshibka: 'plohoy_nik' }
  const ms = o.timeoutMs ?? 60_000
  // рилсы не нужны, если профиль не открылся, но ждать их последовательно дольше: запускаем сразу оба
  const [pr, rl] = await Promise.allSettled([
    zapusk(PROFIL, { usernames: [nik] }, token, ms),
    zapusk(RILSY, { username: [nik], resultsLimit: 30 }, token, ms),
  ])
  if (pr.status === 'rejected') return { ok: false, oshibka: 'sboy' }
  const pp = proverkaProfilya(pr.value)
  if ('oshibka' in pp) return { ok: false, oshibka: pp.oshibka }
  return { ok: true, skan: sobrat(pp.p, rl.status === 'fulfilled' ? rl.value : []) }
}
