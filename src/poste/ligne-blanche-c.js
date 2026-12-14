(function(B){'use strict';B.poste=B.poste||{};
  const NOM='ligne-blanche-c';
  const teintes={peinture:[18.125,[.67,.65,.60]],basalte:[23,[.10,.092,.084]],
    silex:[23,[.22,.20,.17]],calcaire:[23,[.37,.34,.29]],enrobe:[7,[.075,.062,.055]],
    grainClair:[18.125,[.73,.70,.64]],grainSale:[18.125,[.52,.50,.45]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 478;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par nappe : le chanfrein supérieur reste lisse, les plis du
  // dessous et des abouts ne rabattent pas la lumière de la peinture.
  function maille(piece,p,faces,fixes){
    const n=new Map();
    for(const [a,b,c,g] of faces){
      const f=unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))),ids=[a,b,c];
      for(let j=0;j<3;j++){
        const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)),k=g+':'+i;
        const q=n.get(k)||[0,0,0];for(let d=0;d<3;d++)q[d]+=w*f[d];n.set(k,q);
      }
    }
    for(const [k,v] of n)n.set(k,fixes&&fixes.has(k)?fixes.get(k).slice():unit(v));
    for(const [a,b,c,g] of faces)piece.tri.push([p[a],p[b],p[c],n.get(g+':'+a),n.get(g+':'+b),n.get(g+':'+c)]);
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
    const r=rng(g),ra=rng(g^0xa13f740d),pieces=[],parNom=Object.create(null);
    function piece(k){if(!parNom[k]){const [mat,couleur]=teintes[k];parNom[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(parNom[k]);}return parNom[k];}
    const N=loin?12:64,K=5,L=K+2,p=[],f=[],sections=[];
    for(let i=0;i<=N;i++){
      const bout=i===0||i===N,t=i/N,x=bout?4*t-2:4*t-2+(i%4===1?.022:i%4===2?-.022:0)+(r()-.5)*.008;
      const usure=bout?0:Math.min(1,i/2,(N-i)/2);
      const morsure=()=>usure*(.0006+.003*r()+((i%4===1||i%4===2)? .014:.006)*Math.pow(r(),2.4));
      const a=-.075+morsure(),b=.075-morsure(),c=bout?0:(r()-.5)*.024;
      const ep=bout?.003:.00183+.00093*r();
      const z=[a,a+.004+(bout?0:.004*r()),c,b-.004-(bout?0:.004*r()),b];
      const h=[bout?.00065:.00035+.00045*r(),bout?.00255:.00195+.00082*r(),ep,
        bout?.00255:.00195+.00082*r(),bout?.00065:.00035+.00045*r()];
      sections.push({x,z,h});
      for(let j=0;j<K;j++)p.push([x,h[j],z[j]]);
      p.push([x,0,a],[x,0,b]);
    }
    for(let i=0;i<N;i++){
      const a=i*L,b=a+L;
      for(let j=0;j<K-1;j++){
        if((i+j)%2)f.push([a+j,a+j+1,b+j,'haut'],[b+j,a+j+1,b+j+1,'haut']);
        else f.push([a+j,a+j+1,b+j+1,'haut'],[a+j,b+j+1,b+j,'haut']);
      }
      f.push([a+K,a,b,'gauche'],[a+K,b,b+K,'gauche'],
        [a+K+1,b+K+1,b+K-1,'droite'],[a+K+1,b+K-1,a+K-1,'droite'],
        [a+K,b+K,b+K+1,'bas'],[a+K,b+K+1,a+K+1,'bas']);
    }
    for(const i of [0,N]){
      const a=i*L,contour=[K,K+1,...Array.from({length:K},(_,j)=>K-1-j)];
      for(let j=1;j<contour.length-1;j++){
        const t=[a+contour[0],a+contour[j],a+contour[j+1]];
        if(i===N)t.reverse();f.push([...t,'bout'+i]);
      }
    }
    // Même profil ET mêmes normales de raccord aux deux abouts, tous LOD
    // et graines confondus. Aucun granulat ne chevauche un joint de 4 m.
    const fixes=new Map();
    for(const i of [0,N]){
      const a=i*L,{z,h}=sections[i];
      for(let j=0;j<K;j++){
        const l=Math.max(0,j-1),d=Math.min(K-1,j+1);
        fixes.set('haut:'+(a+j),unit([0,1,-(h[d]-h[l])/(z[d]-z[l])]));
      }
      for(const j of [0,K])fixes.set('gauche:'+(a+j),[0,0,-1]);
      for(const j of [K-1,K+1])fixes.set('droite:'+(a+j),[0,0,1]);
    }
    maille(piece('peinture'),p,f,fixes);
    // Les grains percent la couche et non une plaque d'enrobé ajoutée : le
    // véritable enrobé du circuit reste apparent sur les deux côtés.
    // Sommet émoussé, anneau polygonal irrégulier, partie enterrée fermée.
    const nb=loin?7:60;
    for(let i=0;i<nb;i++){
      const x=loin?-1.978+3.956*(i+.15+.7*ra())/nb:
        Math.max(-1.978,Math.min(1.978,-1.92+3.84*(Math.floor(i/3)+.25+.5*ra())/20+(ra()-.5)*.12));
      let j=0;while(j<N-1&&sections[j+1].x<x)j++;
      const a=sections[j],b=sections[j+1],t=(x-a.x)/(b.x-a.x);
      const zmin=a.z[0]*(1-t)+b.z[0]*t,zmax=a.z[4]*(1-t)+b.z[4]*t;
      const bord=i%3===0,sz=(i%2===0?-1:1);
      const z=bord?(sz<0?zmin+.011+.008*ra():zmax-.011-.008*ra()):zmin+.013+(zmax-zmin-.026)*ra();
      const rz=.0030+.0050*ra(),rx=rz*(.8+.48*ra()),ang=ra()*Math.PI*2;
      const n=loin||i%2===0?4:5,haut=.00282+.00018*ra(),pts=[[x,.00012,z],[x+.0012*(ra()-.5),haut,z+.0012*(ra()-.5)]],fs=[];
      for(let k=0;k<n;k++){
        const q=ang+(k+.24*(ra()-.5))*2*Math.PI/n,v=.58+.42*ra();
        pts.push([x+rx*v*Math.cos(q),haut-.00011-.00040*ra(),z+rz*v*Math.sin(q)]);
      }
      for(let k=0;k<n;k++){
        const a=2+k,b=2+(k+1)%n;fs.push([0,a,b,'bas'],[1,b,a,'haut']);
      }
      const u=ra(),nom=u<.12?'enrobe':u<.30?'basalte':u<.72?'silex':'calcaire';
      maille(piece(nom),pts,fs);
    }
    // Grains encore recouverts de pigment : microbosses réelles de 0,4 à 1 mm.
    if(!loin)for(let i=0;i<36;i++){
      const x=-1.96+3.92*(i+ra())/36,z=i%3===0?(i%2?1:-1)*(.037+.018*ra()):(ra()-.5)*.112;
      const rx=.003+.005*ra(),rz=.002+.003*ra(),ang=ra()*Math.PI*2;
      const pts=[[x,.00015,z],[x+.0009*(ra()-.5),.003,z+.0009*(ra()-.5)]],fs=[];
      for(let k=0;k<4;k++){
        const a=ang+(k+.20*ra())*2*Math.PI/4,v=.65+.35*ra();
        pts.push([x+rx*v*Math.cos(a),.0022+.00047*ra(),z+rz*v*Math.sin(a)]);
      }
      for(let k=0;k<4;k++){const a=2+k,b=2+(k+1)%4;fs.push([0,a,b,'bas'],[1,b,a,'haut']);}
      maille(piece(ra()<.65?'grainClair':'grainSale'),pts,fs);
    }
    // Petite poussière minérale sur les zones où le liant a disparu.
    if(!loin)for(let i=0;i<8;i++){
      const x=-1.94+3.88*(i+ra())/8,z=(i%2?1:-1)*(.047+.007*ra());
      const ang=ra()*Math.PI*2,rx=.0013+.0017*ra(),rz=.0014+.0012*ra();
      const pts=[[x,.0004,z],[x,.0029,z]],fs=[];
      for(let k=0;k<3;k++){
        const a=ang+k*2*Math.PI/3;
        pts.push([x+rx*Math.cos(a),.0025+.00014*ra(),z+rz*Math.sin(a)]);
      }
      for(let k=0;k<3;k++){const a=2+k,b=2+(k+1)%3;fs.push([0,a,b,'bas'],[1,b,a,'haut']);}
      maille(piece(i%2?'silex':'basalte'),pts,fs);
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:4,souplesse:0,rayon:Math.hypot(2,.075),raccord:4},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
