// Общие типы экрана «Голос». Heard это ответ GET /api/voice-core как есть.
export type Heard = { summary: string; signatures: string[]; updatedAt: string | null; changeLine: string; tgChannel: string; samplesCount: number }
// GET /api/skan: включен ли разбор Instagram, готов ли, учтен ли в голосе (golos.primeneno), идет ли
export type Insta = { vklyuchen: boolean; gotov: boolean; uchten: boolean; idet: boolean }
// что сейчас пишет блок А вместо обычного состояния
export type Sostoyanie = 'idle' | 'sobiraetsya' | 'sobiraetsyaInsta' | 'neObnovilos'
export type From = 'tekst' | 'glavnaya' | 'nastroyki' | null

export async function postEvent(body: Record<string, unknown>): Promise<boolean> {
  try {
    const r = await fetch('/api/voice-events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    return r.ok
  } catch { return false }
}
