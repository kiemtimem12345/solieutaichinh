const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
try {
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('https://**/*',async route=>{
 if(route.request().url().includes('chart.js@4.4.8')) return route.fulfill({path:require('node:path').join(require('node:path').dirname(require.resolve('chart.js')),'chart.umd.js'),contentType:'application/javascript'});
 return route.abort();
});
await page.goto('http://127.0.0.1:8765/#co-phieu',{waitUntil:'domcontentloaded'});
await page.locator('#stockSymbol').selectOption('BSR');
await page.locator('#stockProfileTabFinance').click();
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026')&&document.querySelector('#stockStatementHead')?.textContent.includes('Q1/2025'));
await page.locator('#stockUnit').selectOption('billion');
const cell=async(label,period)=>{
 const headers=await page.locator('#stockStatementHead th').allTextContents();
 const col=headers.findIndex(h=>h.includes(period));assert(col>0,period);
 const row=page.locator('#stockTableBody tr').filter({has:page.locator('td.statement-row-label',{hasText:label})}).first();
 return (await row.locator('td').nth(col).innerText()).trim();
};
const number=s=>Number(s.replace(/,/g,''));
for(const [unit,scale,tol] of [['billion',1000,0.051],['million',1,0.501]]){
 await page.locator('#stockUnit').selectOption(unit);
 const check=async(label,expected)=>{const raw=await cell(label,'Q3/2026');assert.notEqual(raw,'—');assert.ok(Math.abs(number(raw)-expected/scale)<=tol,label+': '+raw);};
 await page.locator('[data-statement="balance"]').click();
 await check(/^Tổng cộng tài sản$/i,120134552.198919);
 await page.locator('[data-statement="income"]').click();
 await check(/^Doanh thu thuần$/i,59580609.291673);
 await check(/^Lợi nhuận gộp$/i,9650673.180648);
 await check(/^Lợi nhuận trước thuế$/i,10072109.389517);
 await check(/^Lợi nhuận sau thuế$/i,8969000.827855);
 await page.locator('[data-statement="cashflow"]').click();
 await page.locator('#stockCashflowBasis').selectOption('quarter');
 const labels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/];
 for(const [i,n] of [7689621.149975,-11853118.151190,-745585.486801].entries())await check(labels[i],n);
 await check(/^Ảnh hưởng thay đổi tỷ giá ngoại tệ$/i,7817.444560);
 await check(/^Tiền vay ròng \(thu trừ trả nợ gốc\)$/i,758706.846299);
 await check(/^Tiền và tương đương tiền cuối kỳ$/i,1758391.620908);
 await page.locator('#stockCashflowBasis').selectOption('ytd');
 for(const [i,n] of [14483236.201860,-21844847.497191,1516553.704670].entries())await check(labels[i],n);
 await check(/^Tiền vay ròng \(thu trừ trả nợ gốc\)$/i,3020846.037770);
 await page.locator('[data-statement="ratios"]').click();
 for(const [label,n] of [[/^ROA \(%\)$/i,31.79],[/^ROE \(%\)$/i,45.39]]){
  const raw=await cell(label,'Q3/2026');assert.match(raw,/^-?[\d,]+(?:\.\d+)?%$/);assert.ok(Math.abs(number(raw.slice(0,-1))-n)<=0.0500001,raw);
 }
}
for(const [unit,scale,tol] of [['billion',1000,0.051],['million',1,0.501]]){
 await page.locator('#stockUnit').selectOption(unit);
 await page.locator('[data-statement="cashflow"]').click();
 const labels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/,/^Ảnh hưởng thay đổi tỷ giá ngoại tệ$/i,/^Tiền và tương đương tiền cuối kỳ$/i];
 const q1=[-597729.675727,-3262905.004551,2893539.191471,-23809.104811,6634918.174981];
 const q2=[7428806.015087,-6729096.141460,-631403.482820,-43567.901424,6659656.664364];
 const h1=[6831076.339360,-9992001.146011,2262135.708651,-67377.006235,6659656.664364];
 for(const [basis,period,values] of [['quarter','Q1/2026',q1],['quarter','Q2/2026',q2],['ytd','Q2/2026',h1]]){
  await page.locator('#stockCashflowBasis').selectOption(basis);
  const netExpected=period==='Q1/2026'?2893539.191471:basis==='ytd'?2262135.708651:-631403.482820;
  const netRaw=await cell(/^Tiền vay ròng \(thu trừ trả nợ gốc\)$/i,period);
  assert.notEqual(netRaw,'—');
  assert.ok(Math.abs(number(netRaw)-netExpected/scale)<=tol,netRaw);
  for(const [i,expected] of values.entries()){
   const raw=await cell(labels[i],period);
   assert.notEqual(raw,'—',period+' '+basis+' '+labels[i]);
   assert.ok(Math.abs(number(raw)-expected/scale)<=tol,period+' '+basis+' '+labels[i]+': '+raw);
  }
 }
}
console.log('BSR original Q1/Q2 cash and FX in both units passed; Q3 reviewed H1 basis retained');
await page.locator('[data-statement="ratios"]').click();
for(const [period,pb] of [['Q1/2025','1.05'],['Q2/2025','0.98'],['Q3/2025','1.41'],['Q4/2025','1.33'],['Q1/2026','2.01'],['Q2/2026','1.63'],['Q3/2026','1.88']]) assert.equal(await cell(/^P\/B/i,period),pb+' lần',period);
for(const [label,n] of [[/^ROA \(%\)$/i,28.13],[/^ROE \(%\)$/i,41.70]]){
 const raw=await cell(label,'Q2/2026');assert.match(raw,/^-?[\d,]+(?:\.\d+)?%$/);assert.ok(Math.abs(number(raw.slice(0,-1))-n)<=0.0500001,raw);
}
console.log('PASS all seven BSR valuations and corrected Q2 adjacent-quarter ROA/ROE');

await page.locator('#stockReportBasis').selectOption('separate');
await page.waitForFunction(()=>!document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.screenshot({path:'bsr-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('BSR browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'bsr-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
