import {esc} from './diagrams.js'
export function provenance(model,regions){
 const region=regions.find(r=>r.id===model.geo_id)
 const location=model.location||region?.label||(model.geo_id==='western'?'Western musical tradition (not geographically assigned)':'Location not specified')
 const anchor=region&&Number.isFinite(region.latitude)&&Number.isFinite(region.longitude)&&Math.abs(region.latitude)<=90&&Math.abs(region.longitude)<=180?{lat:region.latitude,lon:region.longitude}:null
 return {id:model.geo_id,location,region:model.region||'',anchor}
}
export function mapPoint(anchor){return {x:180+anchor.lon,y:90-anchor.lat}}
export function renderProvenanceMap(a,b){
 const items=[a,b],markers=items.map((p,i)=>p.anchor?{...mapPoint(p.anchor),label:String(i+1),role:i?'secondary':'primary'}:null).filter(Boolean)
 if(!markers.length)return '<p class="geo-unmapped">Neither model has a mapped catalog anchor. Their documented geographic context is listed above.</p>'
 let merged=markers.length===2&&a.id===b.id
 if(merged){markers.splice(1);markers[0].label='1+2';markers[0].role='shared'}
 const near=markers.length===2&&Math.hypot(markers[0].x-markers[1].x,markers[0].y-markers[1].y)<25
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
 const ink=markers.map((p,i)=>{
  const x=clamp(p.x+(near?(i?13:-13):0),p.role==='shared'?15:9,p.role==='shared'?345:351),y=clamp(p.y,10,170)
  const moved=x!==p.x||y!==p.y
  const leader=moved?'<path class="geo-leader" d="M'+p.x+' '+p.y+' L'+x+' '+y+'"/><circle class="geo-anchor-dot" cx="'+p.x+'" cy="'+p.y+'" r="1.7"/>':''
  const shape=p.role==='shared'?'<rect x="'+(x-13)+'" y="'+(y-8)+'" width="26" height="16" rx="8"/>':p.role==='secondary'?'<rect x="'+(x-7)+'" y="'+(y-7)+'" width="14" height="14" rx="3"/>':'<circle cx="'+x+'" cy="'+y+'" r="8"/>'
  return '<g class="geo-marker geo-'+p.role+'" data-role="'+p.role+'">'+leader+shape+'<text x="'+x+'" y="'+y+'">'+p.label+'</text></g>'
 }).join('')
 const desc=items.map((p,i)=>(i+1)+': '+p.location+(p.anchor?' (approximate catalog anchor)':' (no mapped anchor)')).join('; ')
 return '<svg class="geo-world" viewBox="0 0 360 180" role="img" aria-label="'+esc(desc)+'"><image href="globe-relief.jpg" width="360" height="180" preserveAspectRatio="none"/>'+ink+'</svg>'+
 (merged?'<p class="geo-note">Both models share the same catalog region and navigation anchor.</p>':'')+
 (markers.length===1&&!merged?'<p class="geo-note">Only the model with a documented catalog anchor is marked.</p>':'')
}
