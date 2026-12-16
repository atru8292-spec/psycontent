// app/api/voice-transcribe/route.ts
// Мост браузер -> транскрибатор. Принимает аудио от вошедшего психолога, пересылает
// на наш Whisper-сервис (отдельный сервер) и возвращает текст. Свое аудио на диск не
// пишем, держим в памяти на время пересылки. Реальную запись голоса в браузере и
// подключение к полям делаем в 6.2, тут только серверный мост (этап 6.1, часть Б).
//
// Энергия тут НЕ списывается: голосовой ввод в поля профиля это setup, а не генерация
// контента, брать за него энергию оттолкнет. Финальное решение по учету примем в 6.2,
// когда фича доходит до пользователя.

import { NextRequest, NextResponse, after } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { recordEvent, maybeRebuildVoice, rebuildVoice } from '@/lib/generation/learning'
import { errTag } from '@/lib/safe-error'
import { overlap } from '@/lib/generation/sample'

// пересборки голоса по «Сказать своими словами»: не чаще раза в 10 минут и не больше 3 в сутки на человека
const peresborki = new Map<string, number[]>()
function zanyatPeresborku(uid: string): boolean {
  const now = Date.now()
  const list = (peresborki.get(uid) || []).filter(t => now - t < 86400000)
  if (list.length >= 3 || (list.length && now - list[list.length - 1] < 10 * 60000)) { peresborki.set(uid, list); return false }
  list.push(now)
  peresborki.set(uid, list)
  return true
}

export const runtime = 'nodejs'
// Верхний порог ожидания. Длинный монолог (6.3) на small/CPU идет дольше короткой
// диктовки. Значение подстроим под реальный замер latency с сервера транскрибатора.
export const maxDuration = 120

const SERVICE_URL = process.env.WHISPER_SERVICE_URL
const SERVICE_TOKEN = process.env.WHISPER_SERVICE_TOKEN
const MAX_BYTES = 25 * 1024 * 1024 // 25 МБ, зеркалит лимит сервиса
const UPSTREAM_TIMEOUT_MS = 110_000 // чуть меньше maxDuration, чтобы успеть отдать ответ

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionUser()
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
    }

    if (!SERVICE_URL || !SERVICE_TOKEN) {
      console.error('voice-transcribe: WHISPER_SERVICE_URL/TOKEN не заданы')
      return NextResponse.json({ error: 'Транскрибация временно недоступна' }, { status: 503 })
    }

    // Ранний заслон по заголовку, ДО чтения тела в память: гигантский запрос отбиваем
    // до formData(), чтобы не грузить слабый сервер. Запас на multipart-обвязку.
    const contentLength = Number(request.headers.get('content-length') || 0)
    if (contentLength > MAX_BYTES + 1024 * 1024) {
      return NextResponse.json({ error: 'Запись слишком длинная' }, { status: 413 })
    }

    const form = await request.formData()
    const file = form.get('file')
    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'Файл не передан' }, { status: 400 })
    }

    const blob = file as Blob
    if (blob.size === 0) {
      return NextResponse.json({ error: 'Пустой файл' }, { status: 400 })
    }
    if (blob.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Запись слишком длинная' }, { status: 413 })
    }

    // Пересобираем multipart и шлем на сервис с СЕРВЕРНЫМ токеном (клиент его не видит).
    const upstreamForm = new FormData()
    upstreamForm.append('file', blob, (file as File).name || 'audio')

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS)

    let res: Response
    try {
      res = await fetch(`${SERVICE_URL}/transcribe`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${SERVICE_TOKEN}` },
        body: upstreamForm,
        signal: controller.signal,
      })
    } catch (e: any) {
      if (e?.name === 'AbortError') {
        return NextResponse.json({ error: 'Расшифровка заняла слишком долго, попробуй короче' }, { status: 504 })
      }
      console.error('voice-transcribe: сервис недоступен:', errTag(e))
      return NextResponse.json({ error: 'Транскрибация временно недоступна' }, { status: 503 })
    } finally {
      clearTimeout(timer)
    }

    if (res.status === 413) {
      return NextResponse.json({ error: 'Запись слишком длинная' }, { status: 413 })
    }
    if (res.status === 504) {
      return NextResponse.json({ error: 'Расшифровка заняла слишком долго, попробуй короче' }, { status: 504 })
    }
    if (!res.ok) {
      // 401 от сервиса это наш кривой токен (конфиг), а не вина юзера. Не палим детали.
      console.error('voice-transcribe: сервис вернул', res.status)
      return NextResponse.json({ error: 'Не удалось расшифровать, попробуй еще раз' }, { status: 502 })
    }

    const data = await res.json().catch(() => null)
    const text = typeof data?.text === 'string' ? data.text.trim() : ''
    // Все, что психолог надиктовала, это ее живая речь: копим как образец голоса (08-GOLOS-I-OBUCHENIE.md).
    // Короткие обрывки не берем. Ошибка записи не мешает вернуть текст.
    // purpose=sample: расшифровка ЧУЖОГО рилса для «Сделать так же». Это не ее речь: в память голоса не идет,
    // в базу не пишется (оригинал не храним). По умолчанию (поле без purpose) это ее голос, как раньше.
    // purpose=osnova (01.12, критик): фраза «для кого блог» про ее клиентов, а не ее манера речи: в память тоже не идет
    // purpose=o_tebe (17.12): личные истории и строка о себе, иначе личный факт всплыл бы в образцах голоса
    const isSample = ['sample', 'osnova', 'o_tebe'].includes(String(form.get('purpose') || ''))
    // purpose=golos (26.11): «Сказать своими словами» под текстом после «Не совсем». Ответ golos:
    //  copy  расшифровка похожа на наш же текст (прочитала вслух): не пишем, иначе нейросеть учится сама у себя;
    //  short короче 250 знаков: речь сохраняем, но в слепок отдельным образцом она не войдет, пересборки нет;
    //  ok    пересборка голоса запущена сразу (после ответа, 30-60 с);
    //  saved речь сохранена, пересборку отсек предел (раз в 10 минут, 3 в сутки на человека), войдет в следующую.
    // Предел держит память процесса (pm2 psycont один): место занимается до вызова модели и на сбое не снимается.
    if (form.get('purpose') === 'golos') {
      const uid = user.id
      const db = getSupabaseAdmin()
      const postId = String(form.get('postId') || '')
      if (/^[0-9a-f-]{36}$/i.test(postId)) {
        const p = await db.from('generated_posts').select('content').eq('id', postId).eq('user_id', uid).maybeSingle()
        // порог выше, чем у образцов «Сделать так же»: одна процитированная фраза («тут написано ..., а я бы сказала») не чтение
        const o = p.data?.content ? overlap(String(p.data.content), text) : null
        if (o && (o.trigramShare > 0.3 || o.chains.length >= 3)) return NextResponse.json({ text, golos: 'copy' })
      }
      const golos = text.length < 250 ? 'short' : zanyatPeresborku(uid) ? 'ok' : 'saved'
      if (text.length >= 80) {
        after(async () => {
          try {
            if (!(await recordEvent(db, uid, { kind: 'speech', after: text, data: { from: 'golos' } }))) return
            if (golos !== 'ok') return
            const { data: prof } = await db.from('onboarding_profiles').select('*').eq('user_id', uid).single()
            if (prof) await rebuildVoice(db, uid, prof)
          } catch (e: any) { console.warn('golos rebuild:', errTag(e)) }
        })
      }
      return NextResponse.json({ text, golos })
    }
    if (text.length >= 80 && !isSample) {
      const uid = user.id
      after(async () => {
        try {
          const db = getSupabaseAdmin()
          if (await recordEvent(db, uid, { kind: 'speech', after: text })) await maybeRebuildVoice(db, uid)
        } catch (e: any) { console.warn('speech sample:', errTag(e)) }
      })
    }
    // Пустой текст при 200 = речь не распозналась (контракт сервиса). Отдаем как есть,
    // клиент покажет мягкое «не расслышал, повтори». Текст не логируем (перс. данные).
    return NextResponse.json({ text })
  } catch (e: any) {
    console.error('voice-transcribe error:', errTag(e))
    return NextResponse.json({ error: 'Не удалось расшифровать, попробуй еще раз' }, { status: 500 })
  }
}
