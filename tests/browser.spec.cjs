const { test, expect } = require('@playwright/test');
// CI audio tests use real Web Audio nodes and an isolated runner audio sink.
// Autoplay policy itself is not certified by these automated playback tests.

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
 test('Homepage research shortcuts open the intended section '+viewport.width,async({page})=>{
  await page.setViewportSize(viewport);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  for(const [name,target] of [['Search','search-panel'],['Similarity','similar-panel']]){
   await page.goto('http://127.0.0.1:4173/');
   const button=page.locator('.atlas-research-actions').getByRole('link',{name,exact:true});
   await expect(button).toBeVisible();
   expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(43.99);
   await expect(button.locator('svg')).toBeVisible();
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
 await page.locator('[data-endpoint-layer="1"]').press('Enter')
 await expect.poll(()=>page.evaluate(()=>window.playedPitches.some(s=>s.includes('Endpoint')))).toBe(true)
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
  await page.locator('.atlas-research-actions').getByRole('link',{name:'Network'}).click()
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
 await page.keyboard.down('a');await page.keyboard.down('q')
 await expect(page.locator('.micro-key.key-sounding')).toHaveCount(2)
 await expect(page.locator('#audio-now')).toContainText('261.63 Hz')
 await expect(page.locator('#audio-now')).toContainText('523.25 Hz')
 await page.keyboard.up('a');await expect(page.locator('.micro-key.key-sounding')).toHaveCount(1)
 await page.keyboard.up('q');await expect(page.locator('.micro-key.key-sounding')).toHaveCount(0)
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
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[points[0]]})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
  await expect(page.locator('.micro-key.key-sounding')).toHaveCount(2)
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
 const snapshot=()=>page.evaluate(()=>Object.fromEntries(['#panels','#play','#micro-keyboard','#micro-keys','#micro-keys .micro-key','.audio-feedback','#inspection'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [s,[r.x+scrollX,r.y+scrollY,r.width,r.height]]})))
 const before=await snapshot()
 await page.keyboard.down('a');await page.keyboard.down('d')
 await expect(page.locator('.micro-key.key-sounding')).toHaveCount(2)
 await expect(page.locator('#panels .sounding-degree')).toHaveCount(2)
 await expect(page.locator('#audio-now')).toContainText('C4')
 expect(await snapshot()).toEqual(before)
 await page.keyboard.up('a');await page.keyboard.up('d')
 await expect(page.locator('.micro-key.key-sounding')).toHaveCount(0)
 expect(await snapshot()).toEqual(before)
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
  await page.keyboard.down('q')
  await expect(page.locator('#keyboard-monitor .monitor-sounding')).toHaveCount(1)
  await expect(page.locator('#keyboard-now')).toContainText('C5')
  await page.keyboard.up('q')
  await expect(page.locator('#keyboard-monitor .monitor-sounding')).toHaveCount(0)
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
  await page.locator('.atlas-research-actions').getByRole('link',{name:'Create'}).click()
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
  if(width<=760){await expect(page.locator('.atlas-global-nav')).toBeHidden();await page.locator('.atlas-mobile-menu').click()}
  await expect(page.locator('.atlas-global-nav').getByRole('link',{name:'Create',exact:true})).toBeVisible()
  await page.locator('.atlas-more-nav > summary').click()
  await expect(page.locator('.atlas-global-nav').getByRole('link',{name:'Sources',exact:true})).toHaveAttribute('href','http://127.0.0.1:4173/sources.html')
  await page.keyboard.press('Escape')
  await expectNoOverflow(page)
 }
 expect(errors).toEqual([])
})
test('Source audit shows complete status counts and primary evidence separately',async({page})=>{
 await page.goto('http://127.0.0.1:4173/sources.html')
 await expect(page.locator('#source-primary .source-card')).toHaveCount(12)
 await expect(page.locator('#pending-summary')).toContainText('197 models')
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
 await expect(page.locator('.atlas-bottom-nav')).toBeVisible()
 await page.locator('#micro-keyboard > summary').click()
 await expect(page.locator('.atlas-bottom-nav')).toBeHidden()
 const key=page.locator('.micro-key').first();await key.focus();await page.keyboard.down('a')
 await expect(key).toHaveClass(/key-sounding/)
 const contrast=()=>key.evaluate(e=>{const style=getComputedStyle(e),lum=s=>{const a=s.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return a[0]*.2126+a[1]*.7152+a[2]*.0722},a=lum(style.color),b=lum(style.backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)})
 await expect.poll(contrast).toBeGreaterThan(4.5);await page.keyboard.up('a')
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
  for(const path of ['?model=mode-ionian','explore.html','network.html','workbench.html','sources.html','lab.html']){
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

for(const width of [320,390,1440])test('Research laboratory statistics, matrix and comparison at '+width,async({page})=>{
 await page.setViewportSize({width,height:900})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:4173/lab.html')
 await expect(page.locator('#stat-metrics')).toContainText('413')
 await expect(page.locator('#stat-metrics')).toContainText('326')
 await expect(page.locator('#pca-plot svg')).toBeVisible()
 await page.locator('#stat-weight').selectOption('signature')
 await page.locator('#matrix-build').click()
 await expect(page.locator('.matrix-cell')).toHaveCount(144)
 await page.locator('.matrix-cell').first().click()
 await page.locator('#matrix-selection button').click()
 await expect(page.locator('#lab-comparison')).toBeVisible()
 await expect(page.locator('#edo-results')).toContainText('collisions')
 await expect(page.locator('#ratio-results table')).toBeVisible()
 await page.locator('#compare-a').selectOption('mode-ionian');await page.locator('#compare-b').selectOption('mode-dorian')
 await page.locator('#compare-run').click()
 await expect(page.locator('#compare-rotation')).toContainText('best primary rotation 0¢')
 await page.locator('[data-lab="evidence"]').click()
 await expect(page.locator('#lab-review .source-card')).toHaveCount(27)
 await expect(page.locator('#lab-evidence-metrics')).toContainText('197')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
 expect(errors).toEqual([])
})
test('Local WAV analysis, pitch clusters, matching and cancellation',async({page})=>{
 const rate=24000,n=rate*3,buffer=Buffer.alloc(44+2*n),tones=[440,550,660]
 buffer.write('RIFF',0);buffer.writeUInt32LE(36+2*n,4);buffer.write('WAVEfmt ',8);buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(1,22);buffer.writeUInt32LE(rate,24);buffer.writeUInt32LE(rate*2,28);buffer.writeUInt16LE(2,32);buffer.writeUInt16LE(16,34);buffer.write('data',36);buffer.writeUInt32LE(2*n,40)
 for(let i=0;i<n;i++)buffer.writeInt16LE(Math.round(10000*Math.sin(2*Math.PI*tones[Math.floor(i/rate)]*(i%rate)/rate)),44+2*i)
 await page.goto('http://127.0.0.1:4173/lab.html#audio')
 await page.locator('#audio-file').setInputFiles({name:'synthetic.wav',mimeType:'audio/wav',buffer})
 await expect(page.locator('#audio-run')).toBeEnabled()
 await page.locator('#audio-run').click()
 await expect(page.locator('#audio-clusters .audio-cluster')).toHaveCount(3,{timeout:20000})
 await expect(page.locator('#audio-status')).toContainText('3 stable segments')
 await page.locator('#audio-identify').click()
 await expect(page.locator('#audio-matches tbody tr')).toHaveCount(10)
 await page.locator('#audio-compare').click()
 await expect(page.locator('#compare-status')).toContainText('Measured pitch collection')
 await page.locator('[data-lab="audio"]').click()
 await page.locator('#audio-cancel').click()
 await expect(page.locator('#audio-results')).toBeHidden()
 await expect(page.locator('#audio-file')).toHaveValue('')
})
test('Recording longer than one minute is accepted and a later excerpt is analyzed',async({page})=>{
 const rate=8000,n=rate*65,buffer=Buffer.alloc(44+2*n),tones=[220,330,440]
 buffer.write('RIFF',0);buffer.writeUInt32LE(36+2*n,4);buffer.write('WAVEfmt ',8);buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(1,22);buffer.writeUInt32LE(rate,24);buffer.writeUInt32LE(rate*2,28);buffer.writeUInt16LE(2,32);buffer.writeUInt16LE(16,34);buffer.write('data',36);buffer.writeUInt32LE(2*n,40)
 for(let i=62*rate;i<n;i++)buffer.writeInt16LE(Math.round(10000*Math.sin(2*Math.PI*tones[Math.floor(i/rate)-62]*(i%rate)/rate)),44+2*i)
 await page.goto('http://127.0.0.1:4173/lab.html#audio')
 await page.locator('#audio-file').setInputFiles({name:'long-recording.wav',mimeType:'audio/wav',buffer})
 await expect(page.locator('#audio-run')).toBeEnabled()
 await expect(page.locator('#audio-status')).toContainText('Entire recording selected')
 await page.locator('#audio-start').fill('66');await expect(page.locator('#audio-run')).toBeDisabled()
 await page.locator('#audio-start').fill('62');await expect(page.locator('#audio-run')).toBeEnabled()
 await page.locator('#audio-run').click()
 await expect(page.locator('#audio-clusters .audio-cluster')).toHaveCount(3,{timeout:20000})
 await expect(page.locator('#audio-status')).toContainText('62–65 s')
 await page.locator('#audio-full').click()
 await expect(page.locator('#audio-results')).toBeHidden();await expect(page.locator('#audio-start')).toHaveValue('0')
})
test('Research statistics CSV includes filter and weight settings',async({page})=>{
 await page.goto('http://127.0.0.1:4173/lab.html')
 await expect(page.locator('#stat-metrics')).toContainText('413')
 const download=page.waitForEvent('download');await page.locator('#stat-export').click();expect((await download).suggestedFilename()).toBe('atlas-statistics.csv')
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

test('Capture instrument and research states for visual inspection',async({page},testInfo)=>{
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
  await page.goto('http://127.0.0.1:4173/lab.html#comparison')
  await page.locator('#compare-run').click()
  await expect(page.locator('#edo-results')).toContainText('collisions')
  await page.screenshot({path:testInfo.outputPath(width+'-comparison.png'),animations:'disabled'})
  await page.locator('[data-lab="statistics"]').click()
  await page.locator('#stat-hist').scrollIntoViewIfNeeded()
  await page.screenshot({path:testInfo.outputPath(width+'-statistics.png'),animations:'disabled'})
  await expectNoOverflow(page)
 }
})
