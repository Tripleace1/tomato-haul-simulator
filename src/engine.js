// ===== Tomato transport simulation engine =====
// Semi-empirical model. Calibrated so that the default Kano→Mile 12 scenario reproduces
// Babarinsa et al. (2018): raffia ≈41% damage (bottom ≈50, middle ≈37, top ≈46), plastic crate ≈5%.
const ENGINE = (() => {
  const CITIES = {
    Kano:[12.00,8.52], Zaria:[11.09,7.72], Kaduna:[10.52,7.44], Minna:[9.61,6.56], Bida:[9.08,6.01],
    Mokwa:[9.29,5.05], Jebba:[9.13,4.82], Ilorin:[8.50,4.55], Ogbomosho:[8.13,4.24], Oyo:[7.85,3.93],
    Ibadan:[7.38,3.94], 'Lagos (Mile 12)':[6.60,3.39], Jos:[9.90,8.86], Akwanga:[8.91,8.39], Abuja:[9.06,7.49],
    Lokoja:[7.80,6.74], Okene:[7.55,6.24], Akure:[7.25,5.19], Ife:[7.48,4.56], Lafia:[8.49,8.52],
    Makurdi:[7.73,8.54], Otukpo:[7.19,8.13], Enugu:[6.45,7.50], Aba:[5.11,7.37], 'Port Harcourt':[4.82,7.03],
    Bauchi:[10.31,9.84], Gombe:[10.29,11.17]
  };
  // Road presets are ILLUSTRATIVE defaults: iri = roughness (m/km), ph = potholes per km, v = cruise km/h, curv = turns/braking events per km
  const S = (from,to,km,iri,ph,v,curv)=>({from,to,km,iri,ph,v,curv});
  const ROUTES = {
    'kano-lagos': {name:'Kano → Lagos (Mile 12)', segs:[
      S('Kano','Zaria',150,4,0.3,75,0.25), S('Zaria','Kaduna',80,3.5,0.25,75,0.3),
      S('Kaduna','Minna',240,6,1.0,60,0.45), S('Minna','Bida',85,7,1.6,50,0.5),
      S('Bida','Mokwa',105,7.5,1.8,45,0.5), S('Mokwa','Jebba',30,6,1.0,50,0.6),
      S('Jebba','Ilorin',90,6,1.2,55,0.5), S('Ilorin','Ogbomosho',55,4,0.5,65,0.35),
      S('Ogbomosho','Oyo',55,4,0.5,65,0.35), S('Oyo','Ibadan',50,4.5,0.6,60,0.4),
      S('Ibadan','Lagos (Mile 12)',120,3.5,0.5,45,0.8)]},
    'jos-lagos': {name:'Jos → Lagos (Mile 12)', segs:[
      S('Jos','Akwanga',130,5.5,1.0,55,0.6), S('Akwanga','Abuja',170,4.5,0.6,65,0.4),
      S('Abuja','Lokoja',195,6.5,1.5,55,0.45), S('Lokoja','Okene',60,6,1.2,50,0.6),
      S('Okene','Akure',200,6,1.0,55,0.55), S('Akure','Ife',110,5,0.8,60,0.5),
      S('Ife','Ibadan',85,4.5,0.6,60,0.4), S('Ibadan','Lagos (Mile 12)',120,3.5,0.5,45,0.8)]},
    'jos-ph': {name:'Jos → Port Harcourt', segs:[
      S('Jos','Lafia',160,5.5,1.0,55,0.6), S('Lafia','Makurdi',110,6,1.2,55,0.45),
      S('Makurdi','Otukpo',85,6.5,1.4,50,0.45), S('Otukpo','Enugu',145,6,1.2,55,0.55),
      S('Enugu','Aba',165,5.5,1.0,55,0.45), S('Aba','Port Harcourt',65,5,0.9,45,0.7)]},
    'kano-abuja': {name:'Kano → Abuja', segs:[
      S('Kano','Zaria',150,4,0.3,75,0.25), S('Zaria','Kaduna',80,3.5,0.25,75,0.3), S('Kaduna','Abuja',180,4,0.5,70,0.35)]},
    'gombe-lagos': {name:'Gombe → Lagos (Mile 12)', segs:[
      S('Gombe','Bauchi',150,5,0.8,60,0.4), S('Bauchi','Jos',120,5.5,1.0,55,0.6), S('Jos','Akwanga',130,5.5,1.0,55,0.6),
      S('Akwanga','Abuja',170,4.5,0.6,65,0.4), S('Abuja','Lokoja',195,6.5,1.5,55,0.45), S('Lokoja','Okene',60,6,1.2,50,0.6),
      S('Okene','Akure',200,6,1.0,55,0.55), S('Akure','Ife',110,5,0.8,60,0.5), S('Ife','Ibadan',85,4.5,0.6,60,0.4),
      S('Ibadan','Lagos (Mile 12)',120,3.5,0.5,45,0.8)]}
  };

  // Containers. unitKg = net tomato per unit; lp = share of stack load carried by container walls (not fruit);
  // wall = wall roughness/abrasion index; fill = fruit depth (m); T = vibration transmissibility of the unit;
  // top = extra bounce of unrestrained top layer; vent = ventilation (0-1); perLayer = units per layer on a 12-wheeler bed;
  // cost = ₦ per unit per trip (purchase amortised or rent); ret = share of return-trip fuel needed to bring empties back
  const CONTAINERS = {
    raffia:      {name:'Raffia basket', unitKg:50, lp:0.00, wall:1.00, fill:0.45, T:1.15, top:1.0, vent:0.35, perLayer:100, cost:1500, ret:0.03, cap:'open'},
    lined:       {name:'Basket + paper liner', unitKg:50, lp:0.00, wall:0.55, fill:0.45, T:1.10, top:0.95, vent:0.30, perLayer:100, cost:1800, ret:0.03, cap:'open'},
    boards:      {name:'Basket + liner + interlayer boards', unitKg:50, lp:0.55, wall:0.55, fill:0.45, T:1.05, top:0.9, vent:0.30, perLayer:100, cost:2100, ret:0.08, cap:'open'},
    rpc:         {name:'Plastic crate (RPC)', unitKg:25, lp:0.95, wall:0.18, fill:0.26, T:0.85, top:0.55, vent:0.75, perLayer:100, cost:350, ret:0.60, cap:'lid'},
    nestable:    {name:'Nestable basket-size crate', unitKg:40, lp:0.92, wall:0.20, fill:0.30, T:0.88, top:0.6, vent:0.70, perLayer:100, cost:500, ret:0.15, cap:'lid'},
    pod:         {name:'Gimbal Pod (your design)', unitKg:20, lp:1.00, wall:0.18, fill:0.22, T:0.85, top:0.55, vent:0.85, perLayer:60, cost:300, ret:0.0, cap:'lid', gimbal:true}
  };
  const BODIES = {
    open:   {name:'Open bed + tarpaulin', solar:4.5, insul:0, tau:2.5, cooled:false},
    vented: {name:'Covered, ventilated body', solar:2.0, insul:0.2, tau:3.5, cooled:false},
    reefer: {name:'Refrigerated (reefer)', solar:0.5, insul:0.8, tau:5, cooled:true},
    pod:    {name:'Insulated pod + cooling', solar:0.3, insul:0.85, tau:6, cooled:true},
    podPassive: {name:'Insulated pod, no cooling', solar:0.3, insul:0.85, tau:6, cooled:false}
  };
  const RIPE = {'mature-green':0.55,'breaker':0.75,'turning':1.0,'pink':1.3,'red':1.7};

  function rng(seed){ let a = seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const expo = (r,mean)=>-Math.log(1-r())*mean;
  const poisson = (r,lam)=>{ if(lam<=0) return 0; if(lam>30) return Math.max(0,Math.round(lam+Math.sqrt(lam)*gauss(r))); let L=Math.exp(-lam),k=0,p=1; do{k++;p*=r();}while(p>L); return k-1; };
  const gauss = r=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r());

  // Mass-spring-damper transmissibility
  const trans = (f,fn,z)=>{ const r=f/fn; return Math.sqrt((1+(2*z*r)**2)/((1-r*r)**2+(2*z*r)**2)); };
  // Road vertical spectrum shape on leaf-spring trucks (Hinsch 1993 peaks: 3.5, 9, 18, 25 Hz)
  const ROAD_PEAKS = [[1.5,0.10],[3.5,0.45],[9,0.22],[18,0.13],[25,0.10]];
  function isolation(g){ // returns {vib, shock} multipliers for the pod's spring-damper isolators
    if(!g || !g.isoOn) return {vib:1,shock:1};
    let s=0; for(const [f,w] of ROAD_PEAKS) s+=w*trans(f,g.fn,g.zeta)**2;
    const vib=Math.sqrt(s);
    // pothole pulse ~30 ms half-sine → dominant content ~15 Hz; plus some low-frequency bounce
    const shock=Math.min(1.6, 0.6*trans(15,g.fn,g.zeta)+0.4*trans(2.5,g.fn,g.zeta));
    return {vib,shock};
  }
  const pendulumHz = arm => Math.sqrt(9.81/Math.max(0.05,arm))/(2*Math.PI);

  // Calibration constants (tuned in calibrate.js)
  const KK = {kv:0.0586, ks:0.0000589, kc:0.00186, kl:0.004, r20:0.0016, q10:2.5, kw:0.001};

  function satVP(T){ return 0.6108*Math.exp(17.27*T/(T+237.3)); }

  function defaults(){
    return {
      route:'kano-lagos', segs:null, cargoKg:20000, container:'raffia', body:'open', layers:5,
      ripeness:'turning', suspension:'leaf', overload:10, truckCond:'average', driver:1.0,
      depart:6, nightDriving:true, tNorth:35, tSouth:31, nightDrop:10, rhNorth:30, rhSouth:75, rain:0.1,
      setpoint:13, checkpoints:12, checkpointMin:20, faults:true,
      breakRate:null, tyreRate:0.35, reeferFail:0.12, accidentRate:0.015, monitoring:true,
      gimbal:{isoOn:true, fn:2.2, zeta:0.35, arm:0.35, gDamp:0.5, reduce:0.85},
      price:40000, premium:0, fuelPrice:1250, lpkm:0.42, crewCost:120000, coolCostPerKm:180,
      podCapex:45000000, podTrips:600, podPerLayer:60, podCrateKg:20, podCooling:true, dwellDays:2, seed:1, recordEvery:10
    };
  }

  function prepSegs(p){ return (p.segs || ROUTES[p.route].segs).map(s=>({...s})); }

  function run(p, opt={}){
    const K = Object.assign({}, KK, p.K||{});
    const r = rng(p.seed||1);
    const C = {...CONTAINERS[p.container]};
    if(p.container==='pod'){ C.perLayer = p.podPerLayer ?? 60; C.unitKg = p.podCrateKg ?? 20; }
    const B = BODIES[p.container==='pod' ? (p.podCooling===false ? 'podPassive' : 'pod') : p.body];
    const segs = prepSegs(p);
    const totalKm = segs.reduce((a,s)=>a+s.km,0);
    const L = Math.max(1, Math.round(p.layers));
    const P = 3; // bed positions front / middle / rear
    const posF = [0.85,1.0,1.25];
    const S0 = RIPE[p.ripeness]||1;
    const susp = p.suspension==='air' ? {v:0.6,s:0.65} : {v:1,s:1};
    const ov = 1 + Math.max(0,p.overload)/100*0.6; // overloading stiffens / bottoms-out leaf springs
    const iso = C.gimbal ? isolation(p.gimbal) : {vib:1,shock:1};
    const latRed = C.gimbal ? p.gimbal.reduce : 0;
    const swing = C.gimbal ? (1-p.gimbal.gDamp)**2*0.6 : 0; // undamped pendulum → crate-to-crate knocks after shocks
    const layerAmp = C.lp>0.5 ? 0.06 : 0.12;
    const capUnits = C.perLayer * L;
    const unitsNeeded = Math.ceil(p.cargoKg / C.unitKg);
    const trucks = Math.max(1, Math.ceil(unitsNeeded / capUnits));
    const unitsPerTruck = Math.min(capUnits, Math.ceil(unitsNeeded/trucks));
    const cargoPerTruck = unitsPerTruck*C.unitKg;
    const fillShare = unitsPerTruck / capUnits; // partially filled top layer etc.

    // cell state
    const D = Array.from({length:L},()=>new Float64Array(P));
    const R = Array.from({length:L},()=>new Float64Array(P)); // rot fraction
    let wl = 0, chill = 0, wet = 0;

    const brate = p.breakRate ?? ({good:0.25, average:0.7, poor:1.6}[p.truckCond]||0.7);
    const evs = [];
    // pre-sample faults along the route (km positions)
    const faults = [];
    if(p.faults){
      const nb = poisson(r, brate*totalKm/1000*(1+p.overload/100));
      for(let i=0;i<nb;i++) faults.push({km:r()*totalKm, type:'breakdown', hrs: Math.min(24, Math.exp(Math.log(5)+0.7*gauss(r)))});
      const nt = poisson(r, p.tyreRate*totalKm/1000*(1+p.overload/80));
      for(let i=0;i<nt;i++) faults.push({km:r()*totalKm, type:'tyre', hrs: 1+r()*1.5});
      if(B.cooled && r()<p.reeferFail) faults.push({km:r()*totalKm, type:'cooling', hrs: p.monitoring ? 0.75+r()*1.5 : 999});
      const accRate = p.accidentRate*(p.truckCond==='poor'?2:1)*(p.nightDriving?1.4:1)*(1+p.overload/100);
      if(r() < 1-Math.exp(-accRate*totalKm/1000)) faults.push({km:r()*totalKm, type:'accident', hrs: 8+r()*24});
    }
    const nCk = Math.round(p.checkpoints*totalKm/1000);
    for(let i=0;i<nCk;i++) faults.push({km:r()*totalKm, type:'checkpoint', hrs: expo(r,p.checkpointMin/60)});
    faults.sort((a,b)=>a.km-b.km);

    const dt = 2/60; // h
    let t = p.depart, km = 0, segI = 0, segKm = 0, driveSince = 0;
    let stopLeft = 0, stopType = null, coolDownLeft = 0, coolBroken = false;
    let Tcore = p.tNorth - 4; // fruit pulp at loading (morning harvest)
    let accidentLoss = 0;
    const rec = []; let recC = 0;
    let shockCount=0, latCount=0, maxG=0, recShock=0, recLat=0, recMaxG=0;
    let fi = 0;
    const hourOfDay = h => ((h%24)+24)%24;

    while(km < totalKm && t - p.depart < 240){
      const s = segs[segI];
      const prog = km/totalKm;
      const hod = hourOfDay(t);
      // ambient: diurnal sine between Tmax and Tmax-nightDrop, peak 15:00
      const Tmax = p.tNorth + (p.tSouth-p.tNorth)*prog;
      const Tamb = Tmax - p.nightDrop*(0.5-0.5*Math.cos(2*Math.PI*(hod-15)/24));
      const RH = Math.min(98, p.rhNorth + (p.rhSouth-p.rhNorth)*prog + 15*(0.5+0.5*Math.cos(2*Math.PI*(hod-5)/24)) - 7);
      const sun = Math.max(0, Math.sin(Math.PI*(hod-6.5)/12.5));

      // --- motion state ---
      let v = 0, moving = false;
      if(stopLeft > 0){ stopLeft -= dt; if(stopLeft<=0){ stopType=null; } }
      else if(!p.nightDriving && (hod>=21 || hod<5)){ stopType='night park'; }
      else if(fi < faults.length && km >= faults[fi].km){
        const f = faults[fi++];
        stopLeft = f.hrs; stopType = f.type;
        if(f.type==='tyre'){ // burst: one heavy shock + swerve
          applyShock(3.2*susp.s, 1); applyLateral(0.55); shockCount++; latCount++;
          evs.push({t, km, type:'tyre', msg:'Tyre burst – heavy shock & swerve, '+f.hrs.toFixed(1)+' h stop'});
        } else if(f.type==='breakdown'){ evs.push({t,km,type:'breakdown',msg:'Breakdown – stationary '+f.hrs.toFixed(1)+' h in the open'}); }
        else if(f.type==='cooling'){ stopLeft=0; stopType=null; coolBroken=true; coolDownLeft=f.hrs;
          evs.push({t,km,type:'cooling',msg: p.monitoring?'Cooling unit fault – alarm raised, fixed in '+f.hrs.toFixed(1)+' h':'Cooling unit fault – unnoticed until arrival'}); }
        else if(f.type==='accident'){ accidentLoss = 0.35+0.4*r(); evs.push({t,km,type:'accident',msg:'Accident / load spill – '+Math.round(accidentLoss*100)+'% of cargo lost'}); }
        else if(f.type==='checkpoint'){ if(f.hrs>0.75) evs.push({t,km,type:'checkpoint',msg:'Checkpoint delay '+Math.round(f.hrs*60)+' min'}); }
      } else if(driveSince >= 5){ stopLeft = 0.6; stopType='driver rest'; driveSince = 0; }
      else {
        moving = true; stopType=null;
        const cong = (s.to.includes('Lagos') && prog>0.9 && hod>=7 && hod<=20) ? 0.6 : 1;
        v = s.v * p.driver * cong * (0.9+0.2*r()) * (hod>=19||hod<6 ? 0.85 : 1) / (1+p.overload/250);
      }
      if(coolBroken){ coolDownLeft -= dt; if(coolDownLeft<=0) coolBroken=false; }

      // --- vibration (RMS g) ---
      let aBase = 0;
      if(moving){
        aBase = (0.045 + 0.024*s.iri*Math.pow(v/60,0.8)) * susp.v * ov;
        const dKm = v*dt;
        km += dKm; segKm += dKm; driveSince += dt;
        // potholes
        const n = poisson(r, s.ph*dKm);
        for(let k=0;k<n;k++){
          const sev = 0.6 + 1.6*Math.pow(r(),1.6) + 0.06*s.iri;
          const g = sev * Math.pow(v/60,0.9) * susp.s * ov;
          if(g>maxG) maxG=g;
          applyShock(g, 0); shockCount++; recShock++; if(g>recMaxG) recMaxG=g;
        }
        // turns / braking
        const nl = poisson(r, s.curv*dKm*0.5);
        for(let k=0;k<nl;k++){ const gl = 0.08 + 0.32*r()*Math.min(1.4,v/55)*p.driver; applyLateral(gl); latCount++; recLat++; }
        if(segKm >= s.km && segI < segs.length-1){ segKm -= s.km; segI++; }
      }

      // --- temperature of fruit pulp ---
      let wind = moving ? 1 : 0.25;
      if(stopType==='breakdown') wind = 0.15;
      const coolingOn = B.cooled && !coolBroken;
      const respHeat = Math.min(7, (0.8 + 2.6*(1-C.vent)) * Math.pow(2, (Math.min(Tcore,45)-25)/10) * (1-0.6*wind*(1-B.insul))); // °C rise from respiration heat build-up
      let Ttarget;
      if(coolingOn){ Ttarget = p.setpoint + 0.6*respHeat*(1-C.vent) ; }
      else Ttarget = Tamb + B.solar*sun*(1-B.insul) + respHeat*(B.insul>0.5?1.4:1) - (moving&&!B.cooled? 1.2*C.vent:0);
      const tau = coolingOn ? 2.5 : B.tau*(B.insul>0.5? (coolBroken?2.2:1):1);
      Tcore += (Ttarget-Tcore)*(1-Math.exp(-dt/tau));
      if(Tcore < 10) chill += dt*(10-Tcore)/5;

      // --- rain ---
      if(!B.cooled && r() < p.rain*dt/2 ) wet = Math.min(1, wet+0.4);
      wet = Math.max(0, wet - dt*0.05);

      // --- per-cell damage accumulation ---
      const Stemp = 1 + 0.018*(Tcore-20);
      for(let i=0;i<L;i++){
        const massAbove = (L-1-i)*C.unitKg;
        const load = massAbove*(1-C.lp) + C.unitKg*C.fill/0.45*0.5;
        const c = load/100;
        for(let j=0;j<P;j++){
          const a = aBase * posF[j] * (1+layerAmp*i) * C.T * iso.vib;
          const sens = S0*Stemp;
          const dv = K.kv * sens * a*a * (C.fill/0.45) * (0.45+0.55*C.wall) * dt;
          const dc = K.kc * sens * Math.pow(c,1.6) * (1+4*a) * dt;
          D[i][j] += dv + dc;
          // rot of bruised tissue
          const mech = 1-Math.exp(-D[i][j]);
          const bruiseMild = Math.min(1, 0.6*D[i][j]) + 0.04;
          const rr = K.r20*Math.pow(K.q10,(Tcore-20)/10)*bruiseMild*(1+1.5*wet)*(1-0.3*C.vent);
          R[i][j] += rr*Math.max(0,1-mech-R[i][j])*dt;
        }
      }
      // weight loss (transpiration ~ VPD)
      const vpd = Math.max(0.1, satVP(Tcore) - satVP(Tamb)*RH/100);
      const exposure = coolingOn ? 0.35 : (0.75 + 0.35*(1-C.vent)*0.5);
      wl += K.kw * vpd * exposure * (1 + 1.5*avgMech()) * dt * (C.cap==='lid'?0.85:1);

      t += dt;
      if(opt.record && (recC++ % Math.max(1,Math.round((p.recordEvery/60)/dt))===0)){
        rec.push({t, km, v, a:aBase*C.T*iso.vib, Tcore, Tamb, RH, mech:avgMech(), rot:avgRot(), stop:stopType, seg:segI, cool:coolingOn, sh:recShock, lat:recLat, g:recMaxG}); recShock=0; recLat=0; recMaxG=0;
      }
    }

    function applyShock(g, tyre){
      for(let i=0;i<L;i++){
        const topF = (i===L-1) ? (1+0.45*C.top) : 1;
        for(let j=0;j<P;j++){
          const ge = g*posF[j]*(1+layerAmp*i)*C.T*iso.shock*topF;
          const over = Math.max(0, ge-0.55);
          D[i][j] += K.ks * S0 * Math.pow(over,1.5) * (0.35+0.65*C.wall) * (C.fill/0.45+0.3) + K.ks*0.5*swing*over;
        }
      }
    }
    function applyLateral(gl){
      for(let i=0;i<L;i++) for(let j=0;j<P;j++){
        const eff = gl*(1-latRed);
        D[i][j] += K.kl * S0 * eff*eff * (0.2+0.8*C.wall) * (C.fill/0.45) * (C.lp>0.5?0.5:1) + (C.gimbal? K.kl*0.05*swing*gl : 0);
      }
    }
    function avgMech(){ let s=0; for(let i=0;i<L;i++) for(let j=0;j<P;j++) s+=1-Math.exp(-D[i][j]); return s/(L*P); }
    function avgRot(){ let s=0; for(let i=0;i<L;i++) for(let j=0;j<P;j++) s+=R[i][j]; return s/(L*P); }

    // --- results ---
    const grid = D.map((row,i)=>Array.from(row,(d,j)=>({mech:1-Math.exp(-d), rot:R[i][j], d})));
    const layerMech = grid.map(row=>row.reduce((a,c)=>a+c.mech,0)/P);
    const mech = avgMech(), rot = avgRot();
    const chillLoss = Math.min(0.5, chill*0.02);
    const lossFrac = Math.min(1, mech + rot + chillLoss);
    const marketable = (1-lossFrac)*(1-accidentLoss);
    // shelf after arrival at market (ambient, no cooling): bruised fruit continues to rot
    const Tm = p.tSouth-3; let shelf = marketable; let bruisedLeft = 0;
    for(let i=0;i<L;i++) for(let j=0;j<P;j++) bruisedLeft += Math.min(1,0.6*D[i][j]);
    bruisedLeft/= (L*P);
    const dailyRot = Math.min(0.9, 24*K.r20*Math.pow(K.q10,(Tm-20)/10)*(bruisedLeft+0.04)*6);
    for(let d=0; d<p.dwellDays; d++) shelf *= (1-dailyRot);

    const hours = t - p.depart;
    // economics per truck
    const kgSold = cargoPerTruck*marketable*(1-Math.min(0.2,wl));
    const priceKg = p.price/50 * (1 + (C.lp>0.5? p.premium/100:0));
    const revenue = kgSold*priceKg;
    const fuel = totalKm*p.lpkm*p.fuelPrice*(1+p.overload/200);
    const returnFuel = totalKm*p.lpkm*p.fuelPrice*0.8*C.ret;
    const pack = unitsPerTruck*C.cost;
    const cool = B.cooled ? totalKm*p.coolCostPerKm : 0;
    const podCost = p.container==='pod' ? p.podCapex/p.podTrips : 0;
    const crew = p.crewCost*Math.max(1,hours/40);
    const checkpointCost = nCk*2000;
    const cost = fuel+returnFuel+pack+cool+podCost+crew+checkpointCost;
    const profit = revenue - cost;
    return {
      grid, layerMech, mech, rot, chillLoss, wl, accidentLoss, marketable, shelf, hours, totalKm, trucks,
      unitsPerTruck, cargoPerTruck, capUnits, Tfinal:Tcore, shockCount, latCount, maxG, evs, rec, segs,
      econ:{revenue, fuel, returnFuel, pack, cool, podCost, crew, checkpointCost, cost, profit, kgSold,
        profitAll: profit*trucks, costPerKgSold: cost/Math.max(1,kgSold)}
    };
  }

  function monteCarlo(p, n=60){
    const out=[];
    for(let k=0;k<n;k++) out.push(run({...p, seed:(p.seed||1)*7919+k*104729}));
    const q=(arr,f)=>{ const s=arr.slice().sort((a,b)=>a-b); return s[Math.min(s.length-1,Math.floor(f*s.length))]; };
    const pick = f=>out.map(f);
    const mean = a=>a.reduce((x,y)=>x+y,0)/a.length;
    const mk = pick(o=>o.marketable), pr = pick(o=>o.econ.profit), hr = pick(o=>o.hours);
    return { n, marketable:{mean:mean(mk),p10:q(mk,0.1),p90:q(mk,0.9)},
      profit:{mean:mean(pr),p10:q(pr,0.1),p90:q(pr,0.9)}, hours:{mean:mean(hr),p10:q(hr,0.1),p90:q(hr,0.9)},
      mech:mean(pick(o=>o.mech)), rot:mean(pick(o=>o.rot)), wl:mean(pick(o=>o.wl)), shelf:mean(pick(o=>o.shelf)),
      trucks: out[0].trucks, profitAll:mean(pick(o=>o.econ.profitAll)), costPerKg:mean(pick(o=>o.econ.costPerKgSold)),
      accidents: out.filter(o=>o.accidentLoss>0).length/n };
  }

  return {CITIES, ROUTES, CONTAINERS, BODIES, RIPE, K:KK, defaults, run, monteCarlo, isolation, trans, pendulumHz, ROAD_PEAKS};
})();
if(typeof module!=='undefined') module.exports = ENGINE;
