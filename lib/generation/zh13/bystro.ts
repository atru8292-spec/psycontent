// Быстрая правка zh13 (09.12): у каких текстов ее нет. Карусель правится в оформлении, тексты о мыслях о смерти
// только руками (фраза о специалисте и запрет способов, ревью 09.12). Общее для роута правки и GET ?post=.
import { oSmerti } from '@/lib/mysli-o-smerti'
export const bezBystroy = (z: any): boolean => z?.vid === 'carousel' || oSmerti(`${z?.pravka ?? z?.glavnoe ?? ''}\n${z?.podpis ?? ''}`)
