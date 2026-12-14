(function(B){'use strict';B.poste=B.poste||{};
  // C : béton moulé, peinture érodée et relief réel. Axe x longitudinal,
  // z négatif côté chaussée. Le sol et les deux abouts restent invariants.
  const NOM='vibreur-droit-c';
  const palette={
    terre:[7,[.079,.054,.034]], rouge:[18.125,[.315,.037,.023]],
    rougePale:[18.125,[.275,.040,.027]], ivoire:[18.125,[.61,.54,.45]],
    ivoirePale:[18.125,[.56,.49,.40]], beton:[23,[.226,.202,.171]],
    granulat:[23,[.315,.286,.247]], creux:[23,[.128,.112,.094]],
    gomme:[7.25,[.113,.092,.075]], rougeUse:[18.125,[.247,.061,.041]],
    ivoireUse:[18.125,[.469,.405,.326]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const n=Math.hypot(...a);return n?a.map(v=>v/n):[0,1,0];};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 472;
  }
  function hasard(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par angle, séparées aux abouts plans; un pli concave trop aigu
  // conserve la normale de sa face plutôt que d'inverser son éclairage.
  function mesh(piece,p,faces){
    const n=p.map(()=>[0,0,0]);
    const dirs=faces.map(f=>unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]))));
    faces.forEach((f,i)=>{for(let j=0;j<3;j++){
      const a=f[j],u=sub(p[f[(j+1)%3]],p[a]),v=sub(p[f[(j+2)%3]],p[a]);
      const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
      for(let k=0;k<3;k++)n[a][k]+=dirs[i][k]*w;
    }});
    const smooth=n.map(unit);
    faces.forEach((f,i)=>piece.tri.push([...f.map(j=>p[j]),...f.map(j=>dot(smooth[j],dirs[i])>.12?smooth[j]:dirs[i])]));
  }
  // Anneaux yz horaires vus depuis +x. Les caps sont séparés pour conserver
  // la précision du raccord et les flancs sont lissés entre stations.
  function extrude(piece,rings,cy,topCount){
    const m=rings[0].length,p=rings.flat(),f=[],surface=[];
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m,c=a+m,d=b+m;
      const t=[a,c,b],u=[b,c,d];f.push(t,u);
      if(j>=3&&j<3+topCount-1)surface.push(t.map(k=>p[k]),u.map(k=>p[k]));
    }
    mesh(piece,p,f);
    for(const fin of [false,true]){
      const r=rings[fin?rings.length-1:0],centre=[r[0][0],cy,0],n=[fin?1:-1,0,0];
      for(let j=0;j<m;j++){
        const a=r[j],b=r[(j+1)%m];
        piece.tri.push(fin?[centre,b,a,n,n,n]:[centre,a,b,n,n,n]);
      }
    }
    return surface;
  }
  // Écailles et grains à trois ou cinq côtés, encastrés dans un triangle porteur : le bord
  // inférieur est enterré, le sommet irrégulier dépasse de quelques dixièmes
  // de millimètre. Rien n'est obtenu par texture ou par carte de normales.
  function ecaille(piece,tri,r,taille,hauteur,m){
    const p=[],f=[],ang=r()*Math.PI*2;
    const u0=.30+.10*r(),v0=.30+.08*r();
    const point=(u,v,h)=>tri[0].map((a,i)=>a*u+tri[1][i]*v+tri[2][i]*(1-u-v)+(i===1?h:0));
    const contour=[];
    for(let j=0;j<m;j++){
      const a=ang+(j+.32*(r()-.5))*Math.PI*2/m,du=Math.cos(a),dv=Math.sin(a);
      const bord=Math.min(du<0?-u0/du:Infinity,dv<0?-v0/dv:Infinity,du+dv>0?(1-u0-v0)/(du+dv):Infinity);
      const rr=bord*taille*(.46+.54*r());
      contour.push([u0+rr*du,v0+rr*dv,hauteur*(.35+.40*r())]);
    }
    for(let k=0;k<2;k++)for(const [u,v,h] of contour)p.push(point(u,v,k?h:-.0014));
    const dessus=[],dessous=[];
    if(m===3){dessus.push([3,4,5]);dessous.push([0,2,1]);}
    else{
      p.push(point(u0,v0,-.0014),point(u0,v0,hauteur));
      for(let j=0;j<m;j++){const k=(j+1)%m;dessous.push([2*m,k,j]);dessus.push([2*m+1,m+j,m+k]);}
    }
    for(let j=0;j<m;j++){const k=(j+1)%m;f.push([j,k,m+k],[j,m+k,m+j]);}
    mesh(piece,p,dessus);mesh(piece,p,dessous);mesh(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[.45,.45],pas:4,souplesse:0,rayon:Math.hypot(2,.45),raccord:4},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const pieces=[],par=Object.create(null);
      const piece=nom=>{
        if(!par[nom]){const [mat,couleur]=palette[nom];par[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[nom]);}
        return par[nom];
      };
      const rng=(i,sel)=>hasard(g^Math.imul(i+1,0x9e3779b1)^Math.imul(sel,0x85ebca6b));
      // Fondation continue, terre des joints de 16 à 20 mm et deux demi-joints
      // aux extrémités. Même section à x=-2 et x=2 pour toutes les graines.
      extrude(piece('terre'),[-2,2].map(x=>[[x,0,-.45],[x,0,.45],[x,.009,.45],[x,.006,-.45]]),.003,0);
      const ts=loin?[0,.19,.47,.66,1]:[0,.025,.13,.23,.27,.47,.54,.66,.70,.975,1];
      const dents=loin?[0,.020,0,.020,0]:[0,0,.005,.024,.004,0,.005,.024,.004,0,0];
      const zs=loin?[.45,.425,-.425,-.45]:[.45,.434,.30,.12,-.08,-.27,-.434,-.45];
      const bord=[0];for(let i=1;i<6;i++)bord.push((rng(i,1)()-.5)*.004);bord.push(0);
      for(let i=0;i<6;i++){
        const r=rng(i,2),profil=rng(i,5),amplitude=.92+.15*profil(),
          eclat0=1+Math.floor(profil()*(zs.length-2)),eclat1=1+Math.floor(profil()*(zs.length-2)),x0=-2+i*4/6+.009+bord[i],x1=-2+(i+1)*4/6-.009+bord[i+1];
        const rouge=i%2===0,teinte=rouge?(i===2?'rougePale':'rouge'):(i===3?'ivoirePale':'ivoire');
        const rings=ts.map((t,j)=>{
          const x=x0+(x1-x0)*t,ext=j===0||j===ts.length-1;
          const bas=[[x,.003,-.437],[x,.003,.437],[x,.012,.45]];
          for(let k=0;k<zs.length;k++){
            const rebord=k===0||k===zs.length-1;
            const z=zs[k]+(loin||ext?0:rebord?-Math.sign(zs[k])*.009*r():k===1||k===zs.length-2?0:(r()-.5)*.014),w=(z+.45)/.9;
            const bruit=loin||ext?0:(r()-.5)*(.004+.003*(1-w));
            const eclat=!loin&&((j===1&&k===eclat0)||(j===ts.length-2&&k===eclat1))?.006:0;
            const h=Math.max(.012,.028+.050*w+amplitude*dents[j]*(.38+.62*w)+(ext?-.008:0)-(rebord?.008:0)+bruit-eclat);
            bas.push([x,h,z]);
          }
          bas.push([x,.009,-.45]);return bas;
        });
        const tris=extrude(piece(teinte),rings,.013,zs.length);
        if(loin)continue;
        // Usure concentrée aux passages de roue (moitié intérieure) et aux
        // arêtes. Les grandes écailles sont rares, les grains plus nombreux.
        const a=rng(i,3),pool=tris.filter(t=>t.reduce((s,p)=>s+p[2],0)/3<.12);
        const bordUse=tris.filter(t=>{const x=t.reduce((s,p)=>s+p[0],0)/3,z=t.reduce((s,p)=>s+p[2],0)/3;
          return x-x0<.08||x1-x<.08||z<-.29;});
        const use=rouge?'rougeUse':'ivoireUse',choisis=new Set();
        for(let j=0;j<27;j++){
          const choix=j%3===0?bordUse:j%4!==3?pool:tris;
          let tri;do{tri=choix[Math.floor(a()*choix.length)];}while(choisis.has(tri));choisis.add(tri);
          const grand=j<7,nom=grand?(j<3?'beton':j<6?use:'creux'):
            j%5===0?'gomme':j%5===1?'beton':j%5===2?'granulat':j%5===3?use:'creux';
          ecaille(piece(nom),tri,a,grand?.88+.10*a():.27+.32*a(),.00045+.00085*a(),grand?5:3);
        }
        // Quelques grains de terre émergent réellement entre les dalles.
        if(i<5){const x=-2+(i+1)*4/6+bord[i+1],b=rng(i,4);
          for(let j=0;j<3;j++){
            const z=-.35+.35*j+.08*(b()-.5),y=.005+.003*(z+.45)/.9;
            const p=[[x-.004,y,z-.012],[x+.003,y,z+.008],[x+.004,y,z-.005],[x+.001,y+.003+.002*b(),z]];
            mesh(piece('creux'),p,[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]);
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
