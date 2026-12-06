import {modes} from './modes.js'
import {validateCatalog,filterModels,rankMatches,pitches} from './research.js'
import {catalogStats,edoFit,edoRanking,ratioFit,pairAnalysis,sensitivity,distanceGrid,averageLinkage,pitchPCA} from './lab-core.js'
import {pitchClusters,audioModel,analyzeFramesAsync,stableSegments,exampleAudioWav,audioRange,MAX_AUDIO_SECONDS,MAX_ANALYSIS_SECONDS,MAX_DECODED_BYTES} from './audio-analysis-core.js'
import {renderAnalysis} from './analysis-panel.js'
import {documentFor,shareURL} from './scale-io.js'
const by=id=>document.getElementById(id),fmt=n=>Number(n.toFixed(3)).toString(),ns='http://www.w3.org/2000/svg'
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
const box=(cls,...kids)=>{const e=el('div',undefined,cls);e.append(...kids);return e}
const link=(text,url)=>{const a=el('a',text);a.href=url;return a}
const button=(text,action,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=action;return b}
const svg=(tag,attrs={},text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e}
const chart=(label,w=600,h=270)=>svg('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':label})
const metric=(label,value,note)=>box('research-metric',el('span',label),el('strong',String(value)),el('small',note))
const modelLabel=m=>m.name+' · '+m.id
function download(name,data,type='text/plain'){const url=URL.createObjectURL(new Blob([data],{type})),a=link('Download',url);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const csv=rows=>rows.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\n')+'\n'
function table(headers,rows){const t=el('table',undefined,'lab-table'),head=el('thead'),tr=el('tr');for(const h of headers){const th=el('th',h);th.scope='col';tr.append(th)}head.append(tr);t.append(head);const body=el('tbody');for(const r of rows){const row=el('tr');for(const c of r){const td=el('td');if(c instanceof Node)td.append(c);else td.textContent=String(c);row.append(td)}body.append(row)}t.append(body);return box('lab-scroll',t)}
function bars(root,rows,total){root.replaceChildren(...rows.map(([label,value])=>{const p=el('progress');p.max=total||1;p.value=value;p.setAttribute('aria-label',String(label));return box('lab-bar-row',el('span',String(label)),el('strong',fmt(value)),p)}));if(!rows.length)root.append(el('p','No matching records.'))}
function axes(s,x,y,w,h){s.append(svg('path',{d:'M'+x+' '+y+'v'+h+'h'+w,fill:'none',class:'axis'}))}
let catalog,all=[],ledger,filtered=[],summary=null,matrixData=null,pcaData=null,comparisonData=null,comparisonInput=null,audioBuffer=null,audioResult=null,clusters=[],worker=null,audioToken=0,identified=null
function tab(name){if(!['statistics','audio','comparison','evidence'].includes(name))name='statistics';for(const b of document.querySelectorAll('[data-lab]')){const active=b.dataset.lab===name;b.setAttribute('aria-pressed',String(active));by('lab-'+b.dataset.lab).hidden=!active}history.replaceState(null,'','#'+name)}
for(const b of document.querySelectorAll('[data-lab]'))b.onclick=()=>tab(b.dataset.lab)
tab(location.hash.slice(1));window.addEventListener('hashchange',()=>tab(location.hash.slice(1)))
function refreshStats(){
 if(!catalog)return
 const span=by('stat-span').value,region=by('stat-region').value,review=by('stat-review').value,weight=by('stat-weight').value,binWidth=Number(by('stat-bin').value)
 filtered=(by('stat-modes').checked?all:catalog.scales).filter(m=>(!span||(m.circle_ready?'octave':'open')===span)&&(!region||m.region===region)&&(!review||(/pending/i.test(m.audit_status||'')?'pending':'other')===review))
 summary=catalogStats(filtered,{weight,binWidth})
 by('stat-metrics').replaceChildren(metric('Models',summary.records,'Filtered records'),metric('Exact signatures',summary.unique,'Span + exact interval array'),metric('Geographic entries',summary.locations,'Includes unmapped group if selected'),metric('Off semitone grid',fmt(summary.micro)+'%','Weighted; >0.01¢ at any pitch'))
 const s=chart('Weighted adjacent interval distribution'),x=48,y=16,w=530,h=212
 axes(s,x,y,w,h)
 if(summary.bins.length){const maxBin=summary.bins.at(-1)[0]+binWidth,maxVal=Math.max(...summary.bins.map(r=>r[1]))/summary.total*100,scale=Math.max(1,maxVal)
 for(let i=0;i<=4;i++){const v=scale*i/4,yy=y+h-h*i/4;s.append(svg('line',{x1:x,y1:yy,x2:x+w,y2:yy,class:'axis'}),svg('text',{x:x-5,y:yy+4,'text-anchor':'end'},fmt(v)+'%'))}
 for(const [b,v] of summary.bins){const bh=h*(100*v/summary.total)/scale,r=svg('rect',{x:x+w*b/maxBin,y:y+h-bh,width:Math.max(1,w*binWidth/maxBin-1),height:bh,class:'mark'});r.append(svg('title',{},b+'–'+(b+binWidth)+'¢ · '+fmt(100*v/summary.total)+'%'));s.append(r)}
 for(let i=0;i<=4;i++)s.append(svg('text',{x:x+w*i/4,y:y+h+17,'text-anchor':i===0?'start':i===4?'end':'middle'},fmt(maxBin*i/4)))
 s.append(svg('text',{x:x+w/2,y:265,'text-anchor':'middle'},'Adjacent interval (cents)'))}else s.append(svg('text',{x:300,y:120,'text-anchor':'middle'},'No matching records'))
 by('stat-hist').replaceChildren(s);by('stat-bin-table').replaceChildren(table(['Interval (¢)','Weight','Share (%)'],summary.bins.map(([b,v])=>[b+'–'+(b+binWidth),fmt(v),fmt(v/summary.total*100)])));bars(by('stat-regions'),summary.regions,summary.total);bars(by('stat-counts'),summary.pitchCounts,summary.total);bars(by('stat-evidence'),summary.evidence,summary.total);refreshPCA();matrixOptions(true)
}
for(const id of ['stat-span','stat-region','stat-review','stat-weight','stat-bin','stat-modes'])by(id).onchange=refreshStats
by('stat-export').onclick=()=>{if(!summary)return;download('atlas-statistics.csv',csv([['section','category','weight'],...['stat-weight','stat-span','stat-region','stat-review','stat-bin'].map(id=>['settings',id,by(id).value||'all']),['settings','include_modes',by('stat-modes').checked],['summary','records',summary.records],['summary','exact_signatures',summary.unique],['summary','total_weight',summary.total],...['bins','regions','pitchCounts','evidence'].flatMap(k=>summary[k].map(([label,v])=>[k,label,v])),...filtered.map(m=>['included_model',m.id,''])]),'text/csv')}
function refreshPCA(){
 const subset=filtered.filter(m=>m.circle_ready&&m.notes_count===Number(by('pca-count').value)),p=pitchPCA(subset),root=by('pca-plot');by('pca-selected').replaceChildren()
 pcaData=p;by('pca-export').disabled=!p;if(!p){root.replaceChildren();by('pca-status').textContent='Insufficient varying compatible models ('+subset.length+').';return}
 by('pca-status').textContent=subset.length+' models · PC1 '+fmt(p.explained[0])+'% · PC2 '+fmt(p.explained[1])+'% of centered variance.'
 const s=chart('Pitch-position PCA scatterplot',600,320),limX=Math.max(1,...p.points.map(q=>Math.abs(q.x))),limY=Math.max(1,...p.points.map(q=>Math.abs(q.y))),x=v=>300+v/limX*265,y=v=>150-v/limY*125
 s.append(svg('path',{d:'M35 150H565M300 25V275',class:'axis'}),svg('text',{x:300,y:309,'text-anchor':'middle'},'PC1 ('+fmt(p.explained[0])+'%)'),svg('text',{x:16,y:20},'PC2'))
 for(const q of p.points){const m=subset.find(n=>n.id===q.id),a=svg('a',{href:'./?model='+encodeURIComponent(q.id),'aria-label':modelLabel(m),tabindex:0}),c=svg('circle',{cx:x(q.x),cy:y(q.y),r:5,class:'mark',opacity:.65});c.append(svg('title',{},modelLabel(m)));a.append(c);a.addEventListener('click',e=>{e.preventDefault();by('pca-selected').replaceChildren(el('strong',modelLabel(m)),el('span',' · '+fmt(q.x)+', '+fmt(q.y)+' '),link('Open model',a.getAttribute('href')))});s.append(a)}
 root.replaceChildren(s)
}
by('pca-count').onchange=refreshPCA
by('pca-export').onclick=()=>{if(pcaData)download('atlas-pca.json',JSON.stringify({pitchCount:Number(by('pca-count').value),...pcaData},null,2),'application/json')}
function invalidateMatrix(){matrixData=null;by('matrix-export').disabled=true;for(const id of ['matrix-grid','matrix-clusters','matrix-selection'])by(id).replaceChildren()}
function matrixOptions(reset=false){
 const select=by('matrix-models'),prior=new Set([...select.selectedOptions].map(o=>o.value)),candidate=filterModels(filtered,{query:by('matrix-search').value}).sort((a,b)=>a.id.localeCompare(b.id)),defaults=new Set(candidate.filter(m=>m.circle_ready).slice(0,12).map(m=>m.id))
 select.replaceChildren(...candidate.map(m=>new Option(modelLabel(m),m.id,false,reset?defaults.has(m.id):prior.has(m.id))))
 invalidateMatrix();by('matrix-status').textContent=candidate.length+' candidate records. Select 2–30 compatible models.'
}
by('matrix-search').oninput=()=>matrixOptions()
by('matrix-models').onchange=()=>{invalidateMatrix();by('matrix-status').textContent='Selection changed; compute again.'}
by('matrix-build').onclick=()=>{
 const models=[...by('matrix-models').selectedOptions].map(o=>all.find(m=>m.id===o.value))
 if(models.length<2||models.length>30||models.some(m=>m.circle_ready!==models[0].circle_ready)){by('matrix-status').textContent='Select 2–30 models with the same span classification.';return}
 const grid=distanceGrid(models),merges=averageLinkage(grid),max=Math.max(1,...grid.flat())
 matrixData={models,grid,merges};by('matrix-export').disabled=false
 by('matrix-status').textContent=models.length+' models · 0¢ (closest) to '+fmt(max)+'¢ (color scale maximum). Stronger accent = closer.'
 by('matrix-grid').replaceChildren(table(['ID',...models.map(m=>m.id)],models.map((m,i)=>[m.id,...grid[i].map((v,j)=>{const heat=100*(1-v/max),b=button(fmt(v),()=>{by('matrix-selection').replaceChildren(el('p',modelLabel(m)+' vs '+modelLabel(models[j])+' · '+fmt(v)+'¢'),button('Analyze pair',()=>{by('compare-a').value=m.id;by('compare-b').value=models[j].id;tab('comparison');compare()}))},'matrix-cell'+(heat>80?' high':''));b.style.setProperty('--heat',heat+'%');b.setAttribute('aria-label',m.id+' vs '+models[j].id+': '+fmt(v)+' cents');return b})])))
 by('matrix-clusters').replaceChildren(table(['Merge','Model IDs','Distance (¢)'],merges.map((r,i)=>[i+1,r.members.map(j=>models[j].id).join(', '),fmt(r.distance)])))
}
by('matrix-export').onclick=()=>{if(matrixData)download('atlas-distance-matrix.csv',csv([['model_id',...matrixData.models.map(m=>m.id)],...matrixData.grid.map((r,i)=>[matrixData.models[i].id,...r])]),'text/csv')}
function compare(){
 const a=by('compare-a').value===comparisonInput?.id?comparisonInput:all.find(m=>m.id===by('compare-a').value),b=all.find(m=>m.id===by('compare-b').value);if(!a||!b)return
 const penalty=Number(by('compare-penalty').value),n=Number(by('compare-edo').value),limit=Number(by('ratio-limit').value),tol=Number(by('compare-tolerance').value)
 by('compare-status').textContent=modelLabel(a)+' vs '+modelLabel(b);by('compare-atlas').href=a===comparisonInput?shareURL(documentFor(a),new URL('workbench.html',location.href)):'./?'+new URLSearchParams({model:a.id,comparison:b.id});by('compare-atlas').textContent=a===comparisonInput?'Open measured model in editor':'Open in Atlas'
 by('compare-result').innerHTML=renderAnalysis(a,b,a.name,penalty)
 const pair=pairAnalysis(a,b,penalty),fit=edoFit(a,n),ranking=edoRanking(a),ratios=pitches(a).map(p=>({p,...ratioFit(p,limit)})),stress=sensitivity(a,all,tol)
 by('compare-rotation').textContent=pair.fixed===null?'Mixed span classifications: no alignment reported.':a.circle_ready?'Fixed '+fmt(pair.fixed)+'¢ · best primary rotation '+fmt(pair.rotated.distance)+'¢ at degree '+(pair.rotated.degree+1)+'.':'Open span: reference rotation is not applied.'
 by('edo-results').replaceChildren(el('p',n+'-EDO · RMS '+fmt(fit.rms)+'¢ · max '+fmt(fit.max)+'¢ · '+fit.collisions+' collisions'),table(['Pitch (¢)','Grid step','Grid (¢)','Residual (¢)'],fit.rows.map(r=>[fmt(r.p),r.step,fmt(r.target),fmt(r.error)])),el('h4','Best five grids (5–72 EDO)'),table(['EDO','RMS (¢)','Max (¢)','Collisions'],ranking.slice(0,5).map(r=>[r.n,fmt(r.rms),fmt(r.max),r.collisions])))
 by('ratio-results').replaceChildren(table(['Pitch (¢)','Ratio × octave','Target (¢)','Residual (¢)'],ratios.map(r=>[fmt(r.p),r.a+'/'+r.b+(r.octave?' × 2^'+r.octave:''),fmt(r.target),fmt(r.error)])))
 by('sensitivity-results').replaceChildren(table(['Candidate','Best or tied scenarios'],stress.winners.slice(0,15).map(([id,count])=>[link(modelLabel(all.find(m=>m.id===id)),'./?model='+encodeURIComponent(id)),count+' / '+stress.scenarios])))
 comparisonData={primary:a.id,primaryPositions:pitches(a),primaryOctave:a.circle_ready,secondary:b.id,penalty,pair,edo:fit,edoRanking:ranking,ratios,sensitivity:stress,tolerance:tol,ratioLimit:limit};by('compare-export').disabled=false
}
by('compare-run').onclick=compare
by('compare-export').onclick=()=>{if(comparisonData)download('atlas-comparison.json',JSON.stringify(comparisonData,null,2),'application/json')}
for(const id of ['compare-a','compare-b','compare-penalty','compare-edo','ratio-limit','compare-tolerance'])by(id).onchange=()=>{comparisonData=null;by('compare-export').disabled=true;by('compare-atlas').removeAttribute('href');by('compare-status').textContent='Selection changed — analyze again.';for(const id of ['compare-result','compare-rotation','edo-results','ratio-results','sensitivity-results'])by(id).replaceChildren()}
function clearAudio(clearFile=true){audioToken++;worker?.terminate();worker=null;audioBuffer=null;audioResult=null;identified=null;clusters=[];by('audio-results').hidden=true;by('audio-run').disabled=true;by('audio-cancel').disabled=true;by('audio-progress').value=0;by('audio-edit').disabled=true;by('audio-compare').disabled=true;by('audio-status').textContent='No audio selected.';by('audio-range-fields').hidden=true;by('audio-range-note').hidden=true;for(const id of ['audio-start','audio-end','audio-full'])by(id).disabled=true;by('audio-start').value='0';by('audio-end').value='';if(clearFile)by('audio-file').value=''}
by('audio-cancel').onclick=()=>clearAudio()
async function loadAudio(file,label){
 clearAudio(false);if(!file)return
 const token=audioToken;let ctx
 try{
  if(file.size>25*1024*1024)throw Error('File exceeds 25 MiB.')
  if(!file.size)throw Error('The audio file is empty.')
  by('audio-cancel').disabled=false;by('audio-status').textContent='Decoding '+label+' locally…'
  const bytes=await file.arrayBuffer();if(token!==audioToken)return
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext,Live=window.AudioContext||window.webkitAudioContext
  if(!Offline&&!Live)throw Error('Web Audio is not available in this browser.')
  ctx=Offline?new Offline(1,1,44100):new Live()
  let decoded
  try{decoded=await ctx.decodeAudioData(bytes)}catch{throw Error('This browser could not decode the file. Try PCM WAV or MP3, or use the example recording.')}
  if(token!==audioToken)return
  if(decoded.duration<.3||decoded.duration>MAX_AUDIO_SECONDS||decoded.numberOfChannels>8)throw Error('Decoded duration is '+fmt(decoded.duration)+' seconds. Choose a recording of 0.3 seconds–10 minutes and at most eight channels.')
  if(decoded.length*decoded.numberOfChannels*4>MAX_DECODED_BYTES)throw Error('Decoded audio exceeds 256 MiB. Choose a shorter or lower-channel-count file.')
  if(decoded.sampleRate<8000||decoded.sampleRate>192000)throw Error('Unsupported decoded sample rate.')
  audioBuffer=decoded;by('audio-channel').replaceChildren(...Array.from({length:decoded.numberOfChannels},(_,i)=>new Option('Channel '+(i+1),String(i))))
  for(const id of ['audio-start','audio-end','audio-full'])by(id).disabled=false
  by('audio-range-fields').hidden=false;by('audio-range-note').hidden=false
  for(const id of ['audio-start','audio-end'])by(id).max=String(decoded.duration)
  by('audio-start').value='0';by('audio-end').value=String(Math.min(decoded.duration,MAX_ANALYSIS_SECONDS))
  by('audio-status').textContent=label+' · '+fmt(decoded.duration)+' seconds · '+decoded.sampleRate+' Hz · '+decoded.numberOfChannels+' channels decoded. '+(decoded.duration>MAX_ANALYSIS_SECONDS?'First 5 minutes selected; choose another excerpt if desired.':'Entire recording selected.')+' Select Analyze recording.';by('audio-run').disabled=false
 }catch(err){if(token===audioToken){by('audio-status').textContent='Audio rejected: '+(err.message||'Unable to decode.');by('audio-cancel').disabled=false}}
 finally{if(typeof ctx?.close==='function')try{await ctx.close()}catch{}}
}
by('audio-file').onchange=e=>{const file=e.target.files[0];loadAudio(file,file?.name||'Recording')}
by('audio-demo').onclick=()=>{by('audio-file').value='';loadAudio(new Blob([exampleAudioWav()],{type:'audio/wav'}),'Example recording (440, 550, 660 Hz)')}
function selectedAudioRange(){
 if(!audioBuffer)throw Error('Choose a recording first.')
 if(by('audio-start').value===''||by('audio-end').value==='')throw Error('Enter both start and end times.')
 return audioRange(audioBuffer.length,audioBuffer.sampleRate,Number(by('audio-start').value),Number(by('audio-end').value))
}
function audioSelectionChanged(){
 if(!audioBuffer)return
 audioToken++;worker?.terminate();worker=null;audioResult=null;identified=null;clusters=[];by('audio-results').hidden=true;by('audio-progress').value=0;by('audio-edit').disabled=true;by('audio-compare').disabled=true
 try{const r=selectedAudioRange();by('audio-run').disabled=false;by('audio-status').textContent='Selected '+fmt(r.start)+'–'+fmt(r.end)+' seconds ('+fmt(r.duration)+' seconds). Analyze recording.'}
 catch(err){by('audio-run').disabled=true;by('audio-status').textContent=err.message}
}
by('audio-channel').onchange=audioSelectionChanged
for(const id of ['audio-start','audio-end'])by(id).oninput=audioSelectionChanged
by('audio-full').onclick=()=>{if(!audioBuffer)return;by('audio-start').value='0';by('audio-end').value=String(Math.min(audioBuffer.duration,MAX_ANALYSIS_SECONDS));audioSelectionChanged()}
by('audio-run').onclick=()=>{
 if(!audioBuffer)return
 let range;try{range=selectedAudioRange()}catch(err){by('audio-status').textContent=err.message;by('audio-run').disabled=true;return}
 worker?.terminate();worker=null;const token=++audioToken,buffer=audioBuffer,channel=Number(by('audio-channel').value),selected=buffer.getChannelData(channel).subarray(range.first,range.last);audioResult=null;identified=null;by('audio-run').disabled=true;by('audio-results').hidden=true;by('audio-progress').value=0;by('audio-status').textContent='Analyzing pitch windows…'
 const active=()=>token===audioToken
 const finish=()=>{if(active())by('audio-run').disabled=false}
 const fail=err=>{if(active()){by('audio-status').textContent='Analysis failed: '+(err.message||err);finish()}}
 const progress=p=>{if(active())by('audio-progress').value=p}
 const complete=data=>{
  if(!active())return
  try{
   audioResult={...data,duration:range.duration,recordingDuration:buffer.duration,recordingStart:range.start,recordingEnd:range.end,timeReference:'seconds relative to selected excerpt',rate:buffer.sampleRate,channel:channel+1}
   by('audio-progress').value=1
   const detected=data.frames.filter(f=>f.hz!==null).length
   by('audio-status').textContent=fmt(range.start)+'–'+fmt(range.end)+' s · '+data.frames.length+' sampled windows · '+detected+' detected pitches · '+data.segments.length+' stable segments.'+(data.segments.length?'':' No stable notes found. Try a louder, clean monophonic recording with longer sustained notes, or select a different channel.')
   renderAudio()
  }catch(err){fail(err)}finally{finish()}
 }
 let fallbackStarted=false
 const fallback=async()=>{
  if(!active()||fallbackStarted)return
  fallbackStarted=true;worker?.terminate();worker=null
  by('audio-status').textContent='Analyzing locally in compatibility mode…';progress(0)
  try{const frames=await analyzeFramesAsync(selected,buffer.sampleRate,{onProgress:progress,isCancelled:()=>!active()});if(frames&&active())complete({frames,segments:stableSegments(frames)})}catch(err){fail(err)}
 }
 try{
  const samples=new Float32Array(selected),current=new Worker(new URL('./audio-analysis-worker.js',location.href),{type:'module'});worker=current
  current.onmessage=e=>{if(!active()||fallbackStarted)return;const data=e.data;if(data.progress!==undefined){progress(data.progress);return}
   current.terminate();if(worker===current)worker=null
   if(data.error){fail(data.error);return}complete(data)
  }
  current.onerror=e=>{e.preventDefault();fallback()}
  current.onmessageerror=()=>fallback()
  current.postMessage({samples,rate:buffer.sampleRate},[samples.buffer])
 }catch{fallback()}
}
function renderAudio(){
 by('audio-results').hidden=false
 const s=chart('Detected fundamental frequencies over time',600,280),x=t=>48+530*t/audioResult.duration,lo=Math.log2(65),hi=Math.log2(2000),y=hz=>230-210*(Math.log2(hz)-lo)/(hi-lo)
 axes(s,48,20,530,210)
 for(const hz of [65,130,260,520,1040,2000])s.append(svg('line',{x1:48,x2:578,y1:y(hz),y2:y(hz),class:'axis'}),svg('text',{x:43,y:y(hz)+4,'text-anchor':'end'},String(hz)))
 for(const f of audioResult.frames)if(f.hz!==null)s.append(svg('circle',{cx:x(f.time),cy:y(f.hz),r:2.4,class:'mark',opacity:.5}))
 for(const seg of audioResult.segments)s.append(svg('path',{d:'M'+x(seg.start)+' '+y(seg.hz)+'H'+x(seg.end),stroke:'var(--accent)','stroke-width':4,'stroke-linecap':'round'}))
 for(let i=0;i<=4;i++)s.append(svg('text',{x:x(audioResult.duration*i/4),y:249,'text-anchor':i===0?'start':i===4?'end':'middle'},fmt(audioResult.recordingStart+audioResult.duration*i/4)+'s'))
 s.append(svg('text',{x:300,y:272,'text-anchor':'middle'},'Recording time · logarithmic frequency axis (Hz)'));by('audio-trajectory').replaceChildren(s);recluster()
}
function recluster(){
 if(!audioResult)return;const tolerance=Number(by('audio-tolerance').value);if(!Number.isFinite(tolerance)||tolerance<1||tolerance>50){by('audio-tolerance').value='15';return recluster()}
 clusters=pitchClusters(audioResult.segments,tolerance);by('audio-reference').value='';bars(by('audio-distribution'),clusters.map(c=>[fmt(c.hz)+' Hz',c.frames]),clusters.reduce((s,c)=>s+c.frames,0));by('audio-clusters').replaceChildren(...clusters.map((c,i)=>{const label=el('label',undefined,'audio-cluster'),cb=el('input');cb.type='checkbox';cb.checked=true;cb.value=String(i);cb.onchange=referenceOptions;label.append(cb,el('span',fmt(c.hz)+' Hz · '+c.segments+' segments · '+c.frames+' frames · spread '+fmt(c.spread)+'¢'));return label}));referenceOptions()
}
function selectedClusters(){return [...by('audio-clusters').querySelectorAll('input:checked')].map(e=>Number(e.value))}
function referenceOptions(){const ids=selectedClusters(),prior=by('audio-reference').value;by('audio-reference').replaceChildren(new Option('Choose reference',''),...ids.map(i=>new Option(fmt(clusters[i].hz)+' Hz',String(i))));if(ids.some(i=>String(i)===prior))by('audio-reference').value=prior;by('audio-ref-label').hidden=by('audio-span').value!=='octave';by('audio-merge-label').hidden=by('audio-span').value!=='octave';identified=null;by('audio-edit').disabled=true;by('audio-compare').disabled=true;by('audio-matches').replaceChildren();by('audio-match-status').textContent=ids.length+' selected pitch clusters.'+(ids.length<2?' Select at least two stable pitch clusters to build a model.':'');by('audio-identify').disabled=ids.length<2||ids.length>48||(by('audio-span').value==='octave'&&by('audio-reference').value==='')}
by('audio-tolerance').onchange=recluster;by('audio-span').onchange=referenceOptions;by('audio-merge').onchange=()=>referenceOptions();by('audio-reference').onchange=referenceOptions
by('audio-identify').onclick=()=>{
 try{const ids=selectedClusters(),hz=ids.map(i=>clusters[i].hz),octave=by('audio-span').value==='octave',referenceIndex=octave?(by('audio-reference').value===''?-1:ids.indexOf(Number(by('audio-reference').value))):0
 identified=audioModel(hz,{octave,referenceIndex,tolerance:octave?Number(by('audio-merge').value):0});const ranks=rankMatches(identified.model,all)
 by('audio-match-status').textContent='Reference '+fmt(identified.referenceHz)+' Hz · positions '+identified.values.map(fmt).join(' · ')+'¢ · '+ranks.length+' compatible candidates. Numerical matches only.'
 by('audio-matches').replaceChildren(table(['Model','Distance (¢)'],ranks.slice(0,10).map(r=>[link(modelLabel(r.model),'./?model='+encodeURIComponent(r.model.id)),fmt(r.distance)])));by('audio-edit').disabled=false;by('audio-compare').disabled=false
 }catch(err){identified=null;by('audio-edit').disabled=true;by('audio-compare').disabled=true;by('audio-matches').replaceChildren();by('audio-match-status').textContent=err.message}
}
by('audio-edit').onclick=()=>{if(identified){const d=documentFor(identified.model);location.href=shareURL(d,new URL('workbench.html',location.href))}}
by('audio-compare').onclick=()=>{if(!identified)return;comparisonInput=identified.model;const a=by('compare-a');a.querySelector('option[value="custom-local"]')?.remove();a.prepend(new Option('Measured pitch collection (local)',comparisonInput.id));a.value=comparisonInput.id;const best=rankMatches(comparisonInput,all)[0];if(best)by('compare-b').value=best.model.id;tab('comparison');compare()}
by('audio-export').onclick=()=>{if(audioResult)download('atlas-audio-analysis.json',JSON.stringify({...audioResult,schema:1,method:'Monophonic sampled-window periodicity analysis',windowSeconds:.093,hopSeconds:.1,clusterWidth:Number(by('audio-tolerance').value),interpretation:by('audio-span').value,referenceCluster:by('audio-reference').value===''?null:Number(by('audio-reference').value),octaveMergeTolerance:Number(by('audio-merge').value),clusters,selectedClusters:selectedClusters(),identified},null,2),'application/json')}
window.addEventListener('pagehide',()=>{clearAudio()})
function evidence(){
 const pending=catalog.scales.filter(m=>/pending/i.test(m.audit_status)),checks=[...(ledger.secondary_transcription_checks||[]),...(ledger.published_interval_checks||[])],counts=new Map()
 for(const m of pending)for(const sid of m.source_ids)counts.set(sid,(counts.get(sid)||0)+1)
 by('lab-evidence-metrics').replaceChildren(metric('Source-linked models',catalog.scales.length,'Catalog records'),metric('Pending',pending.length,'Not all primary sources verified'),metric('New checks',checks.length,'Secondary + publication text'),metric('Primary ledger',ledger.primary_records.length,'Existing reviewed records'))
 by('lab-review').replaceChildren(...checks.map(r=>box('source-card',el('strong',r.model_id+' · '+r.result),el('small',r.scope),el('p',r.limitations),link('Source',r.url),link('Open model','./?model='+encodeURIComponent(r.model_id)))))
 by('lab-queue').replaceChildren(table(['Source','Pending linked models'],[...counts].sort((a,b)=>b[1]-a[1]).map(([id,n])=>[id,n])))
}
async function init(){
 [catalog,ledger]=await Promise.all(['catalog.json','source-review.json'].map(async p=>{const r=await fetch(p);if(!r.ok)throw Error('Unable to load '+p);return r.json()}))
 const report=validateCatalog(catalog,modes);if(report.issues.length)throw Error('Catalog validation reported issues.')
 all=[...catalog.scales,...modes]
 by('stat-region').append(...[...new Set(all.map(m=>m.region).filter(Boolean))].sort().map(r=>new Option(r,r)))
 for(const id of ['compare-a','compare-b'])by(id).replaceChildren(...all.map(m=>new Option(modelLabel(m),m.id)))
 const params=new URLSearchParams(location.search);by('compare-a').value=all.some(m=>m.id===params.get('model'))?params.get('model'):'mode-ionian';by('compare-b').value=all.some(m=>m.id===params.get('comparison'))?params.get('comparison'):'mode-dorian';refreshStats();evidence();if(params.has('model')){tab('comparison');compare()}
}
init().catch(err=>{by('stat-metrics').replaceChildren(el('p',err.message));by('compare-status').textContent=err.message;by('lab-evidence-metrics').replaceChildren(el('p',err.message))})
