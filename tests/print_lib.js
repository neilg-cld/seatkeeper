// Renders SeatKeeper's two print views to PDF in headless Chrome and reports page counts.
const fs = require('fs');
let chromium; try{ ({ chromium } = require('playwright-core')); }catch(e){ ({ chromium } = require(process.env.PW_PATH || '/home/claude/work/test/node_modules/playwright-core')); }

function makeData({ club='Rovers United', seatsN=4, fixturesN=19, rivals=[], currency={code:'GBP',symbol:'£'}, colours={primary:'#8B1A1A',secondary:'#F2C94C'}, phone='07700 900123', long=false }){
  const seats = Array.from({length:seatsN},(_,i)=>({ id:'s'+(i+1), name:'Holder '+(i+1), initials:'H'+(i+1), seatNo:'A'+(i+1), cost:500+i*10 }));
  const opps = ['Wolverhampton Wanderers','Brighton & Hove Albion','Tottenham Hotspur','Nottingham Forest','Sheffield Wednesday','Leicester City','Bristol Rovers','Plymouth Argyle','Blackburn Rovers','West Bromwich Albion'];
  const fixtures = Array.from({length:fixturesN},(_,i)=>{
    const d = new Date(Date.UTC(2026,7,15)+i*7*864e5);
    return { id:'f'+(i+1), opp:(long?opps[i%opps.length]:'Team '+(i+1))+(i>=opps.length&&long?' '+i:''), date:d.toISOString().slice(0,10), kickoff:i%5===0?'':'15:00', koStatus:i%3===0?'confirmed':'provisional', score:'' };
  });
  const assignments = {};
  const stat = ['pending','attending','guest','listed','sold','unused','exchanged','transferred'];
  fixtures.forEach((f,i)=>{ assignments[f.id] = {}; seats.forEach((s,j)=>{ assignments[f.id][s.id] = { status: stat[(i+j)%8], guestName:'',buyerName:'',recipientName:'',amount:'20',note:'',ticketType:'adult',priceBasis:'std',contactId:'',paid:false }; }); });
  return { schema:2, appVersion:'2.0.0', config:{ club:{name:club,short:club.split(' ')[0]}, colours, season:'2026/27', venue:{stadium:'Rover Park',stand:'North Stand',block:'N4',row:'F'}, currency, secondary:{on:false,code:'EUR',symbol:'€',rate:1,rateSetDate:''}, priceBases:[{id:'std',label:'Standard',cur:'primary'}], ticketTypes:[{id:'adult',label:'Adult',prices:{std:30}}], rivals, rivalLabel:'Derby', phoneUses:{on:true,min:10}, exchangeName:'Ticket Exchange', exchangeWindowDays:14, totalGames:0 }, settings:{contacts:[],reservationPhone:phone,fixtureDataCheckedOn:'2026-09-01'}, seats, fixtures, assignments };
}
async function render(browser, data, which, outPath){
  const ctx = await browser.newContext({ viewport:{width:900,height:1200} });
  const page = await ctx.newPage();
  await page.addInitScript(d=>{ try{ localStorage.setItem('sk:data', d); }catch(e){} }, JSON.stringify(data));
  await page.goto('file://' + require('path').resolve(__dirname,'../index.html'));
  await page.waitForTimeout(300);
  await page.evaluate(w=> w==='flyer' ? buildAvailablePrintView() : buildPrintView(), which);
  await page.emulateMedia({ media:'print' });
  await page.pdf({ path:outPath, preferCSSPageSize:true, printBackground:true });
  await ctx.close();
  const buf = fs.readFileSync(outPath).toString('latin1');
  const pages = (buf.match(/\/Type\s*\/Page[^s]/g)||[]).length;
  return pages;
}
async function launch(){ return chromium.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox'] }); }
module.exports = { makeData, render, launch };
