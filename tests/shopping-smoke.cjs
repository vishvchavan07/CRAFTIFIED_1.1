const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||5000)+'/';
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const width of [375,1280,320]){
 const p=await browser.newPage({viewport:{width,height:810},reducedMotion:width===320?'reduce':'no-preference'});
 p.setDefaultTimeout(6000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await p.goto(base);
 await p.locator('.shop-actions').first().waitFor();
 await p.goto(base+'marketplace.html');
 await p.locator('#marketplaceCards .shop-actions button').first().click();
 await p.locator('.shop-reader[open] [data-compare]').click();
 await p.locator('#marketplaceCards [data-compare]').nth(1).click();
 await p.locator('.compare-tray .cf-primary').click();
 assert.equal(await p.locator('.shop-reader[open] article').count(),2);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.keyboard.press('Escape');
 await p.locator('#marketplaceCards [data-compare]').nth(2).click();
 await p.locator('.compare-tray .cf-primary').click();
 const columns=p.locator('.shop-columns');
 await columns.locator('article').first().hover();
 assert(await columns.evaluate(e=>Math.abs(e.children[0].offsetHeight-e.children[1].offsetHeight)<2));
 assert(await columns.evaluate(e=>e.children[1].getBoundingClientRect().right<=e.getBoundingClientRect().right+1));
 if(width<761){
   await p.locator('.shop-pair').click();
   await p.waitForFunction(()=>document.querySelector('.shop-columns').scrollLeft>10);
 }
 await p.keyboard.press('Escape');
 await p.locator('.compare-tray button').last().click();
 await p.locator('.cf-filters summary').click();
 await p.locator('.shop-histogram button:enabled').first().click();
 assert.notEqual(await p.locator('#mktPriceMax').inputValue(),'');
 for(const [name,cost,day] of [['College Blazer',447,4],['Lab Coat',297,22]]){
 await p.goto(base+'listing.html?id='+encodeURIComponent(name));
 await p.locator('.rent-estimate summary').click();
 await p.locator('.rent-estimate input[type=number]').fill('3');
 await p.locator('.rent-estimate input[type=date]').fill('2027-01-01');
 const value=await p.locator('.rent-estimate output').textContent();
 assert(value.includes('₹'+cost)&&value.includes(day+' Jan'),value);
 assert(await p.locator('.cf-contact').isVisible());
 }
 await p.context().setOffline(true);
 await p.locator('.connection-note').filter({hasText:'Offline'}).waitFor();
 await p.context().setOffline(false);
 await p.locator('.connection-note').filter({hasText:'Back online'}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('Shopping passed',width);await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
