import {modes} from './modes.js'
import {filterModels,rankMatches,validateCatalog} from './research.js'
const by=id=>document.getElementById(id)
const query=new URLSearchParams(location.search)
const size=25
const create=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e}
const link=(text,href)=>{const e=create('a',text);e.href=href;return e}
const slug=x=>String(x).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'model'
const modelLink=m=>link(m.name+(m.local_script?' · '+m.local_script:''),'scales/'+slug(m.id)+'.html')
const modelLabel=m=>[m.name,m.variant,m.tradition,m.tuning_model,m.id].filter(Boolean).join(' · ')
const tune=m=>m.tuning_model||'Built-in 12-TET'
const review=m=>m.audit_status||'Built-in theoretical reference'
const td=(tr,...children)=>{const e=create('td');for(const child of children)e.append(child);tr.append(e);return e}
function options(id,values,first){const el=by(id);el.replaceChildren(...(first?[new Option(first,'')]:[]),...values.map(([value,label])=>new Option(label,value)))}
function unique(values){return [...new Set(values)].sort((a,b)=>String(a).localeCompare(String(b),'en')).map(v=>[v,v])}
function rowText(tr,text){td(tr,String(text))}
async function init(){
 const response=await fetch('./catalog.json');if(!response.ok)throw Error('Catalog request failed')
 const catalog=await response.json(),report=validateCatalog(catalog,modes),invalid=new Set(report.invalid)
 const all=[...catalog.scales,...modes].filter(m=>!invalid.has(m.id)).sort((a,b)=>modelLabel(a).localeCompare(modelLabel(b),'en'))
 const labels=Object.fromEntries([...catalog.regions.map(r=>[r.id,r.label]),['western','Western diatonic modes']])
 const regionOptions=[...new Set(all.map(m=>m.geo_id))].map(id=>[id,labels[id]||id]).sort((a,b)=>a[1].localeCompare(b[1],'en'))
 options('region-filter',regionOptions,'All regions / traditions')
 options('count-filter',[...new Set(all.map(m=>m.notes_count))].sort((a,b)=>a-b).map(n=>[n,n]),'All pitch counts')
 options('tuning-filter',unique(all.map(tune)),'All representations')
 options('audit-filter',unique(all.map(review)),'All review statuses')
 options('anchor',all.map(m=>[m.id,modelLabel(m)]),'Choose a reference model')
 by('search').value=query.get('q')||''
 by('search-panel').hidden=false;by('similar-panel').hidden=false
 by('load-status').textContent=all.length+' searchable models'+(report.invalid.length?' ('+report.invalid.length+' invalid models excluded)':'')+'.'
 by('audit-summary').textContent=report.total+' models ('+report.documented+' documented, '+modes.length+' built-in), '+report.regions+' geographical entries and '+report.sources+' sources. '+(report.issues.length?report.issues.length+' structural issue(s) found.':'No structural issues detected by these checks.')
 by('audit-issues').replaceChildren(...report.issues.map(i=>create('li',i.id+': '+i.message)))
 const counts=new Map();for(const m of [...catalog.scales,...modes])counts.set(review(m),(counts.get(review(m))||0)+1)
 by('audit-counts').replaceChildren(...[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([label,count])=>{const tr=create('tr');rowText(tr,label);rowText(tr,count);return tr}))
 let page=0,filtered=[]
 function renderPage(){const max=Math.max(1,Math.ceil(filtered.length/size));page=Math.min(page,max-1)
  by('result-count').textContent=filtered.length+' matching model'+(filtered.length===1?'':'s')
  by('page-count').textContent='Page '+(page+1)+' of '+max;by('prev').disabled=page===0;by('next').disabled=page+1>=max
  by('results').replaceChildren(...filtered.slice(page*size,(page+1)*size).map(m=>{
   const tr=create('tr');td(tr,modelLink(m),create('small',m.variant||m.id));td(tr,m.tradition||labels[m.geo_id],create('small',m.location||labels[m.geo_id]||''));rowText(tr,m.notes_count);td(tr,tune(m),create('small',review(m)))
   const b=create('button','Find similar');b.type='button';b.addEventListener('click',()=>{by('anchor').value=m.id;renderMatches();by('anchor').focus();by('similar-panel').scrollIntoView({block:'start'})});td(tr,link('Open atlas','./?model='+encodeURIComponent(m.id)),create('br'),b);return tr
  }))
 }
 function search(){page=0;filtered=filterModels(all,{query:by('search').value,region:by('region-filter').value,count:by('count-filter').value,tuning:by('tuning-filter').value,audit:by('audit-filter').value,span:by('span-filter').value,micro:by('micro-filter').value},labels);renderPage()}
 function renderMatches(){const anchor=all.find(m=>m.id===by('anchor').value);if(!anchor){by('match-summary').textContent='Select a reference model or choose Find similar in the search results.';by('matches').replaceChildren();return}
  const candidates=by('scope').value==='different'?all.filter(m=>m.geo_id!==anchor.geo_id):all
  const ranked=rankMatches(anchor,candidates,Number(by('penalty').value));by('match-summary').textContent='Showing '+Math.min(20,ranked.length)+' of '+ranked.length+' compatible candidates for '+anchor.name+' ('+(anchor.circle_ready?'octave-closed':'open / non-circular')+').'
  by('matches').replaceChildren(...ranked.slice(0,20).map(({model:m,distance},i)=>{const tr=create('tr');rowText(tr,i+1);td(tr,modelLink(m),create('small',[m.variant,m.tradition,m.location].filter(Boolean).join(' · ')));rowText(tr,distance===0?'0.00':distance<.005?'<0.005':distance.toFixed(2));rowText(tr,m.notes_count);rowText(tr,review(m));td(tr,link('Compare in atlas','./?model='+encodeURIComponent(anchor.id)+'&comparison='+encodeURIComponent(m.id)));return tr}))
 }
 by('filters').addEventListener('submit',e=>e.preventDefault());by('filters').addEventListener('input',search);by('filters').addEventListener('reset',()=>setTimeout(search,0))
 by('prev').onclick=()=>{page--;renderPage()};by('next').onclick=()=>{page++;renderPage()}
 for(const id of ['anchor','penalty','scope'])by(id).addEventListener('change',renderMatches)
 if(all.some(m=>m.id===query.get('model')))by('anchor').value=query.get('model')
 search();renderMatches()
}
init().catch(error=>{console.error(error);by('load-status').textContent='Could not load the catalog. Please reload or use the static reference library.';by('audit-summary').textContent='Validation could not run.'})
