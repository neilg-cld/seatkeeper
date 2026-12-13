const { load } = require('./harness');
const { makeData } = require('./print_lib');
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const assert = require('assert');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const eq = (a, b, m) => { assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m); pass++; };
const root = path.resolve(__dirname, '..'), tmp = '/tmp/t6'; fs.mkdirSync(tmp, { recursive:true });

function extract(ymlFile){
  const y = fs.readFileSync(path.join(root, '.github/workflows', ymlFile), 'utf8').split('\n');
  const a = y.findIndex(l=>/<<'JS'/.test(l)) + 1, b = y.findIndex((l,i)=>i>a && l.trim()==='JS');
  assert.ok(a>0 && b>a, 'heredoc markers in ' + ymlFile);
  const out = path.join(tmp, ymlFile.replace('.yml','.mjs'));
  fs.writeFileSync(out, y.slice(a,b).map(l=>l.replace(/^ {10}/,'')).join('\n'));
  return out;
}
function run(ymlFile, stub, env){
  const script = extract(ymlFile);
  fs.writeFileSync(path.join(tmp,'stub.json'), JSON.stringify(stub));
  const outFile = path.join(tmp,'calls.json'); try{ fs.unlinkSync(outFile); }catch(e){}
  const r = spawnSync('node', ['--import', path.join(__dirname,'wf/stub.mjs'), script], { env:Object.assign({}, process.env, { WF_STUB:path.join(tmp,'stub.json'), WF_OUT:outFile, GIST_ID:'G1', NTFY_TOPIC:'topic-abc', OWNER:'alice', REPO_NAME:'seatkeeper' }, env||{}), encoding:'utf8' });
  let calls = []; try{ calls = JSON.parse(fs.readFileSync(outFile,'utf8')); }catch(e){}
  return { code:r.status, out:r.stdout, err:r.stderr, calls, ntfy:calls.filter(c=>c.url.startsWith('https://ntfy.sh/')) };
}
const day = n => new Date(Date.UTC(2026,11,13)+n*864e5).toISOString().slice(0,10);   // today = 2026-12-13

(async()=>{
  // Build a real v2 payload through the app so field names can't drift from the workflows.
  const d = makeData({ club:'Rovers United', seatsN:3, fixturesN:4 });
  d.fixtures = [
    {id:'f1',opp:'Today FC',date:day(0),kickoff:'15:00',koStatus:'confirmed',score:''},
    {id:'f2',opp:'Soon Town',date:day(5),kickoff:'15:00',koStatus:'confirmed',score:''},
    {id:'f3',opp:'Later City',date:day(16),kickoff:'15:00',koStatus:'provisional',score:''},
    {id:'f4',opp:'Played Rovers',date:day(-8),kickoff:'15:00',koStatus:'confirmed',score:'1-0'}];
  const S = (status,extra)=>Object.assign({status,guestName:'',buyerName:'',recipientName:'',amount:'',note:'',ticketType:'adult',priceBasis:'std',contactId:'',paid:false}, extra||{});
  d.assignments = {
    f1:{ s1:S('attending'), s2:S('pending'), s3:S('pending') },
    f2:{ s1:S('pending'), s2:S('attending'), s3:S('exchanged') },
    f3:{ s1:S('pending'), s2:S('pending'), s3:S('pending') },
    f4:{ s1:S('pending'), s2:S('listed'), s3:S('guest',{guestName:'Pat',amount:'25'}) } };
  d.config.exchangeWindowDays = 14;
  const { w } = load(path.join(root,'index.html'), { beforeParse(win){ win.localStorage.setItem('sk:data', JSON.stringify(d)); } });
  await new Promise(r=>setTimeout(r,50));
  const payload = JSON.parse(JSON.stringify(w.buildPayload()));
  ok(payload.notify.timeZone, 'payload carries time zone');
  payload.notify.timeZone = 'Europe/London';
  const files = p => ({ 'seatkeeper.json': { content: JSON.stringify(p) } });
  const base = { now:'2026-12-13T12:00:00Z', files: files(payload) };

  // ---------- exchange reminder ----------
  let r = run('exchange-reminder.yml', base);
  eq(r.code, 0, 'exchange exit 0: ' + r.err);
  eq(r.ntfy.length, 1, 'one notification');
  let h = r.ntfy[0].headers, body = r.ntfy[0].body;
  ok(/^Rovers tickets: 2 fixtures need action$/.test(h.Title), 'title ' + h.Title);
  ok(/[^\x20-\x7E]/.test(h.Title) === false, 'title ASCII');
  eq(h.Priority, 'high', 'high priority when <=7 days');
  ok(/v Today FC - .*\(TODAY\): 2 Pending \(Holder 2, Holder 3\)/.test(body), 'today line:\n' + body);
  ok(/v Soon Town - .*\(in 5 days\): 1 Pending \(Holder 1\)/.test(body), 'soon line');
  ok(!/Later City/.test(body) && !/Played Rovers/.test(body), 'outside window / played excluded');
  ok(/List on the Ticket Exchange, or mark who is going\./.test(body), 'exchange name from app');
  eq(h.Click, 'https://alice.github.io/seatkeeper/'); eq(r.ntfy[0].url, 'https://ntfy.sh/topic-abc');
  ok(!/Manchester|MCFC|Neil|Maia/i.test(body + h.Title), 'no Man City wording');
  // window comes from the gist, not hard-coded
  let p2 = JSON.parse(JSON.stringify(payload)); p2.exchangeWindowDays = 3;
  r = run('exchange-reminder.yml', Object.assign({}, base, { files: files(p2) }));
  ok(/Today FC/.test(r.ntfy[0].body) && !/Soon Town/.test(r.ntfy[0].body), 'window 3 days honoured');
  p2.exchangeWindowDays = 30; r = run('exchange-reminder.yml', Object.assign({}, base, { files: files(p2) }));
  ok(/Later City/.test(r.ntfy[0].body), 'window 30 days honoured');
  // missing seat record counts as pending
  p2 = JSON.parse(JSON.stringify(payload)); delete p2.assignments.f2;
  r = run('exchange-reminder.yml', Object.assign({}, base, { files: files(p2) }));
  ok(/Soon Town - .*3 Pending \(Holder 1, Holder 2, Holder 3\)/.test(r.ntfy[0].body), 'no record = pending');
  // nothing to flag -> no push
  p2 = JSON.parse(JSON.stringify(payload)); ['f1','f2','f3'].forEach(f=>Object.keys(p2.assignments[f]).forEach(s=>p2.assignments[f][s].status='attending'));
  r = run('exchange-reminder.yml', Object.assign({}, base, { files: files(p2) }));
  eq(r.code, 0); eq(r.ntfy.length, 0, 'nothing due: no notification'); ok(/Nothing to flag/.test(r.out));
  // priority default when >7 days away
  p2 = JSON.parse(JSON.stringify(payload)); p2.exchangeWindowDays = 30;
  Object.keys(p2.assignments.f1).forEach(s=>p2.assignments.f1[s].status='attending'); Object.keys(p2.assignments.f2).forEach(s=>p2.assignments.f2[s].status='attending');
  r = run('exchange-reminder.yml', Object.assign({}, base, { files: files(p2) }));
  eq(r.ntfy[0].headers.Priority, 'default'); eq(r.ntfy[0].headers.Tags, 'ticket');
  // accents are transliterated in the (ASCII-only) header
  p2 = JSON.parse(JSON.stringify(payload)); p2.notify.club = 'Atlético Dëmo ⚽';
  r = run('exchange-reminder.yml', Object.assign({}, base, { files: files(p2) }));
  ok(/^Atletico Demo tickets:/.test(r.ntfy[0].headers.Title), 'ASCII title: ' + r.ntfy[0].headers.Title);
  // time zone: Auckland is already 14 Dec, so "today" shifts and the 13th is past
  p2 = JSON.parse(JSON.stringify(payload)); p2.notify.timeZone = 'Pacific/Auckland';
  r = run('exchange-reminder.yml', Object.assign({}, base, { files: files(p2) }));
  ok(!/Today FC/.test(r.ntfy[0].body) && /in 4 days/.test(r.ntfy[0].body), 'time zone from the app: ' + r.ntfy[0].body);
  p2.notify.timeZone = 'Not/AZone'; r = run('exchange-reminder.yml', Object.assign({}, base, { files: files(p2) }));
  eq(r.code, 0, 'bad time zone falls back to UTC');
  // user-page repo click URL
  r = run('exchange-reminder.yml', base, { REPO_NAME:'Alice.github.io' }); eq(r.ntfy[0].headers.Click, 'https://alice.github.io/');
  // gist file name fallback + raw fallback + failures
  r = run('exchange-reminder.yml', Object.assign({}, base, { files: { 'other.json': { content: JSON.stringify(payload) } } })); eq(r.ntfy.length, 1, 'falls back to first file');
  r = run('exchange-reminder.yml', Object.assign({}, base, { apiStatus:403, rawContent: JSON.stringify(payload) })); eq(r.ntfy.length, 1, 'raw fallback when API refuses');
  r = run('exchange-reminder.yml', Object.assign({}, base, { apiStatus:404 })); ok(r.code !== 0 && /Could not read gist/.test(r.err), 'unreadable gist fails loudly');
  r = run('exchange-reminder.yml', Object.assign({}, base, { ntfyStatus:500 })); ok(r.code !== 0 && /ntfy returned HTTP 500/.test(r.err), 'ntfy failure fails the run');
  r = run('exchange-reminder.yml', base, { GIST_ID:'' }); ok(r.code !== 0 && /GIST_ID/.test(r.err));
  r = run('exchange-reminder.yml', base, { NTFY_TOPIC:'' }); ok(r.code !== 0 && /NTFY_TOPIC/.test(r.err));
  const v1 = { app:'mancity-season-tickets', seats:['Neil'], assignments:{}, fixtureSnapshot:[{id:'f1',opp:'X',date:day(1),kickoff:''}] };
  r = run('exchange-reminder.yml', Object.assign({}, base, { files: { 'mancity-season-tickets.json': { content: JSON.stringify(v1) } } }));
  ok(r.code !== 0 && /not SeatKeeper v2/.test(r.err), 'v1 gist refused with a clear message: ' + r.err.split('\n').find(l=>/Error/.test(l)));
  p2 = JSON.parse(JSON.stringify(payload)); p2.fixtureSnapshot = [];
  r = run('exchange-reminder.yml', Object.assign({}, base, { files: files(p2) })); ok(r.code !== 0 && /no fixtures yet/.test(r.err));

  // ---------- settle reminder ----------
  r = run('settle-reminder.yml', base);
  eq(r.code, 0, 'settle exit 0: ' + r.err); eq(r.ntfy.length, 1);
  body = r.ntfy[0].body;
  ok(/Holder 1 Pending/.test(body) && /Holder 2 Listed/.test(body), 'pending + listed on played match:\n' + body);
  ok(/Holder 3 fee unpaid \(£25, Pat\)/.test(body), 'fee unpaid in the club currency (£)');
  ok(/2 seats with no final status and 1 fee not marked paid \(£25\)/.test(body), 'summary');
  ok(!/Today FC|Soon Town/.test(body), 'future games excluded; the match day itself is not yet "played"');
  ok(/^Rovers tickets: update your records \(1 match\)$/.test(r.ntfy[0].headers.Title));
  p2 = JSON.parse(JSON.stringify(payload)); p2.notify.currency = '€'; p2.assignments.f4.s3.paid = true;
  r = run('settle-reminder.yml', Object.assign({}, base, { files: files(p2) }));
  ok(!/fee unpaid/.test(r.ntfy[0].body) && /no final status/.test(r.ntfy[0].body), 'paid fee drops out');
  p2.assignments.f4 = { s1:S('attending'), s2:S('unused'), s3:S('exchanged') };
  r = run('settle-reminder.yml', Object.assign({}, base, { files: files(p2) })); eq(r.ntfy.length, 0, 'all settled: no push'); ok(/settled and paid/.test(r.out));
  p2 = JSON.parse(JSON.stringify(payload)); p2.notify.currency = '€';
  r = run('settle-reminder.yml', Object.assign({}, base, { files: files(p2) })); ok(/€25/.test(r.ntfy[0].body), 'euro club shows €');
  r = run('settle-reminder.yml', Object.assign({}, base, { files: { 'x.json': { content: JSON.stringify(v1) } } })); ok(r.code !== 0 && /not SeatKeeper v2/.test(r.err));
  // YAML sanity
  const yaml = fs.readFileSync(path.join(root,'.github/workflows/exchange-reminder.yml'),'utf8');
  ok(/cron: '0 8 \* \* \*'/.test(yaml) && /permissions: \{\}/.test(yaml), 'exchange cron 08:00 UTC, no permissions');
  ok(/cron: '30 10 \* \* \*'/.test(fs.readFileSync(path.join(root,'.github/workflows/settle-reminder.yml'),'utf8')), 'settle cron 10:30 UTC');
  ok(!/mancity|MCFC|Neil|Maia|Sarah|neilg/i.test(yaml + fs.readFileSync(path.join(root,'.github/workflows/settle-reminder.yml'),'utf8')), 'workflows club-neutral');
  console.log('PASS', pass, 'assertions');
})().catch(e=>{ console.error('FAIL', e.stack||e.message); process.exit(1); });
