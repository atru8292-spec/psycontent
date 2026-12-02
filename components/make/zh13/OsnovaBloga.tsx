'use client'
// «Для кого твой блог» (контент-план v3, 01.12; спецификация designer-psycont, правки product-kritik, тексты
// copywriter-psycont). Три фразы от сервиса по ответам знакомства (одна боль, сказанная поведением), выбор тапом,
// правка текстом или голосом (голос в память голоса не идет), «Своими словами». Грани боли на экран не выводим:
// их раскладывает сервер. Ниже: как к тебе записаться, приглашения в подписи, рубрика. Сохраняется само, кроме фразы.
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Check, Loader2 } from 'lucide-react'
import Squiggle from '@/components/Squiggle'
import { VoiceButton, VoiceStatus } from '@/components/VoiceButton'
import { appendVoiceText } from '@/components/VoiceTextarea'
import { useVoiceRecorder } from '@/lib/use-voice-recorder'
import { BTN_P, BTN_S } from './knopki'
import { OSNOVA_T, UPAK_T } from '@/lib/kontent-plan/teksty'
import { imyaNaEkrane, sZaglavnoy } from '@/lib/generation/zh13/formaty'
import { track } from '@/lib/track'
import type { PlanDannye, PlanSlot } from './PlanSegodnya'

const TIHO = 'h-11 -ml-2 px-2 rounded-xl text-[15px] font-semibold text-brand-text-secondary inline-flex items-center hover:bg-brand-soft-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
const POLE = 'w-full rounded-2xl bg-brand-card border border-brand-border p-3 pb-12 text-[16px] leading-6 text-brand-text resize-none placeholder:text-brand-muted focus:outline-none focus:border-brand-accent'
type Zapis = { kak: 'direct' | 'tg' | 'link' | 'net'; adres?: string }
const post = (body: Record<string, unknown>) =>
  fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)

export default function OsnovaBloga({ izSegodnya }: { izSegodnya: boolean }) {
  const router = useRouter()
  const [plan, setPlan] = useState<PlanDannye | null>(null)
  const [planErr, setPlanErr] = useState(false)
  const [varianty, setVarianty] = useState<string[] | null>(null)
  const [podpisi, setPodpisi] = useState<string[]>([]) // ширина и сколько тем под фразой
  const [vZagr, setVZagr] = useState(false)
  const [vDolgo, setVDolgo] = useState(false)
  const [vErr, setVErr] = useState(false)
  // выбор: номер варианта или 'svoya'; tekst: фраза, которая уйдет (правка выбранного или свои слова)
  const [vybor, setVybor] = useState<number | 'svoya' | null>(null)
  const [tekst, setTekst] = useState('')
  const [pravka, setPravka] = useState(false)
  const [save, setSave] = useState<'' | 'idet' | 'osh'>('')
  const [gotovo, setGotovo] = useState<{ segodnya: PlanSlot | null; dalshe: PlanSlot[] } | null>(null)
  const [zapis, setZapis] = useState<Zapis | null>(null)
  const [tg, setTg] = useState('')
  const [prigl, setPrigl] = useState(true)
  const [nastrOsh, setNastrOsh] = useState(false)
  const [tgOsh, setTgOsh] = useState(false)
  const kartRef = useRef<HTMLDivElement>(null)
  const rec = useVoiceRecorder(t => setTekst(v => appendVoiceText(v, t)), { purpose: 'osnova' })

  const zagruzitVarianty = useCallback(async (zanovo = false) => {
    setVZagr(true); setVErr(false); setVDolgo(false)
    const t = setTimeout(() => setVDolgo(true), 6000)
    const r = await post({ action: 'bol_varianty', zanovo })
    clearTimeout(t)
    const j = r && r.ok ? await r.json().catch(() => null) : null
    setVZagr(false)
    if (j?.varianty?.length) {
      const vs = j.varianty as { fraza: string; shirina: string | null; n: number }[]
      setVarianty(vs.map(v => v.fraza))
      setPodpisi(vs.map(v => [v.shirina ? OSNOVA_T.shirina[v.shirina] : '', v.n ? OSNOVA_T.temIzTvoih(v.n) : ''].filter(Boolean).join(' · ')))
      if (zanovo) { setVybor(null); setTekst('') }
    }
    else { setVErr(true); if (!varianty) setVybor('svoya') }
  }, [varianty])

  useEffect(() => {
    let zhiv = true
    fetch('/api/plan').then(r => (r.ok ? r.json() : Promise.reject())).then(j => {
      if (!zhiv) return
      // план выключен для этого человека: страница не нужна
      if (j?.v2 === false) { router.replace('/dashboard/make'); return }
      setPlan(j)
      const os = j?.osnova || {}
      if (os.zapis) { setZapis(os.zapis); setTg(os.zapis.kak === 'tg' ? os.zapis.adres || '' : '') }
      setPrigl(os.priglashat !== false)
      if (os.bol) { setTekst(os.bol); setVybor('svoya') }
      if (j?.vse?.length || j?.nezabran || os.bol) zagruzitVarianty(false)
    }).catch(() => { if (zhiv) setPlanErr(true) })
    return () => { zhiv = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // сохраненная фраза совпала с вариантом: отмечаем вариант
  useEffect(() => {
    if (!varianty || vybor !== 'svoya') return
    const i = varianty.indexOf(tekst)
    if (i >= 0) setVybor(i)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [varianty])

  const vybrat = (v: number | 'svoya') => {
    setVybor(v); setPravka(v === 'svoya'); setSave('')
    setTekst(v === 'svoya' ? (vybor === 'svoya' ? tekst : '') : varianty![v])
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    setTimeout(() => kartRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }), 50)
  }
  const sohranit = async () => {
    const fraza = tekst.trim()
    if (fraza.length < 8 || save === 'idet') return
    setSave('idet')
    const r = await post({ action: 'bol_save', fraza })
    const j = r && r.ok ? await r.json().catch(() => null) : null
    if (!j?.ok) { setSave('osh'); return }
    setSave('')
    setPlan(p => (p ? { ...p, osnova: { ...(p.osnova || {}), bol: fraza } } as PlanDannye : p))
    setGotovo({ segodnya: j.segodnya, dalshe: j.dalshe || [] })
  }
  const nastroit = async (body: Record<string, unknown>, otkat: () => void): Promise<any> => {
    setNastrOsh(false)
    const r = await post(body)
    if (!r || !r.ok) { otkat(); setNastrOsh(true); return null }
    return r.json().catch(() => ({}))
  }
  const vybratZapis = (kak: Zapis['kak']) => {
    const bylo = zapis
    const nov: Zapis = kak === 'tg' ? { kak, ...(tg.trim() ? { adres: tg.trim() } : {}) } : { kak }
    setZapis(nov)
    nastroit({ action: 'zapis', ...nov }, () => setZapis(bylo))
  }
  const sohranitTg = async () => {
    if (zapis?.kak !== 'tg') return
    setTgOsh(false)
    const r = await post({ action: 'zapis', kak: 'tg', adres: tg.trim() })
    const j = r && r.ok ? await r.json().catch(() => null) : null
    if (r && r.status === 400) { setTgOsh(true); return }
    if (!j?.ok) { setNastrOsh(true); return }
    if (j.adres) { setTg(j.adres); setZapis({ kak: 'tg', adres: j.adres }) }
  }
  const pereklPrigl = () => {
    const v = !prigl
    setPrigl(v)
    nastroit({ action: 'prigl', on: v }, () => setPrigl(!v))
  }

  const os = plan?.osnova
  const estZapis = !!zapis && zapis.kak !== 'net'
  const mozhnoSohranit = tekst.trim().length >= 8 && vybor !== null

  // экран успеха (из «Сегодня»: назад к тексту; из Плана и Профиля: остаемся, ниже настройки)
  if (gotovo && izSegodnya) {
    return (
      <div className="px-4 pt-3 lg:px-12 lg:pt-11 pb-10 xl:max-w-[752px]">
        <h1 className="text-[26px] leading-8 lg:text-[32px] lg:leading-10 font-semibold tracking-[-0.3px] text-brand-text">{OSNOVA_T.gotovo}</h1>
        <Squiggle variant={0} width="90px" />
        <p className="mt-4 text-[13px] text-brand-muted">{OSNOVA_T.gotovoDalshe}</p>
        <ul className="mt-1.5 divide-y divide-brand-border">
          {[gotovo.segodnya, ...gotovo.dalshe].filter((s): s is PlanSlot => !!s).slice(0, 3).map(s => (
            <li key={s.id} className="py-2.5 min-w-0">
              <p className="text-[16px] leading-[22px] text-brand-text break-words">{sZaglavnoy(s.stroka)}</p>
              <p className="text-[13px] text-brand-muted">{imyaNaEkrane(s.kod)}</p>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-col lg:flex-row gap-2">
          <button type="button" onClick={() => router.push('/dashboard/make')} className={`w-full lg:w-auto ${BTN_P} lg:px-7`}>{OSNOVA_T.kTekstu}</button>
          <Link href="/dashboard/osnova/profil" className={`w-full lg:w-auto ${BTN_S}`}>{OSNOVA_T.kProfilyu}</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="overflow-x-clip">
      <div className="px-4 pt-3 lg:px-12 lg:pt-11 pb-6 xl:max-w-[752px]">
        <Link href={izSegodnya ? '/dashboard/make' : '/dashboard/content-plan'} aria-label="Назад" className="-ml-2 inline-flex w-11 h-11 items-center justify-center rounded-xl text-brand-text-secondary hover:bg-brand-soft-2">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="mt-1 text-[26px] leading-8 lg:text-[32px] lg:leading-10 font-semibold tracking-[-0.3px] text-brand-text">{OSNOVA_T.zag}</h1>
        <Squiggle variant={0} width="90px" />
        <p className="mt-3 text-[15px] leading-[22px] text-brand-text-secondary">{OSNOVA_T.pod}</p>

        {planErr && (
          <div className="mt-5">
            <p role="status" className="text-[15px] text-brand-text">{OSNOVA_T.neZagruzilas}</p>
            <button type="button" onClick={() => location.reload()} className={`mt-3 ${BTN_S}`}>{OSNOVA_T.eshche}</button>
          </div>
        )}
        {plan && !plan.vse.length && !plan.nezabran && !os?.bol && <p className="mt-5 text-[15px] text-brand-text">{OSNOVA_T.pusto}</p>}

        {plan && (plan.vse.length > 0 || !!plan.nezabran || !!os?.bol) && (
          <div className="mt-5 space-y-2" role="radiogroup" aria-label={OSNOVA_T.zag}>
            {vZagr && !varianty && (
              <div aria-live="polite">
                <p className="text-[14px] text-brand-muted">{vDolgo ? OSNOVA_T.zagruzka2 : OSNOVA_T.zagruzka}</p>
                {[0, 1, 2].map(i => <div key={i} className="mt-2 h-[72px] rounded-2xl bg-brand-card border border-brand-border" aria-hidden />)}
              </div>
            )}
            {vErr && !varianty && <p role="status" className="text-[15px] text-brand-text">{OSNOVA_T.oshibka}</p>}
            {(varianty || []).map((v, i) => {
              const on = vybor === i
              return (
                <div key={v} ref={on ? kartRef : undefined} className={`rounded-2xl border-[1.5px] ${on ? 'bg-brand-soft border-brand-accent' : 'bg-brand-card border-brand-border'}`}>
                  <button type="button" role="radio" aria-checked={on} onClick={() => vybrat(i)} className="w-full min-h-[56px] px-4 py-3 text-left flex items-start gap-3 cursor-pointer">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] leading-[22px] text-brand-text break-words">{on && !pravka ? tekst : v}</span>
                      {podpisi[i] && <span className="block mt-0.5 text-[13px] text-brand-muted">{podpisi[i]}</span>}
                    </span>
                    {on && <Check className="w-5 h-5 mt-0.5 text-brand-accent shrink-0" aria-hidden="true" />}
                  </button>
                  {on && (
                    <div className="px-4 pb-3">
                      {pravka ? (
                        <PoleFrazy tekst={tekst} setTekst={setTekst} rec={rec} />
                      ) : (
                        <button type="button" onClick={() => { setPravka(true); track('bol_edit') }} className={TIHO}>{OSNOVA_T.popravit}</button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
            {/* своими словами */}
            <div ref={vybor === 'svoya' ? kartRef : undefined} className={`rounded-2xl border-[1.5px] ${vybor === 'svoya' ? 'bg-brand-soft border-brand-accent' : 'bg-brand-card border-brand-border'}`}>
              <button type="button" role="radio" aria-checked={vybor === 'svoya'} onClick={() => vybrat('svoya')} className="w-full min-h-[56px] px-4 py-3 text-left flex items-center gap-3 cursor-pointer">
                <span className="min-w-0 flex-1 text-[16px] font-semibold text-brand-text">{OSNOVA_T.svoimi}</span>
                {vybor === 'svoya' && <Check className="w-5 h-5 text-brand-accent shrink-0" aria-hidden="true" />}
              </button>
              {vybor === 'svoya' && <div className="px-4 pb-3"><PoleFrazy tekst={tekst} setTekst={setTekst} rec={rec} placeholder={OSNOVA_T.svoimiPlaceholder} /></div>}
            </div>
            {(varianty || vErr) && (
              <button type="button" onClick={() => zagruzitVarianty(true)} disabled={vZagr} className={TIHO}>
                {vZagr ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}{varianty ? OSNOVA_T.zanovo : OSNOVA_T.eshche}
              </button>
            )}
          </div>
        )}

        {/* после выбранной фразы: куда записываться, приглашения, рубрика (сохраняются сами) */}
        {os?.bol && (
          <div className="mt-8 space-y-7">
            <section aria-labelledby="os-zapis">
              <h2 id="os-zapis" className="text-[17px] font-semibold text-brand-text">{OSNOVA_T.zapisZag}</h2>
              <p className="mt-0.5 text-[14px] text-brand-muted">{OSNOVA_T.zapisPod}</p>
              <div role="radiogroup" aria-labelledby="os-zapis" className="mt-2 flex flex-wrap gap-2">
                {OSNOVA_T.zapisVar.map(z => (
                  <button key={z.v} type="button" role="radio" aria-checked={zapis?.kak === z.v} onClick={() => vybratZapis(z.v)}
                    className={`min-h-11 px-4 rounded-full border-[1.5px] text-[15px] font-semibold text-brand-text cursor-pointer inline-flex items-center gap-1.5 ${zapis?.kak === z.v ? 'bg-brand-soft border-brand-accent' : 'bg-brand-card border-brand-border'}`}>
                    {zapis?.kak === z.v && <Check className="w-4 h-4 text-brand-accent" aria-hidden="true" />}{z.imya}
                  </button>
                ))}
              </div>
              {zapis?.kak === 'tg' && (
                <input value={tg} onChange={e => setTg(e.target.value)} onBlur={sohranitTg} placeholder={OSNOVA_T.tgPlaceholder} aria-label={OSNOVA_T.tgPlaceholder}
                  className="mt-2 w-full h-12 rounded-xl bg-brand-card border border-brand-border px-3 text-[16px] text-brand-text placeholder:text-brand-muted focus:outline-none focus:border-brand-accent" />
              )}
              {zapis?.kak === 'tg' && tgOsh && <p role="status" className="mt-1.5 text-[14px] text-brand-text">{OSNOVA_T.tgOsh}</p>}
            </section>

            <section aria-labelledby="os-prigl">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h2 id="os-prigl" className="text-[17px] font-semibold text-brand-text">{OSNOVA_T.priglZag}</h2>
                  <p className="mt-0.5 text-[14px] leading-5 text-brand-muted">{OSNOVA_T.priglPod}</p>
                </div>
                <button type="button" role="switch" aria-checked={prigl} aria-labelledby="os-prigl" onClick={pereklPrigl}
                  className={`shrink-0 mt-0.5 relative w-[52px] h-8 rounded-full transition cursor-pointer ${prigl ? 'bg-brand-accent' : 'bg-brand-border'}`}>
                  <span className={`absolute top-1 w-6 h-6 rounded-full bg-white transition-all ${prigl ? 'left-[24px]' : 'left-1'}`} />
                </button>
              </div>
              {prigl && !estZapis && <p className="mt-2 text-[14px] leading-5 text-brand-text">{OSNOVA_T.priglNetZapisi}</p>}
              {prigl && estZapis && !!os.priglasheniya?.length && (
                <div className="mt-2">
                  <p className="text-[13px] text-brand-muted">{OSNOVA_T.priglPrimery}</p>
                  <ul className="mt-1 space-y-1">
                    {os.priglasheniya.slice(0, 3).map(s => <li key={s} className="text-[15px] leading-[22px] text-brand-text-secondary">«{s}»</li>)}
                  </ul>
                </div>
              )}
            </section>

            {/* упаковка профиля: шапка и «Актуальное» под эту боль (02.12) */}
            <Link href="/dashboard/osnova/profil" className="flex items-start gap-3 rounded-2xl bg-brand-card border border-brand-border p-4 min-w-0 hover:bg-brand-soft-2">
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold text-brand-text">{UPAK_T.vhodZag}</span>
                <span className="block mt-0.5 text-[14px] leading-5 text-brand-muted">{UPAK_T.vhodTekst}</span>
              </span>
              <span className="shrink-0 text-[15px] font-semibold text-brand-accent">{UPAK_T.vhodKnopka}</span>
            </Link>

            {os.rubrika && (
              <section aria-labelledby="os-rub">
                <h2 id="os-rub" className="text-[17px] font-semibold text-brand-text">{OSNOVA_T.rubZag}</h2>
                <p className="mt-1 text-[16px] font-semibold text-brand-text">{os.rubrika.imya}</p>
                <p className="text-[14px] text-brand-muted">{os.rubrika.kak}</p>
                <button type="button" onClick={() => nastroit({ action: 'rubrika_ubrat' }, () => {}).then(j => { if (j) setPlan(p => (p ? { ...p, osnova: { ...p.osnova!, rubrika: null } } : p)) })} className={TIHO}>{OSNOVA_T.rubUbrat}</button>
              </section>
            )}
            {nastrOsh && <p role="status" className="text-[14px] text-brand-text">{OSNOVA_T.neSohranilos}</p>}
          </div>
        )}
      </div>

      {/* кнопка сохранения фразы: липкая на телефоне, под контентом на компьютере */}
      {plan && (varianty || vybor === 'svoya') && (
        <div className="sticky bottom-0 z-10 bg-brand-bg/95 backdrop-blur border-t border-brand-border px-4 py-3 lg:static lg:border-0 lg:bg-transparent lg:px-12 lg:pt-0 xl:max-w-[752px]">
          <button type="button" onClick={sohranit} disabled={!mozhnoSohranit || save === 'idet' || (tekst.trim() === os?.bol && !gotovo && !!os?.bol)}
            className={`w-full lg:w-auto ${BTN_P} lg:px-7`}>
            {save === 'idet' ? <><Loader2 className="w-4 h-4 animate-spin" />{OSNOVA_T.sohranyayu}</> : gotovo && !izSegodnya ? <><Check className="w-4 h-4" />{OSNOVA_T.gotovo}</> : OSNOVA_T.sohranit}
          </button>
          {save === 'osh' && <p role="status" className="mt-1.5 text-[14px] text-brand-text">{OSNOVA_T.neSohranilos}</p>}
        </div>
      )}
    </div>
  )
}

function PoleFrazy({ tekst, setTekst, rec, placeholder }: { tekst: string; setTekst: (v: string) => void; rec: ReturnType<typeof useVoiceRecorder>; placeholder?: string }) {
  return (
    <div>
      <div className="relative">
        <textarea value={tekst} onChange={e => setTekst(e.target.value.slice(0, 120))} placeholder={placeholder} rows={3} className={POLE} aria-label={placeholder || OSNOVA_T.popravit} />
        <div className="absolute right-3 bottom-3"><VoiceButton rec={rec} /></div>
      </div>
      <VoiceStatus rec={rec} />
    </div>
  )
}
