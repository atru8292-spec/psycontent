// Календарь плана на компьютере (02.12, решение Арины «календарь по дням»): куда встает каждая тема.
// Сетка пн..вс на 4 недели от понедельника этой недели (по Москве). Взятое встает в день, когда его выложили (или
// скопировали), готовое невзятое в день, когда написано. Темы плана на предложенных днях по ритму; первая тема
// этой недели всегда на сегодня (как карточка «Сегодня»), остальные на ближайших предложенных днях после сегодня.
// Просроченного нет: прошедшие дни без текста пустые, тема сама уезжает на сегодня или дальше. Чистая функция,
// без React и без базы: проверка scripts/test-kalendar.ts.

export const DEN_MS = 86400000
export const NEDEL = 4

// дни недели по ритму, 0 = понедельник. «3 или 4» набрано с трех: пн, ср, пт
export const DNI_RITMA: Record<1 | 2 | 4, number[]> = { 1: [2], 2: [1, 4], 4: [0, 2, 4] }

export type Kletka<S, V, G> = { den: number; data: number; proshel: boolean; segodnya: boolean; temy: S[]; vzyato: V[]; gotovo: G[]; pishu: S[] }

export function razlozhitPoDnyam<S extends { id: string }, V extends { kogda?: number }, G extends { kogda?: number }>(o: {
  nachalo: number          // понедельник этой недели 00:00 по Москве, мс
  now: number
  ritm: 1 | 2 | 4
  vse: S[]                 // очередь плана (без тем, что пишутся)
  pishu: S[]               // темы, которые пишутся сейчас: на сегодня
  eta: number              // сколько тем очереди приходится на эту неделю (остаток до ритма)
  vzyato: V[]
  gotovo: G[]
}): Kletka<S, V, G>[][] {
  const segodnya = Math.min(Math.max(Math.floor((o.now - o.nachalo) / DEN_MS), 0), 6)
  const dni = DNI_RITMA[o.ritm]
  const nedeli: Kletka<S, V, G>[][] = Array.from({ length: NEDEL }, (_, w) => Array.from({ length: 7 }, (_, d) => {
    const i = w * 7 + d
    return { den: d, data: o.nachalo + i * DEN_MS, proshel: i < segodnya, segodnya: i === segodnya, temy: [], vzyato: [], gotovo: [], pishu: [] }
  }))
  const kletka = (ms: number | undefined) => {
    if (!Number.isFinite(ms)) return nedeli[0][segodnya]
    const i = Math.floor((ms! - o.nachalo) / DEN_MS)
    return i >= 0 && i < NEDEL * 7 ? nedeli[Math.floor(i / 7)][i % 7] : null
  }
  for (const v of o.vzyato) kletka(v.kogda)?.vzyato.push(v)
  for (const g of o.gotovo) kletka(g.kogda)?.gotovo.push(g)
  nedeli[0][segodnya].pishu.push(...o.pishu)

  // эта неделя: первая тема на сегодня, остальные на предложенных днях после сегодня; не хватило дней, на ближайшие
  // свободные до воскресенья; совсем нет дней (сегодня воскресенье) на сегодня
  const eta = o.vse.slice(0, o.eta)
  if (eta.length) {
    const dalshe = dni.filter(d => d > segodnya)
    const zapas = [0, 1, 2, 3, 4, 5, 6].filter(d => d > segodnya && !dalshe.includes(d))
    // выбранные дни по порядку: иначе третья тема встала бы раньше второй, и порядок разошелся бы со списком
    const kuda = [segodnya, ...[...dalshe, ...zapas].slice(0, eta.length - 1).sort((a, b) => a - b)]
    eta.forEach((s, k) => nedeli[0][kuda[k] ?? segodnya].temy.push(s))
  }
  // следующие недели: по ритму в неделю, на предложенные дни по порядку
  const iz = dni.length
  const ostatok = o.vse.slice(o.eta)
  for (let w = 1; w < NEDEL; w++) {
    ostatok.slice((w - 1) * iz, w * iz).forEach((s, k) => nedeli[w][dni[k]].temy.push(s))
  }
  return nedeli
}

// сколько тем осталось за пределами календаря (для «Еще N тем в плане»)
export const zaKalendarem = (vsego: number, eta: number, ritm: 1 | 2 | 4) => Math.max(vsego - eta - (NEDEL - 1) * DNI_RITMA[ritm].length, 0)
