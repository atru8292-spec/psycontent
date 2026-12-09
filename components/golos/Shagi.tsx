'use client'

// Лесенка шагов экрана «Голос» (спецификация 09.12 и решения Арины): речь минутой, «Скажи по-своему», готово.
// Первый несделанный шаг стоит в блоке Б «Следующий шаг» (единственная зеленая кнопка экрана), остальные
// строками в списке Г. «Что ты чаще всего повторяешь клиентам» по решению Арины не в лесенке, только строкой в Г.
// Состояние всех шагов живет в одном хуке useShagi на странице: шаг может переехать из Б в Г, а запись
// и расшифровка не должны при этом теряться.
// Сделанное и пропущенное помнится в localStorage psycont_golos_shagi_<uid> (только коды шагов, без текстов).
//
// Запись голоса: VoiceSheet и useVoiceRecorder с purpose 'golos' без postId (как «Сказать своими словами» под
// текстом). /api/voice-transcribe сам пишет речь от 80 знаков (kind speech) и отвечает golos: ok (пересборка
// голоса пошла сразу), saved (сохранено, пересборку отсек предел), short (короче 250 знаков), copy (чтение текста).
// Второй POST speech после записи НЕ шлем (был баг: речь писалась дважды).
// Текстом: POST /api/voice-events action speech typed: true (порог 60).

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import VoiceTextarea from '@/components/VoiceTextarea'
import VoiceSheet, { VOICE_MAX, VOICE_NEAR } from '@/components/make/VoiceSheet'
import { BTN_P, BTN_S, BTN_T } from '@/components/make/zh13/knopki'
import { useVoiceRecorder, type VoiceRecorder } from '@/lib/use-voice-recorder'
import { track } from '@/lib/track'
import { GOLOS_T, SMOOTH } from '@/lib/golos-teksty'
import { CARD, FIELD, FOCUS, H2, NOTE } from './ui'
import { postEvent, type From } from './tipy'

const T = GOLOS_T.b
export type ShagId = 'rech' | 'fraza' | 'povtor'
export const LESENKA: ShagId[] = ['rech', 'fraza']
const VSE: ShagId[] = ['rech', 'fraza', 'povtor']
const REC_MIN = 80     // с этой длины сервер сохраняет расшифровку как речь
const TYPED_MIN = 60   // порог action speech на сервере

type Place = 'shag' | 'spisok'
// что сказать под шагом после записи (строки GOLOS_T.b)
type Itog = 'okNet' | 'okEst' | 'saved' | 'korotko' | 'malo' | 'copy' | 'tekstPozzhe' | null
const ITOG_TEXT: Record<Exclude<Itog, null>, string> = {
  okNet: T.okNet, okEst: T.okEst, saved: T.saved, korotko: T.korotko, malo: T.malo, copy: T.copy, tekstPozzhe: T.tekstPozzhe,
}

const key = (uid: string) => `psycont_golos_shagi_${uid}`
function readSaved(uid: string): { d: ShagId[]; p: ShagId[] } {
  try {
    const v = JSON.parse(localStorage.getItem(key(uid)) || 'null')
    const ok = (a: unknown): ShagId[] => (Array.isArray(a) ? a.filter((x): x is ShagId => VSE.includes(x as ShagId)) : [])
    return { d: ok(v?.d), p: ok(v?.p) }
  } catch { return { d: [], p: [] } }
}

export type Shagi = ReturnType<typeof useShagi>

// onZapisano: шаг что-то записал; loud = пересборка точно пошла, блок А пишет «собирается»;
// loud false: описание может обновиться позже, блок А тихо проверяет
export function useShagi({ uid, from, hasSummary, hasCore, onZapisano }: {
  uid: string | null
  from: From
  hasSummary: boolean
  // описание голоса уже собиралось (voice_core_updated_at): тогда текстом пересборка ждет порога, «через минуту» не обещаем
  hasCore: boolean
  onZapisano: (loud: boolean) => void
}) {
  const [sdelano, setSdelano] = useState<ShagId[]>([])
  const [propushcheno, setPropushcheno] = useState<ShagId[]>([])
  const [forceRech, setForceRech] = useState(from === 'tekst')
  useEffect(() => { if (from === 'tekst') setForceRech(true) }, [from])
  useEffect(() => {
    if (!uid) return
    const s = readSaved(uid)
    setSdelano(s.d); setPropushcheno(s.p)
  }, [uid])
  const sdelanoRef = useRef(sdelano); sdelanoRef.current = sdelano
  const propRef = useRef(propushcheno); propRef.current = propushcheno
  const save = (d: ShagId[], p: ShagId[]) => {
    setSdelano(d); setPropushcheno(p)
    if (uid) try { localStorage.setItem(key(uid), JSON.stringify({ d, p })) } catch {}
  }
  // шаг, который только что сделан в Б: остается на месте со своим итогом, пока не нажмут «Дальше»
  const [zaversheno, setZaversheno] = useState<ShagId | null>(null)
  const sdelat = (id: ShagId, place: Place) => {
    if (place === 'shag') setZaversheno(id)
    const d = sdelanoRef.current
    if (!d.includes(id)) save([...d, id], propRef.current.filter(x => x !== id))
  }

  const tekushiy: ShagId | 'gotovo' = forceRech ? 'rech' : zaversheno || LESENKA.find(s => !sdelano.includes(s) && !propushcheno.includes(s)) || 'gotovo'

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
      sdelatRef.current('rech', place)
    } else if (d?.golos === 'saved') {
      setRechItog('saved')
      sdelatRef.current('rech', place)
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
    sdelat('rech', place)
  }

  // ---- скажи по-своему ----
  const [frazaIdx, setFrazaIdx] = useState(0)
  const [fraza, setFraza] = useState('')
  const [frazDone, setFrazDone] = useState(0)
  const [frazaItog, setFrazaItog] = useState<Itog>(null)
  const [frazaErr, setFrazaErr] = useState(false)
  const [frazaSaving, setFrazaSaving] = useState(false)
  const sohranitFrazu = async (place: Place) => {
    const after = fraza.trim()
    if (!after) return
    setFrazaSaving(true); setFrazaErr(false)
    const ok = await postEvent({ action: 'rephrase', before: SMOOTH[frazaIdx], after })
    setFrazaSaving(false)
    if (!ok) { setFrazaErr(true); return }
    dal('fraza', place)
    const n = frazDone + 1
    // без описания пересборка идет со второй перефразировки (maybeRebuildVoice), раньше «появится» не обещаем
    const loud = !hasCoreRef.current && n >= 2
    onZapRef.current(loud)
    setFrazaItog(loud ? 'okNet' : null)
    setFrazDone(n); setFraza(''); setFrazaIdx(i => (i + 1) % SMOOTH.length)
    if (n >= SMOOTH.length) sdelat('fraza', place)
  }

  // ---- что повторяешь клиентам (только строкой в Г) ----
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
    sdelat('povtor', place)
  }

  // есть ли что-то сохраненное в шаге за этот заход: тогда под шагом «Дальше», а не «Пропустить»
  const progress = (id: ShagId) => sdelano.includes(id) || (id === 'rech' ? rechSohr : id === 'fraza' ? frazDone > 0 : povtorSaved)
  const dalshe = (id: ShagId) => {
    setForceRech(false)
    setZaversheno(null)
    if (progress(id)) { if (!sdelano.includes(id)) save([...sdelano, id], propushcheno.filter(x => x !== id)) }
    else if (!propushcheno.includes(id)) save(sdelano, [...propushcheno, id])
  }

  return {
    sdelano, tekushiy, progress, dalshe, forceRech,
    rech: { text: rech, itog: rechItog, tekstom: rechTekstom, setTekstom: setRechTekstom, typed: rechTyped, setTyped: setRechTyped, saving: rechSaving, err: rechErr, pokazat: pokazatZapis, setPokazat: setPokazatZapis, zapisat, sohranit: sohranitRechTekstom, rec, sheet, setSheet },
    fraza: { idx: frazaIdx, setIdx: setFrazaIdx, text: fraza, setText: setFraza, done: frazDone, itog: frazaItog, err: frazaErr, saving: frazaSaving, sohranit: sohranitFrazu },
    povtor: { text: povtor, setText: setPovtor, saved: povtorSaved, err: povtorErr, saving: povtorSaving, sohranit: sohranitPovtor },
  }
}

// Тело шага: одно и то же в Б (glavnaya: главная кнопка зеленая) и в строке Г (все кнопки вторичные)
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

  if (id === 'fraza') {
    const f = s.fraza
    const itog = f.err ? T.neSohranilos : f.itog ? ITOG_TEXT[f.itog] : ''
    return (
      <div className="space-y-3">
        <p className="text-[17px] leading-6 font-semibold text-brand-text">«{SMOOTH[f.idx]}»</p>
        <VoiceTextarea value={f.text} onChange={f.setText} minHeight={90} placeholder={T.frazaPlaceholder} />
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <button type="button" disabled={!f.text.trim() || f.saving} onClick={() => f.sohranit(place)} className={MAIN}>
            {f.saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}{T.sohranit}
          </button>
          <button type="button" onClick={() => { f.setText(''); f.setIdx((f.idx + 1) % SMOOTH.length) }} className={`${BTN_T} w-full sm:w-auto`}>{T.drugayaFraza}</button>
          {f.done > 0 && <span className="text-[13px] text-brand-muted sm:ml-1">{T.frazSohraneno(Math.min(f.done, SMOOTH.length), SMOOTH.length)}</span>}
        </div>
        {itog && <p role="status" aria-live="polite" className={f.err ? 'text-[14px] text-brand-text font-medium' : NOTE}>{itog}</p>}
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

// Лист записи: один на страницу, чтобы запись не терялась, когда шаг переезжает из Б в Г
export function ShagiSheet({ s }: { s: Shagi }) {
  const r = s.rech
  const close = useCallback(() => r.setSheet(false), [r])
  return (
    <VoiceSheet open={r.sheet} rec={r.rec} onClose={close} prompt={`${T.sheetPrompt} ${T.tolkoSebya}`}
      onWriteText={() => { r.setSheet(false); r.rec.reset(); r.setTekstom(true) }} />
  )
}

// Блок Б «Следующий шаг»
export function SleduyushchiyShag({ s, from }: { s: Shagi; from: From }) {
  const id = s.tekushiy
  const shag = T.shagi[id === 'povtor' ? 'gotovo' : id]
  const gotovShag = id !== 'gotovo' && id !== 'povtor' && s.progress(id) && !(id === 'rech' && s.rech.itog === 'korotko')
  return (
    <section aria-labelledby="golos-b-h" className={`${CARD} p-5 sm:p-6`}>
      <p className="inline-flex rounded-full bg-brand-soft-2 border border-brand-border-soft px-3 py-1 text-[13px] leading-4 font-medium text-brand-text">{T.metka}</p>
      {id === 'rech' && from === 'tekst' && s.forceRech && <p className="mt-3 text-[15px] leading-6 text-brand-text">{T.izTeksta}</p>}
      <h2 id="golos-b-h" className={`mt-3 ${H2}`}>{shag.zag}</h2>
      <p className="mt-1.5 text-[16px] leading-6 text-brand-text">{shag.vopros}</p>
      {'dast' in shag && <p className="mt-1 text-[14px] leading-5 text-brand-muted">{shag.dast}</p>}
      <div className="mt-4">
        {id === 'gotovo' || id === 'povtor' ? (
          <Link href="/dashboard/make" className={`${BTN_P} w-full sm:w-auto`}>{T.shagi.gotovo.knopka}</Link>
        ) : (
          <>
            {/* шаг сделан (дизайнер 09.12): главной становится «Дальше», запись и поле вторичные; коротко: «Добавить еще» главной */}
            <ShagBody id={id} s={s} glavnaya={!gotovShag} />
            {gotovShag ? (
              <button type="button" onClick={() => s.dalshe(id)} className={`mt-3 ${BTN_P} w-full sm:w-auto`}>{T.dalshe}</button>
            ) : (
              <button type="button" onClick={() => s.dalshe(id)}
                className={`mt-1 -ml-2 h-11 px-2 rounded-xl inline-flex items-center text-[15px] font-medium text-brand-text-secondary hover:text-brand-text hover:bg-brand-soft-2 cursor-pointer ${FOCUS}`}>
                {T.propustit}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  )
}
