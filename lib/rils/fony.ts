// Банк фоновых видео для роликов без съемки (17.12, решение Арины: «фоном банк видео и фото психолога»).
// Клипы Mixkit под Stock Video Free License (можно в соцсетях и в коммерческих проектах, подпись не нужна; Restricted не берем:
// блог психолога работает на практику). Проверено на странице каждого клипа 17.12. Файлы 1080x1920 (scripts/fony/podgotovit.sh; сборка все равно приводит любой клип к 1080x1920), 30 кадров, без звука,
// короткие сделаны «туда-обратно»: лежат на сервере сайта в /opt/psycont-fony/<id>.mp4, превью в public/rils/fony/<id>.jpg.
// Арина пришлет свои видео (счастливые, грустные, атмосферные): кладутся сюда же с настроением.
export const NASTROENIYA = [
  { kod: 'spokoyno', imya: 'Спокойное' }, { kod: 'teplo', imya: 'Теплое' }, { kod: 'grust', imya: 'Грустное' }, { kod: 'trevoga', imya: 'Тревожное' }, { kod: 'gorod', imya: 'Город' },
] as const
export type Nastroenie = (typeof NASTROENIYA)[number]['kod']
export type Klip = { id: number; n: Nastroenie; imya: string; url: string }
export const KLIPY: Klip[] = [
  { id: 1164, n: 'spokoyno', imya: 'Волны', url: 'https://mixkit.co/free-stock-video/waves-in-the-water-1164/' },
  { id: 1173, n: 'spokoyno', imya: 'Ветки в цвету', url: 'https://mixkit.co/free-stock-video/tree-with-yellow-flowers-1173/' },
  { id: 34375, n: 'spokoyno', imya: 'Небо сквозь листья', url: 'https://mixkit.co/free-stock-video/blurred-view-of-sky-through-the-leaves-of-a-tree-34375/' },
  { id: 51032, n: 'spokoyno', imya: 'Мокрые листья', url: 'https://mixkit.co/free-stock-video/close-up-view-of-green-leaves-of-a-wet-plant-51032/' },
  { id: 42937, n: 'spokoyno', imya: 'Страницы книги', url: 'https://mixkit.co/free-stock-video/pages-of-a-book-closing-42937/' },
  { id: 3985, n: 'spokoyno', imya: 'Солнце в ветках', url: 'https://mixkit.co/free-stock-video/sunlight-through-the-branches-of-a-tree-3985/' },
  { id: 34373, n: 'teplo', imya: 'Теплые огни', url: 'https://mixkit.co/free-stock-video/lights-out-of-focus-through-a-wire-fence-bokeh-34373/' },
  { id: 34374, n: 'teplo', imya: 'Круги света', url: 'https://mixkit.co/free-stock-video/circles-of-light-out-of-focus-in-a-very-tight-34374/' },
  { id: 41741, n: 'teplo', imya: 'Свечи', url: 'https://mixkit.co/free-stock-video/very-large-and-very-small-candles-lit-in-the-dark-41741/' },
  { id: 1181, n: 'teplo', imya: 'Цветы на дереве', url: 'https://mixkit.co/free-stock-video/yellow-and-white-flowers-in-a-tree-1181/' },
  { id: 3987, n: 'teplo', imya: 'Блики', url: 'https://mixkit.co/free-stock-video/abstract-light-shapes-on-a-black-background-3987/' },
  { id: 3979, n: 'teplo', imya: 'Солнце сквозь дерево', url: 'https://mixkit.co/free-stock-video/glowing-sun-through-a-tree-3979/' },
  { id: 34378, n: 'grust', imya: 'Огни ночью', url: 'https://mixkit.co/free-stock-video/many-small-lights-out-of-focus-at-night-34378/' },
  { id: 44665, n: 'grust', imya: 'Ночная улица', url: 'https://mixkit.co/free-stock-video/lights-of-an-avenue-at-night-in-a-defocused-shot-44665/' },
  { id: 34379, n: 'grust', imya: 'Вода ночью', url: 'https://mixkit.co/free-stock-video/defocused-view-of-the-water-reflecting-light-at-night-34379/' },
  { id: 1966, n: 'grust', imya: 'Дым', url: 'https://mixkit.co/free-stock-video/smoke-with-black-background-black-and-white-1966/' },
  { id: 49877, n: 'grust', imya: 'Ночной город', url: 'https://mixkit.co/free-stock-video/general-aerial-view-of-a-big-city-at-night-49877/' },
  { id: 1965, n: 'trevoga', imya: 'Дым на черном', url: 'https://mixkit.co/free-stock-video/swirling-smoke-with-black-background-1965/' },
  { id: 3441, n: 'trevoga', imya: 'Пламя', url: 'https://mixkit.co/free-stock-video/flame-on-a-dark-background-3441/' },
  { id: 44691, n: 'trevoga', imya: 'Поток машин', url: 'https://mixkit.co/free-stock-video/abstract-timelapse-of-cars-in-an-avenue-at-dusk-44691/' },
  { id: 34565, n: 'trevoga', imya: 'Мосты и машины', url: 'https://mixkit.co/free-stock-video/city-traffic-on-bridges-and-streets-34565/' },
  { id: 34563, n: 'trevoga', imya: 'Улица на закате', url: 'https://mixkit.co/free-stock-video/avenue-with-trees-buildings-and-fast-cars-at-dusk-34563/' },
  { id: 34562, n: 'gorod', imya: 'Ночные дороги', url: 'https://mixkit.co/free-stock-video/two-avenues-with-many-cars-traveling-at-night-34562/' },
  { id: 34560, n: 'gorod', imya: 'Под эстакадой', url: 'https://mixkit.co/free-stock-video/under-a-peripheral-road-with-two-avenues-on-the-sides-34560/' },
  { id: 49869, n: 'gorod', imya: 'Город на закате', url: 'https://mixkit.co/free-stock-video/aerial-tour-of-a-big-city-at-dusk-49869/' },
  { id: 40743, n: 'gorod', imya: 'Река в городе', url: 'https://mixkit.co/free-stock-video/buildings-bridge-and-a-river-of-a-metropolis-40743/' },
]
export const klipyNastroeniya = (n: string) => KLIPY.filter(k => k.n === n)
// у каждого текста свой клип в настроении, «Другое видео» листает дальше
// est: id клипов, которые правда лежат на сервере (ревью 17.12): экран листает только по ним, иначе «Другое видео» попало бы
// на клип без файла, и сборка падала бы раз за разом
export function klipDlya(n: string, seed: number, shag = 0, est?: number[]): Klip | null {
  const xs = klipyNastroeniya(n).filter(k => !est || est.includes(k.id))
  return xs.length ? xs[(seed + shag) % xs.length] : null
}
