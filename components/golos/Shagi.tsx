'use client'

// Минута голосом и «Фразы, которые ты повторяешь клиентам» на экране «Голос». Состояние живет в одном хуке useShagi на странице,
// чтобы запись и расшифровка не терялись, когда строку сворачивают. Лесенка «Следующий шаг» и «Скажи по-своему» убраны 16.12
// (упрощение экрана, выбор Арины). Сделанное помнится в localStorage psycont_golos_shagi_<uid> (только коды, без текстов).
//
// Запись голоса: VoiceSheet и useVoiceRecorder с purpose 'golos' без postId (как «Сказать своими словами» под
// текстом). /api/voice-transcribe сам пишет речь от 80 знаков (kind speech) и отвечает golos: ok (пересборка
// голоса пошла сразу), saved (сохранено, пересборку отсек предел), short (короче 250 знаков), copy (чтение текста).
// Второй POST speech после записи НЕ шлем (был баг: речь писалась дважды).
// Текстом: POST /api/voice-events action speech typed: true (порог 60).

import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import VoiceTextarea from '@/components/VoiceTextarea'
import VoiceSheet, { VOICE_MAX, VOICE_NEAR } from '@/components/make/VoiceSheet'
import { BTN_P, BTN_S, BTN_T } from '@/components/make/zh13/knopki'
import { useVoiceRecorder, type VoiceRecorder } from '@/lib/use-voice-recorder'
import { track } from '@/lib/track'
import { GOLOS_T } from '@/lib/golos-teksty'
import { FIELD, FOCUS, NOTE } from './ui'
import { postEvent } from './tipy'

const T = GOLOS_T.b
export type ShagId = 'rech' | 'povtor'
const VSE: ShagId[] = ['rech', 'povtor']
const REC_MIN = 80     // с этой длины сервер сохраняет расшифровку как речь
const TYPED_MIN = 60   // порог action speech на сервере

type Place = 'shag' | 'spisok'
// что сказать под шагом после записи (строки GOLOS_T.b)
type Itog = 'okNet' | 'okEst' | 'saved' | 'korotko' | 'malo' | 'copy' | 'tekstPozzhe' | null
const ITOG_TEXT: Record<Exclude<Itog, null>, string> = {
  okNet: T.okNet, okEst: T.okEst, saved: T.saved, korotko: T.korotko, malo: T.malo, copy: T.copy, tekstPozzhe: T.tekstPozzhe,
}

const key = (uid: string) => `psycont_golos_shagi_${uid}`
function readSaved(uid: string): ShagId[] {
  try {
    const v = JSON.parse(localStorage.getItem(key(uid)) || 'null')
    return Array.isArray(v?.d) ? v.d.filter((x: unknown): x is ShagId => VSE.includes(x as ShagId)) : []
  } catch { return [] }
}

export type Shagi = ReturnType<typeof useShagi>

// onZapisano: шаг что-то записал; loud = пересборка точно пошла, блок А пишет «собирается»;
// loud false: описание может обновиться позже, блок А тихо проверяет
export function useShagi({ uid, hasSummary, hasCore, onZapisano }: {
  uid: string | null
  hasSummary: boolean
  // описание голоса уже собиралось (voice_core_updated_at): тогда текстом пересборка ждет порога, «через минуту» не обещаем
  hasCore: boolean
  onZapisano: (loud: boolean) => void
}) {
  const [sdelano, setSdelano] = useState<ShagId[]>([])
  useEffect(() => {
    if (!uid) return
    setSdelano(readSaved(uid))
  }, [uid])
  const sdelanoRef = useRef(sdelano); sdelanoRef.current = sdelano
  const sdelat = (id: ShagId) => {
    const d = sdelanoRef.current
    if (d.includes(id)) return
    const next = [...d, id]
    setSdelano(next)
    if (uid) try { localStorage.setItem(key(uid), JSON.stringify({ d: next })) } catch {}
  }

  const onZapRef = useRef(onZapisano); onZapRef.current = onZapisano
  const hasSumRef = useRef(hasSummary); hasSumRef.current = hasSummary
  const hasCoreRef = useRef(hasCore); hasCoreRef.current = hasCore
  const dal = (sposob: ShagId, place: Place) => track('golos_dal', { sposob, place })
  // onResult записи создан один раз: свежие sdelat (с uid) берет через ref, иначе отметка «Сделано» терялась (ревью 09.12)
  const sdelatRef = useRef(sdelat); sdelatRef.current = sdelat

  // ---- речь ----
  const [rech, setRech] = useState('')            // все, что записалось за этот заход (голосом и текстом)
  const [rechSohr, setRechSohr] = useState(false)  // что-то из этого сервер сохранил
  const [rechItog, setRechItog] = useState<Itog>(null)
  const [rechTekstom, setRechTekstom] = useState(false)
  const [rechTyped, setRechTyped] = useState('')
  const [rechSaving, setRechSaving] = useState(false)
  const [rechErr, setRechErr] = useState(false)
  const [pokazatZapis, setPokazatZapis] = useState(false)
  const [sheet, setSheet] = useState(false)
  const placeRef = useRef<Place>('shag')
  const onResult = useCallback((d: any) => {
    const text = typeof d?.text === 'string' ? d.text.trim() : ''
    if (!text) return
    setRech(r => (r ? r + '\n\n' : '') + text)
    setRechErr(false)
    const place = placeRef.current
    if (d?.golos === 'copy') { setRechItog('copy'); return }
    if (text.length < REC_MIN) { setRechItog('malo'); return }
    // от 80 знаков сервер сохранил речь сам: тут только событие и итог
    setRechSohr(true)
    dal('rech', place)
    if (d?.golos === 'ok') {
      setRechItog(hasSumRef.current ? 'okEst' : 'okNet')
      onZapRef.current(true)
      sdelatRef.current('rech')
    } else if (d?.golos === 'saved') {
      setRechItog('saved')
      sdelatRef.current('rech')
    } else setRechItog('korotko')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const rec = useVoiceRecorder(() => {}, { maxSeconds: VOICE_MAX, nearSeconds: VOICE_NEAR, purpose: 'golos', onResult })
  const zapisat = (place: Place) => { placeRef.current = place; setRechTekstom(false); setRechErr(false); rec.reset(); setSheet(true) }
  const sohranitRechTekstom = async (place: Place) => {
    const text = rechTyped.trim()
    if (text.length < TYPED_MIN) return
    setRechSaving(true); setRechErr(false)
    const ok = await postEvent({ action: 'speech', text, typed: true })
    setRechSaving(false)
    if (!ok) { setRechErr(true); return }
    dal('rech', place)
    const loud = !hasCoreRef.current
    onZapRef.current(loud)
    setRech(r => (r ? r + '\n\n' : '') + text)
    setRechSohr(true)
    setRechTyped(''); setRechTekstom(false)
    setRechItog(loud ? 'okNet' : 'tekstPozzhe')
    sdelat('rech')
  }

  // ---- что повторяешь клиентам (блок «О тебе») ----
  const [povtor, setPovtor] = useState('')
  const [povtorSaved, setPovtorSaved] = useState(false)
  const [povtorErr, setPovtorErr] = useState(false)
  const [povtorSaving, setPovtorSaving] = useState(false)
  const sohranitPovtor = async (place: Place) => {
    const text = povtor.trim()
    if (!text) return
    setPovtorSaving(true); setPovtorErr(false)
    const ok = await postEvent({ action: 'repeat_phrases', text })
    setPovtorSaving(false)
    if (!ok) { setPovtorErr(true); return }
    dal('povtor', place)
    onZapRef.current(false)
    setPovtorSaved(true)
    sdelat('povtor')
  }

  const progress = (id: ShagId) => sdelano.includes(id) || (id === 'rech' ? rechSohr : povtorSaved)

  return {
    sdelano, progress,
    rech: { text: rech, itog: rechItog, tekstom: rechTekstom, setTekstom: setRechTekstom, typed: rechTyped, setTyped: setRechTyped, saving: rechSaving, err: rechErr, pokazat: pokazatZapis, setPokazat: setPokazatZapis, zapisat, sohranit: sohranitRechTekstom, rec, sheet, setSheet },
    povtor: { text: povtor, setText: setPovtor, saved: povtorSaved, err: povtorErr, saving: povtorSaving, sohranit: sohranitPovtor },
  }
}

// Тело строки (glavnaya: главная кнопка зеленая; на экране «Голос» все кнопки вторичные)
export function ShagBody({ id, s, glavnaya }: { id: ShagId; s: Shagi; glavnaya: boolean }) {
  const place: Place = glavnaya ? 'shag' : 'spisok'
  const MAIN = `${glavnaya ? BTN_P : BTN_S} w-full sm:w-auto`
  const SEC = `${glavnaya ? BTN_S : BTN_T} w-full sm:w-auto`

  if (id === 'rech') {
    const r = s.rech
    const idet = r.rec.state === 'transcribing'
    const len = r.typed.trim().length
    return (
      <div>
        {r.tekstom ? (
          <div className="space-y-2">
            <label htmlFor={`rech-${place}`} className="block text-[14px] font-semibold text-brand-text">{T.rechMetka}</label>
            <textarea id={`rech-${place}`} value={r.typed} onChange={e => r.setTyped(e.target.value)} rows={5} placeholder={T.rechPlaceholder} className={`${FIELD} resize-y`} />
            {len < TYPED_MIN && <p className="text-[13px] text-brand-muted">{T.rechMalo}</p>}
            <div className="flex flex-col sm:flex-row gap-2">
              <button type="button" disabled={len < TYPED_MIN || r.saving} onClick={() => r.sohranit(place)} className={MAIN}>
                {r.saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}{T.sohranit}
              </button>
              <button type="button" onClick={() => r.setTekstom(false)} className={`${BTN_T} w-full sm:w-auto`}>{T.otmena}</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row gap-2">
            <button type="button" onClick={() => r.zapisat(place)} disabled={idet} className={MAIN}>
              {r.itog === 'korotko' ? T.dobavitEshche : s.progress('rech') ? T.zapisatEshche : T.zapisat}
            </button>
            <button type="button" onClick={() => r.setTekstom(true)} disabled={idet} className={SEC}>{T.napisatTekstom}</button>
          </div>
        )}
        <RechStatus rec={r.rec} itog={r.itog} err={r.err} />
        {r.text && (
          <div className="mt-1">
            <button type="button" onClick={() => r.setPokazat(!r.pokazat)} aria-expanded={r.pokazat}
              className={`-ml-2 px-2 min-h-11 rounded-xl text-[14px] font-semibold text-brand-accent hover:bg-brand-soft-2 cursor-pointer ${FOCUS}`}>
              {r.pokazat ? T.skrytZapis : T.pokazatZapis}
            </button>
            {r.pokazat && <p className="mt-1 rounded-2xl bg-brand-bg border border-brand-border px-4 py-3 text-[15px] leading-6 text-brand-text whitespace-pre-wrap break-words">{r.text}</p>}
          </div>
        )}
      </div>
    )
  }

  const p = s.povtor
  return (
    <div className="space-y-3">
      {p.saved ? (
        <p role="status" className={NOTE}>{GOLOS_T.g.povtor.sohraneno}</p>
      ) : (
        <>
          <VoiceTextarea value={p.text} onChange={p.setText} minHeight={70} placeholder={GOLOS_T.g.povtor.placeholder} />
          <button type="button" disabled={!p.text.trim() || p.saving} onClick={() => p.sohranit(place)} className={MAIN}>
            {p.saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}{T.sohranit}
          </button>
          {p.err && <p role="status" className="text-[14px] text-brand-text font-medium">{T.neSohranilos}</p>}
        </>
      )}
    </div>
  )
}

function RechStatus({ rec, itog, err }: { rec: VoiceRecorder; itog: Itog; err: boolean }) {
  const idet = rec.state === 'transcribing'
  return (
    <div aria-live="polite" className="empty:hidden mt-2">
      {idet ? <p className={`${NOTE} inline-flex items-center gap-1.5`}><Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />{T.rasshifrovka}</p>
        : rec.state === 'error' && rec.errorKind === 'network' ? (
          <p className={NOTE}>{T.rasshifrovkaOshibka}{' '}
            <button type="button" onClick={rec.retry} className={`font-semibold text-brand-accent underline underline-offset-2 cursor-pointer rounded ${FOCUS}`}>{T.eshcheRaz}</button></p>
        ) : rec.state === 'error' && rec.errorKind === 'empty' ? <p className={NOTE}>{T.neSlyshno}</p>
          : err ? <p className="text-[14px] text-brand-text font-medium">{T.neSohranilos}</p>
            : itog ? <p className={NOTE}>{ITOG_TEXT[itog]}</p> : null}
    </div>
  )
}

// Лист записи: один на страницу, чтобы запись не терялась, когда строку сворачивают
export function ShagiSheet({ s }: { s: Shagi }) {
  const r = s.rech
  const close = useCallback(() => r.setSheet(false), [r])
  return (
    <VoiceSheet open={r.sheet} rec={r.rec} onClose={close} prompt={`${T.sheetPrompt} ${T.tolkoSebya}`}
      onWriteText={() => { r.setSheet(false); r.rec.reset(); r.setTekstom(true) }} />
  )
}
