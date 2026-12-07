// Голос и первый текст из скана (07.12, решения Арины): разбор становится входом в генератор.
//  - образцы голоса: ее речь из расшифрованного ролика и живые подписи без служебных строк; в продукте они пишутся в
//    voice_events (kind pasted_post / speech) только после «Это я» и согласия, дальше обычная пересборка слепка;
//  - профиль для zh13: темы ее групп, «ты/вы», мат из разбора (род и цель блога она выбирает сама в анкете);
//  - черновик «такой же на другую тему» пишет zh13 (не модель разбора): формат, ближайший к устройству ее хита,
//    новая тема, ее начало и шаги хита строкой примера.
import { callJson } from '../generation/ai'
import { anonymize } from '../anonymize'
import { FORMATY, type Format13 } from '../generation/zh13/formaty'
import { GRUPPY } from '../anketa'
import type { Post } from './apify'
import { bezShablonov, type Fakty } from './fakty'
import type { Razbor } from './razbor'

// образцы голоса: сначала речь (так она говорит), потом подписи длиннее 150 знаков без шаблонов, до 6
export function obrazcyGolosa(posty: Post[], f: Fakty, rech: Record<string, string>): { text: string; kind: 'speech' | 'pasted_post' }[] {
  const shab = new Set(f.shablony)
  const out: { text: string; kind: 'speech' | 'pasted_post' }[] = []
  for (const t of Object.values(rech)) if (t.trim().length >= 150) out.push({ text: t.trim().slice(0, 2500), kind: 'speech' })
  for (const p of posty) {
    const t = bezShablonov(p.podpis, shab)
    if (t.length >= 150 && out.length < 6) out.push({ text: t.slice(0, 2500), kind: 'pasted_post' })
  }
  return out.slice(0, 6)
}

// профиль для генератора из разбора: только то, что видно по текстам; род по умолчанию женский до анкеты
export function profilIzRazbora(r: Razbor, imya: string): Record<string, unknown> {
  const gruppy = r.gruppy.filter(k => GRUPPY.some(g => g.kod === k))
  const niches = gruppy.flatMap(k => GRUPPY.find(g => g.kod === k)!.temy.map(t => t.tema)).slice(0, 30)
  return {
    full_name: imya, author_gender: 'female', reader_address: r.obrashchenie || 'ty', profanity: r.mat ? 'light' : null,
    niches, klienty: { groups: gruppy, age: [], gender: null, format: [] },
  }
}

// формат zh13, ближайший к устройству хита (короткий вызов: в каталоге 40+ форматов, кодом не сопоставить)
// без форматов, которым нужны ее факты, сцена из фильма или своя мысль: этого в скане нет
const DOSTUPNYE = FORMATY.filter(f => !f.trebuet)
export async function formatDlyaGeroya(g: NonNullable<Razbor['geroy']>, o: { userId?: string } = {}): Promise<Format13> {
  const svoi = DOSTUPNYE.filter(f => (g.tip === 'rils' ? f.vid === 'reels' : g.tip === 'karusel' ? f.vid === 'carousel' : f.vid === 'post'))
  if (svoi.length === 1) return svoi[0]
  try {
    const j = await callJson<any>({
      system: 'Ты подбираешь формат текста. Ответ только JSON.',
      user: `Пост психолога начинается так: «${g.nachalo}». Как он устроен: ${g.kakUstroen.join(' ')}\n\nВыбери из списка формат, который устроен ближе всего:\n${svoi.map(f => `${f.kod}: ${f.imya}. ${f.korotko}`).join('\n')}\n\nФормат: {"kod":"..."}`,
      effort: 'low', verbosity: 'low', maxTokens: 300, timeoutMs: 20_000, userId: o.userId, operation: 'skan_format',
    })
    return svoi.find(f => f.kod === j?.kod) || svoi[0]
  } catch {
    return svoi[0]
  }
}

// строка примера для писателя: ее начало и устройство хита (как «живая строка» темы плана)
export const strokaGeroya = (g: NonNullable<Razbor['geroy']>) =>
  `Так устроен ее ролик, который откликнулся: начинается «${g.nachalo}»; ${g.kakUstroen.join(' ')} Сделай так же устроенный текст на новую тему, ее словами.`

// имя из поля «Имя» профиля: только похожее на имя слово («Клинический психолог | гештальт-терапевт» имени не дает,
// иначе генератор представляет ее «Всем привет, я Клинический»)
const NE_IMYA = /^(?:психолог|психотерапевт|клинический|клиническ|врач|терапевт|психоаналитик|психоаналитический|коуч|блог|онлайн|семейный|детский|гештальт|кпт|все|о|про)/iu
export function imyaIzProfilya(fullName: string): string {
  for (const kusok of String(fullName || '').split(/[|,•·/]/)) {
    const w = kusok.trim().split(/\s+/)[0] || ''
    // город («Екатеринбург») анонимайзер метит городом: это не имя; уменьшительных («Маша») и редких («Альмира») имен
    // в его словаре нет, поэтому имя здесь любое слово с заглавной, кроме города и служебных слов
    if (/^[А-ЯЁ][а-яё]{1,14}$/u.test(w) && !NE_IMYA.test(w) && !/\[ГОРОД/u.test(anonymize(`живу в ${w}`).masked + anonymize(`${w} сказала`).masked)) return w
  }
  return ''
}


// добор голоса в фоне (Арина 07.12): если образцов меньше трех, после показа разбора расшифровать еще 2-3 ролика
// с речью (30-150 с, свежие, не герой) и пересобрать слепок. Человек ждет только разбор, голос дособирается к первому
// тексту. Ролики под музыку отсеет pohozheNaRech после расшифровки.
export const GOLOS_MIN = 3
export function rolikiDlyaGolosa(posty: Post[], uzhe: string[], n = 3): Post[] {
  return posty
    .filter(p => p.tip === 'rils' && p.audio && !uzhe.includes(p.kod) && (p.dlit || 0) >= 30 && (p.dlit || 0) <= 150)
    .slice(0, 12)
    .sort((a, b) => (b.dlit || 0) - (a.dlit || 0))
    .slice(0, n)
}
