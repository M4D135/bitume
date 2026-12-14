(function(B){'use strict';B.poste=B.poste||{};
  // Panneau de 300 x 200 mm, penché de 20° vers l'arrière.
  // Repère local : u droite, v montant, h normal au verre vers l'avant.
  const W=.3,H=.2,E=.002,TAU=2*Math.PI;
  const S=Math.sin(Math.PI/9),C=Math.cos(Math.PI/9),N=[C,S,0];
  const pos=(u,v,h)=>[-S*v+C*h,C*v+S*h,u];
  const add=(a,b)=>a.map((x,i)=>x+b[i]);
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const fini=(x,d)=>typeof x==='number'&&Number.isFinite(x)?x:d;
  const modulo=(x,m)=>((x%m)+m)%m;
  function alea(graine){
    let s=46;
    if(typeof graine==='string'){
      s=2166136261;
      for(let i=0;i<graine.length;i++)s=Math.imul(s^graine.charCodeAt(i),16777619);
    }else if(Number.isFinite(graine))s=graine>>>0;
    return ()=>{
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  function face(p,a,b,c,interieur){
    const n=cross(sub(p[b],p[a]),sub(p[c],p[a]));
    return dot(n,sub(p[a],interieur))>0?[a,b,c]:[a,c,b];
  }
  function plaque(piece,loin){
    const b=loin?0:.0012;
    const contour=b?[[-W/2+b,0],[W/2-b,0],[W/2,b],[W/2,H-b],[W/2-b,H],[-W/2+b,H],[-W/2,H-b],[-W/2,b]]:
      [[-W/2,0],[W/2,0],[W/2,H],[-W/2,H]];
    const n=contour.length,p=[];
    for(const h of [0,E])for(const [u,v] of contour)p.push(pos(u,v,h));
    const dedans=pos(0,H/2,E/2);
    const tri=(a,b,c)=>{
      const f=face(p,a,b,c,dedans),nn=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));
      piece.tri.push([...f.map(i=>p[i]),nn,nn,nn]);
    };
    for(let i=1;i<n-1;i++){tri(0,i,i+1);tri(n,n+i,n+i+1);}
    for(let i=0;i<n;i++){const j=(i+1)%n;tri(i,j,j+n);tri(i,j+n,i+n);}
  }
  function goutte(piece,d,loin){
    const n=loin?5:10,profil=loin?[[1,0]]:[[1,0],[.82,.55],[.46,.89]];
    const p=[],flanc=[],fond=[];
    const rv=d.diametre/2,ru=rv*d.aspect;
    for(const [r,h] of profil)for(let i=0;i<n;i++){
      const a=i*TAU/n,sa=Math.sin(a),ca=Math.cos(a);
      // Queue capillaire étroite en amont et ventre plus lourd en aval.
      p.push(pos(d.u+ru*r*ca*(1-d.queue*.55*sa),d.v+rv*(r*sa-d.queue*.24*h),E+.000025+d.hauteur*h));
    }
    const sommet=p.length;p.push(pos(d.u,d.v-rv*d.queue*.24,E+.000025+d.hauteur));
    const base=p.length;p.push(pos(d.u,d.v,E+.000025));
    const interieur=pos(d.u,d.v,E+.000025+d.hauteur*.28);
    const orient=(a,b,c)=>face(p,a,b,c,interieur);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      fond.push(orient(base,i,j));
      for(let k=0;k<profil.length-1;k++){
        const a=k*n+i,b=k*n+j,c=(k+1)*n+i,e=(k+1)*n+j;
        flanc.push(orient(a,b,e),orient(a,e,c));
      }
      const k=(profil.length-1)*n;flanc.push(orient(k+i,k+j,sommet));
    }
    // Normales lissées par angle, sans rabattement du ménisque par le fond plat.
    const normales=p.map(()=>[0,0,0]);
    for(const f of flanc){
      const normale=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));
      for(let i=0;i<3;i++){
        const a=sub(p[f[(i+1)%3]],p[f[i]]),b=sub(p[f[(i+2)%3]],p[f[i]]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        normales[f[i]]=add(normales[f[i]],mul(normale,angle));
      }
    }
    for(let i=0;i<base;i++)normales[i]=unit(normales[i]);
    for(const f of flanc)piece.tri.push([...f.map(i=>p[i]),...f.map(i=>normales[i])]);
    const bas=mul(N,-1);
    for(const f of fond)piece.tri.push([...f.map(i=>p[i]),bas,bas,bas]);
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(o.graine);
    const temps=clamp(fini(o.temps,0),0,1e9),nb=20+Math.floor(r()*10);
    const vitesses=Array.from({length:6},()=>.00012+.00055*r());
    const cases=Array.from({length:30},(_,i)=>i);
    for(let i=29;i>0;i--){const j=Math.floor(r()*(i+1));[cases[i],cases[j]]=[cases[j],cases[i]];}
    const gouttes=[];
    for(let i=0;i<nb;i++){
      const col=cases[i]%6,ligne=Math.floor(cases[i]/6),vitesse=vitesses[col];
      const diametre=.002+.005*Math.pow(r(),.87),queue=clamp((diametre-.003)/.004,0,1)*(.35+.65*r());
      const u=-W/2+(col+.5)*W/6+(r()-.5)*.040;
      const v0=(ligne+.5)*H/5+(r()-.5)*.021;
      const marge=.005,v=marge+modulo(v0-marge-vitesse*temps,H-2*marge);
      const aspect=.98-.32*queue-.08*r(),hauteur=diametre*(.34+.10*r()-.12*queue);
      gouttes.push({u,v,diametre,aspect,hauteur,queue});
    }
    const panneau={nom:'poste-gouttes-verre-panneau',tri:[],mat:17,couleur:[.027,.034,.039],groupe:'gouttes-verre'};
    const eau={nom:'poste-gouttes-verre-eau',tri:[],mat:16,couleur:[.19,.23,.25],groupe:'gouttes-verre'};
    plaque(panneau,loin);
    if(loin)gouttes.sort((a,b)=>b.diametre-a.diametre);
    for(const d of gouttes.slice(0,loin?18:nb))goutte(eau,d,loin);
    return [panneau,eau];
  }
  // Coordonnées d'échantillonnage relatives au centre de la goutte, en mètres.
  // Rayon incident normal au panneau, calotte sphérique eau (n=1.333),
  // sortie plane. Le fond suffisamment distant est inversé et miniaturisé.
  // null = hors goutte ou réflexion interne totale. Le moteur doit échantillonner
  // son fond avec ce résultat : les matières 16/17 seules restent opaques.
  function refracter(options){
    const o=options&&typeof options==='object'?options:{};
    const u=fini(o.u,0),v=fini(o.v,0),r=clamp(fini(o.diametre,.004),.002,.007)/2;
    const h=clamp(fini(o.hauteur,r*.68),r*.20,r*.92),distance=clamp(fini(o.distance,.05),0,10);
    const rho=Math.hypot(u,v);if(rho>r)return null;if(rho===0)return [0,0];
    const rayon=(r*r+h*h)/(2*h),theta=Math.asin(clamp(rho/rayon,0,1));
    const deviation=theta-Math.asin(Math.sin(theta)/1.333),sortie=1.333*Math.sin(deviation);
    if(sortie>=1)return null;
    const epaisseur=Math.max(0,Math.sqrt(Math.max(0,rayon*rayon-rho*rho))-(rayon-h));
    const recul=epaisseur*Math.tan(deviation)+distance*Math.tan(Math.asin(sortie));
    const k=1-recul/rho;
    return [u*k,v*k];
  }
  B.poste['gouttes-verre']={placement:{recul:[0,.02],pas:.32,souplesse:0,rayon:.19,raccord:0},creer,refracter};
})(globalThis.BITUME=globalThis.BITUME||{});
