import {test} from 'node:test'
import assert from 'node:assert/strict'
import {models} from './examples.js'
import {analyze,positions} from './theory.js'
import {diagram} from './diagrams.js'
test('Five generated examples retain their ordered positions for every tonic',()=>{
 assert.equal(models.length,5)
 for(const m of models){
  const positionsInCents=positions(m.steps)
  assert.equal(Math.abs(positionsInCents.at(-1)-1200)<1e-8,m.circle_ready)
  for(let t=0;t<12;t++)for(const ref of ['Major','Dorian','Nearest 12-TET']){
   assert.deepEqual(analyze(m,t,'Sharps',ref).rows.map(r=>r.p),positionsInCents.slice(0,m.notes_count))
   const svg=diagram(m,t,'Sharps',ref)
   assert.match(svg,m.circle_ready?/interval circle/:/Open interval strip/);assert.doesNotMatch(svg,/NaN|undefined/)
  }
 }
})
import {readFileSync} from 'node:fs'
import {wheel,rotateModel,rotateTonic,notation} from './wheel.js'
const catalog=JSON.parse(readFileSync(new URL('./catalog.json',import.meta.url)))
test('Every geographic model is selectable and transposable through 24 ring positions',()=>{
 assert.equal(catalog.scales.length,413)
 for(const m of catalog.scales){
  assert.ok(catalog.regions.find(g=>g.id===m.geo_id).model_ids.includes(m.id))
  for(let t=0;t<12;t+=.5){
   assert.doesNotMatch(notation(m,t,'Sharps','Major'),/undefined|NaN/)
   const drawing=wheel(m,t,'Sharps','Major');assert.ok(drawing.includes('class="dial"'));assert.equal(drawing.includes('span-comparison'),!m.circle_ready)
  }
 }
 assert.equal(rotateTonic(11.5,1),0)
 const major=models.find(m=>m.id==='major')
 assert.match(notation(major,2,'Sharps','Major'),/F♯ · C♯/)
 assert.deepEqual(rotateModel(major,1).intervals_cents,[200,100,200,200,200,100,200])
})
import {modes} from './modes.js'
test('Dorian signatures follow tonic, and Shur preserves its research tuning',()=>{
 const dorian=modes.find(m=>m.name==='Dorian')
 for(const [tonic,signature] of [[0,'B♭ · E♭'],[2,'All natural'],[4,'F♯ · C♯']])
  assert.ok(notation(dorian,tonic,'Sharps','Major').includes(signature))
 const shur=catalog.scales.find(m=>m.name==='Shur')
 for(const t of [0,2,11])assert.deepEqual(analyze(shur,t).rows.map(r=>r.p),positions(shur.intervals_cents).slice(0,-1))
})
import {frequencies} from './sound.js'
test('playback preserves measured spans, microtonal intervals and transposition',()=>{
 for(const m of catalog.scales){
  const hz=frequencies(m,2.5)
  assert.equal(hz.length,m.intervals_cents.length+1)
  m.intervals_cents.forEach((step,i)=>assert.ok(Math.abs(1200*Math.log2(hz[i+1]/hz[i])-step)<1e-8))
  assert.ok(Math.abs(hz[0]/frequencies(m,2)[0]-2**(50/1200))<1e-10)
 }
})

import {nearestDegree} from './compare.js'
test('Concentric rings retain original degrees and open comparisons share a linear axis',()=>{
 const shur=catalog.scales.find(m=>m.name==='Shur')
 const major=modes[0]
 const draw=wheel(shur,2,'Sharps','Major',major)
 assert.equal((draw.match(/data-layer="0"/g)||[]).length,shur.intervals_cents.length)
 assert.equal((draw.match(/data-layer="1"/g)||[]).length,major.intervals_cents.length)
 assert.deepEqual(nearestDegree([0,200],1190,true),{index:0,delta:10})
 assert.deepEqual(nearestDegree([0,200],1190,false),{index:1,delta:-990})
 for(const m of catalog.scales.filter(m=>!m.circle_ready)){
  const chart=wheel(major,3,'Sharps','Major',m)
  assert.match(chart,/shared cent axis/);assert.doesNotMatch(chart,/undefined|NaN/)
 }
})

test('Batch 02 Javanese observations preserve the verified source values and distinctions',()=>{
 const expected=[["EXP-IDN-ELLIS-1885-SLENDRO-MEAN",[228,256,244,232,240],true,5],["EXP-IDN-ELLIS-1885-SLENDRO-LOWER-GENDER",[191,251,249,261,220],false,6],["EXP-IDN-ELLIS-1885-SLENDRO-UPPER-GENDER",[219,256,261,223,288],false,6],["EXP-IDN-ELLIS-1885-SLENDRO-LAND-SARON",[270,200,266,239,243],false,6],["EXP-IDN-ELLIS-1885-PELOG-INVENTORY",[137,309,129,112,133,278,102],true,7],["EXP-IDN-ELLIS-1885-PELOG-DANGSOE",[137,550,133,278,102],true,5],["EXP-IDN-ELLIS-1885-PELOG-BEM-ELLIS",[137,438,112,411,102],true,5],["EXP-IDN-ELLIS-1885-PELOG-BEM-LAND",[147,416,96,429,112],true,5],["EXP-IDN-ELLIS-1885-PELOG-BARANG-ELLIS",[137,438,112,133,380],true,5],["EXP-IDN-ELLIS-1885-PELOG-BARANG-LAND",[151,426,111,179,333],true,5]]
 const region=catalog.regions.find(g=>g.id==='exp-idn')
 assert.ok(region);assert.deepEqual(region.country_iso3_for_navigation,['IDN'])
 assert.equal(catalog.regions.length,66);assert.equal(catalog.sources.length,106)
 assert.deepEqual(region.model_ids,expected.map(row=>row[0]))
 for(const [id,steps,circular,n] of expected){
  const model=catalog.scales.find(m=>m.id===id)
  assert.ok(model);assert.deepEqual(model.intervals_cents,steps)
  assert.equal(model.circle_ready,circular);assert.equal(model.notes_count,n)
  assert.equal(model.reference_pitch_only,true);assert.ok(model.context_note)
  assert.deepEqual(model.source_ids,['EXP-ELLIS-1885'])
  assert.deepEqual(rotateModel(model,1).intervals_cents,steps)
  assert.match(wheel(model,0,'Sharps','Major'),/REFERENCE/)
 }
 assert.match(catalog.scales.find(m=>m.id.endsWith('PELOG-INVENTORY')).category,/not a mode/)
 assert.ok(catalog.sources.some(s=>s.id==='EXP-ELLIS-1885'))
})

test('Batch 03 Japanese and Ryukyuan models preserve interval order, provenance and reference-pitch semantics',()=>{
 const expected=[["B03-JP-MIYAKO","b03-japan",[100,400,200,100,400],"Theoretical modal representation"],["B03-JP-MINYO","b03-japan",[300,200,200,300,200],"Theoretical modal representation"],["B03-JP-RITSU","b03-japan",[200,300,200,200,300],"Theoretical modal representation"],["B03-JP-RYUKYU","b03-ryukyu",[400,100,200,400,100],"Theoretical modal representation"],["B03-JP-KOTO-ISAWA","b03-japan",[204,112,386,112,386],"Historical tuning observation"],["B03-JP-KOTO-MASTER","b03-japan",[185,152,346,107,410],"Historical tuning observation"]]
 const japan=catalog.regions.find(g=>g.id==='b03-japan'),ryukyu=catalog.regions.find(g=>g.id==='b03-ryukyu')
 assert.ok(japan&&ryukyu);assert.deepEqual(japan.country_iso3_for_navigation,['JPN']);assert.deepEqual(ryukyu.country_iso3_for_navigation,['JPN'])
 assert.deepEqual(japan.model_ids.filter(id=>id.startsWith('B03-JP-')),expected.filter(row=>row[1]==='b03-japan').map(row=>row[0]));assert.deepEqual(ryukyu.model_ids,['B03-JP-RYUKYU'])
 for(const [id,geo,steps,category] of expected){
  const m=catalog.scales.find(s=>s.id===id);assert.ok(m);assert.equal(m.geo_id,geo);assert.equal(m.category,category)
  assert.deepEqual(m.intervals_cents,steps);assert.equal(steps.reduce((a,b)=>a+b,0),1200);assert.equal(m.notes_count,5);assert.equal(m.circle_ready,true)
  assert.equal(m.reference_pitch_only,true);assert.ok(m.context_note);assert.ok(m.source_ids.every(id=>catalog.sources.some(s=>s.id===id)))
  assert.deepEqual(rotateModel(m,1).intervals_cents,steps);assert.match(wheel(m,0,'Sharps','Major'),/REFERENCE/)
  const compared=wheel(m,2.5,'Sharps','Major',modes[0]);assert.doesNotMatch(compared,/undefined|NaN/)
 }
 assert.equal(catalog.scales.filter(s=>s.id.startsWith('B03-JP-')).length,6)
 assert.match(catalog.sources.find(s=>s.id==='EXP-ELLIS-1885').citation,/522–523/)
})

test('Batch 04 preserves Azerbaijani theoretical ranges and Thai measured spans',()=>{
 const expected=[["B04-AZ-RAST","b04-azerbaijan",[200,200,100,200,200,100,200,200,100],false,10],["B04-AZ-SHUR","b04-azerbaijan",[200,100,200,200,100,200,200,100,200],false,10],["B04-AZ-SEGAH","b04-azerbaijan",[100,200,200,100,200,200,100,200,200],false,10],["B04-AZ-CHARGAH","b04-azerbaijan",[100,300,100,100,300,100,200,100,300,100],false,11],["B03-TH-7EDO","b03-thailand",[171.42857142857142,171.42857142857142,171.42857142857142,171.42857142857142,171.42857142857142,171.42857142857142,171.42857142857142],true,7],["B03-TH-REF","b03-thailand",[155,170,180,170,180,160,185],true,7],["B03-TH-RANAT-THUM","b03-thailand",[185,180,165,170,170,170,170,180,180,165,170,170,170,170,180,180],false,17],["B03-TH-RANAT-EK","b03-thailand",[255,170,170,170,170,180,180,165,170,170,170,170,180,180,165,170,170,170,170,180,180],false,22]]
 for(const [id,geo,steps,circular,n] of expected){
  const m=catalog.scales.find(s=>s.id===id);assert.ok(m);assert.equal(m.geo_id,geo)
  assert.deepEqual(m.intervals_cents,steps);assert.equal(m.circle_ready,circular);assert.equal(m.notes_count,n)
  assert.ok(m.context_note);assert.equal(m.reference_pitch_only,true);assert.ok(m.source_ids.every(id=>catalog.sources.some(s=>s.id===id)))
  assert.deepEqual(rotateModel(m,1).intervals_cents,steps);assert.match(wheel(m,0,'Sharps','Major'),/REFERENCE/)
  assert.doesNotMatch(wheel(m,2.5,'Sharps','Major',modes[0]),/undefined|NaN/)
 }
 assert.deepEqual(catalog.regions.find(g=>g.id==='b04-azerbaijan').country_iso3_for_navigation,['AZE'])
 assert.deepEqual(catalog.regions.find(g=>g.id==='b03-thailand').country_iso3_for_navigation,['THA'])
 assert.equal(catalog.sources.find(s=>s.id==='B04-TH-WISUTTIPAT-2015').license,'CC BY 4.0')
 assert.equal(catalog.scales.filter(m=>m.id.startsWith('B04-AZ-')).length,4)
 assert.equal(catalog.scales.filter(m=>m.id.startsWith('B03-TH-')).length,4)
})

test('Batches 05–08 retain documented pitch ranges, original tuning sequences and provenance',()=>{
 const expected=[["B05-KR-01","b05-korea",[200,300,200,200],false,5],["B05-KR-02","b05-korea",[200,300,200,300],false,5],["B05-KR-03","b05-korea",[300,200,200,300],false,5],["B05-KR-04","b05-korea",[200,300,200,200],false,5],["B05-KR-05","b05-korea",[200,300,200,300],false,5],["B06-ET-M0159","b06-ethiopia",[353,195,171,291],false,5],["B06-ET-M0161","b06-ethiopia",[338,202,197,268],false,5],["B06-ET-M0162","b06-ethiopia",[375,179,205,332],false,5],["B06-ET-M0164","b06-ethiopia",[326,228,158,272],false,5],["B06-ET-M0165","b06-ethiopia",[309,222,161,322],false,5],["B06-ET-M0166","b06-ethiopia",[308,174,175,342],false,5],["B06-ET-M0176","b06-ethiopia",[367,127,194,387],false,5],["B06-ET-M0179","b06-ethiopia",[348,183,209,303],false,5],["B06-ET-M0180","b06-ethiopia",[351,179,182,351],false,5],["B06-ET-M0183","b06-ethiopia",[344,194,144,372],false,5],["B06-ET-M0185","b06-ethiopia",[384,187,162,329],false,5],["B06-ET-M0186","b06-ethiopia",[333,172,195,390],false,5],["B07-HU-01","b07-hungary",[300,200,200,300,200],true,5],["B07-ES-01","b07-andalusia",[100,300,100,200,100,300,100],true,7],["B08-SB-01","b08-areare",[171.42857142857142,171.42857142857142,171.42857142857142,171.42857142857142,171.42857142857142,171.42857142857142,171.42857142857142],true,7],["B08-CO-M1","b08-colombia",[70,260,90,155,205,120,170,205,105,180,200,120,190,170,160,190],false,17],["B08-CO-M2","b08-colombia",[210,210,130,170,170,190,120,190,150,250,110,200,100],false,14],["B08-CO-M3","b08-colombia",[140,145,140,160,200,140,180,160,140,150,190,155,145,220,135,155,170,180,200],false,20],["B08-CO-M4","b08-colombia",[180,160,150,180,150,160,155,155,170,170,170,190,135,165,160,180,170,165,155],false,20],["B08-CO-M5","b08-colombia",[210,150,160,160,210,140,160,170,170,170,170,160,160,160,150,160,210,160,120,150,100],false,22],["B08-CO-M6","b08-colombia",[100,110,70,190,200,190,140,160,180,150,150,200,150,170,100,190,100],false,18],["B08-CO-M7","b08-colombia",[150,240,125,195,135,160,210,110,145,190,155,170,205,180,175,160,150,180,155,180,130,230,130],false,24],["B08-CO-M8","b08-colombia",[205,130,165,195,145,185,120,150,135,145,240,165,145,185,180,105,135],false,18],["B08-CO-M9","b08-colombia",[150,190,80,100,160,140,180,160,150,195,155,130,170,205,120,270,135,130,210,120,190,90],false,23]]
 for(const [id,geo,steps,circular,n] of expected){
  const m=catalog.scales.find(s=>s.id===id);assert.ok(m);assert.equal(m.geo_id,geo)
  assert.deepEqual(m.intervals_cents,steps);assert.equal(m.circle_ready,circular);assert.equal(m.notes_count,n)
  assert.ok(m.context_note);assert.equal(m.reference_pitch_only,true);assert.ok(m.source_ids.every(id=>catalog.sources.some(s=>s.id===id)))
  assert.deepEqual(rotateModel(m,1).intervals_cents,steps);assert.match(wheel(m,0,'Sharps','Major'),/REFERENCE/)
  assert.doesNotMatch(wheel(m,2.5,'Sharps','Major',modes[0]),/undefined|NaN/)
  if(id.startsWith('B06-ET-'))assert.equal(steps.reduce((a,b)=>a+b,0),m.reported_span_cents)
 }
 assert.equal(catalog.scales.filter(m=>/^B0[5-8]-/.test(m.id)).length,29)
})

test('Batches 09–10 evidence metadata, observed ranges and source integrity',()=>{
 const expected=[["B09-MM-PATALA","b09-myanmar",[166,181,168,179,173,179,167],false,8],["B09-MM-KYI-I","b09-myanmar",[162,173,183,154,175,168,153],false,8],["B09-MM-KYI-II","b09-myanmar",[193,187,163,149,183,187,159],false,8],["B09-AO-10450","b09-angola",[183,187,161,164,165,323,9],false,8],["B09-AO-10618","b09-angola",[146,213,178,136,176,341,15],false,8],["B09-AO-10622","b09-angola",[128,243,128,174,132,351,8],false,8],["B09-AO-10497","b09-angola",[175,199,134,169,192,337,31],false,8],["B09-AO-10500","b09-angola",[180,197,122,184,184,353,5],false,8],["B09-GE-TOP","b09-georgia",[173,167,162,199,186,168,170],false,8],["B09-GE-ALL","b09-georgia",[176,166,167,196,181,166,179],false,8],["B10-GB-ELLIS","b10-scotland",[197,144,154,208,150,156,191],true,7]]
 for(const [id,geo,steps,circular,n] of expected){
  const m=catalog.scales.find(s=>s.id===id);assert.ok(m);assert.equal(m.geo_id,geo)
  assert.deepEqual(m.intervals_cents,steps);assert.equal(m.circle_ready,circular);assert.equal(m.notes_count,n)
  assert.equal(m.reference_pitch_only,true);assert.match(m.audit_status,/Primary numerical evidence/)
  assert.deepEqual(rotateModel(m,1).intervals_cents,steps);assert.match(wheel(m,0,'Sharps','Major'),/REFERENCE/)
  assert.doesNotMatch(wheel(m,2.5,'Sharps','Major',modes[0]),/undefined|NaN/)
  if(m.reported_span_cents!==undefined)assert.equal(steps.reduce((a,b)=>a+b,0),m.reported_span_cents)
 }
 assert.equal(catalog.scales.filter(m=>/^B09-|^B10-/.test(m.id)).length,11)
 assert.equal(new Set(catalog.scales.map(m=>m.id)).size,catalog.scales.length)
 for(const m of catalog.scales){assert.ok(m.audit_status&&m.audit_note);assert.ok(m.intervals_cents.every(x=>Number.isFinite(x)&&x>0));if(m.circle_ready)assert.ok(Math.abs(m.intervals_cents.reduce((a,b)=>a+b,0)-1200)<1e-8);assert.ok(m.source_ids.length&&m.source_ids.every(id=>catalog.sources.some(s=>s.id===id)));assert.ok(catalog.regions.find(g=>g.id===m.geo_id).model_ids.includes(m.id))}
 assert.equal(catalog.scales.filter(m=>m.audit_status==='Source-based numerical representation rechecked').length,94)
 assert.equal(catalog.scales.filter(m=>m.audit_status==='Historical primary table rechecked').length,4)
})

import {playableRegions,coverageLabel} from './coverage.js'
test('Batches 11–14 preserve primary frequency observations',()=>{
 const expected=[["B11-BR-PIFANO-MEIA",[653,734,829,889,1020,1075,1183,1320,1487,1679,1784,2042,2180],[202,211,121,238,91,166,189,207,210,105,234,113],2087],["B11-BR-PIFANO-TRES",[623,695,791,825,959,995,1097,1225,1372,1552,1644,1912,2014],[189,224,73,261,64,169,191,196,213,100,261,90],2031],["B11-BR-PIFANO-INTER",[551,624,709,737,848,901,981,1084,1231,1407,1488,1739,1846],[215,221,68,242,105,148,172,221,231,97,270,103],2093]]
 for(const [id,hz,steps,span] of expected){
  const m=catalog.scales.find(s=>s.id===id);assert.ok(m);assert.deepEqual(m.source_frequencies_hz,hz);assert.deepEqual(m.intervals_cents,steps)
  const p=hz.map(v=>Math.round(1200*Math.log2(v/hz[0])));assert.deepEqual(steps,p.slice(1).map((v,i)=>v-p[i]));assert.equal(steps.reduce((a,b)=>a+b,0),span)
  assert.equal(m.circle_ready,false);assert.equal(m.notes_count,hz.length);assert.equal(m.reference_pitch_only,true);assert.ok(m.cultural_reuse_status)
  assert.doesNotMatch(wheel(m,2.5,'Sharps','Major',modes[0]),/undefined|NaN/)
 }
})

test('Public navigation contains only 66 playable geographic entries and linked references',()=>{
 assert.equal(catalog.scales.length,413);assert.equal(catalog.regions.length,66)
 assert.deepEqual(playableRegions(catalog.regions,catalog.scales),catalog.regions)
 const ids=new Set(catalog.scales.map(s=>s.id))
 for(const g of catalog.regions){assert.ok(g.model_ids.length);assert.ok(g.model_ids.every(id=>ids.has(id)&&catalog.scales.find(s=>s.id===id).geo_id===g.id));assert.equal(coverageLabel(g),g.model_ids.length+' models')}
 const assigned=catalog.regions.flatMap(g=>g.model_ids);assert.equal(assigned.length,413);assert.equal(new Set(assigned).size,413)
 for(const s of catalog.scales)assert.ok(assigned.includes(s.id))
 const referenced=new Set(catalog.scales.flatMap(m=>m.source_ids));assert.equal(referenced.size,106);assert.ok(catalog.sources.every(s=>referenced.has(s.id)))
 const fake=[{id:'empty',model_ids:[]},{id:'missing',model_ids:['missing-id']},{id:'context',coverage_status:'context_only',model_ids:['example']},{id:'wrong',model_ids:['example']},{id:'ok',model_ids:['example']}]
 assert.deepEqual(playableRegions(fake,[{id:'example',geo_id:'ok'}]).map(g=>g.id),['ok'])
})

test('Batches 15–18 preserve source-specific measured and teaching models',()=>{
 const expected=[["B15-EC-CAICEDO-1","b15-esmeraldas",[121.2,208.7,166,210.1,127.1,184.1,183.5,129,185,184,131,187,197,122,160,212],false,17],["B15-EC-CAICEDO-2","b15-esmeraldas",[146.3,187,169,178.9,150.6,178.9,171.5,139,189.9,157.4,192.5,136,207,144.2,124.7,171.5],false,17],["B15-EC-J-AYOVI","b15-esmeraldas",[162.9,216.3,193.8,135.4,165.3,220,194.8,184,170.5,170.5,214.1,113.3,195.2,186,232.4,88.2,195.2,206,86.6,253.3,194,202,79.6],false,24],["B17-WA-SILABA","b17-mande-kora",[200,200,100,200,200,200,100],true,7],["B17-WA-SAUTA","b17-mande-kora",[200,200,200,100,200,200,100],true,7],["B18-TH-KHENE-2025","b18-isan-khene",[193,55,240,211,57,200,49,199,206,68,225,222,28,233,220],false,16]]
 for(const [id,geo,steps,circular,n] of expected){const m=catalog.scales.find(s=>s.id===id);assert.ok(m);assert.equal(m.geo_id,geo);assert.deepEqual(m.intervals_cents,steps);assert.equal(m.circle_ready,circular);assert.equal(m.notes_count,n);assert.equal(m.reference_pitch_only,true);assert.ok(m.cultural_reuse_status);assert.deepEqual(rotateModel(m,1).intervals_cents,steps);assert.match(wheel(m,0,'Sharps','Major'),/REFERENCE/);assert.doesNotMatch(wheel(m,2.5,'Sharps','Major',modes[0]),/undefined|NaN/);if(m.source_reported_bar_count){assert.equal(m.notes_count,m.source_reported_bar_count);assert.equal(steps[0],m.source_reported_first_interval_cents)}}
 const khene=catalog.scales.find(m=>m.id==='B18-TH-KHENE-2025');const hz=[...khene.source_right_tubes_hz,...khene.source_left_tubes_hz].sort((a,b)=>a-b);assert.equal(hz.length,16);assert.deepEqual(hz,khene.source_frequencies_hz);const p=hz.map(v=>Math.round(1200*Math.log2(v/hz[0])));assert.deepEqual(khene.intervals_cents,p.slice(1).map((v,i)=>v-p[i]));assert.equal(khene.reported_span_cents,p.at(-1));assert.ok(hz.includes(384)&&hz.includes(395));assert.ok(hz.includes(887)&&hz.includes(331));assert.equal(catalog.scales.filter(m=>/^B1[5-8]-/.test(m.id)).length,6)
})

test('Batches 19–22 preserve documented pitch descriptions and nominal ranges',()=>{
 const expected=[["B19-BO-QUENA","b19-bolivia-quena",[200,200,100,200,200,200,100,200,200,100,200,200,200,100],false,15],["B20-GM-BALO","b20-gambia-balo",[171.42857142857142,171.42857142857142,171.42857142857142,171.42857142857142,171.42857142857142,171.42857142857142,171.42857142857142],true,7],["B20-MG-VALIHA","b20-madagascar-valiha",[200,200,100,200,200,200,100,200,200,100,200,200,200,100],false,15],["B21-VN-BAC","b21-vietnam-hue",[200,300,200,200,300],true,5],["B21-VN-NAM","b21-vietnam-hue",[300,200,200,300,200],true,5],["B22-KH-PENTA","b22-cambodia-khmer",[200,200,300,200,300],true,5],["B22-KH-HEPTA","b22-cambodia-khmer",[200,200,100,200,200,100,200],true,7]]
 for(const [id,geo,steps,circular,n] of expected){const m=catalog.scales.find(s=>s.id===id);assert.ok(m);assert.equal(m.geo_id,geo);assert.deepEqual(m.intervals_cents,steps);assert.equal(m.circle_ready,circular);assert.equal(m.notes_count,n);assert.equal(m.reference_pitch_only,true);assert.ok(m.cultural_reuse_status);assert.deepEqual(rotateModel(m,1).intervals_cents,steps);assert.match(wheel(m,0,'Sharps','Major'),/REFERENCE/);assert.doesNotMatch(wheel(m,2.5,'Sharps','Major',modes[0]),/undefined|NaN/);if(m.source_semitone_positions)assert.deepEqual(steps,m.source_semitone_positions.slice(1).map((v,i)=>100*(v-m.source_semitone_positions[i])))}
 const valiha=catalog.scales.find(m=>m.id==='B20-MG-VALIHA');const pitches=[...valiha.source_left_hand_midi,...valiha.source_right_hand_midi].sort((a,b)=>a-b);assert.equal(pitches.length,15);assert.deepEqual(valiha.intervals_cents,pitches.slice(1).map((v,i)=>100*(v-pitches[i])));assert.equal(pitches.at(-1)-pitches[0],24)
 const balo=catalog.scales.find(m=>m.id==='B20-GM-BALO');assert.equal(balo.category,'Theoretical tuning comparator');assert.ok(balo.intervals_cents.every(v=>v===1200/7));assert.equal(catalog.scales.filter(m=>/^B(19|20|21|22)-/.test(m.id)).length,7)
})

test('Batches 23–26 preserve measured fundamentals, statistical means and teaching pitch references',()=>{
 const expected=[["B23-NI-MARIMBA","b23-nicaragua-marimba",[200,200,100,200,200,100,200,200,200,100,200,200,100,200,200,200,100,200,200,100,200],false,22],["B23-TT-SOPRANO-OUTER","b23-trinidad-steelpan",[92,110,104,101,102,93,109,75,113,83,129],false,12],["B25-NG-UBOAKA-EZE","b25-igbo-uboaka",[200,200,100,200,200,100,200],true,7],["B26-LT-CLUSTER-1","b26-lithuania-vocal",[193,146,186,202],false,5],["B26-LT-CLUSTER-2","b26-lithuania-vocal",[218,166,118,184],false,5],["B26-LT-CLUSTER-4","b26-lithuania-vocal",[197,202,120,189],false,5],["B26-LT-CLUSTER-5","b26-lithuania-vocal",[197,111,198,196],false,5],["B26-LT-CLUSTER-6","b26-lithuania-vocal",[203,119,197,160],false,5],["B26-LT-CLUSTER-7","b26-lithuania-vocal",[185,165,156,190],false,5]]
 for(const [id,geo,steps,circular,n] of expected){const m=catalog.scales.find(s=>s.id===id);assert.ok(m);assert.equal(m.geo_id,geo);assert.deepEqual(m.intervals_cents,steps);assert.equal(m.circle_ready,circular);assert.equal(m.notes_count,n);assert.equal(m.reference_pitch_only,true);assert.ok(m.cultural_reuse_status);assert.deepEqual(rotateModel(m,1).intervals_cents,steps);assert.match(wheel(m,0,'Sharps','Major'),/REFERENCE/);assert.doesNotMatch(wheel(m,2.5,'Sharps','Major',modes[0]),/undefined|NaN/);if(m.source_reported_intervals_semitones)assert.deepEqual(steps,m.source_reported_intervals_semitones.map(x=>Math.round(x*100)))}
 const sp=catalog.scales.find(m=>m.id==='B23-TT-SOPRANO-OUTER');const hz=sp.source_frequencies_hz;assert.equal(hz.length,12);const p=hz.map(v=>Math.round(1200*Math.log2(v/hz[0])));assert.deepEqual(sp.intervals_cents,p.slice(1).map((v,i)=>v-p[i]));assert.equal(sp.reported_span_cents,p.at(-1));assert.equal(sp.circle_ready,false)
 const ni=catalog.scales.find(m=>m.id==='B23-NI-MARIMBA');assert.equal(ni.notes_count,ni.source_reported_key_count);assert.equal(ni.intervals_cents.reduce((a,b)=>a+b,0),3600)
 const ig=catalog.scales.find(m=>m.id==='B25-NG-UBOAKA-EZE');assert.equal(ig.source_reported_tine_count,ig.notes_count+1);assert.deepEqual(ig.intervals_cents,ig.source_semitone_positions.slice(1).map((v,i)=>100*(v-ig.source_semitone_positions[i])))
 const lt=catalog.scales.filter(m=>m.id.startsWith('B26-LT-CLUSTER-'));assert.deepEqual(lt.map(m=>m.source_cluster_number),[1,2,4,5,6,7]);assert.ok(lt.every(m=>!m.circle_ready&&m.notes_count===5));assert.equal(catalog.scales.filter(m=>/^B(23|24|25|26)-/.test(m.id)).length,14)
})

test('Follow-up source-specific pitch models preserve ranges and measured ratios',()=>{
 for(const [id,hz] of [
  ['B25-WA-DE482',[287,302,345,373,422,470,503,577]],
  ['B25-WA-DE493',[489,568,650,724,863,992]],
  ['B25-WA-DE589',[213,242,267,293,319,369,400,443]]
 ]){
  const m=catalog.scales.find(s=>s.id===id)
  assert.deepEqual(m.source_frequencies_hz,hz)
  assert.equal(m.circle_ready,false)
  assert.equal(m.notes_count,hz.length)
  const played=frequencies(m,0)
  hz.forEach((value,i)=>assert.ok(Math.abs(played[i]/played[0]-value/hz[0])<1e-10))
 }
 const siku=catalog.scales.find(s=>s.id==='B23-AR-SIKU')
 assert.deepEqual(siku.intervals_cents,[200,200,100,200,200,100,200,200,200,100,200,200])
 assert.equal(siku.circle_ready,false)
 const shakuhachi=catalog.scales.find(s=>s.id==='B26-JP-SHAKUHACHI')
 assert.deepEqual(shakuhachi.intervals_cents,[300,200,200,300,200])
 assert.equal(shakuhachi.circle_ready,true)
})


test('Batch 27 Mongolian pentatonic forms preserve the five theoretical octave species',()=>{
 const expected=[[200,200,300,200,300],[200,300,200,200,300],[200,300,200,300,200],[300,200,200,300,200],[300,200,300,200,200]];
 const region=catalog.regions.find(g=>g.id==='b27-mongolia');assert.deepEqual(region.country_iso3_for_navigation,['MNG']);
 const models=region.model_ids.filter(id=>id.startsWith('B27-MN-')).map(id=>catalog.scales.find(m=>m.id===id));assert.deepEqual(models.map(m=>m.intervals_cents),expected);
 for(const m of models){assert.equal(m.notes_count,5);assert.equal(m.circle_ready,true);assert.equal(m.reference_pitch_only,true);assert.equal(m.intervals_cents.reduce((a,b)=>a+b,0),1200);assert.deepEqual(m.source_ids,["B27-MN-LUVSANGENDEN-2023","B27-MN-UNESCO-TRADITIONAL"]);assert.doesNotMatch(wheel(m,2.5,'Sharps','Major',modes[0]),/NaN|undefined/);}
})


test('Batches 28–30 preserve measured and nominal open-span inventories',()=>{
 const expected=[["B28-ID-BALI-A",[130,143,405,113],791],["B28-ID-BALI-B",[117,158,374,124],773],["B28-ID-BALI-C",[127,156,354,132],769],["B28-ID-BALI-D",[137,144,400,120],801],["B28-ID-BALI-E",[139,186,382,119],826],["B28-ID-BALI-F",[103,141,406,102],752],["B28-ID-BALI-G",[130,169,379,118],796],["B28-ID-BALI-H",[124,178,385,121],808],["B28-ID-BALI-I",[122,167,386,117],792],["B28-ID-BALI-J",[138,145,400,102],785],["B28-ID-BALI-K",[143,156,399,111],809],["B29-PH-TARAKA",[198,189,226,231,248,329,122],1543],["B29-PH-PRACTICE",[149,324,129,182,170,213,166],1333],["B30-FI-BRONZE",[200,200,100,200],700],["B30-FI-STEEL",[100,200,200,200],700]];
 for(const [id,intervals,span] of expected){const m=catalog.scales.find(s=>s.id===id);assert.deepEqual(m.intervals_cents,intervals);assert.equal(m.circle_ready,false);assert.equal(m.notes_count,intervals.length+1);assert.equal(m.reported_span_cents,span);assert.equal(m.reference_pitch_only,true);assert.doesNotMatch(wheel(m,2.5,'Sharps','Major',modes[0]),/NaN|undefined/);}
 assert.equal(catalog.regions.find(g=>g.id==='b28-bali').model_ids.length,11);assert.equal(catalog.regions.find(g=>g.id==='b29-maranao').model_ids.length,2);assert.equal(catalog.regions.find(g=>g.id==='b30-finland').model_ids.length,2);
});


test('Batches 31–38 preserve source-specific pitch inventories and attribution',()=>{
 const expected=[["B31-MW-BANGWE-01",[243,137,174,202,180,180,179,148,137,150,183],1913,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-BANGWE-02",[143,166,159,180,182,164,186,154,175,159,173,183],2024,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-BANGWE-03",[161,242,137,231,130,234,127,179,154,175],1770,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-BANGWE-04",[211,171,186,141,179,185,207,166,169,153],1768,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-BANGWE-05",[65,236,175,159,173,158,167,173,213,190,156],1865,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-BANGWE-06",[227,141,158,132,215,151,249,186,124,197,153,162],2095,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-BANGWE-07",[137,187,186,136,185,194,175,180],1380,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-BANGWE-08",[172,218,157,160,167,207,168,153],1402,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-BANGWE-09",[132,223,185,168,193,156,160],1217,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-01",[154,242,151,155,157,233,126,186,187,187,197,151,159,170,149],2604,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-02",[136,151,182,217,123,201,181,180,148,193,96,201],2009,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-03",[218,132,180,146,118,215,191,148,181,201,163,165,151,139,177],2525,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-04",[142,174,194,159,168,153,153,194,189,180,216,152,157,175,131,204,179],2920,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-05",[98,146,118,215,216,147,178,199,161,179,204,183,119],2163,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-06",[179,162,194,125,147,180,162,172,178,199,162,179,204,182,119],2544,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-07",[131,143,171,190,171,163,225,165,177,193,152,94,172,278,123,147],2695,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-08",[201,240,175,127,215,139,152,185,207,184,182,151,165,151,138],2612,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-09",[166,243,150,188,310,228,137,206,184,183,151,191,124,116],2577,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-10",[201,137,206,167,136,156,325,188,148,175,158,176,227,128,165,212],2905,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-11",[193,173,176,160,193,173,80,198,199,197,160,162,148,110,103],2425,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-12",[184,214,176,160,170,175,121,184,183,150,217,170],2104,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-13",[198,178,161,130,153,215,165,175,180,201,181,147,208,160,169,112],2733,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-14",[163,189,188,154,185,141,204,144,164,154,191,150,193,168,107,133],2628,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-15",[255,173,202,168,153,184,147,154,241,124,170,155,165],2291,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-16",[238,179,153,182,173,143,207,206,146,179,195,131,268,146],2546,["B31-MW-VAN-ZANTEN-1980"]],["B31-MW-VALIMBA-17",[244,174,138,248,142,201,179,141,151,266,136,96,258,128,96],2598,["B31-MW-VAN-ZANTEN-1980"]],["B32-CN-M341-2",[203,197,304,201,295,405],1605,["B32-CN-ZHANG-2004"]],["B32-CN-M282-20",[250,178,152,200,200,200,300],1480,["B32-CN-ZHANG-2004"]],["B32-CN-M253-4",[285,155,115,118,124,146,177,200],1320,["B32-CN-ZHANG-2004"]],["B33-UG-LUDAYA",[291,269,216,212,155,165,118,155],1581,["B33-UG-COOKE-1971"]],["B34-NO-HARDANGER-STANDARD",[500,700,700],1900,["B34-NO-HFAA"]],["B35-DM-M0293",[355,141,179,167,135,191],1168,["B35-SE-SUNDBERG-1969","B35-DAMUSC-2023"]],["B35-DM-M0294",[372,135,175,139,164,174],1159,["B35-SE-SUNDBERG-1969","B35-DAMUSC-2023"]],["B35-DM-M0141",[154,189,154,200,211,134,103,93,160,170,161,206,189,165,61,129],2479,["B36-CN-RAO-1987","B35-DAMUSC-2023"]],["B35-DM-M0142",[158,180,357,201,246,93,164,165,362,192,159,181],2458,["B36-CN-RAO-1987","B35-DAMUSC-2023"]],["B35-DM-M0143",[149,190,353,192,215,87,148,217,302,194,148,483],2678,["B36-CN-RAO-1987","B35-DAMUSC-2023"]],["B35-DM-M0144",[124,215,318,196,205,101,184,183,318,194,166,464],2668,["B36-CN-RAO-1987","B35-DAMUSC-2023"]],["B35-DM-M0279",[170,148,154,195,187,201,140],1195,["B36-CN-THRASHER-1978","B35-DAMUSC-2023"]],["B35-DM-M0280",[170,148,154,195,187,136,204],1194,["B36-CN-THRASHER-1978","B35-DAMUSC-2023"]],["B35-DM-M0281",[177,160,158,161,189,126,209],1180,["B36-CN-THRASHER-1978","B35-DAMUSC-2023"]],["B35-DM-M0282",[151,152,148,177,198,160,214],1200,["B36-CN-THRASHER-1978","B35-DAMUSC-2023"]],["B35-DM-M0283",[200,175,110,195,195,110,215],1200,["B36-CN-THRASHER-1978","B35-DAMUSC-2023"]],["B35-DM-M0217",[121,306,324,216,297,178,231,288,264,289,289,105,284,232,322,255,110,292,226,228],4857,["B37-BF-STRAND-2009","B35-DAMUSC-2023"]],["B35-DM-M0218",[144,188,201,178,273,301,295,233,156,280,275,269,243,146,268,259,283,239,141,281,198,157],5008,["B37-BF-STRAND-2009","B35-DAMUSC-2023"]],["B35-DM-M0219",[198,260,123,223,269,323,211,379,88,295,180,482,302,91,371,185,281,230,131,297,136,267],5322,["B37-BF-STRAND-2009","B35-DAMUSC-2023"]],["B35-DM-M0189",[689,245,257,368,329,246,253,206,181,260,83,253,213,231,92,718],4624,["B38-TZ-KUBIK-1984","B35-DAMUSC-2023"]]];
 for(const [id,iv,span,sources] of expected){const m=catalog.scales.find(s=>s.id===id);assert.deepEqual(m.intervals_cents,iv);assert.equal(m.reported_span_cents,span);assert.deepEqual(m.source_ids,sources);assert.equal(m.reference_pitch_only,true);assert.doesNotMatch(wheel(m,2.5,'Sharps','Major',modes[0]),/NaN|undefined/);if(m.source_frequencies_hz){const p=m.source_frequencies_hz.map(v=>Math.round(1200*Math.log2(v/m.source_frequencies_hz[0])));assert.deepEqual(iv,p.slice(1).map((v,i)=>v-p[i]));}if(m.source_database_id){assert.ok(m.audit_status.includes('primary numerical recheck pending')||(/^B35-DM-M014[1-4]$/.test(m.id)&&m.audit_status==='Primary publication pitch table rechecked'));assert.ok(sources.includes('B35-DAMUSC-2023'));}}
 assert.equal(expected.length,46);
});


test('Batches 39–45 preserve priority-region theoretical and nominal inventories',()=>{
 const expected=[["B39-BG-HICAZ",[100,300,100,200,100,200,200],1200,["B39-BG-KIRILOV-2021"]],["B39-BG-KARCIGAR",[200,100,200,100,300,100,200],1200,["B39-BG-KIRILOV-2021"]],["B39-BG-MUSTEAR",[200,100,300,100,200,100,200],1200,["B39-BG-KIRILOV-2021"]],["B39-BG-HUZZAM",[200,100,100,300,100,200,200],1200,["B39-BG-KIRILOV-2021"]],["B39-BG-SULTANI-YEGAH",[200,100,200,200,100,300,100],1200,["B39-BG-KIRILOV-2021"]],["B39-BG-SUZINAK",[200,200,100,200,100,300,100],1200,["B39-BG-KIRILOV-2021"]],["B39-BG-HICAZKAR",[100,300,100,200,100,300,100],1200,["B39-BG-KIRILOV-2021"]],["B40-KG-MAJOR",[500,200,200,100],1000,["B40-KG-SIPOS-2014"]],["B40-KG-MINOR",[500,100,200,200],1000,["B40-KG-SIPOS-2014"]],["B41-KZ-CORE",[200,200],400,["B41-KZ-SIPOS-2001"]],["B41-KZ-DIATONIC",[200,100,200,200,100,200,200],1200,["B41-KZ-SIPOS-2001"]],["B42-AM-CONJUNCT",[200,200,100,200,200,100,200,200,100],1500,["B42-AM-CROWLEY-GOMEZ-2025","B42-AM-AVC"]],["B43-RO-NAI-20",[100,200,200,200,100,200,200,100,200,200,200,100,200,200,100,200,200,200,100],3200,["B43-RO-PIMENTEL-2009"]],["B44-VE-CUATRO",[200,300,400],900,["B44-VE-TUCUATRO","B44-VE-AMEDIOTONO"]],["B44-AN-CHARANGO",[300,200,300,400],1200,["B44-AN-VETTER-CHARANGO"]],["B45-HI-HIGH-G",[400,300,200],900,["B45-HI-UKULELE-CLASSROOM","B45-HI-NELSON"]],["B45-HI-LOW-G",[500,400,500],1400,["B45-HI-UKULELE-CLASSROOM","B45-HI-NELSON"]]];
 for(const [id,iv,span,sources] of expected){const m=catalog.scales.find(s=>s.id===id);assert.deepEqual(m.intervals_cents,iv);assert.equal(m.reported_span_cents,span);assert.deepEqual(m.source_ids,sources);assert.equal(m.reference_pitch_only,true);assert.doesNotMatch(wheel(m,2.5,'Sharps','Major',modes[0]),/NaN|undefined/);}
 assert.equal(expected.length,17);
 const am=catalog.scales.find(m=>m.id==='B42-AM-CONJUNCT');assert.equal(am.circle_ready,false);assert.equal(am.reported_span_cents,1500);assert.equal(am.notes_count,10);
 const nai=catalog.scales.find(m=>m.id==='B43-RO-NAI-20');assert.equal(nai.notes_count,20);assert.equal(nai.source_pitch_midi.length,20);
});

import {pitches as researchPitches,distance as pitchDistance,rankMatches,filterModels,validateCatalog} from './research.js'
test('Research explorer validates the full catalog without claiming source verification',()=>{
 const report=validateCatalog(catalog,modes)
 assert.equal(report.total,420)
 assert.deepEqual(report.issues,[])
 const altered={...catalog,scales:catalog.scales.map((m,i)=>i===0?{...m,intervals_cents:[-1,...m.intervals_cents.slice(1)]}:m)}
 assert.ok(validateCatalog(altered,modes).invalid.includes(catalog.scales[0].id))
})
test('Ordered pitch distance is symmetric, reference aligned and span aware',()=>{
 const ionian=modes[0],rast={...ionian,id:'test-rast',intervals_cents:[200,150,150,200,200,150,150]}
 assert.equal(pitchDistance(ionian,ionian),0)
 assert.ok(Math.abs(pitchDistance(ionian,rast)-100/7)<1e-10)
 assert.equal(pitchDistance(ionian,rast),pitchDistance(rast,ionian))
 const open=catalog.scales.find(m=>!m.circle_ready)
 assert.equal(pitchDistance(ionian,open),null)
 assert.equal(researchPitches(open).length,open.notes_count)
 assert.equal(researchPitches(ionian).length,7)
 for(const m of [...catalog.scales,...modes])assert.equal(pitchDistance(m,m),0)
 const ranked=rankMatches(ionian,[...catalog.scales,...modes])
 assert.ok(ranked.every((x,i)=>x.model.id!==ionian.id&&x.model.circle_ready&&(i===0||x.distance>=ranked[i-1].distance)))
})
test('Explorer search combines region, pitch count, local script and evidence filters',()=>{
 const all=[...catalog.scales,...modes]
 assert.ok(filterModels(all,{query:'宫'}).some(m=>m.id==='CN-01'))
 assert.ok(filterModels(all,{query:'Gong China',region:'china',count:5}).some(m=>m.id==='CN-01'))
 assert.equal(filterModels(all,{region:'western',count:7,tuning:'Built-in 12-TET',micro:'equal'}).length,7)
 assert.ok(filterModels(all,{span:'open'}).every(m=>!m.circle_ready))
 assert.equal(filterModels(all,{query:'no-such-model-1234567'}).length,0)
})

import {comparisonStats} from './research.js'
test('Quantitative analysis distinguishes overlap, degree deviations and alignment',()=>{
 const a=modes[0],b={...a,intervals_cents:[200,150,150,200,200,150,150]}
 const s=comparisonStats(a,b)
 assert.deepEqual(s.deviations,[0,0,-50,0,0,0,-50])
 assert.equal(s.shared,5);assert.equal(s.max,50)
 assert.ok(Math.abs(s.overlap-500/9)<1e-10)
 assert.ok(Math.abs(s.mean-100/7)<1e-10)
 assert.equal(s.distance,pitchDistance(a,b))
 const unequal=catalog.scales.find(m=>m.circle_ready&&m.notes_count!==7)
 assert.equal(comparisonStats(a,unequal).deviations,null)
 const mixed=comparisonStats(a,catalog.scales.find(m=>!m.circle_ready))
 assert.equal(mixed.distance,null);assert.equal(mixed.overlap,null);assert.equal(mixed.deviations,null)
 for(const m of [...catalog.scales,...modes]){const r=comparisonStats(m,m);assert.equal(r.distance,0);assert.equal(r.overlap,100);assert.equal(r.max,0)}
})

import {provenance,mapPoint,renderProvenanceMap} from './geography.js'
test('Geographical context uses only existing catalog navigation anchors',()=>{
 const a=provenance(catalog.scales.find(m=>m.id==='AR-MT-13'),catalog.regions)
 const b=provenance(catalog.scales.find(m=>m.id==='AR-MT-43'),catalog.regions)
 assert.equal(a.location,'Arabic-speaking regions')
 assert.deepEqual(mapPoint(a.anchor),{x:215,y:61})
 assert.match(renderProvenanceMap(a,b),/data-role="shared"/)
 const western=provenance(modes[0],catalog.regions)
 assert.equal(western.anchor,null)
 assert.doesNotMatch(renderProvenanceMap(western,a),/data-role="primary"/)
 assert.match(renderProvenanceMap(western,western),/Neither model/)
})

import {playbackPlan,canPair,player} from './sound.js'
test('Audio plans preserve every model pitch and documented endpoint',()=>{
 for(const model of [...catalog.scales,...modes]){
  const expected=frequencies(model,2.5),p=playbackPlan({primary:model,tonic:2.5,direction:'ascending'})
  assert.deepEqual(p.map(([v])=>v.hz),expected)
  const desc=playbackPlan({primary:model,tonic:2.5,direction:'descending'})
  assert.deepEqual(desc.map(([v])=>v.hz),[...expected].reverse())
  const both=playbackPlan({primary:model,tonic:2.5,direction:'both'})
  assert.deepEqual(both.map(([v])=>v.hz),[...expected,...expected.slice(0,-1).reverse()])
  assert.equal(playbackPlan({primary:model,tonic:2.5,mode:'note',note:{layer:0,index:expected.length-1}})[0][0].hz,expected.at(-1))
 }
})
test('Paired listening preserves ordered pitches without inventing correspondence',()=>{
 const a=modes[0],b=catalog.scales.find(m=>m.id==='AR-02'),open=catalog.scales.find(m=>!m.circle_ready)
 assert.equal(canPair(a,b),true)
 const base={primary:a,secondary:b,tonic:0,direction:'ascending'},x=frequencies(a,0),y=frequencies(b,0)
 const seq=playbackPlan({...base,mode:'sequential'})
 assert.deepEqual(seq.map(([p])=>p.hz),[...x,...y])
 const alt=playbackPlan({...base,mode:'alternating'})
 assert.deepEqual(alt.map(([p])=>p.hz),x.flatMap((v,i)=>[v,y[i]]))
 const simultaneous=playbackPlan({...base,mode:'together'})
 assert.deepEqual(simultaneous.map(row=>row.map(p=>p.hz)),x.map((v,i)=>[v,y[i]]))
 assert.equal(canPair(a,open),false)
 assert.throws(()=>playbackPlan({...base,secondary:open,mode:'together'}),/equal pitch counts/)
 assert.equal(playbackPlan({...base,secondary:open,mode:'sequential'}).length,x.length+frequencies(open,0).length)
})
function fakeAudio(state='running'){
 const nodes=[],gains=[],frames=new Map();let frameId=0
 const param=()=>({value:0,events:[],setValueAtTime(v,t){this.events.push([v,t]);this.value=v},linearRampToValueAtTime(v,t){this.events.push([v,t])},exponentialRampToValueAtTime(v,t){this.events.push([v,t])},cancelScheduledValues(){},setTargetAtTime(v,t){this.events.push([v,t]);this.value=v}})
 const ctx={state,currentTime:0,destination:{},addEventListener(){},createGain(){const g={gain:param(),connect(){},disconnect(){}};gains.push(g);return g},createPeriodicWave(){return {}},createOscillator(){const o={frequency:param(),stops:[],connect(){},disconnect(){},setPeriodicWave(){},start(t){this.started=t},stop(t){this.stops.push(t)}};nodes.push(o);return o}}
 const env={createContext:()=>ctx,requestFrame(fn){const id=++frameId;frames.set(id,fn);return id},cancelFrame(id){frames.delete(id)}}
 const advance=time=>{ctx.currentTime=time;const batch=[...frames.values()];frames.clear();batch.forEach(fn=>fn())}
 return {ctx,env,nodes,gains,frames,advance}
}
test('Audio scheduling follows the audio clock, caps gain and cancels all future notes',async()=>{
 const f=fakeAudio(),states=[],frames=[]
 const audio=player(v=>states.push(v),v=>frames.push(v),f.env)
 audio.setVolume(500)
 await audio.startPlan({primary:modes[0],secondary:modes[1],mode:'together',tonic:0},{tempo:120,instrument:'piano',drone:true})
 assert.equal(f.nodes.length,30)
 assert.equal(f.gains[0].gain.value,.35)
 assert.ok(f.gains.slice(1).every(g=>g.gain.events.every(([v])=>v<=.23)))
 assert.equal(f.nodes[0].frequency.events[0][0],frequencies(modes[0],0)[0])
 f.advance(.05);assert.equal(frames.at(-1).length,2)
 f.advance(.49);assert.equal(frames.at(-1).length,0)
 f.advance(.55);assert.equal(frames.at(-1)[0].index,1)
 audio.setVolume(-50);assert.equal(f.gains[0].gain.value,0)
 audio.stop();assert.equal(states.at(-1),false);assert.equal(frames.at(-1).length,0)
 assert.equal(f.frames.size,0);assert.ok(f.nodes.every(n=>n.stops.at(-1)<=.58))
})
test('A pending audio resume cannot restart playback after stop or replacement',async()=>{
 const f=fakeAudio('suspended');let release
 f.ctx.resume=()=>new Promise(resolve=>{release=()=>{f.ctx.state='running';resolve()}})
 const states=[],audio=player(v=>states.push(v),()=>{},f.env)
 const pending=audio.startPlan({primary:modes[0]})
 audio.stop();release();await pending
 assert.equal(f.nodes.length,0);assert.equal(f.frames.size,0);assert.equal(states.at(-1),false)
 await audio.startPlan({primary:modes[1]})
 assert.equal(f.nodes.length,15);audio.stop()
})
test('Playback always stops after a single ascending and descending pass',async()=>{
 const f=fakeAudio(),audio=player(()=>{},()=>{},f.env)
 await audio.startPlan({primary:modes[0],direction:'ascending'},{loop:true,tempo:120})
 assert.equal(f.nodes.length,15)
 f.advance(8);assert.equal(f.nodes.length,15);assert.equal(f.frames.size,0)
})

import {distanceMatrix,lookupDistance,clustersAt,neighborhood,matrixCSV} from './network-core.js'
test('Network uses the established distance and never joins incompatible spans',()=>{
 const all=[...catalog.scales,...modes],matrix=distanceMatrix(all)
 assert.equal(matrix.n,all.length)
 for(const a of all){
  assert.equal(lookupDistance(matrix,a.id,a.id),0)
  for(const b of all){
   const actual=lookupDistance(matrix,a.id,b.id),expected=pitchDistance(a,b)
   if(expected===null)assert.ok(Number.isNaN(actual))
   else assert.equal(actual,expected)
  }
 }
 const exact=clustersAt(matrix,0),groups=clustersAt(matrix,20),wide=clustersAt(matrix,100)
 assert.ok(exact.length>=groups.length&&groups.length>=wide.length)
 for(const list of [exact,groups,wide]){
  assert.equal(list.flatMap(g=>g.members).length,all.length)
  assert.equal(new Set(list.flatMap(g=>g.members.map(m=>m.id))).size,all.length)
  assert.ok(list.every(g=>g.members.every(m=>m.circle_ready===g.members[0].circle_ready)))
 }
 const a=modes[0],local=neighborhood(matrix,a.id,20,null,10)
 assert.equal(local.nodes[0].model.id,a.id)
 assert.ok(local.nodes.length<=11&&local.total>=local.nodes.length-1)
 assert.deepEqual(local.nodes.slice(1).map(n=>n.model.id),rankMatches(a,all).filter(n=>n.distance<=20).slice(0,10).map(n=>n.model.id))
 assert.ok(local.edges.every(e=>e.distance<=20))
 assert.equal(neighborhood(matrix,a.id,20,new Set(),10).nodes.length,1)
 const csv=matrixCSV(distanceMatrix([a,all.find(m=>!m.circle_ready)]))
 assert.equal(csv.split('\n').length,3);assert.ok(csv.split('\n').slice(1).every(row=>row.split(',').includes('')))
})

import {geographicGroups,placeMapMarkers} from './network-core.js'
test('Network maps documented anchors, groups coincident coordinates and never fabricates locations',()=>{
 const nodes=[{model:{id:'a',geo_id:'a'}},{model:{id:'b',geo_id:'b'}},{model:{id:'c',geo_id:'c'}},{model:{id:'d',geo_id:'missing'}}]
 const regions=[{id:'a',latitude:-15,longitude:35},{id:'b',latitude:-15,longitude:35},{id:'c',latitude:-15,longitude:36}]
 const geo=geographicGroups(nodes,regions)
 assert.equal(geo.groups.length,2);assert.equal(geo.groups[0].nodes.length,2)
 assert.equal(geo.unmapped[0].model.id,'d')
 assert.deepEqual([geo.groups[0].x,geo.groups[0].y],[430,210])
 const p=placeMapMarkers(geo.groups)
 assert.ok(Math.hypot(p[0].mx-p[1].mx,p[0].my-p[1].my)>=49)
 assert.equal(p[1].x,432);assert.equal(p[1].y,210)
})

import {fitMap,projectMap,clusterMapMarkers,distanceBand,parseNetworkState} from './network-core.js'
test('Map extent preserves projection and includes documented anchors',()=>{
 const points=[{x:430,y:210},{x:440,y:220}]
 const view=fitMap(points)
 assert.ok(view.w<720);assert.equal(view.w,2*view.h)
 for(const point of points){const p=projectMap(point,view);assert.ok(p.x>=0&&p.x<=720&&p.y>=0&&p.y<=360)}
 assert.deepEqual(fitMap(points,true),{x:0,y:0,w:720,h:360})
 const groups=clusterMapMarkers([{x:100,y:100,nodes:[{model:{id:'a'}}]},{x:101,y:101,nodes:[{model:{id:'b'}}]},{x:102,y:102,nodes:[{model:{id:'c'}}]}],'a')
 assert.equal(groups.length,2);assert.equal(groups[0].isRef,true);assert.equal(groups[1].nodes.length,2)
 assert.equal(groups[1].x,101)
})
test('Display bands and share state use bounded reproducible values',()=>{
 assert.deepEqual([0,1,5,15,30,31].map(distanceBand),['Identical','Near-identical','Very close','Moderately close','Moderately close','Larger distance'])
 assert.deepEqual(parseNetworkState(new URLSearchParams('model=AF-01&match=AF-03&threshold=999&limit=20&view=list&group=location&cross=1')), {model:'AF-01',match:'AF-03',threshold:100,limit:20,view:'list',group:'location',cross:true,region:'',count:'',micro:''})
 assert.equal(parseNetworkState(new URLSearchParams('threshold=oops&limit=999')).limit,5)
 assert.equal(parseNetworkState(new URLSearchParams()).threshold,20)
})
test('Location playlist preserves exact frequencies and finishes each scale before the next',()=>{
 const models=[modes[0],modes[1],catalog.scales[0]]
 const expected=models.flatMap(m=>{const f=frequencies(m,0);return [...f,...f.slice(0,-1).reverse()]})
 assert.deepEqual(playbackPlan({mode:'playlist',playlist:models}).map(([p])=>p.hz),expected)
 assert.throws(()=>playbackPlan({mode:'playlist',playlist:[]}),/Playlist/)
})

import {keyboardRows,formatPlaybackFrame} from './keyboard.js'
test('Keyboard preserves all catalog pitch models and extends only octave-closed models',()=>{
 for(const model of [...catalog.scales,...modes]){
  const p=positions(model.intervals_cents),keys=keyboardRows(model,2.5).flat(),expected=model.circle_ready?[...p.slice(0,-1),...p.map(v=>v+1200)]:p
  assert.deepEqual(keys.map(k=>k.cents),expected)
  assert.equal(new Set(keys.map(k=>k.key)).size,keys.length)
  assert.ok(keys.every(k=>k.key&&Number.isFinite(k.hz)&&!k.note.includes('undefined')))
  assert.ok(keys.every((k,i)=>Math.abs(k.hz-440*2**((60+2.5-69)/12+expected[i]/1200))<1e-8))
  if(model.circle_ready){
   assert.ok(Math.abs(keys.at(-1).hz/keys[0].hz-4)<1e-5)
   for(let i=0;i<model.intervals_cents.length;i++)assert.ok(Math.abs(keys[i+model.intervals_cents.length].hz/keys[i].hz-2)<1e-10)
  }
 }
})
test('Keyboard supports independent voices, bounded polyphony, release and automatic cancellation',async()=>{
 const f=fakeAudio(),frames=[],audio=player(()=>{},()=>{},{...f.env,onManualFrame:frame=>frames.push(frame)})
 const keys=keyboardRows(modes[0]).flat()
 await audio.press('a',keys[0]);await audio.press('q',keys[7])
 assert.equal(f.nodes.length,2);assert.equal(frames.at(-1).length,2)
 assert.equal(f.nodes[1].frequency.events[0][0],keys[7].hz)
 await audio.press('a',keys[0]);assert.equal(f.nodes.length,2)
 for(let i=0;i<6;i++)await audio.press('other'+i,keys[i+1])
 assert.equal(f.nodes.length,6)
 audio.release('a');assert.equal(frames.at(-1).length,5)
 assert.ok(f.nodes[0].stops.at(-1)<.2)
 audio.releaseKeys();assert.equal(frames.at(-1).length,0)
 await audio.press('a',keys[0]);await audio.startPlan({primary:modes[0]})
 assert.equal(frames.at(-1).length,0)
 audio.stop()
})
test('Manual keyboard and fixed-tempo scale use identical piano gain and envelope',async()=>{
 const scale=fakeAudio(),manual=fakeAudio(),a=player(()=>{},()=>{},scale.env),b=player(()=>{},()=>{},manual.env)
 const model=modes[0],pitch=keyboardRows(model).flat()[0]
 await a.startPlan({primary:model});await b.press('a',pitch)
 const noteA=scale.nodes[0],noteB=manual.nodes[0]
 assert.equal(noteA.frequency.events[0][0],noteB.frequency.events[0][0])
 assert.equal(scale.gains[0].gain.value,manual.gains[0].gain.value)
 const events=(f,n)=>f.gains[1].gain.events.map(([v,t])=>[v,Math.round((t-n.started)*1e9)/1e9])
 assert.deepEqual(events(scale,noteA),events(manual,noteB))
 assert.equal(Math.round((noteA.stops[0]-noteA.started)*1e9),Math.round((noteB.stops[0]-noteB.started)*1e9))
 b.release('a');assert.ok(noteB.stops.at(-1)<.2)
 a.stop();b.stop()
})
test('Pending keyboard resume is cancelled when leaving the instrument',async()=>{
 const f=fakeAudio('suspended');let resume
 f.ctx.resume=()=>new Promise(resolve=>{resume=()=>{f.ctx.state='running';resolve()}})
 const audio=player(()=>{},()=>{},f.env)
 const p=audio.press('a',keyboardRows(modes[0])[0][0])
 audio.releaseKeys();resume();await p
 assert.equal(f.nodes.length,0)
})

import {intervalColor,keyboardMonitor} from './compare.js'
test('Keyboard and pitch map use the same interval colors and numbered positions',()=>{
 for(const model of [...catalog.scales,...modes]){
  const keys=keyboardRows(model).flat()
  for(const key of keys)assert.equal(key.color,intervalColor(model.intervals_cents[key.index]))
  const monitor=keyboardMonitor(model,0,'Sharps')
  assert.equal((monitor.match(/data-monitor-degree=/g)||[]).length,model.notes_count)
  assert.doesNotMatch(monitor,/undefined|NaN/)
  if(model.circle_ready){
   const graphic=wheel(model,0,'Sharps','Major')
   assert.equal((graphic.match(/class="degree-dot"/g)||[]).length,model.notes_count)
   assert.equal((graphic.match(/class="pitch-name"/g)||[]).length,model.notes_count)
  }
 }
})

import {customModel,parsePositions,measuredPositions,estimatePitch,stablePitch,centsBetween} from './workbench-core.js'
import {microphone} from './microphone.js'
test('Custom models validate positions and preserve exact microtonal steps',()=>{
 const m=customModel(parsePositions('0, 200; 351.25\n500 700 900 1050'))
 assert.equal(m.notes_count,7);assert.equal(m.circle_ready,true);assert.equal(m.intervals_cents.reduce((a,b)=>a+b,0),1200)
 assert.deepEqual(positions(m.intervals_cents).slice(0,-1),[0,200,351.25,500,700,900,1050])
 assert.throws(()=>customModel([0,200,200]),/increase/)
 assert.throws(()=>customModel([0,200,1200]),/below 1200/)
 assert.throws(()=>parsePositions('0 100 junk'),/numbers/)
 const open=customModel([0,500,700,1200],{octave:false})
 assert.equal(open.circle_ready,false);assert.equal(open.notes_count,4)
 assert.equal(positions(open.intervals_cents).at(-1),1200)
 const twelve=customModel(Array.from({length:12},(_,i)=>i*100)),keys=keyboardRows(twelve).flat()
 assert.equal(keys.length,25);assert.equal(new Set(keys.map(k=>k.key)).size,25);assert.ok(keys.every(k=>k.key))
 assert.doesNotMatch(wheel(twelve,0,'Sharps','Major'),/NaN|undefined/)
 const major=customModel([0,200,400,500,700,900,1100])
 assert.equal(pitchDistance(major,modes[0]),0)
})
test('Measured frequencies keep open spans and explicitly fold octave classes',()=>{
 const readings=[440,550,660,880]
 const a=measuredPositions(readings),b=measuredPositions(readings,{octave:true,referenceIndex:0})
 assert.deepEqual(a.values,[0,386.3,702,1200]);assert.equal(a.model.circle_ready,false);assert.equal(a.merged,0)
 assert.deepEqual(b.values,[0,386.3,702]);assert.equal(b.model.circle_ready,true);assert.equal(b.merged,1)
 assert.deepEqual(readings,[440,550,660,880])
 const shifted=measuredPositions([550,440,880],{octave:true,referenceIndex:0});assert.equal(shifted.referenceHz,550);assert.deepEqual(shifted.values,[0,813.7])
 assert.throws(()=>measuredPositions([440,440]),/2–/)
})
test('YIN-inspired detector estimates clean harmonic tones at common sample rates and rejects noise',()=>{
 for(const rate of [44100,48000])for(const hz of [73.42,110,220,261.625565,440,523.25113,1000,1760]){
  const frame=Float32Array.from({length:4096},(_,i)=>.3*Math.sin(2*Math.PI*hz*i/rate)+.1*Math.sin(4*Math.PI*hz*i/rate))
  const p=estimatePitch(frame,rate);assert.ok(p);assert.ok(Math.abs(centsBetween(p.hz,hz))<3);assert.ok(p.periodicity>.88)
 }
 let seed=12345;const noise=Float32Array.from({length:4096},()=>{seed=(1664525*seed+1013904223)>>>0;return (seed/4294967296-.5)*.8})
 assert.equal(estimatePitch(noise,48000),null);assert.equal(estimatePitch(new Float32Array(4096),48000),null)
 const steady=Array.from({length:5},(_,i)=>({hz:440+i*.1,periodicity:.95}))
 assert.ok(stablePitch(steady));assert.equal(stablePitch(steady.slice(0,4)),null)
 assert.equal(stablePitch([...steady.slice(0,4),{hz:470,periodicity:.95}]),null)
})
test('Microphone cancellation releases a pending permission stream without starting audio',async()=>{
 let resolve,stops=0,contexts=0;const states=[]
 const mic=microphone(()=>{},s=>states.push(s),{media:()=>({getUserMedia:()=>new Promise(r=>resolve=r)}),context:()=>{contexts++;throw Error('must not start')}})
 const pending=mic.start();mic.stop();resolve({getTracks:()=>[{stop:()=>stops++}]});await pending
 assert.equal(stops,1);assert.equal(contexts,0);assert.equal(states.at(-1),'off')
})
test('New nominal museum entries match the review ledger and do not imply octave repetition',()=>{
 const review=JSON.parse(readFileSync(new URL('./source-review.json',import.meta.url)))
 assert.equal(review.records.length,6)
 for(const r of review.records){
  const m=catalog.scales.find(x=>x.id===r.model_id)
  assert.ok(m);assert.equal(m.circle_ready,false);assert.equal(m.reference_pitch_only,true)
  assert.equal(m.notes_count,r.nominal_midi.length)
  assert.deepEqual(m.intervals_cents,r.nominal_midi.slice(1).map((v,i)=>(v-r.nominal_midi[i])*100))
  assert.ok(m.audit_note.includes('direct page retrieval was unavailable'));assert.ok(m.source_ids.includes(r.source_id))
 }
})

test('Primary numerical source ledger preserves grouped measured frequencies and round-trip cents',()=>{
 const ledger=JSON.parse(readFileSync(new URL('./source-review.json',import.meta.url)))
 assert.equal(ledger.primary_records.length,12)
 for(const r of ledger.primary_records){const m=catalog.scales.find(x=>x.id===r.model_id);assert.deepEqual(m.source_frequencies_hz,r.frequencies_hz);const p=r.frequencies_hz.map(v=>Math.round(1200*Math.log2(v/r.frequencies_hz[0])));assert.deepEqual(m.intervals_cents,p.slice(1).map((v,i)=>v-p[i]));assert.deepEqual(m.intervals_cents,r.intervals_cents);assert.equal(m.circle_ready,false)}
 assert.equal(ledger.exclusions[0].models.length,2)
})

import {evidenceSummary} from './evidence.js'
test('Evidence audit distinguishes frequency calculation checks from source review',()=>{
 const ledger=JSON.parse(readFileSync(new URL('./source-review.json',import.meta.url))),a=evidenceSummary(catalog,ledger)
 assert.equal(a.counts.reduce((sum,[,n])=>sum+n,0),catalog.scales.length)
 assert.equal(a.frequencies.length,39);assert.ok(a.frequencies.every(r=>r.result==='Reproduced'))
 assert.ok(a.pending.length>0);assert.ok(a.database.length>0)
 for(const row of a.database){const m=catalog.scales.find(x=>x.id===row.model_id);assert.equal(row.result,JSON.stringify(row.intervals_cents)===JSON.stringify(m.intervals_cents)?'Exact database row match':'Review required')}
})

import {documentFor,validateDocument,exportScale,importScale,referenceAfterRemoval,readLibrary,writeLibrary,modelFromDocument} from './scale-io.js'
import {referenceCandidates,correctFrequency} from './workbench-core.js'
import {rankReferenceCandidates} from './research.js'
test('Tuning files round-trip numerical positions and preserve open-span classification',()=>{
 const m=customModel([0,200,351.25,500,700,900,1050]),doc=documentFor(m,{tonic:2.5,spelling:'Flats',readings:[440,550],referenceIndex:1,measurement:{octave:true,tolerance:8,offset:1.2}})
 assert.deepEqual(importScale(exportScale(doc,'json'),'json'),doc)
 for(const format of ['csv','scl'])assert.deepEqual(importScale(exportScale(doc,format),format).positions,doc.positions)
 const open=documentFor(customModel([0,500,700,1200],{octave:false}))
 assert.equal(importScale(exportScale(open,'csv'),'csv').octave,false);assert.throws(()=>exportScale(open,'scl'),/octave/)
 const ratio=importScale('! Example\nRatios\n3\n5/4\n3/2\n2/1\n','scl')
 assert.ok(Math.abs(ratio.positions[1]-1200*Math.log2(1.25))<1e-8)
 assert.throws(()=>importScale('Bad\n2\n700.0\n3/1','scl'),/Non-octave/)
 assert.throws(()=>validateDocument({...doc,positions:[0,200,100]}),/increase/)
 assert.throws(()=>importScale('position_cents,octave_repeating\n0,true\n100,false','csv'),/mixed/)
 const storage=new Map(),api={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
 writeLibrary(api,{draft:doc,saved:[{id:'one',doc}]});assert.deepEqual(readLibrary(api).draft,doc)
})
test('Deleting measurements retains the selected reference or explicitly invalidates it',()=>{
 assert.equal(referenceAfterRemoval(2,0,3),1);assert.equal(referenceAfterRemoval(2,2,3),-1);assert.equal(referenceAfterRemoval(0,2,3),0)
 const a=measuredPositions([440,550,660],{octave:true}),b=measuredPositions([440,550,660].map(h=>correctFrequency(h,15)),{octave:true})
 assert.deepEqual(a.values,b.values)
})
test('Alternative reference search returns rotations without mutating input or asserting tonic',()=>{
 const m=customModel([0,200,400,500,700,900,1100]),candidates=referenceCandidates(m),r=rankReferenceCandidates(candidates,[modes[0],modes[1]])
 assert.equal(candidates.length,7);assert.equal(r.length,2);assert.ok(r.every(x=>x.distance<1e-8))
 assert.deepEqual(m.intervals_cents,[200,200,100,200,200,200,100])
 assert.equal(referenceCandidates(customModel([0,500,1100],{octave:false})).length,1)
})
test('Pitch detector covers upper and lower boundaries at common sample rates',()=>{
 for(const rate of [44100,48000])for(const hz of [65,100,440,1000,1900,1990,2000]){
  const frame=Float32Array.from({length:4096},(_,i)=>.3*Math.sin(2*Math.PI*hz*i/rate))
  const p=estimatePitch(frame,rate);assert.ok(p,rate+' '+hz);assert.ok(Math.abs(centsBetween(p.hz,hz))<2)
 }
})
test('Oceania expansion retains raw pinned database values without invented octave closure',()=>{
 const ledger=JSON.parse(readFileSync(new URL('./source-review.json',import.meta.url)))
 const entries=catalog.scales.filter(m=>m.id.startsWith('B48-DM-'));assert.equal(entries.length,11)
 for(const m of entries){const record=ledger.database_checks.find(r=>r.model_id===m.id);assert.equal(record.result,'Exact database row match');assert.deepEqual(record.intervals_cents,m.intervals_cents);assert.equal(m.circle_ready,false);assert.match(m.audit_status,/pending/)}
})

test('Source evidence reproduces secondary and original interval records without changing pitch data',()=>{
 const l=JSON.parse(readFileSync(new URL('./source-review.json',import.meta.url)))
 assert.equal(l.secondary_transcription_checks.length,15);assert.equal(l.published_interval_checks.length,89);assert.equal(l.database_checks.length,38)
 for(const r of [...l.secondary_transcription_checks,...l.published_interval_checks]){
  const m=catalog.scales.find(x=>x.id===r.model_id);assert.deepEqual(r.intervals_cents,m.intervals_cents);if(r.review_completed)assert.doesNotMatch(m.audit_status,/pending/i);else assert.match(m.audit_status,/pending/)
  if(r.positions_cents)assert.deepEqual(r.positions_cents.slice(1).map((v,i)=>v-r.positions_cents[i]),r.intervals_cents)
  if(r.reported_span_cents)assert.equal(r.intervals_cents.reduce((s,v)=>s+v,0),r.reported_span_cents)
 }
})

import {shareURL,shareInput} from './scale-io.js'
import {existsSync,readdirSync as auditReadDir} from 'node:fs'
import {fileURLToPath as auditPath} from 'node:url'
test('Shared tuning data is confined to URL fragments and excludes raw captures',()=>{
 const doc=documentFor(customModel([0,200,350,500,700,900,1050]),{readings:[440,550],referenceIndex:1,measurement:{octave:true,tolerance:8,offset:2}})
 const url=new URL(shareURL(doc,'https://worldmusicscalesatlas.github.io/workbench.html?model=mode-ionian#scale-library'))
 assert.equal(url.search,'');assert.match(url.hash,/^#scale=/)
 const decoded=JSON.parse(shareInput(url));assert.deepEqual(decoded.positions,doc.positions);assert.deepEqual(decoded.readings,[]);assert.equal(decoded.measurement,null)
 const legacy=new URL('https://worldmusicscalesatlas.github.io/workbench.html');legacy.searchParams.set('scale',JSON.stringify(doc));assert.deepEqual(JSON.parse(shareInput(legacy)),doc)
 assert.equal(shareInput('https://worldmusicscalesatlas.github.io/workbench.html#scale-library'),null)
})
test('Licence and source metadata cover both DaMuSc attribution identifiers',()=>{
 const licence=readFileSync(new URL('./LICENSE',import.meta.url),'utf8'),terms=readFileSync(new URL('./terms.html',import.meta.url),'utf8')
 for(const id of ['B04-DAMUSC-2023','B35-DAMUSC-2023']){
  const source=catalog.sources.find(s=>s.id===id);assert.match(source.license,/CC BY 4\.0/)
  assert.ok(licence.includes(id));assert.ok(terms.includes(id))
 }
 for(const s of [licence,terms]){assert.match(s,/User-provided material and exported results/);assert.match(s,/No additional legal or technological restrictions/)}
 assert.match(terms,/Privacy and local data/)
})
test('Static navigation, images, scripts and styles resolve within the public site',()=>{
 const root=new URL('./',import.meta.url)
 const pages=[...auditReadDir(auditPath(root)).filter(n=>n.endsWith('.html')),...['scales','traditions'].flatMap(dir=>auditReadDir(auditPath(new URL(dir+'/',root))).filter(n=>n.endsWith('.html')).map(n=>dir+'/'+n))]
 const missing=[]
 for(const page of pages){
  const html=readFileSync(new URL(page,root),'utf8')
  for(const match of html.matchAll(/\b(?:href|src)="([^"]*)"/g)){
   const value=match[1].replaceAll('&amp;','&')
   if(!value||value.startsWith('#')||/^(?:https?:|data:|mailto:|tel:)/i.test(value))continue
   const target=new URL(value,'https://worldmusicscalesatlas.github.io/'+page)
   if(target.origin!=='https://worldmusicscalesatlas.github.io')continue
   const path=target.pathname.replace(/^\//,'')||'index.html'
   if(!existsSync(new URL(path,root)))missing.push(page+' → '+path)
  }
 }
 assert.deepEqual(missing,[])
})
test('All catalog keyboard pitches are finite and preserve the source interval sequence',()=>{
 for(const model of [...catalog.scales,...modes]){
  const keys=keyboardRows(model).flat(),expected=positions(model.intervals_cents).slice(0,model.notes_count)
  assert.equal(keys.length,model.circle_ready?2*model.notes_count+1:model.notes_count,model.id)
  for(let i=0;i<expected.length;i++)assert.ok(Math.abs(keys[i].cents-expected[i])<1e-8,model.id)
  assert.ok(keys.every(k=>Number.isFinite(k.hz)&&k.hz>0&&typeof k.note==='string'&&!/undefined|NaN/.test(k.note)),model.id)
 }
})


test('Retired laboratory is redirect-only and removed from public navigation and offline assets',()=>{
 const root=new URL('./',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8')
 const home=read('index.html'),menu=read('theme.js')
 assert.doesNotMatch(home,/atlas-research-actions/)
 assert.doesNotMatch(menu,/atlas-bottom-nav|atlas-more-nav|atlas-footer-links/)
 for(const destination of ['explore.html#search-panel','explore.html#similar-panel','network.html','workbench.html','workbench.html#scale-library','sources.html'])assert.ok(menu.includes(destination))
 assert.doesNotMatch(read('explore.html'),/explorer-jump/)
 for(const path of ['index.html','theme.js','app.js','guide.html','explore.html','sitemap.xml','README.md'])assert.doesNotMatch(read(path),/lab\.html|advanced-lab-link|atlas-lab-action/)
 assert.match(read('lab.html'),/http-equiv="refresh" content="0;url=\.\//)
 assert.doesNotMatch(read('lab.html'),/<script|<input|<button/)
 for(const path of ['lab.js','lab.css','lab-core.js','audio-analysis-core.js','audio-analysis-worker.js']){assert.equal(existsSync(new URL(path,root)),false);assert.ok(!read('sw.js').includes(path))}
 assert.ok(read('sw.js').includes("'workbench-core.js'"));assert.ok(read('sw.js').includes("'microphone.js'"));assert.ok(read('sw.js').includes("'analysis-panel.js'"))
})

// Turkish source-specific theoretical audit, 2026-12-08; see docs/turkish-evidence-audit-2026-12-08.md.
test('Turkish makam audit preserves all 39 source-specific 53-EDO vectors and open spans',()=>{
 const expected=[["TR-01","TR1",[9,8,5,9,9,8,5]],["TR-02","TR1",[5,12,5,9,8,5,9]],["TR-03","TR1",[5,12,5,9,5,12,5]],["TR-04","TR1",[7,6,9,9,7,6,9]],["TR-05","TR1",[7,6,9,9,4,9,9]],["TR-06","TR1",[5,9,8,9,5,13,4]],["TR-07","TR1",[4,9,9,9,4,9,9]],["TR-08","TR1",[9,4,9,9,4,9,9]],["TR-09","TR1",[9,4,9,9,4,9,9]],["TR-10","TR1",[9,9,4,9,9,9,4]],["TR-11","TR1",[7,6,9,9,7,6,9]],["TR-12","TR1",[9,8,5,9,5,12,5]],["TR-13","TR2",[8,5,9,9,8,5,9]],["TR-14","TR2",[8,5,9,9,4,9,9]],["TR-MT-01","MT-TR",[4,9,9,9,4,9,9]],["TR-MT-04","MT-TR",[8,5,9,9,4,9,9]],["TR-MT-05","MT-TR",[8,5,9,9,4,9,9]],["TR-MT-06","MT-TR",[9,8,5,9,4,9,9]],["TR-MT-07","MT-TR",[5,12,5,9,4,9,9]],["TR-MT-09","MT-TR",[5,12,5,9,8,5,9]],["TR-MT-10","MT-TR",[8,5,9,9,8,5,9]],["TR-MT-11","MT-TR",[8,5,9,9,9,4,9]],["TR-MT-12","MT-TR",[8,5,9,9,8,5,9]],["TR-MT-13","MT-TR",[8,5,9,9,9,4,9]],["TR-MT-14","MT-TR",[8,5,9,9,8,5,9]],["TR-MT-15","MT-TR",[8,5,9,9,8,5,9]],["TR-MT-16","MT-TR",[8,5,9,5,12,5,9]],["TR-MT-18","MT-TR",[9,9,4,9,9,9,4]],["TR-MT-19","MT-TR",[9,9,4,9,9,9,4]],["TR-MT-20","MT-TR",[9,4,9,9,4,9,9]],["TR-MT-21","MT-TR",[9,4,9,9,4,9,9]],["TR-MT-23","MT-TR",[5,9,5,12,5,13,4]],["TR-MT-24","MT-TR",[4,9,9,9,4,9,9,4,9,9]],["TR-MT-25","MT-TR",[5,12,5,9,5,12,5]],["TR-MT-26","MT-TR",[9,4,9,9,4,13,5]],["TR-MT-27","MT-TR",[4,9,9,9,4,9,9,4,9,9]],["TR-MT-28","MT-TR",[5,12,5,9,4,13,5]],["TR-MT-29","MT-TR",[5,12,5,9,5,12,5]],["TR-MT-30","MT-TR",[9,5,12,5,5,12,5]]]
 assert.equal(expected.length,39)
 for(const [id,source,steps] of expected){
  const model=catalog.scales.find(m=>m.id===id);assert.ok(model,id);assert.ok(model.source_ids.includes(source),id)
  assert.equal(model.intervals_cents.length,steps.length,id)
  steps.forEach((s,i)=>assert.ok(Math.abs(s*1200/53-model.intervals_cents[i])<1e-6,id+' interval '+i))
  assert.equal(model.circle_ready,steps.reduce((a,b)=>a+b,0)===53,id)
  if(source==='TR2')assert.equal(model.audit_status,'Published theoretical table checked',id)
  if(source==='TR1')assert.equal(model.audit_status,'Published theoretical table image checked',id)
 }
})

// Original Darabi et al. 60-EDO reference list, independently transcribed 2026-12-08.
test('Persian computational source matches all 15 ordered interval vectors',()=>{
 const expected=[[6,9,10,10,5,10,10],[6,9,10,10,5,10,10],[6,9,10,10,5,10,10],[6,9,10,10,5,10,10],[10,10,5,10,10,7,8],[10,6,9,10,10,5,10],[10,5,10,10,6,9,10],[6,14,5,10,5,10,10],[10,5,10,10,6,14,5],[10,5,10,10,6,11,8],[10,5,10,10,6,11,8],[10,5,10,10,6,14,5],[10,6,14,5,10,8,7],[7,10,7,8,10,10,8],[7,13,5,10,6,14,5]]
 const l=JSON.parse(readFileSync(new URL('./source-review.json',import.meta.url)))
 const checked=l.published_interval_checks.filter(r=>r.result==='Exact original computational model text match')
 assert.equal(checked.length,15)
 expected.forEach((steps,i)=>{
  const id='IR-MT-'+String(i+1).padStart(2,'0'),m=catalog.scales.find(s=>s.id===id),r=checked.find(s=>s.model_id===id)
  assert.ok(m&&r,id);assert.deepEqual(r.steps_60_edo,steps,id);assert.deepEqual(m.intervals_cents,steps.map(v=>20*v),id)
  assert.equal(steps.reduce((a,b)=>a+b,0),60,id);assert.equal(m.circle_ready,true,id)
  assert.match(m.audit_status,/page-image recheck pending/,id)
 })
})

// Consolidated remaining source audit.
test('Remaining campaign records reproduce all 84 catalog vectors',()=>{
 const ledger=JSON.parse(readFileSync(new URL('./source-review.json',import.meta.url)))
 const rows=ledger.remaining_campaign_checks;assert.equal(rows.length,84);assert.equal(new Set(rows.map(r=>r.model_id)).size,84)
 assert.equal(rows.filter(r=>r.database_row).length,47)
 for(const r of rows){const m=catalog.scales.find(x=>x.id===r.model_id);assert.ok(m,r.model_id);assert.deepEqual(m.intervals_cents,r.intervals_cents);if(r.database_row)assert.deepEqual(r.database_intervals_cents,m.intervals_cents);if(r.source_intervals_cents){assert.equal(r.source_intervals_cents.length,m.intervals_cents.length);r.source_intervals_cents.forEach((v,i)=>assert.ok(Math.abs(v-m.intervals_cents[i])<1.1e-6,r.model_id))}if(r.source_frequencies_hz){const f=r.source_frequencies_hz;assert.deepEqual(f.slice(1).map((v,i)=>(r.rounding==='floor'?Math.floor:Math.round)(1200*Math.log2(v/f[i]))),m.intervals_cents)}if(r.absolute_positions_cents){const p=r.absolute_positions_cents;assert.deepEqual(p.slice(1).map((v,i)=>v-p[i]),m.intervals_cents)}if(r.level!=='cited source check resolved'&&!ledger.published_interval_checks.some(s=>(s.followup_campaign||s.published_page_campaign)&&s.review_completed&&s.model_id===r.model_id))assert.match(m.audit_status,/pending/i,r.model_id)}
})


test('Follow-up source audit retains provenance, ordered intervals and unresolved checks',()=>{
 const l=JSON.parse(readFileSync(new URL('./source-review.json',import.meta.url),'utf8'));
 const rows=l.published_interval_checks.filter(r=>r.followup_campaign);
 assert.equal(rows.length,42);assert.equal(new Set(rows.map(r=>r.model_id)).size,42);
 assert.equal(rows.filter(r=>r.review_completed).length,33);
 assert.equal(rows.filter(r=>!r.review_completed).length,9);
 for(const r of rows){const m=catalog.scales.find(s=>s.id===r.model_id);assert.ok(m,r.model_id);assert.ok(m.source_ids.includes(r.source_id));assert.deepEqual(r.intervals_cents,m.intervals_cents);if(r.review_completed){assert.doesNotMatch(m.audit_status,/pending/i);assert.equal(r.steps.length,m.intervals_cents.length);r.steps.forEach((v,i)=>assert.ok(Math.abs(v*1200/r.edo-m.intervals_cents[i])<1.1e-6,r.model_id));}else assert.match(m.audit_status,/pending/i);assert.ok(r.url&&r.limitations);}
 // The follow-up group is historical evidence; later source checks can reduce the global pending count.
});


test('Original published page checks reproduce all twenty interval sequences',()=>{
 const l=JSON.parse(readFileSync(new URL('./source-review.json',import.meta.url),'utf8'));
 const rows=l.published_interval_checks.filter(r=>r.published_page_campaign);
 assert.equal(rows.length,20);assert.equal(new Set(rows.map(r=>r.model_id)).size,20);
 assert.equal(rows.filter(r=>r.source_id==='TR1').length,12);
 for(const r of rows){const m=catalog.scales.find(s=>s.id===r.model_id);assert.ok(m,r.model_id);assert.ok(m.source_ids.includes(r.source_id));assert.equal(m.audit_status,r.result,r.model_id);assert.equal(r.review_completed,true);assert.equal(r.steps.length,m.intervals_cents.length);assert.deepEqual(r.intervals_cents,m.intervals_cents);r.steps.forEach((v,i)=>assert.ok(Math.abs(v*1200/r.edo-m.intervals_cents[i])<1.1e-6,r.model_id));assert.match(r.url,/#page=\d+$/);}
});


test('Compact playback feedback reports numbers and exact frequencies without note names',()=>{
 const cyclic={circle_ready:true,intervals_cents:[200,200,100,200,200,200,100]}
 const open={circle_ready:false,intervals_cents:[500,200,200,100]}
 const pitch=(index,hz,layer=0)=>({index,hz,layer,note:'C4',cents:0})
 assert.equal(formatPlaybackFrame([], [cyclic]),'')
 assert.equal(formatPlaybackFrame([pitch(0,261.6256)], [cyclic]),'Degree 1 · 261.63 Hz')
 assert.equal(formatPlaybackFrame([pitch(7,523.251)], [cyclic]),'Degree 1 · 523.25 Hz')
 assert.equal(formatPlaybackFrame([pitch(4,466.164)], [open]),'Pitch 5 · 466.16 Hz')
 assert.equal(formatPlaybackFrame([pitch(0,261.6256),pitch(2,329.6276)], [cyclic]),'Degree 1 · 261.63 Hz | Degree 3 · 329.63 Hz')
 assert.equal(formatPlaybackFrame([pitch(0,261.6256),pitch(4,466.164,1)], [cyclic,open]),'Primary Degree 1 · 261.63 Hz | Comparison Pitch 5 · 466.16 Hz')
})
