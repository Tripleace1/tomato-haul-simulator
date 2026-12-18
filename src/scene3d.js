// ===== 3D roadside scene (three.js r128) =====
// The truck stays at the origin facing +x; the world (road texture, trees, buildings, potholes) scrolls past it.
// World speed is the simulated truck speed at the current moment of the trip; what you see beside the road
// (savanna vs forest, open country vs town) follows where the truck is on the route.
function make3D(host, api){
  const T = THREE;
  const renderer = new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(2, devicePixelRatio||1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.display='block'; renderer.domElement.style.width='100%'; renderer.domElement.style.height='100%';

  const scene = new T.Scene();
  scene.fog = new T.Fog(0xcfd8dc, 90, 460);
  const cam = new T.PerspectiveCamera(42, 1, 0.1, 1500);
  const ctl = new T.OrbitControls(cam, renderer.domElement);
  ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI*0.48; ctl.minDistance = 5; ctl.maxDistance = 90; ctl.enablePan = false;
  const VIEWS = { chase:[[-17,7.5,13],[0,2.2,0]], side:[[0,3.2,20],[0,2.2,0]], front:[[18,4,8],[0,2,0]], top:[[-1,24,0.1],[0,1,0]] };
  function setView(k){ const v=VIEWS[k]||VIEWS.chase; cam.position.set(...v[0]); ctl.target.set(...v[1]); ctl.update(); }
  setView('chase');

  // ---------- lights ----------
  const hemi = new T.HemisphereLight(0xe6f0ff, 0x6b5a3a, 0.6); scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff2dd, 1.0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera, {left:-36,right:36,top:36,bottom:-36,near:1,far:260}); sun.shadow.bias = -0.0006;
  scene.add(sun); scene.add(sun.target);

  // ---------- helpers ----------
  const mat = (c,o={}) => new T.MeshStandardMaterial(Object.assign({color:c, roughness:0.9, metalness:0}, o));
  function canvasTex(w,h,draw,rep){ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); if(rep){ t.wrapS=t.wrapT=T.RepeatWrapping; } return t; }
  const rnd = (a,b)=>a+Math.random()*(b-a);
  const pick = a => a[Math.floor(Math.random()*a.length)];
  const shadowed = (o,cast=true,recv=true)=>{ o.traverse(m=>{ if(m.isMesh){ m.castShadow=cast; m.receiveShadow=recv; } }); return o; };

  // ---------- ground & road ----------
  const groundTex = canvasTex(256,256,(g,w,h)=>{ g.fillStyle='#bbb'; g.fillRect(0,0,w,h);
    for(let i=0;i<2600;i++){ const v=150+Math.random()*90|0; g.fillStyle=`rgb(${v},${v},${v})`; g.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*3,1+Math.random()*3); } }, true);
  groundTex.repeat.set(70,70);
  const groundMat = mat(0xc8b27a,{map:groundTex});
  const ground = new T.Mesh(new T.PlaneGeometry(1400,1400), groundMat); ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; scene.add(ground);

  const ROAD_W = 8.2, TILE = 16;
  const roadTex = canvasTex(512,256,(g,w,h)=>{
    g.fillStyle='#3a3b39'; g.fillRect(0,0,w,h);
    for(let i=0;i<9000;i++){ const v=40+Math.random()*40|0; g.fillStyle=`rgb(${v},${v},${v-2})`; g.fillRect(Math.random()*w,Math.random()*h,2,2); }
    // patches and cracks
    g.strokeStyle='rgba(20,20,20,.55)'; g.lineWidth=2; for(let i=0;i<5;i++){ g.beginPath(); let x=Math.random()*w,y=Math.random()*h; g.moveTo(x,y); for(let k=0;k<6;k++){ x+=rnd(-30,30); y+=rnd(-14,14); g.lineTo(x,y);} g.stroke(); }
    g.fillStyle='rgba(25,25,25,.5)'; g.fillRect(rnd(0,w-120),rnd(20,h-80),rnd(60,120),rnd(30,60));
    g.fillStyle='#e9e4d2'; g.fillRect(0,h/2-3,w*0.45,6);         // centre dash
    g.fillStyle='rgba(233,228,210,.75)'; g.fillRect(0,10,w,5); g.fillRect(0,h-15,w,5); // edge lines (faded)
  }, true);
  roadTex.repeat.set(1400/TILE,1);
  const road = new T.Mesh(new T.PlaneGeometry(1400, ROAD_W), mat(0xffffff,{map:roadTex, roughness:0.95}));
  road.rotation.x=-Math.PI/2; road.position.y=0.02; road.receiveShadow=true; scene.add(road);
  const shoulderMat = mat(0xa8603a);
  for(const s of [-1,1]){ const sh=new T.Mesh(new T.PlaneGeometry(1400,2.6), shoulderMat); sh.rotation.x=-Math.PI/2; sh.position.set(0,0.015,s*(ROAD_W/2+1.3)); sh.receiveShadow=true; scene.add(sh); }

  // distant hills (static, low-poly)
  const hillMat = mat(0x8c8a5c,{flatShading:true});
  for(let i=0;i<14;i++){ const h=new T.Mesh(new T.ConeGeometry(rnd(40,110), rnd(18,55), 7), hillMat); h.position.set(rnd(-600,600), 0, (Math.random()<.5?-1:1)*rnd(330,520)); h.scale.y=rnd(0.5,1); scene.add(h); }

  // ---------- tree kits ----------
  const G = {
    trunk: new T.CylinderGeometry(0.18,0.28,1,7), thick: new T.CylinderGeometry(0.9,1.3,1,9),
    blob: new T.IcosahedronGeometry(1,1), flat: new T.CylinderGeometry(1,0.75,0.5,9), frond: new T.BoxGeometry(2.6,0.06,0.5),
    box: new T.BoxGeometry(1,1,1), roof: new T.ConeGeometry(0.75,1,4), disc: new T.CircleGeometry(1,16), pole: new T.CylinderGeometry(0.11,0.14,1,6)
  };
  const M = { bark: mat(0x6b5136), baobab: mat(0x8d7b6a), leafDry: mat(0x7d8a3a,{flatShading:true}), leafGreen: mat(0x3f6d2a,{flatShading:true}),
    leafDark: mat(0x2f5a24,{flatShading:true}), palm: mat(0x4f7a2c,{side:T.DoubleSide}), shrub: mat(0x8a8a45,{flatShading:true}), wood: mat(0x5b4630) };
  function mkTree(kind){
    const g=new T.Group(); g.userData.kind=kind;
    if(kind==='acacia'){ const t=new T.Mesh(G.trunk,M.bark); t.scale.set(1,4,1); t.position.y=2; g.add(t);
      const c=new T.Mesh(G.flat,M.leafDry); c.scale.set(3.4,1.1,3.4); c.position.y=4.3; g.add(c); }
    else if(kind==='baobab'){ const t=new T.Mesh(G.thick,M.baobab); t.scale.set(1,5,1); t.position.y=2.5; g.add(t);
      for(let i=0;i<5;i++){ const b=new T.Mesh(G.trunk,M.baobab); b.scale.set(1.3,2.6,1.3); const a=i/5*Math.PI*2; b.position.set(Math.cos(a)*0.9,5.6,Math.sin(a)*0.9); b.rotation.set(Math.sin(a)*0.7,0,-Math.cos(a)*0.7); g.add(b); }
      const c=new T.Mesh(G.blob,M.leafDry); c.scale.set(2.6,1,2.6); c.position.y=6.6; g.add(c); }
    else if(kind==='round'){ const t=new T.Mesh(G.trunk,M.bark); t.scale.set(1.4,3,1.4); t.position.y=1.5; g.add(t);
      const c=new T.Mesh(G.blob,M.leafGreen); c.scale.set(3,2.6,3); c.position.y=4.6; g.add(c);
      const c2=new T.Mesh(G.blob,M.leafDark); c2.scale.set(2,1.8,2); c2.position.set(1.2,5.6,0.6); g.add(c2); }
    else if(kind==='palm'){ const t=new T.Mesh(G.trunk,M.bark); t.scale.set(0.9,8,0.9); t.position.y=4; t.rotation.z=0.06; g.add(t);
      for(let i=0;i<7;i++){ const f=new T.Mesh(G.frond,M.palm); const a=i/7*Math.PI*2; f.position.set(Math.cos(a)*1.2,7.8,Math.sin(a)*1.2); f.rotation.set(0,-a,-0.45); g.add(f); } }
    else { const c=new T.Mesh(G.blob,M.shrub); c.scale.set(1.2,0.8,1.2); c.position.y=0.6; g.add(c); }
    shadowed(g,true,false); g.visible=false; scene.add(g); return g;
  }
  const KINDS=['acacia','baobab','round','palm','shrub'];
  const trees = Object.fromEntries(KINDS.map(k=>[k, Array.from({length:k==='baobab'?14:k==='shrub'?70:60},()=>mkTree(k))]));

  // ---------- buildings ----------
  const WALL = [0xe9dfc8,0xd8b98a,0xc9d6d8,0xf1efe6,0xe3c4b4,0xcfc08a,0xb9a17e];
  const ROOFC = [0x9ea3a6,0x8e8f8a,0x8a5b3e,0xa7aaa8,0x7a4c33];
  const SHOPS = ['PROVISIONS STORE','CHOP BAR','VULCANIZER','POS · TRANSFER','MAMA PUT','PHARMACY','SPARE PARTS','RICE & BEANS','FUEL'];
  const signTex = SHOPS.map(s=>canvasTex(256,64,(g,w,h)=>{ g.fillStyle=pick(['#1d5fa8','#b8261b','#1f7a3a','#e3b20f','#5a2b80']); g.fillRect(0,0,w,h); g.fillStyle='#fff'; g.font='bold 26px Archivo, Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(s,w/2,h/2+1); }));
  const darkM = mat(0x2a2522);
  function mkHouse(){
    const g=new T.Group();
    const wall=mat(WALL[0]); const roofM=mat(ROOFC[0],{metalness:0.35,roughness:0.6,flatShading:true});
    const body=new T.Mesh(G.box,wall); g.add(body);
    const roof=new T.Mesh(G.roof,roofM); roof.rotation.y=Math.PI/4; g.add(roof);
    const door=new T.Mesh(G.box,darkM); g.add(door);
    const w1=new T.Mesh(G.box,darkM), w2=new T.Mesh(G.box,darkM); g.add(w1,w2);
    const signM=new T.MeshBasicMaterial({map:signTex[0]}); const sign=new T.Mesh(new T.PlaneGeometry(1,1),signM); g.add(sign);
    const awn=new T.Mesh(G.box,mat(0x9a9c99,{metalness:.3})); g.add(awn);
    g.userData={wall,roofM,body,roof,door,w1,w2,sign,signM,awn};
    shadowed(g); g.visible=false; scene.add(g); return g;
  }
  function styleHouse(g, side){
    const u=g.userData, shop=Math.random()<0.45, w=shop?rnd(3.5,6):rnd(6,11), d=shop?rnd(3,4.5):rnd(5,8), h=shop?rnd(2.6,3.2):rnd(2.8,3.6);
    u.wall.color.setHex(pick(WALL)); u.roofM.color.setHex(pick(ROOFC));
    u.body.scale.set(w,h,d); u.body.position.y=h/2;
    u.roof.scale.set(w*0.98,rnd(1,1.8),d*0.98); u.roof.position.y=h+u.roof.scale.y/2;
    const fz = side>0 ? -d/2-0.01 : d/2+0.01; // front faces the road
    u.door.scale.set(0.9,2.1,0.08); u.door.position.set(rnd(-w/4,w/4),1.05,fz);
    u.w1.scale.set(0.9,0.8,0.08); u.w1.position.set(-w/2+1,1.7,fz); u.w2.scale.set(0.9,0.8,0.08); u.w2.position.set(w/2-1,1.7,fz);
    u.sign.visible=shop; u.awn.visible=shop;
    if(shop){ u.signM.map=pick(signTex); u.signM.needsUpdate=true; u.sign.scale.set(w*0.9,w*0.22,1); u.sign.position.set(0,h+0.05+w*0.11,fz+(side>0?-0.05:0.05)); u.sign.rotation.y= side>0?Math.PI:0;
      u.awn.scale.set(w,0.08,1.6); u.awn.position.set(0,2.5,fz+(side>0?-0.8:0.8)); u.awn.rotation.x = side>0? 0.18:-0.18; }
  }
  const houses = Array.from({length:44}, mkHouse);

  // poles
  const poleM=mat(0x6e5a44);
  function mkPole(){ const g=new T.Group(); const p=new T.Mesh(G.pole,poleM); p.scale.y=9; p.position.y=4.5; g.add(p); const x=new T.Mesh(G.box,poleM); x.scale.set(0.12,0.12,1.8); x.position.y=8.4; g.add(x); shadowed(g,true,false); g.visible=false; scene.add(g); return g; }
  const poles = Array.from({length:14}, mkPole);

  // potholes (dark patches with a crumbly rim)
  const holeM = mat(0x161412,{roughness:1}), rimM = mat(0x55504a,{roughness:1});
  function mkHole(){ const g=new T.Group(); const r=new T.Mesh(G.disc,rimM); r.rotation.x=-Math.PI/2; r.position.y=0.03; g.add(r); const h=new T.Mesh(G.disc,holeM); h.rotation.x=-Math.PI/2; h.position.y=0.035; h.scale.set(0.78,0.78,1); g.add(h); g.visible=false; scene.add(g); return g; }
  const holes = Array.from({length:36}, mkHole);

  // road sign for cities
  const signBoardM = new T.MeshStandardMaterial({color:0xffffff});
  const roadSign = new T.Group(); { const b=new T.Mesh(new T.PlaneGeometry(4.6,1.8), signBoardM); b.position.y=3.2; b.rotation.y=-Math.PI/2; roadSign.add(b);
    const back=new T.Mesh(new T.PlaneGeometry(4.6,1.8), mat(0x777777)); back.position.set(0.01,3.2,0); back.rotation.y=Math.PI/2; roadSign.add(back);
    for(const z of [-1.9,1.9]){ const p=new T.Mesh(G.pole,mat(0x999999,{metalness:.5})); p.scale.set(0.6,3,0.6); p.position.set(0,1.5,z); roadSign.add(p); } }
  shadowed(roadSign); roadSign.visible=false; scene.add(roadSign);
  function setSign(text, sub){ signBoardM.map = canvasTex(460,180,(g,w,h)=>{ g.fillStyle='#1f6b3a'; g.fillRect(0,0,w,h); g.strokeStyle='#fff'; g.lineWidth=6; g.strokeRect(8,8,w-16,h-16);
    g.fillStyle='#fff'; g.textAlign='center'; g.font='bold 58px Archivo, Arial, sans-serif'; g.fillText(text.toUpperCase(), w/2, 86); g.font='28px Archivo, Arial, sans-serif'; g.fillText(sub, w/2, 138); }); signBoardM.needsUpdate=true; }

  // checkpoint drums & breakdown triangle
  const drumM=[mat(0xd23b23),mat(0xf2f2f2)];
  const checkpoint=new T.Group(); for(let i=0;i<5;i++){ const d=new T.Mesh(new T.CylinderGeometry(0.3,0.3,0.9,12), drumM[i%2]); d.position.set(0,0.45,-3+i*1.5); checkpoint.add(d); }
  const bar=new T.Mesh(G.box,mat(0xd23b23)); bar.scale.set(0.12,0.12,7); bar.position.set(0,1.1,0); checkpoint.add(bar);
  shadowed(checkpoint); checkpoint.visible=false; checkpoint.position.set(16,0,0); scene.add(checkpoint);
  const triangle=new T.Mesh(new T.ConeGeometry(0.5,0.9,3), mat(0xff3b1f,{emissive:0x661100})); triangle.position.set(-20,0.45,-1.5); triangle.visible=false; scene.add(triangle);

  // ---------- truck ----------
  const truck = new T.Group(); scene.add(truck);
  const tilt = new T.Group(); truck.add(tilt); // body that bobs / pitches / rolls on its springs
  const red = mat(0xc8331f,{roughness:0.5,metalness:0.2}), dark = mat(0x2a2b28,{roughness:0.8}), chrome = mat(0xbfc3c6,{metalness:0.8,roughness:0.3});
  const glass = mat(0x1d2c3a,{roughness:0.15,metalness:0.4});
  const add = (geo,m,sx,sy,sz,x,y,z,parent=tilt)=>{ const o=new T.Mesh(geo,m); o.scale.set(sx,sy,sz); o.position.set(x,y,z); o.castShadow=true; o.receiveShadow=true; parent.add(o); return o; };
  add(G.box,dark,12.6,0.35,1.1,0.4,1.05,0);                       // chassis rails
  add(G.box,red,2.3,2.4,2.5,6.0,2.45,0);                           // cab
  add(G.box,red,2.3,0.5,2.5,6.0,3.85,0);                           // cab roof cap
  add(G.box,glass,0.06,1.0,2.2,7.17,3.05,0);                       // windscreen
  add(G.box,glass,1.4,0.8,0.06,6.0,3.05,1.26); add(G.box,glass,1.4,0.8,0.06,6.0,3.05,-1.26);
  add(G.box,chrome,0.08,0.9,1.6,7.17,1.85,0);                      // grille
  add(G.box,dark,0.35,0.35,2.6,7.25,1.2,0);                        // bumper
  const lampM = mat(0xfff3c4,{emissive:0x000000}); const lampL=add(G.box,lampM,0.06,0.25,0.4,7.2,1.6,0.9), lampR=add(G.box,lampM,0.06,0.25,0.4,7.2,1.6,-0.9);
  const blinkM = mat(0xff9a1f,{emissive:0x000000}); for(const z of [1.2,-1.2]){ add(G.box,blinkM,0.08,0.18,0.18,7.2,2.0,z); add(G.box,blinkM,0.08,0.18,0.18,-5.85,1.3,z); }
  add(G.box,chrome,0.12,1.2,0.12,4.75,4.0,1.1);                    // exhaust stack
  // bed
  const BED_X0=-5.8, BED_X1=4.6, BED_W=2.5, BED_Y=1.42;
  add(G.box,mat(0x5b4630),BED_X1-BED_X0,0.14,BED_W,(BED_X0+BED_X1)/2,BED_Y-0.07,0);
  const rails = new T.Group(); tilt.add(rails);
  // wheels (not tilted)
  const wheelGeo=new T.CylinderGeometry(0.55,0.55,0.34,18); wheelGeo.rotateX(Math.PI/2);
  const hubGeo=new T.CylinderGeometry(0.24,0.24,0.36,10); hubGeo.rotateX(Math.PI/2);
  const tyreM=mat(0x161616,{roughness:0.95}), hubM=mat(0x8d8f91,{metalness:.6,roughness:.4});
  const wheels=[];
  for(const [x,dual] of [[6.2,false],[4.75,false],[-2.6,true],[-3.85,true]]) for(const s of [-1,1]) for(const k of (dual?[0.95,1.32]:[1.15])){
    const w=new T.Group(); const t=new T.Mesh(wheelGeo,tyreM); t.castShadow=true; w.add(t); const h=new T.Mesh(hubGeo,hubM); w.add(h);
    const spoke=new T.Mesh(G.box,hubM); spoke.scale.set(0.9,0.08,0.37); w.add(spoke);
    w.position.set(x,0.55,s*k); truck.add(w); wheels.push(w); }
  // headlights
  const hl=[0.9,-0.9].map(z=>{ const s=new T.SpotLight(0xfff1c8,0,90,0.42,0.5,1.2); s.position.set(7.3,1.6,z); s.target.position.set(40,0,z*2); truck.add(s); truck.add(s.target); return s; });

  // ---------- load ----------
  const load = new T.Group(); load.position.y = BED_Y; tilt.add(load);
  let loadMesh=null, fruitMesh=null, podParts=null, layout=null, lastKey='';
  const basketGeo = new T.CylinderGeometry(0.29,0.22,0.42,12); basketGeo.translate(0,0.21,0);
  const basketTex = canvasTex(64,64,(g,w,h)=>{ g.fillStyle='#d9c48a'; g.fillRect(0,0,w,h); g.strokeStyle='#a88b4a'; g.lineWidth=2; for(let y=2;y<h;y+=6){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y+2); g.stroke(); } for(let x=0;x<w;x+=8){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,h); g.stroke(); } }, true);
  basketTex.repeat.set(3,1);
  const crateTex = canvasTex(64,64,(g,w,h)=>{ g.fillStyle='#ddd'; g.fillRect(0,0,w,h); g.fillStyle='#888'; for(let x=4;x<w;x+=12) g.fillRect(x,6,5,h-12); g.fillRect(0,0,w,4); g.fillRect(0,h-4,w,4); });
  const fruitGeo = new T.SphereGeometry(0.26,10,6,0,Math.PI*2,0,Math.PI/2); fruitGeo.scale(1,0.45,1);
  const crateFruitGeo = new T.BoxGeometry(1,0.12,1);
  const tmpM=new T.Matrix4(), tmpQ=new T.Quaternion(), tmpE=new T.Euler(), tmpV=new T.Vector3(), tmpS=new T.Vector3(1,1,1), tmpC=new T.Color();

  function buildLoad(){
    const P=api.getP(), res=api.getRes(), C=api.E.CONTAINERS[P.container], L=res.grid.length;
    const key=P.container+'|'+L+'|'+P.body+'|'+P.podCooling; if(key===lastKey) return; lastKey=key;
    for(const o of [loadMesh,fruitMesh]) if(o){ load.remove(o); o.dispose&&o.dispose(); }
    rails.clear(); if(podParts){ tilt.remove(podParts); podParts=null; }
    const isPod=P.container==='pod', basket=C.lp<0.5;
    const len=BED_X1-BED_X0, secLen=len/3;
    let uw,ud,uh,nA,nW,geo,m;
    if(basket){ uw=0.6; ud=0.6; uh=0.45; geo=basketGeo; m=new T.MeshStandardMaterial({color:0xffffff,map:basketTex,roughness:0.95}); }
    else { uw=isPod?0.55:0.6; ud=0.4; uh=isPod?0.34:0.32; geo=new T.BoxGeometry(uw*0.94,uh*0.92,ud*0.94); geo.translate(0,uh*0.46,0); m=new T.MeshStandardMaterial({color:0xffffff,map:crateTex,roughness:0.7}); }
    nA=Math.max(1,Math.floor(secLen/(isPod?uw+0.12:uw))); nW=Math.max(1,Math.floor(BED_W/(isPod?ud+0.12:ud)));
    const gapY = isPod?0.1:0;
    const count=L*3*nA*nW;
    loadMesh=new T.InstancedMesh(geo,m,count); loadMesh.castShadow=true; loadMesh.receiveShadow=true;
    const topCount=3*nA*nW; fruitMesh=new T.InstancedMesh(basket?fruitGeo:crateFruitGeo,new T.MeshStandardMaterial({color:0xffffff,roughness:0.45}),topCount);
    layout={L,nA,nW,uw,ud,uh,gapY,isPod,basket,secLen,cells:[]};
    let n=0, nt=0;
    for(let i=0;i<L;i++) for(let j=0;j<3;j++) for(let a=0;a<nA;a++) for(let b=0;b<nW;b++){
      // j: 0 front, 1 middle, 2 rear (matches engine positions)
      const x0 = BED_X1 - (j+1)*secLen; const x = x0 + (a+0.5)*secLen/nA; const z=-BED_W/2+(b+0.5)*BED_W/nW;
      const y = i*(uh+gapY) + (isPod?0.06:0);
      layout.cells.push({i,j,x,y,z,top:i===L-1,idx:n});
      tmpM.makeTranslation(x,y,z); loadMesh.setMatrixAt(n,tmpM);
      if(i===L-1){ if(basket) tmpM.makeTranslation(x,y+0.42,z); else { tmpM.compose(tmpV.set(x,y+uh*0.8,z),tmpQ.identity(),tmpS.set(uw*0.85,1,ud*0.85)); }
        fruitMesh.setMatrixAt(nt,tmpM); layout.cells[layout.cells.length-1].fi=nt; nt++; tmpS.set(1,1,1); }
      n++;
    }
    load.add(loadMesh); if(!isPod) load.add(fruitMesh);
    const H = L*(uh+gapY)+0.2;
    if(isPod){ // insulated pod shell with gimbal rails
      podParts=new T.Group();
      const shell=new T.Mesh(new T.BoxGeometry(len+0.1,H+0.3,BED_W+0.1), new T.MeshStandardMaterial({color:0xf4f6f8,transparent:true,opacity:0.22,depthWrite:false,roughness:0.3}));
      shell.position.set((BED_X0+BED_X1)/2,BED_Y+(H+0.3)/2,0); podParts.add(shell);
      const edges=new T.LineSegments(new T.EdgesGeometry(shell.geometry), new T.LineBasicMaterial({color:0x2f7d32})); edges.position.copy(shell.position); podParts.add(edges);
      for(let i=0;i<L;i++){ const r=new T.Mesh(G.box,mat(0x6f7a72,{metalness:.5})); r.scale.set(len,0.04,0.04); const y=BED_Y+(i+1)*(uh+gapY)+0.05; for(let b=0;b<nW;b++){ const rr=r.clone(); rr.position.set((BED_X0+BED_X1)/2,y,-BED_W/2+(b+0.5)*BED_W/nW); podParts.add(rr);} }
      const unit=new T.Mesh(G.box,mat(P.podCooling?0x257de0:0x9aa0a6,{roughness:.5})); unit.scale.set(0.6,0.9,2.0); unit.position.set(BED_X1+0.05,BED_Y+H-0.2,0); podParts.add(unit);
      shadowed(podParts,false,false); tilt.add(podParts);
    } else if(P.body==='open'){ // side stakes and a rope
      const stakeM=mat(0x6b4a2a); for(const z of [-BED_W/2-0.05,BED_W/2+0.05]) for(let x=BED_X0;x<=BED_X1+0.01;x+=len/6){ const s=new T.Mesh(G.box,stakeM); s.scale.set(0.1,H*0.8,0.1); s.position.set(x,BED_Y+H*0.4,z); s.castShadow=true; rails.add(s); }
      const tarp=new T.Mesh(new T.PlaneGeometry(len*0.98,BED_W*1.04), new T.MeshStandardMaterial({color:0x1e4fa0,transparent:true,opacity:0.0,side:T.DoubleSide})); tarp.visible=false; rails.add(tarp);
    } else { // covered or refrigerated body, cut away so the load stays visible
      const box=new T.Mesh(new T.BoxGeometry(len+0.1,H+0.3,BED_W+0.12), new T.MeshStandardMaterial({color:P.body==='reefer'?0xf1f2f0:0x8f9a85,transparent:true,opacity:0.2,depthWrite:false}));
      box.position.set((BED_X0+BED_X1)/2,BED_Y+(H+0.3)/2,0); rails.add(box);
      const e=new T.LineSegments(new T.EdgesGeometry(box.geometry),new T.LineBasicMaterial({color:0x333333})); e.position.copy(box.position); rails.add(e);
      if(P.body==='reefer'){ const u=new T.Mesh(G.box,mat(0x257de0)); u.scale.set(0.5,0.8,1.8); u.position.set(BED_X1+0.05,BED_Y+H-0.2,0); rails.add(u); }
    }
  }

  const DMG=new T.Color(0x8a1a0c), FRESH=new T.Color(0xd8341f), BAD=new T.Color(0x4a2c14), STRAW=new T.Color(0xffffff), CRATE=new T.Color(0x3b78c4), POD=new T.Color(0x5fae5a);
  function colourLoad(f, showDamage){
    if(!loadMesh) return; const P=api.getP(); const base = layout.basket? STRAW : (layout.isPod? POD : CRATE);
    for(const c of layout.cells){
      const m=api.cellAt(c.i,c.j,f);
      tmpC.copy(base); if(showDamage) tmpC.lerp(DMG, Math.min(1, m/0.55));
      loadMesh.setColorAt(c.idx,tmpC);
      if(c.top && c.fi!==undefined){ tmpC.copy(FRESH).lerp(BAD,Math.min(1,m*1.4)); fruitMesh.setColorAt(c.fi,tmpC); }
    }
    loadMesh.instanceColor.needsUpdate=true; if(fruitMesh.instanceColor) fruitMesh.instanceColor.needsUpdate=true;
  }
  function swingPod(rx,rz){ // gimbal: crates stay level while the bed rolls/pitches
    if(!layout||!layout.isPod) return;
    tmpE.set(rx,0,rz); tmpQ.setFromEuler(tmpE);
    for(const c of layout.cells){ const pivotY=c.y+layout.uh+layout.gapY*0.9; // hang from rail above
      tmpV.set(0,-(layout.uh+layout.gapY*0.9)+0,0).applyQuaternion(tmpQ); tmpM.compose(tmpV.add(new T.Vector3(c.x,pivotY,c.z)),tmpQ,tmpS.set(1,1,1)); loadMesh.setMatrixAt(c.idx,tmpM); }
    loadMesh.instanceMatrix.needsUpdate=true;
  }

  // ---------- world scrolling & spawning ----------
  const SPAN_AHEAD=420, BEHIND=-110;
  const next = {tree:-110, house:-110, pole:-110, hole:-30};
  let travelled=0, lastSeg=-1, wheelRot=0;
  function context(){ const r=api.cur(); const res=api.getRes(); if(!r||!res) return {lat:10,town:false,ph:1,iri:5};
    let acc=0,i=0; for(;i<res.segs.length-1 && acc+res.segs[i].km<r.km;i++) acc+=res.segs[i].km;
    const s=res.segs[i], f=Math.min(1,Math.max(0,(r.km-acc)/s.km)); const A=api.E.CITIES[s.from], B=api.E.CITIES[s.to];
    const lat=A[0]+(B[0]-A[0])*f; const dCity=Math.min(r.km-acc, acc+s.km-r.km);
    return {lat, town: dCity<12 || (r.stop==='checkpoint'), village: dCity<35, ph:s.ph, iri:s.iri, seg:i}; }
  function free(arr){ for(const o of arr) if(!o.visible) return o; return null; }
  function spawnAt(kind, x, cx){
    if(kind==='tree'){
      const dry=Math.max(0,Math.min(1,(cx.lat-7.2)/3.6));
      let k; const r=Math.random();
      if(dry>0.65) k = r<0.45?'acacia':r<0.58?'baobab':'shrub';
      else if(dry>0.3) k = r<0.3?'acacia':r<0.55?'round':r<0.7?'shrub':r<0.8?'baobab':'palm';
      else k = r<0.45?'round':r<0.85?'palm':'shrub';
      const o=free(trees[k]); if(!o) return; const side=Math.random()<.5?-1:1;
      o.position.set(x, 0, side*rnd(cx.town?20:8.5, cx.town?90:130)); o.rotation.y=rnd(0,6.3); const s=rnd(0.75,1.35); o.scale.set(s,s*rnd(0.85,1.15),s); o.visible=true;
    } else if(kind==='house'){
      const o=free(houses); if(!o) return; const side=Math.random()<.5?-1:1; styleHouse(o,side);
      o.position.set(x,0,side>0 ? rnd(18, cx.town?30:40) : -rnd(9.5, cx.town?22:30)); o.rotation.y=rnd(-0.08,0.08); o.visible=true;
    } else if(kind==='pole'){ const o=free(poles); if(!o) return; o.position.set(x,0,-7.6); o.visible=true; }
    else if(kind==='hole'){ const o=free(holes); if(!o) return; const s=rnd(0.35,0.55)+cx.iri*0.04; o.scale.set(s*rnd(1,1.8),1,s); o.position.set(x,0,rnd(-3.3,3.3)); o.userData.hit=false; o.visible=true; }
  }
  function gap(kind,cx){
    const dry=Math.max(0,Math.min(1,(cx.lat-7.2)/3.6));
    if(kind==='tree') return rnd(0.2,1.8)*(cx.town? 14 : 3.5+9*dry);
    if(kind==='house') return cx.town? rnd(6,16) : cx.village? rnd(40,140) : rnd(220,520);
    if(kind==='pole') return cx.town||cx.village? 48 : 1e9;
    if(kind==='hole') return Math.max(5, -Math.log(1-Math.random())*55/Math.max(0.05,cx.ph));
  }
  let ctxKey='', lastKm=null;
  function refreshAhead(cx, from){ // scenery far ahead is re-drawn when the truck reaches a different kind of place
    for(const o of [...Object.values(trees).flat(),...houses,...poles]) if(o.visible && o.position.x>from) o.visible=false;
    for(const k of ['tree','house','pole']) next[k]=from+Math.random()*8;
    fill(cx); }
  function fill(cx){ for(const k in next){ let guard=0; while(next[k] < SPAN_AHEAD && guard++<80){ spawnAt(k,next[k],cx); next[k]+=gap(k,cx); } } }
  function scrollWorld(d, cx){
    if(d<=0) return;
    travelled+=d; for(const k in next) next[k]-=d;
    const all=[...Object.values(trees).flat(),...houses,...poles,...holes,roadSign];
    for(const o of all){ if(!o.visible) continue; o.position.x-=d; if(o.position.x<BEHIND) o.visible=false; }
    // wheel/pothole contact → jolt
    for(const h of holes){ if(h.visible && !h.userData.hit && h.position.x<6.2 && Math.abs(h.position.z)<2){ h.userData.hit=true; jolt-=0.06+0.03*h.scale.x*cx.iri*0.3; rollV+=(h.position.z>0?1:-1)*0.01; } }
    roadTex.offset.x = (roadTex.offset.x + d/TILE) % 1;
    groundTex.offset.x = (groundTex.offset.x + d/20) % 1;
    fill(cx);
  }

  // ---------- body dynamics ----------
  let bob=0,bobV=0,jolt=0,pitch=0,pitchV=0,roll=0,rollV=0,swX=0,swXV=0,swZ=0,swZV=0, nT=0, blink=0;
  const SKY_DAY=new T.Color(0x9cc6e8), SKY_DUSK=new T.Color(0xe9a36c), SKY_NIGHT=new T.Color(0x0b1224), FOG=new T.Color();
  const GR_DRY=new T.Color(0xc4ad74), GR_WET=new T.Color(0x6f8a3e);
  let firstFill=true;

  function frame(dt, r, f, playing, showDamage){
    const P=api.getP(), res=api.getRes(); if(!P||!res||!r) return;
    buildLoad();
    const cx=context();
    if(firstFill){ firstFill=false; for(const k in next){ next[k]=-110+Math.random()*10; } fill(cx); }
    const dry=Math.max(0,Math.min(1,(cx.lat-7.2)/3.6));
    const key=(cx.town?'T':cx.village?'V':'O')+Math.round(dry*3);
    if(lastKm!==null && Math.abs(r.km-lastKm)>40){ refreshAhead(cx,-110); for(const h of holes) h.visible=false; next.hole=-30; fill(cx); }
    else if(key!==ctxKey && ctxKey) refreshAhead(cx, 70);
    ctxKey=key; lastKm=r.km;
    // city sign when a new leg begins
    if(cx.seg!==lastSeg){ if(lastSeg>=0 || playing){ const city=res.segs[cx.seg].from.replace(' (Mile 12)',''); const dest=res.segs[res.segs.length-1].to.replace(' (Mile 12)','');
        setSign(city, `${dest} ${Math.max(0,Math.round(res.totalKm-r.km))} km`); roadSign.position.set(70,0,-6.8); roadSign.visible=true; } lastSeg=cx.seg; }
    // movement
    const v = (playing && !r.stop) ? r.v/3.6 : 0;
    scrollWorld(v*dt, cx);
    wheelRot -= v*dt/0.55; for(const w of wheels) w.rotation.z = wheelRot;
    // springs: random road texture + pothole jolts
    nT += dt;
    const a = v>0 ? r.a : 0;
    const exc = v>0 ? (Math.sin(nT*2*Math.PI*3.5)*0.6+Math.sin(nT*2*Math.PI*9.1)*0.25+(Math.random()-0.5)*0.5)*a*0.09 : 0;
    bobV += (-bob*260 - bobV*14)*dt + jolt*40; jolt=0; bob += bobV*dt;
    if(v>0 && r.lat>0 && Math.random()<0.25*dt*r.lat){ rollV += (Math.random()<.5?-1:1)*0.05*P.driver; pitchV += (Math.random()<.5?-1:1)*0.02; }
    rollV += (-roll*90 - rollV*9)*dt; roll += rollV*dt;
    pitchV += (-pitch*120 - pitchV*10)*dt + (v>0? (Math.random()-0.5)*a*0.04 : 0); pitch += pitchV*dt;
    tilt.position.y = bob + exc; tilt.rotation.x = roll; tilt.rotation.z = pitch;
    // gimbal pendulum: tracks the slow tilt, swings briefly after jolts (less with more damping)
    if(layout && layout.isPod){ const z=P.gimbal.gDamp; const wn=2*Math.PI*api.E.pendulumHz(P.gimbal.arm);
      swXV += (-(swX)*wn*wn - swXV*(0.4+6*z))*dt + rollV*0.02; swX += swXV*dt;
      swZV += (-(swZ)*wn*wn - swZV*(0.4+6*z))*dt + pitchV*0.02; swZ += swZV*dt;
      swingPod(-roll*P.gimbal.reduce + swX, -pitch*P.gimbal.reduce + swZ); }
    colourLoad(f, showDamage);
    // stops
    checkpoint.visible = r.stop==='checkpoint';
    const broke = r.stop==='breakdown'||r.stop==='tyre'||r.stop==='accident'; triangle.visible = broke;
    blink += dt; blinkM.emissive.setHex(broke && (blink%1)<0.5 ? 0xff8a00 : 0x000000);
    // time of day
    const hod=((r.t%24)+24)%24; const el=Math.sin(Math.PI*(hod-6)/12); const day=Math.max(0,Math.min(1,el*1.6+0.15));
    const sky = el>0.25 ? SKY_DAY.clone() : el>-0.12 ? SKY_DUSK.clone().lerp(SKY_DAY,Math.max(0,(el+0.12)/0.37)) : SKY_NIGHT.clone().lerp(SKY_DUSK,Math.max(0,(el+0.4)/0.28));
    if(r.Tamb>34 && el>0.3) sky.lerp(new T.Color(0xd9c9a4),0.35); // harmattan / heat haze
    scene.background = sky; FOG.copy(sky); scene.fog.color.copy(FOG);
    const az=Math.PI*(hod-6)/12; sun.position.set(Math.cos(az)*90, Math.max(8,el*110), -45); sun.target.position.set(0,0,0);
    sun.intensity = Math.max(0.05, el)*1.15; sun.color.setHex(el<0.25?0xffb27a:0xfff2dd);
    hemi.intensity = 0.18 + 0.5*day; renderer.toneMappingExposure = 1;
    const night = day<0.25; for(const s of hl) s.intensity = night? 2.2 : 0; lampM.emissive.setHex(night?0xfff3c4:0x000000);
    groundMat.color.copy(GR_WET).lerp(GR_DRY,dry*(1-P.rain*0.5));
    hillMat.color.setHex(dry>0.5?0x9a8f62:0x5f7a45);
    ctl.update();
    renderer.render(scene,cam);
  }
  function resize(){ const w=host.clientWidth, h=host.clientHeight; if(!w||!h) return; renderer.setSize(w,h,false); cam.aspect=w/h; cam.fov = w/h<1.1 ? 62 : 42; cam.updateProjectionMatrix(); }
  function reset(){ lastKey=''; lastSeg=-1; }
  resize();
  return {frame, resize, setView, reset};
}
