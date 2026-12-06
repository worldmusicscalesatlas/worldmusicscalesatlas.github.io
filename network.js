import {modes} from './modes.js'
import {filterModels,validateCatalog} from './research.js'
import {distanceMatrix,clustersAt,neighborhood,matrixCSV,geographicGroups,placeMapMarkers} from './network-core.js?v=map-1'
import {player} from './sound.js?v=piano-2'
const by=id=>document.getElementById(id),el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
const button=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b}
const link=(text,href,cls)=>{const a=el('a',text,cls);a.href=href;return a}
const box=(cls,...children)=>{const b=el('div',undefined,cls);b.append(...children);return b}
const metric=(name,value,note)=>box('research-metric',el('span',name),el('strong',value),el('small',note))
const fmt=n=>n===0?'0':n<.005?'<0.005':Number(n.toFixed(2)).toString()
const label=m=>[m.name,m.variant,m.tradition,m.id].filter(Boolean).join(' · ')
const svg=(tag,attrs={})=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e}
let audioId=null,playing=false,refreshAudio=()=>{}
const audio=player(v=>{playing=v;if(!v)audioId=null;refreshAudio()},()=>{},{onError:()=>{by('network-status').textContent='Audio stopped. Please retry.'}})
async function listen(m){if(playing&&audioId===m.id){audio.stop();return}audio.stop();try{const pending=audio.start(m,0);audioId=m.id;refreshAudio();await pending}catch{audio.stop();by('network-status').textContent='Audio could not start.'}}
window.addEventListener('pagehide',audio.stop)
document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.stop()})
async function init(){
 const res=await fetch('./catalog.json');if(!res.ok)throw Error('Catalog unavailable')
 const catalog=await res.json(),report=validateCatalog(catalog,modes),invalid=new Set(report.invalid)
 const models=[...catalog.scales,...modes].filter(m=>!invalid.has(m.id)),labels=Object.fromEntries([...catalog.regions.map(r=>[r.id,r.label]),['western','Western diatonic modes']])
 const matrix=distanceMatrix(models),all=matrix.models
 let anchor=all.find(m=>m.id===new URLSearchParams(location.search).get('model'))||all.find(m=>m.id==='AF-01')||all[0],selected=null,threshold=20,groups=[],clusterPage=0,limit=5
 const region=m=>m.location||labels[m.geo_id]||m.region||'Unspecified'
 const opts=(id,pairs,placeholder)=>by(id).replaceChildren(...(placeholder?[new Option(placeholder,'')]:[]),...pairs.map(([v,t])=>new Option(t,v)))
 opts('network-region',[...new Set(all.map(m=>m.geo_id))].map(id=>[id,labels[id]||id]).sort((a,b)=>a[1].localeCompare(b[1])),'All regions')
 opts('network-count',[...new Set(all.map(m=>m.notes_count))].sort((a,b)=>a-b).map(n=>[n,n]),'All counts')
 function anchorOptions(){
  const filtered=filterModels(all,{query:by('network-search').value},labels)
  opts('network-anchor',filtered.map(m=>[m.id,label(m)]),'Choose a model')
  by('network-anchor').value=filtered.some(m=>m.id===anchor.id)?anchor.id:''
 }
 function setAnchor(m){audio.stop();anchor=m;selected=null;limit=5;by('network-search').value='';anchorOptions();draw()}
 function recompute(){
  groups=clustersAt(matrix,threshold);clusterPage=0
  by('network-metrics').replaceChildren(metric('Pitch models',all.length,'Structurally valid'),metric('Clusters',groups.length,'Including singletons'),metric('Largest cluster',groups[0]?.members.length||0,'Models'))
  renderClusters()
 }
 function renderClusters(){
  const size=8,pages=Math.max(1,Math.ceil(groups.length/size));clusterPage=Math.max(0,Math.min(pages-1,clusterPage))
  by('network-clusters').replaceChildren(...groups.slice(clusterPage*size,(clusterPage+1)*size).map(g=>{
   const text=box('cluster-info',el('strong','Cluster '+g.id+' · '+g.members.length+' model'+(g.members.length===1?'':'s')),el('small',(g.members[0].circle_ready?'Octave-closed':'Open span')+' · '+new Set(g.members.map(m=>m.geo_id)).size+' geographical entries'),el('small',g.members.slice(0,3).map(m=>m.name).join(' · ')))
   return box('cluster-row',text,button('Explore',()=>{setAnchor(g.members[0]);by('network-anchor').scrollIntoView({block:'center'})}))
  }))
  by('cluster-page').textContent=(clusterPage+1)+' / '+pages;by('cluster-prev').disabled=clusterPage===0;by('cluster-next').disabled=clusterPage+1>=pages
 }
 function draw(){
  const eligible=new Set(filterModels(all,{region:by('network-region').value,count:by('network-count').value,micro:by('network-micro').value}).map(m=>m.id))
  const g=neighborhood(matrix,anchor.id,threshold,eligible,limit)
  if(selected&&!g.nodes.some(n=>n.model.id===selected.id)){audio.stop();selected=null}
  const matches=g.nodes.slice(1),locations=new Set(matches.map(n=>n.model.geo_id))
  const same=matches.filter(n=>n.distance===0).length,near=matches.filter(n=>n.distance>0&&n.distance<.005).length
  by('network-summary').textContent=matches.length?'Showing '+matches.length+' of '+g.total+' matches in '+locations.size+' catalog region'+(locations.size===1?'':'s')+'. '+(same+near?(same+near)+' of these have identical or almost identical pitch positions.':'The closest match is '+fmt(matches[0].distance)+'¢ away.'):'No matching scales at this distance. Try a different scale or widen the maximum distance in Advanced research options.'
  const reference=box('selected-head',el('small','Selected scale'),el('strong',anchor.name),el('small',region(anchor)))
  by('network-reference').replaceChildren(reference,button('▶ Listen',()=>listen(anchor),'network-listen'),link('Open atlas','./?model='+encodeURIComponent(anchor.id),'network-action'))
  const geo=geographicGroups(g.nodes,catalog.regions),markers=placeMapMarkers(geo.groups),origin=markers.find(p=>p.nodes.some(n=>n.model.id===anchor.id))
  const chart=svg('svg',{viewBox:'0 0 720 360',role:'group','aria-label':'World map of similar scales. Gold marks the selected scale; teal marks locations of similar scales. Select a marker or use the list below.'})
  chart.append(svg('image',{href:'globe-relief.jpg',width:720,height:360,preserveAspectRatio:'none'}))
  // Only reference-to-match edges, no historical routes or all-pairs clutter.
  if(origin)for(const p of markers.filter(p=>p!==origin)){
   let dx=p.x-origin.x
   if(Math.abs(dx)>360){
    dx+=dx>0?-720:720
    chart.append(svg('line',{x1:origin.x,y1:origin.y,x2:origin.x+dx,y2:p.y,class:'map-similarity-line'}),svg('line',{x1:origin.x+(dx>0?-720:720),y1:origin.y,x2:p.x,y2:p.y,class:'map-similarity-line'}))
   }else chart.append(svg('line',{x1:origin.x,y1:origin.y,x2:p.x,y2:p.y,class:'map-similarity-line'}))
  }
  for(const p of markers){
   const ref=p===origin,neighbors=p.nodes.filter(n=>n.model.id!==anchor.id),chosen=selected&&p.nodes.some(n=>n.model.id===selected.id)
   const names=[...new Set(p.nodes.map(n=>region(n.model)))].join(' / ')
   if(p.mx!==p.x||p.my!==p.y)chart.append(svg('line',{x1:p.x,y1:p.y,x2:p.mx,y2:p.my,class:'map-marker-leader'}),svg('circle',{cx:p.x,cy:p.y,r:3,class:'map-true-anchor'}))
   const node=svg('g',{tabindex:0,role:'button','aria-label':(ref?'Selected scale and ':'')+names+', '+neighbors.length+' matching '+(neighbors.length===1?'scale':'scales'),'data-node':p.key,class:'network-node'+(chosen?' chosen':'')})
   node.append(svg('circle',{cx:p.mx,cy:p.my,r:23,class:'node-halo'}),svg('circle',{cx:p.mx,cy:p.my,r:19,class:ref?'map-ref-dot':'map-match-dot'}))
   const t=svg('text',{x:p.mx,y:p.my});t.textContent=ref?(neighbors.length?'A+'+neighbors.length:'A'):String(neighbors.length);node.append(t)
   const title=svg('title');title.textContent=names+' · '+p.nodes.map(n=>n.model.name).join('; ');node.append(title)
   const choose=()=>{audio.stop();selected=neighbors[0]?.model||null;draw();by('network-graph').querySelector('[data-node="'+CSS.escape(p.key)+'"]')?.focus({preventScroll:true})}
   node.addEventListener('click',choose);node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}});chart.append(node)
  }
  by('network-graph').replaceChildren(chart)
  by('network-map-note').textContent='Markers use approximate catalog locations, not exact origins. A+number means matches share the selected scale’s map location. Lines show pitch similarity, not travel or cultural transmission.'+(origin?'':' The selected scale has no assigned map location; only mapped matches are shown.')+(geo.unmapped.some(n=>n.model.id!==anchor.id)?' Some matches have no map location; all are listed below.':'')+' Tap a marker to inspect its matches. Natural Earth.'
  const sel=selected,group=sel&&markers.find(p=>p.nodes.some(n=>n.model.id===sel.id))
  by('network-selection').hidden=!sel
  if(sel){
   const selection=box('selected-head',el('small','Selected comparison'),el('strong',sel.name),el('small',region(sel)))
   const extra=group?group.nodes.filter(n=>n.model.id!==anchor.id&&n.model.id!==sel.id):[]
   by('network-selection').replaceChildren(selection,box('network-actions',button('▶ Listen',()=>listen(sel),'network-listen'),link('Compare with '+anchor.name,'./?model='+encodeURIComponent(anchor.id)+'&comparison='+encodeURIComponent(sel.id),'network-action'),button('Use as reference',()=>setAnchor(sel))),...(extra.length?[box('map-location-matches',el('small','Other matches at this map location'),...extra.map(n=>button(n.model.name,()=>{audio.stop();selected=n.model;draw()})))]:[]))
  }else by('network-selection').replaceChildren()
  by('network-neighbors').replaceChildren(...matches.map(({model:m,distance:d},i)=>{
   const number=el('span',String(i+1),'network-number'),details=box('neighbor-info',el('strong',m.name),el('small',region(m)),el('small',m.tradition||m.variant||m.id))
   const actions=box('neighbor-actions',button('View',()=>{audio.stop();selected=m;draw();by('network-selection').scrollIntoView({block:'nearest'})}),link('Compare','./?model='+encodeURIComponent(anchor.id)+'&comparison='+encodeURIComponent(m.id),'network-action'))
   return box('network-neighbor',number,details,box('distance-label',el('strong',fmt(d)+'¢','neighbor-distance'),el('small',d===0?'Identical':d<.005?'Almost identical':'Pitch distance')),actions)
  }))
  if(!g.total)by('network-neighbors').append(el('p','No matches under the current settings.','research-note'))
  by('network-more').hidden=g.total<=limit||limit>=10
  by('network-all-wrap').hidden=g.total<=limit
  by('network-all').href='explore.html?model='+encodeURIComponent(anchor.id)+'#similar-panel'
  refreshAudio=()=>{const refButton=by('network-reference').querySelector('.network-listen'),selButton=by('network-selection').querySelector('.network-listen');if(refButton)refButton.textContent=playing&&audioId===anchor.id?'■ Stop':'▶ Listen';if(selButton)selButton.textContent=playing&&audioId===sel?.id?'■ Stop':'▶ Listen'}
  refreshAudio()
 }
 by('network-search').oninput=anchorOptions
 by('network-anchor').onchange=e=>{const m=all.find(m=>m.id===e.target.value);if(m)setAnchor(m)}
 by('network-threshold').oninput=e=>{threshold=Number(e.target.value);limit=5;by('network-threshold-value').value=threshold+'¢';recompute();draw()}
 for(const id of ['network-region','network-count','network-micro'])by(id).onchange=()=>{limit=5;draw()}
 by('network-clear').onclick=()=>{for(const id of ['network-region','network-count','network-micro'])by(id).value='';threshold=20;limit=5;by('network-threshold').value='20';by('network-threshold-value').value='20¢';recompute();draw()}
 by('network-more').onclick=()=>{limit=Math.min(limit+5,10);draw()}
 by('cluster-prev').onclick=()=>{clusterPage--;renderClusters()};by('cluster-next').onclick=()=>{clusterPage++;renderClusters()}
 by('network-export').onclick=()=>{const url=URL.createObjectURL(new Blob([matrixCSV(matrix)],{type:'text/csv;charset=utf-8'})),a=link('Download',url);a.download='atlas-pitch-distance-100c.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 anchorOptions();recompute();draw();by('network-workspace').hidden=false;by('network-status').textContent=all.length+' models · fixed 100¢ alignment penalty'+(invalid.size?' · '+invalid.size+' invalid models excluded':'')
}
init().catch(error=>{console.error(error);by('network-status').textContent='Network unavailable. Please reload or use the Explorer.'})
