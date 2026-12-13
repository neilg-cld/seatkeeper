const { load } = require('./harness');
const { makeData } = require('./print_lib');
const assert = require('assert'); let pass=0; const ok=(c,m)=>{assert.ok(c,m);pass++;};
(async()=>{
  const { w } = load('../index.html', { beforeParse(win){ win.localStorage.setItem('sk:data', JSON.stringify(makeData({club:'Rovers United'}))); } });
  await new Promise(r=>setTimeout(r,50));
  w.openSettings();
  const h = w.document.getElementById('settingsModal').innerHTML;
  ok(/Exchange alert/.test(h) && /id="xaDays"/.test(h), 'alert window setting present');
  ok(!/ntfy|NTFY|Push reminder|GIST_ID|Actions/i.test(h), 'no notification setup in Settings');
  w.setExchangeWindow('9'); ok(w.eval('buildPayload().config.exchangeWindowDays')===9, 'window saved');
  ok(!/ntfy/i.test(w.document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g,'')), 'no ntfy in page');
  console.log('PASS', pass, 'assertions');
})().catch(e=>{console.error('FAIL',e.stack||e.message);process.exit(1);});
