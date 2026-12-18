const E=require('../src/engine.js');
const p=E.defaults();
let t=Date.now();
for(const c of ['raffia','lined','boards','rpc','nestable','pod']){
 const m=E.monteCarlo({...p,container:c,layers:['raffia','lined','boards'].includes(c)?5:7},60);
 console.log(c.padEnd(9),'mk',(m.marketable.mean*100).toFixed(1),(m.marketable.p10*100).toFixed(0),(m.marketable.p90*100).toFixed(0),'h',m.hours.mean.toFixed(1),m.hours.p90.toFixed(0),'profit/truck',Math.round(m.profit.mean/1000)+'k','trucks',m.trucks,'all',Math.round(m.profitAll/1000)+'k','cost/kg',m.costPerKg.toFixed(0),'acc',m.accidents);
}
console.log('ms',Date.now()-t);
const o=E.run({...p,container:'pod',layers:7,gimbal:{...p.gimbal,isoOn:false,reduce:0}});
console.log('pod no gimbal',(o.mech*100).toFixed(1));
const o2=E.run({...p,container:'rpc',layers:7,body:'reefer'});console.log('rpc reefer',(o2.mech*100).toFixed(1),(o2.rot*100).toFixed(1),o2.Tfinal.toFixed(1));
const o3=E.run({...p,container:'raffia',layers:5,seed:3});console.log(o3.evs);
