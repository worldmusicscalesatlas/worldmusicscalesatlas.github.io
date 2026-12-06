// Explicitly separate data-integrity checks from evidence-level review.
export function frequencyCheck(m){
 const hz=m.source_frequencies_hz
 if(!Array.isArray(hz))return null
 if(hz.length!==m.notes_count||hz.some((v,i)=>!Number.isFinite(v)||v<=0||(i&&v<=hz[i-1])))return {id:m.id,result:'Review required',method:'Invalid stored frequencies'}
 const p=hz.map(v=>Math.round(1200*Math.log2(v/hz[0]))),rounded=p.slice(1).map((v,i)=>v-p[i]),exact=hz.slice(1).map((v,i)=>1200*Math.log2(v/hz[i]))
 const matches=iv=>iv.length===m.intervals_cents.length&&iv.every((v,i)=>Math.abs(v-m.intervals_cents[i])<1e-7)
 return {id:m.id,result:matches(rounded)||matches(exact)?'Reproduced':'Review required',method:matches(rounded)?'Rounded cumulative cents':matches(exact)?'Exact adjacent ratios':'Different conversion; inspect source'}
}
export function evidenceSummary(catalog,ledger){
 const models=catalog.scales,pending=models.filter(m=>/pending/i.test(m.audit_status)),frequencies=models.map(frequencyCheck).filter(Boolean)
 const counts=new Map()
 for(const m of models)counts.set(m.audit_status,(counts.get(m.audit_status)||0)+1)
 return {pending,frequencies,counts:[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])),database:ledger.database_checks||[],primary:ledger.primary_records||[]}
}
