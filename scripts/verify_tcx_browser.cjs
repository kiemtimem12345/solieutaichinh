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
await page.locator('#stockSymbol').selectOption('TCX');
await page.locator('#stockProfileTabFinance').click();
await page.locator('#stockReportBasis').selectOption('separate');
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
 await check(/^Tổng cộng tài sản$/i,96974062.769232);
 await page.locator('[data-statement="cashflow"]').click();
 await page.locator('#stockCashflowBasis').selectOption('quarter');
 const labels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/];
 for(const [i,n] of [3768085.085711,-37397.053600,-5633153.530521].entries())await check(labels[i],n);
 const code62=/^Mã 62: Thu thanh lý tài sản$/;
 const code71=/^Mã 71 theo BCTC \(gồm quyền chuyển đổi nếu có\)$/;
 assert.equal(await cell(code62,'Q3/2026'),'—');
 assert.equal(await cell(code71,'Q3/2026'),'—');
 assert.equal(await cell(code71,'Q2/2026'),'—');
 for(const [label,n] of [[/^Chi đầu tư công cụ nợ$/,-3291000],[/^Thu hồi đầu tư công cụ nợ$/,3256239.488289],[/^Thu từ đi vay$/,19465416.880491],[/^Trả nợ gốc vay$/,-25094172.967405]]) await check(label,n);

 await page.locator('#stockCashflowBasis').selectOption('ytd');
 for(const [i,n] of [-10529105.661173,141487.840021,11531579.346989].entries())await check(labels[i],n);
 await check(code62,49325.892632);
 await check(code71,8319.97);
 await check(/^Thu từ đi vay$/,89750007.893832);
 await check(/^Trả nợ gốc vay$/,-77070956.768843);

 await page.locator('[data-statement="ratios"]').click();
 assert.equal(await cell(/^P\/B/i,'Q3/2026'),'2.05 lần');
 for(const [period,pb] of [['Q4/2025','2.46'],['Q1/2026','2.60'],['Q2/2026','2.69']]) assert.equal(await cell(/^P\/B/i,period),pb+' lần',period);
 for(const period of ['Q1/2025','Q2/2025','Q3/2025']) assert.equal(await cell(/^P\/B/i,period),'—',period+' prelisting');
 for(const [label,n] of [[/^ROA \(%\)$/i,7.08],[/^ROE \(%\)$/i,15.01]]){
  const raw=await cell(label,'Q3/2026');assert.match(raw,/^-?[\d,]+(?:\.\d+)?%$/);assert.ok(Math.abs(number(raw.slice(0,-1))-n)<=0.0500001,raw);
 }
}
await page.locator('#stockUnit').selectOption('million');
await page.locator('[data-statement="cashflow"]').click();
await page.locator('#stockCashflowBasis').selectOption('quarter');
for(const [period,cfo,cfi,cff] of [['Q1/2025',-3193452.873535,-12545.511663,2651425.111808],['Q2/2025',-6410656.780636,-32221.662845,7130452.858297],['Q3/2025',-10648082.781302,-24116.980395,12966115.515433],['Q4/2025',-312193.512218,-224560.699074,-1646685.503789],['Q1/2026',-5364921.379297,-19737.070706,7769753.162448],['Q2/2026',-8932269.367587,198621.964327,9394979.715062]]){
 for(const [label,v] of [[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,cfo],[/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,cfi],[/^Lưu chuyển tiền thuần từ hoạt động tài chính$/,cff]]){
  const raw=await cell(label,period);assert.notEqual(raw,'—');assert.ok(Math.abs(number(raw)-v)<=0.501,period+' '+raw);
 }
}
await page.screenshot({path:'tcx-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('TCX browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'tcx-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
