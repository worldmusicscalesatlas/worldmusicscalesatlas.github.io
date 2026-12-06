export function pitches(m){const p=[0];for(const step of m.intervals_cents)p.push(p.at(-1)+step);if(m.circle_ready)p.pop();return p}

export function distance(a,b,penalty=100){if(a.circle_ready!==b.circle_ready)return null;if(!Number.isFinite(penalty)||penalty<=0)throw new Error('Invalid unmatched-pitch penalty');const x=pitches(a),y=pitches(b);let prev=y.map((_,j)=>(j+1)*penalty);prev.unshift(0);for(let i=1;i<=x.length;i++){const row=[i*penalty];for(let j=1;j<=y.length;j++)row[j]=Math.min(prev[j]+penalty,row[j-1]+penalty,prev[j-1]+Math.abs(x[i-1]-y[j-1]));prev=row}return prev[y.length]/Math.max(x.length,y.length)}

export function rankMatches(anchor,models,penalty=100){return models.filter(m=>m.id!==anchor.id&&m.circle_ready===anchor.circle_ready).map(model=>({model,distance:distance(anchor,model,penalty)})).sort((a,b)=>a.distance-b.distance||a.model.id.localeCompare(b.model.id))}

export function normalize(value){return String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()}

export function microtonal(m){return pitches(m).some(p=>Math.abs(p-Math.round(p/100)*100)>.01)}

export function filterModels(models,filters={},regionLabels={}){const terms=normalize(filters.query).trim().split(/\s+/).filter(Boolean);return models.filter(m=>{const hay=normalize([m.id,m.name,m.local_script,m.variant,m.tradition,m.category,m.region,m.location,m.geo_id,regionLabels[m.geo_id],m.tuning_model,m.audit_status].filter(Boolean).join(' '));return terms.every(t=>hay.includes(t))&&(!filters.region||m.geo_id===filters.region)&&(!filters.count||m.notes_count===Number(filters.count))&&(!filters.tuning||(m.tuning_model||'Built-in 12-TET')===filters.tuning)&&(!filters.audit||(m.audit_status||'Built-in theoretical reference')===filters.audit)&&(!filters.span||(m.circle_ready?'octave':'open')===filters.span)&&(!filters.micro||(microtonal(m)?'micro':'equal')===filters.micro)})}

export function validateCatalog(catalog,modes=[]){const issues=[],invalid=new Set(),check=(id,msg)=>{issues.push({id,message:msg});invalid.add(id)};const {scales,regions,sources}=catalog;const ids=new Set(),sourceIds=new Set(sources.map(s=>s.id)),regionMap=new Map(regions.map(r=>[r.id,r]));const duplicate=(items,type)=>{const seen=new Set();for(const item of items){if(!item.id||seen.has(item.id))issues.push({id:item.id||'(missing)',message:'Missing or duplicate '+type+' identifier'});seen.add(item.id)}};duplicate(sources,'source');duplicate(regions,'region');for(const s of sources){if(!s.citation||!/^https?:\/\//i.test(s.url||''))issues.push({id:s.id,message:'Missing citation or HTTP(S) source URL'})}for(const m of [...scales,...modes]){const id=m.id||'(missing)';if(!m.id||ids.has(id))check(id,'Missing or duplicate model identifier');ids.add(id);if(!m.name||typeof m.circle_ready!=='boolean')check(id,'Missing name or span classification');const steps=m.intervals_cents;if(!Array.isArray(steps)||!steps.length||steps.some(v=>!Number.isFinite(v)||v<=0)){check(id,'Intervals must be positive finite numbers');continue}if(m.notes_count!==steps.length+(m.circle_ready?0:1))check(id,'Pitch count inconsistent with span classification');if(m.circle_ready&&Math.abs(steps.reduce((a,b)=>a+b,0)-1200)>.001)check(id,'Octave closure differs from 1200 cents by more than 0.001 cent');if(m.geo_id!=='western'){if(!regionMap.get(m.geo_id)?.model_ids?.includes(id))check(id,'Missing regional membership');if(!Array.isArray(m.source_ids)||!m.source_ids.length||m.source_ids.some(s=>!sourceIds.has(s)))check(id,'Missing or unresolved source identifiers');if(!m.audit_status||!m.audit_note)check(id,'Missing source-review annotation')}}for(const r of regions){for(const id of r.model_ids||[]){if(!scales.some(m=>m.id===id&&m.geo_id===r.id))issues.push({id,message:'Regional model reference does not resolve: '+r.id})}}return {issues,invalid:[...invalid],total:scales.length+modes.length,documented:scales.length,sources:sources.length,regions:regions.length}}

// Ordered positional comparison; unlike the edit distance, degree deviations require equal cardinality.
export function comparisonStats(a,b,penalty=100,tolerance=.01){
 const x=pitches(a),y=pitches(b),compatible=a.circle_ready===b.circle_ready;
 if(!Number.isFinite(tolerance)||tolerance<0)throw Error('Invalid overlap tolerance');
 const extent=Math.max(a.intervals_cents.reduce((s,v)=>s+v,0),b.intervals_cents.reduce((s,v)=>s+v,0));
 if(!compatible)return {x,y,extent,compatible,distance:null,shared:null,overlap:null,deviations:null,mean:null,max:null};
 let i=0,j=0,shared=0;
 while(i<x.length&&j<y.length){if(Math.abs(x[i]-y[j])<=tolerance){shared++;i++;j++}else if(x[i]<y[j])i++;else j++}
 const deviations=x.length===y.length?x.map((v,i)=>y[i]-v):null;
 return {x,y,extent,compatible,distance:distance(a,b,penalty),shared,overlap:100*shared/(x.length+y.length-shared),deviations,mean:deviations?deviations.reduce((s,v)=>s+Math.abs(v),0)/deviations.length:null,max:deviations?Math.max(...deviations.map(Math.abs)):null};
}

// The alternative-reference search is explicitly opt-in and returns the chosen
// input rotation rather than inferring a cultural tonic or a probability.
export function rankReferenceCandidates(candidates,models,penalty=100){
 return models.filter(m=>m.id!==candidates[0].model.id&&m.circle_ready===candidates[0].model.circle_ready).map(model=>{
  let best=null
  for(const candidate of candidates){const d=distance(candidate.model,model,penalty);if(best===null||d<best.distance)best={model,distance:d,referenceDegree:candidate.degree,referenceOffset:candidate.offset,referenceModel:candidate.model}}
  return best
 }).sort((a,b)=>a.distance-b.distance||a.model.id.localeCompare(b.model.id))
}
