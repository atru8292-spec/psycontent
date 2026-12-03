// Общее для экрана «Написать» (Zh13Flow) и окна темы плана (TemaOkno): номер запуска, ожидание текста после обрыва
// ответа и подписи «что пишется». Своих копий не держать (ревью 03.12: копия номера запуска была неверного вида).
export const RUN_WAIT_MS = 4 * 60000
export type Run = { t: number; id: string }
export const newRunId = (): string => {
  try { if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID() } catch {}
  return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16))
}
export const sleepMs = (ms: number, signal?: AbortSignal) => new Promise<void>(res => { const h = setTimeout(res, ms); signal?.addEventListener('abort', () => { clearTimeout(h); res() }, { once: true }) })
// текст запуска или null: прошло 4 минуты от t, сессии нет (401/403) или экран ушел (signal)
export async function zhdatTekst(run: Run, signal?: AbortSignal): Promise<any | null> {
  while (Date.now() - run.t < RUN_WAIT_MS && !signal?.aborted) {
    try {
      const r = await fetch(`/api/generate-post/zh13?run=${run.id}`, { cache: 'no-store', signal })
      if (r.status === 401 || r.status === 403) return null
      if (r.ok) { const d = await r.json(); if (typeof d?.glavnoe === 'string') return d }
    } catch { /* связи нет или ушли: проверим условие цикла */ }
    await sleepMs(5000, signal)
  }
  return null
}
// что пишется (02.12, Арина: «Рилс пишется» неточно, пишется сценарий)
export const GOING: Record<string, string> = { reels: 'Пишется сценарий рилса', carousel: 'Собираются слайды карусели', post: 'Пишется пост' }
