// Тип и разбор хранимого разбора блога без импортов (его читает lib/kontent-plan/plan.ts, без цикла импортов).
export type SkanStatus = 'profil' | 'idet' | 'razbor' | 'gotovo' | 'oshibka'
export type SkanPost = { kod: string; tip: 'rils' | 'karusel' | 'foto'; data: string; nadpis: string; obl?: string }
export type SkanHran = {
  v: 1
  nik: string
  status: SkanStatus
  shag?: string               // что сейчас делается: rilsy, nadpisi, rech, razbor, golos, chernovik
  oshibka?: string            // код
  nachat?: number             // когда запущен разбор (защита от второго запуска)
  popytki: number[]           // время сканов профиля за сутки (предел SKAN_V_SUTKI)
  soglasie?: number           // когда дала согласие на чтение открытых публикаций
  soglasieVer?: string        // версия текста /soglasie (CONSENT_VERSION)
  podpis?: string             // подпись сервера (lib/skan/zashchita.ts): ник и согласие не подделать
  etoYa?: number              // когда подтвердила «Это я»
  profil?: { nik: string; imya: string; shapka: string; podpischiki: number; avatar?: string; ssylki: { url: string; podpis: string }[]; biznesKategoriya: string | null }
  rezultat?: Record<string, unknown>   // разбор для экрана (fakty, razbor, pohvala, plitki, shapka, podskazki, posty)
  chernovik?: { format: string; formatImya: string; tema: string; nadpis: string; glavnoe: string; podpis: string }
  golos?: { obrazcy: { text: string; kind: 'speech' | 'pasted_post' }[]; voiceCore?: string; primeneno?: number; zanyato?: number; zapisany?: boolean }
  cel?: string[]
}
export const SKAN_V_SUTKI = 3
export const SKAN_IDET_MAX_MS = 20 * 60_000

export function skanIz(x: unknown): SkanHran | null {
  const o = x && typeof x === 'object' && !Array.isArray(x) ? (x as any) : null
  if (!o || o.v !== 1 || typeof o.nik !== 'string') return null
  // предел размера: картинки data URL маленькие, но страхуемся (строка плана читается часто)
  try { if (JSON.stringify(o).length > 600_000) return null } catch { return null }
  return { ...o, popytki: Array.isArray(o.popytki) ? o.popytki.filter((t: unknown) => Number.isFinite(t)).slice(-10) : [] }
}
