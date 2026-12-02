export default async function (p, snap) {
  const go = async u => { await p.goto('http://127.0.0.1:3011' + u, { waitUntil: 'networkidle' }) }
  const tap = async (t, exact = false) => { const l = p.getByText(t, { exact }).first(); await l.scrollIntoViewIfNeeded(); await l.click(); await p.waitForTimeout(700) }
  await go('/dashboard/make'); await snap('make', false)
  await tap('Другой формат'); await snap('format-list', false)
  await tap('Все форматы'); await snap('format-all', false)
  await go('/dashboard/make'); await tap('Своя мысль', true); await snap('svoya-mysl', false)
  await go('/dashboard/content-plan'); await snap('blog', true)
  await tap('Без рубрики'); await snap('rubrika', false)
  await go('/dashboard/osnova/profil'); await snap('profil', false)
  await go('/dashboard/osnova/profil/krug?k=terapiya'); await p.waitForTimeout(6000); await snap('krug', false)
}
