(function(B){'use strict';B.poste=B.poste||{};
  // Erable de lisière, silhouette décentrée et trouées entre les charpentières.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const radial=a=>[Math.cos(a),0,Math.sin(a)];
  const axes=w=>{const u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0]));return [u,cross(w,u)];};
  // Lissage angulaire des flancs ; un pli de fermeture reste net.
  function emit(p,pts,faces){const sums=pts.map(()=>[0,0,0]), normals=[];
    for(const f of faces){const [a,b,c]=f.map(i=>pts[i]), n=unit(cross(sub(b,a),sub(c,a)));normals.push(n);
      for(let j=0;j<3;j++){const i=f[j], u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);sums[i]=add(sums[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const ns=sums.map(v=>Math.hypot(...v)>1e-12?unit(v):[0,1,0]);
    faces.forEach((f,i)=>{const n=normals[i];p.tri.push([...f.map(j=>pts[j]),...f.map(j=>dot(n,ns[j])>1e-7?ns[j]:n)]);});
  }
  function tube(p,centres,radii,n,phase,bark,sol){const pts=[],faces=[];let u;
    for(let k=0;k<centres.length;k++){
      const w=sol&&k===0?[0,1,0]:unit(sub(centres[Math.min(k+1,centres.length-1)],centres[Math.max(0,k-1)]));
      u=u?unit(sub(u,mul(w,dot(u,w)))):axes(w)[0];const v=cross(w,u);
      for(let j=0;j<n;j++){const a=j*TAU/n;const relief=1+bark*(.58*Math.sin(5*a+phase+.16*k)+.33*Math.cos(3*a-phase-.22*k)+.21*Math.sin(9*a+phase+.28*k));
        pts.push(add(centres[k],mul(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),radii[k]*relief)));}}
    for(let k=0;k<centres.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;faces.push([a,b,b+n],[a,b+n,a+n]);}
    emit(p,pts,faces);
    // Normales indépendantes aux bouchons, en conservant exactement les arêtes.
    const last=(centres.length-1)*n;
    for(let j=0;j<n;j++)for(const [k,a,b] of [[0,(j+1)%n,j],[centres.length-1,last+j,last+(j+1)%n]]){
      const c=centres[k],v=pts[a],w=pts[b],nn=unit(cross(sub(v,c),sub(w,c)));p.tri.push([c,v,w,nn,nn,nn]);}
  }
  const outlines=[
    [[-.15,-.55],[.15,-.55],[.72,-.28],[.35,-.10],[1,.30],[.31,.42],[0,1],[-.31,.42],[-1,.30],[-.35,-.10],[-.72,-.28]],
    [[0,-.65],[.90,-.05],[.34,.21],[0,1],[-.34,.21],[-.90,-.05]],
    [[0,-.65],[1,.05],[0,1],[-1,.05]]
  ];
  // Limbe véritablement bombé, pli longitudinal et marge incurvée ; pas de carte plane.
  function leaf(p,c,d,roll,s,level,fold,ceiling=14){let u=axes(d)[0], n=cross(u,d);
    // axes(d) fournit d x haut ; u x d pointe donc vers le haut.
    u=add(mul(u,Math.cos(roll)),mul(n,Math.sin(roll)));n=cross(u,d);
    const outline=outlines[level], rim=outline.map(([x,y])=>add(c,add(mul(u,x*s),add(mul(d,y*s*1.14),mul(n,s*(-.13*x*x-.21*y*y+fold*x*y))))));
    const top=add(c,mul(n,s*.055)),bot=add(c,mul(n,-s*.035));
    const excess=Math.max(0,Math.max(top[1],bot[1],...rim.map(v=>v[1]))-ceiling);
    for(const v of [top,bot,...rim])v[1]-=excess;
    for(const [centre,sign] of [[top,1],[bot,-1]]){
      const normals=[], sums=rim.map(()=>[0,0,0]);let mid=[0,0,0];
      for(let j=0;j<rim.length;j++){const k=(j+1)%rim.length,a=sign>0?rim[j]:rim[k],b=sign>0?rim[k]:rim[j];const nn=unit(cross(sub(a,centre),sub(b,centre)));normals.push(nn);sums[j]=add(sums[j],nn);sums[k]=add(sums[k],nn);mid=add(mid,nn);}
      const nn=unit(mid), smooth=sums.map(unit);
      for(let j=0;j<rim.length;j++){const k=(j+1)%rim.length,a=sign>0?j:k,b=sign>0?k:j,f=normals[j];p.tri.push([centre,rim[a],rim[b],dot(f,nn)>0?nn:f,dot(f,smooth[a])>0?smooth[a]:f,dot(f,smooth[b])>0?smooth[b]:f]);}
    }
  }
  function pointe(p,a,b,rayon){const w=unit(sub(b,a)),[u,v]=axes(w),pts=[b];
    for(let i=0;i<3;i++){const t=i*TAU/3;pts.push(add(a,add(mul(u,rayon*Math.cos(t)),mul(v,rayon*Math.sin(t)))));}
    emit(p,pts,[[1,3,2],[1,2,0],[2,3,0],[3,1,0]]);
  }
  function fleche(p,c,d,s,angle){const [u,v]=axes(d),side=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle))),n=cross(side,d);
    const pts=[add(c,mul(d,s)),add(c,add(mul(d,-.62*s),mul(side,.63*s))),add(c,add(mul(d,-.40*s),mul(side,-.75*s))),add(c,mul(n,.26*s))];
    const excess=Math.max(0,Math.max(...pts.map(v=>v[1]))-13.98);for(const v of pts)v[1]-=excess;
    const centre=mul(pts.reduce(add),.25),faces=[[0,1,2],[0,3,1],[0,2,3],[1,3,2]];
    for(const f of faces)if(dot(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])),sub(pts[f[0]],centre))<0)[f[1],f[2]]=[f[2],f[1]];
    emit(p,pts,faces);
  }
  const palettes={automne:[[.150,.096,.016],[.62,.36,.06],[.30,.155,.026],[.022,.031,.007]],
    printemps:[[.10,.19,.027],[.24,.39,.052],[.14,.28,.041],[.035,.088,.012]],
    ete:[[.039,.091,.012],[.10,.22,.035],[.068,.15,.020],[.022,.050,.008]]};
  const placement={recul:[4,10],pas:8.5,souplesse:.52,rayon:8.5,raccord:0};
  B.poste['erable-or-a']={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},L=o.niveau===2?2:o.niveau===1?1:0;
    const season=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const g=seed(o.graine), r=(family,i)=>rng(g^Math.imul(family,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const pieces=[], map=Object.create(null);
    function piece(k,mat,couleur){if(!map[k]){map[k]={nom:'poste-erable-or-a-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'erable-or-a'};pieces.push(map[k]);}return map[k];}
    const wood=piece('tronc',26,[.050,.036,.026]),branch=piece('charpente',26,[.041,.029,.020]);
    const rr=r(1,0), lean=.78+.44*rr(), az=-Math.PI/2+.24*(rr()-.5), dir=radial(az), side=radial(az+Math.PI/2);
    // 0–3 m quasi rectilignes, puis courbe vers la trouée côté route (-z).
    function trunk(y){const t=Math.max(0,(y-3)/11);return add([0,y,0],add(mul(dir,lean*(1.9*t*t+.36*t)),mul(side,.29*Math.sin(t*5.2)*t)));}
    const h=L===0?[0,.22,.75,1.8,3,4.4,5.8,7.3,8.8,10.2,11.5,12.8,14]:L===1?[0,.5,2,3,5.8,8.8,11.5,14]:[0,3,6.2,10.1,14];
    const rad=y=>.012+.31*Math.pow(1-y/14,.92)+.14*Math.exp(-y*4.5);
    tube(wood,h.map(trunk),h.map(rad),[14,8,5][L],rr()*TAU,L===0?.105:.045,true);
    if(L<2)for(let i=0;i<(L?3:6);i++){const a=rr()*TAU+i*TAU/6,d=radial(a);tube(wood,[[0,.37,0],add(mul(d,.39),[0,.21,0]),add(mul(d,.83+.27*rr()),[0,.055,0])],[.145,.093,.027],L?4:6,a,.06,false);}
    const pal=palettes[season], wind=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    // Charpentières étagées irrégulièrement, étalement dominant dans le plan de la route.
    const ys=[4.55,5.35,6.15,6.90,7.60,8.35,9.08,9.84,10.57,11.30,11.72,12.40];
    const spans=[2.6,3.8,3.7,4.1,3.9,3.6,3.5,3.25,2.85,1.95,1.25,.78];
    for(let i=0;i<ys.length;i++){
      const q=r(2,i), y=ys[i]+.23*(q()-.5), a=i*2.39996323+.48*(q()-.5)-.75;
      const d=radial(a), s=radial(a+Math.PI/2), root=trunk(y), span=spans[i]*(.85+.22*q())*(d[2]<-.3?1.12:.94);
      const rise=Math.min(13.25-y,(i===3?3.5:i===8?1.9:i===5?.42:.84)+1.15*q()), bend=(q()-.5)*1.12;
      const mid=add(root,add(mul(d,span*.42),add(mul(s,bend),[0,rise*(.30+.24*q())+.16,0])));
      const elbow=add(root,add(mul(d,span*.77),add(mul(s,bend*.72),[0,rise*(.65+.19*q()),0])));
      const tip=add(root,add(mul(d,span),add(mul(s,bend*.33),[0,rise,0])));
      const thick=rad(y)*(i===3?.79:.46+.16*q());
      tube(branch,L===0?[root,mid,elbow,tip]:L===1?[root,mid,tip]:[root,tip],L===0?[thick,thick*.70,thick*.38,.013]:L===1?[thick,thick*.65,.015]:[thick,.016],[8,5,3][L],a,.07,false);
      for(let j=0;j<3;j++){
        const v=r(3,i*3+j), base=j===0?mix(mid,elbow,.14):j===1?mix(mid,elbow,.76):mix(elbow,tip,.72);
        const da=a+(j===0?-1:j===1?1:(v()-.5))*(.60+.49*v()), e=radial(da), side2=radial(da+Math.PI/2);
        const dist=(.85+.68*v())*(i>8?.60:1), up=Math.min(13.65-base[1],.43+.8*v());
        const b=add(base,add(mul(e,dist*.49),[0,up*.75,0]));
        const end=add(base,add(mul(e,dist),add(mul(side2,(v()-.5)*.39),[0,up,0])));
        if(L<2)tube(branch,L?[base,end]:[base,b,end],L?[thick*.32,.009]:[thick*.34,thick*.20,.007],L?3:5,da,.04,false);
        // Deux bouquets terminaux et non une masse sphérique par branche.
        for(let k=0;k<(L===2?1:2);k++){
          const w=r(4,(i*3+j)*2+k), sign=k?1:-1;
          const from=k?mix(b,end,.62):mix(base,b,.87), od=radial(da+sign*(.42+.54*w()));
          const centre=add(k?end:mix(b,end,.22),add(mul(od,.33+.55*w()),[0,(w()-.46)*.94,0]));
          const ceiling=13.84-.16*Math.hypot(centre[0]-trunk(14)[0],centre[2]-trunk(14)[2])-.36*w();
          centre[1]=Math.min(ceiling,centre[1]);
          if(L===0)tube(branch,[from,centre],[.013,.0035],3,da,.015,false);
          const count=L===0?9:L===1?3:2, phase=w()*TAU;
          for(let m=0;m<count;m++){
            const f=r(5,((i*3+j)*2+k)*12+m), angle=phase+(L===0?(m%3)*TAU/3+.27*Math.floor(m/3):m*2.39996323);
            const out=radial(angle), spread=L===0?(m<3?.55+.26*f():.19+.45*f()):L===1?.20+.44*f():.25+.28*f();
            const c=add(centre,add(mul(out,spread),[wind*.14,(f()-.5)*.95,wind*.09]));
            c[1]=Math.min(c[1],13.72-.24*f());
            const direction=unit(add(add(mul(od,.56),mul(out,.78)),[0,-.78+1.50*f(),0]));
            const scale=(L===0?(m<2?.26+.12*f():.20+.13*f()):L===1?.45+.21*f():.65+.27*f())*(season==='printemps'?.79:1);
            const tint=f(),idx=tint<.12?3:tint<.38?0:tint<.70?2:1;
            if(L===0&&m<3)pointe(branch,centre,c,.006);
            if(!pal)continue;
            const outpiece=piece('feuilles-'+idx,27,pal[idx]);
            if(L===2)fleche(outpiece,c,direction,scale,angle);
            else leaf(outpiece,c,direction,(f()-.5)*2.1,scale,L===0?(m<2?0:1):2,.20*(f()-.5),13.98-.16*f());
          }
          if(pal&&L===0&&j===1&&k===0){const f=r(6,i), anchor=mix(mid,elbow,.4);
            for(let m=0;m<3;m++){const a2=da+m*2.39996323, dd=radial(a2), c=add(anchor,add(mul(dd,.27+.36*f()),[0,.13+.38*f(),0]));
              leaf(piece('feuilles-'+(m%3),27,pal[m%3]),c,unit(add(dd,[0,-.32+.65*f(),0])),(f()-.5)*1.8,(.20+.12*f())*(season==='printemps'?.79:1),1,.10);}
          }
          // Inflorescences et samares discrètes au niveau proche, jamais en hiver.
          if(pal&&L===0&&k===0&&i%3===0){const color=season==='printemps'?[.28,.32,.053]:season==='ete'?[.19,.25,.045]:[.23,.115,.028];
            leaf(piece(season==='printemps'?'fleurs':'samares',27,color),add(centre,[0,-.13,0]),unit(add(od,[0,-.65,0])),.3,season==='printemps'?.055:.085,2,.12);}
        }
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
