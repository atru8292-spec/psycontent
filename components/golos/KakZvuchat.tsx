'use client'

// Блок «Ты пишешь так» экрана «Голос»: описание речи (GET /api/voice-core), словечки, «Что поменялось» и «Похоже на тебя?»
// (поправка уходит в /api/voice-core/feedback). Показывается, только когда описание есть или собирается (16.12).

import { useState } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { GOLOS_T } from '@/lib/golos-teksty'
import { CARD, FIELD, FOCUS, H2, NOTE } from './ui'
import type { Heard, Insta, Sostoyanie } from './tipy'

const T = GOLOS_T.a
const PILL = `min-h-11 px-4 rounded-full border text-[15px] text-brand-text hover:border-brand-text cursor-pointer ${FOCUS}`
const PILL_OFF = `${PILL} border-brand-border bg-white font-medium`
const BTN_S = `min-h-11 px-4 rounded-xl border border-brand-border bg-brand-card text-[15px] font-semibold text-brand-text hover:bg-brand-soft-2 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS}`


export default function KakZvuchat({ heard, heardErr, onReload, sostoyanie, flash, insta }: {
  heard: Heard | null
  heardErr: boolean
  onReload: () => void
  sostoyanie: Sostoyanie
  flash: boolean       // описание только что обновилось: рамка «Что поменялось» на 2 секунды
  insta: Insta | null  // null: /api/skan не ответил, строк Instagram нет
}) {
  const [celikom, setCelikom] = useState(false)
  const [verdict, setVerdict] = useState<'ok' | 'fix' | 'sent' | null>(null)
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [err, setErr] = useState(false)

  const summary = heard?.summary || ''
  const instaUchten = !!insta?.vklyuchen && insta.uchten
  const instaIdet = !!insta?.vklyuchen && insta.idet && !insta.gotov
  const sobiraetsya = sostoyanie === 'sobiraetsya' || sostoyanie === 'sobiraetsyaInsta'

  const otpravit = async (ok: boolean) => {
    setErr(false)
    if (ok) setVerdict('ok')
    else setSending(true)
    let good = false
    try {
      const r = await fetch('/api/voice-core/feedback', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok, note: ok ? '' : note.trim() }),
      })
      good = r.ok
    } catch { good = false }
    setSending(false)
    if (!good) { setErr(true); if (ok) setVerdict(null); return }
    if (!ok) { setVerdict('sent'); setNote('') }
  }

  const dlinnyy = summary.length > 260

  return (
    <section id="golos-a" aria-labelledby="golos-a-h" className={`${CARD} p-5 sm:p-6 scroll-mt-20`}>
      <h2 id="golos-a-h" className={H2}>{T.zag}</h2>

      {/* описание или правда о том, почему его нет */}
      <div className="mt-3" aria-live="polite">
        {sobiraetsya && (
          <p className={`${NOTE} inline-flex items-center gap-2`}><Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none text-brand-accent" aria-hidden="true" />
            {sostoyanie === 'sobiraetsyaInsta' ? T.sobiraetsyaInsta : T.sobiraetsya}</p>
        )}
        {sostoyanie === 'neObnovilos' && <p className={NOTE}>{T.neObnovilos}</p>}
        {heardErr && !sobiraetsya && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className={NOTE}>{T.oshibka}</p>
            <button type="button" onClick={onReload} className={BTN_S}>{T.obnovitOpisanie}</button>
          </div>
        )}
        {summary ? (
          <div className={sobiraetsya || sostoyanie === 'neObnovilos' ? 'mt-3' : ''}>
            <p className={`text-[16px] leading-6 text-brand-text whitespace-pre-wrap ${dlinnyy && !celikom ? 'max-lg:line-clamp-5' : ''}`}>{summary}</p>
            {dlinnyy && (
              <button type="button" onClick={() => setCelikom(v => !v)} aria-expanded={celikom}
                className={`lg:hidden mt-1 -ml-2 px-2 min-h-11 rounded-xl text-[15px] font-semibold text-brand-accent hover:bg-brand-soft-2 cursor-pointer ${FOCUS}`}>
                {celikom ? T.svernut : T.chitatTselikom}
              </button>
            )}
            {(heard?.samplesCount || 0) < 2 && <p className="mt-2 text-[14px] leading-5 text-brand-muted">{T.malo}</p>}
          </div>
        ) : !heardErr && !sobiraetsya ? (
          <>
            <p className="text-[15px] leading-6 text-brand-text-secondary">{instaUchten ? T.pustoInsta : T.pusto}</p>
            {instaIdet && <p className="mt-2 text-[15px] leading-6 text-brand-text-secondary">{T.instaIdetPusto}</p>}
          </>
        ) : null}
      </div>

      {heard && heard.signatures.length > 0 && (
        <div className="mt-4">
          <p className="text-[14px] font-semibold text-brand-text">{T.slovechki}</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {heard.signatures.map(s => <li key={s} className="rounded-full border border-brand-border bg-brand-bg px-3 py-1 text-[14px] leading-5 text-brand-text">{s}</li>)}
          </ul>
        </div>
      )}

      {heard?.changeLine && (!heard.updatedAt || Date.now() - Date.parse(heard.updatedAt) < 7 * 86400000) && (
        <div className={`mt-4 rounded-2xl bg-brand-soft-2 border px-4 py-3 transition-colors duration-500 motion-reduce:transition-none ${flash ? 'border-brand-text' : 'border-brand-border-soft'}`}>
          <p className="text-[14px] font-semibold text-brand-text">{T.chtoPomenyalos}</p>
          <p className="mt-0.5 text-[15px] leading-6 text-brand-text">{heard.changeLine}</p>
        </div>
      )}

      {summary && (
        <div className="mt-4 pt-4 border-t border-brand-border">
          {verdict === 'ok' ? (
            <p role="status" className="min-h-11 flex items-center gap-2 text-[15px] text-brand-text"><Check className="w-5 h-5 text-brand-accent shrink-0" aria-hidden="true" />{T.pohozheOk}</p>
          ) : verdict === 'sent' ? (
            <p role="status" className="min-h-11 flex items-center gap-2 text-[15px] text-brand-text"><Check className="w-5 h-5 text-brand-accent shrink-0" aria-hidden="true" />{T.popravkaPrinyata}</p>
          ) : (
            <div className="lg:flex lg:items-center lg:gap-4">
              <p className="text-[15px] font-semibold text-brand-text shrink-0">{T.pohozhe}</p>
              <div className="mt-2 lg:mt-0 flex flex-wrap gap-2">
                <button type="button" onClick={() => otpravit(true)} className={PILL_OFF}>{T.daPohozhe}</button>
                <button type="button" onClick={() => { setErr(false); setVerdict(verdict === 'fix' ? null : 'fix') }} aria-expanded={verdict === 'fix'}
                  className={verdict === 'fix' ? `${PILL} bg-brand-soft border-brand-text font-semibold` : PILL_OFF}>{T.neSovsem}</button>
              </div>
            </div>
          )}
          {verdict === 'fix' && (
            <div className="mt-3 space-y-2">
              <label htmlFor="golos-popravka" className="sr-only">{T.popravkaMetka}</label>
              <textarea id="golos-popravka" value={note} onChange={e => setNote(e.target.value)} rows={3} placeholder={T.popravkaPlaceholder} className={`${FIELD} resize-y`} />
              <button type="button" disabled={!note.trim() || sending} onClick={() => otpravit(false)} className={`${BTN_S} w-full sm:w-auto`}>
                {sending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}{T.otpravitPopravku}
              </button>
            </div>
          )}
          {err && <p role="status" className="mt-2 text-[14px] text-brand-text font-medium">{T.neOtpravilos}</p>}
        </div>
      )}
    </section>
  )
}
