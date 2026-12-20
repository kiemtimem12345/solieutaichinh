const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),crypto=require('node:crypto');
const html=fs.readFileSync('assets/bond-viewer.html','utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1],digest=crypto.createHash('sha256').update(script).digest('base64');
assert.ok(html.includes("script-src 'sha256-"+digest+"'"));
for(const rule of ["default-src 'none'","connect-src 'none'","form-action 'none'"])assert.ok(html.includes(rule));
assert.equal((html.match(/<script/g)||[]).length,1);
assert.doesNotMatch(script,/\b(fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|WebSocket)\b/);
const ctx=vm.createContext({URL,Intl});vm.runInContext(script,ctx);
const HEADER='date,tenor_months,yield_pct,unit,method,source_id,source_url';
const row=(date='2025-01-01',m='12',y='3.5',method='hnx_annual_spot_daily',source='hnx_test',url='https://sample.invalid/a',unit='percent_per_year')=>[date,m,y,unit,method,source,url].join(',');
const normalize=(rows)=>{ctx.input=HEADER+'\n'+rows.join('\n');return vm.runInContext('normalizeLocal(input,"2026-12-20")',ctx);};
let d=normalize([row(),row(),row('2025-01-03','24','"3,75"')]);
assert.equal(d.points.length,2);assert.equal(d.points[1].y,3.75);
assert.equal(d.tenors.includes(240),true);assert.equal(d.tenors.includes(360),false);
for(const bad of [
[row('2025-02-30')],[row('2024-12-31')],[row('2027-01-01')],[row('2025-01-01','360')],[row('2025-01-01','12','')],[row('2025-01-01','12','NaN')],[row('2025-01-01','12','350')],[row('2025-01-01','12','3.5','auction')],[row('2025-01-01','12','3.5','hnx_annual_spot_daily','x','http://example.invalid')],[row(),row('2025-01-02','12','3.7','vira_secondary_weekly')],[row(),row('2025-01-02','12','3.5','hnx_annual_spot_daily','other')],[row(),row('2025-01-02','12','3.5','hnx_annual_spot_daily','hnx_test','https://other.invalid/a')],[row(),row('2025-01-01','12','3.6')],[row()+'"']
])assert.throws(()=>normalize(bad));
ctx.dates=[0,86400000,2*86400000,20*86400000];ctx.points=[{t:0},{t:2*86400000},{t:20*86400000}];assert.equal(vm.runInContext('segments(points,dates,4).length',ctx),3);
console.log('PASS: local-only CSV parser, dates, tenors, units, source isolation, conflict rejection, gap preservation, CSP (synthetic fixtures)');
