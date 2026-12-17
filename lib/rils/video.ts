// Сборка ролика на сервере: слои рисует Satori, склеивает ffmpeg. Ничего не храним: временная папка стирается сразу.
// Сервер общий с Razbor: один ролик за раз, низкий приоритет, два потока, предел на человека. Ушел человек со страницы:
// сборка останавливается (ревью 17.12).
import { spawn } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import { fontsFor } from '../carousel/fonts'
import { CodedError } from '../safe-error'
import { ffmpegPut } from './ffmpeg'
import { FH, FW, fonSloy, nikSloy, RH, RW, scenaSloy, shapkaSloy, type Sloy } from './risunok'
import type { Cveta } from './cveta'
import type { Scenariy } from './sceny'

const FPS = 30, SROK_MS = 100000, KARTINKA_MS = 15000, PAPKA = 'psycont-rils-'
// t_plakat: в его наборе есть Onest 400 и 700
async function png(s: Sloy): Promise<Buffer> {
  const r = new ImageResponse(s.el, { width: s.w, height: s.h, fonts: await fontsFor('t_plakat') }).arrayBuffer()
  let t: ReturnType<typeof setTimeout> | undefined
  const srok = new Promise<never>((_, net) => { t = setTimeout(() => net(new CodedError('rils_kartinka_dolgo')), KARTINKA_MS) })
  try { return Buffer.from(await Promise.race([r, srok])) } finally { clearTimeout(t) }
}

type Polozhenie = { x: number; y: number }
export type Sloi = { shapka?: Polozhenie; nik?: Polozhenie; sceny: Polozhenie[] }
// Фон: цвет (пятна рисуем мелко, растягивает ffmpeg), живой клип из банка (идет по кругу) или фото психолога (медленно плывет).
// Поверх клипа и фото затемнение, иначе белый текст на светлом кадре не читается
export type FonFail = { vid: 'cvet' | 'video' | 'foto'; put?: string }
export function argumenty(s: Scenariy, m: Sloi, dir: string, fon: FonFail = { vid: 'cvet' }): string[] {
  const faily = [fon.put || 'fon.png', ...(m.shapka ? ['shapka.png'] : []), ...(m.nik ? ['nik.png'] : []), ...s.sceny.map((_, i) => `t${i}.png`)]
  const derzhat = `loop=loop=-1:size=1:start=0,fps=${FPS},setpts=N/${FPS}/TB`
  // зерно кладем один раз на картинку, до повтора: на каждом кадре оно удваивало время
  const plyvet = `crop=${RW}:${RH}:x='60+50*sin(t*0.35)':y='110+80*cos(t*0.27)'`
  const temnee = 'eq=saturation=0.9,drawbox=x=0:y=0:w=iw:h=ih:color=black@0.36:t=fill'
  // клипы банка уже 1080x1920 и затемнены при подготовке (scripts/fony/podgotovit.sh): на лету это удваивало время
  const f = [fon.vid === 'video' ? `[0:v]scale=${RW}:${RH}:force_original_aspect_ratio=increase,crop=${RW}:${RH},setsar=1,fps=${FPS},trim=duration=${s.vsego},setpts=PTS-STARTPTS,format=yuv420p[v0]`
    : fon.vid === 'foto' ? `[0:v]scale=${FW}:${FH}:force_original_aspect_ratio=increase,crop=${FW}:${FH},${temnee},format=yuv420p,${derzhat},trim=duration=${s.vsego},${plyvet}[v0]`
    : `[0:v]scale=${FW}:${FH}:flags=bicubic,noise=alls=9,format=yuv420p,${derzhat},trim=duration=${s.vsego},${plyvet}[v0]`]
  let n = 0, vh = 1
  const polozhit = (p: Polozhenie, ot: number, ischezaet: number | null, vsplyt = false) => {
    const d = (ischezaet ?? s.vsego) - ot
    f.push(`[${vh}:v]format=yuva420p,${derzhat},trim=duration=${d.toFixed(2)},fade=t=in:st=0:d=0.35:alpha=1${ischezaet === null ? '' : `,fade=t=out:st=${(d - 0.22).toFixed(2)}:d=0.22:alpha=1`},setpts=PTS+${ot.toFixed(2)}/TB[s${vh}]`)
    const y = vsplyt ? `'${p.y}+if(lt(t,${(ot + 0.4).toFixed(2)}),22*(1-(t-${ot.toFixed(2)})/0.4),0)'` : String(p.y)
    f.push(`[v${n}][s${vh}]overlay=eof_action=pass:x=${p.x}:y=${y}:enable='between(t,${ot.toFixed(2)},${(ot + d).toFixed(2)})'[v${n + 1}]`)
    n++; vh++
  }
  // заголовок появляется вместе со второй сценой: в первой он стоит крупно
  if (m.shapka) polozhit(m.shapka, s.sceny[0].sek, null)
  if (m.nik) polozhit(m.nik, 0, null)
  let t = 0
  s.sceny.forEach((x, i) => { const do_ = Math.round((t + x.sek) * 100) / 100; polozhit(m.sceny[i], t, i === s.sceny.length - 1 ? null : do_, true); t = do_ })
  return ['-hide_banner', '-loglevel', 'error', '-y', ...faily.flatMap((x, i) => [...(i === 0 && fon.vid === 'video' ? ['-stream_loop', '-1', '-threads', '1'] : []), '-i', path.isAbsolute(x) ? x : path.join(dir, x)]), '-f', 'lavfi', '-t', String(s.vsego), '-i', 'anullsrc=r=44100:cl=stereo',
    '-filter_complex_threads', '2', '-filter_complex', f.join(';'), '-map', `[v${n}]`, '-map', `${faily.length}:a`,
    '-t', String(s.vsego), '-r', String(FPS), '-c:v', 'libx264', '-preset', fon.vid === 'video' ? 'superfast' : 'veryfast', '-crf', fon.vid === 'video' ? '23' : '22', '-maxrate', '3500k', '-bufsize', '7000k', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-threads', '2',
    '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', path.join(dir, 'rils.mp4')]
}

// очередь: один ролик за раз на весь сервер, двое ждут; у одного человека не больше одного сразу
let hvost: Promise<unknown> = Promise.resolve(), vOcheredi = 0
const sobirayut = new Set<string>()
export class Zanyato extends Error {}
export type Fon2 = { vid: 'cvet' } | { vid: 'video'; klip: string } | { vid: 'foto'; foto: Buffer }
export async function sobratVideo(userId: string, s: Scenariy, c: Cveta, nik: string, signal?: AbortSignal, fon: Fon2 = { vid: 'cvet' }): Promise<Buffer> {
  if (vOcheredi >= 3 || sobirayut.has(userId)) throw new Zanyato('zanyato')
  vOcheredi++; sobirayut.add(userId)
  const do_ = Date.now() + SROK_MS
  // ушел из очереди: место человека свободно сразу, а не когда закончится чужой ролик
  signal?.addEventListener('abort', () => sobirayut.delete(userId), { once: true })
  const moy = hvost.catch(() => {}).then(() => sobrat(s, c, nik, do_, signal, fon))
  hvost = moy.catch(() => {})
  try { return await moy } finally { vOcheredi--; sobirayut.delete(userId) }
}
function zhivo(do_: number, signal?: AbortSignal) {
  if (signal?.aborted) throw new CodedError('rils_otmena')
  // в очереди простояли слишком долго: nginx отдаст ошибку раньше, чем ролик соберется
  if (do_ - Date.now() < 25000) throw new Zanyato('zanyato')
}
async function sobrat(s: Scenariy, c: Cveta, nik: string, do_: number, signal?: AbortSignal, fon: Fon2 = { vid: 'cvet' }): Promise<Buffer> {
  const bin = ffmpegPut()
  if (!bin) throw new CodedError('rils_net_ffmpeg')
  zhivo(do_, signal)
  await ubratStaroe()
  const dir = await mkdtemp(path.join(tmpdir(), PAPKA))
  try {
    const polozhit = async (imya: string, l: Sloy) => {
      zhivo(do_, signal)
      await writeFile(path.join(dir, imya), await png(l))
      // даем сайту ответить другим людям между картинками
      await new Promise(r => setTimeout(r, 15))
      return { x: l.x, y: l.y }
    }
    if (fon.vid === 'cvet') await polozhit('fon.png', fonSloy(c))
    else if (fon.vid === 'foto') await writeFile(path.join(dir, 'foto.jpg'), fon.foto)
    const fonFail: FonFail = fon.vid === 'video' ? { vid: 'video', put: fon.klip } : fon.vid === 'foto' ? { vid: 'foto', put: 'foto.jpg' } : { vid: 'cvet' }
    const m: Sloi = { sceny: [] }
    if (s.shapka && s.sceny.length > 1) m.shapka = await polozhit('shapka.png', shapkaSloy(c, s.shapka))
    if (nik) m.nik = await polozhit('nik.png', nikSloy(c, nik))
    for (let i = 0; i < s.sceny.length; i++) m.sceny.push(await polozhit(`t${i}.png`, scenaSloy(c, s.sceny[i], !!m.shapka && i > 0)))
    await new Promise<void>((ok, net) => {
      // nice заменяет себя на ffmpeg, поэтому kill попадает в него самого
      const p = spawn('nice', ['-n', '10', bin, ...argumenty(s, m, dir, fonFail)], { stdio: ['ignore', 'ignore', 'ignore'] })
      let prichina = ''
      const ubit = (k: string) => { prichina = k; p.kill('SIGKILL') }
      const stop = setTimeout(() => ubit('rils_ffmpeg_dolgo'), Math.max(5000, do_ - Date.now()))
      const otmena = () => ubit('rils_otmena')
      signal?.addEventListener('abort', otmena)
      const konec = () => { clearTimeout(stop); signal?.removeEventListener('abort', otmena) }
      p.on('error', () => { konec(); net(new CodedError('rils_ffmpeg_zapusk')) })
      p.on('close', k => { konec(); k === 0 ? ok() : net(new CodedError(prichina || `rils_ffmpeg_${k}`)) })
      if (signal?.aborted) otmena()
    })
    return await readFile(path.join(dir, 'rils.mp4'))
  } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}) }
}
// перезапуск сайта посреди сборки оставляет папку с надписями: стираем все, что старше часа
async function ubratStaroe() {
  try {
    for (const x of await readdir(tmpdir())) if (x.startsWith(PAPKA)) {
      const p = path.join(tmpdir(), x), st = await stat(p).catch(() => null)
      if (st && Date.now() - st.mtimeMs > 3600000) await rm(p, { recursive: true, force: true }).catch(() => {})
    }
  } catch { /* уборка не должна мешать сборке */ }
}

// не больше 12 готовых роликов в час на человека (отказ «занято» попытку не тратит)
const roliki = new Map<string, number[]>()
const svezhie = (u: string) => (roliki.get(u) || []).filter(v => Date.now() - v < 3600000)
export const mozhnoVideo = (userId: string): boolean => svezhie(userId).length < 12
export function uchestVideo(userId: string) {
  if (roliki.size > 2000) for (const k of [...roliki.keys()]) if (!svezhie(k).length) roliki.delete(k)
  roliki.set(userId, [...svezhie(userId), Date.now()])
}
