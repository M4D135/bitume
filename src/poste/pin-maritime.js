(function(B){'use strict';B.poste=B.poste||{};
  // Pinus pinaster littoral : axe déformé, écorce crevassée, bouquets persistants.
  // Métres, x avant, y haut, z droite. Les tirages botaniques sont communs aux LOD.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 79;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(Math.abs(w[1])>.93?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  // Surfaces orientées par construction ; lissage pondéré par angle, limité aux
  // sommets d'un même volume. Un repli local préserve les plis aigus de l'écorce.
  function mesh(p,pts,faces){const ns=pts.map(()=>[0,0,0]);const fn=[];
    for(const f of faces){const [a,b,c]=f.map(i=>pts[i]);const n=unit(cross(sub(b,a),sub(c,a)));fn.push(n);
      for(let j=0;j<3;j++){const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=ns.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
    faces.forEach((f,i)=>{const n=fn[i];p.tri.push([...f.map(j=>pts[j]),...f.map(j=>dot(smooth[j],n)>1e-5?smooth[j]:n)]);});
  }
  // Tube courbe fermé, repères transportés sans retournement ni couture ouverte.
  function tube(p,cs,rs,n,phase=0,relief=0,sol=false){const pts=[],fs=[];let u;
    for(let k=0;k<cs.length;k++){const w=sol&&k===0?[0,1,0]:unit(sub(cs[Math.min(k+1,cs.length-1)],cs[Math.max(0,k-1)]));
      u=u&&Math.abs(dot(u,w))<.96?unit(sub(u,mul(w,dot(u,w)))):frame(w)[0];const v=cross(w,u);
      for(let j=0;j<n;j++){const a=phase+j*TAU/n,r=rs[k]*(1+relief*(.65*Math.sin(5*a+.7*k)+.35*Math.cos(3*a-.45*k)));pts.push(add(cs[k],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));}}
    for(let k=0;k<cs.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;fs.push([a,b,b+n],[a,b+n,a+n]);}
    const i=pts.length,h=(cs.length-1)*n;pts.push(cs[0],cs[cs.length-1]);for(let j=0;j<n;j++){const k=(j+1)%n;fs.push([i,k,j],[i+1,h+j,h+k]);}mesh(p,pts,fs);
  }
  // Aiguille volumique ou faisceau lointain, pointe aux deux extrémités.
  function spike(p,a,b,rx,rz,rot=0,n=3){const w=unit(sub(b,a)),[u,v]=frame(w),c=mix(a,b,.38),pts=[a,b],fs=[];
    for(let j=0;j<n;j++){const t=rot+j*TAU/n;pts.push(add(c,add(mul(u,Math.cos(t)*rx),mul(v,Math.sin(t)*rz))));}
    for(let j=0;j<n;j++){const k=2+(j+1)%n;fs.push([0,k,j+2],[1,j+2,k]);}mesh(p,pts,fs);
  }
  function aiguille(p,a,b,rx,rot,base=.12){const w=unit(sub(b,a)),[u,v]=frame(w),c=mix(a,b,base),pts=[b];
    for(let j=0;j<3;j++){const t=rot+j*TAU/3;pts.push(add(c,add(mul(u,Math.cos(t)*rx),mul(v,Math.sin(t)*rx*.60))));}
    mesh(p,pts,[[1,3,2],[0,1,2],[0,2,3],[0,3,1]]);
  }
  // Une écaille est un volume aplati irrégulier, enchâssé dans le tronc.
  function plaque(p,c,w,u,h,l,d,phase){const v=cross(w,u),pts=[add(c,mul(u,-d*.7)),add(c,mul(u,d))],fs=[];
    for(let j=0;j<5;j++){const a=phase+j*TAU/5,k=1+.13*Math.sin(3*a+phase);pts.push(add(c,add(mul(v,Math.cos(a)*l*k),mul(w,Math.sin(a)*h*k))));}
    // v × w = u : contour direct autour de la normale radiale.
    for(let j=0;j<5;j++){const k=2+(j+1)%5;fs.push([0,k,j+2],[1,j+2,k]);}mesh(p,pts,fs);
  }
  const palettes={printemps:[[.049,.101,.027],[.076,.145,.041],[.103,.175,.057],[.042,.078,.025]],
    ete:[[.036,.075,.025],[.050,.111,.032],[.074,.133,.043],[.030,.060,.023]],
    automne:[[.040,.073,.023],[.064,.105,.032],[.095,.127,.040],[.052,.065,.022]],
    hiver:[[.029,.056,.022],[.044,.083,.029],[.065,.104,.038],[.040,.052,.022]]};
  B.poste['pin-maritime']={placement:{recul:[7,24],pas:12,souplesse:.20,rayon:8.5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine),lod=o.niveau===2?2:o.niveau===1?1:0;
    const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const R=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const pieces=[],table=Object.create(null),part=(nom,mat,couleur)=>table[nom]||(pieces.push(table[nom]={nom:'poste-pin-maritime-'+nom,mat,couleur:couleur.slice(),groupe:'pin-maritime',tri:[]}),table[nom]);
    const bois=()=>part('tronc-ecorce',26,[.125,.066,.039]);
    const branche=()=>part('rameaux',26,[.098,.052,.031]);
    const sec=()=>part('bois-mort',26,[.132,.105,.079]);
    const vert=i=>part('aiguilles-'+i,27,palettes[saison][i]);
    const rr=R(1,0),lean=2.75+.65*rr(),devers=(rr()-.5)*.8,phase=rr()*TAU,diam=.37+.075*rr();
    const T=y=>{const t=y/14;return [lean*t**1.55+.24*t*Math.sin(8*t+phase)+.12*vent*t*t,y,devers*t*t+.20*t*Math.sin(6*t+phase)];};
    const rad=y=>.026+(diam-.026)*Math.max(0,1-y/13.72)**.86+.17*Math.exp(-y*2.7);
    const ys=lod===0?[0,.22,.52,1,1.8,2.7,3.8,5,6.1,7.3,8.5,9.7,10.8,11.9,12.9,13.72]:lod===1?[0,.45,1.5,3.2,5,7,9,11,12.6,13.72]:[0,1.4,5.3,9.3,13.72];
    tube(bois(),ys.map(T),ys.map(rad),[12,8,5][lod],phase,.09,true);
    const axe=y=>{let i=1;while(i<ys.length-1&&ys[i]<y)i++;return mix(T(ys[i-1]),T(ys[i]),(y-ys[i-1])/(ys[i]-ys[i-1]));};
    if(lod<2){for(let i=0;i<(lod===0?5:3);i++){const r=R(2,i),a=phase+i*TAU/(lod===0?5:3)+.3*r(),d=[Math.cos(a),0,Math.sin(a)];
      tube(bois(),[add(T(.26),mul(d,.13)),add(mul(d,.54),[0,.13,0]),add(mul(d,.80+.2*r()),[0,.04,0])],[.17,.085,.023],lod===0?5:3,a,.06);}
      const couleurs=[[.193,.095,.049],[.153,.076,.042],[.083,.041,.026]];
      const nb=lod===0?100:12;for(let i=0;i<nb;i++){const r=R(3,i),y=.27+7.7*((i+.35)/nb)**1.35,a=phase+i*2.399963+.25*r(),w=unit(sub(T(y+.02),T(y-.02))),[u,v]=frame(w),d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        const c=add(T(y),mul(d,rad(y)*(.94+.045*r())));plaque(part('tronc-plaques-'+i%3,26,couleurs[i%3]),c,w,d,Math.min(y-.07,.19+.21*r()),Math.min(rad(y)*.50,.095+.085*r()),.032+.032*r(),r()*TAU);}}
    // Branches sèches basses : vestiges de l'élagage naturel sous le houppier.
    for(let i=0;i<[5,4,2][lod];i++){const r=R(4,i),h=2.8+i*2.8/5+.22*r(),a=phase+2.4*i,d=[Math.cos(a),0,Math.sin(a)],p=axe(h),q=add(p,add(mul(d,.45+.25*r()),[0,-.08,0])),b=add(q,add(mul(d,.50+.5*r()),[0,.13+.20*r(),0]));
      tube(sec(),lod===2?[p,b]:[p,q,b],lod===2?[.07,.014]:[.082,.041,.012],[5,4,3][lod],a,.05);}
    // Charpentières étagées, asymétriques : côté sous le vent plus développé.
    const heights=[6.85,7.60,8.25,8.84,9.20,9.48,9.80,10.05,10.40,10.70,11.02,11.30,11.60,11.90,12.25,12.70];
    for(let i=0;i<heights.length;i++){
      const r=R(5,i),h=heights[i]+.25*(r()-.5),a=phase+i*2.399963+.35*(r()-.5),d=[Math.cos(a),0,Math.sin(a)],side=[-d[2],0,d[0]];
      const len=(2.15+1.04*Math.sin(clamp((h-6.4)/6.7,0,1)*Math.PI*.82))*(.77+.30*r())*(1+.18*d[0]);
      const p=axe(h),q=add(p,add(mul(d,.32*len),[.11,.12+.34*r(),0]));
      const m=add(p,add(mul(d,.72*len),[.25,.20+.57*r(),0]));
      const b=add(p,add(mul(d,len),[.38,.52+.48*r(),0]));b[1]=Math.min(b[1],13.40);
      const radius=.085+.073*(1-i/16);
      if(lod===2){
        aiguille(branche(),p,b,radius*.95,a,0);
        for(let j=0;j<3;j++){const f=R(7,i*12+j),root=mix(p,b,.57+j*.19),az=a+(j-1)*(.58+.40*f());
          const tip=add(root,[Math.cos(az)*(1.08+.32*f())+.13,.53+.26*f(),Math.sin(az)*(1.08+.32*f())]);tip[1]=Math.min(14,tip[1]);
          spike(vert((i+j)%4),root,tip,.30+.12*f(),.28+.07*f(),f()*TAU);}
        continue;
      }
      tube(branche(),lod===0?[p,q,m,b]:[p,m,b],lod===0?[radius,radius*.73,radius*.38,.015]:[radius,radius*.45,.017],[7,5][lod],a,.08);
      // Les rameaux terminaux gardent les mêmes ancrages d'un niveau à l'autre.
      for(let j=0;j<4;j++){
        const f=R(6,i*4+j),t=.32+j*.20,root=lod===0?(t<.58?mix(q,m,t/.58):mix(m,b,(t-.58)/.42)):(t<.58?mix(p,m,.44+t*.96):mix(m,b,(t-.58)/.42)),sign=j%2?1:-1;
        const end=add(root,add(mul(d,.36+.40*f()),add(mul(side,sign*(.55+.58*f())),[.18,.18+.57*f(),0])));end[1]=Math.min(end[1],13.54);
        if(lod===1&&j===0)continue;
        const stem=unit(sub(end,root));
        if(lod<2)tube(branche(),lod===0?[root,mix(root,end,.53),end]:[root,end],lod===0?[.036,.019,.005]:[.031,.006],[4,3][lod],a+j,.05);
        const nb=lod===0?3:2;
        for(let k=0;k<nb;k++){
          const f2=R(7,i*12+j*3+k),anchor=mix(root,end,lod===0?.37+.30*k:.60+.36*k);
          const az=a+sign*(.42+.45*f2())+(k-1)*.52,axis=unit([Math.cos(az)*.72+.35*stem[0]+.10*vent,.30+.26*f2(),Math.sin(az)*.72+.35*stem[2]]);
          const [u,v]=frame(axis),color=(i+j+k)%4,count=[12,2][lod];
          for(let l=0;l<count;l++){
            const alpha=l*2.399963+f2()*.35,spread=lod===0?.50+1.12*f2():.42+.28*f2();
            const dir=unit(add(axis,add(mul(u,Math.cos(alpha)*spread),mul(v,Math.sin(alpha)*spread))));
            const start=add(anchor,mul(axis,(lod===0?.047:.11)*(l%5))),length=lod===0?.26+.26*f2():.58+.17*f2();
            const tip=add(start,mul(dir,length));tip[1]=Math.min(14,tip[1]);
            const width=lod===0?(l%4===0?.048+.024*f2():.014+.014*f2()):.085+.035*f2();
            const foliage=vert((color+(l===0?1:0))%4);
            if(lod===0&&!(i>=6&&k===2&&l%6===0))aiguille(foliage,start,tip,width,alpha);else spike(foliage,start,tip,lod===0?width*1.25:width,width*.70,alpha);
          }
        }
        // Cônes ovoïdes persistants ; davantage de cônes mûrs en automne/hiver.
        if(lod===0&&j===2&&(i%3===0||(saison==='automne'||saison==='hiver')&&i%3===1)){
          const c=add(end,[0,-.022,0]),tip=add(c,mul(unit([.4,-1,.18]),.16+.04*f()));
          spike(part('cones',26,saison==='printemps'?[.14,.095,.035]:[.175,.087,.042]),c,tip,.059,.052,a,6);}
      }
    }
    // Flèche terminale disjointe, sans boule sommitale. Hauteur nominale 14 m.
    for(let k=0;k<[6,3,2][lod];k++){const f=R(8,k),a=phase+k*2.399963,p=axe(13.45+.12*(k%2)),b=add(T(13.82),[.38*Math.cos(a),.18,.38*Math.sin(a)]);
      const w=unit(sub(b,p)),[u,v]=frame(w);for(let l=0;l<[7,2,1][lod];l++){const t=l*2.4,dir=unit(add(w,add(mul(u,.44*Math.cos(t)),mul(v,.44*Math.sin(t))))),tip=add(p,mul(dir,.43+.14*f()));tip[1]=Math.min(14,tip[1]);if(k===0&&l===0)tip[1]=14;
        const width=[.026,.092,.24][lod];spike(vert((k+l)%4),p,tip,width,width*.72,a);}}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
