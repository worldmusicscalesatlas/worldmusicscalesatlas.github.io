import {pitches,distance,microtonal,rankMatches} from './research.js'
import {customModel,referenceCandidates} from './workbench-core.js'
const sum=a=>a.reduce((s,x)=>s+x,0)
const mean=a=>a.length?sum(a)/a.length:null
const rms=a=>Math.sqrt(mean(a.map(x=>x*x))||0)
export const signature=m=>JSON.stringify([m.circle_ready,m.intervals_cents])
export function catalogStats(models,{weight='record',binWidth=25}={}){
 if(!['record','signature','region'].includes(weight)||![10,25,50,100].includes(binWidth))throw Error('Invalid summary settings')
 const counts=new Map(),key=m=>weight==='signature'?signature(m):weight==='region'?(m.geo_id||'unmapped'):m.id
 for(const m of models)counts.set(key(m),(counts.get(key(m))||0)+1)
 const bins=new Map(),regions=new Map(),pitchCounts=new Map(),evidence=new Map()
 let total=0,micro=0,steps=0
 const add=(map,k,w)=>map.set(k,(map.get(k)||0)+w)
 for(const m of models){
  const w=1/counts.get(key(m));total+=w;micro+=microtonal(m)?w:0;steps+=m.intervals_cents.length
  add(regions,m.region||'Built-in reference',w);add(pitchCounts,m.notes_count,w);add(evidence,m.audit_status||'Built-in theoretical reference',w)
  // Each model contributes total weight w, independent of its pitch count.
  for(const s of m.intervals_cents)add(bins,Math.floor(s/binWidth)*binWidth,w/m.intervals_cents.length)
 }
 const sorted=(m)=>[...m].sort((a,b)=>typeof a[0]==='number'?a[0]-b[0]:b[1]-a[1]||a[0].localeCompare(b[0]))
 return {records:models.length,unique:new Set(models.map(signature)).size,locations:new Set(models.map(m=>m.geo_id||'unmapped')).size,total,micro:total?100*micro/total:0,steps,binWidth,bins:sorted(bins),regions:sorted(regions),pitchCounts:sorted(pitchCounts),evidence:sorted(evidence)}
}
export function edoFit(model,n){
 if(!Number.isInteger(n)||n<2||n>120)throw Error('EDO must be between 2 and 120')
 const grid=1200/n,rows=pitches(model).map(p=>{const step=Math.round(p/grid),target=step*grid;return {p,step,target,error:target-p}})
 const steps=rows.map(r=>model.circle_ready?r.step%n:r.step),collisions=steps.length-new Set(steps).size
 return {n,rows,rms:rms(rows.map(r=>r.error)),max:Math.max(...rows.map(r=>Math.abs(r.error))),collisions}
}
export function edoRanking(model,min=5,max=72){
 return Array.from({length:max-min+1},(_,i)=>edoFit(model,min+i)).sort((a,b)=>a.collisions-b.collisions||a.rms-b.rms||a.n-b.n)
}
// Nearest ratio from a finite, explicit numerator/denominator search, not inferred intonation.
export function ratioFit(cents,limit=16){
 if(!Number.isFinite(cents)||cents<0||![8,16,32].includes(limit))throw Error('Invalid ratio search')
 const octave=Math.floor(cents/1200),local=cents-1200*octave
 let best=null
 for(let b=1;b<=limit;b++)for(let a=b;a<=Math.min(2*b,limit);a++){
  const target=1200*Math.log2(a/b)+1200*octave,error=target-cents
  if(!best||Math.abs(error)<Math.abs(best.error)-1e-10||(Math.abs(Math.abs(error)-Math.abs(best.error))<1e-10&&a+b<best.a+best.b))best={a,b,octave,target,error}
 }
 return best
}
export function pairAnalysis(a,b,penalty=100){
 const fixed=distance(a,b,penalty)
 if(fixed===null)return {fixed,rotated:null}
 let rotated={distance:fixed,degree:0}
 for(const c of referenceCandidates(a)){const d=distance(c.model,b,penalty);if(d<rotated.distance-1e-9)rotated={distance:d,degree:c.degree}}
 return {fixed,rotated}
}
// A deterministic stress test, not Monte Carlo probabilities or a confidence interval.
export function sensitivity(model,models,tolerance=10){
 if(![0,5,10,20].includes(tolerance))throw Error('Invalid sensitivity tolerance')
 const p=pitches(model),scenarios=[]
 for(const pattern of [0,1,-1,2,-2]){
  const values=p.map((v,i)=>{if(!i)return 0;const gap=Math.min(v-p[i-1],i<p.length-1?p[i+1]-v:model.circle_ready?1200-v:Infinity);return v+Math.sign(pattern)*(Math.abs(pattern)===2?(i%2?1:-1):1)*Math.min(tolerance,gap*.4)})
  const m={...model,intervals_cents:[...values,...(model.circle_ready?[1200]:[])].slice(1).map((v,i)=>v-values[i])}
  for(const penalty of [50,100,200])scenarios.push({pattern,penalty,ranking:rankMatches(m,models,penalty)})
 }
 const wins=new Map()
 for(const s of scenarios){const best=s.ranking[0]?.distance;if(best===undefined)continue;for(const r of s.ranking.filter(r=>r.distance<=best+1e-7))wins.set(r.model.id,(wins.get(r.model.id)||0)+1)}
 return {scenarios:scenarios.length,winners:[...wins].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))}
}
export function distanceGrid(models,penalty=100){
 if(models.length>30)throw Error('Select at most 30 models')
 const grid=models.map((m,i)=>models.map((n,j)=>j<i?null:distance(m,n,penalty)))
 for(let i=0;i<grid.length;i++)for(let j=0;j<i;j++)grid[i][j]=grid[j][i]
 return grid
}
// Average linkage on the existing dissimilarity; no Euclidean assumption.
export function averageLinkage(grid){
 let groups=grid.map((_,i)=>({members:[i],label:String(i+1)})),merges=[]
 if(grid.some((row,i)=>row.length!==grid.length||row.some(v=>!Number.isFinite(v))))return []
 while(groups.length>1){
  let best=null
  for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
   const x=groups[i],y=groups[j],d=mean(x.members.flatMap(a=>y.members.map(b=>grid[a][b])))
   if(!best||d<best.distance)best={i,j,distance:d,left:x.label,right:y.label,members:[...x.members,...y.members]}
  }
  const label='('+best.left+', '+best.right+')';merges.push({...best,label});groups=groups.filter((_,i)=>i!==best.i&&i!==best.j);groups.push({members:best.members,label})
 }
 return merges
}
// PCA only for a common fixed-cardinality pitch-position vector; centered, not standardized.
// Jacobi eigensolver on a small symmetric covariance matrix, sorted by eigenvalue.
export function pitchPCA(models){
 if(models.length<3||models.some(m=>!m.circle_ready||m.notes_count!==models[0].notes_count))return null
 const x=models.map(m=>pitches(m).slice(1)),d=x[0].length
 if(d<2||d>24)return null
 const means=x[0].map((_,j)=>mean(x.map(r=>r[j]))),z=x.map(r=>r.map((v,j)=>v-means[j]))
 const a=means.map((_,i)=>means.map((_,j)=>sum(z.map(r=>r[i]*r[j]))/(x.length-1))),v=means.map((_,i)=>means.map((_,j)=>i===j?1:0))
 for(let k=0;k<100*d*d;k++){
  let p=0,q=1,max=0
  for(let i=0;i<d;i++)for(let j=i+1;j<d;j++)if(Math.abs(a[i][j])>max){max=Math.abs(a[i][j]);p=i;q=j}
  if(max<1e-8)break
  const theta=.5*Math.atan2(2*a[p][q],a[q][q]-a[p][p]),c=Math.cos(theta),s=Math.sin(theta),ap=a[p][p],aq=a[q][q],off=a[p][q]
  for(let i=0;i<d;i++)if(i!==p&&i!==q){const u=a[i][p],w=a[i][q];a[i][p]=a[p][i]=c*u-s*w;a[i][q]=a[q][i]=s*u+c*w}
  a[p][p]=c*c*ap-2*s*c*off+s*s*aq;a[q][q]=s*s*ap+2*s*c*off+c*c*aq;a[p][q]=a[q][p]=0
  for(let i=0;i<d;i++){const u=v[i][p],w=v[i][q];v[i][p]=c*u-s*w;v[i][q]=s*u+c*w}
 }
 const order=means.map((_,i)=>i).sort((i,j)=>a[j][j]-a[i][i]),total=sum(order.map(i=>Math.max(0,a[i][i])))
 if(total<1e-9)return null
 const axes=order.slice(0,2).map(i=>v.map(r=>r[i]))
 return {points:z.map((r,i)=>({id:models[i].id,x:sum(r.map((t,j)=>t*axes[0][j])),y:sum(r.map((t,j)=>t*axes[1][j]))})),explained:order.slice(0,2).map(i=>100*Math.max(0,a[i][i])/total),means,axes}
}
