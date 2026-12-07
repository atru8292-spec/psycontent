// Фоновая задача разбора блога (07.12): запускается роутом /api/skan/razbor через after() после «Это я» и согласия,
// пишет шаги в content_plans.plan.skan, экран опрашивает GET /api/skan. Порядок: рилсы (Apify) → факты → надписи
// обложек → расшифровка героя → разбор, шапка, подсказки анкеты, похвала → статус «razbor» (экран уже показывает
// разбор) → голос (образцы, при нехватке добор 2-3 роликов) → черновик «этот прием на новую тему» через zh13 →
// «gotovo». Любой сбой после разбора не роняет разбор: черновика просто не будет. В журнал только коды.
import type { SupabaseClient } from '@supabase/supabase-js'
import { sobrat, skanRilsy, type Post } from './apify'
import { fakty as schitatFakty } from './fakty'
import { prochitatNadpisi, rasshifrovat, kandidatRechi, pohozheNaRech, razobrat, pohvalit, plitki, skachat } from './razbor'
import { proveritShapku } from './shapka'
import { podskazkiAnkety } from './podskazki'
import { obrazcyGolosa, profilIzRazbora, formatDlyaGeroya, strokaGeroya, imyaIzProfilya, rolikiDlyaGolosa, GOLOS_MIN } from './chernovik'
import { izmenitSkan, type SkanHran, type SkanPost } from './hranenie'
import { primenitGolos } from './golos'
import { buildVoiceCore } from '../generation/pipeline'
import { napisat } from '../generation/zh13/pishi'
import { errTag } from '../safe-error'
import { serverTrack } from '../track-server'

// маленькая обложка data URL (240 px), чтобы экран не зависел от адресов Instagram, которые живут несколько дней
export async function malenkaya(url: string | undefined, shirina = 240): Promise<string | undefined> {
  if (!url) return undefined
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), 10_000)
  try {
    const r = await skachat(url, ctrl.signal)
    if (!r || Number(r.headers.get('content-length') || 0) > 6_000_000) return undefined
    let buf: Buffer = Buffer.from(await r.arrayBuffer())
    try {
      const sharp = (await import('sharp')).default
      buf = await sharp(buf).resize({ width: shirina, withoutEnlargement: true }).jpeg({ quality: 70 }).toBuffer()
    } catch { return undefined }
    return `data:image/jpeg;base64,${buf.toString('base64')}`
  } catch { return undefined } finally { clearTimeout(t) }
}


export async function vypolnitRazbor(db: SupabaseClient, userId: string, s: SkanHran): Promise<void> {
  const t0 = Date.now()
  const nik = s.nik
  // все записи только в свой запуск: если человек начал новый скан, старая задача молча заканчивается
  const moy = (x: SkanHran | null): x is SkanHran => !!x && x.nachat === s.nachat
  const zapisat = (f: (x: SkanHran) => SkanHran) => izmenitSkan(db, userId, x => (moy(x) ? f(x) : x)).catch(() => false)
  const shag = (_db: SupabaseClient, _u: string, sh: string) => zapisat(x => ({ ...x, shag: sh }))
  const imya = imyaIzProfilya(s.profil?.imya || '')
  const knownNames = imya ? [imya] : []
  const oshibka = async (kod: string) => {
    await zapisat(x => ({ ...x, status: 'oshibka', oshibka: kod, shag: undefined }))
    serverTrack(userId, 'skan_error', { kod })
  }
  try {
    await shag(db, userId, 'rilsy')
    const rilsy = await skanRilsy(nik)
    const profilRaw = { username: nik, fullName: s.profil?.imya, biography: s.profil?.shapka, followersCount: s.profil?.podpischiki, latestPosts: [] }
    const skan = sobrat(profilRaw, rilsy || [])
    const prof = { ...skan.profil, ...(s.profil || {}), avatar: null, ssylki: s.profil?.ssylki || [], biznesKategoriya: s.profil?.biznesKategoriya || null }
    const { fakty: f, posty } = schitatFakty(skan.posty, nik)
    if (!posty.length) { await oshibka(rilsy ? 'skan_malo' : 'skan_sboy'); return }

    await shag(db, userId, 'nadpisi')
    const nadpisi = await prochitatNadpisi(posty, { userId, knownNames })

    await shag(db, userId, 'rech')
    const rech: Record<string, string> = {}
    const kand = kandidatRechi(posty, f)
    if (kand && (kand.dlit || 0) <= 200) {
      const t = await rasshifrovat(kand.audio!, { timeoutMs: 240_000 })
      if (t && pohozheNaRech(t, kand.dlit)) rech[kand.kod] = t
    }

    await shag(db, userId, 'razbor')
    const [r, shapka] = await Promise.all([
      razobrat({ profil: prof, posty, fakty: f, nadpisi, rech, userId }),
      proveritShapku(prof, { userId }).catch(() => null),
    ])
    const teksty = [...Object.values(nadpisi), ...Object.values(rech)]
    const pohvala = await pohvalit({ r, f, teksty, userId, knownNames })
    // обложки только тех постов, что на экране
    const nuzhny = new Set<string>([r.geroy?.kod, r.novoeNachalo?.kod, r.hitNePoTeme?.kod, ...(r.shag.match(/\(([A-Za-z0-9_-]{8,})\)/)?.slice(1) || []),
      ...r.nablyudeniya.flatMap(n => n.kody.slice(0, 3)), ...(r.rubrika?.kody.slice(0, 4) || [])].filter((k): k is string => !!k))
    const postyEkrana: SkanPost[] = await Promise.all(posty.filter(p => nuzhny.has(p.kod)).map(async (p: Post) => ({
      kod: p.kod, tip: p.tip, data: p.data, nadpis: nadpisi[p.kod] || '', obl: await malenkaya(p.oblozhka, p.kod === r.geroy?.kod ? 360 : 200),
    })))
    const rezultat = {
      fakty: { situaciya: f.situaciya, malenkiy: f.malenkiy, postov: f.postov, vNedelyu: f.vNedelyu },
      imya,  // имя для анкеты, только если в поле «Имя» правда имя
      razbor: r, pohvala, plitki: plitki(f, r), shapka, podskazki: podskazkiAnkety(prof, posty), posty: postyEkrana,
    }
    if (!(await zapisat(x => ({ ...x, status: 'razbor', shag: 'golos', rezultat })))) { await oshibka('skan_sboy'); return }
    serverTrack(userId, 'skan_done', { situaciya: f.situaciya, istochnik: f.istochnik, ms: Date.now() - t0 })

    // голос: образцы, при нехватке добор роликов (человек уже читает разбор)
    const vseRech: Record<string, string> = { ...rech }
    let obr = obrazcyGolosa(posty, f, vseRech)
    if (obr.length < GOLOS_MIN) {
      for (const p of rolikiDlyaGolosa(posty, Object.keys(vseRech), GOLOS_MIN - obr.length + 1)) {
        const t = await rasshifrovat(p.audio!, { timeoutMs: 240_000 })
        if (t && pohozheNaRech(t, p.dlit)) vseRech[p.kod] = t
      }
      obr = obrazcyGolosa(posty, f, vseRech)
    }
    let voiceCore = ''
    if (obr.length) {
      try { voiceCore = (await buildVoiceCore(userId, obr.map(x => x.text), knownNames)).voiceCore } catch (e) { console.warn('skan golos:', errTag(e)) }
    }
    await zapisat(x => ({ ...x, shag: 'chernovik', golos: { obrazcy: obr, ...(voiceCore ? { voiceCore } : {}) } }))

    // черновик через zh13: профиль из разбора и ее голос; материалом не считается (это показ в разборе)
    if (r.geroy) {
      try {
        const fmt = await formatDlyaGeroya(r.geroy, { userId })
        const profile = { ...profilIzRazbora(r, imya), voice_core: voiceCore || null }
        // расход пишется в usage_log (видно в /admin), материалом не считается: это показ в разборе
        const it = await napisat(db, userId, profile, { formatKod: fmt.kod, mysl: null, tema: r.geroy.novayaTema.replace(/\.$/, ''), fromPostId: null, stroka: strokaGeroya(r.geroy) }, knownNames)
        const chernovik = { format: fmt.kod, formatImya: fmt.imya, tema: r.geroy.novayaTema.replace(/\.$/, ''), nadpis: it.rez.nadpis || '', glavnoe: it.rez.glavnoe, podpis: it.rez.podpis || '' }
        await zapisat(x => ({ ...x, chernovik }))
      } catch (e) { console.warn('skan chernovik:', errTag(e)) }
    }
    await zapisat(x => ({ ...x, status: 'gotovo', shag: undefined }))
    // профиль уже есть (разбор из кабинета или анкета пройдена, пока шел разбор): голос сразу в профиль
    await primenitGolos(db, userId).catch(() => null)
  } catch (e) {
    console.error('skan razbor:', errTag(e))
    await oshibka('skan_sboy')
  }
}
