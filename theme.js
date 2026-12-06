const atlasRoot = new URL('./', document.currentScript.src);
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
  window.addEventListener('load', () => navigator.serviceWorker.register(new URL('sw.js',atlasRoot)).catch(console.warn))
}

// Shared navigation on interactive, informational and generated reference pages.
// The original static links remain as a no-JavaScript fallback.
document.addEventListener('DOMContentLoaded',()=>{
 const path=location.pathname.slice(atlasRoot.pathname.length),page=path===''||path==='index.html'?'atlas':path.startsWith('scales/')||path.startsWith('traditions/')||path==='reference.html'?'scales':path.replace(/\.html$/,'')
 document.body.dataset.atlasPage=page
 const mast=document.querySelector('header .mast'),original=mast?.querySelector('nav[aria-label="Project"]')
 if(!original)return
 const url=p=>new URL(p,atlasRoot).href
 const make=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e}
 const groups=[['atlas','Atlas',''],['scales','Scales','reference.html'],['explore','Explorer','explore.html'],['network','Network','network.html'],['workbench','Create','workbench.html']]
 const secondary=[['lab','Research','lab.html'],['sources','Sources','sources.html'],['methodology','Methodology','explore.html#methodology'],['guide','Guide','guide.html'],['about','About','about.html'],['terms','Terms','terms.html']]
 const makeLink=([id,label,p])=>{const a=make('a',label);a.href=url(p);if(id===page)a.setAttribute('aria-current','page');return a}
 const nav=make('nav');nav.className='atlas-global-nav';nav.setAttribute('aria-label','Project')
 nav.append(...groups.map(makeLink))
 const more=make('details');more.className='atlas-more-nav';const summary=make('summary','More');const menu=make('div');menu.className='atlas-more-links';menu.append(...secondary.map(makeLink));more.append(summary,menu);nav.append(more)
 if(secondary.some(([id])=>id===page))summary.classList.add('atlas-current-group')
 const toggle=make('button','Menu');toggle.type='button';toggle.className='atlas-mobile-menu';toggle.setAttribute('aria-expanded','false');nav.id='atlas-global-navigation';toggle.setAttribute('aria-controls',nav.id)
 const close=()=>{nav.classList.remove('atlas-menu-open');toggle.setAttribute('aria-expanded','false');more.open=false}
 toggle.onclick=()=>{const open=!nav.classList.contains('atlas-menu-open');nav.classList.toggle('atlas-menu-open',open);toggle.setAttribute('aria-expanded',String(open))}
 nav.addEventListener('click',e=>{if(e.target.closest('a'))close()})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(more.open||nav.classList.contains('atlas-menu-open'))){close();if(matchMedia('(max-width:760px)').matches)toggle.focus();else summary.focus()}})
 document.addEventListener('pointerdown',e=>{if(!mast.contains(e.target))close()})
 original.replaceWith(toggle,nav)
 const brand=mast.querySelector('.brand');if(brand)brand.href=url('')
 mast.classList.add('atlas-unified-mast')
 const skip=make('a','Skip to content');skip.className='skip';const main=document.querySelector('main');if(main){if(!main.id)main.id='atlas-main';skip.href='#'+main.id;document.body.prepend(skip)}
 const footer=document.querySelector('footer')
 if(footer){footer.classList.add('atlas-unified-footer');const help=make('div');help.className='atlas-footer-links';help.append(...secondary.filter(([id])=>['lab','sources','guide','about'].includes(id)).map(makeLink),makeLink(['privacy','Privacy','terms.html#privacy']));footer.append(help)}
})

document.addEventListener('DOMContentLoaded',()=>{
 // Compact mobile shortcuts are hidden during instrument use to preserve playing space.
 const body=document.body,root=document.querySelector('main')
 if(!root||!['atlas','explore','network','workbench','sources','scales','lab'].includes(body.dataset.atlasPage))return
 const bar=document.createElement('nav');bar.className='atlas-bottom-nav';bar.setAttribute('aria-label','Quick navigation')
 for(const [id,title,path,symbol] of [['atlas','Atlas','','◎'],['explore','Search','explore.html','⌕'],['network','Network','network.html','◇'],['workbench','Create','workbench.html','＋'],['collection','Saved','workbench.html#scale-library','☆']]){
  const a=document.createElement('a');a.href=new URL(path,atlasRoot);const icon=document.createElement('span');icon.textContent=symbol;icon.setAttribute('aria-hidden','true');const label=document.createElement('span');label.textContent=title;a.append(icon,label);if(body.dataset.atlasPage===id)a.setAttribute('aria-current','page');bar.append(a)
 }
 body.append(bar)
 if(location.hash==='#scale-library'){const library=document.querySelector('#scale-library');if(library)library.open=true}
 window.addEventListener('hashchange',()=>{if(location.hash==='#scale-library'){const library=document.querySelector('#scale-library');if(library)library.open=true}})
})
