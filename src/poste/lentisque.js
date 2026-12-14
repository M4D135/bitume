(function(B){'use strict';B.poste=B.poste||{};
  // Pistacia lentiscus : cépée, feuilles composées paripennées et drupes.
  const TAU=2*Math.PI, add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]),
    mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),
    cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function rng(g){let s=45;if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(d){const u=unit(cross(Math.abs(d[1])>.94?[1,0,0]:[0,1,0],d));return [u,cross(d,u)];}
  // Chaque composante convexe est orientée puis lissée indépendamment.
  function mesh(p,v,f){const c=mul(v.reduce(add,[0,0,0]),1/v.length),n=v.map(()=>[0,0,0]);
    const faces=f.map(t=>{let [i,j,k]=t,fn=cross(sub(v[j],v[i]),sub(v[k],v[i]));
      if(dot(fn,sub(v[i],c))<0){[j,k]=[k,j];fn=mul(fn,-1);}const a=[i,j,k],d=unit(fn);
      for(let q=0;q<3;q++){const h=a[q],u=sub(v[a[(q+1)%3]],v[h]),w=sub(v[a[(q+2)%3]],v[h]);
        n[h]=add(n[h],mul(d,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}return [a,d];});
    const smooth=n.map(unit);for(const [a,d] of faces)p.tri.push([...a.map(i=>v[i]),...a.map(i=>dot(smooth[i],d)>1e-8?smooth[i]:d)]);
  }
  function spindle(p,a,b,u,w,r,h,sides=4,belly=.49){const m=mix(a,b,belly),v=[a,b],f=[];
    for(let i=0;i<sides;i++){const t=TAU*i/sides;v.push(add(m,add(mul(u,r*Math.cos(t)),mul(w,h*Math.sin(t)))));}
    for(let i=0;i<sides;i++){const j=2+i,k=2+(i+1)%sides;f.push([0,j,k],[1,k,j]);}mesh(p,v,f);}
  function stem(p,a,b,r0,r1,sides=4){const d=unit(sub(b,a)),[u,v]=frame(d),vs=[],fs=[];
    for(let ring=0;ring<2;ring++)for(let i=0;i<sides;i++){const t=TAU*i/sides,rad=ring?r1:r0;
      const q=add(ring?b:a,add(mul(u,rad*Math.cos(t)),mul(v,rad*Math.sin(t))));if(!ring&&a[1]===0)q[1]=0;vs.push(q);}
    for(let i=0;i<sides;i++){const j=(i+1)%sides;fs.push([i,j,sides+j],[i,sides+j,sides+i]);}
    for(let i=1;i<sides-1;i++)fs.push([0,i+1,i],[sides,sides+i,sides+i+1]);mesh(p,vs,fs);}
  function leaf(p,a,d,len,wide,roll){const [u,w]=frame(d),v=add(mul(u,Math.cos(roll)),mul(w,Math.sin(roll))),n=cross(d,v);
    // Six points de contour, nervure soulevée et revers légèrement creusé.
    const m=add(a,mul(d,len*.52)),vs=[add(m,mul(n,.0035)),add(m,mul(n,-.002))],fs=[];
    vs.push(a,add(add(a,mul(d,len*.27)),mul(v,wide*.85)),add(add(a,mul(d,len*.73)),mul(v,wide)),
      add(a,mul(d,len)),add(add(a,mul(d,len*.73)),mul(v,-wide)),add(add(a,mul(d,len*.27)),mul(v,-wide*.85)));
    for(let i=0;i<6;i++)fs.push([0,2+i,2+(i+1)%6],[1,2+(i+1)%6,2+i]);mesh(p,vs,fs);}
  // Lobe du LOD à deux couronnes, sans les longues pointes des fuseaux.
  function lobe(p,c,dir,r,h,l,phase){const [u,w]=frame(dir),a=add(c,mul(dir,-l)),b=add(c,mul(dir,l)),vs=[a,b],fs=[];
    for(let k=0;k<2;k++)for(let i=0;i<4;i++){const t=phase+i*TAU/4,rad=k?.85:1;
      vs.push(add(add(c,mul(dir,l*(k?.40:-.40))),add(mul(u,r*rad*Math.cos(t)),mul(w,h*rad*Math.sin(t)))));}
    for(let i=0;i<4;i++){const j=(i+1)%4;fs.push([0,2+i,2+j],[1,6+j,6+i],[2+i,6+i,6+j],[2+i,6+j,2+j]);}mesh(p,vs,fs);}
  function fruit(p,c,r){spindle(p,add(c,[0,-r,0]),add(c,[0,r,0]),[1,0,0],[0,0,1],r*.83,r*.83,4,.50);}
  B.poste.lentisque={placement:{recul:[.65,3.2],pas:2.1,souplesse:.32,rayon:1.2,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},r=rng(o.graine),loin=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],group=Object.create(null),palette={
        bois:[26,[.083,.043,.025]],rameau:[26,[.12,.063,.029]],
        ombre:[27,[.025,.058,.018]],vert:[27,[.045,.105,.029]],
        clair:[27,[.076,.155,.040]],olive:[27,[.105,.138,.042]],
        rouge:[17,[.39,.025,.014]],noir:[17,[.026,.012,.020]],
        jeune:[17,[.15,.22,.035]],fleur:[27,[.19,.041,.035]]};
      if(saison==='printemps'){palette.clair[1]=[.102,.196,.049];palette.olive[1]=[.075,.145,.030];}
      if(saison==='hiver'){palette.clair[1]=[.063,.104,.030];palette.vert[1]=[.044,.076,.026];palette.olive[1]=[.087,.093,.027];}
      if(saison==='ete'){palette.clair[1]=[.087,.166,.043];palette.olive[1]=[.12,.149,.044];}
      function part(k){if(!group[k]){const [mat,couleur]=palette[k];group[k]={nom:'poste-lentisque-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'lentisque'};pieces.push(group[k]);}return group[k];}
      const foliage=['ombre','vert','vert','clair','olive'];
      const fruitColor=q=>saison==='printemps'?'fleur':saison==='ete'?(q<.65?'jeune':'rouge'):saison==='hiver'?'noir':q<.68?'rouge':'noir';
      const phase=r()*TAU,seed=(r()*4294967296)>>>0;
      // Sept charpentières obliques, puis des bouquets répartis par strates.
      for(let i=0;i<7;i++){const r=rng(seed^Math.imul(i+1,0x9e3779b1));
        const a=phase+i*2.39996323+.35*r(),d=[Math.cos(a),0,Math.sin(a)],root=mul(d,.11+.10*r());
        const h=i===0?1.00:.58+.29*r(),spread=i===0?.11:.32+.16*r();
        const elbow=add(root,add(mul(d,spread*.38),[0,h*.35,0]));
        const tip=add(root,add(mul(d,spread),[0,h,0]));
        if(loin){stem(part('bois'),root,tip,.021,.005,3);r();}else{
          stem(part('bois'),root,elbow,.023+.006*r(),.012,4);stem(part('bois'),elbow,tip,.014,.005,4);}
        const nb=6;
        for(let j=0;j<nb;j++){const r=rng(seed^Math.imul(i+1,0x85ebca6b)^Math.imul(j+1,0xc2b2ae35));
          const q=phase+i*2.39996323+j*2.39996323+.65*(r()-.5),out=[Math.cos(q),0,Math.sin(q)];
          const t=.26+.14*j;
          const base=t<.48?mix(root,elbow,t/.48):mix(elbow,tip,(t-.48)/.52);
          const size=.19+.13*r();
          const end=add(base,add(mul(unit(add(mul(d,.35),mul(out,.90))),size),[0,.11+.20*r()-.04*(j/5),0]));
          const dir=unit(sub(end,base));
          if(loin){
            // Trois lobes décalés et arrondis par branche, lumière et creux distincts.
            if(j%2===0){const d2=unit(add(out,[0,.25+.22*r(),0])),[u,v]=frame(d2),m=mix(base,end,.80);
              const col=part(foliage[(i+j)%5]);
              if(j===0)spindle(col,add(m,mul(d2,-.20)),add(m,mul(d2,.23)),u,v,.185,.16,6,.49);
              else lobe(col,m,d2,.19+.035*r(),.15+.04*r(),.24+.025*r(),r()*TAU);
              if(j===4&&i%2===0)fruit(part(fruitColor(i%4===0?.2:.85)),add(end,[0,-.045,0]),.024);}
            continue;
          }
          stem(part('rameau'),base,end,.007,.002,3);
          // Feuille composée à trois paires de folioles, sans foliole terminale.
          const [side,normal]=frame(dir),twist=(r()-.5)*1.5;
          const wing=add(mul(side,Math.cos(twist)),mul(normal,Math.sin(twist)));
          for(let k=0;k<3;k++)for(const sign of [-1,1]){
            const b=mix(base,end,.22+k*.33+(sign===1?.018:0));
            const axis=unit(add(add(mul(dir,.40+.27*r()),mul(wing,sign*(.8+.15*r()))),[0,.17*(r()-.4),0]));
            const len=(.155+.06*r())*(1-.06*k),wide=len*(.25+.04*r());
            leaf(part(foliage[(i+j+k+(r()<.4?1:0))%5]),b,axis,len,wide,(r()-.5)*1.15);
          }
          if(i===0&&j<4){const a=mix(base,end,.48),d2=unit(add(mul(wing,j%2?1:-1),mul(dir,.45)));
            leaf(part('ombre'),a,d2,.20,.049,.12);}
          // Petits bouquets de drupes à la jonction du rachis, jamais en guirlande.
          if((i+j)%3===0){const c=mix(base,end,.69);for(let k=0;k<2;k++){
            const f=TAU*k/2+.3*r(),center=add(c,add(mul(side,.016*Math.cos(f)),add(mul(normal,.016*Math.sin(f)),[0,-.019,0])));
            fruit(part(fruitColor(k===0?.20:.80)),center,saison==='printemps'?.007:.011+.003*r());}}
        }
      }
      // Normalisation de la hauteur et flexion limitée au sommet, pieds immobiles.
      let ymax=0;const points=new Set(),normals=new Set();for(const p of pieces)for(const t of p.tri){for(let i=0;i<3;i++){points.add(t[i]);normals.add(t[i+3]);ymax=Math.max(ymax,t[i][1]);}}
      const scale=1.8/ymax;
      for(const v of points){v[1]*=scale;v[0]+=vent*.075*(v[1]/1.8);}
      for(const n of normals){const a=unit([n[0],n[1]/scale-vent*.075*n[0]/1.8,n[2]]);n.splice(0,3,...a);}
      // Après la compression verticale, un angle très aigu peut changer de signe.
      // On conserve le lissage sauf sur les plis où il sortirait de la face.
      for(const p of pieces)for(const t of p.tri){const f=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));
        for(let i=3;i<6;i++)if(dot(f,t[i])<=1e-8)t[i]=f;}
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
