'use strict';
/* Core: state manager + storage + sync + simulation engine + UI helpers (global `Sim`). */
const Sim=(()=>{
const KEY='judolSim.state',CH='judol-simulation-channel',SCHEMA=1,CAP=500;
const BETS=[5000,10000,25000,50000],TOPUPS=[50000,100000,500000],MULTS=[2,5,10,100],SYMBOLS=['💎','🍒','🍋','🔔','7️⃣','💀'];
const MODES={PANCINGAN:{winRate:80,multiplier:100,label:'MODE PANCINGAN · High Win Probability'},FAIR:{winRate:50,multiplier:100,label:'MODE ADIL · Balanced Probability'},RUNGKAD:{winRate:5,multiplier:100,label:'MODE RUNGKAD · Low Win Probability'},CUSTOM:{label:'CUSTOM · diatur manual'}};
const fresh=()=>({schema:SCHEMA,user:{balance:100000},simulation:{winRate:50,multiplier:100,mode:'FAIR'},statistics:{totalSpins:0,totalWins:0,totalLosses:0,totalBet:0,totalPayout:0},history:[],systemLogs:[],metadata:{revision:1,updatedAt:null}});
const num=(v,lo,hi)=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi;
const valid=s=>{try{return s.schema===SCHEMA&&num(s.user.balance,0,1e12)&&num(s.simulation.winRate,0,100)&&MULTS.includes(s.simulation.multiplier)&&s.simulation.mode in MODES&&['totalSpins','totalWins','totalLosses','totalBet','totalPayout'].every(k=>num(s.statistics[k],0,1e15))&&Array.isArray(s.history)&&Array.isArray(s.systemLogs)&&num(s.metadata.revision,1,1e12)}catch{return false}};
let storageError=null;
const load=()=>{try{const raw=localStorage.getItem(KEY);if(raw===null)return fresh();const s=JSON.parse(raw);if(valid(s))return s;storageError='Data tersimpan rusak. Memakai data default.'}catch(e){storageError='LocalStorage tidak dapat dibaca: '+e.message}return fresh()};
const save=s=>{try{localStorage.setItem(KEY,JSON.stringify(s));return true}catch(e){storageError='Gagal menyimpan data: '+e.message;return false}};
const rand=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const randInt=n=>Math.floor(rand()*n);
const uid=()=>Date.now().toString(36)+Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>b.toString(16).padStart(2,'0')).join('');
const ID=uid(),subs=new Set();let state=load(),bc=null;
try{bc=new BroadcastChannel(CH)}catch{}
const emit=()=>subs.forEach(f=>{try{f(state)}catch(e){console.error(e)}});
const sync=()=>{const s=load();if(s.metadata.revision!==state.metadata.revision){state=s;emit()}};
if(bc)bc.onmessage=e=>{if(e.data&&e.data.from!==ID)sync()};
addEventListener('storage',e=>{if(e.key===KEY||e.key===null)sync()}); // fallback tanpa BroadcastChannel
/* Semua perubahan: baca state terbaru -> ubah -> revision+1 -> simpan -> broadcast (anti race antar-tab). */
function mutate(type,fn){try{const s=load(),rev=s.metadata.revision,result=fn(s);s.metadata.revision=rev+1;s.metadata.updatedAt=Date.now();if(!save(s))return{ok:false,error:storageError};state=s;if(bc)bc.postMessage({type,rev:s.metadata.revision,from:ID});emit();return{ok:true,result}}catch(e){return{ok:false,error:e.message}}}
const log=(s,event,x={})=>{s.systemLogs.unshift({id:uid(),ts:Date.now(),event,winRate:s.simulation.winRate,multiplier:s.simulation.multiplier,bet:null,result:'-',...x});s.systemLogs.length=Math.min(s.systemLogs.length,CAP)};
const hist=(s,type,x={})=>{s.history.unshift({id:uid(),ts:Date.now(),type,bet:0,result:'-',delta:0,balanceAfter:s.user.balance,...x});s.history.length=Math.min(s.history.length,CAP)};
const reelsFor=win=>{if(win){const y=SYMBOLS[randInt(5)];return[y,y,y]}if(rand()<.4){const y=SYMBOLS[randInt(5)];let z;do z=SYMBOLS[randInt(6)];while(z===y);return[y,y,z]}let r;do r=[0,0,0].map(()=>SYMBOLS[randInt(6)]);while(r[0]===r[1]&&r[1]===r[2]);return r};
const intIn=(n,lo,hi)=>{if(!Number.isInteger(n)||n<lo||n>hi)throw Error(`Nominal harus bilangan bulat ${lo}–${hi}`);return n};
/* Multiplier acak: bobot dasar per tier, lalu disesuaikan kondisi. Tier >=10x sangat langka. */
const BASE=[[.5,20],[1.2,50],[1.5,22],[2,8],[3,4],[5,1.5],[10,.12],[25,.01],[100,.0004]]; /* bobot relatif; tier >=10x sangat langka; tier <1x = 'menang semu' (LDW) */
function tiers(s,bet){const{multiplier:cap,mode}=s.simulation;let streak=0;for(const e of s.history){if(e.type==='Win')break;if(e.type==='Lose')streak++}
 const mf=mode==='PANCINGAN'?2:mode==='RUNGKAD'?.25:1,bf=bet>=25000?.5:1,sf=streak>=5?2:1,lf=s.user.balance>=500000?.3:1; // mode, ukuran taruhan, kalah beruntun
 const w=BASE.filter(([m])=>m<=cap).map(([m,x])=>[m,m>=10?x*mf*bf*sf*lf:x]),T=w.reduce((a,b)=>a+b[1],0);
 return{rows:w.map(([m,x])=>({m,p:x/T})),streak,mf,bf,sf,lf}}
const api={
 get state(){return state},BETS,TOPUPS,MULTS,SYMBOLS,MODES,error:()=>storageError,
 paytable:b=>tiers(state,b),subscribe(f){subs.add(f);f(state)},
 actualRate:st=>st.totalSpins?st.totalWins/st.totalSpins*100:0,
 topUp:n=>mutate('BALANCE_UPDATED',s=>{if(!TOPUPS.includes(n))throw Error('Nominal top-up tidak valid');s.user.balance+=n;hist(s,'Virtual Top-Up',{result:'Top-Up',delta:n});log(s,'Virtual Top-Up',{result:'+'+n})}),
 spin:bet=>mutate('SPIN_COMPLETED',s=>{ // satu-satunya fungsi penentu hasil
  if(!BETS.includes(bet))throw Error('Nominal taruhan tidak valid');if(bet>s.user.balance)throw Error('Saldo tidak mencukupi');
  const{winRate,multiplier,mode}=s.simulation,roll=rand()*100,win=roll<winRate,tt=tiers(s,bet),u=rand();let mult=tt.rows[tt.rows.length-1].m,a=0;for(const x of tt.rows){a+=x.p;if(u<a){mult=x.m;break}}const payout=win?Math.round(bet*mult):0,st=s.statistics;
  s.user.balance-=bet;hist(s,'Spin',{bet,result:'Taruhan dipotong',delta:-bet});
  s.user.balance+=payout;st.totalSpins++;st.totalBet+=bet;st.totalPayout+=payout;win?st.totalWins++:st.totalLosses++;
  const cfg={winRate,cap:multiplier,mode,roll:+roll.toFixed(4),mult:win?mult:null,streak:tt.streak};
  hist(s,win?'Win':'Lose',{bet,result:win?`WIN ${mult}x`:'LOSE',delta:payout,cfg});
  log(s,'User Spin',{bet,result:`roll ${roll.toFixed(2)} vs ${winRate}%`});log(s,win?'User Win':'User Lose',{bet,result:win?`+${payout} (kotor, ${mult}x)`:'0'});
  return{win,payout,bet,mult,reels:reelsFor(win),roll}}),
 setWinRate:v=>mutate('CONFIG_UPDATED',s=>{if(!num(v,0,100))throw Error('Win rate harus 0–100');const o=s.simulation.winRate;s.simulation.winRate=v;s.simulation.mode='CUSTOM';log(s,'Win Rate Changed',{result:`${o}% → ${v}%`})}),
 setMultiplier:v=>mutate('CONFIG_UPDATED',s=>{if(!MULTS.includes(v))throw Error('Multiplier tidak valid');const o=s.simulation.multiplier;s.simulation.multiplier=v;log(s,'Multiplier Changed',{result:`${o}x → ${v}x`})}),
 setPreset:k=>mutate('CONFIG_UPDATED',s=>{const m=MODES[k];if(!m||!m.winRate)throw Error('Preset tidak dikenal');Object.assign(s.simulation,{winRate:m.winRate,multiplier:m.multiplier,mode:k});log(s,'Preset Changed',{result:m.label})}),
 addBalance:n=>mutate('BALANCE_UPDATED',s=>{intIn(n,1,1e9);s.user.balance+=n;hist(s,'Admin Balance Adjustment',{result:'Add Balance',delta:n});log(s,'Balance Adjusted',{result:'+'+n})}),
 setBalance:(n,label)=>mutate('BALANCE_UPDATED',s=>{const d=n-s.user.balance;s.user.balance=n;hist(s,'Admin Balance Adjustment',{result:label,delta:d});log(s,'Balance Adjusted',{result:label})}),
 resetAll:()=>mutate('SIMULATION_RESET',s=>{Object.assign(s,fresh());hist(s,'Simulation Reset',{result:'Reset'});log(s,'Simulation Reset',{result:'Data & konfigurasi default'})}),
 batch:(n,p)=>{let w=0;for(let i=0;i<n;i++)if(rand()*100<p)w++;return w/n*100} // uji statistik, tidak menyentuh state
};
return api})();

/* ---- UI helpers ---- */
const $=id=>document.getElementById(id),fmt=n=>Number(n).toLocaleString('id-ID'),fmtTime=t=>new Date(t).toLocaleString('id-ID');
const sgn=n=>(n>0?'+':n<0?'−':'')+fmt(Math.abs(n));
function toast(msg,kind=''){let c=$('toasts');if(!c){c=document.createElement('div');c.id='toasts';document.body.append(c)}const t=document.createElement('div');t.className='toast '+kind;t.textContent=msg;c.append(t);setTimeout(()=>t.remove(),3500)}
function pick(title,opts){return new Promise(res=>{const d=document.createElement('dialog'),h=document.createElement('h3'),b=document.createElement('div');h.textContent=title;b.className='row';opts.forEach(o=>{const x=document.createElement('button');x.textContent=o.label;x.className='btn '+(o.cls||'');x.onclick=()=>{d.close();res(o.value)};b.append(x)});d.append(h,b);d.oncancel=()=>res(null);d.onclose=()=>d.remove();document.body.append(d);d.showModal()})}
const confirmDlg=m=>pick(m,[{label:'Ya, lanjutkan',value:true,cls:'danger'},{label:'Batal',value:false}]);
function fillRows(tb,rows){tb.replaceChildren();rows.forEach(r=>{const tr=document.createElement('tr');r.forEach(c=>{const td=document.createElement('td');if(c&&typeof c==='object'){td.textContent=c.t;td.className=c.c||''}else td.textContent=c;tr.append(td)});tb.append(tr)})}
function bindAll(vals){document.querySelectorAll('[data-bind]').forEach(e=>{const v=vals[e.dataset.bind];if(v!==undefined)e.textContent=v})}
function baseVals(s){const st=s.statistics,net=st.totalPayout-st.totalBet;return{balance:fmt(s.user.balance),spins:fmt(st.totalSpins),wins:fmt(st.totalWins),losses:fmt(st.totalLosses),rate:Sim.actualRate(st).toFixed(2)+'%',bet:fmt(st.totalBet),payout:fmt(st.totalPayout),net:sgn(net),cfgWin:s.simulation.winRate+'%',cfgMult:'maks '+s.simulation.multiplier+'x',cfgMode:Sim.MODES[s.simulation.mode].label}}
