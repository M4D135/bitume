(function(B){'use strict';
  B.poste=B.poste||{};
  // Repère sol sous la roue : x avant, y haut, z vers le côté extérieur.
  // m, s, m/s ; mouille dans [0,1]. Pour la roue opposée, miroiter z.
  const H=1/120, MAX=32768;
  const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
  const nombre=v=>Number.isFinite(v)?v:0;
  function graine32(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){
      let h=2166136261;
      for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 436;
  }
  function tirage(e){
    e.rng=(e.rng+0x6d2b79f5)>>>0;
    let t=Math.imul(e.rng^(e.rng>>>15),1|e.rng);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  function creer(n,graine){
    n=borne(Math.floor(nombre(n)),0,MAX);
    const f=()=>new Float32Array(n);
    const e={n,rng:graine32(graine),temps:0,reste:0,credit:0,curseur:0,
      actifs:0,x:f(),y:f(),z:f(),vx:f(),vy:f(),vz:f(),rayon:f(),
      opacite:f(),age:f(),duree:f(),grain:f(),phase:new Uint8Array(n)};
    e.decalage=tirage(e)*6.28318530718;
    return e;
  }
  // 0 libre, 1 goutte balistique, 2 aérosol. Chaque slot garde son identité.
  function naissance(e,i,v,m){
    const r=tirage(e), t=tirage(e), u=tirage(e), w=tirage(e), g=tirage(e);
    const fin=tirage(e), fuite=tirage(e)<.19;
    e.grain[i]=g;
    e.x[i]=-.035-.15*r;
    e.y[i]=.018+.065*t*t;
    e.z[i]=.19*(u-.5)+.026;
    e.vx[i]=-v*(.26+.48*w);
    e.vy[i]=.18+v*(.095+.255*t*t)*(fuite?.63:1);
    e.vz[i]=v*(-.018+.12*u+(fuite?.14:0))+(g-.5)*.8;
    e.rayon[i]=.00065+.0047*r*r*(.5+.5*m);
    e.opacite[i]=0;
    e.age[i]=0;
    e.duree[i]=.065+.34*fin*fin+.24*r;
    e.phase[i]=1;
    e.actifs++;
  }
  function aerosol(e,i){
    const g=e.grain[i], r=tirage(e);
    e.phase[i]=2;
    e.age[i]=0;
    e.duree[i]=.48+1.04*r;
    e.rayon[i]=.012+.022*g;
    e.opacite[i]=0;
    e.vx[i]*=.74;
    e.vy[i]=e.vy[i]*.44+.18;
    e.vz[i]*=.63;
  }
  function pas(e,v,m){
    e.temps+=H;
    const t=e.temps, d=e.decalage;
    // Irrégularités du débit de la bande de roulement et des flaques.
    const paquet=1+.22*Math.sin(13.7*t+d)+.16*Math.sin(27.13*t+2*d)
      +.10*Math.sin(5.41*t-d);
    const debit=v>.2?e.n*.91*m*Math.sqrt(m)*(1-Math.exp(-v/12))*paquet:0;
    e.credit+=debit*H;
    let naissances=Math.floor(e.credit);
    e.credit-=naissances;
    const air=-v*.50;
    for(let i=0;i<e.n;i++){
      const p=e.phase[i];
      if(!p)continue;
      const a=e.age[i]+H, g=e.grain[i];
      e.age[i]=a;
      if(p===1){
        const frein=H*(1.8-1.3*g);
        e.vx[i]+=(air-e.vx[i])*frein;
        e.vy[i]-=(9.81+1.9*e.vy[i])*H;
        e.vz[i]*=1-frein;
        e.x[i]+=e.vx[i]*H;e.y[i]+=e.vy[i]*H;e.z[i]+=e.vz[i]*H;
        const f=borne(1-a/e.duree[i],0,1);
        e.opacite[i]=(.22+.60*g)*Math.min(1,a/.028,f*4);
        if(e.y[i]<=.012||a>=e.duree[i]){
          e.y[i]=Math.max(.012,e.y[i]);
          aerosol(e,i);
        }
      }else{
        const q=borne(a/e.duree[i],0,1);
        if(q>=1){e.phase[i]=0;e.opacite[i]=0;e.rayon[i]=0;e.actifs--;continue;}
        const s=.62*Math.sin(5.13*t+.86*e.x[i]+2.7*e.z[i])+ .38*Math.sin(6.23*t+17.1*g+.46*e.x[i]);
        const c=.55*Math.sin(3.71*t+.64*e.x[i]-1.9*e.z[i])+ .45*Math.sin(4.79*t+31.7*g+.73*e.z[i]);
        e.vx[i]+=(air*.73-e.vx[i])*H*2.7;
        e.vy[i]+=(.25+.44*s-e.vy[i])*H*3.1;
        e.vz[i]+=(.18+.62*c-e.vz[i])*H*2.3;
        e.x[i]+=e.vx[i]*H;
        e.y[i]=Math.max(.012,e.y[i]+e.vy[i]*H);
        e.z[i]+=e.vz[i]*H;
        e.rayon[i]=.012+.022*g+Math.sqrt(q)*(.055+.075*g)+q*(.13+.34*g);
        e.opacite[i]=(.048+.11*g)*Math.min(1,q*16)*(1-q)*(1-q);
      }
    }
    // Recherche circulaire des slots libres, sans liste temporaire ni recyclage
    // brutal des particules visibles. Les émissions excédentaires sont perdues.
    for(let j=0;j<e.n&&naissances>0&&e.actifs<e.n;j++){
      const i=e.curseur;
      e.curseur=(i+1)%e.n;
      if(e.phase[i]===0){naissance(e,i,v,m);naissances--;}
    }
  }
  function avancer(e,dt,vitesse,mouille){
    if(!e||!e.n||!Number.isFinite(dt)||dt<=0)return e;
    const v=borne(nombre(vitesse),0,90),m=borne(nombre(mouille),0,1);
    e.reste+=Math.min(.25,dt);
    while(e.reste+1e-12>=H){pas(e,v,m);e.reste=Math.max(0,e.reste-H);}
    return e;
  }
  B.poste['embruns-roue-b']={creer,avancer};
})(globalThis.BITUME=globalThis.BITUME||{});
