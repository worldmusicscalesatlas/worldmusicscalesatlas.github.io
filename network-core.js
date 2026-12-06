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

// Group only coincident documented navigation anchors; never invent an origin.
export function geographicGroups(nodes,regions){
 const byId=new Map(regions.map(r=>[r.id,r])),groups=new Map(),unmapped=[]
 for(const n of nodes){
  const r=byId.get(n.model.geo_id),lat=r?.latitude,lon=r?.longitude
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180){unmapped.push(n);continue}
  const key=lat+','+lon
  if(!groups.has(key))groups.set(key,{key,lat,lon,x:(lon+180)*2,y:(90-lat)*2,nodes:[]})
  groups.get(key).nodes.push(n)
 }
 return {groups:[...groups.values()],unmapped}
}
// Small, deterministic offsets only for the marker symbols, with leaders to actual anchors.
export function placeMapMarkers(groups){
 const placed=[],clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
 for(const g of groups){
  let x=clamp(g.x,27,693),y=clamp(g.y,27,333)
  const free=(x,y)=>placed.every(p=>Math.hypot(p.mx-x,p.my-y)>=49)
  if(!free(x,y)){
   let found=false
   for(let radius=50;radius<=300&&!found;radius+=25)for(let k=0;k<16&&!found;k++){
    const angle=k*Math.PI/8,xx=clamp(g.x+radius*Math.cos(angle),27,693),yy=clamp(g.y+radius*Math.sin(angle),27,333)
    if(free(xx,yy)){x=xx;y=yy;found=true}
   }
  }
  placed.push({...g,mx:x,my:y})
 }
 return placed
}

// Descriptive, not perceptually calibrated: display bands for the existing distance.
export function distanceBand(d){
 return d===0?'Identical':d<5?'Near-identical':d<15?'Very close':d<=30?'Moderately close':'Larger distance'
}
// Fit a 2:1 crop, preserving the original equirectangular projection.
// Fall back to the world when points span the date line or most of the globe.
export function fitMap(groups,world=false){
 if(world||!groups.length)return {x:0,y:0,w:720,h:360}
 const xs=groups.map(p=>p.x),ys=groups.map(p=>p.y)
 const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys)
 const w=Math.min(720,Math.max(120,(maxX-minX)*1.45+40,(maxY-minY)*2.9+80))
 const h=w/2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
 return {x:clamp((minX+maxX-w)/2,0,720-w),y:clamp((minY+maxY-h)/2,0,360-h),w,h}
}
export function projectMap(point,view){return {...point,x:(point.x-view.x)*720/view.w,y:(point.y-view.y)*360/view.h}}
 // Cluster screen-near matches at a real representative anchor, never at an invented origin.
 // The selected reference remains separate. Only cluster symbols, not pitch relationships.
export function clusterMapMarkers(groups,referenceId,radius=55){
 const out=[]
 for(const g of groups){
  const isRef=g.nodes.some(n=>n.model.id===referenceId)
  const hit=!isRef&&out.find(p=>!p.isRef&&Math.hypot(p.x-g.x,p.y-g.y)<radius)
  if(hit){hit.nodes.push(...g.nodes);hit.locations.push(g)}
  else out.push({...g,nodes:[...g.nodes],locations:[g],isRef})
 }
 return out
}
export function parseNetworkState(params){
 const one=(key,values,fallback)=>values.includes(params.get(key))?params.get(key):fallback
 const n=params.get('threshold'),threshold=n!==null&&Number.isFinite(Number(n))?Math.max(0,Math.min(100,Math.round(Number(n)/5)*5)):20
 return {model:params.get('model')||'',match:params.get('match')||'',threshold,limit:Number(one('limit',['5','10','20'],'5')),view:one('view',['map','list','compare','clusters'],'map'),group:one('group',['rank','location','tradition','cluster'],'rank'),cross:params.get('cross')==='1',region:params.get('region')||'',count:params.get('count')||'',micro:one('micro',['micro','equal'],'')}
}
