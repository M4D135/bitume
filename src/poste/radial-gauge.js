(function(B){'use strict';B.poste=B.poste||{};
  // Cadran en mètres, face +x, haut +y, droite +z. RGB linéaire.
  const PI=Math.PI, CY=.0045;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const pol=(x,r,a,y=CY,z=0)=>[x,y+r*Math.sin(a),z-r*Math.cos(a)];
  // Les indices décrivent des volumes fermés. Lissage par groupe de faces,
  // pondéré par l'angle; les plis entre face, chanfrein et fond restent nets.
  function mesh(piece,p,faces){
    const sums=new Map(), normals=[];
    for(const [a,b,c,g] of faces){
      const ids=[a,b,c], n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      normals.push(n);
      if(!g)continue;
      for(let j=0;j<3;j++){
        const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)),k=g+':'+i;
        const s=sums.get(k)||[0,0,0];
        for(let d=0;d<3;d++)s[d]+=n[d]*w;
        sums.set(k,s);
      }
    }
    for(let i=0;i<faces.length;i++){
      const [a,b,c,g]=faces[i], ids=[a,b,c];
      piece.tri.push([...ids.map(j=>p[j]),...ids.map(j=>g?unit(sums.get(g+':'+j)):normals[i])]);
    }
  }
  const quad=(f,a,b,c,d,g)=>f.push([a,b,c,g],[a,c,d,g]);
  // Contour demi-disque orienté vers +x, du point gauche au point droit
  // par le sommet. Centre de cap intérieur, fermeture sur le diamètre.
  function boitier(piece,n,profil){
    const p=[],f=[],m=n+2;
    for(const [x,r,y] of profil){
      for(let i=0;i<=n;i++)p.push(pol(x,r,i===n?PI:i*PI/n,y));
      p.push([x,y,0]);
    }
    for(let k=0;k<profil.length-1;k++)for(let i=0;i<m;i++){
      const j=(i+1)%m,a=k*m;
      // Arc lissé; diamètre et angles bas nets.
      quad(f,a+i,a+m+i,a+m+j,a+j,i<n?'arc'+k:0);
    }
    for(const k of [0,profil.length-1]){
      const [x,r,y]=profil[k],c=p.push([x,y+r*.35,0])-1;
      for(let i=0;i<m;i++){
        const a=k*m+i,b=k*m+(i+1)%m;
        f.push(k===0?[c,a,b,0]:[c,b,a,0]);
      }
    }
    mesh(piece,p,f.map(([a,b,c,g])=>[a,c,b,g]));
  }
  // Segment annulaire extrudé. Profil (x,r) orienté dans le sens direct;
  // les quatre/six pans gardent leur éclat et les bouts sont réellement clos.
  function arc(piece,n,a0,a1,profil,y=CY){
    const p=[],f=[],m=profil.length;
    for(let i=0;i<=n;i++){
      const a=a0+(a1-a0)*i/n;
      for(const [x,r] of profil)p.push(pol(x,r,a,y));
    }
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const k=(j+1)%m,a=i*m;
      quad(f,a+j,a+k,a+m+k,a+m+j,'pan'+j);
    }
    for(let j=1;j<m-1;j++)f.push([0,j+1,j,0],[n*m,n*m+j,n*m+j+1,0]);
    mesh(piece,p,f.map(([a,b,c,g])=>[a,c,b,g]));
  }
  // Prisme dans le plan du cadran; contour radial/tangentiel direct.
  function prisme(piece,a,contour,x0,x1){
    const p=[],f=[],m=contour.length;
    for(const x of [x0,x1])for(const [r,t] of contour){
      const v=pol(x,r,a);v[1]+=t*Math.cos(a);v[2]+=t*Math.sin(a);p.push(v);
    }
    for(let i=0;i<m;i++){const j=(i+1)%m;quad(f,i,i+m,j+m,j,0);}
    for(let i=1;i<m-1;i++)f.push([0,i,i+1,0],[m,m+i+1,m+i,0]);
    mesh(piece,p,f.map(([a,b,c,g])=>[a,c,b,g]));
  }
  function moyeu(piece,n,profil){
    const p=[],f=[];
    for(const [x,r] of profil)for(let i=0;i<n;i++)p.push(pol(x,r,2*PI*i/n));
    for(let k=0;k<profil.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n,j=(i+1)%n;quad(f,a+i,a+n+i,a+n+j,a+j,'hub'+k);
    }
    for(const k of [0,profil.length-1]){
      const c=p.push([profil[k][0],CY,0])-1;
      for(let i=0;i<n;i++){
        const a=k*n+i,b=k*n+(i+1)%n;
        f.push(k===0?[c,a,b,0]:[c,b,a,0]);
      }
    }
    mesh(piece,p,f.map(([a,b,c,g])=>[a,c,b,g]));
  }
  function aiguille(piece,a){
    // Cristal taillé: quatre arêtes et deux faîtes, pointe effilée.
    const p=[],f=[];
    for(const [r,t] of [[-.0028,0],[.0042,.00175],[.033,0],[.0042,-.00175]]){
      const v=pol(.00425,r,a);v[1]+=t*Math.cos(a);v[2]+=t*Math.sin(a);p.push(v);
    }
    p.push(pol(.00375,.010,a),pol(.00565,.010,a));
    for(let i=0;i<4;i++){const j=(i+1)%4;f.push([4,i,j,0],[5,j,i,0]);}
    mesh(piece,p,f);
  }
  B.poste['radial-gauge']={
    placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.051,raccord:0},
    // valeur normalisée 0..1. LOD 1 garde les trois zones et les onze traits.
    // Les saisons et la graine ne changent pas un instrument manufacturé.
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const valeur=Number.isFinite(o.valeur)?Math.max(0,Math.min(1,o.valeur)):.62;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-radial-gauge-'+nom,tri:[],mat,couleur,groupe:'radial-gauge'};pieces.push(p);return p;};
      boitier(piece('graphite',17,[.053,.040,.032]),loin?14:64,loin?
        [[-.003, .05,0],[.0014,.05,0],[.0023,.04915,.00065]]:
        [[-.003,.04935,.00065],[-.00235,.05,0],[.0014,.05,0],[.0023,.04915,.00065]]);
      if(!loin)arc(piece('filet',1.125,[.66,.32,.08]),64,.025,PI-.025,
        [[.00225,.0483],[.00225,.04885],[.0026,.04885],[.0026,.0483]],.00065);
      const zones=[['vert',[.045,.27,.11],0,.60,7,34],['ambre',[.86,.34,.038],.60,.80,3,14],['rouge',[.60,.045,.02],.80,1,3,14]];
      for(const [nom,c,a,b,nb,nh] of zones){
        const profil=loin?[[.00225,.0345],[.00225,.0394],[.0033,.0394],[.0033,.0345]]:
          [[.00225,.0345],[.00225,.0394],[.00295,.0394],[.00335,.0390],[.00335,.0349],[.00295,.0345]];
        arc(piece(nom,17,c),loin?nb:nh,PI*a+.012,PI*b-.012,profil);
      }
      const grands=piece('traits-majeurs',1.125,[.74,.56,.34]),petits=piece('traits',1.125,[.34,.26,.17]);
      for(let i=0;i<=10;i++){
        const majeur=i%5===0,a=PI*i/10,ri=majeur?.0401:.0412,ro=.0443,w=majeur?.0007:.00043;
        prisme(majeur?grands:petits,a,loin&&!majeur?[[ri,0],[ro,-w],[ro,w]]:[[ri,-w],[ro,-w],[ro,w],[ri,w]],.00225,.00315);
      }
      aiguille(piece('aiguille-verre',1.25,[.72,.79,.70]),PI*valeur);
      moyeu(piece('moyeu',1.25,[.15,.095,.049]),loin?7:32,loin?
        [[.0031,.00415],[.00595,.00335]]:
        [[.0031,.00415],[.0038,.00425],[.00545,.00425],[.00595,.00335]]);
      if(!loin){
        arc(piece('jonc-interieur',1.125,[.10,.075,.045]),48,.035,PI-.035,
          [[.00225,.0329],[.00225,.03325],[.00258,.03325],[.00258,.0329]]);
        moyeu(piece('cabochon',17,[.062,.046,.033]),24,[[.0059,.00265],[.00615,.00248]]);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
