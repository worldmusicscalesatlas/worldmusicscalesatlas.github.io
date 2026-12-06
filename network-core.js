import {distance} from './research.js'
export function distanceMatrix(models,penalty=100){
 const sorted=[...models].sort((a,b)=>a.id.localeCompare(b.id)),n=sorted.length,values=new Float64Array(n*n)
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
  const d=distance(sorted[i],sorted[j],penalty)
  values[i*n+j]=values[j*n+i]=d===null?NaN:d
 }
 return {models:sorted,values,n,index:new Map(sorted.map((m,i)=>[m.id,i]))}
}
export function lookupDistance(matrix,a,b){return matrix.values[matrix.index.get(a)*matrix.n+matrix.index.get(b)]}
export function clustersAt(matrix,threshold){
 if(!Number.isFinite(threshold)||threshold<0)throw Error('Invalid threshold')
 const {models,values,n}=matrix,parent=Array.from({length:n},(_,i)=>i)
 const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(values[i*n+j]<=threshold){const a=root(i),b=root(j);if(a!==b)parent[b]=a}
 const groups=new Map()
 for(let i=0;i<n;i++){const r=root(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(models[i])}
 return [...groups.values()].sort((a,b)=>b.length-a.length||a[0].id.localeCompare(b[0].id)).map((members,i)=>({id:i+1,members}))
}
export function neighborhood(matrix,anchorId,threshold,eligibleIds,limit=10){
 const anchor=matrix.models[matrix.index.get(anchorId)]
 if(!anchor)return {nodes:[],edges:[],total:0}
 const matches=matrix.models.filter(m=>m.id!==anchorId&&(!eligibleIds||eligibleIds.has(m.id))).map(model=>({model,distance:lookupDistance(matrix,anchorId,model.id)})).filter(p=>Number.isFinite(p.distance)&&p.distance<=threshold).sort((a,b)=>a.distance-b.distance||a.model.id.localeCompare(b.model.id))
 const nodes=[{model:anchor,distance:0},...matches.slice(0,limit)],edges=[]
 for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){const d=lookupDistance(matrix,nodes[i].model.id,nodes[j].model.id);if(Number.isFinite(d)&&d<=threshold)edges.push({a:i,b:j,distance:d})}
 return {nodes,edges,total:matches.length}
}
export function matrixCSV(matrix){
 const ids=matrix.models.map(m=>m.id)
 return ['model_id,'+ids.map(csvCell).join(','),...ids.map((id,i)=>[csvCell(id),...ids.map((_,j)=>{const d=matrix.values[i*matrix.n+j];return Number.isFinite(d)?String(d):''})].join(','))].join('\n')
}
function csvCell(value){return '"'+String(value).replaceAll('"','""')+'"'}
