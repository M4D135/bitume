(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='jeune-arbre-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 63;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const frame=d=>{const u=unit(cross(Math.abs(d[1])>.94?[1,0,0]:[0,1,0],d));return [u,cross(d,u)];};
  // Tube à section décroissante, normales interpolées le long des axes. Les
  // bouchons ont leur normale propre, les raccords de bois se chevauchent.
  function tube(p,path,radii,sides){
    const rings=[], normals=[];
    for(let i=0;i<path.length;i++){
      const d=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));
      const [u,v]=frame(d), r=[], n=[];
      for(let j=0;j<sides;j++){
        const a=TAU*j/sides, w=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        const pt=add(path[i],mul(w,radii[i]));if(i===0&&path[i][1]===0)pt[1]=0;
        r.push(pt);n.push(w);
      }rings.push(r);normals.push(n);
    }
    function face(a,b,c,na,nb,nc){
      const f=unit(cross(sub(b,a),sub(c,a)));
      p.tri.push([a,b,c,...[na,nb,nc].map(n=>dot(n,f)>1e-6?n:f)]);
    }
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<sides;j++){
      const k=(j+1)%sides,a=rings[i][j],b=rings[i][k],c=rings[i+1][k],d=rings[i+1][j];
      const na=normals[i][j],nb=normals[i][k],nc=normals[i+1][k],nd=normals[i+1][j];
      face(a,b,c,na,nb,nc);face(a,c,d,na,nc,nd);
    }
    for(const i of [0,path.length-1]){
      const n=i===0?unit(cross(sub(rings[i][2],rings[i][0]),sub(rings[i][1],rings[i][0]))):unit(cross(sub(rings[i][1],rings[i][0]),sub(rings[i][2],rings[i][0])));
      for(let j=1;j<sides-1;j++){
        if(i===0)face(rings[i][0],rings[i][j+1],rings[i][j],n,n,n);
        else face(rings[i][0],rings[i][j],rings[i][j+1],n,n,n);
      }
    }
  }
  // Limbe individuel bombé, contour lancéolé, deux faces fermées. Le LOD
  // intermédiaire garde le pli central; le dernier utilise un tétraèdre fin.
  function leaf(p,base,d,L,W,roll,lod){
    const [u,v]=frame(d), w=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))), n=cross(d,w);
    const c=add(base,mul(d,L*.46));
    const point=(x,y,z=0)=>add(c,add(mul(d,x*L),add(mul(w,y*W),mul(n,z*W))));
    if(lod===2){
      const a=point(-.46,0),b=point(.54,0,-.10),e=point(-.03,.50),f=point(-.03,-.50,.11);
      const pts=[a,b,e,f], mid=mul(pts.reduce(add),.25);
      for(const q of [[0,1,2],[0,3,1],[0,2,3],[1,3,2]]){
        let [A,B,C]=q.map(i=>pts[i]);let N=unit(cross(sub(B,A),sub(C,A)));
        if(dot(N,sub(A,mid))<0){[B,C]=[C,B];N=mul(N,-1);}p.tri.push([A,B,C,N,N,N]);
      }return;
    }
    const outline=lod===0?[[.54,0,-.09],[.20,.43,0],[-.18,.50,-.05],[-.46,0,-.02],[-.18,-.48,-.04],[.20,-.41,0]]:[[.54,0,-.09],[-.06,.50,-.04],[-.46,0,-.02],[-.06,-.50,-.04]];
    const ring=outline.map(q=>point(...q)), top=point(0,0,.18), bot=point(0,0,.045);
    for(let j=0;j<ring.length;j++){
      const k=(j+1)%ring.length;
      for(const s of [1,-1]){
        const a=s===1?top:bot,b=ring[s===1?j:k],e=ring[s===1?k:j];
        const fn=unit(cross(sub(b,a),sub(e,a))), nn=mul(n,s);
        const smooth=q=>{const radial=unit(sub(q,c));const m=unit(add(mul(nn,.85),mul(radial,.32)));return dot(m,fn)>0?m:fn;};
        p.tri.push([a,b,e,dot(nn,fn)>0?nn:fn,smooth(b),smooth(e)]);
      }
    }
  }
  const palettes={
    printemps:[[.10,.19,.037],[.19,.32,.052],[.31,.45,.10],[.38,.49,.13]],
    ete:[[.036,.084,.013],[.069,.15,.021],[.13,.23,.033],[.21,.32,.053]],
    automne:[[.09,.12,.021],[.15,.096,.016],[.37,.19,.026],[.62,.36,.06]],
    hiver:[[.105,.050,.014],[.17,.085,.023],[.25,.13,.034],[.33,.18,.049]]
  };
  B.poste[NOM]={placement:{recul:[1.6,6],pas:3.2,souplesse:.76,rayon:2.0,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, g=seed(o.graine), lod=o.niveau===1?1:o.niveau===2?2:0;
      const saison=Object.hasOwn(palettes,o.saison)?o.saison:'automne', winter=saison==='hiver';
      const wind=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=[],table=Object.create(null);
      function part(name,mat,color){if(!table[name]){table[name]={nom:'poste-'+NOM+'-'+name,tri:[],mat,couleur:color.slice(),groupe:NOM};pieces.push(table[name]);}return table[name];}
      const tir=(i,j=0)=>rng(g^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b));
      const bark=part('tronc',26,[.050,.036,.026]), wood=part('rameaux',26,[.073,.052,.033]);
      const rot=tir(0)()*TAU;
      const sway=p=>[p[0]+wind*.16*(p[1]/4)**2,p[1],p[2]+wind*.07*(p[1]/4)**2];
      function branch(a,b,c,rad,detail){
        const path=detail===0?[a,b,c]:[a,c];
        tube(wood,path.map(sway),path.map((_,i)=>rad*(i===0?1:i===path.length-1?.20:.56)),detail===0?5:3);
      }
      for(let i=0;i<3;i++){
        const r=tir(1,i), az=rot+i*TAU/3+.28*(r()-.5), dir=[Math.cos(az),0,Math.sin(az)];
        const h=[4,3.55,3.18][i], lean=[.18,.68,.87][i], rad=[.043,.032,.026][i]*(.91+.18*r());
        const root=mul(dir,.078+.025*r()), curve=(i===0?1:-1)*(.13+.15*r());
        const axis=t=>add(root,add(mul(dir,lean*t**1.6+.11*Math.sin(TAU*t)*Math.sin(az+1.1)),[-dir[2]*curve*Math.sin(t*Math.PI),h*t,dir[0]*curve*Math.sin(t*Math.PI)]));
        const steps=[5,3,2][lod], sides=[7,5,3][lod];
        const path=Array.from({length:steps+1},(_,j)=>sway(axis(j/steps)));
        tube(bark,path,path.map((_,j)=>rad*(.045+.955*(1-j/steps)**.82)),sides);
        if(lod<2&&!winter)for(let k=0;k<(lod===0?5:2);k++){
          const f=tir(300+i,k), a=axis(.943+.010*k), phi=az+k*2.39996323;
          const d=unit([Math.cos(phi),-.33+.55*f(),Math.sin(phi)]), L=(.105+.045*f())*(lod===1?1.55:1), c=Math.floor(f()*4);
          leaf(part('feuilles-'+c,27,palettes[saison][c]),sway(a),d,L,L*.6,(f()-.5)*2.3,lod);
        }
        for(let j=0;j<6;j++){
          if(lod===1&&(j===1||j===4)||lod===2&&j%2===0)continue;
          const q=tir(10+i,j), t=[.38,.49,.59,.70,.81,.94][j]+(q()-.5)*(j===5?.025:.075), start=axis(t);
          const phi=az+j*2.39996323+.55*(q()-.5), d=[Math.cos(phi),0,Math.sin(phi)];
          const span=(.86-.48*(t-.38)/.56)*(.76+.44*q());
          const elbow=add(start,add(mul(d,span*.48),[0,span*.27,0]));
          const end=add(start,add(mul(d,span),[0,span*(.30+.24*q()),0]));
          end[1]=Math.min(end[1],h-.05);
          branch(start,elbow,end,rad*(.27-.13*t),lod);
          if(lod<2&&!winter)for(let k=0;k<(lod===0?2:1);k++){
            const f=tir(200+i*6+j,k), a=lod===0?mix(elbow,end,.15+.46*k):mix(start,end,.68);
            const az2=phi+(k%2?1:-1)*(.85+.6*f());
            const d2=unit([Math.cos(az2),-.28+.85*f(),Math.sin(az2)]), c=Math.floor(f()*4);
            const L=(.105+.045*f())*(lod===1?1.55:1);
            leaf(part('feuilles-'+c,27,palettes[saison][c]),sway(a),d2,L,L*.59,(f()-.5)*2.5,lod);
          }
          const twigs=lod===0?3:lod===1?2:1, leaves=lod===0?6:lod===1?5:j===1?3:4;
          for(let k=0;k<twigs;k++){
            const f=tir(40+i*18+j,k), a=lod===0?mix(elbow,end,.10+.42*k):mix(start,end,.55+.40*k), phi2=phi+(k%2?1:-1)*(.48+.62*f());
            const dd=[Math.cos(phi2),0,Math.sin(phi2)], len=(.26+.21*f())*(1-.12*k);
            const tip=lod===2?end:add(a,add(mul(dd,len),[0,.10+.15*f(),0]));
            tip[1]=Math.min(tip[1],h-.025);
            if(lod<2)branch(a,mix(a,tip,.45),tip,rad*.065,lod);
            for(let m=0;m<leaves;m++){
              const v=tir(100+i*54+j*3+k,m), u=(m+.8)/(leaves+.4);
              const pos=mix(a,tip,u), side=m%2?1:-1;
              const a2=phi2+side*(.35+1.05*v())+.28*(v()-.5);
              const direction=unit([Math.cos(a2),-.65+1.23*v(),Math.sin(a2)]);
              const roll=(v()-.5)*2.65, length=(.104+.051*v())*[1,1.55,2.65][lod];
              const color=Math.min(3,Math.floor(v()*4));
              if(winter&&(m!==leaves-1||k%2!==0||j%3!==0||v()<.28))continue;
              leaf(part('feuilles-'+color,27,palettes[saison][color]),sway(pos),direction,length,length*(.53+.10*v()),roll,lod);
            }
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
