const { load } = require('./harness');
const { makeData } = require('./print_lib');
const assert = require('assert'); let pass=0; const ok=(c,m)=>{assert.ok(c,m);pass++;};
(async()=>{
  for(const [name, data] of [['two-currency', makeData({club:'Rovers United'})], ['single', Object.assign(makeData({club:'Dublin Harps', currency:{code:'EUR',symbol:'€'}}),{})]]){
    const { w } = load('../index.html', { beforeParse(win){ win.localStorage.setItem('sk:data', JSON.stringify(data)); } });
    await new Promise(r=>setTimeout(r,50));
    const doc = w.document;
    w.openSettings();
    ok(/Help &amp; user guide|Help & user guide/.test(doc.getElementById('settingsModal').innerHTML) && /openHelp\(\)/.test(doc.getElementById('settingsModal').innerHTML), name + ': Help button in Settings');
    w.openHelp();
    const h = doc.getElementById('helpModal'), secs = [...h.querySelectorAll('details')];
    ok(doc.getElementById('helpOverlay').classList.contains('show'), 'help opens');
    ok(secs.length >= 14, 'full guide: ' + secs.length + ' sections');
    const titles = secs.map(s=>s.querySelector('summary').textContent);
    for(const t of ['The home screen','Fixtures and checking for changes','Recording what happens to each ticket','How the money works','Keeping your data safe','AI help (optional)','Install on your phone','Troubleshooting']) ok(titles.includes(t), 'section: ' + t);
    ok(secs.filter(s=>s.open).length === 1, 'only the first section starts open');
    const text = h.textContent;
    ok(!/undefined|\[object|NaN|\$\{/.test(text), name + ': no template leaks');
    ok(!/Manchester|MCFC|Etihad|ntfy/i.test(text.replace(/old Man City tracker/g,'')), 'guide is club-neutral and has no removed features');
    ok(/Rovers United|Dublin Harps/.test(w.document.body.innerHTML) , 'sanity');
    // every button/field the guide names exists in the app
    const settings = doc.getElementById('settingsModal').textContent;
    for(const label of ['Edit club, seats','Exchange alert','Sharing','Contacts','Cloud sync','App lock','Backup','Export backup','Import backup','Save settings']) ok(settings.includes(label), 'Settings really has: ' + label);
    w.closeHelp(); ok(!doc.getElementById('helpOverlay').classList.contains('show'), 'help closes');
  }
  // changelog: consumer-facing, high level
  const { w } = load('../index.html'); await new Promise(r=>setTimeout(r,30));
  const CL = w.eval('CHANGELOG');
  ok(CL.length >= 7, 'versions listed');
  CL.forEach(e=>e.notes.forEach(n=>{
    ok(/^(Added|Changed|Removed|Fixed): /.test(n), 'categorised: ' + n.slice(0,40));
    ok(n.length <= 190, 'short: ' + n.length);
    ok(!/ntfy|localStorage|schema|gist|fixtureOverrides|sk:|API shape|jsdom|breaking|v1\.|json/i.test(n.replace(/GitHub account/,'')), 'no developer detail: ' + n);
  }));
  w.openChangelog(); ok(/<strong>Added<\/strong>:/.test(w.document.getElementById('changelogModal').innerHTML), 'labels bold in the viewer');
  ok(CL[0].version === w.eval('APP_VERSION') && CL[0].version === '2.6.0', 'version is single-sourced: ' + CL[0].version);
  console.log('PASS', pass, 'assertions');
})().catch(e=>{console.error('FAIL',e.stack||e.message);process.exit(1);});
