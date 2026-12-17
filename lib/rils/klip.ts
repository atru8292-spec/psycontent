// Где лежат клипы банка: на сервере сайта /opt/psycont-fony (не в репозитории: 30-40 МБ), в разработке FONY_DIR
import { existsSync } from 'node:fs'
import path from 'node:path'
import { NASTROENIYA, klipDlya, klipyNastroeniya, type Klip } from './fony'
const DIR = process.env.FONY_DIR || '/opt/psycont-fony'
export const klipPut = (id: number): string | null => { const p = path.join(DIR, `${id}.mp4`); return existsSync(p) ? p : null }
// настроения, у которых есть хоть один клип на диске, и клип для этого текста
export function videoFony(seed: number, shag: Record<string, number> = {}): { kod: string; imya: string; klip: Klip; est: number[] }[] {
  const out: { kod: string; imya: string; klip: Klip; est: number[] }[] = []
  for (const n of NASTROENIYA) {
    const est = klipyNastroeniya(n.kod).filter(k => klipPut(k.id)).map(k => k.id)
    const k = klipDlya(n.kod, seed, shag[n.kod] || 0, est)
    if (k) out.push({ kod: `video:${n.kod}`, imya: n.imya, klip: k, est })
  }
  return out
}
