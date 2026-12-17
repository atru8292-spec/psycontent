// Рилс без голоса по кадрам (17.12, Арина: «экран удобный?»): надпись отдельно, действие отдельно. Текст хранится как раньше
// («Кадр 1: надпись *действие*»), разбираем только для экрана и копирования. Не разобралось: null, экран показывает текст как есть
export type Kadr = { nadpis: string; deystvie: string; sekundy?: number }
const KADR = /^\s*Кадр\s*(\d+)\s*[:.]\s*(.*)$/iu
const EKRAN = /^\s*(?:Экран|Кадр)\s*(\d+)\s*(?:[,:(]\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*сек[а-яё]*\)?)?\s*[:.]?/iu

export function razobratKadry(tekst: string, kakSnyat: string[] = []): Kadr[] | null {
  const kuski: string[] = []
  for (const l of String(tekst || '').split('\n')) {
    if (!l.trim()) continue
    const m = l.match(KADR)
    if (m) kuski.push(m[2])
    else if (kuski.length) kuski[kuski.length - 1] += `\n${l.trim()}`
    else return null
  }
  if (kuski.length < 2) return null
  const sek = new Map<number, number>()
  for (const s of kakSnyat) { const m = s.match(EKRAN); if (m?.[2]) sek.set(Number(m[1]), Number(m[3] || m[2])) }
  const out = kuski.map((k, i): Kadr => {
    const deystviya = [...k.matchAll(/\*([^*]+)\*/gu)].map(m => m[1].trim()).filter(Boolean)
    const nadpis = k.replace(/\*[^*]+\*/gu, ' ').replace(/[^\S\n]+\/[^\S\n]+/gu, '\n').replace(/[^\S\n]+/gu, ' ').split('\n').map(x => x.trim()).filter(Boolean).join('\n')
      // двоеточие стояло перед действием: на экране после него пусто
      .replace(/\s*:$/u, deystviya.length ? '' : ':')
    return { nadpis, deystvie: deystviya.join('. '), ...(sek.get(i + 1) ? { sekundy: sek.get(i + 1) } : {}) }
  })
  return out.every(k => k.nadpis || k.deystvie) ? out : null
}
// шаги «Как снять» без строк «Экран 1, 4 секунды: надпись»: сами надписи уже стоят в кадрах. Если в шаге есть что-то сверх
// надписи и действия этого кадра, оставляем
const slovaIz = (s: string) => s.toLowerCase().replace(/ё/g, 'е').match(/[а-яa-z0-9]+/gu) || []
export const shagiBezNadpisey = (kakSnyat: string[], kadry: Kadr[]): string[] => kakSnyat.filter(s => {
  const m = s.match(EKRAN), k = m && kadry[Number(m[1]) - 1]
  if (!m || !k) return true
  const est = new Set(slovaIz(`${k.nadpis} ${k.deystvie}`))
  return slovaIz(s.slice(m[0].length)).some(w => !est.has(w))
})
export const KADRY_T = {
  zag: 'Надписи на видео',
  vKadre: 'В кадре:',
  znachok: 'Значок справа копирует одну надпись',
  skopirovat: (n: number) => `Скопировать надпись ${n}`,
  skopirovana: (n: number) => `Надпись ${n} скопирована`,
  vse: 'Скопировать надписи',
  osh: 'Не скопировалось. Выдели надпись и скопируй вручную',
  pravka: 'В звездочках то, что происходит в кадре, в надпись это не попадет',
  sekund: (n: number) => `${n} ${forma(n, 'секунда', 'секунды', 'секунд')}`,
}
function forma(n: number, a: string, b: string, c: string): string {
  const d = n % 10, s = n % 100
  return d === 1 && s !== 11 ? a : d >= 2 && d <= 4 && (s < 12 || s > 14) ? b : c
}
export function podKadrami(k: Kadr[]): string {
  const s = k[0].sekundy, u = !!s && k.every(x => x.sekundy === s)
  return `${k.length} ${forma(k.length, 'кадр', 'кадра', 'кадров')}${u ? ` по ${s} ${forma(s!, 'секунде', 'секунды', 'секунд')}` : ''}. ${KADRY_T.znachok}`
}
export const vseNadpisi = (k: Kadr[]): string => k.map(x => x.nadpis).filter(Boolean).join('\n\n')
