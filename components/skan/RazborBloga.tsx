'use client'
// Экран разбора блога (07.12, спецификация designer-psycont, тексты copywriter-psycont). Короткая версия в
// знакомстве (подарок с похвалой, ролик, который выстрелил, черновик «этот прием на новую тему», «Дальше PsyCont
// подхватит»), полная в кабинете (/dashboard/razbor): плюс плитки, шаг, шапка и наблюдения. Числа на экране только
// ее собственные и посчитаны кодом (lib/skan/fakty.ts), модель чисел не пишет.
import { Loader2 } from 'lucide-react'

type Post = { kod: string; tip: 'rils' | 'karusel' | 'foto'; data: string; nadpis: string; obl?: string }
type Geroy = { kod: string; tip: Post['tip']; srabotal: boolean; skolko?: string; nachalo: string; kakUstroen: string[]; pochemu: string; novayaTema: string }
export type RazborEkran = {
  fakty: { situaciya: string; postov: number; vNedelyu: number }
  razbor: {
    oChem: string; manera: string; gruppy: string[]; obrashchenie: 'ty' | 'vy' | null; mat: boolean
    geroy?: Geroy; hitNePoTeme?: { kod: string; chto: string; skolko: string }
    novoeNachalo?: { kod: string; bylo: string; stalo: string }; rubrika?: { nazvanie: string; kody: string[]; sleduyushiy: string }
    nablyudeniya: { tekst: string; kody: string[] }[]; shag: string
  }
  pohvala: string | null
  plitki: { kod: 'hity' | 'ritm' | 'rubrika'; chislo: string; podpis: string }[]
  shapka?: { vyvod: 'ok' | 'mozhno' | 'pravit'; pravka?: string; bio?: string } | null
  posty: Post[]
}
export type Chernovik = { format: string; formatImya: string; tema: string; nadpis: string; glavnoe: string; podpis: string }
type Profil = { nik: string; imya: string; podpischiki: number; avatar?: string }

const GRUPPA: Record<string, string> = { trevoga: 'Тревога и стресс', samoocenka: 'Самооценка', otnosheniya: 'Отношения и пара', travma: 'Травма и абьюз', roditeli: 'Родители и детство', deti: 'Дети и подростки', rabota: 'Работа и деньги', telo: 'Тело и еда' }
const MES = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
const TIP = { rils: 'Рилс', karusel: 'Карусель', foto: 'Пост' } as const
const VYVOD = { ok: 'По шапке сразу понятно, кто ты и кому помогаешь. Оставь как есть', mozhno: 'Шапка хорошая, в ней не хватает одной строчки', pravit: 'Одну строчку в шапке стоит переписать, тогда станет понятнее' }
const skl = (n: number, a: string, b: string, c: string) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c)
const dataStr = (iso: string) => (iso ? `${Number(iso.slice(8, 10))} ${MES[Number(iso.slice(5, 7)) - 1] || ''}` : '')
const ssylka = (p: Pick<Post, 'kod' | 'tip'>) => `https://www.instagram.com/${p.tip === 'rils' ? 'reel' : 'p'}/${p.kod}/`
const chis = (n: number) => n.toLocaleString('ru-RU').replace(/ /g, ' ')

function Oblozhka({ p, w }: { p?: Post; w: number }) {
  if (p?.obl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={p.obl} alt={p.nadpis ? `Обложка: ${p.nadpis.slice(0, 80)}` : 'Обложка'} width={w} height={Math.round(w * 16 / 9)} className="shrink-0 rounded-xl border border-brand-border object-cover" style={{ width: w, aspectRatio: '9 / 16' }} />
  }
  return <div className="shrink-0 rounded-xl border border-brand-border bg-brand-bg flex items-center justify-center p-1.5 text-center text-[11px] leading-tight" style={{ width: w, aspectRatio: '9 / 16' }}>{p?.nadpis?.slice(0, 80) || 'Без обложки'}</div>
}
function PostL({ p, zapas }: { p?: Post; zapas?: string }) {
  if (!p) return null
  const nad = p.nadpis || zapas || ''
  return (
    <div className="flex gap-3.5 items-start">
      <Oblozhka p={p} w={120} />
      <div className="min-w-0">
        <div className="text-sm text-brand-muted">{TIP[p.tip]} · {dataStr(p.data)}</div>
        {nad && <div className="font-semibold mt-1 mb-2 line-clamp-3 [overflow-wrap:anywhere]">«{nad}»</div>}
        <a href={ssylka(p)} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-brand-accent underline underline-offset-2">Открыть в Instagram</a>
      </div>
    </div>
  )
}
function PostS({ p }: { p?: Post }) {
  if (!p) return null
  return (
    <a href={ssylka(p)} target="_blank" rel="noopener noreferrer" className="flex w-16 shrink-0 flex-col gap-1 text-[11px] text-brand-muted no-underline" title={p.nadpis}>
      <Oblozhka p={p} w={64} />
      <span>{TIP[p.tip]} · {dataStr(p.data)}</span>
    </a>
  )
}
// черновик в виде сценария: надпись плашкой, речь строками, слайды по номерам, описание отдельно
function Chernovik({ c }: { c: Chernovik }) {
  const stroki = c.glavnoe.split('\n').map(s => s.trim()).filter(Boolean)
  return (
    <div className="rounded-2xl border border-brand-border bg-brand-bg px-3.5 py-3">
      {c.nadpis && <div className="mb-2.5 rounded-[10px] border border-brand-border-soft bg-brand-soft-2 px-3 py-2"><div className="text-xs font-bold text-brand-muted">Надпись на видео</div><div className="font-semibold">{c.nadpis}</div></div>}
      {c.format !== 'karusel' && <div className="text-xs font-bold text-brand-muted mb-1">Что сказать</div>}
      {stroki.map((s, i) => {
        const m = s.match(/^Слайд\s*(\d+)\s*:\s*(.*)$/u)
        if (m) return <div key={i} className="flex gap-2.5 mb-2"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold">{m[1]}</span><span>{m[2]}</span></div>
        return <p key={i} className="mb-1.5">{s.replace(/^Речь\s*:\s*/u, '')}</p>
      })}
      {c.podpis && <><div className="text-xs font-bold text-brand-muted mt-3 mb-1">Описание под постом</div><p className="whitespace-pre-line">{c.podpis}</p></>}
    </div>
  )
}

export default function RazborBloga({ profil, r, chernovik, chernovikPishetsya, polnyy, onNapisat, knopka }: {
  profil: Profil; r: RazborEkran; chernovik?: Chernovik | null; chernovikPishetsya?: boolean; polnyy?: boolean
  onNapisat?: () => void; knopka?: string
}) {
  const po = (kod?: string) => r.posty.find(p => p.kod === kod)
  const z = r.razbor
  const g = z.geroy
  const chipy = [...z.gruppy.map(k => GRUPPA[k] || k), ...(z.obrashchenie ? [z.obrashchenie === 'ty' ? 'Читателю на «ты»' : 'Читателю на «вы»'] : []), ...(z.mat ? ['С крепким словом'] : []), ...(z.rubrika ? [`Рубрика: ${z.rubrika.nazvanie}`] : [])]
  const chislo = `${chis(profil.podpischiki)} ${skl(profil.podpischiki, 'подписчик', 'подписчика', 'подписчиков')}${['malo', 'molchit'].includes(r.fakty.situaciya) ? '' : ` · ${r.fakty.postov} ${skl(r.fakty.postov, 'публикация', 'публикации', 'публикаций')} за 10 недель`}`
  const shagKod = z.shag.match(/\(([A-Za-z0-9_-]{8,})\)/)?.[1]
  const shagTekst = z.shag.replace(/\s*\([A-Za-z0-9_-]{8,}\)\s*\.?$/, '').replace(/\s*\([A-Za-z0-9_-]{8,}\)/g, '')
  const raz = g?.skolko?.match(/^(.+?) больше /u)?.[1]?.replace(/^В /u, 'в ')
  return (
    <div className="flex flex-col gap-3.5">
      {/* подарок: сводка и похвала */}
      <section className={`-mx-4 sm:mx-0 rounded-b-[28px] sm:rounded-3xl border px-[18px] py-[22px] ${r.pohvala ? 'bg-brand-soft border-brand-lilac' : 'bg-brand-card border-brand-border'}`}>
        <div className="flex items-center gap-3">
          {profil.avatar
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={profil.avatar} alt="" width={80} height={80} className="h-20 w-20 shrink-0 rounded-full border-4 border-white object-cover" />
            : <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-white bg-brand-soft text-2xl font-bold">{(profil.imya || profil.nik).slice(0, 1)}</div>}
          <div className="min-w-0">
            <div className="text-[17px] font-bold [overflow-wrap:anywhere]">{profil.imya || profil.nik}</div>
            <div className="text-sm text-brand-muted">@{profil.nik} · {chislo}</div>
          </div>
        </div>
        {r.pohvala && <>
          <h2 className="mt-[18px] mb-2 text-[28px] leading-[1.15] font-extrabold text-brand-accent">Что у тебя <mark className="rounded-[0.18em] bg-transparent px-0.5 text-inherit shadow-[inset_0_-0.55em_0_var(--color-brand-sage-light)]">уже</mark> получается</h2>
          <p className="text-[17px]">{r.pohvala}</p>
        </>}
        <div className="mt-3.5 text-sm font-bold text-brand-muted">О чем твой блог</div>
        <p className="mt-1 text-lg font-semibold">{z.oChem}</p>
        <p className="mt-1 text-brand-muted">{z.manera}</p>
        <div className="mt-3.5 text-sm font-bold text-brand-muted">Как ты пишешь</div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">{chipy.map(c => <span key={c} className={`rounded-full px-3 py-1 text-sm ${r.pohvala ? 'bg-brand-card border border-brand-border-soft' : 'bg-brand-soft'}`}>{c}</span>)}</div>
      </section>

      {polnyy && r.plitki.length > 0 && (
        <section className="rounded-[18px] border border-brand-border bg-brand-card px-[18px] py-1.5">
          {r.plitki.map(t => (
            <div key={t.kod} className="flex items-center gap-3 border-t border-brand-border py-3 text-[15px] first:border-t-0">
              {t.kod === 'rubrika'
                ? <><div className="max-w-[140px] text-lg font-extrabold leading-tight text-brand-accent">«{z.rubrika?.nazvanie}»</div><div>Своя рубрика. Ее легко узнать в ленте</div></>
                : <><div className="w-[72px] shrink-0 text-[40px] font-extrabold leading-none text-brand-accent">{t.chislo}</div>
                  <div>{t.kod === 'hity' ? `${skl(+t.chislo, 'ролик набрал', 'ролика набрали', 'роликов набрали')} втрое больше просмотров, чем обычно у тебя` : `${skl(+t.chislo, 'публикация', 'публикации', 'публикаций')} в неделю`}</div></>}
            </div>
          ))}
        </section>
      )}

      {/* главное: ролик, который выстрелил, или самый сильный пост; черновик тем же приемом */}
      {g && (
        <section className="rounded-[18px] border border-brand-lilac bg-brand-card p-[18px]">
          <h2 className="mb-3 text-[21px] font-bold text-brand-accent">{g.srabotal ? 'Ролик, который выстрелил' : 'Твой самый сильный пост'}</h2>
          <PostL p={po(g.kod)} zapas={g.nachalo} />
          {raz && <div className="mt-3 rounded-xl border border-brand-border-soft bg-brand-soft-2 px-3 py-2.5 font-semibold"><div className="text-[34px] font-extrabold leading-tight text-brand-accent">{raz}</div>больше просмотров, чем обычно у твоих роликов</div>}
          <div className="mt-3.5 mb-1.5 text-sm font-bold text-brand-muted">Как он устроен</div>
          <ol className="list-decimal pl-5 space-y-1">{g.kakUstroen.map((x, i) => <li key={i}>{x}</li>)}</ol>
          <div className="mt-3.5 mb-1.5 text-sm font-bold text-brand-muted">Чем он цепляет</div>
          <p>{g.pochemu}</p>
          <div className="mt-3.5 mb-1.5 text-sm font-bold text-brand-muted">Этот прием на новую тему: {g.novayaTema.replace(/\.$/, '')}</div>
          {chernovik ? <><Chernovik c={chernovik} /><p className="mt-2 text-sm text-brand-muted">Формат «{chernovik.formatImya}». Написано твоим голосом по твоим роликам и подписям.</p></>
            : chernovikPishetsya ? <div className="flex items-center gap-2 rounded-2xl border border-brand-border bg-brand-bg px-3.5 py-3 text-brand-muted"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Первый текст еще пишется, он появится здесь</div> : null}
        </section>
      )}
      {!g && z.novoeNachalo && (
        <section className="rounded-[18px] border border-brand-lilac bg-brand-card p-[18px]">
          <h2 className="mb-3 text-[21px] font-bold text-brand-accent">Начало, которое можно сделать сильнее</h2>
          <PostL p={po(z.novoeNachalo.kod)} />
          <div className="mt-3.5 mb-1 text-sm font-bold text-brand-muted">Сейчас так</div>
          <p className="text-brand-muted">«{z.novoeNachalo.bylo}»</p>
          <div className="mt-3 mb-1 text-sm font-bold text-brand-muted">Можно так</div>
          <div className="rounded-[10px] border border-brand-border-soft bg-brand-soft-2 px-3 py-2 font-semibold">«{z.novoeNachalo.stalo}»</div>
        </section>
      )}

      {polnyy && <>
        <section className="rounded-[18px] border border-brand-border bg-brand-bg p-[18px]">
          <h2 className="mb-2.5 text-[17px] font-bold text-brand-accent">Попробуй в следующих текстах</h2>
          <div className="flex items-start justify-between gap-3"><p>{shagTekst}</p><PostS p={po(shagKod)} /></div>
        </section>
        {r.shapka && (
          <section className="rounded-[18px] border border-brand-border bg-brand-card p-[18px]">
            <h2 className="mb-2.5 text-[17px] font-bold text-brand-accent">Шапка профиля</h2>
            <p className="font-bold">{VYVOD[r.shapka.vyvod]}</p>
            {r.shapka.pravka && <p className="mt-1.5">{r.shapka.pravka}</p>}
            {r.shapka.bio && <><div className="mt-3 mb-1.5 text-sm font-bold text-brand-muted">Например так</div><div className="whitespace-pre-line rounded-2xl border border-brand-border bg-brand-bg px-3.5 py-3">{r.shapka.bio}</div></>}
          </section>
        )}
        <details className="rounded-[18px] border border-brand-border bg-brand-card p-[18px]">
          <summary className="cursor-pointer text-[17px] font-bold text-brand-accent">Еще пара наблюдений</summary>
          {z.nablyudeniya.map((n, i) => (
            <div key={i} className="mt-3 border-t border-brand-border pt-3"><p className="mb-2">{n.tekst}</p><div className="flex gap-2">{n.kody.slice(0, 3).map(k => <PostS key={k} p={po(k)} />)}</div></div>
          ))}
          {z.hitNePoTeme && <div className="mt-3 border-t border-brand-border pt-3"><p className="mb-2">Больше всех собрал этот пост{z.hitNePoTeme.chto ? `: ${z.hitNePoTeme.chto.replace(/\.$/, '')}` : ''}. {z.hitNePoTeme.skolko}.</p><PostS p={po(z.hitNePoTeme.kod)} /></div>}
          {z.rubrika && <div className="mt-3 border-t border-brand-border pt-3"><p className="mb-2">Следующий выпуск рубрики «{z.rubrika.nazvanie}»: {z.rubrika.sleduyushiy}</p></div>}
        </details>
      </>}

      <section className="rounded-3xl bg-brand-accent p-5 text-brand-bg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/out_icon_dark.svg" alt="" width={32} height={32} />
        <h2 className="mt-2.5 mb-1.5 text-2xl font-bold">Дальше PsyCont подхватит</h2>
        <p className="mb-3.5">PsyCont запомнил, как ты говоришь и какие приемы у тебя срабатывают. Тексты будут твоим голосом, а темы из того, на что у тебя уже откликаются.</p>
        {onNapisat && <button type="button" onClick={onNapisat} className="w-full rounded-xl bg-brand-bg px-4 py-3.5 font-bold text-brand-accent hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-bg">{knopka || 'Написать первый текст'}</button>}
      </section>
    </div>
  )
}
