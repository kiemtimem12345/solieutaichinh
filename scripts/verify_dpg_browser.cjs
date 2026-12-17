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
await page.locator('#stockSymbol').selectOption('DPG');
await page.waitForFunction(()=>document.querySelector('#stockStatementHead')?.textContent.includes('Q3/2026')&&document.querySelector('#stockStatementHead')?.textContent.includes('Q1/2025'));
await page.locator('#stockUnit').selectOption('billion');
const cell=async(label,period)=>{
 const headers=await page.locator('#stockStatementHead th').allTextContents();
 const col=headers.findIndex(h=>h.includes(period));assert(col>0,period);
 const row=page.locator('#stockTableBody tr').filter({has:page.locator('td.statement-row-label',{hasText:label})}).first();
 return (await row.locator('td').nth(col).innerText()).trim();
};
await page.locator('[data-statement="balance"]').click();
assert.equal(await cell(/^Tổng cộng tài sản$/i,'Q3/2026'),'11,108.3');
await page.locator('[data-statement="income"]').click();
assert.equal(await cell(/^Giá vốn hàng bán$/,'Q3/2026'),'-1,673');
await page.locator('[data-statement="cashflow"]').click();
await page.locator('#stockCashflowBasis').selectOption('quarter');
const labels=[/^Lưu chuyển tiền thuần từ hoạt động kinh doanh$/,/^Lưu chuyển tiền thuần từ hoạt động đầu tư$/,/^Lưu chuyển tiền thuần từ hoạt động tài chính$/];
for(const label of labels)assert.match(await cell(label,'Q2/2026'),/^[-—–]$/);
assert.equal(await cell(labels[0],'Q3/2026'),'318.4');
assert.equal(await cell(labels[1],'Q3/2026'),'-1,384.1');
assert.equal(await cell(labels[2],'Q3/2026'),'776.8');
const heads=await page.locator('#stockStatementHead th').allTextContents();
const cashRow=page.locator('#stockTableBody tr').filter({has:page.locator('td.statement-row-label',{hasText:labels[0]})}).first();
const q3title=await cashRow.locator('td').nth(heads.findIndex(h=>h.includes('Q3/2026'))).getAttribute('title');
assert.match(q3title,/H1 soát xét/);
const q2title=await cashRow.locator('td').nth(heads.findIndex(h=>h.includes('Q2/2026'))).getAttribute('title');
assert.match(q2title,/Chưa xác minh/);
await page.screenshot({path:'dpg-quarter-browser.png',fullPage:true});
await page.locator('#stockCashflowBasis').selectOption('ytd');
assert.equal(await cell(labels[0],'Q2/2026'),'100');
assert.equal(await cell(labels[0],'Q3/2026'),'194.1');
const reviewed=[
 [/^CFO — 6T soát xét$/,-124238.063733],
 [/^CFI — 6T soát xét$/,-1242516.188940],
 [/^CFF — 6T soát xét$/,1547622.118511],
 [/^Chi đầu tư TSCĐ — 6T soát xét$/,-902692.657518],
 [/^Cổ tức đã trả — 6T soát xét$/,-59235.900000],
 [/^Tiền đầu năm — 6T soát xét$/,711746.980692],
 [/^Lưu chuyển tiền thuần — 6T soát xét$/,180867.865838],
 [/^Ảnh hưởng tỷ giá — 6T soát xét$/,0],
 [/^Tiền cuối kỳ — 6T soát xét$/,892614.846530]
];
for(const [unit,scale,tol] of [['billion',1000,0.051],['million',1,0.501]]){
 await page.locator('#stockUnit').selectOption(unit);
 for(const [label,n] of reviewed){
  const raw=await cell(label,'Q2/2026');assert.notEqual(raw,'—',String(label));
  assert.ok(Math.abs(Number(raw.replace(/,/g,''))-n/scale)<=tol,String(label)+': '+raw);
  assert.equal(await cell(label,'Q3/2026'),'—');
 }
}
await page.locator('#stockUnit').selectOption('billion');
await page.locator('#stockCashflowBasis').selectOption('quarter');
assert.equal(await page.locator('#stockTableBody td.statement-row-label').filter({hasText:/^CFO — 6T soát xét$/}).count(),0);
for(const label of labels)assert.match(await cell(label,'Q2/2026'),/^[-—–]$/);
const standardRows={
 balance:[['Tài sản ngắn hạn',5102041.846461],['Tài sản dài hạn',4611081.957002],
 ['Tổng tài sản',9713123.803463],['Tiền và tương đương tiền',892614.846530],
 ['Nợ ngắn hạn',4031942.215997],['Nợ dài hạn',2011154.775886],
 ['Tổng nợ phải trả',6043096.991883],['Vốn chủ sở hữu',3670026.811580]],
 income:[['Doanh thu',2355404.979032],['Lợi nhuận trước thuế',251811.251548],['Lợi nhuận sau thuế',227086.169192],
 ['LNST cổ đông mẹ',175708.102144],['LNST cổ đông không kiểm soát',51378.067048],
 ['EPS cơ bản (đồng/cp)',1549,true],['EPS suy giảm (đồng/cp)',1549,true]]
};
for(const [tab,entries] of Object.entries(standardRows)){
 await page.locator('[data-statement="'+tab+'"]').click();
 for(const [unit,scale,tol] of [['billion',1000,0.051],['million',1,0.501]]){
  await page.locator('#stockUnit').selectOption(unit);
  for(const [label,n,isEPS] of entries){
   const full=label+(tab==='income'?' — 6T soát xét':' — soát xét');
   const matcher=new RegExp('^'+full.replace(/[.*+?^${}()|[\]\\]/g,'\\await page.locator('[data-statement="ratios"]').click();')+'
assert.match(await cell(/^ROA/,'Q3/2026'),/^4(?:[.,]0)?%?$/);
assert.match(await cell(/^ROE/,'Q3/2026'),/11[.,]3/);
assert.deepEqual(errors,[]);
console.log('DPG browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'dpg-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
);
   const raw=await cell(matcher,'Q2/2026');
   assert.notEqual(raw,'—',full);
   assert.ok(Math.abs(Number(raw.replace(/,/g,''))-n/(isEPS?1:scale))<=tol,full+': '+raw);
   assert.equal(await cell(matcher,'Q3/2026'),'—');
  }
 }
}
await page.locator('#stockUnit').selectOption('billion');
await page.locator('[data-statement="ratios"]').click();
assert.match(await cell(/^ROA/,'Q3/2026'),/^4(?:[.,]0)?%?$/);
assert.match(await cell(/^ROE/,'Q3/2026'),/11[.,]3/);
assert.deepEqual(errors,[]);
console.log('DPG browser acceptance checks passed');
}catch(e){
 console.error('DOM headers:',await page.locator('#stockStatementHead').innerText().catch(()=>''));
 console.error('DOM row labels:',await page.locator('#stockTableBody td.statement-row-label').allTextContents().catch(()=>[]));
 await page.screenshot({path:'dpg-quarter-browser.png',fullPage:true}).catch(()=>{});
 throw e;
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
