(function(B){'use strict';B.poste=B.poste||{};
  // Prise d'air de monoplace : axe x, entree vers l'avant (+x).
  const NOM='prise-air-haute-c', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  // Chaque profil est une boucle dans le plan meridien. On suit d'abord
  // l'exterieur vers l'arriere, puis l'interieur vers l'avant : aucun bouchon.
  // [x, hauteur du centre, demi-hauteur, demi-largeur]
  const corps=[
    [.238,.225,.086,.139], [.218,.224,.091,.140], [.172,.216,.100,.134],
    [.115,.195,.105,.120], [.055,.165,.105,.104], [-.010,.132,.096,.091],
    [-.080,.096,.083,.080], [-.150,.074,.069,.073], [-.215,.062,.058,.069],
    [-.246,.056,.056,.068]
  ];
  function profilCarbone(segments,loin){
    const interieur=segments.slice().reverse().map(([x,y,a,b])=>[x,y,a-.005,b-.005]);
    return loin?[[.250,.225,.082,.135],...segments,[-.250,.056,.055,.067],
      [-.250,.056,.050,.062],...interieur,[.250,.225,.077,.130]]:[
      [.250,.225,.082,.135], [.249,.225,.085,.138], [.246,.225,.086,.139],
      ...segments.slice(0,-1), [-.228,.061,.059,.071], [-.233,.060,.058,.070],
      segments[segments.length-1], [-.250,.056,.055,.067], [-.249,.056,.051,.063],
      ...interieur, [.246,.225,.080,.133], [.249,.225,.079,.132]
    ];
  }
  // Peau laquee et bords rabattus : tous les anneaux suivent le conduit.
  function profilPeau(segments,loin){
    const peau=segments.slice(0,-1),dernier=peau.length-1;
    const decal=(r,d)=>[r[0],r[1],r[2]+d,r[3]+d];
    const entre=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
    const dessus=peau.map((r,i)=>decal(r,i===0||i===dernier?.0009:.0025));
    if(!loin){
      dessus.splice(1,0,decal(entre(peau[0],peau[1],.13),.0025));
      dessus.splice(dessus.length-1,0,decal(entre(peau[dernier-1],peau[dernier],.96),.0025));
    }
    return [...dessus,...peau.slice().reverse().map(r=>decal(r,.00045))];
  }
  function graineEntiere(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function anneaux(piece,profil,n,grain,phase){
    const p=[], f=[], ns=[];
    for(let k=0;k<profil.length;k++){
      const [x,y,a,b]=profil[k];
      for(let j=0;j<n;j++){
        const t=TAU*j/n, c=Math.cos(t), s=Math.sin(t);
        const relief=Math.min(grain,Math.max(0,y-a)*.3)*Math.sin(t*12+phase)*Math.sin(x*92+phase);
        p.push([x,y+(a+relief)*c,(b+relief)*s]);ns.push([0,0,0]);
      }
    }
    for(let k=0;k<profil.length;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=((k+1)%profil.length)*n+j,c=((k+1)%profil.length)*n+(j+1)%n,d=k*n+(j+1)%n;
      f.push([a,b,c],[a,c,d]);
    }
    // Normales ponderees par angle, independantes de la diagonale du quad.
    const fn=f.map(t=>{
      const normal=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for(let l=0;l<3;l++)ns[i][l]+=normal[l]*angle;
      }
      return normal;
    });
    const normals=ns.map(unit);
    for(let k=0;k<f.length;k++){
      const t=f[k],n=fn[k];
      piece.tri.push([...t.map(i=>p[i]),...t.map(i=>dot(normals[i],n)>1e-5?normals[i]:n)]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.5,souplesse:0,rayon:.30,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const phase=graineEntiere(o.graine)/4294967296*TAU;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,mat,couleur,tri:[],groupe:NOM};pieces.push(p);return p;};
      const carbone=piece('conduit-et-levre',7.125,[.025,.028,.034]);
      const rouge=piece('carenage',16,[.42,.022,.016]);
      const segments=loin?[0,3,6,8,9].map(i=>corps[i]):corps;
      anneaux(carbone,profilCarbone(segments,loin),loin?10:30,loin?0:.00019,phase);
      anneaux(rouge,profilPeau(segments,loin),loin?10:30,0,0);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
