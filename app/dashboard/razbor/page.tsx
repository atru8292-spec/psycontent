'use client'
// Полный разбор блога в кабинете (07.12): подарок, плитки, ролик и черновик, шаг, шапка, наблюдения. Разбора нет:
// приглашение разобрать блог (тот же путь, что в знакомстве). Включается флагом SKAN_EMAILS.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, Loader2 } from 'lucide-react'
import RazborBloga, { type RazborEkran, type Chernovik } from '@/components/skan/RazborBloga'
import { makeHref } from '@/lib/make-handoff'
import { track } from '@/lib/track'
import { useRouter } from 'next/navigation'

type Skan = { status: string; profil?: { nik: string; imya: string; podpischiki: number; avatar?: string }; rezultat?: RazborEkran; chernovik?: Chernovik }

// путь назад: экрана нет в меню, родитель «Блог» (08.12, план «Кабинет заново»)
const Nazad = () => (
  <Link href="/dashboard/content-plan" className="-ml-2 inline-flex items-center gap-1 h-11 px-2 rounded-xl text-[15px] font-medium text-brand-text-secondary hover:bg-brand-soft-2">
    <ChevronLeft className="w-4 h-4" aria-hidden />Блог
  </Link>
)

export default function RazborStranica() {
  const router = useRouter()
  const [d, setD] = useState<{ vklyuchen: boolean; skan: Skan | null } | null>(null)
  useEffect(() => { fetch('/api/skan', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(x => setD(x || { vklyuchen: false, skan: null })).catch(() => setD({ vklyuchen: false, skan: null })) }, [])
  if (!d) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-brand-accent" aria-label="Загрузка" /></div>
  const s = d.skan
  if (!d.vklyuchen || !s?.rezultat || !s.profil) {
    return (
      <div className="mx-auto max-w-[720px] px-4 py-10">
        <Nazad />
        <h1 className="text-[26px] font-bold text-brand-accent">Разбор твоего блога</h1>
        {d.vklyuchen ? <>
          <p className="mt-2">{s && ['idet', 'razbor'].includes(s.status) ? 'Разбор еще собирается.' : 'Разбора пока нет.'}</p>
          <Link href="/onboarding/blog" className="mt-5 inline-block rounded-xl bg-brand-accent px-5 py-3 font-semibold text-white">{s && ['idet', 'razbor'].includes(s.status) ? 'Посмотреть, как идет' : 'Разобрать мой блог'}</Link>
        </> : <p className="mt-2 text-brand-muted">Скоро здесь появится разбор блога.</p>}
      </div>
    )
  }
  const g = s.rezultat.razbor.geroy
  return (
    <div className="mx-auto max-w-[720px] px-4 py-6">
      <Nazad />
      <RazborBloga profil={s.profil} r={s.rezultat} chernovik={s.chernovik} chernovikPishetsya={s.status !== 'gotovo'} polnyy
        onNapisat={() => { track('razbor_napisat', { gde: 'polnyy' }); router.push(g ? makeHref({ topic: g.novayaTema.replace(/\.$/, ''), go: '1', ...(s.chernovik?.format ? { fkod: s.chernovik.format } : {}) }) : '/dashboard/make') }} />
    </div>
  )
}
