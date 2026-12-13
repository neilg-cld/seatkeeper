const { load } = require('./harness');
const { makeData } = require('./print_lib');
const assert = require('assert');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const eq = (a, b, m) => { assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m); pass++; };
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
function mk(data, reply){
  const calls = [];
  const t = load('../index.html', { beforeParse(win){ win.localStorage.setItem('sk:data', JSON.stringify(data)); win.localStorage.setItem('sk:anthropicKey','sk-ant-x'); },
    fetch: async (url, init)=>{ calls.push(JSON.parse(init.body)); return { ok:true, status:200, json:async()=>({ content:[{type:'text', text:reply(calls.length)}], stop_reason:'end_turn' }) }; } });
  return { w:t.w, calls };
}
const body = w=>w.document.getElementById('checkStatusBody').textContent + ' ' + w.document.getElementById('checkStatusTitle').textContent;
(async()=>{
  eq(JSON.parse(JSON.stringify({v:require('fs').readFileSync('../index.html','utf8').match(/CHANGELOG = \[\s*\{version:'([\d.]+)'/)[1]})), {v:'2.3.0'}, 'version bumped to 2.3.0 (minor)');
  // ---- no fixtures at all: it builds the list, shows it, adds on request ----
  const empty = makeData({ club:'Liverpool', fixturesN:0 }); empty.fixtures = []; empty.assignments = {};
  let { w, calls } = mk(empty, ()=>'{"fixtures":[{"opp":"Everton","date":"2026-08-22","kickoff":"15:00"},{"opp":"Leeds United","date":"2026-09-12","kickoff":""}],"source":"premierleague.com","note":""}');
  await sleep(40); w.openFixtureUpdateFlow(); await w.checkForUpdatesViaAPI();
  ok(calls.length === 1, 'it ran a search (no "nothing to check")'); ok(/premierleague\.com/.test(calls[0].messages[0].content), 'PL site is the source');
  ok(/2 home fixtures found/.test(body(w)) && /Everton/.test(body(w)), 'proposals shown for review: ' + body(w));
  eq(w.eval('FIXTURES.length'), 0, 'nothing added until the person agrees');
  w.addCheckedFixtures();
  eq(w.eval('FIXTURES.map(f=>f.opp+"|"+f.koStatus)'), ['Everton|provisional','Leeds United|provisional'], 'added as provisional');
  ok(/^f1$/.test(w.eval('FIXTURES[0].id')) && /Added 2/.test(body(w)), 'ids + success message');
  ok(w.eval('settings.fixtureDataCheckedOn') === new Date().toISOString().slice(0,10), 'checked-on set');
  ok(!!w.document.getElementById('fixtureList').textContent.includes('Everton'), 'list rendered');
  // running it again does not duplicate
  w.eval("pendingAiFixtures=[{opp:'Everton',date:'2026-08-22',kickoff:'15:00'}]"); w.addCheckedFixtures(); eq(w.eval('FIXTURES.length'), 2, 'no duplicates');
  // nothing published yet
  ({ w, calls } = mk(empty, ()=>'{"fixtures":[],"source":"","note":"not published"}')); await sleep(40); w.openFixtureUpdateFlow(); await w.checkForUpdatesViaAPI();
  ok(/No fixtures found yet/.test(body(w)), 'empty result explained'); eq(w.eval('FIXTURES.length'), 0);
  // ---- fixtures exist but none within the window: it still checks ----
  const far = makeData({ club:'Rovers United', fixturesN:3 });   // Aug 2026 dates: all played or out of range relative to now? force far future/past
  far.fixtures = far.fixtures.map((f,i)=>Object.assign(f,{ date:'2031-0'+(i+1)+'-15', score:'' }));
  ({ w, calls } = mk(far, ()=>'{"checkedOn":"2026-12-13","updates":{}}')); await sleep(40);
  eq(w.eval('fixturesInCheckWindow().length'), 0, 'precondition: nothing in the window');
  w.openFixtureUpdateFlow(); await w.checkForUpdatesViaAPI();
  ok(calls.length === 1, 'still asked the AI'); ok(/Up to date/.test(body(w)), 'reports up to date: ' + body(w));
  ok(/none of my fixtures is in range/.test(calls[0].messages[0].content), 'prompt says nothing is in range');
  console.log('PASS', pass, 'assertions');
})().catch(e=>{ console.error('FAIL', e.stack||e.message); process.exit(1); });
