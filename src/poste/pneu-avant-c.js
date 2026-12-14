(function(B){'use strict';B.poste=B.poste||{};
  const NOM='pneu-avant-c', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 491;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  // Profil axial fermé : talon, flanc bombé, épaule roulée, bande presque plate,
  // puis doublure intérieure creuse. Axe de rotation z, centre à 31 cm du sol.
  const demi=[[-.140,.180],[-.155,.184],[-.152,.194],[-.157,.216],[-.167,.244],[-.170,.265],[-.164,.286],[-.151,.299],[-.127,.306],[-.090,.309],[-.045,.310],[0,.310]];
  const sym=p=>p.concat(p.slice(0,-1).reverse().map(([z,r])=>[-z,r]));
  const proche=sym(demi).concat([[.138,.186],[.140,.202],[.133,.239],[.102,.272],[0,.284],[-.102,.272],[-.133,.239],[-.140,.202],[-.138,.186]]);
  const distant=sym([0,2,4,5,7,9,11].map(i=>demi[i])).concat([[.133,.194],[0,.278],[-.133,.194]]);
  function point(a,z,r){return [r*Math.cos(a),.31+r*Math.sin(a),z];}
  // Normales par angle de coin : lissage indépendant de la triangulation.
  function mesh(piece,p,f){
    const ns=p.map(()=>[0,0,0]);
    for(const t of f){const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);const w=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));for(let k=0;k<3;k++)ns[i][k]+=n[k]*w;}}
    const n=ns.map(unit);for(const t of f)piece.tri.push(t.map(i=>p[i]).concat(t.map(i=>n[i])));
  }
  function volume(piece,p,f,c){
    for(const t of f){const n=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));if(dot(n,sub(p[t[0]],c))<0)[t[1],t[2]]=[t[2],t[1]];}
    mesh(piece,p,f);
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, hasard=rng(seed(o.graine));
    const pieces=[], piece=(nom,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat:7.25,couleur,groupe:NOM};pieces.push(p);return p;};
    const gomme=piece('carcasse',[.056,.060,.068]), profil=loin?distant:proche, N=loin?24:72, M=profil.length;
    const phase=hasard()*TAU, phase2=hasard()*TAU;
    function relief(a,z,r){
      const bande=Math.max(0,1-Math.abs(z)/.151)*Math.max(0,(r-.286)/.024);
      const onde=.52+.22*Math.sin(13*a+34*z+phase)+.16*Math.sin(29*a-97*z+phase2)+.10*Math.sin(7*a+181*z);
      return Math.max(.179,r-(loin?.00050:.00155)*bande*onde);
    }
    const p=[],f=[];
    for(let i=0;i<N;i++){const a=i*TAU/N;for(const [z,r] of profil)p.push(point(a,z,z===0&&r===.310&&i%(N/4)===0?r:relief(a,z,r)));}
    for(let i=0;i<N;i++)for(let j=0;j<M;j++){
      const a=i*M+j,b=((i+1)%N)*M+j,c=((i+1)%N)*M+(j+1)%M,d=i*M+(j+1)%M;f.push([a,b,c],[a,c,d]);
    }
    mesh(gomme,p,f);
    // Interpolation du profil externe, pour ancrer les morceaux dans la gomme.
    const exterieur=profil.slice(0,loin?13:23);
    function surface(a,z){
      let j=0;while(j+1<exterieur.length&&exterieur[j+1][0]<z)j++;
      const [za,ra]=exterieur[j],[zb,rb]=exterieur[j+1];const t=(z-za)/(zb-za);
      const r=ra+(rb-ra)*t, delta=TAU/N, d=(a%delta+delta)%delta;
      return relief(a,z,r)*Math.cos(delta/2)/Math.cos(d-delta/2);
    }
    const colle=piece('gomme-rapportee',[.037,.039,.043]), poussiere=piece('gomme-polie',[.085,.087,.090]);
    // Petites écailles aplaties, réellement en volume. Les stries sont longues,
    // très basses et orientées suivant le roulement, jamais des rainures de pluie.
    function eclat(piece,a,z,l,w,h,n){
      const c=surface(a,z), enfouissement=loin?.0018:.00085;
      const points=[point(a,z,c-enfouissement-h*.55)],faces=[], angle=(hasard()-.5)*(l>w*5?.18:1.05);
      const contours=Array.from({length:n},()=>.88+.12*hasard());
      for(let k=0;k<2;k++)for(let i=0;i<n;i++){
        const t=i*TAU/n, s=contours[i], q=k?.53:1;
        const u=Math.cos(t)*l*s*q,v=Math.sin(t)*w*s*q;
        const aa=a+(u*Math.cos(angle)-v*Math.sin(angle))/.31,zz=z+u*Math.sin(angle)+v*Math.cos(angle);
        points.push(point(aa,zz,Math.min(.3098,surface(aa,zz)+h*(k?.56:-.05)-enfouissement*.30)));
      }
      points.push(point(a,z,Math.min(.3099,c+h)));const haut=points.length-1;
      for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([0,1+j,1+i],[1+i,1+j,1+n+j],[1+i,1+n+j,1+n+i],[haut,1+n+i,1+n+j]);}
      volume(piece,points,faces,point(a,z,c-enfouissement*.2));
    }
    for(let i=0;i<(loin?5:32);i++){
      const a=(i+.06+.88*hasard())*TAU/(loin?5:32),z=(hasard()<.5?-1:1)*(.099+.039*hasard());
      eclat(i%4===0?poussiere:colle,a,z,.004+.008*hasard(),.003+.004*hasard(),.0018+.0022*hasard(),loin?3:5);
    }
    for(let i=0;i<(loin?0:8);i++){
      const a=hasard()*TAU,z=(hasard()<.5?-1:1)*(.106+.026*hasard());
      eclat(poussiere,a,z,.017+.013*hasard(),.0015+.001*hasard(),.00095+.00055*hasard(),5);
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.68,souplesse:0,rayon:.354,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
