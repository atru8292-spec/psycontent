// Проход кабинета как психолог на заглушке базы: снимки и видимый текст каждого экрана.
// Запуск (playwright-core ставить вне репозитория, браузер chrome-headless-shell из ~/.cache/ms-playwright):
// node scripts/prohod/prohod.mjs <папка снимков> "/dashboard/make,/dashboard/content-plan" ./shagi.mjs
// Сайт: копия ветки с .env.production.local на заглушку (NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399, KONTENT_PLAN=v2,
// KONTENT_PLAN_EMAILS=etomath4@gmail.com), собранная с этим адресом, next start на 127.0.0.1:3011. На боевую базу не смотрит.
import { chromium } from 'playwright-core'
import fs from 'fs'
const OUT = process.argv[2] || 'put'
const pages = (process.argv[3] || '/dashboard').split(',')
fs.mkdirSync(OUT, { recursive: true })
const b64u = s => Buffer.from(s).toString('base64url')
const exp = Math.floor(Date.now() / 1000) + 86400 * 30
const jwt = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' })) + '.' + b64u(JSON.stringify({ sub: '11111111-2222-4333-8444-555555555555', email: 'etomath4@gmail.com', role: 'authenticated', aud: 'authenticated', exp })) + '.c2ln'
const user = { id: '11111111-2222-4333-8444-555555555555', aud: 'authenticated', role: 'authenticated', email: 'etomath4@gmail.com', email_confirmed_at: new Date().toISOString(), app_metadata: { provider: 'email' }, user_metadata: {} }
const sess = { access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 86400 * 30, expires_at: exp, user }
const b = await chromium.launch({ executablePath: '/home/dev/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell' })
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
await ctx.addCookies([{ name: 'sb-127-auth-token', value: 'base64-' + b64u(JSON.stringify(sess)), domain: '127.0.0.1', path: '/' }])
await ctx.addInitScript(() => { try { localStorage.setItem('psy_cookie', 'no') } catch {} })
await ctx.route('**/api/ev', r => r.fulfill({ status: 204 }))
const p = await ctx.newPage()
const errs = []
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 400)) })
let n = 0
const snap = async (name, full = true) => {
  await p.waitForTimeout(900)
  const f = `${OUT}/${String(++n).padStart(2, '0')}-${name}.png`
  await p.screenshot({ path: f, fullPage: full })
  const t = await p.evaluate(() => document.body.innerText)
  fs.writeFileSync(f.replace('.png', '.txt'), p.url() + '\n\n' + t)
  console.log(f, p.url())
}
globalThis.p = p; globalThis.snap = snap
for (const u of pages) {
  await p.goto('http://127.0.0.1:3011' + u, { waitUntil: 'networkidle', timeout: 120000 })
  await snap(u.replace(/\W+/g, '_'))
}
if (process.argv[4]) { const m = await import(process.argv[4]); await m.default(p, snap) }
console.log('ошибки страницы:', errs.length ? errs : 'нет')
await b.close()
