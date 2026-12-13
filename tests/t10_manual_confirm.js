const { load } = require('./harness');
const { makeData } = require('./print_lib');
const assert = require('assert'); let pass=0; const ok=(c,m)=>{assert.ok(c,m);pass++;};
const eq=(a,b,m)=>{assert.deepStrictEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)),m);pass++;};
(async()=>{
  // no API key at all
  const d = makeData({ club:'Rovers United', fixturesN:4 }); d.fixtures.forEach(f=>{ f.koStatus='provisional'; f.kickoff=''; });
  const { w } = load('../index.html', { beforeParse(win){ win.localStorage.setItem('sk:data', JSON.stringify(d)); } });
  await new Promise(r=>setTimeout(r,50));
  ok(!w.aiKey(), 'precondition: no key');
  w.openFixtureUpdateFlow();
  const doc = w.document, rows = ()=>[...doc.querySelectorAll('#mfBody tr')];
  eq(rows().length, 4, 'one row per fixture'); ok(/3\. Confirm dates and kick-offs by hand/.test(doc.getElementById('fixtureImportModal').textContent), 'section shown with no key');
  ok(rows().every(r=>!r.querySelector('.mf-conf').checked), 'all provisional to start');
  // edit one row, confirm two
  const r0 = rows()[0]; r0.querySelector('.mf-ko').value = '17:30'; r0.querySelector('.mf-conf').checked = true;
  const r1 = rows()[1]; r1.querySelector('.mf-date').value = '2026-09-20'; r1.querySelector('.mf-ko').value = '12:00'; r1.querySelector('.mf-conf').checked = true;
  const idRow0 = r0.getAttribute('data-fid'), idRow1 = r1.getAttribute('data-fid');
  w.saveManualFixtures();
  const f0 = w.eval(`fixtureById('${idRow0}')`), f1 = w.eval(`fixtureById('${idRow1}')`);
  eq([f0.kickoff,f0.koStatus], ['17:30','confirmed']); eq([f1.date,f1.kickoff,f1.koStatus], ['2026-09-20','12:00','confirmed']);
  eq(w.eval('FIXTURES.filter(f=>f.koStatus==="confirmed").length'), 2, 'only the ticked ones');
  ok(JSON.parse(w.localStorage.getItem('sk:data')).fixtures.filter(f=>f.koStatus==='confirmed').length === 2, 'saved to storage');
  ok(rows()[0].querySelector('.mf-conf').checked, 'list re-rendered with saved state');
  // dates stay in order after a date edit
  const dates = w.eval('FIXTURES.map(f=>f.date)'); eq(dates, [...dates].sort(), 'still sorted by date');
  // tick all / untick all
  w.manualTickAll(true); w.saveManualFixtures(); eq(w.eval('FIXTURES.every(f=>f.koStatus==="confirmed")'), true, 'tick all');
  w.manualTickAll(false); w.saveManualFixtures(); eq(w.eval('FIXTURES.every(f=>f.koStatus==="provisional")'), true, 'untick all returns to provisional');
  // missing date blocks the save and changes nothing
  rows()[2].querySelector('.mf-date').value = ''; rows()[2].querySelector('.mf-conf').checked = true; w.saveManualFixtures();
  eq(w.eval('FIXTURES.filter(f=>f.koStatus==="confirmed").length'), 0, 'invalid row: nothing saved');
  // opponent names are escaped
  w.eval("FIXTURES[0].opp='<img src=x onerror=alert(1)>'"); ok(!/<img/.test(w.manualFixturesHTML()), 'escaped');
  // empty list
  w.eval('FIXTURES = []'); ok(/No fixtures yet/.test(w.manualFixturesHTML()));
  eq(JSON.parse(JSON.stringify({v:require('fs').readFileSync('../index.html','utf8').match(/CHANGELOG = \[\s*\{version:'([\d.]+)'/)[1]})), {v:'2.2.0'}, 'version 2.2.0');
  console.log('PASS', pass, 'assertions');
})().catch(e=>{console.error('FAIL',e.stack||e.message);process.exit(1);});
