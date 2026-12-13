const { load } = require('./harness');
const { makeV1 } = require('./fixtures_v1');
const assert = require('assert');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const norm = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const eq = (a, b, m) => { assert.deepStrictEqual(norm(a), norm(b), m); pass++; };
const file = process.argv[2] || '../index.html';
const set = (w,id,v)=>{ const el = w.document.getElementById(id); assert.ok(el,'missing #'+id); el.value = v; };

(async()=>{
  const { w } = load(file);
  await new Promise(r=>setTimeout(r,30));
  const W = '#FFFFFF';

  // contrast guarantees for every preset
  const presets = w.eval('PL_CLUBS');
  eq(presets.length, 20, '20 clubs');
  presets.forEach(([n,p,s])=>{
    const t = w.computeTheme(p,s);
    ok(w.contrastRatio(t.navy,W) >= 4.5, n+' header text contrast '+w.contrastRatio(t.navy,W));
    ok(w.contrastRatio(t.sky,t.navy) >= 2.95, n+' accent on header '+w.contrastRatio(t.sky,t.navy));
    ok(w.contrastRatio(t.skyDeep,W) >= 4.49, n+' accent on white '+w.contrastRatio(t.skyDeep,W));
  });
  // property test: random colours always satisfy the guarantees
  let seed = 12345; const rnd = ()=>{ seed = (seed*1664525+1013904223)>>>0; return seed/4294967296; };
  const rh = ()=>'#'+[0,0,0].map(()=>Math.floor(rnd()*256).toString(16).padStart(2,'0')).join('');
  let worstH = 99, worstA = 99, worstD = 99;
  for(let i=0;i<500;i++){
    const t = w.computeTheme(rh(), rh());
    worstH = Math.min(worstH, w.contrastRatio(t.navy,W));
    worstA = Math.min(worstA, w.contrastRatio(t.sky,t.navy));
    worstD = Math.min(worstD, w.contrastRatio(t.skyDeep,W));
  }
  ok(worstH >= 4.5 && worstA >= 2.95 && worstD >= 4.49, `500 random palettes: ${worstH.toFixed(2)} / ${worstA.toFixed(2)} / ${worstD.toFixed(2)}`);
  // garbage input falls back
  const g = w.computeTheme('nope', null);
  ok(w.contrastRatio(g.navy,W) >= 4.5, 'garbage input safe');
  // notes explain adjustments
  ok(w.computeTheme('#FFFFFF','#000000').notes.length >= 1, 'notes for white/black');
  eq(w.computeTheme('#6CABDD','#1C2C5B').navy, '#1C2C5B', 'light primary swaps to dark secondary');

  // preset lookup + aliases
  eq(w.clubPreset('Man City FC').name, 'Manchester City');
  eq(w.clubPreset('spurs').name, 'Tottenham Hotspur');
  eq(w.clubPreset('AFC Bournemouth').name, 'Bournemouth');
  eq(w.clubPreset('Brighton').name, 'Brighton & Hove Albion');
  eq(w.clubPreset('Rovers United'), null);

  // applyTheme sets variables
  w.eval("config.colours={primary:'#6CABDD',secondary:'#1C2C5B'}; applyTheme();");
  const st = w.document.documentElement.style;
  eq(st.getPropertyValue('--navy').toUpperCase(), '#1C2C5B');
  eq(st.getPropertyValue('--sky').toUpperCase(), '#6CABDD');
  eq(w.document.querySelector('meta[name="theme-color"]').getAttribute('content').toUpperCase(), '#1C2C5B');

  // status colours untouched by theming
  const css = w.document.querySelector('style').textContent;
  ['c-pending','c-attending','c-guest','c-listed','c-sold','c-unused','c-exchanged','c-transferred'].forEach(c=>{
    const m = css.match(new RegExp('\\.'+c+'\\{[^}]*\\}')); ok(m && !/var\(--(sky|navy)/.test(m[0]), c+' fixed');
  });
  const bgs = ['c-attending','c-guest','c-listed','c-sold','c-exchanged','c-transferred'].map(c=>css.match(new RegExp('\\.'+c+'\\{background:(#[0-9A-Fa-f]{6})'))[1]);
  eq(new Set(bgs).size, bgs.length, 'status backgrounds distinct');
  ok(!/#101C33|#6CABDD|#3E86C4/i.test(css), 'no Man City hex literals left in the stylesheet');

  // ---- wizard: typing a known club auto-applies, manual choice sticks ----
  const w2 = load(file).w; await new Promise(r=>setTimeout(r,30));
  w2.wizChoose('new');
  set(w2,'wc-name','Leeds United'); w2.wizClubNameChanged();
  eq(w2.document.getElementById('wc-c1').value.toUpperCase(), '#1D428A', 'preset applied');
  ok(/Use .* colours|wiz-preview/.test(w2.document.getElementById('wizColourTools').innerHTML), 'preview drawn');
  set(w2,'wc-c1','#112233'); w2.wizColoursTouched();
  set(w2,'wc-name','Liverpool'); w2.wizClubNameChanged();
  eq(w2.document.getElementById('wc-c1').value.toUpperCase(), '#112233', 'manual choice not overwritten');
  ok(w2.document.getElementById('wizColourTools').innerHTML.includes('Use Liverpool colours'), 'offers preset button instead');
  ok(/Get a suggestion from Claude/.test(w2.document.getElementById('wizColourTools').innerHTML), 'no key: optional key box');

  // ---- AI palette (mocked fetch) ----
  const reqs = [];
  function mk(replyText, status=200, errMsg){
    return load(file, { beforeParse(win){ win.localStorage.setItem('sk:anthropicKey','sk-ant-x'); }, fetch: async (url, init)=>{
      reqs.push({url, init});
      if(status!==200) return { ok:false, status, json: async()=>({error:{message:errMsg||'x'}}) };
      return { ok:true, status:200, json: async()=>({ content:[{type:'text', text:replyText}], stop_reason:'end_turn' }) };
    }}).w;
  }
  let w3 = mk('```json\n{"primary":"#8b1a1a","secondary":"f2c94c","unsure":false}\n```');
  await new Promise(r=>setTimeout(r,30));
  let pal = await w3.aiPalette('Rovers United');
  eq([pal.primary,pal.secondary,pal.unsure], ['#8B1A1A','#F2C94C',false]);
  const body = JSON.parse(reqs[0].init.body);
  ok(!('temperature' in body), 'no temperature'); ok(!('tools' in body), 'no web search tools for palette');
  eq(reqs[0].init.headers['anthropic-dangerous-direct-browser-access'], 'true');
  eq(reqs[0].init.headers['x-api-key'], 'sk-ant-x');
  ok(/Rovers United/.test(body.messages[0].content));
  w3 = mk('{"primary":"#112233","secondary":"#445566","unsure":true'); // truncated JSON repaired
  await new Promise(r=>setTimeout(r,30));
  pal = await w3.aiPalette('Mystery FC'); eq(pal.unsure, true);
  w3 = mk('I think it is red and white');
  await new Promise(r=>setTimeout(r,30));
  await w3.aiPalette('X').then(()=>assert.fail('should reject'), e=>ok(/JSON|valid/.test(e.message), 'non-JSON rejected: '+e.message));
  w3 = mk('', 401);
  await new Promise(r=>setTimeout(r,30));
  await w3.aiPalette('X').then(()=>assert.fail('should reject'), e=>eq(e.code,'bad-key'));
  w3 = mk('', 400, 'Your credit balance is too low');
  await new Promise(r=>setTimeout(r,30));
  await w3.aiPalette('X').then(()=>assert.fail('should reject'), e=>eq(e.code,'no-credit'));

  // wizard AI button end to end
  w3 = mk('{"primary":"#8B1A1A","secondary":"#F2C94C","unsure":false}');
  await new Promise(r=>setTimeout(r,30));
  w3.wizChoose('new'); set(w3,'wc-name','Rovers United'); w3.wizColourTools();
  await w3.wizAskPalette();
  ok(w3.document.getElementById('wizColourTools').innerHTML.includes('#8B1A1A / #F2C94C'), 'suggestion shown, not applied');
  eq(w3.document.getElementById('wc-c1').value.toUpperCase(), '#1E293B', 'not auto-applied');
  ok(/Check it looks right/.test(w3.document.getElementById('wc-ai-msg').textContent), 'verify wording');
  w3.wizUseSuggested();
  eq(w3.document.getElementById('wc-c1').value.toUpperCase(), '#8B1A1A', 'applied on request');

  // v1 import for Man City applies the preset colours
  const v1 = makeV1();
  const w4 = load(file).w; await new Promise(r=>setTimeout(r,30));
  w4.eval(`wiz.v1=${JSON.stringify(v1)}; wiz.v1x={club:{name:'Manchester City',short:'City'},venue:{stadium:'',stand:'',block:'',row:''},seats:{Neil:{initials:'NG',seatNo:''},Sam:{initials:'SG',seatNo:''},Maia:{initials:'MG',seatNo:''},Sarah:{initials:'SB',seatNo:''}}}; wiz.steps=['v1review']; wiz.i=0; wizRender();`);
  ok(w4.eval('wizImportV1()'), 'import ok');
  eq(w4.eval('config.colours'), {primary:'#6CABDD', secondary:'#1C2C5B'});
  console.log('PASS', pass, 'assertions');
})().catch(e=>{ console.error('FAIL', e.stack||e.message); process.exit(1); });
