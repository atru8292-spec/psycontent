'use client'

// Блок Г экрана «Голос»: еще способы показать голос, одна карточка со строками, раскрывается одна строка.
// Разбор Instagram (переход сразу), Telegram-канал (POST /api/voice-import), свои посты (POST /api/voice-core
// с samples), шаги лесенки, которые сейчас не в блоке Б, и «Что ты чаще всего повторяешь клиентам» (по решению
// Арины 09.12 только тут, не в лесенке). Ошибки под кнопкой своей строки.

import { useState } from 'react'
import Link from 'next/link'
import { Check, ChevronRight, Loader2, Plus, Trash2 } from 'lucide-react'
import { BTN_S, BTN_T } from '@/components/make/zh13/knopki'
import { track } from '@/lib/track'
import { GOLOS_T, importErrorText } from '@/lib/golos-teksty'
import { CARD, FIELD, FOCUS, H2, NOTE, RowHead } from './ui'
import { LESENKA, ShagBody, type ShagId, type Shagi } from './Shagi'
import type { Heard, Insta } from './tipy'

const T = GOLOS_T.g
const MAX_TEXTS = 3

type Itog = { kind: 'ok' | 'err'; text: string } | null

export default function EshcheSposoby({ s, insta, heard, onPereSobrano }: {
  s: Shagi
  insta: Insta | null
  heard: Heard | null
  onPereSobrano: () => void   // Telegram и посты пересобрали голос сразу: обновить блок А
}) {
  const [open, setOpen] = useState<string | null>(null)
  const toggle = (id: string) => setOpen(o => (o === id ? null : id))

  // Telegram
  const [tg, setTg] = useState<string | null>(null) // null: не трогали, в поле канал из голоса
  const tgVal = tg ?? heard?.tgChannel ?? ''
  const [tgBusy, setTgBusy] = useState(false)
  const [tgItog, setTgItog] = useState<Itog>(null)
  const [tgProchitan, setTgProchitan] = useState(false)
  const prochitan = tgProchitan || !!heard?.tgChannel
  const importTg = async () => {
    const url = tgVal.trim()
    if (!url) return
    setTgBusy(true); setTgItog(null)
    try {
      const r = await fetch('/api/voice-import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setTgItog({ kind: 'err', text: importErrorText(r.status, d?.error) }); return }
      track('golos_dal', { sposob: 'tg', place: 'spisok' })
      setTgProchitan(true)
      setTgItog({ kind: 'ok', text: d?.needMoreSamples ? T.gotovoMalo : T.gotovo })
      onPereSobrano()
    } catch {
      setTgItog({ kind: 'err', text: T.net })
    } finally {
      setTgBusy(false)
    }
  }

  // свои посты
  const [texts, setTexts] = useState<string[]>([''])
  const [postyBusy, setPostyBusy] = useState(false)
  const [postyItog, setPostyItog] = useState<Itog>(null)
  const [postyProchitany, setPostyProchitany] = useState(false)
  const filled = texts.filter(t => t.trim().length >= 60).length
  const poslushat = async () => {
    setPostyBusy(true); setPostyItog(null)
    try {
      const r = await fetch('/api/voice-core', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ samples: texts.filter(t => t.trim()) }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setPostyItog({ kind: 'err', text: typeof d?.error === 'string' && d.error.startsWith('Пока нет') ? T.posty.pusto : T.posty.sboy }); return }
      track('golos_dal', { sposob: 'posty', place: 'spisok' })
      setTexts([''])
      setPostyProchitany(true)
      setPostyItog({ kind: 'ok', text: d?.needMoreSamples ? T.gotovoMalo : T.gotovo })
      onPereSobrano()
    } catch {
      setPostyItog({ kind: 'err', text: T.net })
    } finally {
      setPostyBusy(false)
    }
  }

  const shagiVSpiske: ShagId[] = [...LESENKA.filter(id => id !== s.tekushiy), 'povtor']
  const instaStatus = !insta?.vklyuchen ? '' : insta.uchten ? T.insta.uchten : insta.idet && !insta.gotov ? T.insta.idet : insta.gotov ? T.insta.gotov : T.insta.net

  return (
    <section aria-labelledby="golos-g-h">
      <h2 id="golos-g-h" className={`${H2} px-1`}>{T.zag}</h2>
      <p className="mt-1 px-1 text-[14px] leading-5 text-brand-muted">{T.podzag}</p>
      <div className={`mt-3 ${CARD} px-5 sm:px-6 divide-y divide-brand-border`}>
        {insta?.vklyuchen && (
          <Link href={insta.gotov ? '/dashboard/razbor' : '/onboarding/blog'}
            onClick={() => { if (!insta.gotov && !insta.idet) track('golos_dal', { sposob: 'insta', place: 'spisok' }) }}
            className={`flex items-start gap-3 py-4 ${FOCUS}`}>
            <span className="flex-1 min-w-0">
              <span className="block text-[16px] leading-6 font-semibold text-brand-text">{T.insta.zag}</span>
              {instaStatus && <span className={`mt-0.5 inline-flex items-center gap-1 text-[13px] leading-5 ${insta.uchten ? 'text-brand-text font-medium' : 'text-brand-muted'}`}>
                {insta.uchten && <Check className="w-3.5 h-3.5 text-brand-accent" aria-hidden="true" />}{instaStatus}</span>}
              <span className="block mt-0.5 text-[14px] leading-5 text-brand-muted">{T.insta.dast}</span>
            </span>
            <ChevronRight aria-hidden="true" className="shrink-0 mt-0.5 w-5 h-5 text-brand-muted" />
          </Link>
        )}

        <div>
          <RowHead id="g-tg" open={open === 'tg'} onToggle={() => toggle('tg')} title={T.tg.zag} sub={T.tg.dast}
            status={prochitan ? T.tg.prochitan : undefined} done={prochitan} />
          {open === 'tg' && (
            <div id="g-tg-b" role="region" aria-labelledby="g-tg-h" className="pb-5">
              <label htmlFor="g-tg-url" className="sr-only">{T.tg.metka}</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input id="g-tg-url" value={tgVal} onChange={e => setTg(e.target.value)} placeholder={T.tg.placeholder} inputMode="url" autoCapitalize="off" autoCorrect="off" className={`${FIELD} min-w-0`} />
                <button type="button" disabled={!tgVal.trim() || tgBusy} onClick={importTg} className={`${BTN_S} w-full sm:w-auto shrink-0`}>
                  {tgBusy ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />{T.tg.chitaetsya}</> : prochitan ? T.tg.prochitatZanovo : T.tg.prochitat}
                </button>
              </div>
              <ItogLine itog={tgItog} />
            </div>
          )}
        </div>

        <div>
          <RowHead id="g-posty" open={open === 'posty'} onToggle={() => toggle('posty')} title={T.posty.zag} sub={T.posty.dast}
            status={postyProchitany ? T.posty.prochitany : undefined} done={postyProchitany} />
          {open === 'posty' && (
            <div id="g-posty-b" role="region" aria-labelledby="g-posty-h" className="pb-5 space-y-3">
              {texts.map((t, i) => (
                <div key={i} className="relative">
                  <label htmlFor={`g-post-${i}`} className="sr-only">{T.posty.post(i + 1)}</label>
                  <textarea id={`g-post-${i}`} value={t} rows={5} placeholder={T.posty.post(i + 1)}
                    onChange={e => setTexts(texts.map((x, j) => (j === i ? e.target.value : x)))}
                    className={`${FIELD} resize-y ${texts.length > 1 ? 'pr-12' : ''}`} />
                  {texts.length > 1 && (
                    <button type="button" aria-label={T.posty.ubrat} onClick={() => setTexts(texts.filter((_, j) => j !== i))}
                      className={`absolute top-1 right-1 w-11 h-11 inline-flex items-center justify-center rounded-xl text-brand-muted hover:text-brand-text hover:bg-brand-soft-2 cursor-pointer ${FOCUS}`}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              <div className="flex flex-col sm:flex-row gap-2">
                <button type="button" onClick={poslushat} disabled={postyBusy || filled === 0} className={`${BTN_S} w-full sm:w-auto`}>
                  {postyBusy ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />{T.posty.chitaetsya}</> : T.posty.poslushat}
                </button>
                {texts.length < MAX_TEXTS && (
                  <button type="button" onClick={() => setTexts([...texts, ''])} className={`${BTN_T} w-full sm:w-auto`}>
                    <Plus className="w-4 h-4" aria-hidden="true" />{T.posty.eshche}
                  </button>
                )}
              </div>
              <ItogLine itog={postyItog} />
            </div>
          )}
        </div>

        {shagiVSpiske.map(id => {
          const done = s.sdelano.includes(id)
          const shag = id === 'povtor' ? { zag: T.povtor.zag, dast: T.povtor.dast, vopros: '' } : GOLOS_T.b.shagi[id]
          return (
            <div key={id}>
              <RowHead id={`g-${id}`} open={open === id} onToggle={() => toggle(id)} title={shag.zag} sub={shag.dast}
                status={done ? GOLOS_T.b.sdelano : undefined} done={done} />
              {open === id && (
                <div id={`g-${id}-b`} role="region" aria-labelledby={`g-${id}-h`} className="pb-5">
                  {shag.vopros && <p className="mb-3 text-[15px] leading-6 text-brand-text">{shag.vopros}</p>}
                  <ShagBody id={id} s={s} glavnaya={false} />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function ItogLine({ itog }: { itog: Itog }) {
  return (
    <p role="status" aria-live="polite" className={`mt-2 min-h-5 ${itog?.kind === 'err' ? 'text-[14px] leading-5 text-brand-text font-medium' : NOTE}`}>
      {itog?.text || ''}
    </p>
  )
}
