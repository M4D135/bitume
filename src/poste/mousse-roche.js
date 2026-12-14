(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const axe=(theta,phi)=>[Math.sin(theta)*Math.cos(phi),Math.cos(theta),Math.sin(theta)*Math.sin(phi)];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 74;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function basis(n){const u=unit(cross(n,Math.abs(n[1])>.9?[1,0,0]:[0,1,0]));return [u,cross(n,u)];}
  // Coques fermees : orientation globale, normales ponderees par angle.
  function mesh(piece,p,faces){
    const o=p[0];let volume=0;
    for(const [a,b,c] of faces)volume+=dot(sub(p[a],o),cross(sub(p[b],o),sub(p[c],o)));
    if(volume<0)faces=faces.map(([a,b,c])=>[a,c,b]);
    const ns=p.map(()=>[0,0,0]), fn=[];
    for(const f of faces){
      const n=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));fn.push(n);
      for(let j=0;j<3;j++){const i=f[j],u=sub(p[f[(j+1)%3]],p[i]),v=sub(p[f[(j+2)%3]],p[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
    }
    const smooth=ns.map(unit);
    faces.forEach((f,i)=>piece.tri.push([...f.map(j=>p[j]),...f.map(j=>dot(smooth[j],fn[i])>1e-7?smooth[j]:fn[i])]));
    return faces;
  }
  // Deux poles et des anneaux ordonnes, sans faces degenerees aux poles.
  function rings(n,k){const f=[];for(let i=0;i<n;i++){
    const j=(i+1)%n;f.push([0,2+j,2+i]);
    for(let r=0;r<k-1;r++){const a=2+r*n+i,b=2+r*n+j;f.push([a,b,b+n],[a,b+n,a+n]);}
    f.push([1,2+(k-1)*n+i,2+(k-1)*n+j]);
  }return f;}
  function blade(piece,a,b,w,h,angle=0){
    const n=unit(sub(b,a)),[u,v]=basis(n),m=mix(a,b,.42);
    const U=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle))),V=cross(n,U);
    mesh(piece,[a,b,add(m,mul(U,w)),add(m,mul(V,h)),add(m,mul(U,-w)),add(m,mul(V,-h))],rings(4,1));
  }
  function spear(piece,a,b,r){
    const [u,v]=basis(unit(sub(b,a))),p=[a,b];for(let i=0;i<3;i++){const t=TAU*i/3;p.push(add(mix(a,b,.16),add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}
    mesh(piece,p,rings(3,1));
  }
  B.poste['mousse-roche']={
    placement:{recul:[1.2,5.5],pas:8,souplesse:0,rayon:1.25,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const tir=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const teintes={printemps:[[.055,.111,.022],[.093,.165,.035],[.135,.207,.045],[.064,.14,.026],[.115,.225,.041]],ete:[[.055,.086,.019],[.095,.127,.027],[.145,.171,.039],[.055,.103,.024],[.094,.157,.033]],automne:[[.041,.071,.016],[.074,.119,.024],[.115,.161,.035],[.065,.105,.023],[.135,.139,.034]],hiver:[[.032,.062,.015],[.054,.092,.020],[.084,.124,.029],[.067,.048,.024],[.114,.078,.036]]}[saison];
      const palette={roche:[23,[.116,.122,.116]],strates:[23,[.068,.077,.073]],tapis:[27,teintes[0]],mousse0:[27,teintes[0].map(v=>v*1.28)],mousse1:[27,teintes[1]],mousse2:[27,teintes[2]],lichen0:[18.125,[.235,.270,.211]],lichen1:[18.125,[.365,.355,.258]],rachis:[26,[.083,.049,.021]],fougere0:[27,teintes[3]],fougere1:[27,teintes[4]]};
      const pieces=[],table=Object.create(null);
      const piece=k=>{if(!table[k]){const [mat,couleur]=palette[k];table[k]={nom:'poste-mousse-roche-'+k,mat,couleur:couleur.slice(),groupe:'mousse-roche',tri:[]};pieces.push(table[k]);}return table[k];};
      const r=tir(1,0),phase=r()*TAU,rotation=r()*TAU,rx=.78+.055*r(),rz=.57+.045*r(),centre=[0,.52,0];
      const n=loin?10:24,k=loin?4:7,p=[[.04,0,-.025],[-.06,1.10,.035]];
      // Bloc schisteux, base stable, sommet decentre, cassures obliques.
      for(let j=0;j<k;j++)for(let i=0;i<n;i++){
        const t=Math.PI*(k-j)/(k+1),a=TAU*i/n+rotation,sy=Math.cos(t),rad=Math.pow(Math.sin(t),.74);
        const l=1+.09*Math.sin(3*a+phase)+.055*Math.cos(5*a-2*t+phase)+.066*Math.sin(8*a+4*t+phase);
        const x=rx*rad*Math.cos(a)*l-.10*sy,z=rz*rad*Math.sin(a)*l+.06*sy;
        let y=centre[1]+.55*Math.sign(sy)*Math.pow(Math.abs(sy),.88)+.048*Math.sin(2*a+phase)*rad+.047*Math.sin(5*a-3*t)*rad;
        y=Math.max(.018,Math.min(1.075,y));p.push([x,y,z]);
      }
      const faces=mesh(piece('roche'),p,rings(n,k));
      // Projection exacte sur les triangles du LOD : aucune nappe flottante.
      function surface(d){let best=Infinity;for(const [i,j,k] of faces){
        const a=p[i],e=sub(p[j],a),f=sub(p[k],a),h=cross(d,f),det=dot(e,h);
        if(Math.abs(det)<1e-12)continue;const q=sub(centre,a),u=dot(q,h)/det;if(u< -1e-8||u>1+1e-8)continue;
        const c=cross(q,e),v=dot(d,c)/det;if(v< -1e-8||u+v>1+1e-8)continue;const t=dot(f,c)/det;if(t>0&&t<best)best=t;
      }return add(centre,mul(d,best===Infinity?.48:best));}
      function point(d,h){const a=add(surface(d),mul(d,h));a[1]=Math.max(.001,a[1]);return a;}
      // Coussin / thalle : contour festonne, flanc enfoui, sommet bombe.
      function patch(pc,d,rx,rz,h,N,rr,fil=.006){
        const [u,v]=basis(d),base=rr()*TAU,ph=rr()*TAU,pts=[point(d,-.019),point(d,h)];
        const dir=(a,rad)=>unit(add(d,add(mul(u,rx*Math.cos(a)*rad),mul(v,rz*Math.sin(a)*rad))));
        const K=loin?1:2;
        for(let j=0;j<K;j++)for(let i=0;i<N;i++){
          const a=base+TAU*i/N,edge=1+.19*Math.sin(3*a+ph)+.12*Math.cos(5*a-ph);
          pts.push(point(dir(a,edge*(j?.64:1)),j?h*(.74+.13*Math.sin(a+ph)):fil));
        }
        mesh(pc,pts,rings(N,K));return dir;
      }
      // Manteau continu, festonne en limite : fond sombre entre les coussins.
      const kt=loin?2:4,pt=[[0,.40,0],add(p[1],mul(unit(sub(p[1],centre)),.041))];
      for(let j=0;j<kt;j++)for(let i=0;i<n;i++){
        const a=rotation+TAU*i/n,row=k-kt+j,idx=2+row*n+i;
        let v=p[idx];
        if(j===0){const f=.34*Math.sin(3*a+phase)+.17*Math.sin(5*a-phase);v=mix(v,p[idx+(f>0?n:-n)],Math.abs(f));}
        const d=unit(sub(v,centre)),h=j===0?.025:.041+.012*Math.sin(5*a+j)+.008*Math.cos(8*a-j);
        pt.push(add(v,mul(d,h)));
      }
      let ft=rings(n,kt);
      if(!loin){
        // Microrelief continu : les milieux d'aretes sont partages, sans fissure.
        const cache=new Map(),fin=[];
        const milieu=(a,b)=>{const cle=Math.min(a,b)+','+Math.max(a,b);if(cache.has(cle))return cache.get(cle);
          let q=mix(pt[a],pt[b],.5);
          if(a!==0&&b!==0){const d=unit(sub(q,centre)),h=.008+.013*Math.sin(91*q[0]+37*q[1]+53*q[2]+phase);q=add(q,mul(d,h));}
          const i=pt.length;pt.push(q);cache.set(cle,i);return i;};
        for(const [a,b,c] of ft){const u=milieu(a,b),v=milieu(b,c),w=milieu(c,a);fin.push([a,u,w],[u,b,v],[w,v,c],[u,v,w]);}
        ft=fin;
      }
      mesh(piece('tapis'),pt,ft);
      // Coussinets organiques en relief, reunis par le manteau.
      const nb=loin?8:20;
      for(let i=0;i<nb;i++){
        const rr=tir(2,i),theta=.09+1.38*Math.sqrt((i+.33)/nb),a=i*2.39996323+phase+.25*(rr()-.5);
        const d=axe(theta,a),w=(loin?.37:.19)+.085*rr(),z=w*(.75+.28*rr());
        const h=.063+.034*rr(),pc=piece('mousse'+(i%3)),dir=patch(pc,d,w,z,h,loin?8:10,rr,.036);
        if(!loin)for(let j=0;j<4;j++){
          const t=rr()*TAU,td=dir(t,.25+.37*rr()),a0=point(td,h*.85),b0=add(a0,add(mul(td,.013+.015*rr()),[.008*(rr()-.5),0,.008*(rr()-.5)]));
          spear(piece('mousse'+((i+1+j)%3)),a0,b0,.010+.004*rr());
        }
      }
      // Lichens crustaces irreguliers, clairs mais pas blancs, sur les faces nues.
      for(let i=0;i<(loin?6:11);i++){
        const rr=tir(3,i),theta=1.62+.49*rr(),a=phase+i*2.39996323+.35*rr(),d=axe(theta,a);
        const w=.09+.10*rr();patch(piece('lichen'+i%2),d,w,w*(.42+.45*rr()),.008+.004*rr(),loin?4:5,rr,.002);
      }
      for(let i=0;i<(loin?2:4);i++){
        const rr=tir(5,i),d=axe(1.7+.45*rr(),phase+i*1.7);
        patch(piece('strates'),d,.22+.08*rr(),.018+.016*rr(),.004,4,rr,.001);
      }
      // Deux petites rosettes de fougeres : frondes arquees, pennes alternees.
      for(let i=0;i<2;i++){
        const rr=tir(4,i),az=phase+1.05+i*2.8,d=axe(2.29,az),root=point(d,.015);
        root[0]+=.09*Math.cos(az);root[2]+=.09*Math.sin(az);root[1]=.055;
        for(let j=0;j<4;j++){
          const a=az+(j-1.5)*.62+.18*(rr()-.5),u=[Math.cos(a),0,Math.sin(a)],v=[-u[2],0,u[0]];
          const l=(.30+.09*rr())*(saison==='hiver'?.75:1),h=.22+.06*rr();
          const curve=t=>add(root,add(mul(u,l*t),[0,h*Math.sin(Math.PI*t*.83)+.025*t,0]));
          const pc=piece('fougere'+j%2);
          if(loin){blade(pc,root,curve(1),.039,.003,a);continue;}
          for(let m=0;m<3;m++)spear(piece('rachis'),curve(m/3),curve((m+1)/3),.0018);
          for(let m=0;m<4;m++)for(const sign of [-1,1]){
            const t=.18+m*.174+(sign>0?.025:0),b=curve(t),w=(.082*(1-t)+.016)*(saison==='hiver'?.69:1);
            const end=add(b,add(mul(v,sign*w),add(mul(u,.028*(1-t)+.008),[0,-.008,0])));
            blade(piece('fougere'+((j+m)%2)),b,end,.017*(1-.45*t),.002,0);
          }
          blade(pc,curve(.85),curve(1.04),.009,.0018,a);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
