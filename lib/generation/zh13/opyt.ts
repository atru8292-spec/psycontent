// Опыты генератора (g15-g18 и другие), коды через запятую в ZH13_OPYT. Файл без зависимостей: его берет prompt.ts,
// а prompt.ts уходит и в браузер (знакомство), поэтому серверный контекст подключается снаружи (opyt-kontekst.ts).
// Кому включены (14.12, решение Арины «сначала на тестовом аккаунте»):
//  - ZH13_OPYT_EMAILS пустой: ZH13_OPYT действует для всех (так же работают прогоны и тесты);
//  - ZH13_OPYT_EMAILS со списком почт: только этим людям, и только внутри napisat, где известно, кто пишет.
//    Вне napisat опытов нет ни у кого: лучше прежний текст, чем опыт не тому человеку.
let izKonteksta: (() => string | undefined) | null = null
export const podklyuchitKontekst = (f: () => string | undefined) => { izKonteksta = f }

export function spisokOpytov(): string {
  const k = izKonteksta?.()
  if (k !== undefined) return k
  return String(process.env.ZH13_OPYT_EMAILS || '').trim() ? '' : String(process.env.ZH13_OPYT || '')
}
export const opyt = (k: string): boolean => spisokOpytov().split(',').some(x => x.trim() === k)
