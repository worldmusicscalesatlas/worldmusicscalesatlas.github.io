import {modes} from './modes.js'
import {filterModels,validateCatalog,comparisonStats,pitches} from './research.js'
import {distanceMatrix,lookupDistance,clustersAt,neighborhood,matrixCSV,geographicGroups,placeMapMarkers,fitMap,projectMap,clusterMapMarkers,distanceBand,parseNetworkState} from './network-core.js?v=discovery-1'
import {player} from './sound.js?v=discovery-1'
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
async function playModels(models,key){
 if(playing&&audioId===key){audio.stop();return}
 audio.stop()
 try{const pending=audio.startPlan(models.length===1?{primary:models[0],tonic:0}:{mode:'playlist',playlist:models,tonic:0});audioId=key;refreshAudio();await pending}
 catch{audio.stop();by('network-status').textContent='Audio could not start.'}
}
const listen=m=>playModels([m],m.id)
window.addEventListener('pagehide',audio.stop)
document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.stop()})
async function init(){
 const res=await fetch('./catalog.json');if(!res.ok)throw Error('Catalog unavailable')
 const catalog=await res.json(),report=validateCatalog(catalog,modes),invalid=new Set(report.invalid)
 const models=[...catalog.scales,...modes].filter(m=>!invalid.has(m.id)),labels=Object.fromEntries([...catalog.regions.map(r=>[r.id,r.label]),['western','Western diatonic modes']])
 const matrix=distanceMatrix(models),all=matrix.models,state=parseNetworkState(new URLSearchParams(location.search))
 let anchor=all.find(m=>m.id===state.model)||all.find(m=>m.id==='AF-01')||all[0],selected=all.find(m=>m.id===state.match)||null
 let threshold=state.threshold,limit=state.limit,view=state.view,grouping=state.group,world=false,focusLocation=null,sheetExpanded=true,groups=[],groupBy=new Map(),clusterPage=0
 const region=m=>m.location||labels[m.geo_id]||m.region||'Unspecified'
 const opts=(id,pairs,placeholder)=>by(id).replaceChildren(...(placeholder?[new Option(placeholder,'')]:[]),...pairs.map(([v,t])=>new Option(t,v)))
 const modelURL=m=>'./?model='+encodeURIComponent(m.id)
 const compareURL=m=>modelURL(anchor)+'&comparison='+encodeURIComponent(m.id)
 const listenButton=(m,text='▶ Listen')=>{const b=button(text,()=>listen(m),'network-listen');b.dataset.audioKey=m.id;return b}
 const playlistButton=(ms,key)=>{const b=button('▶ Play shown matches',()=>playModels(ms,key),'network-listen');b.dataset.audioKey=key;b.dataset.playlist='1';return b}
 function saveState(){
  const url=new URL(location.href),p=url.searchParams
  for(const key of ['model','match','threshold','limit','view','group','cross','region','count','micro'])p.delete(key)
  p.set('model',anchor.id)
  if(selected)p.set('match',selected.id)
  if(threshold!==20)p.set('threshold',threshold)
  if(limit!==5)p.set('limit',limit)
  if(view!=='map')p.set('view',view)
  if(grouping!=='rank')p.set('group',grouping)
  if(by('network-cross').checked)p.set('cross','1')
  for(const k of ['region','count','micro'])if(by('network-'+k).value)p.set(k,by('network-'+k).value)
  history.replaceState(null,'',url)
 }
 opts('network-region',[...new Set(all.map(m=>m.geo_id))].map(id=>[id,labels[id]||id]).sort((a,b)=>a[1].localeCompare(b[1])),'All regions')
 opts('network-count',[...new Set(all.map(m=>m.notes_count))].sort((a,b)=>a-b).map(n=>[n,n]),'All counts')
 for(const k of ['region','count','micro']){const field=by('network-'+k);if([...field.options].some(o=>o.value===state[k]))field.value=state[k]}
 by('network-cross').checked=state.cross;by('network-limit').value=String(limit);by('network-group').value=grouping
 by('network-threshold').value=threshold;by('network-threshold-value').value=threshold+'¢'
 function anchorOptions(){
  const filtered=filterModels(all,{query:by('network-search').value},labels)
  opts('network-anchor',filtered.map(m=>[m.id,label(m)]),'Choose a model')
  by('network-anchor').value=filtered.some(m=>m.id===anchor.id)?anchor.id:''
 }
 function setAnchor(m){audio.stop();anchor=m;selected=null;focusLocation=null;world=false;view='map';limit=5;by('network-limit').value='5';by('network-search').value='';anchorOptions();draw()}
 function recompute(){
  groups=clustersAt(matrix,threshold);groupBy=new Map(groups.flatMap(g=>g.members.map(m=>[m.id,g.id])));clusterPage=0
  by('network-metrics').replaceChildren(metric('Pitch models',all.length,'Structurally valid'),metric('Clusters',groups.length,'Including singletons'),metric('Largest cluster',groups[0]?.members.length||0,'Models'))
  renderClusters()
 }
 function renderClusters(){
  const size=8,pages=Math.max(1,Math.ceil(groups.length/size));clusterPage=Math.max(0,Math.min(pages-1,clusterPage))
  by('network-clusters').replaceChildren(...groups.slice(clusterPage*size,(clusterPage+1)*size).map(g=>{
   const info=box('cluster-info',el('strong','Cluster '+g.id+' · '+g.members.length+' model'+(g.members.length===1?'':'s')),el('small',(g.members[0].circle_ready?'Octave-closed':'Open span')+' · '+new Set(g.members.map(m=>m.geo_id)).size+' catalog regions'))
   const detail=el('details',undefined,'cluster-members'),summary=el('summary','Browse cluster members')
   detail.append(summary,...g.members.map(m=>button(m.name+' · '+region(m),()=>{setAnchor(m);by('network-anchor').scrollIntoView({block:'center'})})))
   return box('cluster-row',info,detail)
  }))
  by('cluster-page').textContent=(clusterPage+1)+' / '+pages;by('cluster-prev').disabled=clusterPage===0;by('cluster-next').disabled=clusterPage+1>=pages
 }
 function fingerprint(m,extent,kind='match'){
  const graphic=svg('svg',{viewBox:'0 0 300 24',role:'img','aria-label':m.name+': '+pitches(m).map(v=>fmt(v)+' cents').join(', '),class:'pitch-fingerprint '+kind})
  graphic.append(svg('line',{x1:6,y1:12,x2:294,y2:12,class:'fingerprint-axis'}))
  for(const v of pitches(m)){const x=6+288*v/extent;graphic.append(svg('line',{x1:x,y1:5,x2:x,y2:19,class:'fingerprint-tick'}))}
  return graphic
 }
 const span=m=>m.intervals_cents.reduce((s,v)=>s+v,0)
 function explanation(m){
  const s=comparisonStats(anchor,m),same=anchor.notes_count===m.notes_count
  const p=box('why-match',el('h3','Why this match?'),el('p',same?'Both models have '+m.notes_count+' pitches and compatible spans.':'Both models have compatible spans, but different pitch counts ('+anchor.notes_count+' and '+m.notes_count+'). Alignment accounts for unmatched pitches.'))
  p.append(box('match-metrics',metric('Alignment distance',fmt(s.distance)+'¢','Lower is closer'),metric('Matching positions',s.shared+' / '+(s.x.length+s.y.length-s.shared),'Within ±0.01¢'),metric('Maximum index deviation',s.max===null?'—':fmt(s.max)+'¢',same?'Same-index pitches':'Unequal counts'),metric('Mean index deviation',s.mean===null?'—':fmt(s.mean)+'¢',same?'Mean absolute difference':'Unequal counts')))
  p.append(el('small',anchor.name+' · reference'),fingerprint(anchor,s.extent,'reference'),el('small',m.name+' · match'),fingerprint(m,s.extent),el('small','Shared axis: 0 to '+fmt(s.extent)+'¢. Repeated octave omitted.'))
  const details=el('details',undefined,'pitch-correspondence'),sum=el('summary','Inspect nearest pitch positions')
  details.append(sum,el('p','Nearest positions are descriptive, not one-to-one alignment or musical function.','research-note'))
  const rows=s.x.slice(0,5).map(x=>{const y=s.y.reduce((best,v)=>Math.abs(v-x)<Math.abs(best-x)?v:best,s.y[0]);return box('pitch-pair',el('span',fmt(x)+'¢ → '+fmt(y)+'¢'),el('strong',(y-x>0?'+':y-x<0?'−':'')+fmt(Math.abs(y-x))+'¢'))})
  details.append(...rows);p.append(details,el('small',m.tuning_model||'Built-in 12-TET'),el('small',m.audit_status||'Built-in theoretical reference'))
  return p
 }
 function selectMatch(m,scroll=false){audio.stop();selected=m;sheetExpanded=true;focusLocation=null;draw();if(scroll)by('network-selection').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
 function draw(){
  const filtered=filterModels(all,{region:by('network-region').value,count:by('network-count').value,micro:by('network-micro').value})
  const eligible=new Set(filtered.filter(m=>!by('network-cross').checked||m.geo_id!==anchor.geo_id).map(m=>m.id))
  const g=neighborhood(matrix,anchor.id,threshold,eligible,limit),matches=g.nodes.slice(1)
  if(selected&&!matches.some(n=>n.model.id===selected.id)){audio.stop();selected=null}
  if(view==='compare'&&!selected)selected=matches[0]?.model||null
  const locations=new Set(matches.map(n=>n.model.geo_id)),same=matches.filter(n=>n.distance===0).length,near=matches.filter(n=>n.distance>0&&n.distance<5).length
  const closest=matches[0]
  by('network-summary').textContent=closest?anchor.name+': showing '+matches.length+' of '+g.total+' matches in '+locations.size+' catalog region'+(locations.size===1?'':'s')+'. Closest shown: '+closest.model.name+' ('+region(closest.model)+', '+fmt(closest.distance)+'¢). '+(same+near?(same+near)+' shown '+(same+near===1?'match is':'matches are')+' identical or near-identical by the display bands.':'') : anchor.name+': no matches at this distance. Try a different scale or widen the maximum distance in Advanced research options.'
  const compatible=all.filter(m=>m.id!==anchor.id&&m.circle_ready===anchor.circle_ready),filteredCount=compatible.filter(m=>!eligible.has(m.id)).length,beyond=compatible.filter(m=>eligible.has(m.id)&&lookupDistance(matrix,anchor.id,m.id)>threshold).length
  by('network-status').textContent=all.length+' valid pitch models'+(invalid.size?' · '+invalid.size+' invalid models excluded':'')
  by('network-reference').replaceChildren(box('selected-head',el('small','Selected scale · '+anchor.notes_count+' pitches'),el('strong',anchor.name),el('small',region(anchor))),listenButton(anchor),link('Open atlas',modelURL(anchor),'network-action'))
  for(const v of ['map','list','compare','clusters'])by('view-'+v).setAttribute('aria-pressed',String(view===v))
  by('network-map-area').hidden=view!=='map'
  by('network-results-area').hidden=view==='compare'||view==='clusters'
  by('network-selection').hidden=view==='clusters'||(!selected&&view==='list')
  by('network-cluster-area').classList.toggle('cluster-active',view==='clusters')
  if(view==='clusters')by('network-advanced').open=true
  const geo=geographicGroups(g.nodes,catalog.regions),focusGroups=focusLocation?geo.groups.filter(p=>focusLocation.includes(p.key)):[],viewport=fitMap(focusGroups.length?focusGroups:geo.groups,world)
  const projected=geo.groups.filter(p=>p.x>=viewport.x&&p.x<=viewport.x+viewport.w&&p.y>=viewport.y&&p.y<=viewport.y+viewport.h).map(p=>projectMap(p,viewport))
  const markers=placeMapMarkers(clusterMapMarkers(projected,anchor.id,focusGroups.length?32:55)),origin=markers.find(p=>p.isRef)
  const chart=svg('svg',{viewBox:'0 0 720 360',role:'group','aria-label':'World map of similar scales. Gold marks the selected scale; teal marks locations of similar scales.'})
  const z=720/viewport.w
  chart.append(svg('image',{href:'globe-relief.jpg',x:-viewport.x*z,y:-viewport.y*z,width:720*z,height:360*z,preserveAspectRatio:'none'}))
  if(origin)for(const p of markers.filter(p=>p!==origin)){
   // Strength uses the nearest member of each displayed geographical group.
   const d=Math.min(...p.nodes.map(n=>n.distance)),strength=1-Math.min(1,d/Math.max(1,threshold)),attrs={class:'map-similarity-line','stroke-width':1.4+3*strength,'stroke-opacity':.36+.56*strength}
   for(const loc of p.locations){
    let dx=loc.x-origin.x
    if(viewport.w===720&&Math.abs(dx)>360){dx+=dx>0?-720:720;chart.append(svg('line',{...attrs,x1:origin.x,y1:origin.y,x2:origin.x+dx,y2:loc.y}),svg('line',{...attrs,x1:origin.x+(dx>0?-720:720),y1:origin.y,x2:loc.x,y2:loc.y}))}
    else chart.append(svg('line',{...attrs,x1:origin.x,y1:origin.y,x2:loc.x,y2:loc.y}))
   }
  }
  for(const p of markers){
   const ref=p.isRef,neighbors=p.nodes.filter(n=>n.model.id!==anchor.id),chosen=selected&&p.nodes.some(n=>n.model.id===selected.id)
   const names=[...new Set(p.nodes.map(n=>region(n.model)))].join(' / '),radius=ref?23:Math.min(23,16+2*Math.sqrt(neighbors.length))
   if(p.mx!==p.x||p.my!==p.y)chart.append(svg('line',{x1:p.x,y1:p.y,x2:p.mx,y2:p.my,class:'map-marker-leader'}),svg('circle',{cx:p.x,cy:p.y,r:3,class:'map-true-anchor'}))
   const node=svg('g',{tabindex:0,role:'button','aria-label':(ref?'Selected scale and ':'')+names+', '+neighbors.length+' matching '+(neighbors.length===1?'scale':'scales'),'data-node':p.key,class:'network-node'+(chosen?' chosen':'')})
   node.append(svg('circle',{cx:p.mx,cy:p.my,r:26,class:'marker-hit'}),svg('circle',{cx:p.mx,cy:p.my,r:radius+5,class:'node-halo'}),svg('circle',{cx:p.mx,cy:p.my,r:radius,class:ref?'map-ref-dot':'map-match-dot'}))
   const t=svg('text',{x:p.mx,y:p.my});t.textContent=ref?(neighbors.length?'A+'+neighbors.length:'A'):String(neighbors.length);node.append(t)
   const title=svg('title');title.textContent=names+' · '+neighbors.length+' matches'+(neighbors.length?' · closest '+fmt(Math.min(...neighbors.map(n=>n.distance)))+'¢':'');node.append(title)
   const choose=()=>{audio.stop();selected=neighbors[0]?.model||null;sheetExpanded=true;draw();by('network-graph').querySelector('[data-node="'+CSS.escape(p.key)+'"]')?.focus({preventScroll:true})}
   node.addEventListener('click',choose);node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}});chart.append(node)
  }
  by('network-graph').replaceChildren(chart)
  by('map-caption').textContent=focusGroups.length?'Focused location':viewport.w===720?'World view':'Fitted to results'
  by('network-map-note').textContent='Approximate catalog locations, not exact origins. A+number means matches share the reference location. Lines represent pitch similarity, not travel or cultural transmission.'+(!geo.groups.some(p=>p.nodes.some(n=>n.model.id===anchor.id))?' The selected scale has no assigned map location.':'')+(geo.unmapped.some(n=>n.model.id!==anchor.id)?' Unmapped matches remain in the list.':'')+' Tap a marker to explore. Natural Earth.'
  const sel=selected,group=sel&&markers.find(p=>p.nodes.some(n=>n.model.id===sel.id))
  if(sel){
   const groupMatches=(group?.nodes||matches.filter(n=>n.model.geo_id===sel.geo_id)).filter(n=>n.model.id!==anchor.id).sort((a,b)=>a.distance-b.distance)
   const head=box('selected-head',el('small','Selected comparison'),el('strong',sel.name),el('small',region(sel)))
   const panel=box('network-actions',listenButton(sel),link('Compare with '+anchor.name,compareURL(sel),'network-action'),link('Open scale',modelURL(sel),'network-outline'),button('Use as reference',()=>setAnchor(sel)))
   const detail=el('details',undefined,'selection-details');detail.open=true;detail.append(el('summary','Why these pitches are similar'),explanation(sel))
   const place=box('map-location-matches',el('strong',group?.locations.length>1?'Nearby locations · '+groupMatches.length+' shown matches':'At this location · '+groupMatches.length+' shown matches'))
   if(groupMatches.length>1)place.append(...groupMatches.map(n=>button(n.model.name+' · '+region(n.model)+' · '+fmt(n.distance)+'¢',()=>{audio.stop();selected=n.model;draw()})),playlistButton(groupMatches.map(n=>n.model),'location:'+groupMatches.map(n=>n.model.id).join(',')))
   if(group&&group.locations.length>1)place.append(button('Expand nearby locations on map',()=>{focusLocation=group.locations.map(l=>l.key);world=false;view='map';draw()}))
   const fullLocation=all.filter(m=>m.id!==anchor.id&&m.geo_id===sel.geo_id&&eligible.has(m.id)&&Number.isFinite(lookupDistance(matrix,anchor.id,m.id))&&lookupDistance(matrix,anchor.id,m.id)<=threshold).map(model=>({model,distance:lookupDistance(matrix,anchor.id,model.id)})).sort((a,b)=>a.distance-b.distance||a.model.id.localeCompare(b.model.id))
   if(fullLocation.length>1){
    const locationList=el('details',undefined,'map-location-matches')
    locationList.append(el('summary','All '+fullLocation.length+' matches in this catalog region'),...fullLocation.map(n=>box('location-entry',el('span',n.model.name+' · '+fmt(n.distance)+'¢'),listenButton(n.model),link('Compare',compareURL(n.model),'network-outline'))))
    place.append(locationList)
   }
   const handle=button(sheetExpanded?'Collapse details':'Expand details',()=>{sheetExpanded=!sheetExpanded;draw()},'sheet-handle');handle.setAttribute('aria-expanded',String(sheetExpanded))
   let touchY=null
   handle.addEventListener('pointerdown',e=>{touchY=e.clientY;handle.setPointerCapture?.(e.pointerId)})
   handle.addEventListener('pointerup',e=>{if(touchY!==null&&Math.abs(e.clientY-touchY)>30){sheetExpanded=e.clientY<touchY;touchY=null;draw()}else touchY=null})
   by('network-selection').replaceChildren(handle,head,panel,box('sheet-body'+(sheetExpanded?'':' sheet-collapsed'),detail,place))
  }else by('network-selection').replaceChildren(box('selected-head',el('small','Explore a connection'),el('strong','Select a map marker or a match'),el('p','See its location, hear the scale and find out why its pitch positions are similar.')))
  const cards=matches.map(({model:m,distance:d},i)=>{
   const number=el('span',String(i+1),'network-number'),details=box('neighbor-info',el('strong',m.name),el('small',region(m)),el('small',m.tradition||m.variant||m.id),fingerprint(m,Math.max(span(anchor),span(m))))
   const actions=box('neighbor-actions',button('View',()=>selectMatch(m,true)),listenButton(m),link('Compare',compareURL(m),'network-action'),link('Open',modelURL(m),'network-outline'),button('Use as reference',()=>setAnchor(m)))
   const meter=el('div',undefined,'distance-meter'),fill=el('i');fill.style.width=Math.max(0,100*(1-d/Math.max(30,threshold)))+'%';meter.append(fill);meter.setAttribute('aria-hidden','true')
   const card=box('network-neighbor'+(sel?.id===m.id?' chosen-card':''),number,details,box('distance-label',el('strong',fmt(d)+'¢','neighbor-distance'),el('small',distanceBand(d)),meter),actions)
   card.dataset.model=m.id;return {card,key:grouping==='location'?region(m):grouping==='tradition'?(m.tradition||'Unspecified'):grouping==='cluster'?'Numerical cluster '+groupBy.get(m.id):''}
  })
  const results=by('network-neighbors');results.replaceChildren()
  if(grouping==='rank')results.append(...cards.map(c=>c.card))
  else for(const key of new Set(cards.map(c=>c.key)))results.append(el('h3',key,'result-group-title'),...cards.filter(c=>c.key===key).map(c=>c.card))
  if(!g.total)results.append(el('p','No matches under the current settings.','research-note'))
  by('network-more').hidden=g.total<=limit||limit>=20
  by('network-more').textContent=limit===5?'Show five more matches':'Show up to 20 matches'
  by('network-all-wrap').hidden=g.total<=limit
  by('network-all').href='explore.html?model='+encodeURIComponent(anchor.id)+'#similar-panel'
  by('network-exclusions').textContent=(all.length-1-compatible.length)+' incompatible span classifications · '+filteredCount+' excluded by filters · '+beyond+' beyond maximum distance. Unequal pitch counts can still be compared.'
  refreshAudio=()=>{for(const b of document.querySelectorAll('[data-audio-key]'))b.textContent=playing&&audioId===b.dataset.audioKey?'■ Stop':b.dataset.playlist?'▶ Play shown matches':'▶ Listen'}
  refreshAudio();saveState()
 }
 by('network-search').oninput=anchorOptions
 by('network-anchor').onchange=e=>{const m=all.find(m=>m.id===e.target.value);if(m)setAnchor(m)}
 by('network-threshold').oninput=e=>{audio.stop();threshold=Number(e.target.value);focusLocation=null;by('network-threshold-value').value=threshold+'¢';recompute();draw()}
 for(const id of ['network-region','network-count','network-micro','network-cross'])by(id).onchange=()=>{audio.stop();focusLocation=null;draw()}
 by('network-limit').onchange=e=>{audio.stop();limit=Number(e.target.value);focusLocation=null;draw()}
 by('network-group').onchange=e=>{grouping=e.target.value;draw()}
 by('network-clear').onclick=()=>{audio.stop();for(const id of ['network-region','network-count','network-micro'])by(id).value='';by('network-cross').checked=false;threshold=20;limit=5;focusLocation=null;by('network-limit').value='5';by('network-threshold').value='20';by('network-threshold-value').value='20¢';recompute();draw()}
 by('network-more').onclick=()=>{limit=limit===5?10:20;by('network-limit').value=String(limit);focusLocation=null;draw()}
 for(const v of ['map','list','compare','clusters'])by('view-'+v).onclick=()=>{view=v;if(v==='compare')sheetExpanded=true;draw()}
 by('map-world').onclick=()=>{world=true;focusLocation=null;draw()}
 by('map-fit').onclick=()=>{world=false;focusLocation=null;draw()}
 by('network-share').onclick=async()=>{saveState();try{await navigator.clipboard.writeText(location.href);by('share-status').textContent='Discovery link copied.'}catch{by('share-status').replaceChildren(el('span','Copy this discovery link: '));const field=el('input');field.value=location.href;field.readOnly=true;by('share-status').append(field);field.select()}}
 by('cluster-prev').onclick=()=>{clusterPage--;renderClusters()};by('cluster-next').onclick=()=>{clusterPage++;renderClusters()}
 by('network-export').onclick=()=>{const url=URL.createObjectURL(new Blob([matrixCSV(matrix)],{type:'text/csv;charset=utf-8'})),a=link('Download',url);a.download='atlas-pitch-distance-100c.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 anchorOptions();recompute();draw();by('network-workspace').hidden=false

}
init().catch(error=>{console.error(error);by('network-status').textContent='Network unavailable. Please reload or use the Explorer.'})
