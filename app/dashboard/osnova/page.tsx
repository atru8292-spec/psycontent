'use client'
// «Для кого твой блог» (контент-план v3, 01.12): страница «Основы блога». ?iz=segodnya: пришла с карточки на «Написать»,
// после сохранения к тексту. План выключен: OsnovaBloga уводит на «Написать» (один запрос /api/plan, ревью 01.12).
import { useEffect, useState } from 'react'
import OsnovaBloga from '@/components/make/zh13/OsnovaBloga'

export default function OsnovaPage() {
  const [izSegodnya, setIzSegodnya] = useState<boolean | null>(null)
  useEffect(() => { setIzSegodnya(new URLSearchParams(window.location.search).get('iz') === 'segodnya') }, [])
  if (izSegodnya === null) return null
  return <OsnovaBloga izSegodnya={izSegodnya} />
}
