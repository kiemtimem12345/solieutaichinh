const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try {
 const p=await browser.newPage({viewport:{width:1280,height:850}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('http://local/**',r=>r.fulfill({path:'.'+new URL(r.request().url()).pathname}));
 for(const file of fs.readdirSync('data/ohlcv')){
  const symbol=file.split('.')[0],doc=JSON.parse(fs.readFileSync('data/ohlcv/'+file));
  await p.goto('http://local/assets/technical.html?symbol='+symbol);
  await p.waitForSelector('#plot rect',{timeout:3500});
  assert.equal(await p.evaluate(day=>bars.find(b=>b.date===day)?.close,doc.bars.at(-1).date),doc.bars.at(-1).close);
  assert.equal(await p.locator('#ticker').innerText(),symbol);
  assert(!await p.locator('[d*=NaN]').count());
  if(symbol==='MBB'){
    assert(await p.evaluate(()=>['m','long','upper','lower','mac','sig','rsi'].every(k=>Number.isFinite(indicators()[k].at(-1)))));
    console.log(await p.locator('#note').textContent(),await p.locator('#market').innerText());
    await p.click('button#style');await p.getByText('5 ngày',{exact:true}).click();
    assert.equal(await p.evaluate(()=>frame.b.length),5);
    assert(await p.evaluate(()=>{bars.at(-1).volume=null;draw();return indicators().v.at(-1)===null&&indicators().cmf.at(-1)===null}));
  }
 }
 assert.equal(fs.readdirSync('data/ohlcv').length,32);assert.deepEqual(errors,[]);console.log('Browser PASS');
 } finally {await browser.close()}
})()
