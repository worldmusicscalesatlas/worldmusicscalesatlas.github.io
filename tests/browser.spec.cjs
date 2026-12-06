const { test, expect } = require('@playwright/test');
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
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.goto('http://127.0.0.1:4173/?model=mode-ionian&comparison=AR-02');
  await page.locator('#quant-analysis summary').click();
  await expect(page.locator('#analysis-content')).toContainText('14.29¢');
  await expect(page.locator('#analysis-content')).toContainText('55.56%');
  await expect(page.locator('.deviation-row')).toHaveCount(7);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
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
   expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
   await expect(button.locator('svg')).toBeVisible();
   await expect(page.locator('#earth')).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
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
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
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

test('Audio studio supports explicit audition, paired playback and stopping',async({page})=>{
 await page.setViewportSize({width:1440,height:900})
 const errors=[];page.on('pageerror',error=>errors.push(error.message))
 await page.goto('http://127.0.0.1:4173/?model=mode-ionian&comparison=AR-02')
 const segment=page.locator('[data-layer="0"][data-degree="0"]')
 await segment.focus()
 await expect(page.locator('#audio-now')).toBeHidden()
 await page.locator('#audio-studio summary').click()
 await page.locator('#audio-volume').fill('0')
 await page.locator('#audio-tempo').fill('40')
 await segment.press('Enter')
 await expect(page.locator('#audio-now')).toContainText('261.63 Hz')
 await expect(segment).toHaveClass(/sounding-degree/)
 await page.locator('#audio-stop').click()
 await expect(page.locator('#audio-now')).toBeHidden()
 await expect(page.locator('.sounding-degree')).toHaveCount(0)
 await page.locator('#audio-pair').selectOption('together')
 await page.locator('#audio-both').click()
 await expect(page.locator('#audio-now')).toContainText('Comparison')
 await expect(page.locator('.sounding-degree')).toHaveCount(2)
 await page.locator('#panels .interactive-wheel').press('ArrowRight')
 await expect(page.locator('#audio-now')).toBeHidden()
 await expect(page.locator('.sounding-degree')).toHaveCount(0)
 await page.goto('http://127.0.0.1:4173/?model=CN-01&comparison=GR-A01')
 await page.locator('#audio-studio summary').click()
 await expect(page.locator('#audio-pair option[value="together"]')).toHaveJSProperty('disabled',true)
 await expect(page.locator('#audio-pair')).toHaveValue('sequential')
 await page.locator('#audio-volume').fill('0')
 await page.locator('#audio-tempo').fill('40')
 const endpoint=page.locator('[data-endpoint-layer="1"]')
 await endpoint.press('Enter')
 await expect(page.locator('#audio-now')).toContainText('Endpoint')
 await expect(endpoint).toHaveClass(/sounding-degree/)
 await page.locator('#audio-stop').click()
 expect(errors).toEqual([])
})
test.describe('Touch audio controls',()=>{
 test.use({hasTouch:true,viewport:{width:390,height:844}})
 test('Tap a wheel segment and use the audio controls without horizontal overflow',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message))
  await page.goto('http://127.0.0.1:4173/?model=mode-ionian&comparison=AR-02')
  await page.locator('#audio-studio summary').tap()
  await page.locator('#audio-volume').fill('0')
  await page.locator('#audio-tempo').fill('40')
  const arc=page.locator('[data-layer="0"][data-degree="0"] path').first()
  await arc.scrollIntoViewIfNeeded()
  const p=await arc.evaluate(el=>{const point=el.getPointAtLength(el.getTotalLength()/2);const pos=new DOMPoint(point.x,point.y).matrixTransform(el.getScreenCTM());return {x:pos.x,y:pos.y}})
  await page.touchscreen.tap(p.x,p.y)
  await expect(page.locator('#audio-now')).toContainText('261.63 Hz')
  await expect(page.locator('[data-layer="0"][data-degree="0"]')).toHaveClass(/sounding-degree/)
  await page.locator('#audio-stop').tap()
  await expect(page.locator('#audio-now')).toBeHidden()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
  expect(errors).toEqual([])
 })
})
test('Audio settings fit a small phone',async({page})=>{
 await page.setViewportSize({width:320,height:640})
 await page.goto('http://127.0.0.1:4173/?model=mode-ionian&comparison=AR-02')
 await page.locator('#audio-studio summary').click()
 await expect(page.locator('#audio-instrument,#audio-direction,#audio-drone,#audio-loop')).toHaveCount(0)
 await expect(page.locator('#audio-tempo')).toBeVisible()
 await expect(page.locator('#audio-volume')).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
})

for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:320,height:640}]){
 test('Scale network is navigable and responsive '+viewport.width,async({page})=>{
  await page.setViewportSize(viewport)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:4173/')
  await page.locator('.atlas-research-actions').getByRole('link',{name:'Network'}).click()
  await expect(page.locator('#network-workspace')).toBeVisible()
  await expect(page.locator('#network-anchor')).toHaveValue('mode-ionian')
  await expect(page.locator('.network-node').first()).toBeVisible()
  await expect(page.locator('.network-neighbor').first()).toBeVisible()
  await page.locator('.network-neighbor button').first().click()
  await expect(page.locator('#network-selection')).toContainText('Selected comparison')
  await expect(page.locator('#network-selection a').last()).toHaveAttribute('href',/comparison=/)
  await page.locator('#network-threshold').fill('0')
  await expect(page.locator('#network-threshold-value')).toHaveText('0¢')
  await page.locator('#network-color').selectOption('cluster')
  await page.locator('#network-search').fill('Abu Ata')
  await page.locator('#network-anchor').selectOption('IR-MT-04')
  await expect(page.locator('#network-summary')).toContainText('Abu Ata')
  await expect(page.locator('#network-clusters .cluster-row').first()).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
  expect(errors).toEqual([])
 })
}
test('Network audio uses fixed piano playback and can stop',async({page})=>{
 await page.goto('http://127.0.0.1:4173/network.html')
 const listen=page.locator('.network-listen')
 await listen.click()
 await expect(listen).toHaveText('■ Stop')
 await listen.click()
 await expect(listen).toHaveText('▶ Listen')
})
