// Рилс без голоса по кадрам (17.12, Арина: «экран удобный?»): надпись отдельно, действие отдельно. Текст хранится как раньше
// («Кадр 1: надпись *действие*»), разбираем только для экрана и копирования. Не разобралось: null, экран показывает текст как есть
export type Kadr = { nadpis: string; deystvie: string; sekundy?: number }
const KADR = /^\s*Кадр\s*(\d+)\s*[:.]\s*(.*)$/iu
const EKRAN = /^\s*(?:Экран|Кадр)\s*(\d+)\s*(?:[,:(]\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*сек[а-яё]*\)?)?\s*[:.]?/iu

// действие: звездочки не вплотную к букве снаружи, иначе мат со звездочкой («п*здец») рвал бы надпись (ревью 17.12)
const DEYSTVIE = /(?<![\p{L}\d*])\*(?=[^\s*])([^\n]*?[^\s*])\*(?![\p{L}\d*])[.…]?/gu
// у этих форматов реакция стоит в конце кадра; до 17.12 быстрая правка меняла в ней звездочки на скобки
const S_REAKCIEY = new Set(['reakciya', 'ozhidanie', 'pov_scenka'])
const SKOBKA = /\(([а-яё][а-яё ,]{2,40})\)[.…]?\s*$/iu

export function razobratKadry(tekst: string, kakSnyat: string[] = [], kod = ''): Kadr[] | null {
  const kuski: { n: number; t: string }[] = []
  for (const l of String(tekst || '').split('\n')) {
    if (!l.trim()) continue
    const m = l.match(KADR)
    if (m) kuski.push({ n: Number(m[1]), t: m[2] })
    // «Кадр 2 (3 секунды): ...» и прочие незнакомые метки: не гадаем, показываем текст как есть
    else if (!kuski.length || /^[\s*]*Кадр\s*\d/iu.test(l)) return null
    else kuski[kuski.length - 1].t += `\n${l.trim()}`
  }
  if (kuski.length < 2) return null
  const sek = new Map<number, number>()
  for (const s of kakSnyat) { const m = s.match(EKRAN); if (m?.[2]) sek.set(Number(m[1]), Number(m[3] || m[2])) }
  const out = kuski.map(({ n, t: t0 }): Kadr => {
    const t = S_REAKCIEY.has(kod) ? t0.replace(SKOBKA, '*$1*') : t0
    const deystviya = [...t.matchAll(DEYSTVIE)].map(m => m[1].trim())
    const nadpis = t.replace(DEYSTVIE, ' ')
      // «УЖИН / Включаю чужие разговоры»: слово и строка под ним; «он / она» не рвем
      .replace(/^(\s*[А-ЯЁ][А-ЯЁ\s-]+)\s+\/\s+/u, '$1\n').replace(/[^\S\n]+/gu, ' ').split('\n').map(x => x.trim()).filter(Boolean).join('\n')
      // двоеточие стояло перед действием: на экране после него пусто
      .replace(/\s*:$/u, deystviya.length ? '' : ':')
    return { nadpis, deystvie: deystviya.join('. '), ...(sek.get(n) ? { sekundy: sek.get(n) } : {}) }
  })
  return out.every(k => k.nadpis || k.deystvie) ? out : null
}
export const estKadry = (t: string): boolean => /^\s*Кадр\s*\d+\s*[:.]/imu.test(t)
// быстрая правка не должна потерять кадр или превратить действие в надпись
export function kadryCely(bylo: string, stalo: string): boolean {
  const a = razobratKadry(bylo), b = razobratKadry(stalo)
  return !a || (!!b && a.length === b.length && a.every((k, i) => !k.deystvie || !!b[i].deystvie) && a.every((k, i) => !k.nadpis || !!b[i].nadpis))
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
