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

// One navigation disclosure for all viewport sizes. Static links remain as a no-JavaScript fallback.
document.addEventListener('DOMContentLoaded',()=>{
 const path=location.pathname.slice(atlasRoot.pathname.length),page=path===''||path==='index.html'?'atlas':path.startsWith('scales/')||path.startsWith('traditions/')||path==='reference.html'?'scales':path.replace(/\.html$/,'')
 document.body.dataset.atlasPage=page
 const mast=document.querySelector('header .mast'),original=mast?.querySelector('nav[aria-label="Project"]')
 if(!original)return
 const url=p=>new URL(p,atlasRoot).href
 const make=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e}
 const groups=[
  ['Explore',[['atlas','Atlas',''],['scales','Scales','reference.html'],['search','Search','explore.html#search-panel'],['similar','Similarity','explore.html#similar-panel'],['network','Network','network.html']]],
  ['Your scales',[['workbench','Create','workbench.html'],['collection','Saved scales','workbench.html#scale-library']]],
  ['Information',[['sources','Sources','sources.html'],['methodology','Methodology','explore.html#methodology'],['guide','Guide','guide.html'],['about','About','about.html'],['terms','Terms of use','terms.html'],['privacy','Privacy','terms.html#privacy'],['feedback','Feedback','https://github.com/worldmusicscalesatlas/worldmusicscalesatlas.github.io/issues']]]
 ]
 const nav=make('nav');nav.className='atlas-global-nav';nav.setAttribute('aria-label','Project');nav.id='atlas-global-navigation';nav.hidden=true
 const links=[]
 for(const [heading,items] of groups){
  const section=make('div');section.className='atlas-menu-section'
  const label=make('p',heading);label.className='atlas-menu-heading'
  const list=make('div');list.className='atlas-menu-links'
  for(const [id,title,p] of items){const a=make('a',title);a.href=url(p);links.push([id,a]);list.append(a)}
  section.append(label,list);nav.append(section)
 }
 function current(){
  const hash=location.hash
  if(page==='explore')return hash==='#similar-panel'?'similar':hash==='#methodology'?'methodology':'search'
  if(page==='workbench')return hash==='#scale-library'?'collection':'workbench'
  if(page==='terms'&&hash==='#privacy')return 'privacy'
  return page
 }
 function updateCurrent(){for(const [id,a] of links){if(id===current())a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}}
 updateCurrent()
 const toggle=make('button','Menu');toggle.type='button';toggle.className='atlas-mobile-menu';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',nav.id)
 const close=()=>{nav.hidden=true;toggle.setAttribute('aria-expanded','false')}
 toggle.onclick=()=>{if(nav.hidden){nav.hidden=false;toggle.setAttribute('aria-expanded','true')}else close()}
 nav.addEventListener('click',e=>{if(e.target.closest('a')){close();toggle.focus({preventScroll:true})}})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!nav.hidden){close();toggle.focus()}})
 document.addEventListener('pointerdown',e=>{if(!mast.contains(e.target))close()})
 mast.addEventListener('focusout',e=>{if(e.relatedTarget&&!mast.contains(e.relatedTarget))close()})
 original.replaceWith(toggle,nav)
 const brand=mast.querySelector('.brand');if(brand)brand.href=url('')
 mast.classList.add('atlas-unified-mast')
 const skip=make('a','Skip to content');skip.className='skip';const main=document.querySelector('main');if(main){if(!main.id)main.id='atlas-main';skip.href='#'+main.id;document.body.prepend(skip)}
 // Keep copyright and external author attribution, but move site-wide destinations into Menu.
 const footer=document.querySelector('footer')
 if(footer){
  footer.classList.add('atlas-unified-footer')
  for(const a of footer.querySelectorAll('a')){
   const target=new URL(a.href),text=a.textContent
   if(text.includes('©')){a.replaceWith(make('span',text.split(' · Terms')[0]));continue}
   if(target.origin===atlasRoot.origin||text.trim()==='Feedback')a.remove()
  }
 }
 function openCollection(){if(location.hash==='#scale-library'){const library=document.querySelector('#scale-library');if(library)library.open=true}}
 openCollection()
 window.addEventListener('hashchange',()=>{updateCurrent();openCollection();close()})
 window.addEventListener('pageshow',close)
})
