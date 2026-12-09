'use client'
// Правая колонка «Главной» на компьютере (от 1280, 08.12, макет): «Твой блог» (для кого, разбор Instagram, шапка),
// «Последние тексты» (три последних с отметкой «Опубликовано», как в «Текстах») и «Голос» (сколько правок учтено).
// На телефоне ее нет: блог живет в «Блоге», тексты в «Текстах», голос в «Настройках».
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, Loader2, Mic } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { NOT_MATERIAL_FORMAT, formatLabel, toMakeFormat } from '@/components/make/formats'
import { GLAVNAYA_T } from '@/lib/kontent-plan/teksty'
import { track } from '@/lib/track'

type Stroka = { id: string; topic: string | null; format: string | null; created_at: string; core?: { thought?: string } | null; published_at?: string | null }
const KARTA = 'rounded-[20px] bg-brand-card border border-brand-border p-5'
const SSYLKA = 'shrink-0 min-h-11 -my-3 inline-flex items-center text-[15px] font-semibold text-brand-accent hover:text-brand-accent-hover'
const den = (iso: string) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
const nazvanie = (r: Stroka) => String(r.core?.thought || r.topic || '').trim()

// колонка видна с 1280: на телефоне ее не монтируем, чтобы не грузить лишнее (ревью 08.12)
export function useShirina1280(): boolean {
  const [da, setDa] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1280px)')
    const f = () => setDa(mq.matches)
    f(); mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])
  return da
}

export default function GlavnayaSboku({ bol, razbor, skanMozhno }: {
  bol: string | null
  razbor: { nik: string; shapka?: 'ok' | 'mozhno' | 'pravit' | null } | null
  skanMozhno: boolean
}) {
  const [teksty, setTeksty] = useState<Stroka[] | null>(null)
  const [pravok, setPravok] = useState<number | null>(null)
  const [zanyato, setZanyato] = useState<string | null>(null)
  const [oshibka, setOshibka] = useState(false)

  useEffect(() => {
    let on = true
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || !on) return
      const [t, v] = await Promise.all([
        supabase.from('generated_posts').select('id, topic, format, created_at, core, published_at')
          .eq('user_id', user.id).neq('format', NOT_MATERIAL_FORMAT).order('created_at', { ascending: false }).limit(3),
        // число текстов с правками (не копирований): один текст, скопированный дважды, это одна правка
        supabase.from('voice_events').select('id, post_id').eq('user_id', user.id).eq('kind', 'edit_pair').order('created_at', { ascending: false }).limit(500),
      ])
      if (!on) return
      setTeksty(t.error ? [] : (t.data || []) as Stroka[])
      setPravok(v.error ? null : new Set((v.data || []).map((x: any) => x.post_id || x.id)).size)
    })()
    return () => { on = false }
  }, [])

  // отметка «Опубликовано» тем же запросом, что в «Текстах» и на экране результата
  const otmetit = async (r: Stroka) => {
    if (zanyato) return
    const bylo = r.published_at ?? null
    const stalo = bylo ? null : new Date().toISOString()
    setZanyato(r.id); setOshibka(false)
    setTeksty(xs => (xs || []).map(x => (x.id === r.id ? { ...x, published_at: stalo } : x)))
    const ok = await fetch('/api/generate-post/published', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId: r.id, undo: !stalo }) }).then(x => x.ok).catch(() => false)
    if (!ok) { setTeksty(xs => (xs || []).map(x => (x.id === r.id ? { ...x, published_at: bylo } : x))); setOshibka(true) }
    setZanyato(null)
  }

  const shapka = razbor?.shapka ? GLAVNAYA_T.shapka[razbor.shapka] : null
  return (
    <div className="flex flex-col gap-4">
      <section className={KARTA} aria-labelledby="gl-blog">
        <h2 id="gl-blog" className="text-[17px] leading-[22px] font-semibold text-brand-text">{GLAVNAYA_T.blog}</h2>
        {bol ? <p className="mt-2.5 text-[15px] leading-[21px] text-brand-text">{GLAVNAYA_T.dlyaKogo(bol)}</p>
          : <p className="mt-2.5 text-[15px] leading-[21px] text-brand-text-secondary">{GLAVNAYA_T.dlyaKogoNet} <Link href="/dashboard/osnova" className="font-semibold text-brand-accent hover:text-brand-accent-hover">{GLAVNAYA_T.dlyaKogoNetSsylka}</Link></p>}
        {(razbor || skanMozhno) && (
          <div className="mt-3.5 pt-3 border-t border-brand-border flex items-center justify-between gap-3 text-[15px]">
            <span className="min-w-0 text-brand-text">{razbor ? GLAVNAYA_T.razborEst : GLAVNAYA_T.razborNet}</span>
            <Link href={razbor ? "/dashboard/razbor" : "/onboarding/blog"} onClick={() => track('feature_open', { feature: razbor ? 'glavnaya_razbor' : 'glavnaya_skan' })} className={SSYLKA}>{razbor ? GLAVNAYA_T.otkryt : GLAVNAYA_T.razobrat}</Link>
          </div>
        )}
        {shapka && razbor?.shapka && (
          <div className="mt-2.5 flex items-center justify-between gap-3 text-[15px]">
            <span className="min-w-0 text-brand-text">{shapka}</span>
            {razbor.shapka !== 'ok' && <Link href="/dashboard/razbor" className={SSYLKA}>{GLAVNAYA_T.posmotret}</Link>}
          </div>
        )}
      </section>

      <section className={`${KARTA} pb-2.5`} aria-labelledby="gl-teksty">
        <div className="mb-1.5 flex items-center justify-between gap-3">
          <h2 id="gl-teksty" className="text-[17px] leading-[22px] font-semibold text-brand-text">{GLAVNAYA_T.poslednie}</h2>
          <Link href="/dashboard/post-history" className={SSYLKA}>{GLAVNAYA_T.vse}</Link>
        </div>
        {teksty === null ? (
          <div className="py-4 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-brand-muted" aria-label="Загрузка" /></div>
        ) : !teksty.length ? (
          <p className="pb-2.5 text-[15px] leading-[21px] text-brand-text-secondary">{GLAVNAYA_T.posledniePusto}</p>
        ) : (
          <ul>
            {teksty.map(r => {
              const on = !!r.published_at
              const imya = nazvanie(r)
              return (
                <li key={r.id} className="flex items-center gap-2.5 py-2.5 border-t border-brand-border first:border-t-0">
                  <Link href={`/dashboard/make?post=${encodeURIComponent(r.id)}`} onClick={() => track('feature_open', { feature: 'glavnaya_tekst' })} className="flex-1 min-w-0 group">
                    <span className="block text-[15px] leading-[21px] font-medium text-brand-text truncate group-hover:underline underline-offset-2">{imya || GLAVNAYA_T.bezTemy}</span>
                    <span className="block text-[13px] leading-[18px] text-brand-text-secondary">{formatLabel(toMakeFormat(String(r.format || 'post')))}, {den(r.created_at)}</span>
                  </Link>
                  <button type="button" role="checkbox" aria-checked={on} aria-busy={zanyato === r.id} aria-label={`${GLAVNAYA_T.otmetka}: ${imya}`} onClick={() => otmetit(r)}
                    className={`h-11 px-1 inline-flex items-center gap-[7px] rounded-xl cursor-pointer text-[13px] font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-brand-accent ${on ? 'text-brand-text' : 'text-brand-text-secondary'}`}>
                    <span aria-hidden className={`w-[18px] h-[18px] rounded-[6px] inline-flex items-center justify-center ${on ? 'bg-brand-accent text-white' : 'border-[1.5px] border-brand-muted bg-brand-card'}`}>
                      {zanyato === r.id ? <Loader2 className="w-3 h-3 animate-spin text-brand-muted" /> : on ? <Check className="w-3 h-3" strokeWidth={3} /> : null}
                    </span>
                    {GLAVNAYA_T.otmetka}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {oshibka && <p role="status" className="pb-2 text-[13px] text-brand-text">{GLAVNAYA_T.otmetkaOshibka}</p>}
      </section>

      <section className={`${KARTA} flex items-start gap-3.5`} aria-labelledby="gl-golos">
        <span aria-hidden className="w-10 h-10 shrink-0 rounded-full bg-brand-bg border border-brand-border grid place-items-center text-brand-text"><Mic className="w-[18px] h-[18px]" /></span>
        <div className="flex-1 min-w-0">
          <h2 id="gl-golos" className="text-[17px] leading-[22px] font-semibold text-brand-text">{GLAVNAYA_T.golos}</h2>
          <p className="mt-1 text-[15px] leading-5 text-brand-text-secondary">{pravok ? GLAVNAYA_T.golosPravki(pravok) : GLAVNAYA_T.golosNet}</p>
          <Link href="/dashboard/voice?from=glavnaya" onClick={() => track('feature_open', { feature: 'glavnaya_golos' })} className="mt-2 min-h-11 -mb-2 inline-flex items-center text-[15px] font-semibold text-brand-accent hover:text-brand-accent-hover">{GLAVNAYA_T.golosSsylka}</Link>
        </div>
      </section>
    </div>
  )
}
