(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='monocoque-visible', EPAIS=.003, TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>a+(b-a)*t;
  const pow=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);
  function semence(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function hasard(s){s=Math.imul(s^(s>>>16),0x45d9f3b);s=Math.imul(s^(s>>>16),0x45d9f3b);return ((s^(s>>>16))>>>0)/4294967296;}
  // Normales ponderées par angle, séparées aux chants du stratifié.
  // Le miroir conserve l'orientation des volumes et des normales.
  function maille(p,pv,f,s){
    const n=pv.map(()=>[0,0,0]);
    const nf=f.map(t=>{
      const d=unit(cross(sub(pv[t[1]],pv[t[0]]),sub(pv[t[2]],pv[t[0]])));
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(pv[t[(j+1)%3]],pv[i]),b=sub(pv[t[(j+2)%3]],pv[i]);
        n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
      return d;
    });
    const nn=n.map(v=>Math.hypot(...v)>1e-14?unit(v):[0,0,1]);
    const miroir=v=>[v[0],v[1],v[2]*s];
    f.forEach((face,k)=>{
      const t=s<0?[face[0],face[2],face[1]]:face;
      p.tri.push(t.map(i=>miroir(pv[i])).concat(t.map(i=>miroir(dot(nn[i],nf[k])>1e-5?nn[i]:nf[k]))));
    });
  }
  const quad=(f,a,b,c,d)=>f.push([a,b,c],[a,c,d]);
  function chant(p,a,b,ids,ferme,s){
    const pts=ids.map(i=>a[i]).concat(ids.map(i=>b[i])),f=[],n=ids.length;
    for(let i=0;i<(ferme?n:n-1);i++){const j=(i+1)%n;quad(f,j,i,i+n,j+n);}
    maille(p,pts,f,s);
  }
  // Surface à deux peaux, écart exact de 3 mm suivant la normale locale.
  // u croît sur les rangées, v sur les colonnes ; u peut être périodique.
  function coque(p,g,ferme,s,ancre){
    const nu=g.length,nv=g[0].length,ix=(i,j)=>i*nv+j;
    const a=g.flat(),b=[],f=[];
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
      const u=sub(g[ferme?(i+1)%nu:Math.min(i+1,nu-1)][j],g[ferme?(i+nu-1)%nu:Math.max(i-1,0)][j]);
      const v=sub(g[i][Math.min(j+1,nv-1)],g[i][Math.max(j-1,0)]);
      b.push(sub(g[i][j],mul(unit(cross(u,v)),EPAIS)));
    }
    if(ancre){const min=Math.min(...b.map(v=>v[1]));for(const v of a.concat(b))v[1]-=min;}
    for(let i=0;i<(ferme?nu:nu-1);i++)for(let j=0;j<nv-1;j++){
      const k=(i+1)%nu;quad(f,ix(i,j),ix(k,j),ix(k,j+1),ix(i,j+1));
    }
    maille(p,a,f,s);maille(p,b,f.map(t=>[t[0],t[2],t[1]]),s);
    chant(p,a,b,Array.from({length:nu},(_,i)=>ix(i,0)),ferme,s);
    chant(p,a,b,Array.from({length:nu},(_,i)=>ix(nu-1-i,nv-1)),ferme,s);
    if(!ferme){
      chant(p,a,b,Array.from({length:nv},(_,j)=>ix(0,nv-1-j)),false,s);
      chant(p,a,b,Array.from({length:nv},(_,j)=>ix(nu-1,j)),false,s);
    }
  }
  function contour(t,rx,ry){const x=rx*pow(Math.cos(t),.43),y=ry*pow(Math.sin(t),.43);return [x+.14*y,.35+y*(1-.09*x/.88)-.018*x/.88];}
  const peauZ=(x,y)=>.724+.024*(1-(x/.94)**2)+.012*(1-((y-.35)/.29)**2);
  const fondZ=x=>.641+.007*(1-(x/.86)**2);
  // Fond du caisson fermé sur son chant, en retrait de la peau extérieure.
  // Les nervures restent dégagées dans ce logement sans panneau rapporté.
  function fond(p,n,s){
    const a=[],b=[],f=[];
    for(let i=0;i<n;i++){
      const [x,y]=contour(i*TAU/n,.755,.183),z=fondZ(x);
      a.push([x,y,z]);b.push(sub([x,y,z],mul(unit([.014*x/(.86*.86),0,1]),EPAIS)));
      f.push([n,i,(i+1)%n]);
    }
    a.push([0,.35,fondZ(0)]);b.push([0,.35,fondZ(0)-EPAIS]);
    maille(p,a,f,s);maille(p,b,f.map(t=>[t[0],t[2],t[1]]),s);
    chant(p,a,b,Array.from({length:n},(_,i)=>i),true,s);
  }
  // Douilles d'ancrage noyées, sans perçage fictif : rondelle annulaire réelle.
  function bague(p,x,y,z,s){
    const n=8,g=[];
    for(let i=0;i<n;i++){
      const a=i*TAU/n,c=Math.cos(a),d=Math.sin(a);
      g.push([[x+.010*c,y+.010*d,z],[x+.0045*c,y+.0045*d,z]]);
    }
    coque(p,g,true,s);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:2.1,souplesse:0,rayon:1.2,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,graine=semence(o.graine);
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const e=hasard(graine)*.006;
      const flanc=piece('peaux-carbone',7.125,[.044+e,.047+e,.051+e]);
      const interieur=piece('fonds-caissons',7.125,[.025,.028,.031]);
      const nervures=piece('nervures-omega',7.125,[.061+e,.065+e,.069+e]);
      const cuve=piece('fond-cuve',7.125,[.031,.035,.038]);
      const attaches=loin?null:piece('inserts-usines',1.125,[.33,.35,.37]);
      const n=loin?12:48;
      for(const s of [-1,1]){
        const g=[];
        for(let i=0;i<n;i++){
          const a=i*TAU/n,ext=contour(a,.88,.27),int=contour(a,.71,.158);
          g.push((loin?[0,1]:[0,.62,.87,1]).map(t=>{
            const x=mix(ext[0],int[0],t),y=mix(ext[1],int[1],t);
            const retrait=Math.pow(Math.max(0,(t-.62)/.38),2);
            const z=mix(peauZ(x,y),fondZ(x)+.002,retrait);
            return [x,y,z];
          }));
        }
        coque(flanc,g,true,s);fond(interieur,n,s);
        const centres=loin?[-.47,0,.47]:[-.51,-.255,0,.255,.51];
        centres.forEach((cx,i)=>{
          const profil=loin?[[-.051,0],[-.022,.038],[.022,.038],[.051,0]]:
            [[-.058,0],[-.044,0],[-.034,.009],[-.021,.038],[.021,.038],[.034,.009],[.044,0],[.058,0]];
          const rows=loin?1:3,r=[];
          const penche=(i%2?-.065:.065)+.012*(hasard(graine^Math.imul(i+1,0x9e3779b1))-.5);
          for(let j=0;j<=rows;j++){
            const t=j/rows,y=mix(.510,.190,t)-.018*cx/.88,w=.76+.24*Math.sin(Math.PI*t),x0=cx+(t-.5)*penche;
            const hauteur=loin?.82:.18+.82*Math.sin(Math.PI*t);
            r.push(profil.map(([dx,dz])=>{const x=x0+dx*w;return [x,y,fondZ(x)+.0035+dz*hauteur];}));
          }
          coque(nervures,r,false,s);
        });
        if(attaches)for(const x of [-.54,0,.54])for(const y of [.128,.572])bague(attaches,x,y,peauZ(x,y)+.002,s);
      }
      // Cuve continue : plancher de 3 mm, remontées latérales vers les flancs.
      const section=loin?[[.648,.205],[.52,.003],[-.52,.003],[-.648,.205]]:
        [[.648,.205],[.644,.100],[.615,.035],[.57,.008],[.51,.003],[-.51,.003],[-.57,.008],[-.615,.035],[-.644,.100],[-.648,.205]];
      const sol=(loin?[-.80,.80]:[-.80,-.4,0,.4,.80]).map(x=>section.map(([z,y])=>[x,y,z]));
      coque(cuve,sol,false,1,true);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
