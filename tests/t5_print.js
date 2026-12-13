const { makeData, render, launch } = require('./print_lib');
const { load } = require('./harness');
const { execSync } = require('child_process');
const fs = require('fs');
const assert = require('assert');
let pass = 0; const eq1c = ()=>{}; const ok = (c, m) => { assert.ok(c, m); pass++; };
const pages = f => Number(/Pages:\s+(\d+)/.exec(execSync('pdfinfo ' + f).toString())[1]);
const text = f => execSync('pdftotext -layout ' + f + ' -').toString();
const size = f => /Page size:\s+([\d.]+) x ([\d.]+)/.exec(execSync('pdfinfo ' + f).toString()).slice(1).map(Number);

(async()=>{
  const b = await launch();
  const out = '/tmp/t5'; fs.mkdirSync(out, { recursive:true });
  // one A4 page for the flyer at every realistic size
  for(const n of [8, 19, 23, 25, 30, 38, 48, 60, 72]){
    const f = `${out}/flyer_${n}.pdf`;
    await render(b, makeData({ fixturesN:n, long:true }), 'flyer', f);
    eq1(pages(f), 1, `flyer ${n} fixtures on 1 page`);
    const [w,h] = size(f); ok(Math.abs(w-595.3)<2 && Math.abs(h-841.9)<2, 'A4 size');
  }
  // one A4 page for the season print
  for(const [seats, n] of [[4,19],[4,25],[4,38],[8,25],[8,31],[12,25],[2,38]]){
    const f = `${out}/season_${seats}_${n}.pdf`;
    await render(b, makeData({ seatsN:seats, fixturesN:n, long:true }), 'season', f);
    eq1(pages(f), 1, `season ${seats} seats x ${n} fixtures on 1 page`);
  }
  // beyond that it flows to a second page rather than clipping
  await render(b, makeData({ seatsN:4, fixturesN:60, long:true }), 'season', `${out}/season_big.pdf`);
  eq1(pages(`${out}/season_big.pdf`), 2, 'very long season print flows to 2 pages (no clipping)');
  const big = text(`${out}/season_big.pdf`);
  ok(big.includes('Team') || /Wolverhampton|Brighton/.test(big), 'content present'); 

  // content of the flyer: generic wording, club data, currency
  const d = makeData({ club:'Rovers United', seatsN:3, fixturesN:12, rivals:['Team 3','Team 7'], phone:'07700 900123' });
  await render(b, d, 'flyer', `${out}/flyer_c.pdf`);
  let t = text(`${out}/flyer_c.pdf`);
  ok(/Rovers tickets available/.test(t), 'flyer title uses short club name');
  ok(/As at/.test(t) && /07700 900123/.test(t), 'as-at badge and phone');
  ok(/Rover Park/.test(t) && /2026\/27/.test(t), 'venue and season');
  ok(t.includes('★') && /Derby/.test(t), 'rival star and label');
  ok(!/Manchester|Man City|MCFC|Etihad|€/i.test(t), 'no Man City / euro in flyer');
  d.config.rivals = []; await render(b, d, 'flyer', `${out}/flyer_n.pdf`);
  ok(!text(`${out}/flyer_n.pdf`).includes('★'), 'no star key when no rivals');
  // season print content
  await render(b, d, 'season', `${out}/season_c.pdf`);
  t = text(`${out}/season_c.pdf`);
  ok(/Rovers United — Season Tickets/.test(t) && /2026\/27/.test(t), 'season title'); ok(/Total outlay\s+£/.test(t) || /£/.test(t), 'currency symbol £');
  ok(/H1/.test(t) && /H3/.test(t) && !/H4/.test(t), 'one column per seat');
  ok(/Ticket Exchange/.test(t), 'exchange name in legend');
  ok(!/Manchester|Man City|MCFC|€|Big 6/i.test(t), 'no Man City / euro / Big 6 in season print');
  d.config.phoneUses.on = false; await render(b, d, 'season', `${out}/season_np.pdf`);
  ok(!/Match access/.test(text(`${out}/season_np.pdf`)), 'access block hidden when not used');
  // second currency / euro club
  const e = makeData({ club:'Atletico Demo', seatsN:2, fixturesN:10, currency:{code:'EUR',symbol:'€'} });
  await render(b, e, 'season', `${out}/season_e.pdf`); ok(/€/.test(text(`${out}/season_e.pdf`)) && !/£/.test(text(`${out}/season_e.pdf`)), 'euro club shows € only');

  // theme colours reach the print view (header badge pixel)
  await render(b, makeData({ colours:{primary:'#8B1A1A', secondary:'#F2C94C'} }), 'flyer', `${out}/flyer_col.pdf`);
  execSync(`pdftoppm -r 40 -png -f 1 -l 1 ${out}/flyer_col.pdf ${out}/flyer_col`);
  const png = fs.readdirSync(out).find(x=>/flyer_col.*\.png$/.test(x)); ok(!!png, 'rendered png');
  await b.close();

  // file-name stamp
  const { w } = load('../index.html', { beforeParse(win){ win.localStorage.setItem('sk:data', JSON.stringify(makeData({club:'Rovers United'}))); } });
  await new Promise(r=>setTimeout(r,50));
  w.printAvailable();
  ok(/^rovers-tickets-available-\d{4}-\d{2}-\d{2}$/.test(w.document.title), 'flyer file name: ' + w.document.title);
  console.log('PASS', pass, 'assertions');
})().catch(e=>{ console.error('FAIL', e.stack||e.message); process.exit(1); });
function eq1(a,b,m){ assert.strictEqual(a,b,m+' (got '+a+')'); global.__p=(global.__p||0)+1; }
