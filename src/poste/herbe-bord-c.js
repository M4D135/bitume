(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='herbe-bord-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 462;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Trois étages pigmentaires linéaires, chacun décliné par brin.
  const PALETTES={
    printemps:[[.030,.072,.012],[.056,.105,.018],[.155,.172,.040]],
    ete:[[.028,.051,.011],[.075,.090,.019],[.235,.173,.046]],
    automne:[[.029,.049,.012],[.074,.089,.023],[.238,.155,.040]],
    hiver:[[.029,.034,.010],[.085,.067,.025],[.153,.108,.042]]
  };
  // Brin fermé : deux bords effilés et deux crêtes bombées. La coupe
  // suit le repère tangent, la torsion et la nervure sont géométriques.
  function brin(piece,r,i,loin,vent){
    const a=i*2.39996323+(r()-.5)*.8, e=Math.sqrt((i+.5)/90);
    const pied=[.054*e*Math.cos(a)+.008*(r()-.5),0,.052*e*Math.sin(a)+.008*(r()-.5)];
    const az=a+(r()-.5)*1.5, d=[Math.cos(az),0,Math.sin(az)];
    const h=.145+.202*r()*(1-.42*e), ecart=.020+.080*e+.025*r();
    const w=.0021+.0018*r(), ep=.00018+.00022*r();
    const rotation=az+Math.PI/2+(r()-.5)*2.6, torsion=(r()-.5)*1.8;
    const chute=.010+.072*e*e*r()+(i%7===0?.025:0), souple=.020+.027*r();
    const ventX=vent[0]*souple, ventZ=vent[1]*souple;
    const teinte=Math.floor(r()*3), seuil=.54+.29*r();
    const courbe=t=>add(pied,[d[0]*ecart*t*(.24+.76*t)+ventX*t*t*t,h*t-chute*t*t*t,d[2]*ecart*t*(.24+.76*t)+ventZ*t*t*t]);
    const tangent=t=>unit([d[0]*ecart*(.24+1.52*t)+3*ventX*t*t,h-3*chute*t*t,d[2]*ecart*(.24+1.52*t)+3*ventZ*t*t]);
    const ts=loin?[0,.56]:[0,.25+.18*r(),seuil], p=[], f=[], bandes=[];
    for(const t of ts){
      const T=t===0?[0,1,0]:tangent(t), angle=rotation+(loin?.15:1)*torsion*t;
      const plan=[Math.cos(angle),0,Math.sin(angle)];
      const u=unit(sub(plan,mul(T,dot(plan,T)))), v=cross(T,u);
      const l=w*(1-.79*t), b=ep*(1-.60*t)*(1+.38*Math.sin(Math.PI*t));
      const c=courbe(t);
      p.push(add(c,mul(u,l)),add(c,mul(v,b*1.35)),add(c,mul(u,-l)),add(c,mul(v,-b*.75)));
    }
    const sommet=p.length;p.push(courbe(1));
    const face=(a,b,c,k)=>{f.push([a,b,c]);bandes.push(k);};
    face(0,2,1,0);face(0,3,2,0);
    for(let k=0;k<ts.length-1;k++)for(let j=0;j<4;j++){
      const a=k*4+j,b=k*4+(j+1)%4;
      if(j%2){face(a,b,a+4,k);face(b,b+4,a+4,k);}
      else{face(a,b,b+4,k);face(a,b+4,a+4,k);}
    }
    for(let j=0;j<4;j++)face(sommet-4+j,sommet-4+(j+1)%4,sommet,2);
    // Normales par angle de coin, sans mélange entre les brins ni entre
    // la coupe du pied et les flancs. Même lissage de part et d'autre
    // de la transition de pigment. Garde-fou sur les pointes très pliées.
    const n=p.map(()=>[0,0,0]), normales=[];
    f.forEach((ids,k)=>{
      const fn=unit(cross(sub(p[ids[1]],p[ids[0]]),sub(p[ids[2]],p[ids[0]])));normales.push(fn);
      if(k<2)return;
      ids.forEach((id,j)=>{const a=sub(p[ids[(j+1)%3]],p[id]),b=sub(p[ids[(j+2)%3]],p[id]);n[id]=add(n[id],mul(fn,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));});
    });
    const lisses=n.map(unit);
    f.forEach((ids,k)=>{
      const fn=normales[k];
      piece(bandes[k],teinte).tri.push([...ids.map(id=>p[id]),...ids.map(id=>k<2||dot(fn,lisses[id])<=1e-5?fn:lisses[id])]);
    });
  }
  B.poste[NOM]={
    placement:{recul:[.035,.65],pas:.29,souplesse:.88,rayon:.23,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const palette=Object.prototype.hasOwnProperty.call(PALETTES,o.saison)?PALETTES[o.saison]:PALETTES.automne;
      const val=v=>Number.isFinite(v)?clamp(v,-1,1):0;
      const vent=Array.isArray(o.vent)?[val(o.vent[0]),val(o.vent[1])]:[val(o.vent),0];
      const pieces=[], cache={};
      const piece=(etage,teinte)=>{
        const cle=['base','olive','paille'][etage]+'-'+teinte;
        if(!cache[cle]){const facteur=[.68,1,1.36][teinte];cache[cle]={nom:'poste-'+NOM+'-'+cle,tri:[],mat:27,couleur:palette[etage].map(v=>v*facteur),groupe:NOM};pieces.push(cache[cle]);}
        return cache[cle];
      };
      // 90 brins à 22 triangles; le LOD distant retient 21 brins répartis
      // sur les mêmes ancrages avec 14 triangles par brin.
      for(let j=0;j<(loin?21:90);j++){
        const i=loin?j*4+(j%3):j;
        brin(piece,rng(s^Math.imul(i+1,0x9e3779b1)),i,loin,vent);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
