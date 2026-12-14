(function(B){'use strict';B.poste=B.poste||{};
  // 60 x 20 mm, face vers +x, largeur z, socle y=0.
  // Temps absolu depuis le déclenchement (ms), indépendant du framerate.
  const NOM='penalty-flash', Y=.01;
  const placement={recul:[0,0],pas:.065,souplesse:0,rayon:.032,raccord:0};
  const palette={
    lentille:[[.024,.003,.004],[.86,.014,.025]],
    croix:[[.065,.024,.027],[1,.82,.72]],
    reflet:[[.045,.012,.014],[.98,.20,.16]],
    seuil:[[.016,.002,.003],[.32,.004,.009]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  const smooth=t=>t*t*(3-2*t);
  function intensite(tempsMs){
    const t=Number.isFinite(tempsMs)?tempsMs:0;
    if(t<0||t>=1600)return 0;
    if(t>=600)return 1-smooth((t-600)/1000);
    if(t>=400)return 1; // troisième éclair prolongé, sans quatrième à 600 ms
    const phase=t%200;
    return phase<80?1:phase<140?1-smooth((phase-80)/60):0;
  }
  // Mise à jour en place des couleurs, sans recréer la géométrie.
  // L'intensité est aussi disponible pour piloter l'opacité d'un HUD externe.
  function animer(pieces,tempsMs){
    const f=intensite(tempsMs);
    for(let i=0;i<pieces.length;i++){
      const p=pieces[i], teintes=palette[p.nom.slice(NOM.length+7)];
      if(teintes)for(let k=0;k<3;k++)p.couleur[k]=teintes[0][k]+(teintes[1][k]-teintes[0][k])*f;
    }
    return f;
  }
  function piece(pieces,nom,mat,couleur){
    const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};
    pieces.push(p);return p;
  }
  // Contour dans le plan (z,y), sens trigonométrique. Rayons des coins
  // réellement arrondis, non simulés par une texture.
  function rectangle(w,h,r,n,du=0,dv=0){
    if(n===0)return [[w/2+du,h/2+dv],[-w/2+du,h/2+dv],[-w/2+du,-h/2+dv],[w/2+du,-h/2+dv]];
    const pts=[];
    for(let k=0;k<4;k++){
      const cx=(k===0||k===3?1:-1)*(w/2-r)+du;
      const cy=(k<2?1:-1)*(h/2-r)+dv;
      for(let j=0;j<=n;j++){
        const a=(k+j/n)*Math.PI/2;
        pts.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);
      }
    }
    return pts;
  }
  // Extrusion fermée de contours étoilés, capots plans et flancs lissés.
  // Les normales de capot sont indépendantes des chanfreins.
  function volume(p,profils,lisse=true){
    const rings=profils.map(([x,contour])=>contour.map(([u,v])=>[x,Y+v,u]));
    const n=rings[0].length, m=rings.length, faces=[], ns=rings.map(r=>r.map(()=>[0,0,0]));
    const add=(a,b,c)=>{
      const A=rings[a[0]][a[1]],B=rings[b[0]][b[1]],C=rings[c[0]][c[1]];
      const normale=unit(cross(sub(B,A),sub(C,A)));
      const ids=[a,b,c];faces.push([ids,normale]);
      for(const [k,i] of ids){const s=ns[k][i];for(let q=0;q<3;q++)s[q]+=normale[q];}
    };
    for(let k=0;k<m-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n;
      add([k,i],[k+1,i],[k+1,j]);add([k,i],[k+1,j],[k,j]);
    }
    for(let k=0;k<m;k++)for(let i=0;i<n;i++)ns[k][i]=unit(ns[k][i]);
    for(const [ids,fn] of faces){
      const t=ids.map(([k,i])=>rings[k][i]);
      const normals=lisse?ids.map(([k,i])=>ns[k][i]):[fn,fn,fn];
      p.tri.push(t.concat(normals));
    }
    for(const k of [0,m-1]){
      const r=rings[k], back=k===0, normal=[back?-1:1,0,0];
      const centre=r.reduce((a,b)=>a.map((v,i)=>v+b[i]/n),[0,0,0]);
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        p.tri.push(back?[centre,r[i],r[j],normal,normal,normal]:[centre,r[j],r[i],normal,normal,normal]);
      }
    }
  }
  function croix(s){
    const w=.00112*s,l=.0060*s,c=Math.SQRT1_2;
    return [[w,-l],[w,-w],[l,-w],[l,w],[w,w],[w,l],[-w,l],[-w,w],[-l,w],[-l,-w],[-w,-w],[-w,-l]]
      .map(([u,v])=>[(u-v)*c,(u+v)*c]);
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, pieces=[];
    const n=loin?0:4;
    const rect=(x,w,h,r)=>[x,rectangle(w,h,r,n)];
    const corps=piece(pieces,'carter',7.375,[.018,.021,.027]);
    const verre=piece(pieces,'lentille',16,palette.lentille[0]);
    const signe=piece(pieces,'croix',17,palette.croix[0]);
    volume(corps,loin?[[0,rectangle(.06,.02,.0016,1)],[.0034,rectangle(.06,.02,.0016,1)]]:[
      rect(0,.058,.018,.002),rect(.0006,.06,.02,.0026),rect(.0025,.06,.02,.0026),rect(.0034,.057,.017,.0018)
    ],!loin);
    volume(verre,loin?[rect(.0034,.055,.015,0),rect(.0043,.055,.015,0)]:[
      rect(.0034,.055,.015,.0015),rect(.0037,.055,.015,.0015),rect(.0043,.0535,.0135,.0011)
    ],!loin);
    volume(signe,loin?[[.0043,croix(1)],[.00475,croix(1)]]:[
      [.0043,croix(.92)],[.00448,croix(1)],[.00472,croix(1)],[.00492,croix(.86)]
    ],false);
    if(!loin){
      // Deux reflets de bord très fins, laissés à l'intérieur du masque.
      const reflet=piece(pieces,'reflet',17,palette.reflet[0]);
      const seuil=piece(pieces,'seuil',7,palette.seuil[0]);
      volume(reflet,[[.0043,rectangle(.042,.00036,.00016,2,0,.0060)],[.00441,rectangle(.042,.00036,.00016,2,0,.0060)]],true);
      volume(seuil,[[.0043,rectangle(.042,.00040,.00017,2,0,-.0060)],[.00439,rectangle(.042,.00040,.00017,2,0,-.0060)]],true);
    }
    animer(pieces,o.tempsMs);
    return pieces;
  }
  B.poste[NOM]={placement,creer,intensite,animer};
})(globalThis.BITUME=globalThis.BITUME||{});
