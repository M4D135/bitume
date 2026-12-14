(function(B){'use strict';B.poste=B.poste||{};
  const NOM='diffuseur-arriere-d';
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function rng(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);}
    return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Profil octogonal en (y,z), parcouru dans le sens positif de x.
  function profil(y0,y1,z0,z1,b){
    if(!b)return [[y0,z0],[y1,z0],[y1,z1],[y0,z1]];
    b=Math.min(b,(y1-y0)*.35,(z1-z0)*.35);
    return [[y0,z0+b],[y0+b,z0],[y1-b,z0],[y1,z0+b],[y1,z1-b],[y1-b,z1],[y0+b,z1],[y0,z1-b]];
  }
  // Sections ordonnées de l'arrière vers l'avant ; caps orientés et
  // normales lissées par angle, en préservant les vrais plis de stratifié.
  function loft(p,sections){
    const n=sections[0][1].length,pts=sections.flatMap(([x,r])=>r.map(([y,z])=>[x,y,z]));
    const faces=[];
    for(let k=0;k<sections.length-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=b+n,d=a+n;
      faces.push([a,b,c],[a,c,d]);
    }
    const end=pts.length-n;
    for(let j=1;j<n-1;j++)faces.push([0,j+1,j],[end,end+j,end+j+1]);
    const normals=faces.map(f=>unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]]))));
    const adj=pts.map(()=>[]);
    faces.forEach((f,i)=>f.forEach((v,j)=>{
      const a=sub(pts[f[(j+1)%3]],pts[v]),b=sub(pts[f[(j+2)%3]],pts[v]);
      adj[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    faces.forEach((f,i)=>{
      const ns=f.map(v=>{const sum=[0,0,0];for(const [k,w] of adj[v])if(dot(normals[i],normals[k])>.67)for(let a=0;a<3;a++)sum[a]+=normals[k][a]*w;return unit(sum);});
      p.tri.push([...f.map(v=>pts[v]),...ns]);
    });
  }
  const boite=(p,x0,x1,y0,y1,z0,z1,b=0)=>loft(p,[[x0,profil(y0,y1,z0,z1,b)],[x1,profil(y0,y1,z0,z1,b)]]);
  // Tête ronde à deux couronnes : les rayons sont dans le plan yz.
  function vis(p,x,y,z,r,loin){
    const n=loin?4:8,ring=(rayon)=>Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n;return [y+rayon*Math.cos(a),z+rayon*Math.sin(a)];});
    loft(p,[[x-.003,ring(r*.68)],[x-.0015,ring(r)],[x+.001,ring(r)]]);
  }
  // Gravillon ou frottement collé au triangle porteur : petit prisme
  // irrégulier, repère direct et normale de la face, sans décalque flottant.
  function eclat(piece,tri,r){
    const [a,b,c]=tri,n=unit(cross(sub(b,a),sub(c,a)));
    const u=unit([1-n[0]*n[0],-n[0]*n[1],-n[0]*n[2]]),v=cross(n,u);
    const t=.18+.32*r(),q=.12+.22*r(),centre=a.map((x,i)=>x+t*(b[i]-x)+q*(c[i]-x));
    const w=.0007+.0017*r(),h=.00045+.0012*r(),start=piece.tri.length;
    const ring=[[-w,-h],[w,-h*.35],[-w*.22,h]];
    loft(piece,[[-.00022,ring],[.00030,ring.map(([y,z])=>[y*.72,z*.72])]]);
    for(let i=start;i<piece.tri.length;i++)piece.tri[i]=piece.tri[i].map((p,j)=>
      n.map((x,k)=>x*p[0]+u[k]*p[1]+v[k]*p[2]+(j<3?centre[k]:0)));
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:1.2,souplesse:0,rayon:.60,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const rampe=piece('rampe',7.125,[.032,.034,.036]);
      const cloisons=piece('cloisons',7.125,[.026,.028,.030]);
      const joues=piece('joues',7.125,[.034,.035,.036]);
      const levre=piece('levre',7.125,[.043,.044,.045]);
      const attaches=piece('attaches',7,[.031,.031,.030]);
      const fixation=piece('fixations',1.125,[.26,.24,.21]);
      const boitier=piece('boitier-feu',7.375,[.018,.019,.021]);
      const lentille=piece('lentille-rouge',16,[.42,.022,.016]);
      const optique=piece('facettes-rouges',17,[.49,.029,.019]);
      const patine=piece('abrasion',7,[.075,.068,.059]);
      const poussiere=piece('poussiere',18.125,[.058,.046,.033]);
      // x, altitude inférieure de la rampe et demi-largeur.
      const stations=[[-.30,.191,.496],[-.26,.178,.491],[-.18,.145,.468],[-.09,.113,.44],[.02,.083,.414],[.13,.061,.39],[.23,.049,.374],[.29,.047,.37]];
      const s=loin?stations.filter((_,i)=>[0,2,4,7].includes(i)):stations;
      loft(rampe,s.map(([x,y,w])=>[x,profil(y,y+.009,-w,w,loin?0:.002)]));
      // Cinq passages divergents : quatre cloisons intérieures et deux joues.
      const fractions=[-1,-.60,-.21,.21,.60,1];
      fractions.forEach((f,i)=>{
        const dehors=i===0||i===5;
        loft(dehors?joues:cloisons,s.map(([x,y,w],k)=>{
          const rear=(.29-x)/.59,z=f*(w-(dehors?.004:0));
          const demi=dehors?.004:.0025;
          const bas=dehors?(k===0?0:.029*(1-rear)**4):.007+.018*rear**7+.026*(1-rear)**5;
          const r=profil(bas,y+.003,z-demi,z+demi,loin?0:.0013);
          if(dehors)for(const p of r)p[1]+=Math.sign(f)*.003*(1-(p[0]-bas)/(y+.003-bas));
          return [x,r];
        }));
      });
      // Retours latéraux minces, laminés avec la rampe et légèrement rentrants.
      if(!loin)for(const signe of [-1,1])loft(levre,s.map(([x,y,w])=>{
        const z=signe*(w-.004);return [x,profil(y+.006,y+.016,z-.006,z+.006,.002)];
      }));
      // Congés de collage au raccord des joues et du fond, sous la rampe.
      if(!loin)for(const signe of [-1,1])loft(levre,s.map(([x,y,w])=>{
        const z=signe*(w-.009);return [x,profil(y-.004,y+.001,z-.003,z+.003,0)];
      }));
      // Lèvre de sortie roulée, deux brides supérieures et support de feu.
      loft(levre,[[-.313,profil(.188,.204,-.493,.493,loin?0:.003)],[-.30,profil(.187,.207,-.5,.5,loin?0:.003)],[-.284,profil(.186,.202,-.492,.492,loin?0:.003)]]);
      for(const signe of [-1,1]){
        const z=signe*.317;
        loft(attaches,[[-.205,profil(.154,.167,z-.024,z+.024,loin?0:.002)],
          [-.128,profil(.133,.144,z-.022,z+.022,loin?0:.002)]]);
        loft(attaches,[[-.199,profil(.163,.180,z-.014,z+.014,loin?0:.002)],
          [-.144,profil(.141,.159,z-.010,z+.010,loin?0:.002)]]);
      }
      boite(attaches,-.286,-.245,.194,.245,-.033,.033,loin?0:.003);
      // Feu central, joint noir visible tout autour et optique en relief.
      if(loin){
        boite(boitier,-.321,-.274,.208,.273,-.063,.063);
        boite(lentille,-.329,-.320,.217,.264,-.054,.054);
      }else{
        loft(boitier,[[-.321,profil(.210,.271,-.061,.061,.004)],[-.315,profil(.208,.273,-.063,.063,.005)],[-.274,profil(.213,.268,-.058,.058,.005)]]);
        loft(lentille,[[-.329,profil(.219,.262,-.052,.052,.003)],[-.325,profil(.217,.264,-.054,.054,.003)],[-.320,profil(.217,.264,-.054,.054,.003)]]);
      }
      for(let j=0;j<(loin?3:12);j++){
        const n=loin?3:12,z=-.047+(j+.5)*.094/n;
        loft(optique,[[-.3307,profil(.224,.257,z-.0018,z+.0018,0)],[-.3286,profil(.220,.261,z-.003,z+.003,0)]]);
      }
      // Fixations discrètes au nez arrière des cloisons et du boîtier.
      for(const f of (loin?[-1,-.21,.21,1]:fractions)){const z=f*.489;vis(fixation,-.315,.197,z,.0028,loin);}
      if(!loin)for(const z of [-.058,.058])vis(fixation,-.322,.241,z,.0027,false);
      // Éraflures étroites et rares impacts de gravillons sur la tranche arrière.
      for(let i=0;i<(loin?3:27);i++){
        const z=(r()-.5)*.93,y=.191+r()*.006,w=.0015+r()*.009,h=.0005+r()*.0012;
        loft(patine,[[-.3136,profil(y,y+h,z-w/2,z+w/2,0)],[-.3128,profil(y,y+h,z-w/2,z+w/2,0)]]);
      }
      // Entailles plus fines aux bouts des séparateurs, sur le chant exposé.
      if(!loin)for(const f of fractions.slice(1,-1))for(let j=0;j<4;j++){
        const y=.035+r()*.115,z=f*.496+(r()-.5)*.002,w=.0004+r()*.0006,h=.002+r()*.006;
        boite(patine,-.3005,-.2998,y,y+h,z-w/2,z+w/2);
      }
      // Les poussières suivent la surface réelle, même au LOD simplifié.
      const porteurs=joues.tri.concat(loin?[]:cloisons.tri).filter(t=>{
        const n=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));
        return Math.abs(n[2])>.94&&t.slice(0,3).every(p=>p[0]<-.08)&&
          t.slice(0,3).some(p=>p[1]<.04);
      });
      for(let i=0;i<(loin?2:68);i++)eclat(poussiere,porteurs[Math.floor(r()*porteurs.length)],r);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
