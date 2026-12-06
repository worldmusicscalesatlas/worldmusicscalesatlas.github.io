import {validateCatalog,normalize} from './research.js'
import {modes} from './modes.js'
import {evidenceSummary} from './evidence.js'
const by=id=>document.getElementById(id)
const node=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e}
const box=(cls,...children)=>{const d=node('div',undefined,cls);d.append(...children);return d}
const link=(text,url)=>{const a=node('a',text);if(/^https?:\/\//i.test(url)||url.startsWith('./?model='))a.href=url;return a}
const metric=(label,value,note)=>box('research-metric',node('span',label),node('strong',value),node('small',note))
async function init(){
 const [catalog,ledger]=await Promise.all(['catalog.json','source-review.json'].map(async path=>{const r=await fetch(path);if(!r.ok)throw Error('Missing '+path);return r.json()}))
 const report=validateCatalog(catalog,modes),review=new Map([...ledger.records,...(ledger.primary_records||[])].map(r=>[r.source_id,r])),bySource=new Map(catalog.sources.map(s=>[s.id,catalog.scales.filter(m=>m.source_ids.includes(s.id))]))
 const referenced=new Set(catalog.scales.flatMap(m=>m.source_ids)),unlinked=catalog.sources.filter(s=>!referenced.has(s.id))
 by('source-metrics').replaceChildren(metric('Documented models',catalog.scales.length,'Original annotations retained'),metric('References',catalog.sources.length,'Metadata checked'),metric('Structural issues',report.issues.length,'Not a primary-source audit'),metric('Primary / indexed sources',review.size,'Separate from database checks'))
 by('source-status').textContent='Structural audit: '+report.issues.length+' detected issues · '+unlinked.length+' unreferenced source records.'
 by('source-scope').textContent=ledger.scope
 by('source-issues').replaceChildren(...report.issues.map(i=>node('p',i.id+' · '+i.message)))
 by('source-recent').replaceChildren(...ledger.records.map(r=>{
  const s=catalog.sources.find(x=>x.id===r.source_id)
  return box('source-card',node('strong',s?.citation||r.source_id),node('small',r.reviewed+' · '+r.access),node('p',r.pitch_names.join(' – ')+' → '+r.intervals_cents.join(' · ')+'¢'),node('p',r.limitations),link('Source record',s?.url||''),link('Open model','./?model='+encodeURIComponent(r.model_id)))
 }))
 by('source-table-checks').replaceChildren(...[...(ledger.secondary_transcription_checks||[]),...(ledger.published_interval_checks||[])].map(r=>box('source-card',node('strong',r.model_id+' · '+r.result),node('small',r.scope),node('p',r.intervals_cents.join(' · ')+'¢'),node('p',r.limitations),link('Source',r.url),link('Open model','./?model='+encodeURIComponent(r.model_id)))))
 const evidence=evidenceSummary(catalog,ledger)
 by('evidence-status-list').replaceChildren(...evidence.counts.map(([status,count])=>{const meter=node('progress');meter.max=catalog.scales.length;meter.value=count;meter.setAttribute('aria-label',status);return box('evidence-row',box('evidence-label',node('span',status),node('strong',String(count))),meter)}))
 by('pending-summary').textContent=evidence.pending.length+' models explicitly marked pending in their existing review annotations. These remain unverified at the indicated level.'
 let pendingLimit=30
 function renderPending(){by('pending-models').replaceChildren(...evidence.pending.slice(0,pendingLimit).map(m=>box('source-model',link(m.name+' · '+m.id,'./?model='+encodeURIComponent(m.id)),node('small',m.audit_status))));by('pending-more').hidden=evidence.pending.length<=pendingLimit}
 by('pending-more').onclick=()=>{pendingLimit+=30;renderPending()};renderPending()
 const fIssues=evidence.frequencies.filter(r=>r.result!=='Reproduced'),dIssues=evidence.database.filter(r=>r.result!=='Exact database row match')
 by('frequency-summary').textContent=(evidence.frequencies.length-fIssues.length)+' / '+evidence.frequencies.length+' stored frequency profiles reproduce their numerical intervals using rounded cumulative cents or exact adjacent frequency ratios. This is a calculation check, not an independent measurement.'
 by('frequency-issues').replaceChildren(...fIssues.map(r=>node('p',r.id+' · '+r.method)))
 by('database-summary').textContent=(evidence.database.length-dIssues.length)+' / '+evidence.database.length+' explicitly identified DaMuSc records match the retrieved compilation row exactly. Primary publications remain a separate verification task.'
 by('database-issues').replaceChildren(...dIssues.map(r=>node('p',r.model_id+' · '+r.result)))
 by('source-primary').replaceChildren(...evidence.primary.map(r=>{const m=catalog.scales.find(x=>x.id===r.model_id);return box('source-card',node('strong',m?.name||r.model_id),node('small',r.reviewed+' · '+r.access+' · '+r.scope),node('p',r.frequencies_hz.join(' · ')+' Hz'),node('p',r.limitations),link('Original publication page',r.url),link('Open model','./?model='+encodeURIComponent(r.model_id)))}))
 by('source-exclusions').textContent=(ledger.exclusions||[]).map(r=>r.models.join(' and ')+': '+r.reason).join(' ')
 let limit=20
 function render(){
  const q=normalize(by('source-search').value).trim(),filter=by('source-filter').value
  const filtered=catalog.sources.filter(s=>{
   if(filter==='recent'&&!review.has(s.id)||filter==='prior'&&review.has(s.id))return false
   const models=bySource.get(s.id)||[]
   if(filter==='pending'&&!models.some(m=>/pending/i.test(m.audit_status)))return false
   return normalize([s.id,s.citation,s.url,...models.flatMap(m=>[m.name,m.id,m.audit_status,m.audit_note])].join(' ')).includes(q)
  })
  by('source-count').textContent='Showing '+Math.min(limit,filtered.length)+' of '+filtered.length+' sources.'
  by('source-list').replaceChildren(...filtered.slice(0,limit).map(s=>{
   const linked=bySource.get(s.id)||[],entry=node('details',undefined,'source-card'),summary=node('summary',s.citation)
   entry.append(summary,node('small',(review.has(s.id)?'Review ledger · '+review.get(s.id).access:'Earlier review annotations · not reread in this expansion')+' · '+linked.length+' linked models'),link('Open cited source',s.url))
   for(const m of linked)entry.append(box('source-model',link(m.name+' · '+m.id,'./?model='+encodeURIComponent(m.id)),node('small',m.audit_status),node('p',m.audit_note)))
   return entry
  }))
  by('source-more').hidden=filtered.length<=limit
 }
 by('source-search').oninput=()=>{limit=20;render()};by('source-filter').onchange=()=>{limit=20;render()};by('source-more').onclick=()=>{limit+=20;render()};render()
}
init().catch(()=>{by('source-status').textContent='Catalog source audit unavailable. Please reload.'})
