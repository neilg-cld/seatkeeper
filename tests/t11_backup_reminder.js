const { load } = require('./harness');
const { makeData } = require('./print_lib');
const assert = require('assert'); let pass=0; const ok=(c,m)=>{assert.ok(c,m);pass++;};
const eq=(a,b,m)=>{assert.deepStrictEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)),m);pass++;};
const day = n => new Date(Date.now()+n*864e5).toISOString().slice(0,10);
const mk = (store, persist)=>{ const t = load('../index.html', { beforeParse(win){ win.localStorage.setItem('sk:data', JSON.stringify(makeData({club:'Rovers United'}))); Object.entries(store||{}).forEach(([k,v])=>win.localStorage.setItem(k,v)); if(persist) win.navigator.storage = { persist }; } }); return t.w; };
(async()=>{
  let called = 0; let w = mk({}, ()=>{ called++; return Promise.resolve(true); }); await new Promise(r=>setTimeout(r,50));
  ok(called >= 1, 'asks the browser to persist storage');
  eq(w.localStorage.getItem('sk:backupMark'), day(0), 'first use starts the clock today'); eq(w.backupDue(), false, 'not due on day one');
  ok(w.document.getElementById('backupAlert').innerHTML === '', 'no banner on day one');
  // 14+ days, local only -> banner
  w = mk({'sk:backupMark':day(-15)}); await new Promise(r=>setTimeout(r,50)); w.render();
  ok(/Back up your data/.test(w.document.getElementById('backupAlert').textContent) && /15 days/.test(w.document.getElementById('backupAlert').textContent), 'banner after 14+ days');
  eq(w.backupDue(), true);
  // 13 days -> none
  w = mk({'sk:backupMark':day(-13)}); await new Promise(r=>setTimeout(r,50)); eq(w.backupDue(), false, '13 days: not yet');
  // cloud sync on -> never
  w = mk({'sk:backupMark':day(-60),'sk:ghToken':'t','sk:gistId':'g'}); await new Promise(r=>setTimeout(r,50)); eq(w.backupDue(), false, 'not shown with Cloud sync');
  // no data at all -> never
  w = mk({'sk:backupMark':day(-60)}); w.eval('FIXTURES=[]; assignments={}'); eq(w.backupDue(), false, 'nothing to lose, no nag');
  // snooze: hides now, returns after a week
  w = mk({'sk:backupMark':day(-20)}); await new Promise(r=>setTimeout(r,50)); w.render(); ok(w.backupDue());
  w.snoozeBackupAlert(); eq(w.document.getElementById('backupAlert').innerHTML, '', 'snoozed'); eq(w.backupDue(), false);
  eq(w.localStorage.getItem('sk:backupMark'), day(-7), 'due again in 7 days'); 
  // export resets and hides it
  w = mk({'sk:backupMark':day(-30)}); await new Promise(r=>setTimeout(r,50)); w.render(); ok(w.backupDue());
  w.URL.createObjectURL = ()=>'blob:x'; w.URL.revokeObjectURL = ()=>{}; w.HTMLAnchorElement.prototype.click = function(){};
  w.exportBackup(); eq(w.localStorage.getItem('sk:backupMark'), day(0)); eq(w.document.getElementById('backupAlert').innerHTML, '', 'export clears the banner');
  // the mark never travels
  ok(!/backupMark/.test(JSON.stringify(w.buildPayload())) && !JSON.stringify(w.buildPayload()).includes(day(0).slice(0,0)+'sk:'), 'device-only value not in the payload');
  eq(JSON.parse(JSON.stringify({v:require('fs').readFileSync('../index.html','utf8').match(/CHANGELOG = \[\s*\{version:'([\d.]+)'/)[1]})), {v:'2.4.0'}, 'version 2.4.0');
  console.log('PASS', pass, 'assertions');
})().catch(e=>{console.error('FAIL',e.stack||e.message);process.exit(1);});
