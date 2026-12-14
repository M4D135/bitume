(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='faisceau-cablage', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=t=>Math.max(0,Math.min(1,t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 256;
  }
  function rng(g){let s=seed(g);return()=>{s=(s+0x6d2b79f5)>>>0;let x=Math.imul(s^(s>>>15),1|s);x^=x+Math.imul(x^(x>>>7),61|x);return((x^(x>>>14))>>>0)/4294967296;};}
  const face=(p,a,b,c,na,nb,nc)=>p.tri.push([a,b,c,na,nb,nc]);
  function plat(p,a,b,c){const n=unit(cross(sub(b,a),sub(c,a)));face(p,a,b,c,n,n,n);}
  function repere(centre,t){
    const w=unit(sub(centre(clamp(t+1e-5)),centre(clamp(t-1e-5))));
    const u=[0,1,0],v=cross(w,u);return [w,u,v];
  }
  // Balayage à rayon variable. Les anneaux partagent les normales de flanc,
  // tandis que les lèvres et les extrémités ont une normale axiale distincte.
  function nappe(p,centre,profil,n,interieur){
    const c=profil.map(([t])=>centre(t));
    const r=profil.map((v,i)=>{
      const [t,rayon]=v,[w,u,z]=repere(centre,t);
      const a=Math.max(0,i-1),b=Math.min(profil.length-1,i+1);
      const pente=(profil[b][1]-profil[a][1])/Math.hypot(...sub(c[b],c[a]));
      const points=[],normales=[];
      for(let j=0;j<n;j++){
        const angle=TAU*j/n,rad=add(mul(u,Math.cos(angle)),mul(z,Math.sin(angle)));
        points.push(add(c[i],mul(rad,rayon)));
        normales.push(mul(unit(sub(rad,mul(w,pente))),interieur?-1:1));
      }
      return {points,normales,w,centre:c[i]};
    });
    for(let i=0;i<r.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,a=r[i],b=r[i+1];
      if(interieur){
        face(p,a.points[j],b.points[k],a.points[k],a.normales[j],b.normales[k],a.normales[k]);
        face(p,a.points[j],b.points[j],b.points[k],a.normales[j],b.normales[j],b.normales[k]);
      }else{
        face(p,a.points[j],a.points[k],b.points[k],a.normales[j],a.normales[k],b.normales[k]);
        face(p,a.points[j],b.points[k],b.points[j],a.normales[j],b.normales[k],b.normales[j]);
      }
    }
    return [r[0],r[r.length-1]];
  }
  function cylindre(p,c,profil,n){
    const r=nappe(p,c,profil,n,false);
    r.forEach((a,i)=>{const normale=mul(a.w,i?1:-1);for(let j=0;j<n;j++){
      const k=(j+1)%n;face(p,a.centre,a.points[i?j:k],a.points[i?k:j],normale,normale,normale);
    }});
  }
  function gaine(p,c,externe,interne,n){
    const a=nappe(p,c,externe,n,false),b=nappe(p,c,interne,n,true);
    for(let i=0;i<2;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,o=a[i].points,q=b[i].points,nn=mul(a[i].w,i?1:-1);
      if(i){face(p,o[j],q[k],q[j],nn,nn,nn);face(p,o[j],o[k],q[k],nn,nn,nn);}
      else{face(p,o[j],q[j],q[k],nn,nn,nn);face(p,o[j],q[k],o[k],nn,nn,nn);}
    }
  }
  // Boîtier moulé : biseaux physiques, faces planes, pas de texture ni de texte.
  function bloc(p,x0,x1,y,z,h,l,b){
    if(x1<x0)[x0,x1]=[x1,x0];
    const a=h/2,d=l/2;
    const yz=b?[[-a+b,-d],[a-b,-d],[a,-d+b],[a,d-b],[a-b,d],[-a+b,d],[-a,d-b],[-a,-d+b]]:[[-a,-d],[a,-d],[a,d],[-a,d]];
    const n=yz.length,bb=Math.min(b,(x1-x0)*.2),paliers=b?[[x0,.89],[x0+bb,1],[x1-bb,1],[x1,.89]]:[[x0,1],[x1,1]];
    const r=paliers.map(([x,s])=>yz.map(([v,w])=>[x,y+s*v,z+s*w]));
    for(let i=0;i<r.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n;plat(p,r[i][j],r[i][k],r[i+1][k]);plat(p,r[i][j],r[i+1][k],r[i+1][j]);
    }
    const f=r[0],g=r[r.length-1];for(let j=1;j<n-1;j++){plat(p,f[0],f[j+1],f[j]);plat(p,g[0],g[j],g[j+1]);}
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.46,souplesse:0,rayon:.23,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine);
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const rouge=piece('fil-rouge',17,[.34,.017,.012]),noir=piece('fil-noir',7.375,[.027,.026,.024]);
      const protecteur=piece('gaine-annelee',7.375,[.033,.031,.029]);
      const embase=piece('connecteur-embase',7.375,[.68,.65,.56]),fiche=piece('connecteur-fiche',7.375,[.84,.81,.72]);
      const clips=piece('verrous',7.375,[.74,.71,.64]),joint=piece('joints',7,[.047,.042,.034]);
      const liens=piece('serflex',7.375,[.021,.020,.018]);
      const amp=.009+.004*r(),biais=.004*(r()-.5);
      const z=t=>Math.sin(Math.PI*t)**2*(amp*Math.sin(TAU*t)+biais);
      const dz=t=>Math.PI*Math.sin(TAU*t)*(amp*Math.sin(TAU*t)+biais)+Math.sin(Math.PI*t)**2*amp*TAU*Math.cos(TAU*t);
      // Longueur curviligne nominale de 400 mm, indépendante de la courbure.
      let bas=.38,haut=.4;
      for(let k=0;k<28;k++){
        const l=(bas+haut)/2;let s=0;for(let j=0;j<=64;j++)s+=(j===0||j===64?1:j%2?4:2)*Math.hypot(l,dz(j/64));
        if(s/192>.4)haut=l;else bas=l;
      }
      const l=(bas+haut)/2,y=.0062,c=t=>[(t-.5)*l,y,z(t)];
      const fil=s=>t=>{const a=c(t),v=repere(c,t)[2],d=.00162+.0009*Math.max(0,1-Math.min(t,1-t)/.12)**2;return add(a,mul(v,d*s));};
      const echantillons=loin?[0,.12,.31,.50,.69,.88,1]:[0,.025,.06,.12,.17,.24,.31,.38,.45,.50,.55,.62,.69,.76,.83,.88,.94,.975,1];
      for(const [p,s] of [[rouge,1],[noir,-1]])cylindre(p,fil(s),echantillons.map(t=>[t,.0015]),loin?6:8);
      const debut=.12,fin=.88,n=loin?6:10;
      const tG=u=>debut+(fin-debut)*u;
      const ext=[];
      if(loin){for(let j=0;j<=4;j++)ext.push([tG(j/4),.00545]);}
      else{
        const anneaux=48;
        for(let j=0;j<anneaux;j++)for(const [f,a] of [[0,.00435],[.27,.00565],[.70,.00565]])ext.push([tG((j+f)/anneaux),a]);
        ext.push([fin,.00435]);
      }
      const nb=loin?4:8,interne=Array.from({length:nb+1},(_,i)=>[tG(i/nb),.00375]);
      gaine(protecteur,c,ext,interne,n);
      for(const s of [-1,1]){
        const x=s*l/2, bx=(p,a,b,cy,cz,h,w,v)=>bloc(p,x+s*a,x+s*b,cy,cz,h,w,loin?0:v);
        bx(embase,-.014,.002,y,0,.0124,.014,.0008);
        bx(fiche,.00265,.017,y,0,.0116,.013,.0007);
        bx(joint,.0018,.0030,y,0,.0105,.012,0);
        bx(clips,-.004,.008,.0125,0,.0020,.0055,.00035);
        if(!loin){
          bx(joint,-.016,-.0138,y,0,.0054,.0086,0);
          bx(joint,.0008,.0058,.012,0,.0013,.0050,0);
          // Ergots latéraux et nervures de préhension du corps injecté.
          for(const zz of [-.0068,.0068])bx(clips,.006,.013,.0062,zz,.004,.0012,0);
        }
      }
      for(const t0 of [.29,.5,.71]){
        const t=t0+.012*(r()-.5),a=t-.0035,b=t+.0035;
        if(loin)cylindre(liens,c,[[a,.0062],[b,.0062]],6);
        else gaine(liens,c,[[a,.0062],[b,.0062]],[[a,.00525],[b,.00525]],10);
        const [x,cy,cz]=c(t),az=.75*(t0-.5)*3+.30*(r()-.5);
        const hy=cy+.0062*Math.cos(az),hz=cz+.0062*Math.sin(az);
        bloc(liens,x-.0021,x+.0021,hy,hz,.0031,.004,0);
        if(!loin)bloc(liens,x-.00115,x+.00115,hy+.00035,hz+.0025,.0011,.0032,0);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
