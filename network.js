import {modes} from './modes.js'
import {filterModels,validateCatalog} from './research.js'
import {distanceMatrix,clustersAt,neighborhood,matrixCSV} from './network-core.js'
import {player} from './sound.js?v=piano-2'
const by=id=>document.getElementById(id),el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
const button=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b}
const link=(text,href,cls)=>{const a=el('a',text,cls);a.href=href;return a}
const box=(cls,...children)=>{const b=el('div',undefined,cls);b.append(...children);return b}
const metric=(name,value,note)=>box('research-metric',el('span',name),el('strong',value),el('small',note))
const fmt=n=>n===0?'0':n<.005?'<0.005':Number(n.toFixed(2)).toString()
const label=m=>[m.name,m.variant,m.tradition,m.id].filter(Boolean).join(' · ')
const palette=['#247c7d','#a76b3b','#7b68a6','#567ca8','#8e5d77','#5d8050','#936c49','#526b83']
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.codePointAt(0))>>>0;return palette[h%palette.length]}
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
 let anchor=all.find(m=>m.id===new URLSearchParams(location.search).get('model'))||all.find(m=>m.id==='mode-ionian')||all[0],selected=null,threshold=20,groups=[],groupBy=new Map(),clusterPage=0
 const region=m=>m.location||labels[m.geo_id]||m.region||'Unspecified'
 const opts=(id,pairs,placeholder)=>by(id).replaceChildren(...(placeholder?[new Option(placeholder,'')]:[]),...pairs.map(([v,t])=>new Option(t,v)))
 opts('network-region',[...new Set(all.map(m=>m.geo_id))].map(id=>[id,labels[id]||id]).sort((a,b)=>a[1].localeCompare(b[1])),'All regions')
 opts('network-count',[...new Set(all.map(m=>m.notes_count))].sort((a,b)=>a-b).map(n=>[n,n]),'All counts')
 function anchorOptions(){
  const filtered=filterModels(all,{query:by('network-search').value},labels)
  opts('network-anchor',filtered.map(m=>[m.id,label(m)]),'Choose a model')
  by('network-anchor').value=filtered.some(m=>m.id===anchor.id)?anchor.id:''
 }
 function setAnchor(m){audio.stop();anchor=m;selected=null;by('network-search').value='';anchorOptions();draw()}
 function recompute(){
  groups=clustersAt(matrix,threshold);groupBy=new Map(groups.flatMap(g=>g.members.map(m=>[m.id,g.id])));clusterPage=0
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
  const g=neighborhood(matrix,anchor.id,threshold,eligible,10)
  if(selected&&!g.nodes.some(n=>n.model.id===selected.id)){audio.stop();selected=null}
  by('network-summary').textContent='Showing '+(g.nodes.length-1)+' of '+g.total+' matching neighbors · cluster '+groupBy.get(anchor.id)+' · '+anchor.name
  const chart=svg('svg',{viewBox:'0 0 360 310',role:'group','aria-label':'Local similarity network. Select a numbered node or use the cards below.'})
  const pts=g.nodes.map((n,i)=>i===0?{x:180,y:155}:{x:180+120*Math.sin((i-1)*Math.PI*2/(g.nodes.length-1)),y:155-120*Math.cos((i-1)*Math.PI*2/(g.nodes.length-1))})
  for(const edge of g.edges){const a=pts[edge.a],b=pts[edge.b],line=svg('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,class:edge.a===0?'anchor-edge':'neighbor-edge'});chart.append(line)}
  g.nodes.forEach(({model:m},i)=>{
   const p=pts[i],node=svg('g',{tabindex:0,role:'button','aria-label':i===0?'Reference '+label(m):'Select '+label(m),'data-node':m.id,class:'network-node'+(selected?.id===m.id?' chosen':'')})
   const color=hue(by('network-color').value==='region'?m.geo_id:groupBy.get(m.id)),r=i?15:23
   node.append(svg('circle',{cx:p.x,cy:p.y,r:r+5,class:'node-halo'}),svg('circle',{cx:p.x,cy:p.y,r,fill:color,class:'node-dot'}))
   const t=svg('text',{x:p.x,y:p.y});t.textContent=i?String(i):'A';node.append(t)
   const title=svg('title');title.textContent=label(m);node.append(title)
   const choose=()=>{audio.stop();selected=i?m:null;draw();by('network-graph').querySelector('[data-node="'+CSS.escape(m.id)+'"]')?.focus({preventScroll:true})}
   node.addEventListener('click',choose);node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}});chart.append(node)
  })
  by('network-graph').replaceChildren(chart)
  const sel=selected
  by('network-selection').replaceChildren(box('selected-head',el('small',sel?'Selected comparison':'Reference model'),el('strong',sel?sel.name:anchor.name),el('small',region(sel||anchor))),box('network-actions',button('▶ Listen',()=>listen(sel||anchor),'network-listen'),link('Open atlas','./?model='+encodeURIComponent((sel||anchor).id),'network-action'),...(sel?[link('Compare with '+anchor.name,'./?model='+encodeURIComponent(anchor.id)+'&comparison='+encodeURIComponent(sel.id),'network-action'),button('Use as reference',()=>setAnchor(sel))]:[])))
  by('network-neighbors').replaceChildren(...g.nodes.slice(1).map(({model:m,distance:d},i)=>{
   const number=el('span',String(i+1),'network-number');number.style.background=hue(by('network-color').value==='region'?m.geo_id:groupBy.get(m.id))
   return box('network-neighbor',number,box('neighbor-info',el('strong',m.name),el('small',region(m)),el('small',m.variant||m.id)),el('strong',fmt(d)+'¢','neighbor-distance'),button('Select',()=>{audio.stop();selected=m;draw();by('network-selection').scrollIntoView({block:'nearest'})}))
  }))
  if(!g.total)by('network-neighbors').append(el('p','No neighbors under this threshold and filter combination.','research-note'))
  refreshAudio=()=>{const b=by('network-selection').querySelector('.network-listen');if(b)b.textContent=playing&&audioId===(selected||anchor).id?'■ Stop':'▶ Listen'}
  refreshAudio()
 }
 by('network-search').oninput=anchorOptions
 by('network-anchor').onchange=e=>{const m=all.find(m=>m.id===e.target.value);if(m)setAnchor(m)}
 by('network-threshold').oninput=e=>{threshold=Number(e.target.value);by('network-threshold-value').value=threshold+'¢';recompute();draw()}
 for(const id of ['network-color','network-region','network-count','network-micro'])by(id).onchange=draw
 by('network-clear').onclick=()=>{for(const id of ['network-region','network-count','network-micro'])by(id).value='';draw()}
 by('cluster-prev').onclick=()=>{clusterPage--;renderClusters()};by('cluster-next').onclick=()=>{clusterPage++;renderClusters()}
 by('network-export').onclick=()=>{const url=URL.createObjectURL(new Blob([matrixCSV(matrix)],{type:'text/csv;charset=utf-8'})),a=link('Download',url);a.download='atlas-pitch-distance-100c.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 anchorOptions();recompute();draw();by('network-workspace').hidden=false;by('network-status').textContent=all.length+' models · fixed 100¢ alignment penalty'+(invalid.size?' · '+invalid.size+' invalid models excluded':'')
}
init().catch(error=>{console.error(error);by('network-status').textContent='Network unavailable. Please reload or use the Explorer.'})
