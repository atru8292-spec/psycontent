// Разбор блога в знакомстве (07.12): кому включен. SKAN_EMAILS: почты через запятую («*» внутри почты, как
// ZH13_ONLY_EMAILS), all = всем, пусто = никому. Без APIFY_TOKEN выключен у всех. Решает сервер (/api/me и роуты).
export function skanDlya(email: string | null | undefined): boolean {
  if (!process.env.APIFY_TOKEN) return false
  const raw = String(process.env.SKAN_EMAILS || '').trim().toLowerCase()
  if (!raw) return false
  if (raw === 'all') return true
  const e = String(email || '').trim().toLowerCase()
  if (!e) return false
  return raw.split(',').map(x => x.trim()).filter(Boolean)
    .some(p => new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^@,\\s]*') + '$').test(e))
}
