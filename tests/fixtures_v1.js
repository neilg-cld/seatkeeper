// Neil's v1 fixture list as it would appear in a v1.35+ gist (id, opp, date, kickoff)
const SNAP = [
 ['f1','Bournemouth','2026-08-23','14:00'],['f2','Coventry City','2026-09-05','15:00'],['f3','Sunderland','2026-09-19','15:00'],
 ['f4','Ipswich Town','2026-10-17','15:00'],['f5','Brighton & Hove Albion','2026-10-31','15:00'],['f6','Fulham','2026-11-21','12:30'],
 ['f7','Leeds United','2026-12-02','20:00'],['f8','Chelsea','2026-12-12','15:00'],['f9','Hull City','2026-12-19','15:00'],
 ['f10','Tottenham Hotspur','2027-01-02','15:00'],['f11','Nottingham Forest','2027-01-16','15:00'],['f12','Arsenal','2027-01-30','15:00'],
 ['f13','Newcastle United','2027-02-20','15:00'],['f14','Everton','2027-03-03','20:00'],['f15','Manchester United','2027-03-20','15:00'],
 ['f16','Crystal Palace','2027-04-17','15:00'],['f17','Brentford','2027-05-01','15:00'],['f18','Liverpool','2027-05-08','15:00'],
 ['f19','Aston Villa','2027-05-23','15:00']
].map(([id,opp,date,kickoff])=>({id,opp,date,kickoff}));

function seat(o){ return Object.assign({status:'pending',guestName:'',buyerName:'',recipientName:'',amount:'',note:'',ticketType:'adult',priceBasis:'fnf',contactId:'',paid:false}, o||{}); }
const NAMES = ['Neil','Sam','Maia','Sarah'];
function makeV1(){
  const assignments = {};
  SNAP.forEach(f=>{ assignments[f.id] = {}; NAMES.forEach(n=>{ assignments[f.id][n] = seat(); }); });
  assignments.f1.Neil = seat({status:'attending'});
  assignments.f1.Sam = seat({status:'guest', guestName:'Dave', amount:'20', paid:true, contactId:'c1'});
  assignments.f2.Maia = seat({status:'sold', buyerName:'Priya', ticketType:'child', priceBasis:'gbp', amount:'39', paid:false});
  assignments.f2.Sarah = seat({status:'exchanged'});
  assignments.f3.Neil = seat({status:'transferred', recipientName:'Joe', amount:'10', paid:false});
  assignments.f3.Sam = seat({status:'listed'});
  assignments.f4.Maia = seat({status:'unused'});
  return {
    app:'mancity-season-tickets', season:'2026/27', appVersion:'1.39.0', updatedAt:'2026-12-05T10:00:00.000Z',
    settings:{
      seasonLabel:'2026/27', totalGames:19, exchangeWindowDays:10, fxRate:1.17, fxRateSetDate:'2026-07-15',
      seatCost:{Neil:875,Sam:245,Maia:540,Sarah:875},
      resale:{adult:{gbp:58,eur:74,fnf:58},child:{gbp:27,eur:32,fnf:27},student:{gbp:45,eur:54,fnf:45}},
      kickoffs:{}, minPhoneUses:10,
      fixtureOverrides:{ f6:{koStatus:'confirmed'}, f1:{score:'3-1'}, f7:{date:'2026-12-03'} },
      fixtureDataCheckedOn:'2026-12-01',
      contacts:[{id:'c1',name:'Dave Whelan',phone:'087 123 4567'}], reservationPhone:'087 000 0000'
    },
    assignments, seats:NAMES, exchangeWindowDays:10,
    fixtureSnapshot: SNAP.map(f=> f.id==='f7' ? Object.assign({},f,{date:'2026-12-03'}) : f)
  };
}
module.exports = { SNAP, NAMES, makeV1, seat };
