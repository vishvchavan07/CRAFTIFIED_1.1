// Optional Chrome smoke test. With Playwright Core on the module path and the
// local server running, use node tests/motion-smoke.cjs [port].
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const base=new URL('http://127.0.0.1:'+Number(process.argv[2] || 5000)+'/').href;
 const browser=await chromium.launch({channel:'chrome'});
 try {
 for(const width of [375,1360,320]){
 const p=await browser.newPage({viewport:{width,height:810},reducedMotion:width===320?'reduce':'no-preference'});
 p.setDefaultTimeout(8000);await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());

 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 p.on('console',m=>{if(m.type()==='warning' && m.text().includes('unavailable'))errors.push(m.text())});
 const el=s=>p.locator(s).first();
 const click=s=>el(s).click();
 async function check(name){
    await p.waitForTimeout(450);
    const x=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.equal(x,0,name+' overflow at '+width+'px');
 }
 await p.goto(base);
 await click('[data-view=map]');
 await el('.paper-city').waitFor();
 assert.equal(await p.locator('.district-road a').count(),11);
 if(width===320)assert.equal(await p.locator('.paper-flight,.cf-ink-pet').count(),0);
 for(const mode of ['snow','colour','lamps']){
   await el('.district-controls select').selectOption(mode);
   assert.equal(await p.locator('.district-sky em').count(),18);
 }
 await click('.district-controls button:last-child');
 await p.waitForFunction(()=>document.querySelector('.district-road').scrollLeft>0);
 assert(await el('.district-road').evaluate(el=>el.scrollLeft>0));
 await check('city');
 await click('[data-cf-pet]:visible');
 await click('#homeListings .cf-heart');
 assert.equal(await el('#homeListings .cf-heart').getAttribute('aria-pressed'),'true');
 await click('#homeListings .cf-card a');
 await el('.cf-inspect').waitFor();
 assert.equal(await el('figure .cf-heart').getAttribute('aria-pressed'),'true');
 await click('.cf-inspect');
 await click('.cf-viewer footer button:nth-child(2)');
 assert(await el('.cf-viewer .magnified').isVisible());
 await check('viewer');
 await p.keyboard.press('Escape');
 await p.goto(base+'marketplace.html');
 await click('.cf-shelf summary');
 assert.equal(await p.locator('.cf-filmstrip').count(),2);
 await check('shelf');
 await click('.cf-shelf summary');
 await click('.cf-category[data-category=art]');
 await click('.cf-bookmark');
 await check('filter');
 await el('#mktSearchInput').fill('zzzznomatch');
 await el('#marketplaceCards .cf-empty').waitFor();
 await click('#mktResetBtn');
 await click('.cf-shelf summary');
 await click('.cf-shelf>a');
 await p.waitForURL(/category=art/);
 assert.equal(await el('.cf-bookmark').textContent(),'Remove saved search');
 await click('.cf-bookmark');
 await p.goto(base+'profiles.html');
 await click('.mk-card .mk-open');
 await p.waitForTimeout(500);
 assert.equal(await p.locator('.cf-peek,.pet-reaction').count(),0);
 await check('maker');
 await p.keyboard.press('Escape');
 await click('[data-cf-pet]:visible');
 await click('.mk-card .mk-open');
 await p.waitForTimeout(450);
 assert.equal(await p.locator('.cf-peek').count(),width===320?0:1);
 await p.keyboard.press('Escape');
 await p.waitForURL(url=>!url.searchParams.has('maker'));await p.waitForLoadState();
 await p.goto(base);
 await click('[data-cf-theme]:visible');
 await p.waitForTimeout(750);
 assert.equal(await p.locator('html').getAttribute('data-cf-mode'),'dark');
 await check('night');
 console.log('PASS',width,errors);assert.deepEqual(errors,[]);
 await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})
