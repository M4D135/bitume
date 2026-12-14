(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function face(p,a,b,c,d,ref){
    let n=unit(cross(sub(b,a),sub(c,a)));
    if(dot(n,sub(a,ref))<0){[b,d]=[d,b];n=n.map(v=>-v);}
    p.tri.push([a,b,c,n,n,n],[a,c,d,n,n,n]);
  }
  function boite(p,x0,x1,y0,y1,z0,z1){
    const v=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
    const ref=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2];
    for(const f of [[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])face(p,...f.map(i=>v[i]),ref);
  }
  // Collecteur embouti : chanfreins longitudinaux et épaulements aux extrémités.
  function cuve(p,s,loin){
    if(loin){boite(p,-.054,.05,.014,.286,Math.min(s*.213,s*.3),Math.max(s*.213,s*.3));return;}
    const contour=[];
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
      const a=i*Math.PI/2+j*Math.PI/4;
      const cx=(i===0||i===3)?.036:-.040,cy=i<2?.122:-.122;
      contour.push([cx+.014*Math.cos(a),cy+.014*Math.sin(a)]);
    }
    const n=contour.length;
    const rings=[[.213,.82],[.225,1],[.282,1],[.3,.77]].map(([z,k])=>contour.map(([x,y])=>[x*k,.15+y*k,s*z]));
    const ref=[0,.15,s*.257];
    const debut=p.tri.length;
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const k=(j+1)%n;face(p,rings[i][j],rings[i][k],rings[i+1][k],rings[i+1][j],ref);}
    // Normales interpolées sur les flancs emboutis, arête de fermeture conservée.
    const sommes=new Map();
    for(let i=debut;i<p.tri.length;i++)for(let j=0;j<3;j++){
      const t=p.tri[i],a=t[j],v=sommes.get(a)||[0,0,0];sommes.set(a,v.map((x,k)=>x+t[j+3][k]));
    }
    for(let i=debut;i<p.tri.length;i++)for(let j=0;j<3;j++)p.tri[i][j+3]=unit(sommes.get(p.tri[i][j]));
    for(const r of [rings[0],rings[3]])for(let j=1;j<n-1;j++){
      let a=r[0],b=r[j],c=r[j+1],n=unit(cross(sub(b,a),sub(c,a)));
      if(dot(n,sub(a,ref))<0){[b,c]=[c,b];n=n.map(v=>-v);}p.tri.push([a,b,c,n,n,n]);
    }
  }
  // Profil annulaire fermé (extérieur, lèvre, alésage, retour). Axe x, raccord vers l'arrière.
  // Normales radiales lissées sur la circonférence, profil lissé seulement entre tronçons voisins.
  function tube(p,s,y,profil,n){
    const z=s*.253;
    const rings=profil.map(([x,r,d=0])=>Array.from({length:n},(_,j)=>{
      const a=TAU*j/n;return [x,y+r*Math.cos(a),z+s*d+r*Math.sin(a)];
    }));
    for(let i=0;i<profil.length;i++){
      const k=(i+1)%profil.length,[x,r,d=0]=profil[i],[xx,rr,dd=0]=profil[k];
      // Tangente du profil (x,r), normale extérieure : (-dr,dx).
      // Le profil parcourt l'extérieur de l'arrière vers l'avant (dx positif).
      const normale=j=>{const a=TAU*j/n, c=Math.cos(a),h=Math.sin(a);return unit([r-rr+(xx-x===0?0:-s*(dd-d)*h),(xx-x)*c,(xx-x)*h]);};
      for(let j=0;j<n;j++){
        const l=(j+1)%n,a=rings[i][j],b=rings[i][l],c=rings[k][l],e=rings[k][j],nj=normale(j),nl=normale(l);
        if(dot(cross(sub(b,a),sub(c,a)),nj)>0)p.tri.push([a,b,c,nj,nl,nl],[a,c,e,nj,nl,nj]);
        else p.tri.push([a,c,b,nj,nl,nl],[a,e,c,nj,nj,nl]);
      }
    }
  }
  function graine(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 186;
  }
  B.poste.intercooler={
    placement:{recul:[0,0],pas:1,souplesse:0,rayon:.34,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const g=graine(o.graine),v=((Math.imul(g^0x9e3779b9,0x85ebca6b)>>>0)/4294967296-.5)*.045;
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-intercooler-'+nom,tri:[],mat,couleur,groupe:'intercooler'};pieces.push(p);return p;}
      const alu=piece('cuves-alu',1.125,[.47+v,.49+v,.51+v]);
      const rails=piece('traverses',1.125,[.54,.56,.58]);
      const canaux=piece('canaux-plats',1.125,[.38,.40,.42]);
      const fins=piece('ailettes',1.125,loin?[.105+v,.12+v,.13+v]:[.19+v,.21+v,.23+v]);
      const silicone=piece('silicone-rouge',17,[.49,.018,.012]);
      for(const s of [-1,1])cuve(alu,s,loin);
      boite(rails,-.047,.048,0,.014,-.235,.235);
      boite(rails,-.047,.048,.286,.3,-.235,.235);
      if(loin){
        // Le fond sombre est en retrait; les huit canaux conservent la lecture de la grille.
        boite(fins,-.039,.018,.014,.286,-.213,.213);
        for(let i=0;i<8;i++){const y=.02+i*.036;boite(canaux,-.04,.045,y,y+.005,-.213,.213);}
      }else{
        const pas=.0184;
        for(let i=0;i<15;i++){const y=.018+i*pas;boite(canaux,-.042,.045,y,y+.0044,-.213,.213);}
        // Ailettes plates de 0,55 mm, pas de 4,73 mm; traversent les canaux
        // brasés, leurs intersections restent cachées dans les tubes.
        for(let i=0;i<90;i++){
          const z=-.213+.426*(i+.5)/90;
          boite(fins,-.036,.040,.018,.280,z-.000275,z+.000275);
        }
      }
      const n=loin?8:16;
      for(const s of [-1,1]){
        const y=s===-1?.092:.208;
        // Ø extérieur 70 mm, paroi silicone 4 mm. Extrémité ouverte, pas de disque fictif.
        const profil=loin?[[-.151,.035,-.011],[-.045,.035,0],[-.045,.031,0],[-.151,.031,-.011]]:
          [[-.151,.035,-.011],[-.137,.035,-.010],[-.074,.035,-.002],[-.045,.035,0],[-.045,.031,0],[-.151,.031,-.011]];
        tube(silicone,s,y,profil,n);
      }
      if(!loin){
        const colliers=piece('colliers-inox',1.25,[.61,.62,.63]);
        const vis=piece('vis-et-soudures',1.125,[.43,.44,.45]);
        const embouts=piece('embouts-alu',1.125,[.57,.59,.60]);
        for(const s of [-1,1]){
          const y=s===-1?.092:.208;
          // Emmanchement brasé à la cuve, bord légèrement saillant autour de la durite.
          tube(embouts,s,y,[[-.067,.040,-.0017],[-.050,.040,0],[-.050,.030,0],[-.067,.030,-.0017]],12);
          boite(vis,.043,.049,.034,.266,s*.221-.0017,s*.221+.0017);
          tube(colliers,s,y,[[-.140,.037,-.0102],[-.130,.037,-.0091],[-.130,.034,-.0091],[-.140,.034,-.0102]],16);
          boite(vis,-.14,-.128,y+.034,y+.041,s*.253+s*(-.010)-.007,s*.253+s*(-.010)+.007);
          for(const yy of [.026,.269])boite(vis,-.009,.013,yy-.003,yy+.003,s*.219-.004,s*.219+.004);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
