(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 53;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const polar=a=>[Math.cos(a),0,Math.sin(a)];
  function frame(w){const u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w));return [u,cross(w,u)];}
  // Coques fermees, normales lissees par sommet, independantes entre organes.
  function mesh(p,P,F){
    const C=mul(P.reduce(add,[0,0,0]),1/P.length), N=P.map(()=>[0,0,0]);
    const faces=F.map(f=>{
      const t=f.slice();let n=cross(sub(P[t[1]],P[t[0]]),sub(P[t[2]],P[t[0]]));
      if(dot(n,sub(P[t[0]],C))<0){[t[1],t[2]]=[t[2],t[1]];n=mul(n,-1);}
      n=unit(n);
      for(let j=0;j<3;j++){const i=t[j],a=sub(P[t[(j+1)%3]],P[i]),b=sub(P[t[(j+2)%3]],P[i]);N[i]=add(N[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}
      return [t,n];
    });
    for(const [t,n] of faces)p.tri.push([...t.map(i=>P[i]),...t.map(i=>{const q=unit(N[i]);return dot(q,n)>1e-6?q:n;})]);
  }
  function tube(p,A,B,r,s,n,root=false){
    const [u,v]=frame(unit(sub(B,A))), P=[], F=[];
    const u0=unit([u[0],0,u[2]]), v0=cross([0,1,0],u0);
    for(let k=0;k<2;k++)for(let j=0;j<n;j++){
      const a=j*TAU/n,rad=k?s:r, U=root&&!k?u0:u,V=root&&!k?v0:v;
      P.push(add(k?B:A,add(mul(U,rad*Math.cos(a)),mul(V,rad*Math.sin(a)))));
    }
    for(let j=1;j<n-1;j++)F.push([0,j+1,j],[n,n+j,n+j+1]);
    for(let j=0;j<n;j++){const k=(j+1)%n;F.push([j,k,k+n],[j,k+n,j+n]);}
    mesh(p,P,F);
  }
  // Lentille a contour anatomique : nervure bombee, revers mince et bord fin.
  function lens(p,C,d,u,v,L,W,D,outline){
    const P=outline.map(([x,z,h])=>add(C,add(mul(d,x*L),add(mul(u,z*W),mul(v,h*D)))));
    const M=add(C,mul(d,.47*L));P.push(add(M,mul(v,D)),add(M,mul(v,-D*.40)));
    const n=outline.length,F=[];for(let j=0;j<n;j++)F.push([n,j,(j+1)%n],[n+1,(j+1)%n,j]);mesh(p,P,F);
  }
  const feuille=[[0,0,0],[.19,-.74,0],[.46,-1,0],[.72,-.74,0],[1,0,0],[.72,.74,0],[.46,1,0],[.19,.74,0]];
  const feuilleLOD=[[0,0,0],[.45,-1,0],[1,0,0],[.45,1,0]];
  const petale=[[0,0,0],[.26,-.48,0],[.64,-.91,0],[.93,-.62,0],[1,0,0],[.93,.62,0],[.64,.91,0],[.26,.48,0]];
  const capsule=[[0,0,0],[.48,-1,0],[1,0,0],[.48,1,0]];
  B.poste['hibiscus']={placement:{recul:[.65,2.1],pas:3.0,souplesse:.52,rayon:1.65,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, lod=o.niveau===1, g=seed(o.graine);
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const hiver=saison==='hiver', printemps=saison==='printemps', ete=saison==='ete';
    const verts=printemps?[[.045,.16,.026],[.073,.22,.038],[.105,.28,.05]]:ete?[[.022,.083,.012],[.035,.13,.021],[.055,.18,.029]]:[[.033,.095,.013],[.057,.145,.024],[.13,.19,.035]];
    const palette={bois:[26,[.10,.065,.033]],rameau:[26,[.14,.11,.047]],feuille0:[27,verts[0]],feuille1:[27,verts[1]],feuille2:[27,verts[2]],rouge0:[18.125,[.62,.016,.023]],rouge1:[18.125,[.85,.045,.045]],gorge:[18.125,[.23,.006,.016]],pistil:[18.125,[.70,.12,.034]],pollen:[18.125,[.88,.54,.035]],capsule:[26,[.15,.082,.028]],bouton:[27,[.10,.19,.035]]};
    const pieces=[], index=Object.create(null);
    function piece(k){if(!index[k]){const [mat,couleur]=palette[k];index[k]={nom:'poste-hibiscus-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'hibiscus'};pieces.push(index[k]);}return index[k];}
    const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const w=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const fleurs=[];
    function leaf(C,az,r,co,scale=1){
      const d=unit(add(polar(az),[0,-.18+.70*r(),0]));let [u,v]=frame(d);
      if(v[1]<0){u=mul(u,-1);v=mul(v,-1);}
      const roll=(r()-.5)*1.1, U=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))), V=cross(d,U);
      const L=(.23+.115*r())*scale,W=L*(.36+.08*r());
      lens(piece('feuille'+co),C,d,U,V,L,W,L*.055,lod?feuilleLOD:feuille);
    }
    for(let i=0;i<10;i++){
      const r=tirage(1,i), a=i*2.39996323+.35*(r()-.5), dir=polar(a), rayon=.46+.25*r();
      const A=mul(dir,.10+.13*r()), H=1.42+.59*r(), B=add(mul(dir,rayon),[w*.15,H,0]);
      const M=add(mix(A,B,.52),[.025*(r()-.5),.03,.025*(r()-.5)]);
      if(lod)tube(piece('bois'),A,B,.026,.008,3,true);
      else{tube(piece('bois'),A,M,.029,.016,5,true);tube(piece('rameau'),M,B,.016,.005,4);}
      if(!lod)for(let j=0;j<3;j++){
        const s=tirage(2,i*3+j), az=a+(j%2?1:-1)*(.53+.70*s()), C=j===0?mix(A,M,.48+.24*s()):mix(M,B,.08+(j-1)*.52);
        const E=add(C,add(mul(polar(az),.26+.23*s()),[0,.15+.21*s(),0]));
        tube(piece('rameau'),C,E,.010,.0035,3);
        if(!hiver)for(let k=0;k<3;k++)leaf(mix(C,E,.25+.33*k),az+(k%2?1:-1)*(1.12+.35*s()),s,(i+j+k)%3);
        if(j===2)fleurs.push({C:E,a:az,i});
      }
      if(lod){if(!hiver){const s=tirage(3,i);for(let j=0;j<2;j++)leaf(mix(A,B,.56+.17*j),a+(j%2?1:-1)*.86,s,(i+j)%3,1.65);}if(i%2===0&&i!==6)fleurs.push({C:B,a,i});}
      else if(!hiver){const s=tirage(3,i);leaf(mix(A,M,.61+.2*s()),a+.72,s,i%3);leaf(mix(M,B,.82),a-.75,s,(i+1)%3);}
    }
    const count=hiver?0:ete?10:printemps?7:8;
    for(let j=0;j<fleurs.length;j++){
      const {C,a,i}=fleurs[j],r=tirage(4,i), d=unit(add(mul(polar(a),.70),[0,.52+.35*r(),0])), [u,v]=frame(d);
      const L=.105+.040*r(), F=add(C,mul(d,.035));
      if(hiver||(!ete&&i>=count)){
        lens(piece(hiver||!printemps?'capsule':'bouton'),C,d,u,v,.052,.022,.015,capsule);continue;
      }
      if(!lod)tube(piece('bouton'),C,F,.009,.014,3);
      const phase=r()*TAU;
      for(let k=0;k<5;k++){
        const az=phase+k*TAU/5,rad=add(mul(u,Math.cos(az)),mul(v,Math.sin(az)));
        const D=unit(add(rad,mul(d,.27))), U=unit(cross(d,rad)), V=unit(cross(D,U));
        if(lod){const P=[F,add(F,add(mul(D,L*.75),mul(U,-L*.43))),add(F,mul(D,L*1.14)),add(F,add(mul(D,L*.75),mul(U,L*.43))),add(F,add(mul(D,L*.55),mul(V,L*.15)))];mesh(piece('rouge'+(k%2)),P,[[0,1,3],[1,2,3],[0,4,1],[1,4,2],[2,4,3],[3,4,0]]);}
        else lens(piece('rouge'+(k%2)),F,D,U,V,L*(.94+.14*r()),L*.69,L*.12,petale);
      }
      const T=add(F,mul(d,.095));
      if(lod){tube(piece('pistil'),F,T,.006,.003,3);}
      else{
        lens(piece('gorge'),F,d,u,v,.023,.025,.02,capsule);
        tube(piece('pistil'),F,T,.0048,.0032,3);
        for(let k=0;k<5;k++){const a=phase+k*TAU/5,rad=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));const P=add(mix(F,T,.69+.05*k),mul(rad,.005));lens(piece('pollen'),P,rad,d,cross(rad,d),.012,.0038,.003,capsule);}
      }
    }
    // Normaliser la cote verticale sur 2,2 m, normales transformees en inverse transposee.
    let h=0;for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++)h=Math.max(h,t[k][1]);
    const sy=2.2/h;for(const p of pieces)p.tri=p.tri.map(t=>{const q=t.map((v,k)=>k<3?[v[0],v[1]*sy,v[2]]:unit([v[0],v[1]/sy,v[2]]));const n=unit(cross(sub(q[1],q[0]),sub(q[2],q[0])));for(let k=3;k<6;k++)if(dot(q[k],n)<1e-6)q[k]=n.slice();return q;});
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
