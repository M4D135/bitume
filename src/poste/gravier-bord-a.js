(function(B){'use strict';B.poste=B.poste||{};
  const NOM='gravier-bord-a', TAU=2*Math.PI;
  const PALETTE=[[.098,.088,.079],[.153,.139,.122],[.283,.258,.222]];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 294;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Coques fermées, normales pondérées par angle, éclats gardant leurs arêtes.
  function mesh(piece,p,faces,sol=false){
    const centre=[0,1,2].map(k=>p.reduce((s,v)=>s+v[k],0)/p.length);
    const normals=p.map(()=>[0,0,0]);
    const f=faces.map(face=>{
      const t=face.slice();let n=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(!sol&&dot(n,sub(p[t[0]],centre))<0){[t[1],t[2]]=[t[2],t[1]];n=n.map(v=>-v);}
      n=unit(n);
      for(let j=0;j<3;j++){
        if(sol&&n[1]<.9)continue;
        const u=sub(p[t[(j+1)%3]],p[t[j]]),v=sub(p[t[(j+2)%3]],p[t[j]]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        normals[t[j]]=normals[t[j]].map((x,k)=>x+n[k]*w);
      }
      return {t,n};
    });
    const ns=normals.map(a=>Math.hypot(...a)>0?unit(a):[0,1,0]);
    for(const {t,n} of f){
      const smooth=t.map(i=>{
        if(sol)return n[1]>.9?ns[i].slice():n.slice();
        const a=ns[i],w=dot(a,n)<.12?.7:.34;
        return unit(a.map((x,k)=>x*(1-w)+n[k]*w));
      });
      piece.tri.push([...t.map(i=>p[i]),...smooth]);
    }
  }
  // Pierre à deux sommets de fracture décalés, ceinture irrégulière et base enterrée.
  // 4, 5 ou 6 côtés donnent respectivement 10, 12 ou 14 triangles.
  function caillou(s,n,d){
    const r=rng(s),p=[],f=[],az=r()*TAU,plat=.44+.53*r(),h=d*(.25+.32*r());
    const phase=r()*TAU,cs=Math.cos(az),sn=Math.sin(az);
    for(let i=0;i<n;i++){
      const a=phase+(i+(.36*r()-.18))*TAU/n,b=.72+.28*r();
      const x=Math.cos(a)*b,z=Math.sin(a)*b*plat;
      p.push([cs*x-sn*z,h*(.24+.30*r()),sn*x+cs*z]);
    }
    const k=Math.floor(n/2);
    const sommet=(i,j,y)=>[.30*(p[i][0]+p[j][0]),y,.30*(p[i][2]+p[j][2])];
    p.push(sommet(0,1,h),sommet(k,(k+1)%n,h*(.70+.29*r())),[0,0,0]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;f.push([n+2,j,i],[i,j,i<k?n:n+1]);
    }
    f.push([k,n+1,n],[0,n,n+1]);
    // Diamètre horizontal réel, et non le rayon théorique de la primitive.
    let diam=0;for(let i=0;i<n;i++)for(let j=0;j<i;j++)diam=Math.max(diam,Math.hypot(p[i][0]-p[j][0],p[i][2]-p[j][2]));
    const scale=d/diam;
    for(const v of p){v[0]*=scale;v[2]*=scale;}
    return {p,f,rayon:Math.max(...p.map(v=>Math.hypot(v[0],v[2])))};
  }
  function sol(piece,s,loin){
    const nx=loin?4:12,nz=loin?1:5,r=rng(s),p=[],f=[],m=(nx+1)*(nz+1),ix=(i,j)=>j*(nx+1)+i;
    const grille=[];
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const bord=i===0||i===nx||j===0||j===nz;
      const x=-1+2*i/nx+(bord?0:(r()-.5)*.58/nx),z=-.3+.6*j/nz+(bord?0:(r()-.5)*.18/nz);
      grille.push([x,bord?.00035:.0006+.00165*r(),z]);
    }
    for(let couche=0;couche<2;couche++)for(const [x,y,z] of grille)p.push([x,couche?y:0,z]);
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const a=ix(i,j),b=ix(i+1,j),c=ix(i+1,j+1),d=ix(i,j+1);
      f.push([a,b,c],[a,c,d],[a+m,c+m,b+m],[a+m,d+m,c+m]);
    }
    const bord=[];for(let i=0;i<nx;i++)bord.push(ix(i,0));for(let j=0;j<nz;j++)bord.push(ix(nx,j));
    for(let i=nx;i>0;i--)bord.push(ix(i,nz));for(let j=nz;j>0;j--)bord.push(ix(0,j));
    for(let i=0;i<bord.length;i++){const a=bord[i],b=bord[(i+1)%bord.length];f.push([a,a+m,b],[b,a+m,b+m]);}
    mesh(piece,p,f,true);
  }
  B.poste[NOM]={placement:{recul:[0,.08],pas:2,souplesse:0,rayon:Math.hypot(1,.3),raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},s=seed(o.graine),loin=o.niveau===1;
      const make=(suffix,mat,couleur)=>({nom:'poste-'+NOM+'-'+suffix,tri:[],mat,couleur:couleur.slice(),groupe:NOM});
      const terrain=make('terre',7,[.068,.056,.047]),pierres=PALETTE.map((c,i)=>make('pierre-'+i,23,c));
      sol(terrain,s^0x2a88f15,loin);
      const r=rng(s^0x572341),positions=[],phase=r()*TAU;
      for(let i=0;i<260;i++){
        const g=(s^Math.imul(i+1,0x9e3779b1))>>>0;
        const d=.010+.030*Math.pow(r(),.82),n=4+(i%4===0?0:i%4===1?2:1),forme=caillou(g,n,d),m=forme.rayon+.0005;
        let x,z,ok=false;
        // Distribution continue, poches et lisière plus dense, sans cailloux superposés.
        for(let essai=0;essai<2048&&!ok;essai++){
          x=(2-2*m)*(r()-.5);z=(.6-2*m)*(r()-.5);
          const dens=.52+.22*Math.cos(11*x+phase+5*z)+.14*Math.sin(24*z-3*x)+.12*(1-z/.3);
          ok=r()<dens&&positions.every(q=>Math.hypot(x-q.x,z-q.z)>.80*(forme.rayon+q.forme.rayon));
        }
        if(!ok){ // Repli déterministe : grille très fine, sans quitter les cotes.
          recherche:for(let a=-1+m;a<=1-m;a+=.025)for(let b=-.3+m;b<=.3-m;b+=.025){
            if(positions.every(q=>Math.hypot(a-q.x,b-q.z)>.80*(forme.rayon+q.forme.rayon))){x=a;z=b;break recherche;}
          }
        }
        const teinte=r(),couleur=teinte<.33?0:teinte<.83?1:2;
        positions.push({x,z,g,d,n,forme,couleur});
      }
      // LOD spatial : conserver les mêmes volumes et positions, sans gonfler les pierres.
      let selection=positions;
      if(loin){
        const zones=new Map();
        for(const q of positions){const cle=Math.min(7,Math.floor((q.x+1)*4))+8*Math.min(3,Math.floor((q.z+.3)*20/3));if(!zones.has(cle)||zones.get(cle).d<q.d)zones.set(cle,q);}
        selection=[];let budget=450-terrain.tri.length;
        for(const q of [...zones.values(),...positions.slice().sort((a,b)=>b.d-a.d)])if(!selection.includes(q)&&q.forme.f.length<=budget){selection.push(q);budget-=q.forme.f.length;}
      }
      for(const q of selection){
        const forme=q.forme;
        const p=forme.p.map(v=>[v[0]+q.x,v[1],v[2]+q.z]);
        mesh(pierres[q.couleur],p,forme.f);
      }
      return [terrain,...pierres.filter(p=>p.tri.length)];
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
