'use client'

// Блок «О тебе» экрана «Голос»: истории и что о себе можно (сохранение кнопкой, липкая над нижним меню при несохраненном) и
// «Фразы, которые ты повторяешь клиентам» (16.12 переехали сюда). Колонки те же: disclosure, story_bank, position_text,
// character_text. Как записаться, живет в «Профиле в Instagram» (/dashboard/osnova/profil), отсюда строку убрали.

import { useEffect, useMemo, useState } from 'react'
import { Check, Loader2, Plus, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import VoiceTextarea from '@/components/VoiceTextarea'
import { BTN_S, BTN_T } from '@/components/make/zh13/knopki'
import { GOLOS_T } from '@/lib/golos-teksty'
import { useDashboardMe } from '@/lib/dashboard-me'
import { CARD, Choice, FIELD, FOCUS, H2, HINT, LABEL, RowHead } from './ui'
import { ShagBody, type Shagi } from './Shagi'

const T = GOLOS_T.d
type Story = { text: string; level: 'personal' | 'work' | 'practice' }
type Disclosure = 1 | 2 | 3
export type FaktyStart = {
  disclosure: Disclosure | null
  stories: Story[]
  position: string
  character: string
}

// Звездочки в мате и кодовое слово: колонки onboarding_profiles.mat_zvezdy и kodovoe_slovo, до миграции в habits.
// Кодовое слово на экране больше не правится (решение Арины 09.12, запись ведет в «Профиль в Instagram»), читаем только звездочки.
const asObj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {})

// чтение: колонка, иначе habits
export function readExtra(p: Record<string, any>): { kod: string; zvezdy: boolean | null } {
  const h = asObj(p.habits)
  const kod = typeof p.kodovoe_slovo === 'string' && p.kodovoe_slovo ? p.kodovoe_slovo : typeof h.kodovoe_slovo === 'string' ? h.kodovoe_slovo : ''
  const zvezdy = typeof p.mat_zvezdy === 'boolean' ? p.mat_zvezdy : typeof h.mat_zvezdy === 'boolean' ? h.mat_zvezdy : null
  return { kod, zvezdy }
}

const snimok = (f: FaktyStart) => JSON.stringify({
  d: f.disclosure, s: f.stories.filter(s => s.text.trim()).map(s => [s.text.trim(), s.level]),
  p: f.position.trim(), c: f.character.trim(),
})

export default function Fakty({ userId, start, s }: { userId: string; start: FaktyStart; s: Shagi }) {
  const [open, setOpen] = useState<'o' | 'z' | null>(null)
  const { typing } = useDashboardMe() // поле в фокусе: нижнее меню уехало, панель встает к самому низу
  const [f, setF] = useState<FaktyStart>(start)
  const [saved, setSaved] = useState(() => snimok(start))
  const [saving, setSaving] = useState(false)
  const [itog, setItog] = useState<'ok' | 'err' | null>(null)
  const set = <K extends keyof FaktyStart>(k: K, v: FaktyStart[K]) => { setF(x => ({ ...x, [k]: v })); setItog(i => (i === 'ok' ? null : i)) }

  const dirty = useMemo(() => snimok(f) !== saved, [f, saved])

  // несохраненное в Д: браузер спросит перед уходом со страницы
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const sohranit = async () => {
    setSaving(true); setItog(null)
    const { error } = await supabase.from('onboarding_profiles').update({
      disclosure: f.disclosure,
      position_text: f.position.trim() || null,
      character_text: f.character.trim() || null,
      story_bank: f.stories.filter(s => s.text.trim()).map(s => ({ text: s.text.trim(), level: s.level })),
    }).eq('user_id', userId)
    setSaving(false)
    if (error) { console.warn('golos fakty:', error.code || 'save'); setItog('err'); return }
    setSaved(snimok(f))
    setItog('ok')
  }

  const nIst = f.stories.filter(s => s.text.trim()).length
  const discl = T.disclosure.find(d => d.v === f.disclosure)
  const oSebeStatus = [discl?.label, nIst ? T.istoriy(nIst) : ''].filter(Boolean).join(' · ')
    || (f.position.trim() || f.character.trim() ? T.zapolneno : T.neZapolneno)
  useEffect(() => { if (itog !== 'ok') return; const t = setTimeout(() => setItog(i => (i === 'ok' ? null : i)), 2000); return () => clearTimeout(t) }, [itog])
  const pokazatPanel = dirty || itog === 'ok' || itog === 'err'

  return (
    <section aria-labelledby="golos-d-h">
      <h2 id="golos-d-h" className={`${H2} px-1`}>{T.zag}</h2>
      <p className={`mt-1 px-1 ${HINT}`}>{T.podzag}</p>
      <div className={`mt-3 ${CARD} px-5 sm:px-6 divide-y divide-brand-border`}>
        <div>
          <RowHead id="d-o" open={open === 'o'} onToggle={() => setOpen(o => (o === 'o' ? null : 'o'))} title={T.oSebe}
            status={oSebeStatus} done={oSebeStatus !== T.neZapolneno} />
          {open === 'o' && (
            <div id="d-o-b" role="region" aria-labelledby="d-o-h" className="pb-5 space-y-6">
              <div>
                <p className={LABEL} id="d-skolko">{T.skolko}</p>
                <div className="mt-2.5 space-y-2" role="group" aria-labelledby="d-skolko">
                  {T.disclosure.map(d => {
                    const on = f.disclosure === d.v
                    return (
                      <button key={d.v} type="button" aria-pressed={on} onClick={() => set('disclosure', d.v)}
                        className={`w-full text-left px-4 py-3 rounded-xl border transition-colors cursor-pointer ${FOCUS} ${on ? 'border-brand-text bg-brand-soft' : 'border-brand-border bg-white hover:border-brand-text'}`}>
                        <span className="flex items-center gap-1.5 text-[15px] font-semibold text-brand-text">{on && <Check className="w-4 h-4 text-brand-accent shrink-0" aria-hidden="true" />}{d.label}</span>
                        <span className="block mt-0.5 text-[14px] leading-5 text-brand-muted">{d.hint}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <p className={LABEL}>{T.sporish}</p>
                <div className="mt-2"><VoiceTextarea value={f.position} onChange={v => set('position', v)} minHeight={90} placeholder={T.sporishPlaceholder} /></div>
              </div>

              <div>
                <p className={LABEL}>{T.istorii}</p>
                <p className={`mt-0.5 ${HINT}`}>{T.istoriiHint}</p>
                <div className="mt-3 space-y-3">
                  {f.stories.map((st, i) => (
                    <div key={i} className="rounded-2xl border border-brand-border bg-brand-bg/50 p-3 space-y-2">
                      {/* без микрофона (09.12): диктовка уходит в образцы голоса, а истории из практики бывают о клиентах */}
                      <textarea value={st.text} onChange={e => set('stories', f.stories.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} rows={4} placeholder={T.istoriyaPlaceholder} aria-label={`${T.istorii}: ${i + 1}`}
                        className="block w-full min-h-[90px] resize-y px-3 py-2.5 rounded-xl border border-brand-border bg-white text-[16px] leading-relaxed text-brand-text placeholder:text-[#A39A8C] focus:outline-none focus:ring-2 focus:ring-brand-accent" />
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Choice value={st.level} options={T.urovni} label={T.istorii} onChange={v => set('stories', f.stories.map((x, j) => (j === i ? { ...x, level: v } : x)))} />
                          {st.level !== 'personal' && st.level !== 'work' && <p className={`mt-1 ${HINT}`}>{T.praktikaNeOSebe}</p>}
                        </div>
                        <button type="button" aria-label={T.ubratIstoriyu} onClick={() => set('stories', f.stories.filter((_, j) => j !== i))}
                          className={`shrink-0 w-11 h-11 inline-flex items-center justify-center rounded-xl text-brand-muted hover:text-brand-text hover:bg-brand-soft-2 cursor-pointer ${FOCUS}`}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <button type="button" onClick={() => set('stories', [...f.stories, { text: '', level: 'practice' }])} className={`-ml-2 ${BTN_T}`}>
                    <Plus className="w-4 h-4" aria-hidden="true" />{T.dobavitIstoriyu}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="d-personazh" className={LABEL}>{T.personazh}</label>
                <input id="d-personazh" value={f.character} onChange={e => set('character', e.target.value)} placeholder={T.personazhPlaceholder} className={`mt-2 ${FIELD}`} />
              </div>
            </div>
          )}
        </div>

        <div>
          <RowHead id="d-z" open={open === 'z'} onToggle={() => setOpen(o => (o === 'z' ? null : 'z'))} title={GOLOS_T.g.povtor.zag}
            status={s.sdelano.includes('povtor') ? GOLOS_T.b.sdelano : undefined} done={s.sdelano.includes('povtor')} />
          {open === 'z' && (
            <div id="d-z-b" role="region" aria-labelledby="d-z-h" className="pb-5">
              <p className="mb-3 text-[14px] leading-5 text-brand-muted">{GOLOS_T.g.povtor.dast}</p>
              <ShagBody id="povtor" s={s} glavnaya={false} />
            </div>
          )}
        </div>
      </div>

      {/* Сохранить: липко над нижним меню, пока есть несохраненное; итог под кнопкой */}
      {pokazatPanel && (
        <div className={`sticky z-20 bottom-0 ${typing ? '' : 'max-lg:bottom-[calc(56px+env(safe-area-inset-bottom))]'} mt-3 -mx-4 sm:mx-0 px-4 sm:px-0 py-2.5 bg-brand-bg/95 backdrop-blur max-sm:border-t max-sm:border-brand-border`}>
          <div className="flex items-center gap-3">
            <p role="status" aria-live="polite" className="flex-1 min-w-0 text-[14px] leading-5 text-brand-text font-medium">
              {itog === 'err' ? T.oshibka : ''}
            </p>
            <button type="button" onClick={sohranit} disabled={saving || !dirty}
              className={`${BTN_S} shrink-0 ${dirty ? 'border-brand-text' : ''}`}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : itog === 'ok' && !dirty ? <Check className="w-4 h-4 text-brand-accent" aria-hidden="true" /> : null}
              {saving ? T.sohranyaetsya : itog === 'ok' && !dirty ? T.sohraneno : T.sohranit}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
