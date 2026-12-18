const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('assets/app.js','utf8');
const nav=html.match(/<nav id="stockProfileTabs"[\s\S]*?<\/nav>/)[0];
assert.deepEqual([...nav.matchAll(/data-profile-tab="([^"]+)"/g)].map(m=>m[1]),['charts','finance','technical']);
const elements={};
const buttons=['charts','finance','technical'].map(tab=>({dataset:{profileTab:tab},classList:{toggle(){}},setAttribute(k,v){this[k]=v;}}));
for(const id of ['stockProfileCharts','financialTerminal','stockResearchPanel','stockProfileUnavailable'])elements['#'+id]={hidden:true};
elements['#stockProfileTabs']={querySelectorAll:()=>buttons};
const ctx={profileTab:'charts',advancedChart:null,$:id=>elements[id],currentTicker:()=> 'MBB',syncTechnicalFrame(){},clearActualFinancialCharts(){},renderProfile(){},drawAdvancedChart(){}};
const fn=js.slice(js.indexOf('    function profilePickTab(tab){'),js.indexOf('    function profileHome(){'));
vm.createContext(ctx);vm.runInContext(fn,ctx);
for(const tab of ['charts','finance','technical']){ctx.profilePickTab(tab);assert.equal(ctx.profileTab,tab);assert.equal(elements['#stockProfileCharts'].hidden,tab!=='charts');assert.equal(elements['#financialTerminal'].hidden,tab!=='finance');assert.equal(elements['#stockResearchPanel'].hidden,true);assert.equal(elements['#stockProfileUnavailable'].hidden,true);}
for(const tab of ['analysis','governance','documents']){ctx.profilePickTab(tab);assert.equal(ctx.profileTab,'technical');}
console.log('Three stock profile tabs PASS');
