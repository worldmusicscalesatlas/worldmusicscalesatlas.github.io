import {positions,fmt,names,nearest,signed} from './theory.js'
import {esc} from './diagrams.js'

const colors=['#527f95','#796d99','#48836f','#a36e42','#5579a4','#98724c','#98627d']
export const intervalColor=step=>Number.isFinite(step)?colors[Math.min(colors.length-1,Math.max(0,Math.floor(step/50)))]:null
const point=(c,r)=>[180+r*Math.sin(c*Math.PI/600),180-r*Math.cos(c*Math.PI/600)]
const pitchName=(c,t,pref)=>{
 const absolute=c+t*100, equal=nearest(absolute), offset=absolute-equal
 return names(pref)[((equal/100)%12+12)%12]+(Math.abs(offset)<.001?'':offset>0?'↑':'↓')
}
export function nearestDegree(pitches,position,cyclic){
 let best
 pitches.forEach((p,index)=>{
  let delta=p-position
  if(cyclic)delta=((delta+1800)%1200)-600
  if(!best||Math.abs(delta)<Math.abs(best.delta))best={index,delta}
 })
 return best
}
const isOctave=m=>m.circle_ready&&Math.abs(positions(m.intervals_cents).at(-1)-1200)<.001
function endpointMarker(m,layer,pitches,extent,tonic,pref){
 const index=pitches.length-1,c=pitches[index],x=12+c/extent*336,y=22+layer*44+12
 const name='Play final pitch · '+m.name+' · '+pitchName(c,tonic,pref)+' · '+fmt(c)+'¢'
 return '<g tabindex="0" role="button" data-endpoint-layer="'+layer+'" data-endpoint-index="'+index+'" aria-label="'+esc(name)+'"><title>'+esc(name)+'</title><circle class="endpoint-hit" cx="'+x+'" cy="'+y+'" r="10" fill="transparent"/><circle class="endpoint-mark" cx="'+x+'" cy="'+y+'" r="4.3" fill="var(--card)" stroke="var(--text)" stroke-width="1.5" pointer-events="none"/></g>'
}
export function comparisonGraphic(primary,secondary,tonic,pref,dial){
 const models=secondary?[primary,secondary]:[primary]
 const circular=models.every(isOctave)
 const sets=models.map(m=>positions(m.intervals_cents))
 const extent=Math.max(...sets.map(p=>p.at(-1)))
 const layers=models.map((m,layer)=>{
  const radius=layer?88:114, thickness=layer?22:24
  return m.intervals_cents.map((step,i)=>{
   const start=sets[layer][i],end=start+step
   const fill=intervalColor(step)
   const note=pitchName(start,tonic,pref)
   const name='Play pitch · '+(layer?'Comparison':'Primary')+' · '+m.name+' · degree '+(i+1)+' · '+note+' · '+fmt(start)+(m.reference_pitch_only?'¢ from reference pitch · step ':'¢ from tonic · step ')+fmt(step)+'¢'
   const attributes='tabindex="0" role="button" data-layer="'+layer+'" data-degree="'+i+'" aria-label="'+esc(name)+'"'
   if(!circular){
    const x=12+start/extent*336,w=step/extent*336,y=22+layer*44
    return '<g '+attributes+'><title>'+esc(name)+'</title><rect x="'+x+'" y="'+y+'" width="'+w+'" height="24" fill="'+fill+'" stroke="var(--bg)"/></g>'
   }
   const [x,y]=point(start,158),[bx,by]=point(start,136),[ix,iy]=point(start,68),[cx,cy]=point(start+step/2,radius)
   const path='M'+point(start,radius)+' A'+radius+' '+radius+' 0 '+(step>600?1:0)+' 1 '+point(end,radius)
   const intervalLabel=step>125&&fmt(step).length<=4?'<text class="onarc" x="'+cx+'" y="'+cy+'" font-size="10">'+fmt(step)+'¢</text>':''
   return '<g '+attributes+'><title>'+esc(name)+'</title><path d="'+path+'" fill="none" stroke="'+fill+'" stroke-width="'+thickness+'"/><path d="M'+point(start,radius-thickness/2)+' L'+point(start,radius+thickness/2)+'" stroke="var(--bg)"/>'+intervalLabel+(layer?'<text class="inner-pitch-name" x="'+ix+'" y="'+iy+'">'+esc(note)+'</text>':'<g class="pitch-label'+(i===0?' pitch-reference':'')+'" aria-hidden="true"><circle class="degree-dot" cx="'+bx+'" cy="'+by+'" r="8" fill="'+fill+'"/><text class="degree-number" x="'+bx+'" y="'+by+'">'+(i+1)+'</text><text class="pitch-name" x="'+x+'" y="'+y+'">'+esc(note)+'</text></g>')+'</g>'
  }).join('')+(!circular?endpointMarker(m,layer,sets[layer],extent,tonic,pref):'')
 }).join('')
 if(!circular)return '<svg class="wheel span-dial" viewBox="91 91 178 178" aria-label="Transpose reference pitch">'+dial+'</svg><div class="span-comparison"><strong>Measured spans · shared cent axis</strong><svg viewBox="0 0 360 108" aria-label="Pitch distances from the shared reference pitch">'+layers+'</svg><small>0¢ to '+fmt(extent)+'¢ · '+models.map((m,i)=>esc(m.name)+' ends at '+fmt(sets[i].at(-1))+'¢').join(' · ')+'</small></div>'
 return '<svg class="wheel comparative" viewBox="0 0 360 360" aria-label="Intervals measured clockwise from the shared reference pitch">'+layers+'<g transform="translate(180 180) scale('+(secondary ? .68 : 1.19)+') translate(-180 -180)">'+dial+'</g></svg>'
}

// A read-only pitch-class monitor for touch playing. It uses the same scale-degree
// and outgoing-interval colors as the full wheel, never a second tuning model.
export function keyboardMonitor(model,tonic,pref){
 const pitches=positions(model.intervals_cents),cyclic=model.circle_ready
 if(cyclic)pitches.pop()
 const end=positions(model.intervals_cents).at(-1)
 const marks=pitches.map((p,i)=>{
  const fill=intervalColor(model.intervals_cents[i])||'var(--muted)',note=pitchName(p,tonic,pref)
  if(!cyclic){
   const x=12+216*p/end
   return '<g data-monitor-degree="'+i+'"><circle class="monitor-dot" cx="'+x+'" cy="24" r="4" fill="'+fill+'"/><title>'+esc(note+' · '+fmt(p)+'¢')+'</title></g>'
  }
  const [x,y]=point(p,105),[tx,ty]=point(p,137)
  return '<g data-monitor-degree="'+i+'" class="'+(i===0?'monitor-reference':'')+'"><circle class="monitor-dot" cx="'+x+'" cy="'+y+'" r="13" fill="'+fill+'"/><text class="monitor-number" x="'+x+'" y="'+y+'">'+(i+1)+'</text><text class="monitor-note" x="'+tx+'" y="'+ty+'">'+esc(note)+'</text></g>'
 }).join('')
 return cyclic?'<svg viewBox="22 22 316 316" role="img" aria-label="Primary scale pitch positions"><circle cx="180" cy="180" r="105" class="monitor-track"/>'+marks+'<text class="monitor-center" x="180" y="175">Pitch map</text><text class="monitor-center-small" x="180" y="195">'+(model.reference_pitch_only?'Reference':'Tonic')+'</text></svg>':'<svg viewBox="0 0 240 48" role="img" aria-label="Primary scale measured pitch positions"><path d="M12 24H228" class="monitor-track"/>'+marks+'</svg>'
}
