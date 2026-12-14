(function(B){'use strict';B.poste=B.poste||{};
  // Radiateur frontal : x avant, y haut, z droite. Dimensions 800 x 400 mm.
  const NOM='radiateur-honeycomb';
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const norm=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
  function face(p,a,b,c,n,na=n,nb=n,nc=n){
    if(dot(cross(sub(b,a),sub(c,a)),n)<0)p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,n,na=n,nb=n,nc=n,nd=n){
    face(p,a,b,c,n,na,nb,nc);face(p,a,c,d,n,na,nc,nd);
  }
  function graine(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 143;
  }
  function hasard(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Profil convexe extrudé. Les arêtes des extrémités restent nettes ; les
  // congés du profil à huit côtés ont des normales interpolées.
  function prisme(p,profil,axe,min,max,lisse){
    const point=(v,t)=>axe===2?[v[0],v[1],t]:axe===1?[v[0],t,v[1]]:[t,v[0],v[1]];
    const a=profil.map(v=>point(v,min)),b=profil.map(v=>point(v,max));
    const n=profil.length,centre=a.reduce((s,v)=>add(s,v),[0,0,0]).map(v=>v/n);
    const bas=[0,0,0],haut=[0,0,0];bas[axe]=-1;haut[axe]=1;
    for(let i=1;i<n-1;i++){face(p,a[0],a[i],a[i+1],bas);face(p,b[0],b[i],b[i+1],haut);}
    const ns=a.map((v,i)=>{let d=norm(v,a[(i+1)%n],b[i]);return dot(d,sub(v,centre))<0?d.map(x=>-x):d;});
    for(let i=0;i<n;i++){
      const j=(i+1)%n,ni=ns[i];
      const u=lisse?unit(add(ns[(i+n-1)%n],ni)):ni,v=lisse?unit(add(ni,ns[j])):ni;
      quad(p,a[i],a[j],b[j],b[i],ni,u,v,v,u);
    }
  }
  function profil(x0,x1,y0,y1,c){
    if(!c)return [[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
    return [[x0+c,y0],[x1-c,y0],[x1,y0+c],[x1,y1-c],[x1-c,y1],[x0+c,y1],[x0,y1-c],[x0,y0+c]];
  }
  // Chaque alvéole partage ses arêtes externes avec ses voisines : pas de
  // plaques doubles, pas de faces en conflit. Seul le périmètre est fermé.
  function nid(p,nx,ny,h,d,paroi,x0,x1){
    const delta=[[2,0],[1,1],[-1,1],[-2,0],[-1,-1],[1,-1]];
    const bord=new Map(),point=(x,y,z)=>[x,.2+(y-1.5*(ny-1))*d,(z-.5)*h];
    for(let r=0;r<ny;r++)for(let c=0;c<nx;c++){
      const y=3*r,z=2*c-(nx-1)+(r%2);
      const centres=point(0,y,z),ids=delta.map(([a,b])=>[y+a,z+b]);
      const a=ids.map(([i,j])=>point(x1,i,j)),b=ids.map(([i,j])=>point(x0,i,j));
      const interieur=(v,x,f)=>[x,centres[1]+(v[1]-centres[1])*f,centres[2]+(v[2]-centres[2])*f];
      const u=a.map(v=>interieur(v,x1,paroi)),v=b.map(t=>interieur(t,x0,paroi-.012));
      for(let i=0;i<6;i++){
        const j=(i+1)%6;
        quad(p,a[i],a[j],u[j],u[i],[1,0,0]);
        quad(p,b[i],v[i],v[j],b[j],[-1,0,0]);
        let n=norm(u[i],u[j],v[j]);
        if(dot(n,sub(centres,u[i]))<0)n=n.map(t=>-t);
        quad(p,u[i],u[j],v[j],v[i],n);
        const k=[ids[i].join(','),ids[j].join(',')].sort().join(';');
        if(bord.has(k))bord.delete(k);else bord.set(k,[a[i],a[j],b[j],b[i],centres]);
      }
    }
    for(const [a,b,c,d,centre] of bord.values()){
      let n=norm(a,b,c);if(dot(n,sub(a,centre))<0)n=n.map(t=>-t);
      quad(p,a,b,c,d,n);
    }
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.9,souplesse:0,rayon:.41,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=hasard(graine(o.graine));
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const rails=piece('cadre-embouti',1.125,[.33,.36,.38]);
      const flancs=piece('joues-inox',1.25,[.44,.47,.49]);
      const grille=piece('nid-abeille',1.125,loin?[.44,.47,.49]:[.57,.60,.63]);
      const fin1=piece('ailettes-aluminium',1.125,[.13,.16,.18]);
      const fin2=piece('ailettes-ombre',7,[.065,.077,.089]);
      const ch=loin?0:.004;
      for(const y of [0,.355])prisme(rails,profil(-.08,.06,y,y+.045,ch),2,-.4,.4,!loin);
      for(const signe of [-1,1]){
        const p=loin?profil(-.073,.059,.352,.4,0):[[-.073,.36],[-.067,.354],[.045,.352],[.059,.358],[.059,.392],[.048,.4],[-.055,.4],[-.073,.389]];
        prisme(flancs,p.map(([x,z])=>[x,z*signe]),1,.045,.355,!loin);
      }
      if(loin)nid(grille,3,2,.112,.054,.95,.036,.048);
      else nid(grille,11,6,.034,.019,.95,.036,.048);
      // Ailettes à l'arrière de la grille, sans fond opaque : les passages
      // restent ouverts, et le tirage module discrètement leur recul.
      const n=loin?6:16;
      for(let i=0;i<n;i++){
        const y=.046+(i+.5)*.308/n,xx=-.069+.004*r();
        prisme(i%3===1?fin2:fin1,[[xx,y-(loin?.018:.008)],[.025,y-.0012],[.025,y+.0012]],2,-.351,.351,false);
      }
      if(!loin){
        const fixation=piece('fixations',1.25,[.24,.26,.28]);
        for(const z of [-.376,.376]){
          const p=Array.from({length:6},(_,i)=>[.2+.008*Math.cos(i*Math.PI/3),z+.008*Math.sin(i*Math.PI/3)]);
          prisme(fixation,p,0,.057,.066,true);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
