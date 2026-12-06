import {validateCatalog,normalize} from './research.js'
import {modes} from './modes.js'
const by=id=>document.getElementById(id)
const node=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e}
const box=(cls,...children)=>{const d=node('div',undefined,cls);d.append(...children);return d}
const link=(text,url)=>{const a=node('a',text);if(/^https?:\/\//i.test(url)||url.startsWith('./?model='))a.href=url;return a}
const metric=(label,value,note)=>box('research-metric',node('span',label),node('strong',value),node('small',note))
async function init(){
 const [catalog,ledger]=await Promise.all(['catalog.json','source-review.json'].map(async path=>{const r=await fetch(path);if(!r.ok)throw Error('Missing '+path);return r.json()}))
 const report=validateCatalog(catalog,modes),review=new Map(ledger.records.map(r=>[r.source_id,r])),bySource=new Map(catalog.sources.map(s=>[s.id,catalog.scales.filter(m=>m.source_ids.includes(s.id))]))
 const referenced=new Set(catalog.scales.flatMap(m=>m.source_ids)),unlinked=catalog.sources.filter(s=>!referenced.has(s.id))
 by('source-metrics').replaceChildren(metric('Documented models',catalog.scales.length,'Original annotations retained'),metric('References',catalog.sources.length,'Metadata checked'),metric('Structural issues',report.issues.length,'Not a primary-source audit'),metric('Newly reviewed',review.size,'Indexed source text'))
 by('source-status').textContent=ledger.scope+' '+unlinked.length+' unreferenced source records.'
 by('source-issues').replaceChildren(...report.issues.map(i=>node('p',i.id+' · '+i.message)))
 by('source-recent').replaceChildren(...ledger.records.map(r=>{
  const s=catalog.sources.find(x=>x.id===r.source_id)
  return box('source-card',node('strong',s?.citation||r.source_id),node('small',r.reviewed+' · '+r.access),node('p',r.pitch_names.join(' – ')+' → '+r.intervals_cents.join(' · ')+'¢'),node('p',r.limitations),link('Source record',s?.url||''),link('Open model','./?model='+encodeURIComponent(r.model_id)))
 }))
 let limit=20
 function render(){
  const q=normalize(by('source-search').value).trim(),filter=by('source-filter').value
  const filtered=catalog.sources.filter(s=>{
   if(filter==='recent'&&!review.has(s.id)||filter==='prior'&&review.has(s.id))return false
   const models=bySource.get(s.id)||[]
   return normalize([s.id,s.citation,s.url,...models.flatMap(m=>[m.name,m.id,m.audit_status,m.audit_note])].join(' ')).includes(q)
  })
  by('source-count').textContent='Showing '+Math.min(limit,filtered.length)+' of '+filtered.length+' sources.'
  by('source-list').replaceChildren(...filtered.slice(0,limit).map(s=>{
   const linked=bySource.get(s.id)||[],entry=node('details',undefined,'source-card'),summary=node('summary',s.citation)
   entry.append(summary,node('small',(review.has(s.id)?'Reviewed in this expansion · indexed text':'Earlier review annotations · not reread in this expansion')+' · '+linked.length+' linked models'),link('Open cited source',s.url))
   for(const m of linked)entry.append(box('source-model',link(m.name+' · '+m.id,'./?model='+encodeURIComponent(m.id)),node('small',m.audit_status),node('p',m.audit_note)))
   return entry
  }))
  by('source-more').hidden=filtered.length<=limit
 }
 by('source-search').oninput=()=>{limit=20;render()};by('source-filter').onchange=()=>{limit=20;render()};by('source-more').onclick=()=>{limit+=20;render()};render()
}
init().catch(()=>{by('source-status').textContent='Catalog source audit unavailable. Please reload.'})
