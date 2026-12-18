const E=require('../src/engine.js');
const base={...E.defaults(),faults:false};
const tgt=[0.50,0.37,0.37,0.37,0.46];
function f(x){const K={kv:Math.exp(x[0]),ks:Math.exp(x[1]),kc:Math.exp(x[2]),kl:0.004};
 const a=E.run({...base,container:'raffia',layers:5,K});
 let e=0; a.grid.forEach((row,i)=>{const m=row.reduce((s,c)=>s+c.mech+c.rot,0)/3; e+=(m-tgt[i])**2;});
 const b=E.run({...base,container:'rpc',layers:7,K}); const bt=b.mech+b.rot; e+=4*(bt-0.0492)**2;
 // keep lateral a modest share: penalty if kl dominates
 return e;}
// Nelder-Mead
function nm(f,x0,it=400){let n=x0.length;let S=[x0];for(let i=0;i<n;i++){let y=x0.slice();y[i]+=0.7;S.push(y);}
 let F=S.map(f);for(let k=0;k<it;k++){let idx=[...S.keys()].sort((a,b)=>F[a]-F[b]);S=idx.map(i=>S[i]);F=idx.map(i=>F[i]);
 let c=Array(n).fill(0);for(let i=0;i<n;i++)for(let j=0;j<n;j++)c[j]+=S[i][j]/n;
 let xr=c.map((v,j)=>v+(v-S[n][j]));let fr=f(xr);
 if(fr<F[0]){let xe=c.map((v,j)=>v+2*(v-S[n][j]));let fe=f(xe);if(fe<fr){S[n]=xe;F[n]=fe}else{S[n]=xr;F[n]=fr}}
 else if(fr<F[n-1]){S[n]=xr;F[n]=fr}
 else{let xc=c.map((v,j)=>v+0.5*(S[n][j]-v));let fc=f(xc);if(fc<F[n]){S[n]=xc;F[n]=fc}else{for(let i=1;i<=n;i++){S[i]=S[i].map((v,j)=>S[0][j]+0.5*(v-S[0][j]));F[i]=f(S[i]);}}}}
 return [S[0],F[0]];}
const [x,e]=nm(f,[Math.log(0.05),Math.log(0.0001),Math.log(0.002)]);
console.log('err',e, x.map(Math.exp));
