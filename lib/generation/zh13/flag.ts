// Генератор zh13 по умолчанию у всех (19.11 вечер, решение Арины «новый генератор для всех»).
// Откат на прежний генератор zh6 без кода: GENERATOR=zh6 в .env и pm2 restart psycont --update-env
// (любое значение, кроме пустого и zh13, выключает zh13). Пока ZH13_ONLY_EMAILS не пустой (через запятую,
// «*» внутри почты: atru8292+*@gmail.com), zh13 получают только эти почты, остальные остаются на zh6.
// Решает сервер (роут генерации и /api/me), экран только читает.
// почта из списка через запятую, «*» внутри почты это любые буквы (atru8292+*@gmail.com)
export function pochtaVSpiske(spisok: string, email: string | null | undefined): boolean {
  const e = String(email || '').trim().toLowerCase()
  if (!e) return false
  return spisok.split(',').map(x => x.trim().toLowerCase()).filter(Boolean)
    .some(p => new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^@,\\s]*') + '$').test(e))
}
export function zh13Dlya(email: string | null | undefined): boolean {
  const g = String(process.env.GENERATOR || '').trim().toLowerCase()
  if (g && g !== 'zh13') return false
  const spisok = String(process.env.ZH13_ONLY_EMAILS || '').split(',').map(x => x.trim()).filter(Boolean).join(',')
  return spisok ? pochtaVSpiske(spisok, email) : true
}
