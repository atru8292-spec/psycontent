'use client'

// Блок «О тебе» экрана «Голос» (17.12, решения Арины 13.12; прежний был в одну длинную раскрывашку). Пять строк, раскрыта одна:
// сколько о себе, строка о тебе (в подпись слово в слово), с кем не работаешь, истории, фразы клиентам. Сохранение одной кнопкой,
// липкой над нижним меню, пока есть несохраненное. «С чем споришь» и «Персонаж» с экрана убраны, в базе остались.
// Новые колонки из миграции 20261217100000_o_tebe.sql: пока ее нет (novye: false), строк 2 и 3 не видно и мы их не пишем.
// Диктовка purpose=o_tebe: в память голоса личное не идет.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2, Plus, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { VoiceButton, VoiceStatus } from '@/components/VoiceButton'
import { appendVoiceText } from '@/components/VoiceTextarea'
import { useVoiceRecorder } from '@/lib/use-voice-recorder'
import { BTN_P, BTN_S, BTN_T } from '@/components/make/zh13/knopki'
import { GOLOS_T } from '@/lib/golos-teksty'
import { useDashboardMe } from '@/lib/dashboard-me'
import { makeHref } from '@/lib/make-handoff'
import { track } from '@/lib/track'
import { ISTORIYA_MAX, NE_BERU_MAX, pohozheNaKlienta, STROKA_MAX, zovet } from '@/lib/o-tebe'
import { CARD, Choice, FOCUS, H2, HINT, RowHead } from './ui'
import { ShagBody, type Shagi } from './Shagi'

const T = GOLOS_T.d
type Level = 'personal' | 'work' | 'practice'
type Story = { text: string; level: Level; id?: number } // id только для экрана: запись голоса не съезжает на соседнюю историю
type Disclosure = 1 | 2 | 3
type Ryad = 'skolko' | 'stroka' | 'neberu' | 'istorii' | 'frazy'
export type OTebeStart = {
  novye: boolean
  imya: string
  disclosure: Disclosure | null
  stroka: string
  strokaNet: boolean
  neBeru: string
  stories: Story[]
  video: boolean
}

const zhivye = (s: Story[]) => s.filter(x => x.text.trim()).map(x => ({ text: x.text.trim(), level: x.level }))
const snimok = (f: OTebeStart) => JSON.stringify([f.disclosure, f.stroka.trim(), f.strokaNet, f.neBeru.trim(), zhivye(f.stories)])
// одной строкой: в подписи переносов нет
const vStroku = (v: string) => v.replace(/\s*\n+\s*/g, ' ')
let nomer = 0
const sNomerom = (s: Story): Story => ({ ...s, id: ++nomer })

function Pole({ id, value, onChange, placeholder, max, rows = 3, label }: { id: string; value: string; onChange: (v: string) => void; placeholder: string; max: number; rows?: number; label: string }) {
  const rec = useVoiceRecorder(t => onChange(appendVoiceText(value, t)), { purpose: 'o_tebe' })
  // лишнее не режем молча (диктовка легко длиннее): показываем, сколько убрать
  const ostalos = max - value.length
  return (
    <div>
      <div className="relative">
        <textarea id={id} value={value} rows={rows} aria-label={label} aria-invalid={ostalos < 0} placeholder={placeholder} onChange={e => onChange(e.target.value)}
          className="block w-full resize-none rounded-xl border border-brand-border bg-white px-4 pt-3 pb-12 text-[16px] leading-6 text-brand-text placeholder:text-[#8A8175] focus:outline-none focus:ring-2 focus:ring-brand-accent" />
        {ostalos <= 40 && <span className={`absolute left-4 bottom-4 text-[13px] leading-5 tabular-nums ${ostalos < 0 ? 'font-semibold text-brand-text' : 'text-brand-muted'}`}>{ostalos < 0 ? T.lishnie(-ostalos) : T.ostalos(ostalos)}</span>}
        <div className="absolute right-3 bottom-3"><VoiceButton rec={rec} /></div>
      </div>
      {/* в покое строка статуса держала бы пустоту под каждым полем */}
      {rec.state !== 'idle' && <VoiceStatus rec={rec} />}
    </div>
  )
}

// в истории осталось имя, а кто это, непонятно: просим вписать самой. Словарь имен большой, грузим отдельно и не на каждую букву
function Imena({ tekst }: { tekst: string }) {
  const [imena, setImena] = useState<string[]>([])
  useEffect(() => {
    let on = true
    const t = setTimeout(() => { import('@/lib/generation/zh13/blizkie').then(m => { if (on) setImena(m.imenaOstalis(tekst)) }).catch(() => {}) }, 600)
    return () => { on = false; clearTimeout(t) }
  }, [tekst])
  return imena.length ? <p role="status" className="text-[14px] leading-5 text-brand-text">{T.imena(imena)}</p> : null
}

export default function OTebe({ userId, start, s }: { userId: string; start: OTebeStart; s: Shagi }) {
  const router = useRouter()
  const { typing } = useDashboardMe() // поле в фокусе: нижнее меню уехало, панель встает к самому низу
  const [open, setOpen] = useState<Ryad | null>(null)
  const [f, setF] = useState<OTebeStart>(() => ({ ...start, stories: start.stories.map(sNomerom) }))
  const [saved, setSaved] = useState(() => snimok(start))
  const [saving, setSaving] = useState(false)
  const [itog, setItog] = useState<'ok' | 'err' | null>(null)
  const [sterto, setSterto] = useState<{ st: Story; i: number } | null>(null)
  const [zapas, setZapas] = useState('') // что стоит в подписи, пока своей строки нет: «Я Анна, психолог.»
  const set = (p: Partial<OTebeStart>) => { setF(x => ({ ...x, ...p })); setItog(i => (i === 'ok' ? null : i)) }
  const dirty = useMemo(() => snimok(f) !== saved, [f, saved])

  // пришли из подписи под текстом (#o-tebe): сразу строка о тебе
  const sekciya = useRef<HTMLElement>(null)
  useEffect(() => {
    if (window.location.hash !== '#o-tebe' || !start.novye) return
    setOpen('stroka')
    sekciya.current?.scrollIntoView({ block: 'start' })
  }, [start.novye])

  useEffect(() => {
    if (open !== 'stroka' || zapas) return
    let on = true
    import('@/lib/generation/zh13/predstavlenie').then(m => { const i = m.imyaDlyaPodpisi(start.imya); if (on && i) setZapas(`Я ${i}, психолог.`) }).catch(() => {})
    return () => { on = false }
  }, [open, zapas, start.imya])

  // несохраненное: браузер спросит перед уходом со страницы
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])
  useEffect(() => { if (itog !== 'ok') return; const t = setTimeout(() => setItog(i => (i === 'ok' ? null : i)), 2000); return () => clearTimeout(t) }, [itog])
  useEffect(() => { if (!sterto) return; const t = setTimeout(() => setSterto(null), 6000); return () => clearTimeout(t) }, [sterto])

  // предел держит и база: длинное не сохранится, говорим заранее
  const dlinno = f.novye ? (f.stroka.trim().length > STROKA_MAX ? T.stroka : f.neBeru.trim().length > NE_BERU_MAX ? T.neBeru : '') : ''
  const sohranit = async (): Promise<boolean> => {
    if (dlinno) return false
    const chto = f
    setSaving(true); setItog(null)
    const { error } = await supabase.from('onboarding_profiles').update({
      disclosure: chto.disclosure,
      story_bank: zhivye(chto.stories),
      ...(chto.novye ? { o_sebe_stroka: chto.stroka.trim() || null, o_sebe_net: chto.strokaNet, ne_beru: chto.neBeru.trim() || null } : {}),
    }).eq('user_id', userId)
    setSaving(false)
    if (error) { console.warn('golos o tebe:', error.code || 'save'); setItog('err'); return false }
    const bylo = JSON.parse(saved)
    ;([['skolko', 0], ['stroka', 1], ['stroka_net', 2], ['ne_beru', 3], ['istorii', 4]] as const).forEach(([pole, i]) => {
      if (JSON.stringify(bylo[i]) !== JSON.stringify(JSON.parse(snimok(chto))[i])) track('o_tebe_sohr', { pole })
    })
    setSaved(snimok(chto))
    setItog('ok')
    return true
  }

  // история уходит в «Написать» своей мыслью: текст выходит только из нее. Имена близких убираем до экрана, чтобы было видно, что уйдет
  const napisat = async (st: Story) => {
    if (dirty && !(await sohranit())) return
    const tekst = await import('@/lib/generation/zh13/blizkie').then(m => m.bezImenBlizkih(st.text.trim())).catch(() => null)
    if (tekst === null) { setItog('err'); return }
    track('o_tebe_tekst', { klient: pohozheNaKlienta(tekst) })
    router.push(makeHref({ mysl: tekst, fkod: start.video ? 'istoriya' : 'p_istoriya' }))
  }

  const izmenit = (i: number, p: Partial<Story>) => set({ stories: f.stories.map((x, j) => (j === i ? { ...x, ...p } : x)) })
  const steret = (i: number) => { const st = f.stories[i]; set({ stories: f.stories.filter((_, j) => j !== i) }); setSterto(st.text.trim() ? { st, i } : null) }
  const vernut = () => { if (!sterto) return; const st = [...f.stories]; st.splice(sterto.i, 0, sterto.st); set({ stories: st }); setSterto(null) }

  const stupen: Disclosure = f.disclosure ?? 2 // пока не выбрано, генератор ведет себя как «Только про работу»
  // почему история сейчас не попадет в тексты
  const neIdet = (st: Story): string => st.level === 'practice' ? T.staraya
    : stupen === 3 ? T.neIdetNichego : stupen === 2 && st.level === 'personal' ? T.neIdetLichnoe : ''
  const nIst = zhivye(f.stories).length
  const pokazatPanel = dirty || itog !== null

  const ryad = (id: Ryad, zag: string, status: string, telo: React.ReactNode) => (
    <div key={id}>
      <RowHead id={`o-${id}`} open={open === id} onToggle={() => setOpen(o => (o === id ? null : id))} title={zag} status={status || T.pusto} done={!!status} />
      {open === id && <div id={`o-${id}-b`} role="region" aria-labelledby={`o-${id}-h`} className="pb-5">{telo}</div>}
    </div>
  )

  return (
    <section ref={sekciya} id="o-tebe" aria-labelledby="golos-d-h" className="scroll-mt-16 lg:scroll-mt-6">
      <h2 id="golos-d-h" className={`${H2} px-1`}>{T.zag}</h2>
      <p className={`mt-1 px-1 ${HINT}`}>{T.podzag}</p>
      <div className={`mt-3 ${CARD} px-5 sm:px-6 divide-y divide-brand-border`}>
        {ryad('skolko', T.skolko, T.disclosure.find(d => d.v === f.disclosure)?.label || '', (
          <div className="space-y-2" role="group" aria-labelledby="o-skolko-h">
            {T.disclosure.map(d => {
              const on = f.disclosure === d.v
              return (
                <button key={d.v} type="button" aria-pressed={on} onClick={() => set({ disclosure: d.v })}
                  className={`w-full text-left px-4 py-3 rounded-xl border transition-colors cursor-pointer ${FOCUS} ${on ? 'border-brand-text bg-brand-soft' : 'border-brand-border bg-white hover:border-brand-text'}`}>
                  <span className="flex items-center gap-1.5 text-[15px] font-semibold text-brand-text">{on && <Check className="w-4 h-4 text-brand-accent shrink-0" aria-hidden="true" />}{d.label}</span>
                  <span className="block mt-0.5 text-[14px] leading-5 text-brand-muted">{d.hint}</span>
                </button>
              )
            })}
          </div>
        ))}

        {f.novye && ryad('stroka', T.stroka, f.strokaNet ? T.strokaNet : f.stroka.trim() ? T.est : '', (
          <div className="space-y-3">
            <p className={HINT}>{T.strokaHint}</p>
            <Choice value={f.strokaNet ? 'net' : 'da'} options={T.strokaVybor} label={T.stroka} onChange={v => set({ strokaNet: v === 'net' })} />
            {!f.strokaNet && <>
              <Pole id="o-stroka-pole" label={T.stroka} value={f.stroka} max={STROKA_MAX} rows={2} placeholder={T.strokaPrimer} onChange={v => set({ stroka: vStroku(v) })} />
              {zovet(f.stroka) ? <p className={HINT}>{T.strokaZovet}</p> : !f.stroka.trim() && zapas ? <p className={HINT}>{T.strokaPoka(zapas)}</p> : null}
            </>}
          </div>
        ))}

        {f.novye && ryad('neberu', T.neBeru, f.neBeru.trim() ? T.est : '', (
          <div className="space-y-3">
            <p className={HINT}>{T.neBeruHint}</p>
            <Pole id="o-neberu-pole" label={T.neBeru} value={f.neBeru} max={NE_BERU_MAX} rows={2} placeholder={T.neBeruPrimer} onChange={v => set({ neBeru: vStroku(v) })} />
          </div>
        ))}

        {ryad('istorii', T.istorii, nIst ? T.istoriy(nIst) : '', (
          <div className="space-y-3">
            <p className={HINT}>{T.istoriiHint}</p>
            {f.stories.map((st, i) => {
              const pochemu = neIdet(st), est = !!st.text.trim()
              return (
                <div key={st.id} className="rounded-2xl border border-brand-border bg-brand-bg/50 p-3 space-y-2.5">
                  <Pole id={`o-istoriya-${i}`} label={T.istoriyaN(i + 1)} value={st.text} max={ISTORIYA_MAX} rows={4} placeholder={T.istoriyaPrimer} onChange={v => izmenit(i, { text: v })} />
                  <Choice value={st.level} options={T.urovni} label={T.oChem} onChange={v => izmenit(i, { level: v })} />
                  {est && pohozheNaKlienta(st.text) && st.level !== 'practice' && <p role="status" className="text-[14px] leading-5 text-brand-text">{T.klient}</p>}
                  <Imena tekst={st.text} />
                  {est && pochemu && <p className={HINT}>{pochemu}</p>}
                  <div className="flex items-center justify-between gap-2">
                    {est && st.level !== 'practice' ? <button type="button" disabled={saving} onClick={() => napisat(st)} className={`-ml-2 ${BTN_T}`}>{T.napisat}</button> : <span />}
                    <button type="button" aria-label={T.ubratIstoriyu} onClick={() => steret(i)}
                      className={`shrink-0 w-11 h-11 inline-flex items-center justify-center rounded-xl text-brand-muted hover:text-brand-text hover:bg-brand-soft-2 cursor-pointer ${FOCUS}`}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )
            })}
            {sterto && <p role="status" className="flex items-center gap-2 text-[14px] text-brand-text">{T.sterto}<button type="button" onClick={vernut} className={`min-h-11 px-2 font-semibold text-brand-accent cursor-pointer rounded-xl ${FOCUS}`}>{T.vernut}</button></p>}
            <button type="button" onClick={() => set({ stories: [...f.stories, sNomerom({ text: '', level: stupen === 1 ? 'personal' : 'work' })] })} className={`${f.stories.length ? `-ml-2 ${BTN_T}` : `${BTN_S} w-full sm:w-auto`}`}>
              <Plus className="w-4 h-4" aria-hidden="true" />{f.stories.length ? T.eshcheIstoriya : T.dobavitIstoriyu}
            </button>
          </div>
        ))}

        {ryad('frazy', GOLOS_T.g.povtor.zag, s.sdelano.includes('povtor') ? T.est : '', (
          <>
            <p className={`mb-3 ${HINT}`}>{GOLOS_T.g.povtor.dast}</p>
            <ShagBody id="povtor" s={s} glavnaya={false} />
          </>
        ))}
      </div>

      {pokazatPanel && (
        <div className={`sticky z-20 bottom-0 ${typing ? '' : 'max-lg:bottom-[calc(56px+env(safe-area-inset-bottom))]'} mt-3 -mx-4 sm:mx-0 px-4 sm:px-0 py-2.5 bg-brand-bg/95 backdrop-blur max-sm:border-t max-sm:border-brand-border`}>
          <p role="status" aria-live="polite" className="empty:hidden mb-2 text-[14px] leading-5 text-brand-text font-medium">{itog === 'err' ? T.oshibka : dlinno ? T.dlinno(dlinno) : ''}</p>
          <button type="button" onClick={() => void sohranit()} disabled={saving || !dirty || !!dlinno} className={`${dirty ? BTN_P : BTN_S} w-full sm:w-auto`}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : itog === 'ok' && !dirty ? <Check className="w-4 h-4 text-brand-accent" aria-hidden="true" /> : null}
            {saving ? T.sohranyaetsya : itog === 'ok' && !dirty ? T.sohraneno : T.sohranit}
          </button>
        </div>
      )}
    </section>
  )
}
