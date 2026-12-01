'use client'
// «Для кого твой блог» (контент-план v3, 01.12): страница «Основы блога». ?iz=segodnya: пришла с карточки на «Написать»,
// после сохранения назад к тексту. Без флага плана экран не нужен: уводим на «Написать».
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import OsnovaBloga from '@/components/make/zh13/OsnovaBloga'

export default function OsnovaPage() {
  const router = useRouter()
  const [ok, setOk] = useState<boolean | null>(null)
  const [izSegodnya, setIzSegodnya] = useState(false)
  useEffect(() => {
    setIzSegodnya(new URLSearchParams(window.location.search).get('iz') === 'segodnya')
    fetch('/api/plan').then(r => (r.ok ? r.json() : null)).then(j => {
      if (j && j.v2 === false) router.replace('/dashboard/make')
      else setOk(true)
    }).catch(() => setOk(true))
  }, [router])
  if (!ok) return null
  return <OsnovaBloga izSegodnya={izSegodnya} />
}
