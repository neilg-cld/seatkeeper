const { load } = require('./harness');
const { makeV1 } = require('./fixtures_v1');
const assert = require('assert');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const norm = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const eq = (a, b, m) => { assert.deepStrictEqual(norm(a), norm(b), m); pass++; };
const file = process.argv[2];

const v1 = makeV1();
const store = { OLD: { 'mancity-season-tickets.json': JSON.stringify(v1) } };
function ghMock(url, init, calls){
  const m = url.match(/api\.github\.com(\/gists)(?:\/(\w+))?/);
  const json = (obj, status=200) => ({ ok: status<300, status, json: async()=>obj, text: async()=>JSON.stringify(obj) });
  if(!m) return json({}, 404);
  const id = m[2]; const method = init.method || 'GET';
  if(method==='POST' && !id){ const body = JSON.parse(init.body); store.NEW = {}; Object.keys(body.files).forEach(k=>store.NEW[k]=body.files[k].content); return json({id:'NEW', files: Object.fromEntries(Object.entries(store.NEW).map(([k,v])=>[k,{content:v}]))}, 201); }
  if(method==='PATCH'){ const body = JSON.parse(init.body); Object.keys(body.files).forEach(k=>store[id][k]=body.files[k].content); return json({id}); }
  if(!store[id]) return json({message:'Not Found'}, 404);
  return json({id, files: Object.fromEntries(Object.entries(store[id]).map(([k,v])=>[k,{content:v}]))});
}

(async()=>{
  const { w, calls } = load(file, { fetch: ghMock });
  const extras = { club:{name:'Manchester City', short:'City'} };

  // wrong token / missing gist -> error and token not kept
  await w.fetchV1Gist('tok', 'NOPE').then(()=>assert.fail('should throw'), e=>ok(/not found/.test(e.message), 'missing gist error: '+e.message));
  eq(w.localStorage.getItem('sk:ghToken'), null, 'token not kept after failure');

  // read old gist
  const p = await w.fetchV1Gist('tok', 'OLD');
  ok(w.isV1Payload(p), 'v1 payload read');
  eq(w.localStorage.getItem('sk:ghToken'), null, 'token cleared until new gist exists');

  // import locally, then create the NEW gist
  w.importV1Payload(p, extras);
  const newId = await w.createGistNow('tok');
  eq(newId, 'NEW'); eq(w.localStorage.getItem('sk:gistId'), 'NEW'); eq(w.localStorage.getItem('sk:ghToken'), 'tok');
  const written = JSON.parse(store.NEW['seatkeeper.json']);
  eq(written.schema, 2); eq(written.seats.length, 4); eq(written.fixtures.length, 19);
  eq(written.exchangeWindowDays, 10); ok(Array.isArray(written.fixtureSnapshot) && written.fixtureSnapshot.length===19, 'snapshot for workflows');
  eq(written.notify.currency, '€');
  ok(!JSON.stringify(written).includes('sk-ant') && !('token' in written), 'no secrets in gist');

  // the old gist was only ever read
  const writesToOld = calls.filter(c=>/\/gists\/OLD/.test(c.url) && c.method!=='GET');
  eq(writesToOld.length, 0, 'old gist never written');
  eq(store.OLD['mancity-season-tickets.json'], JSON.stringify(v1), 'old gist content untouched');

  // pulling a v1 gist into the sync slot is refused
  w.localStorage.setItem('sk:gistId', 'OLD');
  const pulled = await w.cloudPull({silent:true});
  eq(pulled, false); ok(/old v1\.x/.test(w.eval('cloudLastError')), 'pull of v1 gist refused: '+w.eval('cloudLastError'));
  w.localStorage.setItem('sk:gistId', 'NEW');

  // pull of v2 gist works and a change round-trips through push
  ok(await w.cloudPull({silent:true}), 'pull v2 ok');
  w.eval("assignments.f8.neil.status='attending'");
  ok(await w.cloudPush({silent:true, force:true}), 'push ok');
  eq(JSON.parse(store.NEW['seatkeeper.json']).assignments.f8.neil.status, 'attending', 'change reached the gist');
  eq(writesToOld.length, 0);
  console.log('PASS', pass, 'assertions');
})().catch(e=>{ console.error('FAIL', e.message); process.exit(1); });
