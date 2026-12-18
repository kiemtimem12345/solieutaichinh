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
await page.locator('#stockSymbol').selectOption('NLG');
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
 await check(/^Tổng cộng tài sản$/i,26472353.732121);
 await page.locator('[data-statement="income"]').click();
 await check(/^Doanh thu thuần$/i,327684.860843);
 await check(/^Lợi nhuận gộp$/i,151160.292054);
 await check(/^Lợi nhuận trước thuế$/i,38412.439523);
 await check(/^Lợi nhuận sau thuế$/i,5354.259744);
 await page.locator('[data-statement="cashflow"]').click();
 await page.locator('#stockCashflowBasis').selectOption('quarter');
 const labels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/];
 for(const [i,n] of [-365093.596918,-374667.101747,807788.609853].entries())await check(labels[i],n);
 await check(/^Tiền và tương đương tiền cuối kỳ$/i,3835746.734012);
 await check(/^Vay ngân hàng ròng \(đối chiếu mã 33\/34\)$/i,-145853.723008);
 await page.locator('#stockCashflowBasis').selectOption('ytd');
 for(const [i,n] of [-1450437.208797,-1556451.201590,63462.458862].entries())await check(labels[i],n);
 await check(/^Vay ngân hàng ròng \(đối chiếu mã 33\/34\)$/i,-482101.217616);
 await page.locator('[data-statement="ratios"]').click();
 for(const [label,n] of [[/^ROA \(%\)$/i,0.08],[/^ROE \(%\)$/i,0.14]]){
  const raw=await cell(label,'Q3/2026');assert.match(raw,/^-?[\d,]+(?:\.\d+)?%$/);assert.ok(Math.abs(number(raw.slice(0,-1))-n)<=0.0500001,raw);
 }
}
await page.locator('[data-statement="ratios"]').click();
for(const [period,pb] of [['Q1/2025','1.35'],['Q2/2025','1.56'],['Q3/2025','1.58'],['Q4/2025','1.17'],['Q1/2026','1.11'],['Q2/2026','1.01'],['Q3/2026','0.83']]) assert.equal(await cell(/^P\/B/i,period),pb+' lần',period);
await page.locator('[data-statement="cashflow"]').click();
await page.locator('#stockUnit').selectOption('million');
await page.locator('#stockCashflowBasis').selectOption('quarter');
const cfo=/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/;
assert.equal(await cell(cfo,'Q2/2026'),'—','mixed-vintage Q2 CFO must not be inferred');
for(const [label,val] of [[/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,-32836.025177],[/^Lưu chuyển tiền thuần từ hoạt động tài chính$/,-625861.955809]]){
 const raw=await cell(label,'Q2/2026');assert.notEqual(raw,'—');assert.ok(Math.abs(number(raw)-val)<=0.501,raw);
}
await page.locator('#stockCashflowBasis').selectOption('ytd');
for(const [label,val] of [[cfo,-1085343.611879],[/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,-1181784.099843],[/^Lưu chuyển tiền thuần từ hoạt động tài chính$/,-744326.150991],[/^Lưu chuyển tiền thuần trong kỳ$/,-3011453.862713],[/^Tiền và tương đương tiền đầu kỳ$/,6779172.685537],[/^Tiền và tương đương tiền cuối kỳ$/,3767718.822824]]) assert.ok(Math.abs(number(await cell(label,'Q2/2026'))-val)<=0.501,label);
console.log('PASS seven P/B and Q2 reviewed H1 displayed, mixed-vintage quarter CFO withheld');

await page.locator('#stockReportBasis').selectOption('separate');
await page.waitForFunction(()=>!document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.locator('#stockReportBasis').selectOption('consolidated');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026'));
await page.screenshot({path:'nlg-quarter-browser.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('NLG browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'nlg-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
