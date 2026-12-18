'use strict';
(()=>{
const run=r=>r.ok?toast('Tersimpan & disinkronkan','ok'):toast(r.error,'err');
function render(){const s=Sim.state;if(Sim.error())$('err').textContent=Sim.error();
 const pt=Sim.paytable(5000),E=pt.rows.reduce((a,r)=>a+r.p*r.m,0);bindAll({...baseVals(s),rtp:(s.simulation.winRate*E).toFixed(1)+'%',rev:'rev '+s.metadata.revision});$('wr').style.setProperty('--v',s.simulation.winRate+'%');$('cfgBal').textContent=fmt(s.user.balance);
 if(document.activeElement!==$('wr')&&document.activeElement!==$('wrn')){$('wr').value=$('wrn').value=s.simulation.winRate}
 document.querySelectorAll('[data-preset]').forEach(b=>b.classList.toggle('on',b.dataset.preset===s.simulation.mode));
 document.querySelectorAll('[data-mult]').forEach(b=>b.classList.toggle('on',+b.dataset.mult===s.simulation.multiplier));
 fillRows($('logs'),s.systemLogs.slice(0,100).map(l=>[fmtTime(l.ts),{t:l.event,c:'ev '+(/Win/.test(l.event)?'pos':/Lose/.test(l.event)?'neg':/Reset|Balance|Preset|Changed/.test(l.event)?'warn':'')},l.winRate+'%',l.multiplier+'x',l.bet?fmt(l.bet):'-',l.result]))}
function setRate(v){const n=Number(v);if(v===''||!Number.isFinite(n)||n<0||n>100){toast('Win rate harus angka 0–100','err');render();return}run(Sim.setWinRate(n))}
document.addEventListener('DOMContentLoaded',()=>{
 $('wr').oninput=()=>{$('wrn').value=$('wr').value;$('wr').style.setProperty('--v',$('wr').value+'%')};$('wrn').oninput=()=>{if($('wrn').value!==''){$('wr').value=$('wrn').value;$('wr').style.setProperty('--v',$('wr').value+'%')}};
 $('wr').onchange=()=>setRate($('wr').value);$('wrn').onchange=()=>setRate($('wrn').value);
 document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>run(Sim.setPreset(b.dataset.preset)));
 document.querySelectorAll('[data-mult]').forEach(b=>b.onclick=()=>run(Sim.setMultiplier(+b.dataset.mult)));
 $('add').onclick=()=>{const v=$('amt').value;if(!/^\d+$/.test(v)){toast('Masukkan bilangan bulat positif','err');return}run(Sim.addBalance(Number(v)))};
 const guard=(msg,fn)=>async()=>{if(await confirmDlg(msg))run(fn())};
 $('zero').onclick=guard('Reset saldo virtual menjadi 0?',()=>Sim.setBalance(0,'Reset Balance'));
 $('restore').onclick=guard('Kembalikan saldo ke 100.000?',()=>Sim.setBalance(100000,'Restore Default Balance'));
 $('reset').onclick=guard('Hapus semua statistik & riwayat, kembalikan konfigurasi ke default?',()=>Sim.resetAll());
 $('batch').onclick=()=>{const p=Sim.state.simulation.winRate,o=Sim.batch(10000,p);$('batchOut').textContent=`10.000 spin simulasi pada ${p}% → hasil ${o.toFixed(2)}% (teoritis ${p}%). Tidak mengubah data.`};
 Sim.subscribe(render)});
})();
