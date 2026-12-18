const E=require('../src/engine.js');
const K=JSON.parse(process.argv[2]);
const base={...E.defaults(),faults:false,K};
for(const c of ['raffia','lined','boards','rpc','nestable','pod']){
 const o=E.run({...base,container:c,layers:['raffia','lined','boards'].includes(c)?5:7});
 console.log(c.padEnd(9),'tot',((o.mech+o.rot)*100).toFixed(1),'mech',(o.mech*100).toFixed(1),'rot',(o.rot*100).toFixed(1),'wl',(o.wl*100).toFixed(1),
 'L',o.grid.map(r=>(r.reduce((s,c)=>s+c.mech+c.rot,0)/3*100).toFixed(0)).join('/'),'pos',[0,1,2].map(j=>(o.grid.reduce((s,r)=>s+r[j].mech,0)/o.grid.length*100).toFixed(0)).join('/'),'T',o.Tfinal.toFixed(1),'shelf',(o.shelf*100).toFixed(0));
}
