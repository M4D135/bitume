(function(B){'use strict';B.poste=B.poste||{};
  const NOM='ligne-blanche-e';
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const normal=(a,b,c)=>cross(sub(b,a),sub(c,a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 664;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palette={peinture:[18.125,[.61,.585,.54]],silex:[23,[.115,.106,.091]],basalte:[23,[.062,.056,.049]],quartz:[23,[.195,.172,.143]]};
  B.poste[NOM]={placement:{recul:[0,0],pas:4,souplesse:0,rayon:2.002,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const r=rng(s^0x46d3b189), n=loin?11:50, nombre=loin?1:12;
    const pieces=[], table=Object.create(null);
    function piece(k){if(!table[k]){const [mat,couleur]=palette[k];table[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[k]);}return table[k];}
    const blanc=piece('peinture'), points=[], faces=[], dessous=[], murs=[];
    function sommet(x,y,z){points.push([x,y,z]);return points.length-1;}
    const bas=i=>[points[i][0],0,points[i][2]];
    function face(a,b,c){faces.push([a,b,c]);dessous.push([bas(a),bas(c),bas(b)]);}
    function quad(a,b,c,d){face(a,b,c);face(a,c,d);}
    function mur(a,b){const p=points[a],q=points[b],u=bas(a),v=bas(b);murs.push([q,p,u],[q,u,v]);}
    function plat(p,a,b,c){const v=unit(normal(a,b,c));p.tri.push([a,b,c,v.slice(),v.slice(),v.slice()]);}
    // Les deux profils terminaux sont identiques, même entre graines et LOD.
    const rang=[];
    for(let i=0;i<=n;i++){
      const bout=i===0||i===n,x=-2+4*i/n+(bout?0:(r()-.5)*.032);
      const erosion=()=>.0005+r()*.0034+(r()<.25?r()*.015:0);
      const g=bout?-.075:-.075+erosion(),d=bout?.075:.075-erosion();
      rang.push([sommet(x,bout?.003:.00238+.00037*r(),g),sommet(x,bout?.003:.00238+.00037*r(),d)]);
    }
    // Un trou est un vrai anneau, avec sa paroi intérieure et son fond ouvert.
    // Stratification longitudinale : pas d'amas répétés ni de trous aux raccords.
    const trous=new Set();
    for(let j=0;j<nombre;j++){const a=Math.floor(j*(n-2)/nombre),b=Math.floor((j+1)*(n-2)/nombre);trous.add(1+a+Math.floor(r()*(b-a)));}
    for(let i=0;i<n;i++){
      const a=[rang[i][0],rang[i][1],rang[i+1][1],rang[i+1][0]];
      if(!trous.has(i))quad(...a);
      else{
        const x0=points[a[0]][0],x1=points[a[2]][0];
        const x=x0+(x1-x0)*(.40+.20*r()),z=(r()-.5)*.079;
        const rx=Math.min((x1-x0)*.22,loin?.009:.004+.006*r()),rz=loin?.006:.003+.006*r();
        const h=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>sommet(x+u*rx*(.78+.22*r()),.00235+.00042*r(),z+v*rz*(.78+.22*r())));
        for(let j=0;j<4;j++){const k=(j+1)%4;quad(a[j],a[k],h[k],h[j]);mur(h[k],h[j]);}
        // Le minéral affleure dans l'ouverture, sous le niveau de la peinture.
        const p=piece(['silex','basalte','quartz'][Math.floor(r()*3)]);
        const centre=[x,0,z], pic=[x+rx*.15*(r()-.5),.00255+.0003*r(),z+rz*.18*(r()-.5)];
        const anneau=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>[x+u*rx*(.38+.16*r()),.00075+.0005*r(),z+v*rz*(.38+.16*r())]);
        for(let j=0;j<4;j++){const k=(j+1)%4;plat(p,pic,anneau[j],anneau[k]);plat(p,centre,anneau[k],anneau[j]);}
      }
      mur(a[1],a[2]);mur(a[3],a[0]);
      if(i===0)mur(a[0],a[1]);if(i===n-1)mur(a[2],a[3]);
    }
    // Grains à demi noyés : une pointe émerge du pigment, sans carte de texture.
    if(!loin){
      const libre=[];for(let i=1;i<n-1;i++)if(!trous.has(i))libre.push(i);
      for(let j=0;j<40;j++){
        const i=libre[j%libre.length],x0=points[rang[i][0]][0],x1=points[rang[i+1][0]][0];
        const x=x0+(x1-x0)*(j<libre.length?.28+.12*r():.65+.08*r()),z=(r()-.5)*.11;
        const rayon=.0018+.0027*r(),angle=r()*Math.PI*2;
        const p=piece(['silex','basalte','quartz'][Math.floor(r()*3)]);
        const a=[x,.003,z],b=[];
        const [g0,d0]=rang[i].map(k=>points[k]),[g1,d1]=rang[i+1].map(k=>points[k]);
        const hauteur=(xx,zz)=>{const u=(xx-x0)/(x1-x0),g=g0[2]+(g1[2]-g0[2])*u,d=d0[2]+(d1[2]-d0[2])*u,v=(zz-g)/(d-g);return (1-u)*(g0[1]+(d0[1]-g0[1])*v)+u*(g1[1]+(d1[1]-g1[1])*v)-.00013;};
        for(let k=0;k<3;k++){const t=angle-k*Math.PI*2/3,rr=rayon*(.75+.25*r());const xx=x+rr*Math.cos(t),zz=z+rr*Math.sin(t);b.push([xx,hauteur(xx,zz),zz]);}
        for(let k=0;k<3;k++)plat(p,a,b[k],b[(k+1)%3]);plat(p,b[2],b[1],b[0]);
      }
    }
    // Normales interpolées sur la pellicule ; rupture franche sur les chants.
    const sommes=points.map(()=>[0,0,0]);
    for(const f of faces){const v=normal(...f.map(i=>points[i]));for(const i of f)for(let k=0;k<3;k++)sommes[i][k]+=v[k];}
    const lisses=sommes.map(unit);
    for(const f of faces)blanc.tri.push([...f.map(i=>points[i]),...f.map(i=>lisses[i])]);
    for(const f of dessous)plat(blanc,...f);for(const f of murs)plat(blanc,...f);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
