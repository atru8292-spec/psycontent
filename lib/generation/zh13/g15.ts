// Опыт g15 (10.12, писатель Г): старый писатель zh13 с другим входом. Включается только ZH13_OPYT=g15 (прогон
// scripts/zh13-progon.ts --opyt=g15), прод не трогает. По разбору живых (153 рилса, 70 постов) и слепому сравнению А/Б:
// 1) профессиональное мнение психолога от первого лица можно (Арина: «пусть пишет, если не так, психолог поправит»),
//    факты своей жизни по-прежнему не выдумываем; 2) явление называем термином, объясняем простыми словами и
//    метафорой-картинкой; 3) образцы под формат из отобранных живых (сценки с конфликтом, сессии с резким выводом,
//    посту живые посты, а не рилсы); 4) подпись под говорящим роликом короткая; 5) привычка людей из банка как подсказка
//    для крючка «это же я»; 6) пары «было / живо» без рабочих примеров; 7) без шаблонного представления.
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import D from './dannye.json'
import type { Format13 } from './formaty'
import type { Obrazec13 } from './prompt'
import { opyt } from './pravki'

export const g15 = () => opyt('g15')

const REELS: Record<string, string[]> = {
  scenka: ['rils26:DblMScTsOis.txt', 'rils26:Ddq1f3uNmD5.txt', 'rils26:DcIzBhlN8gf.txt', 'rils26:Ddbf8IStz5m.txt', 'insta:DcJIMK4sl3u'],
  golos: ['insta:Dfhc8BbqGAW', 'insta:DfpQ_v5qA3m', 'insta:DcJIMK4sl3u'],
  sessiya: ['rils26:Dc1FsOaAxZO.txt', 'insta:Ddi4r3xvfjR', 'rils:25'],
  mysl: ['insta:DZInJgOO2BP', 'r1811:04', 'rils26:DeHiyzAO3yz.txt', 'rils26:DcreAfjod7x.txt', 'insta:DbsP9MwM5Wx', 'rils:28', 'rils:12', 'rils:52', 'rils:46'],
  spisok: ['insta:DfPrzYAI2tj', 'rils:51', 'rils:46'],
  perevod: ['rils26:DeE4fmUNIRO.txt', 'r1811:04', 'insta:DZInJgOO2BP'],
}
// живые посты целиком (_знания/живые-посты, «===== ПОСТ N»): повод, мнение, своя жизнь, письмо подписчика, короткие
const POSTY: [string, number][] = [
  ['olga_prokopova_s', 4], ['olga_prokopova_s', 8], ['olga_prokopova_s', 9], ['olga_prokopova_s', 13], ['labkovskiy', 4], ['labkovskiy', 6],
  ['evidence_based_psy', 8], ['evidence_based_psy', 9], ['evidence_based_psy', 10], ['dnevnik_psihologa', 2], ['dnevnik_psihologa', 3], ['psikhologd', 9], ['psikhologd', 12],
]

const seedIz = (s: string) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0 } return h }
const vybrat = <T,>(xs: T[], k: number, seed: number): T[] => {
  const a = [...xs]; let x = seed || 1
  for (let i = a.length - 1; i > 0; i--) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]] }
  return a.slice(0, k)
}
const poId = (id: string) => (D as any).obrazcy.find((x: any) => x.id === id || x.id.startsWith(`${id}_`)) as Obrazec13 | undefined

function zhivoyPost(kanal: string, n: number): string {
  const f = join(process.cwd(), '_знания', 'живые-посты', `${kanal}.txt`)
  if (!existsSync(f)) return ''
  const t = readFileSync(f, 'utf8')
  const m = t.split(/^===== ПОСТ (\d+)[^\n]*=====\s*$/m)
  for (let i = 1; i < m.length; i += 2) if (Number(m[i]) === n) return m[i + 1].trim().replace(/ё/g, 'е').replace(/Ё/g, 'Е')
  return ''
}

// образцы под формат: 3 отобранных живых; нет списка для формата: null (остается обычный подбор)
export function g15Obrazcy(f: Format13, klyuch: string): Obrazec13[] | null {
  const seed = seedIz(klyuch)
  if (f.vid === 'post') {
    return vybrat(POSTY, 3, seed).map(([k, n]) => ({ id: `post:${k}:${n}`, format: 'post' as const, podacha: '', ton: '', mat: false, tekst: zhivoyPost(k, n) })).filter(x => x.tekst)
  }
  const ids = REELS[f.kod]
  if (!ids) return null
  return vybrat(ids, 3, seed).map(poId).filter((x): x is Obrazec13 => !!x)
}
// кусок для ритма у поста: живой пост, а не обрывки wolica 3/5 и evidence 5 (они сами похожи на нейросеть)
export const g15KusokPosta = (klyuch: string) => { const [k, n] = vybrat(POSTY, 1, seedIz(`kusok|${klyuch}`))[0]; return zhivoyPost(k, n).slice(0, 900) }

// темы анкеты к разделам банка привычек
const BANKA_TEMY: [RegExp, string[]][] = [
  [/тревог|накру|паник/i, ['Тревога и накручивание']], [/вин.*нет|отказ|границ/i, ['Вина после «нет»']],
  [/выгор|отдых|износ|устал/i, ['Выгорание и усталость', 'Быт, дом, тело, деньги, телефон']], [/перфекц/i, ['Выгорание и усталость', 'Быт, дом, тело, деньги, телефон', 'Тревога и накручивание']],
  [/привязан|ревн|одинок|пар[аы]|отношен/i, ['Пара и друзья']], [/мам|дочер|свекров|родн|родител/i, ['Родители и дети']],
]
export function g15Privychka(tema: string, klyuch: string): string | null {
  const f = join(process.cwd(), '_знания', 'мозг-генератора', 'zh13-prod', 'opyt15', 'banka.json')
  if (!existsSync(f) || !tema) return null
  const razdely = BANKA_TEMY.find(([re]) => re.test(tema))?.[1]
  if (!razdely) return null
  const bank = (JSON.parse(readFileSync(f, 'utf8')) as { tema: string; tekst: string; massa: string }[])
    .filter(x => razdely.includes(x.tema) && x.massa !== '1' && !/работ|начальн|коллег|созвон|офис/i.test(x.tekst))
  return bank.length ? vybrat(bank, 1, seedIz(`priv|${klyuch}`))[0].tekst : null
}

export const g15Mnenie = (rod: 'm' | 'f') => `Ты живой психолог со своим взглядом: говори свое профессиональное мнение от первого лица, как говорят психологи в блогах («я не люблю советы...», «как психолога, меня бесит...», «я против...»): с чем ты не ${rod === 'm' ? 'согласен' : 'согласна'} в популярных советах, что тебя злит, как ты на это смотришь. Мнение можно, а факты своей жизни (семья, случаи из практики, учеба) не выдумывай.`
export const G15_TERMIN = 'Назови явление так, как его называют психологи, и сразу объясни простыми словами. Если помогает, объясни картинкой из жизни, которую легко представить: так делают живые психологи. Красивости ради красоты не нужно, нужна картинка, после которой понятно.'
export const g15Podpis = (f: Format13) => f.vid === 'reels' && f.vyvod !== 'ekran'
  ? 'Подпись под роликом с речью короткая, одна-две строки: все главное уже сказано в ролике. Так пишут живые психологи под говорящим роликом: вопрос зрителю про его жизнь («Узнали себя?», «А у вас как?»), зов рассказать в комментариях или одна мысль, которой в ролике нет. Не пересказывай ролик и не давай советов.'
  : null
export const G15_SCENKA = 'Роли называй так, как в живых сценках: «Я», «Подруга», «Мама», «Муж», «Внутренний голос». У второго героя своя позиция: он спорит, обижается, гнет свое, а не задает наводящие вопросы, как психолог. Главную мысль герой не объясняет психологическими словами, ее видно по тому, что происходит.'
export const G15_SESSIYA = 'В сессии психолог не только спрашивает: в нужный момент он прямо и резко говорит, что происходит, как в живых сессиях («То есть расстроить себя вам можно, а расстроить маму нельзя?»).'
export const g15PrivychkaStroka = (p: string) => `Подсказка из жизни. Вот что люди сами пишут о себе в интернете: «${p}». Можно взять это как крючок, в котором зритель узнает себя, или найти такую же точную деталь. Слова не копируй, и не обязательно строить на этом сценку.`
export const G15_RABOTA = /работ|начальн|заказ|доклад|стажир|презентац|офис|коллег|должност|отчет|созвон/i
