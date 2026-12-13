const { load } = require('./harness');
const { makeV1, NAMES, SNAP } = require('./fixtures_v1');
const assert = require('assert');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const norm = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const eq = (a, b, m) => { assert.deepStrictEqual(norm(a), norm(b), m); pass++; };

const file = process.argv[2];
const { w } = load(file);
const v1 = makeV1();
const ev = s => w.eval(s);

// 1. detection
ok(w.isV1Payload(v1), 'v1 detected');
ok(!w.isV1Payload({schema:2, settings:{}, assignments:{}}), 'v2 not detected as v1');

// 2. migration
const extras = { club:{name:'Manchester City', short:'City'}, venue:{stadium:'S', stand:'ST', block:'B', row:'R'},
  seats:{ Neil:{initials:'NG', seatNo:'R28 857'}, Sam:{initials:'SG', seatNo:'R28 856'}, Maia:{initials:'MG', seatNo:'R28 855'}, Sarah:{initials:'SB', seatNo:'R28 854'} } };
const v2 = JSON.parse(JSON.stringify(w.migrateV1(v1, extras)));
eq(v2.schema, 2, 'schema 2');
eq(v2.seats.map(s=>s.id), ['neil','sam','maia','sarah'], 'seat ids');
eq(v2.seats.map(s=>s.cost), [875,245,540,875], 'seat costs');
eq(v2.seats.map(s=>s.initials), ['NG','SG','MG','SB'], 'initials from extras');
eq(v2.fixtures.length, 19, '19 fixtures');
eq(v2.fixtures.find(f=>f.id==='f7').date, '2026-12-03', 'date override kept');
eq(v2.fixtures.find(f=>f.id==='f1').score, '3-1', 'score kept');
eq(v2.fixtures.find(f=>f.id==='f6').koStatus, 'confirmed', 'ko status override kept');
eq(v2.fixtures.find(f=>f.id==='f6').kickoff, '12:30', 'kickoff kept');
eq(v2.fixtures.find(f=>f.id==='f12').koStatus, 'provisional', 'future fixture provisional');
eq(v2.fixtures.find(f=>f.id==='f1').koStatus, 'confirmed', 'played fixture confirmed');
eq(v2.config.rivals.sort(), ['Arsenal','Chelsea','Liverpool','Manchester United','Tottenham Hotspur'], 'rivals derived');
eq(v2.config.currency.code, 'EUR'); eq(v2.config.secondary.on, true); eq(v2.config.secondary.rate, 1.17);
eq(v2.config.exchangeWindowDays, 10, 'alert window kept');
eq(v2.config.phoneUses, {on:true, min:10});
eq(v2.settings.contacts.length, 1); eq(v2.settings.reservationPhone, '087 000 0000');
eq(v2.assignments.f2.maia.status, 'sold'); eq(v2.assignments.f2.maia.priceBasis, 'gbp'); eq(v2.assignments.f2.maia.amount, '39');
eq(v2.assignments.f1.sam.contactId, 'c1');
ok(!('Neil' in v2.assignments.f1), 'no name keys left');

// 3. no data loss: every v1 seat record is present, identical, under the new id
let n = 0;
Object.keys(v1.assignments).forEach(fid=>NAMES.forEach(name=>{
  eq(v2.assignments[fid][name.toLowerCase()], v1.assignments[fid][name], `${fid}/${name}`); n++;
}));
ok(n === 76, '76 seat records compared');

// 4. app runs on it; money matches the v1 formula
w.importV1Payload(v1, extras);
const outlay = 875+245+540+875;
const per = (c)=>c/19;
const expectedRecovered = 20 /*guest*/ + 39 /*sold*/ + per(875) /*exchanged Sarah f2*/ + 10 /*transferred*/;
const text = id => w.document.getElementById(id).textContent;
eq(text('statOutlay'), '€' + outlay.toLocaleString('en-GB'), 'outlay');
eq(text('statRecovered'), '€' + Math.round(expectedRecovered).toLocaleString('en-GB'), 'recovered ' + expectedRecovered);
eq(w.document.querySelectorAll('#fixtureList .fixture').length, 19, 'list shows 19');
eq(text('tabAll'), 'All 19');
ok(w.document.getElementById('fixtureList').innerHTML.includes('Big 6') , 'rival badge label');
ok(w.document.querySelectorAll('#fixtureList .rivalry').length === 5, '5 rival badges');
ok(text('headerTitle') === 'SeatKeeper' && text('headerSubtitle').startsWith('Manchester City'), 'title is SeatKeeper, club in the subtitle');
ok(w.document.querySelectorAll('#accessGrid .access-card').length === 4, '4 access cards');

// 5. roundtrip through localStorage
w.persistLocal();
const saved = JSON.parse(w.localStorage.getItem('sk:data'));
const w2 = load(file, { beforeParse(win){ win.localStorage.setItem('sk:data', JSON.stringify(saved)); } }).w;
const t2 = id => w2.document.getElementById(id).textContent;
eq(t2('statOutlay'), text('statOutlay'), 'outlay survives reload');
eq(t2('statRecovered'), text('statRecovered'), 'recovered survives reload');

console.log('PASS', pass, 'assertions');
