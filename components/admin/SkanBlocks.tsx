// Разбор блога в /admin (08.12): строка воронки и ошибок на Сводке, секция «Блог» в карточке человека. Только числа и коды.
import type { SkanSvodka, SkanChelovek } from '@/lib/analytics/admin-skan'
import { SITUACIYA_RU, SHAPKA_RU, GLAVNOE_RU, SKAN_OSHIBKA_RU, CEL_RU, STATUS_SKANA_RU } from '@/lib/analytics/admin-skan'
import { share, plural } from '@/lib/analytics/definitions'
import { SKAN_IDET_MAX_MS } from '@/lib/skan/hran-tip'
import { Card, Section, rub, num, when, duration } from './ui'

const spisok = (m: Record<string, number>, ru: Record<string, string>) =>
  Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${ru[k] || k} ${n}`).join(' · ')

export function SkanSvodkaSection({ d, error }: { d: SkanSvodka | null; error: null | 'no_migration' | 'failed' }) {
  const l = d?.lyudi
  const shagi = l ? [
    { label: 'Открыли «Есть блог»', n: l.open },
    { label: 'Нашли профиль', n: l.profil },
    { label: 'Подтвердили «Это я»', n: l.etoYa },
    { label: 'Разбор готов', n: l.done },
    { label: 'Нажали «Написать»', n: l.napisat },
    { label: 'Взяли текст после разбора', n: l.vzyali },
  ] : []
  return (
    <Section title="Разбор блога" aside="люди за период">
      <Card className="p-4 lg:p-5 space-y-4">
        {error || !d || !l ? <p className="text-brand-muted text-[13px]">Цифры не загрузились</p> : !l.open && !l.profil ? (
          <p className="text-brand-muted">Пока никто не проходил разбор</p>
        ) : (
          <>
            <ol className="grid grid-cols-2 lg:grid-cols-6 gap-3">
              {shagi.map((s, i) => (
                <li key={s.label} className="space-y-1">
                  <div className="text-[13px] text-brand-muted">{s.label}</div>
                  <div className="text-[22px] font-semibold leading-none">{num(s.n)}</div>
                  {i > 0 && <div className="text-[12px] text-brand-muted">{share(s.n, shagi[i - 1].n)}</div>}
                </li>
              ))}
            </ol>
            <ul className="text-[14px] space-y-1.5">
              {Object.keys(d.situacii).length > 0 && <li><span className="text-brand-muted">Блоги:</span> {spisok(d.situacii, SITUACIYA_RU)}</li>}
              {Object.keys(d.shapka).length > 0 && <li><span className="text-brand-muted">Шапка:</span> {spisok(d.shapka, SHAPKA_RU)}</li>}
              {Object.keys(d.profilOshibki).length > 0 && <li><span className="text-brand-muted">Профиль не нашелся:</span> {spisok(d.profilOshibki, SKAN_OSHIBKA_RU)}</li>}
              {Object.keys(d.oshibki).length > 0 && <li><span className="text-brand-muted">Разбор не собрался:</span> {spisok(d.oshibki, SKAN_OSHIBKA_RU)}</li>}
              {d.medianaMs !== null && <li><span className="text-brand-muted">Разбор идет обычно</span> {duration(d.medianaMs)}</li>}
              <li>
                <span className="text-brand-muted">За 30 дней:</span> нейросеть на разбор {rub(d.traty.rub)} ({num(d.traty.vyzovov)} {plural(d.traty.vyzovov, 'вызов', 'вызова', 'вызовов')}),
                Apify {num(d.traty.apifyProfil + d.traty.apifyRazbor)} {plural(d.traty.apifyProfil + d.traty.apifyRazbor, 'запуск', 'запуска', 'запусков')} (профиль {d.traty.apifyProfil}, ролики {d.traty.apifyRazbor}; бесплатно около 60 разборов в месяц). Черновик и слепок голоса считаются в общих тратах на тексты
              </li>
            </ul>
          </>
        )}
      </Card>
    </Section>
  )
}

export function SkanChelovekSection({ d, tz, now }: { d: SkanChelovek; tz: string; now: Date }) {
  // разбор, который не дошел (перезапуск сервера посреди работы), показываем как оборвавшийся
  const zavis = (d.status === 'idet' || d.status === 'razbor') && (!d.nachat || now.getTime() - Date.parse(d.nachat) > SKAN_IDET_MAX_MS)
  const status = zavis ? (d.situaciya ? 'разбор готов, черновик не дописался' : 'разбор оборвался') : d.status ? STATUS_SKANA_RU[d.status] || d.status : 'нет'
  const ryad = (k: string, v: React.ReactNode) => <li className="flex justify-between gap-3"><span className="text-brand-muted">{k}</span><span className="text-right">{v}</span></li>
  const s = d.sobytiya
  return (
    <Section title="Блог">
      <Card className="p-4 lg:p-5 space-y-3">
        {d.nik && (
          <a href={`https://www.instagram.com/${encodeURIComponent(d.nik)}/`} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4 break-all">@{d.nik}</a>
        )}
        <ul className="space-y-1 text-[14px]">
          {ryad('Разбор', `${status}${d.oshibka && d.status === 'oshibka' ? `: ${SKAN_OSHIBKA_RU[d.oshibka] || d.oshibka}` : ''}`)}
          {d.nachat && ryad('Запущен', when(d.nachat, tz, now))}
          {d.situaciya && ryad('Блог', SITUACIYA_RU[d.situaciya] || d.situaciya)}
          {d.vNedelyu !== null && ryad('Публикаций в неделю', String(d.vNedelyu).replace('.', ','))}
          {d.shapka && ryad('Шапка', SHAPKA_RU[d.shapka] || d.shapka)}
          {d.glavnoe && ryad('Главный блок', GLAVNOE_RU[d.glavnoe] || d.glavnoe)}
          {d.situaciya && ryad('Черновик', d.estChernovik ? 'есть' : 'нет')}
          {ryad('Голос из блога', d.golos === 'primenen' ? 'в профиле' : d.golos === 'zhdet' ? 'еще не в профиле' : 'нет')}
          {d.cel.length > 0 && ryad('Ждет от блога', d.cel.map(c => CEL_RU[c] || c).join(', '))}
          {ryad('Написала из разбора', d.napisalaAt ? when(d.napisalaAt, tz, now) : 'нет')}
          {d.situaciya && ryad('Взяла текст после разбора', d.vzyalaPosle ? 'да' : 'нет')}
        </ul>
        <p className="text-[13px] text-brand-muted">
          {[`сканов профиля ${s.profil}`, `разборов ${s.done}`, s.oshibok ? `ошибок ${s.oshibok}` : '', s.neYa ? `«не я» ${s.neYa}` : '', s.bez ? `ушла без разбора ${s.bez}` : ''].filter(Boolean).join(' · ')}
        </p>
      </Card>
    </Section>
  )
}
