// Где лежит ffmpeg: на сервере сайта отдельной папкой (apt там запрещен, рядом Razbor), в разработке системный.
// Нет его: экран про видео молчит, рилс остается с инструкцией
import { existsSync } from 'node:fs'
const PUTI = [process.env.FFMPEG_PATH || '', '/opt/psycont-ffmpeg/ffmpeg', '/usr/bin/ffmpeg'].filter(Boolean)
export const ffmpegPut = (): string | null => PUTI.find(p => existsSync(p)) || null
