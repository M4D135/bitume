(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='tronc-chene-b', TAU=2*Math.PI;
  const palette=[ [.031,.024,.018], [.043,.033,.026], [.050,.036,.026],
    [.057,.044,.034], [.063,.050,.039], [.046,.041,.030] ];
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g)) return g>>>0;
    if(typeof g==='string') {let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 362;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const distance=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
    const r=rng(seed(o.graine)), phase=TAU*r();
    const racines=[];
    let az=phase;
    for(let i=0;i<5;i++){
      racines.push({a:az, longueur:.39+.38*r(), haut:.47+.50*r(), largeur:.20+.22*r(), courbe:(r()-.5)*.7});
      az+=TAU/5+(.7*r()-.35);
    }
    const plaques=[], n=18; let somme=0;
    for(let i=0;i<n;i++){
      const p={largeur:.55+1.05*r(), phase:TAU*r(), phase2:TAU*r(), onde:1.9+2.7*r(),
        profondeur:.031+.045*r(), hauteur:.5+1.0*r(), cote:.28+.25*r(),
        teinte:1+Math.floor(r()*4), grain:r()};
      somme+=p.largeur;plaques.push(p);
    }
    let a=phase+.23;
    for(const p of plaques){p.a=a;p.w=TAU*p.largeur/somme;a+=p.w;}
    const inclinaison=[.10*(r()-.5),.13*(r()-.5)], ondulation=TAU*r();
    const N=loin?24:72;
    const hauteurs=loin?[0,.055,.15,.32,.60,.92,1.35,1.95,2.7,3.55,4.3,5]:
      [0,.045,.12,.23,.38,.59,.83,1.08,1.30,1.55,1.78,2.02,2.24,2.49,2.72,2.97,3.20,3.46,3.72,3.96,4.22,4.48,4.74,5];
    const points=[], indices=[], normales=[], pieces=[], parNom=new Map();
    const noms=['crevasses','brun','ecorce','gris-brun','cretes','patine'];
    function piece(k){if(!parNom.has(k)){const p={nom:'poste-'+NOM+'-'+noms[k],tri:[],mat:26,couleur:palette[k].slice(),groupe:NOM};parNom.set(k,p);pieces.push(p);}return parNom.get(k);}
    function point(v){points.push(v);normales.push([0,0,0]);return points.length-1;}
    function centre(y){return [inclinaison[0]*y/5+.027*Math.sin(y*.95+ondulation)*Math.sin(y*.5),y,
      inclinaison[1]*y/5+.034*Math.sin(y*.70+ondulation)*Math.sin(y*.5)];}
    function deplacement(p,y){return p.w*(.14*Math.sin(p.onde*y*.75+p.phase)+.075*Math.sin(y*4.6+p.phase2));}
    function relief(angle,y){
      let ext=0;
      for(const q of racines){const t=clamp(y/q.haut,0,1);if(t===1)continue;
        const d=distance(angle,q.a+q.courbe*(1-t));
        const w=q.largeur*(.60+1.05*t);
        ext+=q.longueur*Math.pow(1-t,1.82)*Math.exp(-Math.pow(d/w,2));
      }
      return ext;
    }
    for(let j=0;j<hauteurs.length;j++)for(let i=0;i<N;i++){
      const h=hauteurs[j];
      const k=loin?Math.floor(i*n/N):Math.floor(i/4), p=plaques[k], suivant=plaques[(k+1)%n];
      const s=loin?(i*n/N-k):[0,.13+.06*Math.sin(h*3.1+p.phase),p.cote+.18+.07*Math.sin(h*2.7+p.phase2),.85+.06*Math.sin(h*4.2+p.phase)][i%4];
      const angle0=p.a+s*p.w;
      const gap=j===0||j===hauteurs.length-1?0:Math.min(h-hauteurs[j-1],hauteurs[j+1]-h);
      const y=h+gap*.39*Math.sin(angle0*3+ondulation+h*2.7)*Math.sin(angle0*7+h*1.6+p.phase);
      const angle=angle0+(1-s)*deplacement(p,y)+s*deplacement(suivant,y)+.036*Math.sin(y*1.2+ondulation);
      const profondeur=p.profondeur*(.73+.27*Math.sin(y*p.onde+p.phase));
      const fermeture=.28+.72*Math.pow(.5+.5*Math.sin(y*2.9+p.phase2),.85);
      const profil=loin?-.012*Math.cos(angle0*9+p.phase):[-profondeur*fermeture,.005+.012*Math.sin(y*7.1+p.phase),.016+.015*Math.sin(y*p.onde*2+p.phase2),-.005+.012*Math.sin(y*5.8+p.phase2)][i%4];
      const base=.355-.011*y + .017*Math.cos(angle*2+ondulation)+.009*Math.sin(angle*3-y*.8+phase)
        + .011*Math.sin(angle*5+y*.55+phase)+.013*Math.exp(-y*3);
      const texture=loin?0:.014*Math.sin(y*9.1+p.phase+angle*4)+.010*Math.sin(y*17.3+p.phase2+angle*11);
      // Plaques localement fendues transversalement, avec des extrémités en biseau.
      const coupure=Math.pow(.5+.5*Math.sin(y*(7.4+p.grain*4.0)+p.phase2+2*s),9);
      const ecaille=loin?0:-.028*coupure*Math.sin(Math.PI*s);
      const radius=base+relief(angle,y)+profil+texture+ecaille;
      const c=centre(y);
      point([c[0]+radius*Math.cos(angle),y,c[2]+radius*Math.sin(angle)]);
    }
    function face(a,b,c,k,cap){
      const ab=sub(points[b],points[a]),ac=sub(points[c],points[a]),f=unit(cross(ab,ac));
      if(!cap){const ids=[a,b,c];for(let j=0;j<3;j++){
        const i=ids[j],u=sub(points[ids[(j+1)%3]],points[i]),v=sub(points[ids[(j+2)%3]],points[i]);
        normales[i]=add(normales[i],mul(f,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }}
      indices.push([a,b,c,k,f,cap]);
    }
    for(let j=0;j<hauteurs.length-1;j++)for(let i=0;i<N;i++){
      const a=j*N+i,b=j*N+(i+1)%N,c=a+N,d=b+N;
      const p=plaques[loin?Math.floor(i*n/N):Math.floor(i/4)], h=hauteurs[j];
      let k=clamp(2+Math.round(.7*Math.sin(h*p.onde+p.phase2)+.45*Math.cos(i*2.4+j*1.7+p.phase)),1,4);
      if(!loin&&(i%4===0||i%4===3)&&Math.sin(h*3.1+p.phase2)>-.15) k=Math.sin(j*1.6+p.phase+i*.9)>.15?0:1;
      if(!loin&&Math.sin(h*(7.4+p.grain*4.0)+p.phase2+(i%4)*.5)>.96) k=Math.min(k,1);
      if(h<.38&&Math.sin(p.phase+phase)>.67&&Math.cos(j*2.3+i*1.3)>.1)k=5;
      if((j+i)%2){face(a,c,d,k);face(a,d,b,k);}else{face(a,c,b,k);face(b,c,d,k);}
    }
    const bas=point(centre(0)), haut=point(centre(5)), fin=(hauteurs.length-1)*N;
    for(let i=0;i<N;i++){const k=(i+1)%N;face(bas,i,k,1,true);face(haut,fin+k,fin+i,2,true);}
    const lisses=normales.map(v=>Math.hypot(...v)>0?unit(v):[0,1,0]);
    // Les crevasses très concaves ne doivent pas retourner une normale interpolée.
    function normale(i,f,cap){if(cap)return f;const n=lisses[i],d=dot(n,f);return d>.08?unit(add(mul(n,.84),mul(f,.16))):unit(add(n,mul(f,.15-d)));}
    for(const [a,b,c,k,f,cap] of indices)piece(k).tri.push([points[a],points[b],points[c],normale(a,f,cap),normale(b,f,cap),normale(c,f,cap)]);
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[1.4,8],pas:5.5,souplesse:0,rayon:1.3,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
