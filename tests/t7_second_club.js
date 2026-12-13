const { load } = require('./harness');
const { makeData } = require('./print_lib');
const assert = require('assert');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const d = makeData({ club:'Dublin Harps', seatsN:7, fixturesN:22, currency:{code:'EUR',symbol:'€'}, colours:{primary:'#0B6E4F',secondary:'#FFFFFF'}, phone:'01 555 0100', long:true });
  d.config.rivals = ['Bohemians']; d.config.rivalLabel = 'Dublin derby'; d.config.exchangeName = 'Club swap board';
  d.config.venue = { stadium:'Harps Park', stand:'West', block:'W2', row:'C' };
  const { w } = load('../index.html', { beforeParse(win){ win.localStorage.setItem('sk:data', JSON.stringify(d)); } });
  await sleep(80);
  const doc = w.document;
  const LEAK = /Manchester|Man\.? ?City|MCFC|mancity|Etihad|City Football|neilg|Maia|Sarah|Sam\b|Neil\b|#6CABDD|#1C2C5B|#101C33|Blues|Citizens/i;
  // main page, every tab/view we can reach
  const texts = [];
  texts.push(doc.body.innerHTML);
  w.openSettings(); texts.push(doc.getElementById('settingsModal').innerHTML);
  try{ w.buildPrintView(); texts.push(doc.getElementById('printView').innerHTML); }catch(e){ ok(false,'season print: '+e.message); }
  try{ w.buildAvailablePrintView(); texts.push(doc.getElementById('printView').innerHTML); }catch(e){ ok(false,'flyer: '+e.message); }
  const all = texts.join('\n');
  ok(!LEAK.test(all.replace(/<script[\s\S]*?<\/script>/g,'')), 'no Man City / personal text in rendered pages: ' + (all.match(LEAK)||[''])[0]);
  ok(/Dublin Harps/.test(all), 'club name shown');
  ok(/€/.test(all) && !/£/.test(doc.getElementById('printView').innerHTML), '€ used in prints, no £');
  ok(/Harps Park/.test(all) && /Club swap board/.test(all), 'venue + exchange name from config');
  // theme from the club's own colour, not the Man City navy
  const css = w.getComputedStyle ? doc.documentElement.style.cssText : '';
  ok(/--navy:\s*#0[0-9a-f]{5}/i.test(css) || /--navy/.test(css), 'theme vars set: ' + css.slice(0,120));
  ok(!/#101C33|#6CABDD/i.test(css), 'theme is not the v1 palette');
  // seat count is driven by data: 7 seats appear
  ok(/Holder 7/.test(all) && !/Holder 8/.test(all), 'seat count follows data (7)');
  // title/manifest neutrality
  ok(!LEAK.test(doc.title), 'title neutral: ' + doc.title);
  const fs = require('fs'), mf = fs.readFileSync('../manifest.json','utf8') + fs.readFileSync('../README.md','utf8');
  ok(!/Manchester|MCFC|mancity|Etihad|Maia|Sarah/i.test(mf.replace(/Man City tracker|MCFC_tickets|Man City/g,'')), 'manifest/README neutral apart from the v1 migration wording');
  // payload for the workflows carries this club only
  const p = JSON.stringify(w.buildPayload());
  ok(!LEAK.test(p) && /Dublin Harps/.test(p) && /"currency":"€"/.test(p), 'payload carries the second club only');
  ok(doc.querySelector('.brand-row img.brand-logo') && doc.getElementById('headerTitle').textContent === 'SeatKeeper', 'logo + SeatKeeper in the header');
  ok(/^SeatKeeper — Dublin Harps$/.test(doc.title), 'tab title: ' + doc.title);
  ok(doc.querySelector('#lockOverlay .lock-brand img') && /SeatKeeper/.test(doc.querySelector('#lockOverlay .lock-title').textContent), 'logo + SeatKeeper on the lock screen');
  ok(/Dublin Harps/.test(doc.getElementById('headerSubtitle').textContent), 'club name in the subtitle');
  console.log('PASS', pass, 'assertions');
})().catch(e=>{ console.error('FAIL', e.stack||e.message); process.exit(1); });
