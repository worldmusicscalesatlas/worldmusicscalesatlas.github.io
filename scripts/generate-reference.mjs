import {readFileSync,writeFileSync,mkdirSync,readdirSync,unlinkSync} from 'node:fs';
import {dirname} from 'node:path';
import {modes} from '../modes.js';
function generate(catalog,modes){
 const base='https://worldmusicscalesatlas.github.io/',brand='World Music Scales Atlas',author='Pouya Hosseini',person='https://drpouyahosseini.github.io/',copyright='© 2026 Pouya Hosseini. All rights reserved.';
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const slug=x=>String(x).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'model';
 const models=[...catalog.scales,...modes].sort((a,b)=>a.id.localeCompare(b.id,'en'));
 const sources=new Map(catalog.sources.map(s=>[s.id,s]));
 const regions=new Map(catalog.regions.map(r=>[r.id,r.label]));regions.set('western','Western diatonic modes');
 const groups=new Map(),files={};
 const pagePath=m=>'scales/'+slug(m.id)+'.html',regionPath=id=>'traditions/'+slug(id)+'.html';
 const name=m=>[m.name,m.local_script,m.variant,m.tuning_model].filter(Boolean).join(' · ');
 const link=(path,label)=>`<a href="/${esc(path)}">${esc(label)}</a>`;
 const p=(x)=>`<p>${esc(x)}</p>`;
 const json=x=>JSON.stringify(x).replace(/</g,'\\u003c');
 const identity={'@type':'Person','@id':person+'#person',name:author,url:person};
 const website={'@type':'WebSite','@id':base+'#website',url:base,name:brand,creator:{'@id':identity['@id']},inLanguage:'en'};
 const dataset={'@type':'Dataset','@id':base+'reference.html#dataset',name:'World Music Scales Atlas public tuning catalog',description:'Source-linked numerical models of musical pitches and intervals. The catalog contains theoretical approximations and measured profiles, not a claim of definitive cultural intonation.',url:base+'reference.html',creator:{'@id':identity['@id']},license:base+'terms.html',distribution:{'@type':'DataDownload',contentUrl:base+'catalog.json',encodingFormat:'application/json'},isAccessibleForFree:true};
 const description=m=>`${m.name}${m.variant?' ('+m.variant+')':''} — ${m.tradition||m.category||'musical scale'}: documented pitch intervals in cents, tuning context, evidence notes and sources. Explore the interactive model.`;
 function html(path,title,desc,body,entities=[]){
  const u=base+path,full=title+' | '+brand;
  const graph={'@context':'https://schema.org','@graph':[identity,website,{'@type':'WebPage','@id':u+'#page',url:u,name:full,description:desc,isPartOf:{'@id':website['@id']},inLanguage:'en',author:{'@id':identity['@id']}},...entities]};
  return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="author" content="${esc(author)}"><meta name="copyright" content="${esc(copyright)}"><meta name="description" content="${esc(desc)}"><meta name="color-scheme" content="light dark"><title>${esc(full)}</title><link rel="canonical" href="${esc(u)}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(u)}"><meta property="og:image" content="${base}atlas-logo-512.png"><meta name="twitter:card" content="summary"><link rel="icon" href="/atlas-logo-64.png"><script src="/theme.js?v=8"></script><link rel="stylesheet" href="/style.css?v=8"><link rel="stylesheet" href="/reference.css"><script type="application/ld+json">${json(graph)}</script></head>\n<body><header><div class="mast"><a class="brand" href="/"><img src="/atlas-logo-64.png" alt="">${brand}</a><nav aria-label="Project">${link('','Atlas')} ${link('reference.html','Scales')} ${link('guide.html','Guide')} ${link('about.html','About')}</nav></div></header><main class="guide-page reference-page">${body}</main><footer>${link('terms.html',copyright+' · Terms of use')} <a href="${person}">${author}</a></footer></body></html>\n`;
 }
 const breadcrumb=(items)=>`<nav class="reference-breadcrumb" aria-label="Breadcrumb">${link('reference.html','Scale library')}${items.map(([path,label])=>`<span aria-hidden="true"> / </span>${path?link(path,label):`<span aria-current="page">${esc(label)}</span>`}`).join('')}</nav>`;
 for(const m of models){
  if(!m.id||!m.geo_id||!Array.isArray(m.intervals_cents)||!m.intervals_cents.length||m.intervals_cents.some(v=>!Number.isFinite(v)))throw Error('Invalid public model '+m.id);
  if(!groups.has(m.geo_id))groups.set(m.geo_id,[]);groups.get(m.geo_id).push(m);
 }
 if(new Set(models.map(pagePath)).size!==models.length||new Set([...groups.keys()].map(regionPath)).size!==groups.size)throw Error('Path collision');
 const fmt=n=>String(Number(n.toFixed(6)));
 for(const m of models){
  const path=pagePath(m),region=regions.get(m.geo_id)||m.location||m.geo_id,desc=description(m);
  const items=[['Model ID',m.id],['Tradition',m.tradition],['Region or location',m.location||region],['Category',m.category],['Tuning model',m.tuning_model],['Notes / pitches',m.notes_count],['Local name',m.local_script],['Variant',m.variant]].filter(([,v])=>v!==undefined&&v!==null&&v!=='');
  const sourceList=(m.source_ids||[]).map(id=>{const s=sources.get(id);if(!s)throw Error('Missing source '+id);return `<li>${/^https?:\/\//i.test(s.url||'')?`<a href="${esc(s.url)}">${esc(s.citation)}</a>`:esc(s.citation)}${s.scope?' — '+esc(s.scope):''}${s.license?' ('+esc(s.license)+')':''}</li>`}).join('');
  let pos=0;const rows=m.intervals_cents.map((v,i)=>{pos+=v;return `<tr><th scope="row">${i+1}</th><td>${esc(fmt(v))}</td><td>${esc(fmt(pos))}</td></tr>`}).join('');
  const context=[m.audit_status,m.audit_note,m.context_note,m.cultural_reuse_status].filter(Boolean).map(p).join('');
  const body=breadcrumb([[regionPath(m.geo_id),region],[null,m.name]])+`<h1>${esc(m.name)}${m.local_script?' · '+esc(m.local_script):''}</h1>${m.variant?p(m.variant):''}<p>${esc(m.tradition||region)} · ${esc(m.category||'Pitch model')}</p><p><a class="reference-action" href="/?model=${encodeURIComponent(m.id)}">Open interactive visualization</a></p><h2>Model details</h2><dl>${items.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><h2>Ordered intervals in cents</h2><p>${esc(m.intervals_cents.map(fmt).join(' · '))}</p><p>${m.circle_ready?'Circular representation in the atlas.':'Open-span or non-circular representation; no octave closure is imposed.'} The sum of the documented steps is ${esc(fmt(pos))} cents. ${m.reference_pitch_only?'The first pitch is a playback reference, not an asserted modal tonic.':''}</p><table><thead><tr><th scope="col">Step</th><th scope="col">Interval (cents)</th><th scope="col">Cumulative (cents)</th></tr></thead><tbody>${rows}</tbody></table><h2>Evidence and interpretation</h2>${context||p('Standard Western diatonic interval representation.')}<p>A numerical pitch pattern is not a complete account of a musical tradition, performance practice or melodic function. Equal interval patterns do not establish cultural equivalence.</p><h2>References</h2>${sourceList?`<ul>${sourceList}</ul>`:p('Standard theoretical mode; no catalog source is assigned to this built-in model.')}<p>${link(regionPath(m.geo_id),'Explore related models')} · ${link('reference.html','All musical scales')}</p><p class="reference-muted">Model representation compiled by ${esc(author)}. ${link('terms.html','Terms of use and cultural rights')}</p>`;
  files[path]=html(path,name(m),desc,body,[{'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Scale library',item:base+'reference.html'},{'@type':'ListItem',position:2,name:region,item:base+regionPath(m.geo_id)},{'@type':'ListItem',position:3,name:m.name,item:base+path}]}]);
 }
 const ordered=[...groups].sort(([a],[b])=>(regions.get(a)||a).localeCompare(regions.get(b)||b,'en'));
 for(const [id,list] of ordered){
  const label=regions.get(id)||id,path=regionPath(id);
  const traditions=new Map();for(const m of list){const t=m.tradition||'Other documented models';if(!traditions.has(t))traditions.set(t,[]);traditions.get(t).push(m);}
  const body=breadcrumb([[null,label]])+`<h1>${esc(label)}: musical scales and tuning models</h1><p>${list.length} public numerical models in the atlas. Geographic labels indicate navigation and cultural provenance, not fixed cultural boundaries.</p><p><a class="reference-action" href="/?region=${encodeURIComponent(id)}">Explore on the interactive atlas</a></p>${[...traditions].sort(([a],[b])=>a.localeCompare(b,'en')).map(([t,ms])=>`<h2>${esc(t)}</h2><ul>${ms.map(m=>`<li>${link(pagePath(m),name(m))}</li>`).join('')}</ul>`).join('')}<p>${link('reference.html','Back to all scales')}</p>`;
  files[path]=html(path,label+' — scales and tuning models',`Explore ${list.length} documented musical pitch and tuning models associated with ${label}, including intervals, sources and interactive comparisons.`,body);
 }
 const entries=ordered.map(([id,list])=>`<li>${link(regionPath(id),regions.get(id)||id)} (${list.length})</li>`).join('');
 const indexBody=`<h1>World music scales: reference library</h1><p>Explore ${catalog.scales.length} documented public tuning models and ${modes.length} Western diatonic modes. Each entry provides the ordered numerical intervals in cents, cultural context, tuning method and available references. This library complements the <a href="/">interactive globe and comparison tools</a> of the ${brand}.</p><p>Models can represent theoretical approximations, historical ratios, measured pitch inventories or statistical estimates. They should not be treated as definitive descriptions of performance intonation or cultural identity. Evidence limitations are stated on each model page.</p><h2>Browse by region or tradition</h2><ul>${entries}</ul><h2>Browse every model</h2><p><a href="/explore.html">Search and filter the catalog, find similar pitch models, and review scientific methodology</a>, or use your browser’s find function to locate a scale, variant or tradition by name.</p><ul>${models.slice().sort((a,b)=>a.name.localeCompare(b.name,'en')||a.id.localeCompare(b.id,'en')).map(m=>`<li>${link(pagePath(m),name(m))} — ${esc(m.tradition||regions.get(m.geo_id)||m.geo_id)}</li>`).join('')}</ul><h2>Sources, methodology and reuse</h2><p>${link('guide.html','Guide')} · ${link('about.html','About and authorship')} · ${link('terms.html','Copyright, cultural rights and terms')} · ${link('catalog.json','Public machine-readable catalog (JSON)')}</p><p>Project maintained by <a href="${person}">${author}</a>. Original protected material is subject to the Atlas terms; third-party licences and statutory rights remain unaffected. Private research materials are not included.</p>`;
 files['reference.html']=html('reference.html','Musical scales and tuning models',`Search the reference library of ${catalog.scales.length} documented tuning models and ${modes.length} Western modes: cents, traditions, sources, evidence notes and interactive tools.`,indexBody,[dataset]);
 const pages=['','about.html','explore.html','guide.html','network.html','lab.html','sources.html','workbench.html','terms.html',...Object.keys(files)].sort();
 files['sitemap.xml']='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+pages.map(path=>'  <url><loc>'+esc(base+path)+'</loc></url>').join('\n')+'\n</urlset>\n';
 files['robots.txt']='User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: ClaudeBot\nDisallow: /\n\nUser-agent: Google-Extended\nDisallow: /\n\nSitemap: '+base+'sitemap.xml\n';
 return files;
}
const catalog=JSON.parse(readFileSync('catalog.json','utf8'));
const files=generate(catalog,modes);
const check=process.argv.includes('--check');
for(const [path,content] of Object.entries(files)){if(check){if(readFileSync(path,'utf8')!==content)throw Error('Stale SEO output: '+path);}else{mkdirSync(dirname(path),{recursive:true});writeFileSync(path,content);}}
for(const dir of ['scales','traditions'])for(const name of readdirSync(dir)){const path=dir+'/'+name;if(name.endsWith('.html')&&!(path in files)){if(check)throw Error('Stale generated page: '+path);unlinkSync(path);}}
console.log((check?'Verified ':'Generated ')+Object.keys(files).length+' reference/SEO files.');
