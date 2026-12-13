const { load } = require('./harness');
const assert = require('assert');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const eq = (a, b, m) => { assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m); pass++; };
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const GOOD = '{"fixtures":[{"opp":"Everton","date":"2026-08-22","kickoff":"15:00"}],"source":"premierleague.com","note":""}';

function mk(prov, replyFn, store){
  const calls = [];
  const t = load('../index.html', { beforeParse(win){ Object.entries(store||{}).forEach(([k,v])=>win.localStorage.setItem(k,v)); win.localStorage.setItem('sk:aiProvider', prov); },
    fetch: async (url, init)=>{ calls.push({ url, headers:init.headers, body:JSON.parse(init.body) }); return replyFn(calls.length, url); } });
  return { w:t.w, calls };
}
const J = (status, obj)=>({ ok:status<300, status, json:async()=>obj });

(async()=>{
  // ---------- OpenAI ----------
  let { w, calls } = mk('openai', ()=>J(200,{ status:'completed', output:[{type:'web_search_call'},{type:'message',content:[{type:'output_text',text:GOOD}]}] }), {'sk:openaiKey':'sk-proj-abc'}); await sleep(30);
  let r = await w.aiRequest('hello', 500);
  eq(r.text, GOOD); eq(r.truncated, false);
  eq(calls[0].url, 'https://api.openai.com/v1/responses');
  eq(calls[0].headers.Authorization, 'Bearer sk-proj-abc');
  eq(calls[0].body.model, 'gpt-5.5'); eq(calls[0].body.tools, [{type:'web_search'}]);
  ok(!('temperature' in calls[0].body), 'no temperature (openai)'); ok(calls[0].body.max_output_tokens >= 6000, 'room for reasoning tokens');
  await w.aiRequest('x', 100, { noTools:true }); ok(!('tools' in calls[1].body), 'noTools respected');
  // custom model id; no reasoning param on a non-reasoning id
  w.localStorage.setItem('sk:aiModel.openai','my-custom-model'); await w.aiRequest('x',100); ok(!calls[2].body.reasoning && calls[2].body.model === 'my-custom-model', 'custom model, no reasoning param');
  ({ w, calls } = mk('openai', ()=>J(200,{ status:'incomplete', incomplete_details:{reason:'max_output_tokens'}, output:[{type:'message',content:[{type:'output_text',text:'{"fix'}]}] }), {'sk:openaiKey':'sk-x'}));
  r = await w.aiRequest('x',100); eq(r.truncated, true, 'openai truncation detected');
  for(const [st,body,code] of [[401,{error:{message:'Incorrect API key',code:'invalid_api_key'}},'bad-key'],[429,{error:{message:'You exceeded your current quota',code:'insufficient_quota'}},'no-credit'],[429,{error:{message:'Rate limit reached'}},'rate-limited'],[404,{error:{message:'The model `zzz` does not exist'}},'bad-model']]){
    ({ w } = mk('openai', ()=>J(st,body), {'sk:openaiKey':'sk-x'}));
    try{ await w.aiRequest('x',100); ok(false,'should throw'); }catch(e){ eq(e.code, code, 'openai '+st); }
  }

  // ---------- Google ----------
  ({ w, calls } = mk('google', ()=>J(200,{ candidates:[{ content:{parts:[{text:'{"a":'},{text:'1}'}]}, finishReason:'STOP' }] }), {'sk:googleKey':'AIzaTEST'})); await sleep(30);
  r = await w.aiRequest('hi', 500);
  eq(r.text, '{"a":\n1}'); eq(r.truncated, false);
  eq(calls[0].url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent');
  eq(calls[0].headers['x-goog-api-key'], 'AIzaTEST'); ok(!/AIzaTEST/.test(calls[0].url), 'key never in the URL');
  eq(calls[0].body.tools, [{google_search:{}}]); ok(!JSON.stringify(calls[0].body).includes('temperature'), 'no temperature (google)');
  ({ w } = mk('google', ()=>J(200,{ candidates:[{ content:{parts:[{text:'{'}]}, finishReason:'MAX_TOKENS' }] }), {'sk:googleKey':'AIza1'})); r = await w.aiRequest('x',10); eq(r.truncated, true);
  for(const [st,body,code] of [[400,{error:{message:'API key not valid. Please pass a valid API key.',status:'INVALID_ARGUMENT'}},'bad-key'],[403,{error:{message:'denied'}},'bad-key'],[429,{error:{message:'Quota exceeded',status:'RESOURCE_EXHAUSTED'}},'no-credit'],[404,{error:{message:'models/zzz is not found'}},'bad-model']]){
    ({ w } = mk('google', ()=>J(st,body), {'sk:googleKey':'AIza1'}));
    try{ await w.aiRequest('x',100); ok(false,'should throw'); }catch(e){ eq(e.code, code, 'google '+st); }
  }

  // ---------- Anthropic: current model, bounded search ----------
  ({ w, calls } = mk('anthropic', ()=>J(200,{ content:[{type:'text',text:'ok'}], stop_reason:'end_turn' }), {'sk:anthropicKey':'sk-ant-x'}));
  await w.aiRequest('x',100); eq(calls[0].body.model,'claude-sonnet-5-5'); ok(calls[0].body.tools[0].max_uses === 8 && !('temperature' in calls[0].body), 'anthropic shape');
  eq(calls[0].headers['anthropic-dangerous-direct-browser-access'], 'true');
  // keys are separate per provider, and the default provider is Anthropic
  eq(w.aiProvider(), 'anthropic'); w.localStorage.setItem('sk:openaiKey','sk-o'); eq(w.aiKey(), 'sk-ant-x', 'other provider key not used');
  // network failure gets a readable message
  ({ w } = mk('anthropic', ()=>{ throw new Error('Failed to fetch'); }, {'sk:anthropicKey':'sk-ant-x'}));
  try{ await w.aiRequest('x',1); ok(false); }catch(e){ eq(e.code,'network'); ok(/could not reach Claude/.test(e.message)); }

  // ---------- settings block: provider switch, key validation, model choice, nothing synced ----------
  ({ w } = mk('anthropic', ()=>J(200,{}), {})); await sleep(30);
  w.document.body.insertAdjacentHTML('beforeend', '<div id="host"></div>');
  w.window.rr = ()=>{ w.document.getElementById('host').innerHTML = w.aiBlockHTML('t','rr'); };
  w.rr();
  const val = (id,v)=>{ w.document.getElementById(id).value = v; };
  val('t-provider','openai'); w.aiProviderChanged('t','rr'); eq(w.aiProvider(),'openai');
  ok(/OpenAI/.test(w.document.getElementById('host').textContent) && /GPT-5.5/.test(w.document.getElementById('host').innerHTML), 'block re-rendered for OpenAI');
  val('t-key','AIza-wrong-provider'); ok(/does not look like a ChatGPT key/.test(w.aiCollect('t')), 'wrong-provider key rejected');
  val('t-key','sk-proj-1'); val('t-model','__custom'); val('t-custom','gpt-test-9'); eq(w.aiCollect('t'),''); eq(w.aiModelId(),'gpt-test-9'); eq(w.aiKey(),'sk-proj-1');
  w.rr(); eq(w.document.getElementById('t-custom').value,'gpt-test-9'); ok(!w.document.getElementById('host').innerHTML.includes('sk-proj-1'), 'saved key never written back into the page');
  val('t-model','gpt-5.4-mini'); w.aiCollect('t'); eq(w.aiModelId(),'gpt-5.4-mini');
  val('t-model','gpt-5.5'); w.aiCollect('t'); eq(w.localStorage.getItem('sk:aiModel.openai'), null, 'default model is stored as "use default"');
  val('t-provider','google'); w.aiProviderChanged('t','rr'); val('t-key','AIzaGood'); eq(w.aiCollect('t'),''); eq(w.aiKey(),'AIzaGood');
  const payload = JSON.stringify(w.buildPayload()), snap = JSON.stringify(w.localSnapshot());
  ok(!/sk-proj-1|AIzaGood|sk-ant|aiProvider|aiModel/.test(payload + snap), 'keys, provider and model never in the payload or backups');

  // ---------- default source is the Premier League site ----------
  const pl = w.buildFixtureBuildPrompt('Liverpool','2026/27','','');
  ok(/premierleague\.com/.test(pl) && /cross-check/.test(pl) && /Liverpool/.test(pl), 'PL club: premierleague.com first');
  const other = w.buildFixtureBuildPrompt('Dublin Harps','2026/27','League of Ireland Premier Division','');
  ok(!/premierleague\.com/.test(other) && /official website of the competition \(League of Ireland Premier Division\)/.test(other), 'non-PL club: competition site, no PL');
  ok(!/premierleague\.com/.test(w.buildFixtureBuildPrompt('Liverpool','2026/27','Champions League','')), 'PL club in another competition: not forced to the PL site');
  console.log('PASS', pass, 'assertions');
})().catch(e=>{ console.error('FAIL', e.stack||e.message); process.exit(1); });
