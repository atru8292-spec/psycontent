// Сборка ролика на сервере: слои рисует Satori, склеивает ffmpeg. Ничего не храним: временная папка стирается сразу.
// Сервер общий с Razbor: один ролик за раз, низкий приоритет, два потока, предел на человека.
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import { fontsFor } from '../carousel/fonts'
import { CVETA, FH, FW, fonSloy, postoyannyy, prevyu, RH, RW, scenaSloy, svoiCveta, type Cveta } from './risunok'
import { ffmpegPut } from './ffmpeg'
import type { Palette } from '../carousel/styles'
import type { Fon, Scenariy } from './sceny'

export const cvetaFona = (fon: Fon, svoi: Partial<Palette> | null): Cveta => (fon === 'svoy' ? svoiCveta(svoi) : CVETA[fon]) || CVETA.siren
const png = async (el: any, w: number, h: number) => Buffer.from(await new ImageResponse(el, { width: w, height: h, fonts: await fontsFor('t_plakat') }).arrayBuffer())
// t_plakat: в его наборе есть Onest 400 и 700
export const kadrPng = (s: Scenariy, c: Cveta, nik: string) => {
  const k = s.shapka && s.sceny.length > 1 ? 1 : 0
  return png(prevyu(c, s.sceny[k], k ? s.shapka : '', nik), RW, RH)
}

const FPS = 30
export function argumenty(s: Scenariy, dir: string): string[] {
  const vhod = ['fon.png', 'post.png', ...s.sceny.map((_, i) => `t${i}.png`)].flatMap(f => ['-i', path.join(dir, f)])
  const beskonechno = `loop=loop=-1:size=1:start=0,fps=${FPS},setpts=N/${FPS}/TB`
  const f = [
    // зерно кладем один раз на картинку, до повтора: на каждом кадре оно удваивало время
    `[0:v]noise=alls=9,format=yuv420p,${beskonechno},trim=duration=${s.vsego},crop=${RW}:${RH}:x='60+50*sin(t*0.35)':y='110+80*cos(t*0.27)'[b]`,
    // заголовок и ник: заголовок появляется вместе со второй сценой, в первой он стоит крупно
    `[1:v]format=yuva420p,${beskonechno},trim=duration=${s.vsego},fade=t=in:st=${s.shapka ? s.sceny[0].sek : 0}:d=0.35:alpha=1[p]`,
    '[b][p]overlay=shortest=1[v0]',
  ]
  let t = 0
  s.sceny.forEach((x, i) => {
    const d = x.sek, posl = i === s.sceny.length - 1
    f.push(`[${i + 2}:v]format=yuva420p,${beskonechno},trim=duration=${d},fade=t=in:st=0:d=0.35:alpha=1${posl ? '' : `,fade=t=out:st=${(d - 0.22).toFixed(2)}:d=0.22:alpha=1`},setpts=PTS+${t.toFixed(2)}/TB[s${i}]`)
    f.push(`[v${i}][s${i}]overlay=eof_action=pass:x=0:y='if(lt(t,${(t + 0.4).toFixed(2)}),22*(1-(t-${t.toFixed(2)})/0.4),0)':enable='between(t,${t.toFixed(2)},${(t + d).toFixed(2)})'[v${i + 1}]`)
    t += d
  })
  return ['-hide_banner', '-loglevel', 'error', '-y', ...vhod, '-f', 'lavfi', '-t', String(s.vsego), '-i', 'anullsrc=r=44100:cl=stereo',
    '-filter_complex', f.join(';'), '-map', `[v${s.sceny.length}]`, '-map', `${s.sceny.length + 2}:a`,
    '-t', String(s.vsego), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-threads', '2', '-filter_complex_threads', '2',
    '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', path.join(dir, 'rils.mp4')]
}

// очередь: один ролик за раз на весь сервер, в ожидании не больше четырех
let hvost: Promise<unknown> = Promise.resolve(), vOcheredi = 0
export class Zanyato extends Error {}
export async function sobratVideo(s: Scenariy, c: Cveta, nik: string): Promise<Buffer> {
  if (vOcheredi >= 4) throw new Zanyato('zanyato')
  vOcheredi++
  const moy = hvost.catch(() => {}).then(() => sobrat(s, c, nik))
  hvost = moy.catch(() => {})
  try { return await moy } finally { vOcheredi-- }
}
async function sobrat(s: Scenariy, c: Cveta, nik: string): Promise<Buffer> {
  const bin = ffmpegPut()
  if (!bin) throw new Error('net_ffmpeg')
  const dir = await mkdtemp(path.join(tmpdir(), 'psycont-rils-'))
  try {
    await writeFile(path.join(dir, 'fon.png'), await png(fonSloy(c), FW, FH))
    await writeFile(path.join(dir, 'post.png'), await png(postoyannyy(c, s.shapka, nik), RW, RH))
    for (let i = 0; i < s.sceny.length; i++) await writeFile(path.join(dir, `t${i}.png`), await png(scenaSloy(c, s.sceny[i], !!s.shapka && i > 0), RW, RH))
    await new Promise<void>((ok, net) => {
      const p = spawn('nice', ['-n', '10', bin, ...argumenty(s, dir)], { stdio: ['ignore', 'ignore', 'pipe'] })
      let err = ''
      const stop = setTimeout(() => { p.kill('SIGKILL'); net(new Error('ffmpeg_dolgo')) }, 80000)
      p.stderr.on('data', d => { if (err.length < 2000) err += d })
      p.on('error', e => { clearTimeout(stop); net(e) })
      // текст ошибки ffmpeg в журнал не несем: там пути, а код достаточен
      p.on('close', k => { clearTimeout(stop); k === 0 ? ok() : net(new Error(`ffmpeg_${k}`)) })
    })
    return await readFile(path.join(dir, 'rils.mp4'))
  } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}) }
}

// не больше 12 роликов в час на человека
const roliki = new Map<string, number[]>()
export function mozhnoVideo(userId: string): boolean {
  const t = Date.now(), x = (roliki.get(userId) || []).filter(v => t - v < 3600000)
  if (x.length >= 12) return false
  if (roliki.size > 2000) for (const [k, v] of roliki) if (!v.some(z => t - z < 3600000)) roliki.delete(k)
  roliki.set(userId, [...x, t]); return true
}
