(() => {
  const system = matchMedia('(prefers-color-scheme: dark)')
  try { localStorage.removeItem('world-atlas-appearance') } catch {}
  function apply() {
    document.documentElement.dataset.theme = system.matches ? 'Dark' : 'Light'
    let meta = document.querySelector('meta[name="theme-color"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.append(meta)
    }
    meta.content = system.matches ? '#13292e' : '#f2f3eb'
    window.dispatchEvent(new Event('atlas-theme'))
  }
  apply()
  system.addEventListener('change', apply)
})()

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(console.warn))
}
