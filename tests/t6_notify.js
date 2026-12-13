const { load } = require('./harness');
const { makeData } = require('./print_lib');
const assert = require('assert');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const eq = (a, b, m) => { assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m); pass++; };
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const data = JSON.stringify(makeData({ club:'Rovers United' }));
  const mk = (url, extra)=>load('../index.html', { url, beforeParse(win){ win.localStorage.setItem('sk:data', data); if(extra) extra(win); } }).w;
  let w = mk('https://alice.github.io/seatkeeper/');
  await sleep(40);
  eq(w.repoInfo(), { owner:'alice', repo:'seatkeeper', base:'https://github.com/alice/seatkeeper' });
  eq(mk('https://bob.github.io/').repoInfo().repo, 'bob.github.io');
  eq(mk('https://example.com/app/').repoInfo(), null);
  w.openSettings();
  let html = w.document.getElementById('settingsModal').innerHTML;
  ok(/Push reminders \(optional\)/.test(html), 'section present');
  ok(html.includes('https://github.com/alice/seatkeeper/settings/secrets/actions'), 'secrets link');
  ok(html.includes('https://github.com/alice/seatkeeper/settings/variables/actions'), 'variables link');
  ok(html.includes('https://github.com/alice/seatkeeper/actions'), 'actions link');
  ok(/NTFY_TOPIC/.test(html) && /GIST_ID/.test(html), 'secret + variable names');
  ok(/60 days/.test(html) && /UTC/.test(html) && /works like a password/.test(html), 'caveats: 60-day pause, UTC, topic = password');
  ok(/Turn on <strong>Cloud sync<\/strong>/.test(html), 'step 1');
  ok(/Generate topic/.test(html), 'no topic yet');
  ok(!/Manchester|MCFC|mancity|neilg/i.test(html), 'club-neutral');
  // step states reflect real setup
  const steps = ()=>[...w.document.querySelectorAll('.ck-step input')].map(i=>i.checked);
  eq(steps(), [false,false,false,false,false]);
  w.generateNtfyTopic();    // re-renders settings
  ok(/^seatkeeper-[a-z0-9]{20}$/.test(w.localStorage.getItem('sk:ntfyTopic')), 'topic format');
  eq(steps().slice(0,2), [false,true], 'topic step auto-ticked');
  // cloud on -> sync step ticked and gist id shown
  w.localStorage.setItem('sk:ghToken','t'); w.localStorage.setItem('sk:gistId','abc123def'); w.openSettings();
  eq(steps().slice(0,2), [true,true]);
  html = w.document.getElementById('settingsModal').innerHTML;
  ok(/<code>abc123def<\/code>/.test(html) && /Copy gist ID/.test(html), 'gist id shown for the variable');
  // manual ticks persist on this device
  w.toggleNtfyStep('secret'); w.openSettings(); eq(steps()[2], true);
  w.toggleNtfyStep('secret'); w.openSettings(); eq(steps()[2], false);
  // not on github.io: still gives instructions without dead links
  const w2 = mk('https://example.com/app/'); await sleep(40); w2.openSettings();
  ok(!/href="https:\/\/github\.com\/[^"]*secrets/.test(w2.document.getElementById('settingsModal').innerHTML) && /your copy of the repo/.test(w2.document.getElementById('settingsModal').innerHTML), 'no guessed links off github.io');
  // alert window setting still works and reaches the payload used by the workflows
  w.setExchangeWindow('9'); eq(w.eval('buildPayload().exchangeWindowDays'), 9); eq(w.eval('buildPayload().config.exchangeWindowDays'), 9);
  console.log('PASS', pass, 'assertions');
})().catch(e=>{ console.error('FAIL', e.stack||e.message); process.exit(1); });
