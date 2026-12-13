const { load } = require('./harness');
const assert = require('assert');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const norm = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const eq = (a, b, m) => { assert.deepStrictEqual(norm(a), norm(b), m); pass++; };
const file = process.argv[2] || '../index.html';
const set = (w,id,v)=>{ const el = w.document.getElementById(id); assert.ok(el,'missing #'+id); el.value = v; };
const sleep = ms=>new Promise(r=>setTimeout(r,ms));

function mk(replies, opts){
  opts = opts || {};
  const reqs = [];
  let n = 0;
  const t = load(file, { beforeParse(win){ if(!opts.noKey) win.localStorage.setItem('sk:anthropicKey','sk-ant-x'); if(opts.data) win.localStorage.setItem('sk:data', JSON.stringify(opts.data)); },
    fetch: async (url, init)=>{
      if(!/anthropic/.test(url)) return { ok:false, status:404, json:async()=>({}), text:async()=>'' };
      reqs.push(JSON.parse(init.body)); reqs[reqs.length-1]._h = init.headers;
      const r = replies[Math.min(n++, replies.length-1)];
      if(r.abort){ const e = new Error('aborted'); e.name = 'AbortError'; throw e; }
      if(r.status) return { ok:false, status:r.status, json:async()=>({error:{message:r.msg||'x'}}) };
      return { ok:true, status:200, json:async()=>({ content:[{type:'text', text:r.text}], stop_reason:r.stop||'end_turn' }) };
    }});
  return { w:t.w, reqs };
}
const GOOD = JSON.stringify({ fixtures:[
  {opp:'Everton', date:'2026-08-22', kickoff:'15:00'}, {opp:'v Leeds United', date:'2026-09-12', kickoff:'12:30'},
  {opp:'Everton', date:'2026-08-22', kickoff:'15:00'},            // duplicate
  {opp:'Arsenal', date:'2027-02-03', kickoff:'TBC'},              // bad kickoff -> ''
  {opp:'Wrong Season FC', date:'2025-03-01', kickoff:'15:00'},    // outside season
  {opp:'', date:'2026-10-10', kickoff:'15:00'},                   // no opponent
  {opp:'Bad Date', date:'2026-13-45', kickoff:''}
], source:'club site', note:'' });

(async()=>{
  // ---- validation unit ----
  const { w:u } = mk([{text:'{}'}]); await sleep(30);
  const v = u.validateAiFixtures(JSON.parse(GOOD).fixtures, '2026/27');
  eq(v.ok.map(f=>f.opp), ['Everton','Leeds United','Arsenal']);
  eq(v.ok.map(f=>f.kickoff), ['15:00','12:30','']);
  eq(v.skipped.length, 3);
  eq(u.seasonYears('2026/27'), {start:2026,end:2027}); eq(u.seasonYears('2026-2027'), {start:2026,end:2027}); eq(u.seasonYears('abc'), null);
  eq(u.validateAiFixtures([{opp:'X',date:'1999-01-01'}],'weird').ok.length, 1, 'unknown season format: no range check');

  // ---- builder in the wizard ----
  let { w, reqs } = mk([{text:GOOD}]); await sleep(30);
  w.wizChoose('new');
  set(w,'wc-name','Rovers United'); set(w,'wc-season','2026/27');
  await w.wizNext(); set(w,'ws-name-0','Alex'); await w.wizNext(); await w.wizNext(); await w.wizNext();
  eq(w.eval('wiz.steps[wiz.i]'), 'fixtures');
  const box = w.document.getElementById('fixtureBuilder').innerHTML;
  ok(/starting point, not a guarantee/.test(box), 'verify wording shown'); ok(/official fixture list/.test(box));
  set(w,'wf-comp','Championship');
  await w.wizBuildFixtures();
  eq(reqs.length, 1);
  ok(/Rovers United/.test(reqs[0].messages[0].content) && /2026\/27/.test(reqs[0].messages[0].content) && /Championship/.test(reqs[0].messages[0].content), 'prompt has club, season, comp');
  ok(!('temperature' in reqs[0]), 'no temperature'); ok(!!reqs[0].tools, 'web search on'); eq(reqs[0]._h['anthropic-dangerous-direct-browser-access'],'true');
  ok(!/mancity|Manchester/i.test(reqs[0].messages[0].content), 'no Man City in prompt');
  ok(w.eval('wiz.d.fixtures.length') === 0, 'nothing added before review');
  eq(w.eval('wiz.fx.proposals.length'), 3);
  ok(/3 fixtures proposed/.test(w.document.getElementById('fixtureBuilder').textContent), 'review shown');
  ok(/Skipped 3/.test(w.document.getElementById('fixtureBuilder').textContent), 'skips reported');
  w.document.getElementById('wf-pk-1').checked = false;     // untick Leeds
  set(w,'wf-po-2','Arsenal FC');                            // edit a name
  w.wizAddProposals();
  eq(w.eval('wiz.d.fixtures.map(f=>f.opp)'), ['Everton','Arsenal FC']);
  eq(w.eval('wiz.d.fixtures.map(f=>f.koStatus)'), ['provisional','provisional'], 'always provisional');
  ok(!!w.eval('wiz.d.checkedOn'), 'checkedOn set on draft');
  await w.wizNext();   // fixtures -> commit
  eq(w.eval('FIXTURES.length'), 2);
  eq(w.eval('settings.fixtureDataCheckedOn'), new Date().toISOString().slice(0,10));
  eq(w.eval('FIXTURES.map(f=>f.koStatus)'), ['provisional','provisional']);

  // adding the same ones again does not duplicate
  w.openSetup('edit'); for(let i=0;i<4;i++) await w.wizNext();
  eq(w.eval('wiz.steps[wiz.i]'), 'fixtures');
  w.eval("wiz.fx.proposals=[{keep:true,opp:'Everton',date:'2026-08-22',kickoff:'15:00'},{keep:true,opp:'Fulham',date:'2026-11-01',kickoff:''}]"); w.wizFixtureBuilderRender();
  w.wizAddProposals();
  eq(w.eval('wiz.d.fixtures.length'), 3, 'duplicate skipped, new added');

  // ---- failures ----
  ({ w, reqs } = mk([{status:401}])); await sleep(30);
  w.wizChoose('new'); w.eval("wiz.d.config.club.name='R'; wiz.steps=['fixtures'];wiz.i=0;wizRender()");
  await w.wizBuildFixtures();
  eq(reqs.length, 1, 'bad key: no retry'); ok(/rejected/.test(w.document.getElementById('wf-build-msg').textContent), 'bad key message'); ok(/by hand/.test(w.document.getElementById('wf-build-msg').textContent));
  ({ w, reqs } = mk([{status:400,msg:'credit balance is too low'}])); await sleep(30);
  w.wizChoose('new'); w.eval("wiz.d.config.club.name='R'; wiz.steps=['fixtures'];wiz.i=0;wizRender()");
  await w.wizBuildFixtures(); eq(reqs.length, 1, 'no credit: no retry');
  ({ w, reqs } = mk([{abort:true},{abort:true},{text:GOOD}])); await sleep(30);
  w.wizChoose('new'); w.eval("wiz.d.config.club.name='Rovers United'; wiz.d.config.season='2026/27'; wiz.steps=['fixtures'];wiz.i=0;wizRender()");
  await w.wizBuildFixtures();
  eq(reqs.length, 3, 'timeouts retried');
  ok(reqs[1].messages[0].content !== reqs[0].messages[0].content && reqs[2].messages[0].content !== reqs[1].messages[0].content, 'every retry changes the request');
  ok(reqs[1].max_tokens !== reqs[0].max_tokens, 'tokens change on timeout');
  eq(w.eval('wiz.fx.proposals.length'), 3, 'succeeds on 3rd');
  ({ w, reqs } = mk([{text:'{"fixtures":[{"opp":"A","date":"2026-08-22","kickoff":"15:00"},{"opp":"B","date":"2026-09-01","kic', stop:'max_tokens'}])); await sleep(30);
  w.wizChoose('new'); w.eval("wiz.d.config.club.name='Rovers United'; wiz.d.config.season='2026/27'; wiz.steps=['fixtures'];wiz.i=0;wizRender()");
  await w.wizBuildFixtures();
  ok(w.eval('wiz.fx.cut') === true && /cut short/.test(w.document.getElementById('fixtureBuilder').textContent), 'truncated reply flagged');
  ({ w, reqs } = mk([{text:'{"fixtures":[],"source":"","note":"list not published"}'}])); await sleep(30);
  w.wizChoose('new'); w.eval("wiz.d.config.club.name='Rovers United'; wiz.d.config.season='2026/27'; wiz.steps=['fixtures'];wiz.i=0;wizRender()");
  await w.wizBuildFixtures();
  ok(/No usable fixtures/.test(w.document.getElementById('fixtureBuilder').textContent) && /list not published/.test(w.document.getElementById('fixtureBuilder').textContent), 'empty list explained');
  // no key -> box offered, manual paste still there
  ({ w } = mk([{text:'{}'}], {noKey:true})); await sleep(30);
  w.wizChoose('new'); w.eval("wiz.steps=['fixtures'];wiz.i=0;wizRender()");
  ok(/Add an AI key/.test(w.document.getElementById('fixtureBuilder').textContent), 'key box'); ok(!!w.document.getElementById('wf-paste'), 'manual paste always present');
  set(w,'wf-key','sk-ant-new'); set(w,'wf-provider','anthropic'); w.aiSave('wf','wizRerender');
  ok(!!w.document.getElementById('wf-build-btn'), 'build button after key saved');

  // ---- generalised fixture check ----
  const data = { schema:2, appVersion:'2.0.0', config:{club:{name:'Rovers United',short:'Rovers'},season:'2026/27',rivals:[],phoneUses:{on:false,min:10}},
    settings:{contacts:[],reservationPhone:'',fixtureDataCheckedOn:''},
    seats:[{id:'alex',name:'Alex',initials:'A',seatNo:'1',cost:500}],
    fixtures:[{id:'f1',opp:'Everton',date:new Date(Date.now()+10*864e5).toISOString().slice(0,10),kickoff:'15:00',koStatus:'provisional',score:''}], assignments:{} };
  ({ w, reqs } = mk([{text:'{"checkedOn":"2026-09-01","updates":{"f1":{"kickoff":"17:30","koStatus":"confirmed"}}}'}], { data })); await sleep(50);
  const prompt = w.buildFixtureCheckPrompt('');
  ok(/Rovers United/.test(prompt) && /last checked never/.test(prompt), 'check prompt generic, blank date -> never');
  ok(!/mancity|Manchester|Premier League TV|mcfc/i.test(prompt), 'check prompt has no Man City wording');
  w.openFixtureUpdateFlow();
  ok(/prompt to verify, not a guarantee/.test(w.document.getElementById('fixtureImportModal').textContent), 'check UI verify wording');
  await w.checkForUpdatesViaAPI();
  ok(/1 change found/.test(w.document.getElementById('checkStatusTitle').textContent), 'change found for review');
  w.applyFixtureImport();
  eq(w.eval('FIXTURES[0].kickoff'), '17:30'); eq(w.eval('FIXTURES[0].koStatus'), 'confirmed'); eq(w.eval('settings.fixtureDataCheckedOn'), '2026-09-01');
  console.log('PASS', pass, 'assertions');
})().catch(e=>{ console.error('FAIL', e.stack||e.message); process.exit(1); });
