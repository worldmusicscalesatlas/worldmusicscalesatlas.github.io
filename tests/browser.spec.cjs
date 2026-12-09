const { test, expect } = require('@playwright/test');
// CI audio tests use real Web Audio nodes and an isolated runner audio sink.
// Autoplay policy itself is not certified by these automated playback tests.

// Capture transient note feedback in the page itself. A 440 ms piano note can
// finish before a remote browser assertion polls, particularly on loaded CI runners.
async function observeKeyboardFeedback(page){
 await page.evaluate(()=>{
  const keys=document.getElementById('micro-keys'),monitor=document.getElementById('keyboard-monitor'),now=document.getElementById('keyboard-now')
  const luminance=color=>{const values=color.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return values[0]*.2126+values[1]*.7152+values[2]*.0722}
  window.__keyboardFeedback=[]
  const capture=()=>{
   const active=[...keys.querySelectorAll('.key-sounding')]
   const contrast=active.map(key=>{const style=getComputedStyle(key),a=luminance(style.color),b=luminance(style.backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)})
   window.__keyboardFeedback.push({active:active.map(key=>key.dataset.pitchIndex),monitor:monitor.querySelectorAll('.monitor-sounding').length,text:now.textContent,contrast})
  }
  const observer=new MutationObserver(capture)
  for(const node of [keys,monitor,now])observer.observe(node,{subtree:true,attributes:true,attributeFilter:['class'],childList:true,characterData:true})
 })
}

// Prime Web Audio with a genuine laptop key event, then exercise the chord
// handlers in one browser task so remote-driver delays cannot consume a note.
async function primeKeyboard(page){
 await observeKeyboardFeedback(page)
 await page.keyboard.down('a')
 await expect.poll(()=>page.evaluate(()=>window.__keyboardFeedback.some(f=>f.active.includes('0')&&f.text.includes('Degree 1 · 261.63 Hz')))).toBe(true)
 await page.keyboard.up('a')
 await expect(page.locator('#micro-keys .key-sounding')).toHaveCount(0)
 // Let any released voice finish before testing the next attack.
 await expect(page.locator('#keyboard-now')).toHaveText('')
}
async function captureChord(page,second){
 return page.evaluate(second=>{
  const bounds=()=>Object.fromEntries(['#panels','#play','#micro-keyboard','#micro-keys','#micro-keys .micro-key','.audio-feedback','#inspection'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [s,[r.x+scrollX,r.y+scrollY,r.width,r.height]]}))
  const capture=()=>({active:[...document.querySelectorAll('#micro-keys .key-sounding')].map(e=>e.dataset.pitchIndex),degrees:document.querySelectorAll('#panels .sounding-degree').length,text:document.getElementById('audio-now').textContent,bounds:bounds()})
  const send=(type,key)=>document.activeElement.dispatchEvent(new KeyboardEvent(type,{key,code:'Key'+key.toUpperCase(),bubbles:true,cancelable:true}))
  const before=capture()
  send('keydown','a');send('keydown',second);const chord=capture()
  send('keyup','a');const one=capture()
  send('keyup',second);const after=capture()
  return {before,chord,one,after}
 },second)
}

for (const viewport of [{width:1440,height:900},{width:390,height:844},{width:844,height:390}]) {
  test('Atlas browser smoke test '+viewport.width+'x'+viewport.height, async ({page}) => {
    await page.setViewportSize(viewport);
    const errors=[];
    page.on('pageerror', error => errors.push(error.message));
    const response=await page.goto('http://127.0.0.1:4173/');
    expect(response.status()).toBe(200);
    await expect(page.locator('#earth')).toBeVisible();
    await expect(page.locator('#region option').nth(1)).toBeAttached();
    await page.goto('http://127.0.0.1:4173/?model=CN-01');
    await expect(page.locator('#detail')).toBeVisible();
    await expect(page.locator('#title')).toContainText('Gong');
    await expect(page.locator('#panels')).toBeVisible();
    await page.locator('#info').click();
    await expect(page.locator('#explanation')).toBeVisible();
    await page.locator('#explanation .close').click();
    await expect(page.locator('#explanation')).toBeHidden();
    await page.locator('#compare').click();
    await expect(page.locator('#compare-panel')).toBeVisible();
    await expect(page.locator('#comparison option').nth(1)).toBeAttached();
    expect(errors).toEqual([]);
  });
}

for (const viewport of [{width:1440,height:900},{width:390,height:844}]) {
 test('Comparison legend identifies both models and clears correctly '+viewport.width, async ({page}) => {
  await page.setViewportSize(viewport);
  await page.goto('http://127.0.0.1:4173/?model=IR-MT-04&comparison=IN-M08');
  await expect(page.locator('#legend')).toBeVisible();
  await expect(page.locator('#legend')).toHaveAttribute('data-layout','rings');
  await expect(page.locator('#legend-primary-role')).toContainText('Outer ring');
  await expect(page.locator('#legend-primary-name')).toHaveText('Abu Ata');
  await expect(page.locator('#legend-secondary-role')).toContainText('Inner ring');
  await expect(page.locator('#legend-secondary-name')).toHaveText('Hanumatodi');
  await page.locator('#compare').click();
  await page.locator('#remove-comparison').click();
  await expect(page.locator('#legend')).toBeHidden();
  await page.goto('http://127.0.0.1:4173/?model=CN-01&comparison=GR-A01');
  await expect(page.locator('#legend')).toHaveAttribute('data-layout','spans');
  await expect(page.locator('#legend-primary-role')).toContainText('Upper row');
  await expect(page.locator('#legend-secondary-role')).toContainText('Lower row');
 });
}

for (const viewport of [{width:1440,height:900},{width:390,height:844},{width:320,height:640}]) {
 test('Responsive research explorer and analysis '+viewport.width, async ({page})=>{
  await page.setViewportSize(viewport);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:4173/explore.html');
  await expect(page.locator('#catalog-stats')).toBeVisible();
  await page.locator('#search').fill('Gong China');
  await expect(page.locator('#results .model-card').first()).toBeVisible();
  await page.locator('#advanced-filters summary').click();
  await page.locator('#count-filter').selectOption('5');
  await page.locator('#results .model-card button').first().click();
  await expect(page.locator('#matches .match-card').first()).toBeVisible();
  await expect(page.locator('#validation-stats')).toBeVisible();
  await expectNoOverflow(page);
  await page.goto('http://127.0.0.1:4173/?model=mode-ionian&comparison=AR-02');
  await page.locator('#quant-analysis summary').click();
  await expect(page.locator('#analysis-content')).toContainText('14.29¢');
  await expect(page.locator('#analysis-content')).toContainText('55.56%');
  await expect(page.locator('.deviation-row')).toHaveCount(7);
  await expectNoOverflow(page);
  await page.goto('http://127.0.0.1:4173/?model=CN-01&comparison=GR-A01');
  await page.locator('#quant-analysis summary').click();
  await expect(page.locator('#analysis-content')).toContainText('mixed open/closed spans');
  await expect(page.locator('.pitch-track-row')).toHaveCount(2);
  expect(errors).toEqual([]);
 });
}

for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:320,height:640}]){
 test('Unified menu opens the intended Explorer section '+viewport.width,async({page})=>{
  await page.setViewportSize(viewport);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  for(const [name,target] of [['Search','search-panel'],['Similarity','similar-panel']]){
   await page.goto('http://127.0.0.1:4173/');
   await page.locator('.atlas-mobile-menu').click();
   const button=page.locator('.atlas-global-nav').getByRole('link',{name,exact:true});
   await expect(button).toBeVisible();
   expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(43.99);
   await expect(page.locator('.atlas-bottom-nav,.atlas-research-actions')).toHaveCount(0);
   await expect(page.locator('#earth')).toBeVisible();
   await expectNoOverflow(page);
   await button.click();
   await expect(page).toHaveURL(new RegExp('explore\\.html#'+target+'$'));
   await expect(page.locator('#'+target)).toBeVisible();
   await expect.poll(async()=>page.locator('#'+target+' h2').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})).toBe(true);
  }
  expect(errors).toEqual([]);
 });
}

for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:320,height:640}]){
 test('Comparison geography preserves catalog provenance '+viewport.width,async({page})=>{
  await page.setViewportSize(viewport);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:4173/?model=IR-MT-04&comparison=IN-M08');
  await expect(page.locator('#legend-primary-location')).toHaveText('Iran');
  await expect(page.locator('#legend-secondary-location')).toHaveText('India / Carnatic tradition');
  await page.locator('#comparison-geography summary').click();
  await expect(page.locator('.geo-world')).toBeVisible();
  await expect(page.locator('.geo-marker')).toHaveCount(2);
  await expectNoOverflow(page);
  await page.goto('http://127.0.0.1:4173/?model=AR-MT-13&comparison=AR-MT-43');
  await expect(page.locator('#legend-primary-location')).toHaveText('Arabic-speaking regions');
  await expect(page.locator('#legend-secondary-location')).toHaveText('Arabic-speaking regions');
  await page.locator('#comparison-geography summary').click();
  await expect(page.locator('.geo-marker[data-role="shared"]')).toHaveCount(1);
  await expect(page.locator('#geo-map')).toContainText('Both models share');
  await page.goto('http://127.0.0.1:4173/?model=mode-ionian&comparison=AR-02');
  await expect(page.locator('#legend-primary-location')).toContainText('not geographically assigned');
  await page.locator('#comparison-geography summary').click();
  await expect(page.locator('.geo-marker')).toHaveCount(1);
  await expect(page.locator('#geo-map')).toContainText('Only the model');
  expect(errors).toEqual([]);
 });
}

test('Simple piano playback supports primary, comparison, and individual pitch audition',async({page,browserName})=>{
 await page.setViewportSize({width:1440,height:900})
 const errors=[];page.on('pageerror',error=>errors.push(error.message))
 // Record brief note displays without depending on the duration of a single tone.
 await page.addInitScript(()=>{window.playedPitches=[];new MutationObserver(()=>{const n=document.getElementById('audio-now');if(n&&!n.hidden&&n.textContent.includes(' Hz'))window.playedPitches.push(n.textContent)}).observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']})})
 await page.goto('http://127.0.0.1:4173/?model=mode-ionian&comparison=AR-02')
 const segment=page.locator('[data-layer="0"][data-degree="0"]')
 await segment.focus()
 await expect(page.locator('#audio-now')).toBeHidden()
 await expect(page.locator('#audio-studio,#audio-tempo,#audio-volume,#audio-pair,#audio-both')).toHaveCount(0)
 await segment.press('Enter')
 await expect.poll(()=>page.evaluate(()=>window.playedPitches.some(s=>s.includes('261.63 Hz')))).toBe(true)
 await expect(page.locator('#audio-now')).toBeHidden()
 // Numeric feedback is blank between pitches; the button tracks the actual playback lifecycle.
 await expect(page.locator('#play')).toHaveText('▶ Play scale')
 await page.locator('#play').click()
 await expect(page.locator('#play')).toHaveText('■ Stop')
 await expect(page.locator('#audio-now')).toContainText('Primary')
 await page.locator('#play').click()
 await expect(page.locator('#audio-now')).toBeHidden()
 await expect(page.locator('.sounding-degree')).toHaveCount(0)
 await page.locator('#audition').click()
 await expect(page.locator('#audio-now')).toContainText('Comparison')
 await expect(page.locator('#audition')).toHaveText('■ Stop comparison')
 await page.locator('#panels .interactive-wheel').press('ArrowRight')
 await expect(page.locator('#audio-now')).toBeHidden()
 await expect(page.locator('.sounding-degree')).toHaveCount(0)
 await page.goto('http://127.0.0.1:4173/?model=CN-01&comparison=GR-A01')
 const endpoint=page.locator('[data-endpoint-layer="1"]')
 const pitchNumber=Number(await endpoint.getAttribute('data-endpoint-index'))+1
 await endpoint.press('Enter')
 await expect.poll(()=>page.evaluate(number=>window.playedPitches.some(s=>s.includes('Comparison Pitch '+number+' · ')&&s.includes(' Hz')),pitchNumber)).toBe(true)
 await expect(page.locator('#audio-now')).toBeHidden()
 expect(errors).toEqual([])
})
test.describe('Touch piano playback',()=>{
 test.use({hasTouch:true,viewport:{width:390,height:844}})
 test('Tap a wheel segment and play or stop without an audio settings panel',async({page,browserName})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(()=>{window.playedPitches=[];new MutationObserver(()=>{const n=document.getElementById('audio-now');if(n&&!n.hidden&&n.textContent.includes(' Hz'))window.playedPitches.push(n.textContent)}).observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']})})
  await page.goto('http://127.0.0.1:4173/?model=mode-ionian&comparison=AR-02')
   const arc=page.locator('[data-layer="0"][data-degree="0"] path').first()
  await arc.scrollIntoViewIfNeeded()
  const p=await arc.evaluate(el=>{const point=el.getPointAtLength(el.getTotalLength()/2);const pos=new DOMPoint(point.x,point.y).matrixTransform(el.getScreenCTM());return {x:pos.x,y:pos.y}})
  await page.touchscreen.tap(p.x,p.y)
  await expect.poll(()=>page.evaluate(()=>window.playedPitches.some(s=>s.includes('261.63 Hz')))).toBe(true)
  await expect(page.locator('#audio-now')).toBeHidden()
  // Wait for the single-pitch audition to finish, not just its audible portion.
  await expect(page.locator('#play')).toHaveText('▶ Play scale')
  await page.locator('#play').tap()
  await expect(page.locator('#play')).toHaveText('■ Stop')
  await page.locator('#play').tap()
  await expect(page.locator('#audio-now')).toBeHidden()
  await expectNoOverflow(page)
  expect(errors).toEqual([])
 })
})
test('Simple playback fits a small phone',async({page})=>{
 await page.setViewportSize({width:320,height:640})
 await page.goto('http://127.0.0.1:4173/?model=mode-ionian&comparison=AR-02')
 await expect(page.locator('#play')).toBeVisible()
 await expect(page.locator('#audition')).toBeVisible()
 await expect(page.locator('#audio-studio,#audio-tempo,#audio-volume,#audio-instrument,#audio-direction,#audio-drone,#audio-loop')).toHaveCount(0)
 await expectNoOverflow(page)
})

for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:320,height:640}]){
 test('Scale network is navigable and responsive '+viewport.width,async({page})=>{
  await page.setViewportSize(viewport)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:4173/')
  await page.locator('.atlas-mobile-menu').click()
  await page.locator('.atlas-global-nav').getByRole('link',{name:'Network',exact:true}).click()
  await expect(page.locator('#network-workspace')).toBeVisible()
  await expect(page.locator('#network-anchor')).toHaveValue('AF-01')
  await expect(page.locator('.network-node').first()).toBeVisible()
  await expect(page.locator('.network-neighbor').first()).toBeVisible()
  await page.locator('.network-neighbor button').first().click()
  await expect(page.locator('#network-selection')).toContainText('Selected comparison')
  await expect(page.locator('#network-selection a[href*="comparison="]').first()).toHaveAttribute('href',/comparison=/)
  await expect(page.locator('#network-graph svg image')).toHaveAttribute('href','globe-relief.jpg')
  await expect(page.locator('.network-neighbor')).toHaveCount(5)
  await page.locator('#network-more').click()
  await expect(page.locator('.network-neighbor')).toHaveCount(10)
  await page.locator('#network-more').click()
  await expect(page.locator('.network-neighbor')).toHaveCount(20)
  await expect(page.locator('#network-more')).toBeHidden()
  await expect(page.locator('#network-advanced')).not.toHaveAttribute('open','')
  await page.locator('#network-advanced > summary').click()
  await page.locator('#network-threshold').fill('0')
  await expect(page.locator('#network-threshold-value')).toHaveText('0¢')
  await page.locator('#network-search').fill('Abu Ata')
  await page.locator('#network-anchor').selectOption('IR-MT-04')
  await expect(page.locator('#network-summary')).toContainText('Abu Ata')
  await expect(page.locator('#network-clusters .cluster-row').first()).toBeVisible()
  await expectNoOverflow(page)
  expect(errors).toEqual([])
 })
}
test('Network audio uses fixed piano playback and can stop',async({page})=>{
 await page.goto('http://127.0.0.1:4173/network.html')
 const listen=page.locator('#network-reference .network-listen')
 await listen.click()
 await expect(listen).toHaveText('■ Stop')
 await listen.click()
 await expect(listen).toHaveText('▶ Listen')
})

test('Unmapped reference has no invented geographical marker or connections',async({page})=>{
 await page.goto('http://127.0.0.1:4173/network.html?model=mode-ionian')
 await expect(page.locator('#network-map-note')).toContainText('no assigned map location')
 await expect(page.locator('.map-ref-dot,.map-similarity-line')).toHaveCount(0)
 await expect(page.locator('.network-neighbor').first()).toBeVisible()
})

test('Network discovery restores shareable state and explains matches',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:4173/network.html?model=AF-01&match=AF-03&limit=10&cross=1&group=location')
 await expect(page.locator('#network-cross')).toBeChecked()
 await expect(page.locator('#network-limit')).toHaveValue('10')
 await expect(page.locator('#network-group')).toHaveValue('location')
 await expect(page.locator('#network-selection')).toContainText('Mangwilo')
 await expect(page.locator('#network-selection')).toContainText('Why this match?')
 await expect(page.locator('#network-selection .pitch-fingerprint')).toHaveCount(2)
 await page.locator('#map-world').click()
 await expect(page.locator('#map-caption')).toHaveText('World view')
 await expect(page.locator('#network-graph svg image')).toHaveAttribute('width','720')
 await page.locator('#map-fit').click()
 await page.locator('#view-list').click()
 await expect(page.locator('#network-map-area')).toBeHidden()
 await expect(page.locator('#network-results-area')).toBeVisible()
 await expect(page).toHaveURL(/view=list/)
 await page.locator('#view-compare').click()
 await expect(page.locator('#network-selection')).toBeVisible()
 await expect(page.locator('#network-results-area')).toBeHidden()
 await page.locator('#view-clusters').click()
 await expect(page.locator('#network-cluster-area')).toBeVisible()
 await page.locator('#network-clusters .cluster-members summary').first().click()
 await expect(page.locator('#network-clusters .cluster-members button').first()).toBeVisible()
 await page.reload()
 await expect(page.locator('#view-clusters')).toHaveAttribute('aria-pressed','true')
 await expect(page.locator('#network-cross')).toBeChecked()
 expect(errors).toEqual([])
})
test('Mobile match sheet can be collapsed and reopened',async({page})=>{
 await page.setViewportSize({width:390,height:844})
 await page.goto('http://127.0.0.1:4173/network.html?model=AF-01&match=AF-03')
 const handle=page.locator('.sheet-handle')
 await expect(handle).toBeVisible()
 await handle.click()
 await expect(handle).toHaveAttribute('aria-expanded','false')
 await expect(page.locator('.sheet-body')).toBeHidden()
 await handle.click()
 await expect(page.locator('.sheet-body')).toBeVisible()
})
test('Explorer ranking can be expanded beyond twenty matches',async({page})=>{
 await page.goto('http://127.0.0.1:4173/explore.html?model=AF-01#similar-panel')
 await expect(page.locator('#matches .match-card')).toHaveCount(20)
 await page.locator('#matches-more').click()
 await expect(page.locator('#matches .match-card')).toHaveCount(40)
})

test('Laptop keyboard plays two octaves and simultaneous notes, with release and transposition',async({page,browserName})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:4173/?model=mode-ionian')
 await page.locator('#micro-keyboard > summary').click()
 const keys=page.locator('#micro-keys .micro-key')
 await expect(keys).toHaveCount(15)
 await expect(keys.first()).toHaveAttribute('data-cents','0')
 await expect(keys.last()).toHaveAttribute('data-cents','2400')
 await page.locator('#micro-keys').focus()
 await primeKeyboard(page)
 const {before,chord,one,after}=await captureChord(page,'q')
 expect(before.active).toEqual([])
 expect(chord.active).toEqual(['0','7'])
 expect(chord.text).toContain('261.63 Hz')
 expect(chord.text).toContain('523.25 Hz')
 expect(one.active).toEqual(['7'])
 expect(after.active).toEqual([])
 await page.locator('#panels .interactive-wheel').press('ArrowRight')
 await expect.poll(async()=>Number(await keys.first().getAttribute('data-hz'))).toBeGreaterThan(261.63)
 await page.goto('http://127.0.0.1:4173/?model=GR-A01')
 await page.locator('#micro-keyboard > summary').click()
 await expect(page.locator('#keyboard-range')).toContainText('Documented pitch span')
 expect(errors).toEqual([])
})
test.describe('Touch microtonal keyboard',()=>{
 test.use({hasTouch:true,viewport:{width:390,height:844}})
 test('Two touch contacts play independently and leave no stuck notes',async({page,browserName})=>{
  test.skip(browserName!=='chromium','CDP multitouch simulation is Chromium-only')
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:4173/?model=mode-ionian')
  await page.locator('#micro-keyboard > summary').tap()
  await page.locator('#keyboard-octaves [data-octave="both"]').tap()
  const keyboard=page.locator('#micro-keys');await keyboard.scrollIntoViewIfNeeded()
  const a=await keyboard.locator('[data-pitch-index="0"]').boundingBox(),b=await keyboard.locator('[data-pitch-index="7"]').boundingBox()
  const points=[{x:a.x+a.width/2,y:a.y+a.height/2,id:1},{x:b.x+b.width/2,y:b.y+b.height/2,id:2}]
  const cdp=await page.context().newCDPSession(page)
  await observeKeyboardFeedback(page)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
  await expect.poll(()=>page.evaluate(()=>window.__keyboardFeedback.some(f=>f.active.includes('0')&&f.active.includes('7')&&f.active.length===2))).toBe(true)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await expect(page.locator('.micro-key.key-sounding')).toHaveCount(0)
  await expectNoOverflow(page)
  expect(errors).toEqual([])
 })
})
test('Adaptive keyboard fits small phones, including dense open spans',async({page})=>{
 await page.setViewportSize({width:320,height:640})
 await page.goto('http://127.0.0.1:4173/?model=GR-A01')
 await page.locator('#micro-keyboard > summary').click()
 await expect(page.locator('.micro-key').first()).toBeVisible()
 await expectNoOverflow(page)
})

test('Instrument positions remain static while single notes and chords play',async({page,browserName})=>{
 await page.setViewportSize({width:1440,height:1000})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:4173/?model=mode-ionian')
 await page.locator('#micro-keyboard > summary').click()
 const key=page.locator('#micro-keys .micro-key').first()
 await expect(page.locator('#panels .pitch-label')).toHaveCount(7)
 await expect(page.locator('#panels .pitch-label').first()).toContainText('C')
 await expect(key.locator('.key-degree')).toHaveText('1')
 const color=await key.evaluate(e=>e.style.getPropertyValue('--degree-color'))
 await expect(page.locator('#panels .degree-dot').first()).toHaveAttribute('fill',color)
 await page.locator('#micro-keys').focus()
 await primeKeyboard(page)
 const {before,chord,one,after}=await captureChord(page,'d')
 expect(chord.active).toEqual(['0','2'])
 expect(chord.degrees).toBe(2)
 expect(chord.text).toContain('Degree 1 · 261.63 Hz')
 expect(chord.text).toContain('Degree 3 · 329.63 Hz')
 expect(chord.text).not.toContain('C4')
 expect(chord.bounds).toEqual(before.bounds)
 expect(one.active).toEqual(['2'])
 expect(one.bounds).toEqual(before.bounds)
 expect(after.active).toEqual([])
 expect(after.bounds).toEqual(before.bounds)
 expect(errors).toEqual([])
})
for(const width of [320,390]){
 test('Phone octave controls, large keys and live pitch map '+width,async({page,browserName})=>{
  await page.setViewportSize({width,height:844})
  await page.goto('http://127.0.0.1:4173/?model=mode-ionian')
  await page.locator('#micro-keyboard > summary').click()
  const lower=page.locator('.keyboard-row[data-row="0"]'),upper=page.locator('.keyboard-row[data-row="1"]')
  await expect(lower).toBeVisible();await expect(upper).toBeHidden()
  await expect(page.locator('#keyboard-monitor svg')).toBeVisible()
  expect((await lower.locator('.micro-key').first().boundingBox()).width).toBeGreaterThanOrEqual(48)
  await page.locator('#keyboard-octaves [data-octave="upper"]').click()
  await expect(lower).toBeHidden();await expect(upper).toBeVisible()
  await upper.locator('.micro-key').first().focus()
  await observeKeyboardFeedback(page)
  await page.keyboard.down('q')
  await expect.poll(()=>page.evaluate(()=>window.__keyboardFeedback.some(f=>f.active.length===1&&f.monitor===1&&f.text.includes('Degree 1 · 523.25 Hz')))).toBe(true)
  // The original piano voice decays even if the physical key is still held.
  await expect(page.locator('#keyboard-monitor .monitor-sounding')).toHaveCount(0)
  await expect(page.locator('#keyboard-now')).toHaveText('')
  await page.keyboard.up('q')
  await expect(page.locator('#micro-keys .key-sounding')).toHaveCount(0)
  await page.locator('#keyboard-octaves [data-octave="both"]').click()
  await expect(lower).toBeVisible();await expect(upper).toBeVisible()
  await expectNoOverflow(page)
 })
}

for(const width of [320,390,1440]){
 test('Create and identify scale on viewport '+width,async({page})=>{
  await page.setViewportSize({width,height:900})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:4173/')
  await page.locator('.atlas-mobile-menu').click()
  await page.locator('.atlas-global-nav').getByRole('link',{name:'Create',exact:true}).click()
  await expect(page.locator('.custom-match-card')).toHaveCount(10)
  await page.locator('#custom-positions').fill('0 200 400 500 700 900 1100')
  await page.locator('#apply-model').click()
  await expect(page.locator('#custom-summary')).toContainText('7 pitches')
  await expect(page.locator('.custom-match-card').first()).toContainText('0¢')
  await page.locator('#custom-map-section > summary').click()
  await expect(page.locator('#custom-match-map svg')).toBeVisible()
  await page.locator('.custom-match-card button').first().click()
  await expect(page.locator('#custom-comparison')).toBeVisible()
  await expect(page.locator('#custom-analysis')).toContainText('Alignment distance')
  await page.locator('#micro-keyboard > summary').click()
  await expect(page.locator('#micro-keys .micro-key')).toHaveCount(15)
  await page.locator('#custom-positions').fill('0 200 200')
  await page.locator('#apply-model').click()
  await expect(page.locator('#editor-status')).toContainText('increase')
  await expectNoOverflow(page)
  expect(errors).toEqual([])
 })
}
test('Measured frequencies can be entered without microphone permission and identified',async({page})=>{
 await page.addInitScript(()=>{window.micRequests=0;Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{window.micRequests++;throw new DOMException('Denied','NotAllowedError')}}})})
 await page.goto('http://127.0.0.1:4173/workbench.html')
 await page.locator('#mode-measure').click()
 expect(await page.evaluate(()=>window.micRequests)).toBe(0)
 await page.locator('#mic-start').click()
 await expect(page.locator('#mic-state')).toContainText('permission denied')
 for(const hz of [440,550,660,880]){await page.locator('#manual-hz').fill(String(hz));await page.locator('#manual-hz-form button').click()}
 await expect(page.locator('.capture-row')).toHaveCount(4)
 await page.locator('#use-measured').click()
 await expect(page.locator('#custom-span')).toHaveValue('open')
 await expect(page.locator('#custom-positions')).toHaveValue('0 386.3 702 1200')
 await expect(page.locator('.custom-match-card')).toHaveCount(10)
 await page.locator('#measure-span').selectOption('octave')
 await page.locator('#use-measured').click()
 await expect(page.locator('#custom-positions')).toHaveValue('0 386.3 702')
 await expect(page.locator('#custom-span')).toHaveValue('octave')
})
test('Simulated stable microphone input is captured and tracks stop on request',async({page})=>{
 await page.addInitScript(()=>{
  window.stoppedTracks=0;window.toneHz=440
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[{stop(){window.stoppedTracks++},addEventListener(){}}]})}})
  window.AudioContext=class{
   state='running';sampleRate=48000;async resume(){}async close(){this.state='closed'}
   createMediaStreamSource(){return {connect(){},disconnect(){}}}
   createAnalyser(){return {fftSize:4096,disconnect(){},getFloatTimeDomainData(b){for(let i=0;i<b.length;i++)b[i]=.3*Math.sin(2*Math.PI*window.toneHz*i/48000)}}}
  }
 })
 await page.goto('http://127.0.0.1:4173/workbench.html')
 await page.locator('#mode-measure').click()
 await page.locator('#mic-start').click()
 await expect(page.locator('#capture')).toBeEnabled()
 await page.locator('#capture').click()
 await expect(page.locator('.capture-row')).toHaveCount(1)
 await page.evaluate(()=>{window.toneHz=550})
 await expect(page.locator('#live-hz')).toContainText('550')
 await expect(page.locator('#capture')).toBeEnabled()
 await page.locator('#capture').click()
 await expect(page.locator('.capture-row')).toHaveCount(2)
 await page.locator('#mic-stop').click()
 await expect(page.locator('#mic-state')).toHaveText('Microphone off')
 expect(await page.evaluate(()=>window.stoppedTracks)).toBe(1)
})
test('Source review distinguishes current indexed checks from prior annotations',async({page})=>{
 await page.goto('http://127.0.0.1:4173/sources.html')
 await expect(page.locator('#source-metrics')).toContainText('413')
 await expect(page.locator('#source-recent .source-card')).toHaveCount(6)
 await expect(page.locator('#source-recent')).toContainText('direct page retrieval unavailable')
 await page.locator('#source-filter').selectOption('recent')
 await expect(page.locator('#source-list .source-card')).toHaveCount(6)
 await page.locator('#source-search').fill('Pipa')
 await expect(page.locator('#source-list .source-card')).toHaveCount(1)
})
test('Catalog model can seed the scale editor without changing the catalog',async({page})=>{
 await page.goto('http://127.0.0.1:4173/workbench.html?model=mode-ionian')
 await expect(page.locator('#custom-name')).toHaveValue('Ionian (custom copy)')
 await expect(page.locator('#custom-positions')).toHaveValue('0 200 400 500 700 900 1100')
})

for(const width of [320,390,1440])test('Shared navigation is accessible across Atlas pages '+width,async({page})=>{
 await page.setViewportSize({width,height:900})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 for(const path of ['','explore.html','network.html','workbench.html','sources.html','guide.html','about.html','terms.html','reference.html','scales/mode-ionian.html']){
  await page.goto('http://127.0.0.1:4173/'+path)
  await expect(page.locator('.atlas-global-nav')).toHaveCount(1)
  await expect(page.locator('.atlas-global-nav')).toBeHidden();await page.locator('.atlas-mobile-menu').click()
  await expect(page.locator('.atlas-global-nav').getByRole('link',{name:'Create',exact:true})).toBeVisible()
  await expect(page.locator('.atlas-global-nav a')).toHaveCount(14)
  await expect(page.locator('.atlas-bottom-nav,.atlas-research-actions,.atlas-footer-links,.explorer-jump')).toHaveCount(0)
  expect(await page.locator('.atlas-global-nav a').evaluateAll(as=>new Set(as.map(a=>a.href)).size)).toBe(14)
  await expect(page.locator('.atlas-global-nav [aria-current=page]')).toHaveCount(1)
  await expect(page.locator('.atlas-global-nav').getByRole('link',{name:'Sources',exact:true})).toHaveAttribute('href','http://127.0.0.1:4173/sources.html')
  await page.keyboard.press('Escape')
  await expect(page.locator('.atlas-global-nav')).toBeHidden()
  await expect(page.locator('.atlas-mobile-menu')).toBeFocused()
  await expectNoOverflow(page)
 }
 expect(errors).toEqual([])
})
test('Source audit shows complete status counts and primary evidence separately',async({page})=>{
 await page.goto('http://127.0.0.1:4173/sources.html')
 await expect(page.locator('#source-primary .source-card')).toHaveCount(12)
 // Compute the expected count independently from the checked-out catalog,
 // so evidence-review updates do not leave a stale hard-coded total.
 const catalog=JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname,'..','catalog.json'),'utf8'))
 const pendingCount=catalog.scales.filter(model=>/pending/i.test(model.audit_status)).length
 await expect(page.locator('#pending-summary')).toContainText(`${pendingCount} models explicitly marked pending`)
 await expect(page.locator('#frequency-summary')).toContainText('39 / 39')
 await expect(page.locator('#source-exclusions')).toContainText('Rosi Lenso')
})

test('Workbench draft recovery, undo/redo and saved collection',async({page})=>{
 await page.goto('http://127.0.0.1:4173/workbench.html')
 await page.locator('#custom-positions').fill('0 200 400 500 700 900 1100')
 await page.locator('#apply-model').click()
 await page.locator('#undo-model').click()
 await expect(page.locator('#custom-positions')).toHaveValue('0 200 350 500 700 900 1050')
 await page.locator('#redo-model').click()
 await expect(page.locator('#custom-positions')).toHaveValue('0 200 400 500 700 900 1100')
 await page.locator('#custom-name').fill('Test collection')
 await page.locator('#save-model').click()
 await page.reload()
 await expect(page.locator('#custom-name')).toHaveValue('Test collection')
 await page.locator('#scale-library > summary').click()
 await expect(page.locator('.saved-scale')).toContainText('Test collection')
 await page.locator('#import-scale').setInputFiles({name:'invalid.scl',mimeType:'text/plain',buffer:Buffer.from('bad')})
 await expect(page.locator('#library-status')).toContainText('Import rejected')
 await expect(page.locator('#custom-name')).toHaveValue('Test collection')
 await page.locator('#import-scale').setInputFiles({name:'ratios.scl',mimeType:'text/plain',buffer:Buffer.from('Ratios\n3\n5/4\n3/2\n2/1\n')})
 await expect(page.locator('#custom-name')).toHaveValue('Ratios')
 await page.locator('.saved-scale').getByRole('button',{name:'Open'}).click()
 await expect(page.locator('#custom-name')).toHaveValue('Test collection')
 const download=page.waitForEvent('download');await page.locator('#export-json').click();expect((await download).suggestedFilename()).toBe('atlas-tuning.json')
})
test('Measured reference remains selected after deleting another reading',async({page})=>{
 await page.goto('http://127.0.0.1:4173/workbench.html')
 await page.locator('#mode-measure').click()
 for(const hz of [440,550,660]){await page.locator('#manual-hz').fill(String(hz));await page.locator('#manual-hz-form button').click()}
 await page.locator('#measure-span').selectOption('octave')
 await page.locator('#measure-reference').selectOption('2')
 await page.locator('.capture-row button').first().click()
 await expect(page.locator('#measure-reference')).toHaveValue('1')
 await expect(page.locator('#measure-reference option:checked')).toContainText('660')
 await page.locator('.capture-row button').last().click()
 await expect(page.locator('#measure-reference')).toHaveValue('-1')
 await expect(page.locator('#use-measured')).toBeDisabled()
})
test('Dark mode active key contrast and mobile navigation',async({page,browserName})=>{
 await page.emulateMedia({colorScheme:'dark'})
 await page.setViewportSize({width:390,height:844})
 await page.goto('http://127.0.0.1:4173/?model=mode-ionian')
 await expect(page.locator('.atlas-bottom-nav')).toHaveCount(0)
 await expect(page.locator('.atlas-mobile-menu')).toBeVisible()
 await page.locator('#micro-keyboard > summary').click()
 await expect(page.locator('.atlas-bottom-nav')).toHaveCount(0)
 const key=page.locator('.micro-key').first();await key.focus()
 await observeKeyboardFeedback(page)
 await page.keyboard.down('a')
 await expect.poll(()=>page.evaluate(()=>window.__keyboardFeedback.some(f=>f.active.length===1&&f.contrast[0]>4.5))).toBe(true)
 await page.keyboard.up('a')
 await expect(key).not.toHaveClass(/key-sounding/)
})
test('Alternative reference matching and catalog transposition transfer',async({page})=>{
 await page.goto('http://127.0.0.1:4173/workbench.html?model=mode-ionian&degree=1&tonic=2.5&spelling=Flats')
 await expect(page.locator('#custom-positions')).toHaveValue('0 200 300 500 700 900 1000')
 await page.locator('#alternative-references').check()
 await expect(page.locator('#match-ambiguity')).toContainText('All input rotations tested')
 await expect(page.locator('.custom-match-card').first()).toContainText('Input reference')
 await page.locator('#micro-keyboard > summary').click()
 const hz=Number(await page.locator('.micro-key').first().getAttribute('data-hz'))
 expect(hz).toBeGreaterThan(300)
})
test('Core app is recoverable offline after service worker installation',async({page})=>{
 // Use an actual disconnected local origin, rather than WebKit's offline
 // emulation, which can fail navigation before the service worker runs.
 const {spawn}=require('node:child_process'),port=4183,origin='http://127.0.0.1:'+port
 const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{stdio:'ignore'})
 try{
  await expect.poll(async()=>{try{return (await fetch(origin)).ok}catch{return false}}).toBe(true)
  await page.goto(origin+'/workbench.html')
  await expect(page.locator('.custom-match-card')).toHaveCount(10)
  await page.evaluate(async()=>{await navigator.serviceWorker.ready})
  await page.reload();await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true)
  const exited=new Promise(resolve=>server.once('exit',resolve));server.kill();await exited
  await expect.poll(async()=>{try{await fetch(origin);return false}catch{return true}}).toBe(true)
  await page.goto(origin+'/workbench.html?offline-test=1')
  await expect(page.locator('.custom-match-card')).toHaveCount(10)
 }finally{if(server.exitCode===null&&server.signalCode===null)server.kill()}
})
test('Capture representative responsive screenshots',async({page},testInfo)=>{
 for(const [width,height] of [[1440,900],[390,844]])for(const scheme of ['light','dark']){
  await page.setViewportSize({width,height});await page.emulateMedia({colorScheme:scheme})
  for(const path of ['?model=mode-ionian','explore.html','network.html','workbench.html','sources.html']){
   await page.goto('http://127.0.0.1:4173/'+path)
   if(path.startsWith('?'))await page.locator('#micro-keyboard > summary').click()
   await page.screenshot({path:testInfo.outputPath(width+'-'+scheme+'-'+(path.startsWith('?')?'instrument':path.replace('.html',''))+'.png'),animations:'disabled'})
  }
 }
})

test('Undoing pitch edits does not discard captured frequencies',async({page})=>{
 await page.goto('http://127.0.0.1:4173/workbench.html')
 await page.locator('#mode-measure').click()
 for(const hz of [440,550,660]){await page.locator('#manual-hz').fill(String(hz));await page.locator('#manual-hz-form button').click()}
 await page.locator('#use-measured').click()
 await page.locator('#undo-model').click()
 await expect(page.locator('.capture-row')).toHaveCount(3)
 await page.locator('#redo-model').click()
 await expect(page.locator('.capture-row')).toHaveCount(3)
})

async function expectNoOverflow(page){
 const diagnostic=await page.evaluate(()=>({url:location.pathname,width:innerWidth,scroll:document.documentElement.scrollWidth,internal:[...document.querySelectorAll('main *')].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+20).slice(0,20).map(e=>[e.tagName,e.id,e.className?.baseVal??e.className,e.clientWidth,e.scrollWidth]),offenders:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1&&getComputedStyle(e).position!=='absolute'&&!e.closest('svg')}).slice(0,12).map(e=>[e.tagName,e.id,e.className?.baseVal??e.className,Math.round(e.getBoundingClientRect().right)])}))
 expect(diagnostic.scroll,JSON.stringify(diagnostic)).toBeLessThanOrEqual(diagnostic.width+1)
}

for(const width of [320,390,1440])test('Retired laboratory is absent and core navigation remains at '+width,async({page})=>{
 await page.setViewportSize({width,height:900})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:4173/')
 await expect(page.locator('.atlas-research-actions,.atlas-bottom-nav')).toHaveCount(0)
 await page.locator('.atlas-mobile-menu').click()
 await expect(page.locator('.atlas-global-nav').getByRole('link',{name:'Search',exact:true})).toBeVisible()
 await page.locator('.atlas-mobile-menu').click()
 await expect(page.locator('a[href*="lab.html"]')).toHaveCount(0)
 await expect(page.locator('#earth')).toBeVisible()
 await expectNoOverflow(page)
 await page.goto('http://127.0.0.1:4173/?model=mode-ionian')
 await expect(page.locator('#play')).toBeVisible()
 await page.locator('#compare').click()
 await expect(page.locator('#compare-panel')).toBeVisible()
 await expect(page.locator('#advanced-lab-link')).toHaveCount(0)
 await page.goto('http://127.0.0.1:4173/lab.html#audio')
 await expect(page).toHaveURL('http://127.0.0.1:4173/')
 await expect(page.locator('#earth')).toBeVisible()
 expect(errors).toEqual([])
})

test('Invalid tuning links cannot overwrite an existing local draft',async({page})=>{
 const origin='http://127.0.0.1:4173'
 await page.goto(origin+'/workbench.html')
 await page.locator('#custom-name').fill('Protected local draft')
 await page.locator('#custom-positions').fill('0 180 360 540 720 900')
 await page.locator('#apply-model').click()
 const prior=await page.evaluate(()=>localStorage.getItem('world-atlas-workbench-v1'))
 await page.goto(origin+'/workbench.html#scale=invalid')
 await expect(page.locator('#library-status')).toContainText('Invalid share link')
 await expect(page.locator('#custom-name')).toHaveValue('Protected local draft')
 expect(await page.evaluate(()=>localStorage.getItem('world-atlas-workbench-v1'))).toBe(prior)
 await page.goto(origin+'/workbench.html?model=not-a-model')
 await expect(page.locator('#editor-status')).toContainText('Catalog model not found')
 await expect(page.locator('#custom-name')).toHaveValue('Protected local draft')
 expect(await page.evaluate(()=>localStorage.getItem('world-atlas-workbench-v1'))).toBe(prior)
})
test('Fragment tuning links retain intended pitches and omit supplied captured data',async({page})=>{
 const doc={schema:1,name:'Shared microtonal example',octave:true,positions:[0,175,350,525,700,875,1050],tonic:2,spelling:'Flats',readings:[440,550],referenceIndex:1,measurement:null}
 await page.goto('http://127.0.0.1:4173/workbench.html#'+new URLSearchParams({scale:JSON.stringify(doc)}))
 await expect(page.locator('#custom-name')).toHaveValue(doc.name)
 await expect(page.locator('#custom-positions')).toHaveValue(doc.positions.join(' '))
 await page.locator('#mode-measure').click()
 await expect(page.locator('.capture-row')).toHaveCount(0)
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('world-atlas-workbench-v1')).draft.readings)).toEqual([])
})
test('Public licence, privacy notice and source review remain accessible on phones',async({page})=>{
 await page.setViewportSize({width:320,height:844})
 await page.goto('http://127.0.0.1:4173/terms.html#privacy')
 await expect(page.locator('#privacy')).toBeVisible()
 await expect(page.locator('main')).toContainText('B04-DAMUSC-2023')
 await expect(page.locator('main')).toContainText('User-provided material and exported results')
 await expectNoOverflow(page)
 await page.goto('http://127.0.0.1:4173/sources.html')
 await expect(page.locator('#source-status')).toContainText('Structural audit: 0 detected issues')
 await expect(page.locator('#source-scope')).toBeHidden()
 await page.getByText('Scope and limitations of source reviews',{exact:true}).click()
 await expect(page.locator('#source-scope')).toBeVisible()
 await expectNoOverflow(page)
})

test('Capture instrument and network states for visual inspection',async({page},testInfo)=>{
 for(const [width,height] of [[1440,900],[390,844]]){
  await page.setViewportSize({width,height})
  await page.emulateMedia({colorScheme:'light'})
  await page.goto('http://127.0.0.1:4173/')
  await expect(page.locator('#earth')).toBeVisible()
  await page.screenshot({path:testInfo.outputPath(width+'-globe.png'),animations:'disabled'})
  await page.goto('http://127.0.0.1:4173/?model=mode-ionian')
  await page.locator('#micro-keyboard > summary').click()
  await page.locator('#micro-keys').scrollIntoViewIfNeeded()
  await page.screenshot({path:testInfo.outputPath(width+'-playing-keys.png'),animations:'disabled'})
  await page.goto('http://127.0.0.1:4173/network.html')
  await expect(page.locator('#network-status')).toContainText('420')
  await page.locator('.network-map-heading').first().scrollIntoViewIfNeeded()
  await page.screenshot({path:testInfo.outputPath(width+'-network-map.png'),animations:'disabled'})
  await expectNoOverflow(page)
 }
})

for(const width of [320,390,1440])test('Menu does not move the globe and saved scales remain reachable '+width,async({page})=>{
 await page.setViewportSize({width,height:700})
 await page.goto('http://127.0.0.1:4173/')
 const globe=page.locator('#earth');await expect(globe).toBeVisible()
 const before=await globe.boundingBox()
 const toggle=page.locator('.atlas-mobile-menu');await toggle.click()
 await expect(toggle).toHaveAttribute('aria-expanded','true')
 const after=await globe.boundingBox();expect(Math.abs(after.y-before.y)).toBeLessThan(1)
 await expectNoOverflow(page)
 await page.locator('.atlas-global-nav').getByRole('link',{name:'Saved scales',exact:true}).click()
 await expect(page).toHaveURL(/workbench\.html#scale-library$/)
 await expect(page.locator('#scale-library')).toHaveAttribute('open','')
 await expect(page.locator('.atlas-global-nav')).toBeHidden()
})

test('Desktop keyboard keeps shortcuts at both wide and narrow viewport widths',async({page})=>{
 await page.goto('http://127.0.0.1:4173/?model=mode-ionian')
 await page.locator('#micro-keyboard > summary').click()
 const key=page.locator('#micro-keys .micro-key').first()
 await expect(key.locator('.key-shortcut')).toHaveText('A')
 await expect(key.locator('.key-shortcut')).toBeVisible()
 await expect(page.locator('.keyboard-header .keyboard-desktop-hint')).toBeVisible()
 await page.setViewportSize({width:390,height:844})
 await expect(key.locator('.key-shortcut')).toBeVisible()
 await expect(page.locator('#audio-now')).toBeHidden()
 await expect(page.locator('.audio-feedback')).toHaveCSS('border-top-width','0px')
})
test.describe('Touch-first shortcut visibility',()=>{
 test.use({hasTouch:true,viewport:{width:390,height:844}})
 test('Touch keyboard displays musical labels without computer-key badges',async({page,browserName})=>{
  await page.goto('http://127.0.0.1:4173/?model=mode-ionian')
  await page.locator('#micro-keyboard > summary').tap()
  const key=page.locator('#micro-keys .micro-key').first()
  const touchFirst=await page.evaluate(()=>matchMedia('(hover:none) and (pointer:coarse)').matches)
  // Firefox desktop touch emulation may not report a coarse primary pointer.
  if(browserName!=='firefox')expect(touchFirst).toBe(true)
  if(touchFirst){
   await expect(key.locator('.key-shortcut')).toBeHidden()
   await expect(page.locator('.keyboard-header .keyboard-desktop-hint')).toBeHidden()
   await expect(page.locator('.keyboard-touch-hint')).toBeVisible()
   await page.setViewportSize({width:844,height:390})
   await expect(key.locator('.key-shortcut')).toBeHidden()
  }
  await expect(key.locator('.key-note')).toHaveText('C4')
  await expect(key.locator('.key-cents')).toHaveText('0¢')
 })
})
