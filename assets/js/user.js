'use strict';
(()=>{
let busy=false,sound=true,bet=5000,ac=null,auto=0,autoOn=false,turbo=false;
const wait=ms=>new Promise(r=>setTimeout(r,ms)),odds=x=>x>0?'1 : '+fmt(Math.round(100/x)):'—',pc=x=>x>=1?x.toFixed(2)+'%':x.toPrecision(2)+'%';
function tone(f,d,t='sine',g=.08,at=0){if(!sound)return;try{ac=ac||new AudioContext();const o=ac.createOscillator(),v=ac.createGain(),n=ac.currentTime+at;o.type=t;o.frequency.value=f;o.connect(v);v.connect(ac.destination);v.gain.setValueAtTime(g,n);v.gain.exponentialRampToValueAtTime(.0001,n+d);o.start(n);o.stop(n+d)}catch{}}
function chart(s){const c=$('chart'),w=c.width=c.clientWidth||600,h=c.height=160,x=c.getContext('2d'),d=s.history.filter(e=>e.type==='Win'||e.type==='Lose').map(e=>e.balanceAfter).reverse().slice(-100);x.clearRect(0,0,w,h);x.fillStyle='#9aa3b8';x.font='12px sans-serif';
 if(d.length<2){x.fillText('Belum cukup data spin untuk grafik.',10,20);return}
 const mx=Math.max(...d),mn=Math.min(...d),r=mx-mn||1;x.strokeStyle='#8b5cf6';x.lineWidth=2;x.beginPath();d.forEach((v,i)=>{const px=10+i*(w-20)/(d.length-1),py=h-15-(v-mn)/r*(h-35);i?x.lineTo(px,py):x.moveTo(px,py)});x.stroke();x.fillText(`Saldo setelah tiap spin (maks. 100 terakhir): ${fmt(mn)} – ${fmt(mx)}`,10,12)}
function extras(s){const p=Sim.paytable(bet),E=p.rows.reduce((a,r)=>a+r.p*r.m,0),t=p.rows[p.rows.length-1],w=s.simulation.winRate;return{rtp:(w*E).toFixed(1)+'%',avg:E.toFixed(2)+'x',top:t.m+'x',topc:odds(t.p*w),streak:String(p.streak)}}
function paytable(s){const p=Sim.paytable(bet),w=s.simulation.winRate;fillRows($('pay'),p.rows.map(r=>[r.m+'x',pc(r.p*100),odds(r.p*w),fmt(Math.round(bet*r.m))]));
 $('cond').textContent=`Kondisi aktif → mode: ×${p.mf} untuk tier ≥10x · taruhan ≥25.000: ×${p.bf} · kalah beruntun ${p.streak}x (≥5): ×${p.sf} · saldo ≥500.000: ×${p.lf}`}
function recent(s){const c=$('recent');c.replaceChildren();s.history.filter(e=>e.type==='Win'||e.type==='Lose').slice(0,14).forEach(e=>{const x=document.createElement('span'),w=e.type==='Win';x.className='chip '+(w?'win':'lose');x.textContent=w?e.result.slice(4):'✕';c.append(x)});if(!c.children.length)c.textContent='Belum ada hasil. Tekan SPIN.'}
function render(){const s=Sim.state;if(Sim.error())$('err').textContent=Sim.error();
 if(busy)return;
 bindAll({...baseVals(s),...extras(s)});paytable(s);recent(s);$('spin').disabled=bet>s.user.balance||autoOn;
 $('msg').textContent=bet>s.user.balance?'Saldo tidak cukup untuk taruhan ini. Pilih taruhan lebih kecil atau top up saldo virtual.':'';
 document.querySelectorAll('#bets .btn').forEach(b=>b.classList.toggle('on',+b.dataset.v===bet));
 const f=$('filter').value,rows=s.history.filter(e=>!f||e.type===f).slice(0,100).map(e=>[fmtTime(e.ts),e.type,e.bet?fmt(e.bet):'-',{t:e.result,c:e.type==='Win'?'pos':e.type==='Lose'?'neg':''},{t:e.delta?sgn(e.delta):'0',c:e.delta>0?'pos':e.delta<0?'neg':''}]);
 fillRows($('histBody'),rows);chart(s)}
async function doSpin(){if(busy)return null;const r=Sim.spin(bet);if(!r.ok){toast(r.error,'err');return null}
 const{win,payout,reels,mult}=r.result,rs=[0,1,2].map(i=>$('r'+i)),m=$('machine');busy=true;$('spin').disabled=true;m.classList.remove('win','lose');$('pop').className='pop';rs.forEach(e=>e.classList.add('spinning'));
 const t=setInterval(()=>rs.forEach(e=>{if(e.classList.contains('spinning'))e.textContent=Sim.SYMBOLS[Math.floor(Math.random()*6)]}),80); // kosmetik saja; hasil dari Sim.spin
 const k=turbo?.35:1;for(let i=0;i<3;i++){await wait((700+i*500+(i===2&&reels[0]===reels[1]?900:0))*k);rs[i].classList.remove('spinning');rs[i].textContent=reels[i];tone(300+i*120,.12,'square')}
 clearInterval(t);m.classList.add(win?'win':'lose');if(win){$('pop').textContent=(mult>=25?'MEGA WIN\n':mult>=10?'BIG WIN\n':'')+'×'+mult;$('pop').className='pop show'+(mult>=10?' big':'')}
 if(win)[523,659,784,1047].forEach((f,i)=>tone(f,.25,'triangle',.1,i*.1));else[220,165,110].forEach((f,i)=>tone(f,.3,'sawtooth',.06,i*.15));
 const ldw=win&&payout<r.result.bet;busy=false;render();toast(ldw?`MENANG ${mult}x tapi tetap rugi −${fmt(r.result.bet-payout)}`:win?`MENANG ${mult}x: hadiah kotor ${fmt(payout)}`:`KALAH: −${fmt(r.result.bet)}`,win&&!ldw?'ok':'err');return r.result}
async function runAuto(){const a=$('auto');a.classList.add('on');render();while(autoOn&&auto>0){a.textContent='STOP · '+(auto>999?'∞':auto);const x=await doSpin();if(!x)break;auto--;if(x.win&&x.mult>=10)break;if(Sim.state.user.balance<bet)break;await wait(turbo?300:900)}autoOn=false;a.textContent='AUTO';a.classList.remove('on');render();toast('Auto spin berhenti')}
document.addEventListener('DOMContentLoaded',()=>{
 Sim.BETS.forEach(v=>{const b=document.createElement('button');b.className='btn';b.dataset.v=v;b.textContent=fmt(v);b.onclick=()=>{if(autoOn)return;bet=v;render()};$('bets').append(b)});
 ['','Virtual Top-Up','Spin','Win','Lose','Admin Balance Adjustment','Simulation Reset'].forEach(v=>{const o=document.createElement('option');o.value=v;o.textContent=v||'Semua aktivitas';$('filter').append(o)});
 $('filter').onchange=render;$('clearFilter').onclick=()=>{$('filter').value='';render()};
 $('spin').onclick=doSpin;$('turbo').onclick=()=>{turbo=!turbo;$('turbo').classList.toggle('on',turbo)};
 $('auto').onclick=async()=>{if(autoOn){autoOn=false;$('auto').textContent='AUTO';return}const n=await pick('Auto spin: jumlah putaran (berhenti otomatis jika saldo habis atau menang ≥10x)',[10,25,50,100,'∞'].map(v=>({label:String(v),value:v==='∞'?9999:v})).concat([{label:'Batal',value:null}]));if(!n||busy)return;autoOn=true;auto=n;runAuto()};
 addEventListener('keydown',e=>{if(e.code==='Space'&&!e.target.closest('button,input,select,dialog')){e.preventDefault();if(!autoOn)doSpin()}});
 $('snd').onclick=()=>{sound=!sound;$('snd').textContent='🔊 Suara: '+(sound?'ON':'OFF')};
 $('topup').onclick=async()=>{const v=await pick('Top up saldo virtual (tanpa pembayaran)',[...Sim.TOPUPS.map(n=>({label:'+'+fmt(n)+' koin',value:n})),{label:'Batal',value:null}]);if(!v)return;const r=Sim.topUp(v);r.ok?toast('Top-up berhasil: +'+fmt(v)+' koin virtual','ok'):toast(r.error,'err')};
 Sim.subscribe(render);addEventListener('resize',()=>chart(Sim.state))});
})();
