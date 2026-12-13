const { load } = require('./harness');
const { makeV1 } = require('./fixtures_v1');
const assert = require('assert');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const norm = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const eq = (a, b, m) => { assert.deepStrictEqual(norm(a), norm(b), m); pass++; };
const file = process.argv[2] || '../index.html';

function set(w, id, v){ const el = w.document.getElementById(id); assert.ok(el, 'missing #'+id); el.value = v; }
function chk(w, id, v){ const el = w.document.getElementById(id); assert.ok(el, 'missing #'+id); el.checked = v; }
const txt = (w,id)=>w.document.getElementById(id).textContent;

(async()=>{
  // ---------- fresh start, a dummy second club ----------
  const { w } = load(file);
  await new Promise(r=>setTimeout(r,50));
  ok(w.document.getElementById('setupOverlay').classList.contains('show'), 'wizard opens on first run');
  ok(/Welcome/.test(txt(w,'setupModal')), 'welcome step');
  w.wizChoose('new');
  // club step: validation
  await w.wizNext();
  ok(/club name/i.test(txt(w,'wizErr')), 'club name required: ' + txt(w,'wizErr'));
  set(w,'wc-name','Rovers United'); set(w,'wc-short','Rovers'); set(w,'wc-season','2026/27');
  set(w,'wc-stadium','Rover Park'); set(w,'wc-stand','North'); set(w,'wc-block','N4'); set(w,'wc-row','F');
  set(w,'wc-c1','#8B1A1A'); set(w,'wc-c2','#F2C94C');
  set(w,'wc-cur-code','usd'); set(w,'wc-cur-sym','$');
  await w.wizNext();
  eq(w.eval('wiz.steps[wiz.i]'), 'seats');
  // seats: 3 seats, one duplicate name -> error
  w.wizSeatAdd(); w.wizSeatAdd();
  set(w,'ws-name-0','Alex'); set(w,'ws-name-1','Alex'); set(w,'ws-name-2','Jo Smith');
  set(w,'ws-cost-0','500'); set(w,'ws-cost-1','500'); set(w,'ws-cost-2','450.5');
  set(w,'ws-no-0','A1'); set(w,'ws-no-2','A3');
  await w.wizNext();
  ok(/share the name/.test(txt(w,'wizErr')), 'duplicate names rejected');
  set(w,'ws-name-1','Sam');
  await w.wizNext();
  eq(w.eval('wiz.steps[wiz.i]'), 'prices');
  eq(w.eval('wiz.d.seats.map(s=>s.initials)'), ['A','S','JS'], 'auto initials');
  // prices: rename basis, add a type
  set(w,'wp-b-0','Face value'); set(w,'wp-b-1','Mates'); 
  w.wizTypeAdd(); w.wizBaseAdd();
  set(w,'wp-b-2','Staff'); set(w,'wp-g-0-2','10'); set(w,'wp-g-1-2','5');
  set(w,'wp-t-0','Adult'); set(w,'wp-t-1','Junior');
  set(w,'wp-g-0-0','40'); set(w,'wp-g-0-1','30'); set(w,'wp-g-1-0','20'); set(w,'wp-g-1-1','15');
  await w.wizNext();
  eq(w.eval('wiz.steps[wiz.i]'), 'rivals');
  set(w,'wr-text','City Town\nOld Rivals'); set(w,'wr-label','Derby'); set(w,'wr-ex','Ticket Exchange'); set(w,'wr-win','7');
  chk(w,'wr-phone-on', false);
  await w.wizNext();
  eq(w.eval('wiz.steps[wiz.i]'), 'fixtures');
  set(w,'wf-paste','2026-08-22, Old Rivals, 15:00\n05/09/2026, v City Town, 12:30\n2026-10-10\n2026-10-03, Sunnyvale, TBC');
  w.wizFixturesPaste();
  eq(w.eval('wiz.d.fixtures.map(f=>f.opp)'), ['Old Rivals','City Town','Sunnyvale']);
  eq(w.eval('wiz.d.fixtures.map(f=>f.date)'), ['2026-08-22','2026-09-05','2026-10-03']);
  eq(w.eval('wiz.d.fixtures[2].kickoff'), '', 'TBC kickoff empty');
  ok(/Skipped 1/.test(txt(w,'wizErr')), 'bad line reported');
  await w.wizNext();
  eq(w.eval('wiz.steps[wiz.i]'), 'storage');

  // live data committed
  eq(w.eval('config.club.name'), 'Rovers United');
  eq(w.eval('SEATS'), ['alex','sam','jo-smith']);
  eq(w.eval('FIXTURES.map(f=>f.id)'), ['f1','f2','f3']);
  eq(w.eval('config.currency'), {code:'USD', symbol:'$'});
  eq(w.eval('config.priceBases.map(b=>b.id)'), ['std','fnf','staff'], 'renamed bases keep ids; new base id from label');
  eq(w.eval('config.priceBases.map(b=>b.label)'), ['Face value','Mates','Staff']);
  eq(w.eval('config.ticketTypes.map(t=>t.id)'), ['adult','junior']);
  eq(w.eval('config.ticketTypes[1].prices'), {std:20, fnf:15, staff:5});
  eq(w.eval('config.rivals'), ['City Town','Old Rivals']);
  eq(w.eval('totalGames()'), 3, 'auto total games');
  eq(w.eval('computeSuggestedPrice("junior","fnf")'), 15);
  ok(w.eval('needsSetup') === false);
  // header / list show NEW club, no Man City anywhere
  eq(txt(w,'headerSubtitle').includes('Rovers United') && txt(w,'headerTitle') === 'SeatKeeper', true);
  const page = w.document.body.innerHTML;
  ok(!/Manchester|Man City|MCFC|Etihad|€|Big 6/i.test(page.replace(/<script[\s\S]*?<\/script>/g,'')), 'no Man City / euro / Big 6 leakage in rendered page');
  eq(w.document.querySelectorAll('#fixtureList .fixture').length, 3);
  eq(w.document.querySelectorAll('#fixtureList .rivalry').length, 2, '2 rival badges');
  ok(w.document.getElementById('fixtureList').innerHTML.includes('Derby'), 'rival label');

  // storage: local only + bad key rejected
  set(w,'ws-key','not-a-key');
  await w.wizNext();
  ok(/Claude key/.test(txt(w,'wizErr')), 'bad key rejected');
  set(w,'ws-key','sk-ant-test123'); set(w,'ws-lu','me'); set(w,'ws-lp','pw');
  await w.wizNext();
  eq(w.eval('wiz.steps[wiz.i]'), 'finish');
  eq(w.localStorage.getItem('sk:anthropicKey'), 'sk-ant-test123');
  ok(!!w.localStorage.getItem('sk:lockHash'), 'lock hash set');
  ok(!JSON.stringify(w.eval('buildPayload()')).includes('sk-ant'), 'key not in payload');
  ok(!JSON.stringify(w.eval('localSnapshot()')).includes('sk-ant'), 'key not in local snapshot');
  await w.wizNext();
  ok(!w.document.getElementById('setupOverlay').classList.contains('show'), 'wizard closed');

  // ---------- edit mode: add a seat, drop a fixture, change basis ----------
  w.eval("assignments.f1.alex.status='attending'; assignments.f2.sam.status='guest'; assignments.f2.sam.guestName='Pat'");
  w.openSetup('edit');
  eq(w.eval('wiz.steps'), ['club','seats','prices','rivals','fixtures']);
  await w.wizNext();                     // club
  w.wizSeatAdd(); set(w,'ws-name-0','Alex'); set(w,'ws-name-3','Kim'); set(w,'ws-cost-3','100');
  w.wizSeatDel(1);                       // remove Sam (confirm -> true)
  await w.wizNext();                     // seats
  await w.wizNext();                     // prices
  await w.wizNext();                     // rivals
  w.wizFixtureDel(2);
  await w.wizNext();                     // fixtures -> commit + close
  eq(w.eval('SEATS'), ['alex','jo-smith','kim']);
  eq(w.eval('FIXTURES.length'), 2);
  eq(w.eval('assignments.f1.alex.status'), 'attending', 'existing assignment kept');
  ok(!('sam' in w.eval('assignments.f2')), 'removed seat data dropped');
  eq(w.eval('assignments.f1.kim.status'), 'pending', 'new seat gets defaults');
  ok(!('f3' in w.eval('assignments')), 'removed fixture dropped');
  eq(w.eval('seatCostOf("kim")'), 100);
  eq(w.document.querySelectorAll('#accessGrid .access-card').length, 0, 'access tracker hidden (phoneUses off)');

  // ---------- second currency toggle ----------
  w.openSetup('edit');
  chk(w,'wc-sec-on', true); w.wizCollect(false); w.wizRender();
  set(w,'wc-sec-code','EUR'); set(w,'wc-sec-sym','€'); set(w,'wc-sec-rate','0.92'); 
  await w.wizNext();
  eq(w.eval('wiz.d.config.secondary.on'), true);
  await w.wizNext();
  set(w,'wp-bc-1','secondary');
  await w.wizNext(); await w.wizNext(); await w.wizNext();
  eq(w.eval('config.priceBases[1].cur'), 'secondary');
  eq(w.eval('Math.round(computeSuggestedPrice("adult","fnf")*100)/100'), 27.6, 'secondary price converted: 30 x 0.92');

  // reload: persists
  const saved = w.localStorage.getItem('sk:data');
  const w2 = load(file, { beforeParse(win){ win.localStorage.setItem('sk:data', saved); } }).w;
  await new Promise(r=>setTimeout(r,50));
  ok(!w2.document.getElementById('setupOverlay').classList.contains('show'), 'no wizard when data exists');
  eq(w2.document.querySelectorAll('#fixtureList .fixture').length, 2);

  // ---------- v1 import path via wizard ----------
  const v1 = makeV1(); const store = { OLD:{ 'mancity-season-tickets.json': JSON.stringify(v1) } };
  const fetchMock = async (url, init)=>{
    const m = url.match(/gists(?:\/(\w+))?/); const id = m && m[1]; const method = init.method||'GET';
    const json = (o,s=200)=>({ok:s<300,status:s,json:async()=>o,text:async()=>JSON.stringify(o)});
    if(method==='POST'){ const b = JSON.parse(init.body); store.NEW = {}; Object.keys(b.files).forEach(k=>store.NEW[k]=b.files[k].content); return json({id:'NEW'},201); }
    if(!store[id]) return json({message:'Not Found'},404);
    return json({id, files:Object.fromEntries(Object.entries(store[id]).map(([k,v])=>[k,{content:v}]))});
  };
  const t = load(file, { fetch: fetchMock }); const w3 = t.w;
  await new Promise(r=>setTimeout(r,50));
  w3.wizChoose('v1');
  set(w3,'wv-token','tok'); set(w3,'wv-gist','MISSING');
  await w3.wizNext();
  ok(/Could not read/.test(txt(w3,'wizErr')), 'missing gist reported');
  set(w3,'wv-gist','OLD');
  await w3.wizNext();
  eq(w3.eval('wiz.steps[wiz.i]'), 'v1review');
  eq(w3.document.getElementById('wr1-name').value, 'Manchester City', 'prefilled from app id');
  set(w3,'wr1-stadium','Test Stadium');
  ['0','1','2','3'].forEach(i=>set(w3,'wr1-no-'+i,'R'+i));
  set(w3,'wr1-ini-1','NG'); // duplicate of seat 0 initials?
  await w3.wizNext();
  ok(/own initials/.test(txt(w3,'wizErr')) || w3.eval('wiz.steps[wiz.i]')==='storage', 'initials dup handled');
  if(w3.eval('wiz.steps[wiz.i]')==='v1review'){ set(w3,'wr1-ini-1','SM'); await w3.wizNext(); }
  eq(w3.eval('wiz.steps[wiz.i]'), 'storage');
  eq(w3.eval('SEATS'), ['neil','sam','maia','sarah']);
  eq(w3.eval('config.venue.stadium'), 'Test Stadium');
  // token carried over, github mode creates new gist
  w3.eval("wiz.storageMode='github'"); w3.wizRender();
  eq(w3.document.getElementById('ws-token').value, 'tok', 'token carried from v1 step');
  await w3.wizNext();
  eq(w3.eval('wiz.steps[wiz.i]'), 'finish');
  eq(w3.localStorage.getItem('sk:gistId'), 'NEW');
  const written = JSON.parse(store.NEW['seatkeeper.json']);
  eq(written.seats.length, 4); eq(written.fixtures.length, 19);
  eq(t.calls.filter(c=>/OLD/.test(c.url) && c.method!=='GET').length, 0, 'old gist never written');
  eq(JSON.stringify(JSON.parse(store.OLD['mancity-season-tickets.json'])), JSON.stringify(v1), 'old gist content untouched');

  console.log('PASS', pass, 'assertions');
})().catch(e=>{ console.error('FAIL', e.stack||e.message); process.exit(1); });
