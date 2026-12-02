'use client'
// Экран круга «Актуального»: ?k=terapiya или ?k=obomne
import { useEffect, useState } from 'react'
import KrugEkran from '@/components/upakovka/KrugEkran'
export default function KrugPage() {
  const [k, setK] = useState<'terapiya' | 'obomne' | null>(null)
  useEffect(() => { setK(new URLSearchParams(window.location.search).get('k') === 'obomne' ? 'obomne' : 'terapiya') }, [])
  return k ? <KrugEkran krug={k} /> : null
}
