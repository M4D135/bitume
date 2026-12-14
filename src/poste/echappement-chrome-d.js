(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='echappement-chrome-d', TAU=2*Math.PI;
  const palette={
    chrome:[1.25,[.43,.40,.37]],
    paille:[1.25,[.39,.31,.22]],
    bronze:[1.25,[.33,.23,.17]],
    violet:[1.25,[.23,.19,.27]],
    bleu:[1.25,[.12,.21,.35]],
    bleuGris:[1.25,[.20,.26,.35]],
    levre:[1.25,[.42,.40,.37]],
    suie:[7,[.0006,.0005,.0004]],
    suieBord:[7,[.009,.007,.005]],
    soudure:[1.125,[.30,.26,.23]],
    collier:[1.125,[.34,.32,.29]],
    fixation:[1.125,[.27,.25,.22]],
    poussiere:[18.125,[.17,.13,.095]],
    rayure:[1.125,[.49,.46,.41]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const smooth=t=>t*t*(3-2*t);
  const bell=(t,c,w)=>Math.exp(-(((t-c)/w)**2));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 600;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let z=Math.imul(s^(s>>>15),1|s);z^=z+Math.imul(z^(z>>>7),61|z);return ((z^(z>>>14))>>>0)/4294967296;};}
  // Centre en S, sorties vers -x ; les deux bouches sont horizontales.
  function frame(t,side){
    const s=Math.sin(Math.PI*t), q=Math.sin(2*Math.PI*t);
    const c=[.3-.6*t,.042+.011*(1-smooth(t))+.072*s*s,side*(.119+.033*s*s-.008*q*q)];
    const tangent=unit([-.6,-.066*t*(1-t)+.072*Math.PI*Math.sin(TAU*t),side*(.033*Math.PI*Math.sin(TAU*t)-.016*Math.PI*Math.sin(2*TAU*t))]);
    const u=unit(sub([0,1,0],mul(tangent,tangent[1]))),v=cross(tangent,u);
    return {c,tangent,u,v};
  }
  const radial=(f,a)=>add(mul(f.u,Math.cos(a)),mul(f.v,Math.sin(a)));
  function tri(p,a,b,c,na,nb,nc){
    const n=cross(sub(b,a),sub(c,a));
    if(dot(n,add(add(na,nb),nc))<0)p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  function band(p,a,b,na,nb,reverse=false){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      if(!reverse){tri(p,a[i],a[j],b[j],na[i],na[j],nb[j]);tri(p,a[i],b[j],b[i],na[i],nb[j],nb[i]);}
      else{tri(p,a[i],b[j],a[j],na[i],nb[j],na[j]);tri(p,a[i],b[i],b[j],na[i],nb[i],nb[j]);}
    }
  }
  // Un anneau fermé autour du tube : profil axial/radial, normales au profil.
  function anneau(p,side,t,n,profil){
    const f=frame(t,side), rings=[],norms=[];
    for(let k=0;k<profil.length;k++){
      const [x,r]=profil[k], prev=profil[(k+profil.length-1)%profil.length],next=profil[(k+1)%profil.length];
      const a=unit([x-prev[0],r-prev[1],0]),b=unit([next[0]-x,next[1]-r,0]);
      const normal=unit([-a[1]-b[1],a[0]+b[0],0]);
      const pts=[],ns=[];
      for(let j=0;j<n;j++){
        const d=radial(f,j*TAU/n);
        pts.push(add(add(f.c,mul(f.tangent,x)),mul(d,r)));
        ns.push(unit(add(mul(f.tangent,normal[0]),mul(d,normal[1]))));
      }
      rings.push(pts);norms.push(ns);
    }
    for(let k=0;k<rings.length;k++){const j=(k+1)%rings.length;band(p,rings[k],rings[j],norms[k],norms[j]);}
  }
  // Vis à six pans, tête fermée ; axe suivant la normale locale du collier.
  function vis(p,c,w,u,r,h){
    const v=cross(w,u),a=[],b=[];
    for(let i=0;i<6;i++){
      const t=TAU*i/6,d=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
      a.push(add(c,mul(d,r)));b.push(add(add(c,mul(w,h)),mul(d,r*.89)));
    }
    for(let i=0;i<6;i++){
      const j=(i+1)%6,n=unit(cross(sub(a[j],a[i]),w));
      tri(p,a[i],a[j],b[j],n,n,n);tri(p,a[i],b[j],b[i],n,n,n);
      tri(p,c,a[j],a[i],mul(w,-1),mul(w,-1),mul(w,-1));
      tri(p,add(c,mul(w,h)),b[i],b[j],w,w,w);
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.65,souplesse:0,rayon:.36,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const pieces=[],parNom=Object.create(null);
      function piece(k){if(!parNom[k]){const [mat,couleur]=palette[k];parNom[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(parNom[k]);}return parNom[k];}
      const n=loin?10:24;
      const ts=loin?[0,.21,.25,.48,.65,.76,.89,1]:[0,.065,.13,.20,.27,.316,.324,.332,.40,.465,.53,.585,.640,.648,.656,.72,.77,.82,.875,.93,.97,1];
      const mats=loin?['chrome','collier','chrome','paille','violet','bleu','bleuGris']:
        ['chrome','chrome','chrome','chrome','chrome','soudure','soudure','chrome','chrome','chrome','paille','paille','soudure','soudure','bronze','paille','violet','bleu','bleuGris','bleuGris','levre'];
      for(const side of [-1,1]){
        const r=rng(g^(side<0?0x9e3779b9:0x85ebca6b)),phase=r()*TAU,phase2=r()*TAU;
        function rayon(t,a,inner){
          const base=.031+.008*smooth(t);
          if(inner)return base-.0032+.0014*smooth(Math.max(0,Math.min(1,(t-.90)/.10)));
          const enveloppe=Math.sin(Math.PI*t)**2;
          const usure=.00022*enveloppe*(Math.sin(3*a+phase+8*t)+.65*Math.sin(7*a+phase2-13*t));
          const dent=-.00055*bell(t,.81,.045)*enveloppe*(.5+.5*Math.cos(a-phase))**8;
          const bead=loin?.0018*bell(t,.23,.033):
            .0024*bell(t,.324+.0016*Math.sin(7*a+phase),.006)*(1+.38*Math.cos(8*a+phase))+.0021*bell(t,.648+.0016*Math.sin(7*a+phase2),.006)*(1+.37*Math.cos(7*a+phase2));
          return base+usure+dent+bead+.003*smooth(Math.max(0,Math.min(1,(t-.965)/.035)));
        }
        function surface(t,a,inner){const f=frame(t,side);return add(f.c,mul(radial(f,a),rayon(t,a,inner)));}
        function normale(t,a,inner){
          const lo=Math.max(0,t-.00005),hi=Math.min(1,t+.00005);
          const na=sub(surface(t,a+.0001,inner),surface(t,a-.0001,inner));
          const nt=sub(surface(hi,a,inner),surface(lo,a,inner));
          return mul(unit(cross(na,nt)),inner?-1:1);
        }
        const ext=[],int=[],ne=[],ni=[];
        for(let k=0;k<ts.length;k++){
          const t=ts[k],a=[],b=[],na=[],nb=[];
          for(let j=0;j<n;j++){
            const ang=j*TAU/n;
            const decal=k>0&&k<ts.length-1&&!loin?(t>.30&&t<.67?.0016:.005)*Math.sin((t>.30&&t<.67?7:3)*ang+phase+4*t):0;
            const weld=t>=.316&&t<=.332?.0016*Math.sin(7*ang+phase):t>=.640&&t<=.656?.0016*Math.sin(7*ang+phase2):null;
            const tt=t+(weld===null?decal:weld);
            a.push(surface(tt,ang,false));b.push(surface(tt,ang,true));
            na.push(normale(tt,ang,false));nb.push(normale(tt,ang,true));
          }
          ext.push(a);int.push(b);ne.push(na);ni.push(nb);
        }
        const peau=[],creux=[];
        for(let k=0;k<ts.length-1;k++){
          const p=piece(mats[k]),debut=p.tri.length;
          band(p,ext[k],ext[k+1],ne[k],ne[k+1]);
          if(!loin&&k>0&&k<ts.length-2){const faces=p.tri.slice(debut);peau.push(...faces);if(mats[k]==='soudure'||k===3||k===4)creux.push(...faces);}
        }
        const garde=loin?ts.map((_,k)=>k):[0,1,2,3,4,7,8,9,10,11,13,15,17,19,21];
        for(let i=1;i<garde.length;i++){const a=garde[i-1],b=garde[i];band(piece(i===1||i===garde.length-1?'suieBord':'suie'),int[a],int[b],ni[a],ni[b],true);}
        // Bords annulaires, jamais de disque noir qui obturerait la sortie.
        for(const k of [0,ts.length-1]){
          const w=mul(frame(ts[k],side).tangent,k===0?-1:1),ns=ext[k].map(()=>w);
          band(piece('levre'),ext[k],int[k],ns,ns,k===0);
        }
        if(loin)continue;
        // Collier à double lèvre, légèrement dégagé de la peau, et tête hexagonale.
        const t=.235,base=rayon(t,0,false)+.0006;
        anneau(piece('collier'),side,t,24,[[-.010,base],[-.010,base+.0015],[-.007,base+.003], [.007,base+.003],[.010,base+.0015],[.010,base]]);
        const f=frame(t,side),ang=side*.45,w=radial(f,ang);
        vis(piece('fixation'),add(f.c,mul(w,base+.0025)),w,f.tangent,.006,.007);
        // Patine millimétrique, projetée sur les vrais triangles (pas sur un
        // cylindre idéal) : aucun flottement lorsque le tube est courbé.
        function trace(k,faces){
          const f=faces[Math.floor(r()*faces.length)], [a,b,c,na,nb,nc]=f;
          const normal=unit(cross(sub(b,a),sub(c,a)));
          const x=.16+.18*r(),y=.16+.20*r(),z=1-x-y;
          const centre=add(add(mul(a,x),mul(b,y)),mul(c,z));
          const d=unit(sub(b,a)),e=unit(cross(normal,d));
          const l=k==='rayure'?.0018+.0023*r():.00035+.0007*r();
          const w=k==='rayure'?.00009+.00012*r():.00022+.00045*r();
          const p=add(centre,mul(normal,.00007));
          const u=add(p,add(mul(d,-l),mul(e,-w))),v=add(p,add(mul(d,l),mul(e,-w*.5)));
          const q=add(p,add(mul(d,l*.72),mul(e,w))),j=add(p,add(mul(d,-l*.6),mul(e,w*.7)));
          const n=unit(add(add(mul(na,x),mul(nb,y)),mul(nc,z))),dest=piece(k);
          tri(dest,u,v,q,n,n,n);tri(dest,u,q,j,n,n,n);
        }
        for(let i=0;i<18;i++)trace('rayure',peau);
        for(let i=0;i<34;i++)trace('poussiere',i<22?creux:peau);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
