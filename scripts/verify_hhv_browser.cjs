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
await page.locator('#stockSymbol').selectOption('HHV');
await page.locator('#stockProfileTabFinance').click();
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026')&&document.querySelector('#stockStatementHead')?.textContent.includes('Q1/2025'));
await page.locator('#stockUnit').selectOption('billion');
const cell=async(label,period)=>{
 const headers=await page.locator('#stockStatementHead th').allTextContents();
 const col=headers.findIndex(h=>h.includes(period));assert(col>0,period);
 const row=page.locator('#stockTableBody tr').filter({has:page.locator('td.statement-row-label',{hasText:label})}).first();
 return (await row.locator('td').nth(col).innerText()).trim();
};
await page.locator('[data-statement="balance"]').click();
assert.equal(await cell(/^Tổng cộng tài sản$/i,'Q3/2026'),'41,348.4');
await page.locator('[data-statement="income"]').click();
assert.equal(await cell(/^Giá vốn hàng bán$/,'Q3/2026'),'-643');
await page.locator('[data-statement="cashflow"]').click();
await page.locator('#stockCashflowBasis').selectOption('quarter');
for(const label of [/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/])assert.match(await cell(label,'Q2/2026'),/^[-—–]$/);
// CFF is independently verified from three signed B03 reports; other sections remain withheld.
assert.equal(await cell(/^Lưu chuyển tiền thuần từ hoạt động tài chính$/,'Q2/2026'),'-304.2');
const financingLabels=[/^Thu phát hành cổ phiếu, nhận vốn góp \(mã 31\)$/,/^Thu đi vay \(mã 33\)$/,/^Trả nợ gốc vay \(mã 34\)$/,/^Trả nợ gốc thuê tài chính \(mã 35\)$/];
const checkDetails=async(expected,scale,tol)=>{for(const [i,value] of expected.entries()){const raw=await cell(financingLabels[i],'Q2/2026');assert.notEqual(raw,'—');assert.ok(Math.abs(Number(raw.replace(/,/g,''))-value/scale)<=tol,raw);}};
const quarterDetail=[0,105007.465041,-405809.002831,-3353.550788],ytdDetail=[497157.03,164031.721806,-742391.176220,-5734.618858];
await checkDetails(quarterDetail,1000,0.051);

assert.equal(await cell(/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,'Q3/2026'),'187');
assert.equal(await cell(/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,'Q3/2026'),'-30.6');
assert.equal(await cell(/^Lưu chuyển tiền thuần từ hoạt động tài chính$/,'Q3/2026'),'-180.1');
await page.screenshot({path:'hhv-quarter-browser.png',fullPage:true});
await page.locator('#stockCashflowBasis').selectOption('ytd');
assert.equal(await cell(/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,'Q2/2026'),'621');
assert.equal(await cell(/^Lưu chuyển tiền thuần từ hoạt động tài chính$/,'Q2/2026'),'-86.9');
assert.match(await page.locator('#stockStatementHead').innerText(),/Soát xét 6T/);
for(const [label,n] of [[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,621.021245868],[/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,-612.012459808],[/^Tiền và tương đương tiền đầu kỳ$/,571.735568582],[/^Tiền và tương đương tiền cuối kỳ$/,493.807311370]])assert.ok(Math.abs(Number((await cell(label,'Q2/2026')).replace(/,/g,''))-n)<=0.051,String(label));
await checkDetails(ytdDetail,1000,0.051);
await page.locator('#stockUnit').selectOption('million');
await checkDetails(ytdDetail,1,0.501);
await page.locator('#stockCashflowBasis').selectOption('quarter');
await checkDetails(quarterDetail,1,0.501);
await page.locator('#stockUnit').selectOption('billion');
await page.locator('#stockCashflowBasis').selectOption('ytd');
assert.equal(await cell(/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,'Q3/2026'),'808');
await page.locator('[data-statement="ratios"]').click();
assert.match(await cell(/^ROA/,'Q3/2026'),/2[.,]1/);
assert.match(await cell(/^ROE/,'Q3/2026'),/6[.,]5/);
assert.deepEqual(errors,[]);
console.log('HHV browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'hhv-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
