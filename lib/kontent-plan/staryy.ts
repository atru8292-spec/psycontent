// Старый план на 30 дней из content_plans.plan (контент-план v2, ревью 01.12): массив как есть или из поля staryy
// объекта v2. Легкий модуль: его берут экраны и старый роут плана, тяжелый plan.ts им не нужен.
export function staryyPlan(raw: unknown): any[] {
  if (Array.isArray(raw)) return raw
  const s = raw && typeof raw === 'object' ? (raw as any).staryy : null
  return Array.isArray(s) ? s : []
}
