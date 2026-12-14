(function(B){'use strict';B.poste=B.poste||{};
  // Saute-vent de monoplace : x avant, y haut, z droite. Cotes en metres.
  const NOM='pare-brise-fume-c', PI=Math.PI, TAU=2*PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 486;
  }
  function random(g){return ()=>{g=(g+0x6d2b79f5)>>>0;let t=Math.imul(g^(g>>>15),1|g);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Les groupes de lissage separent les bouts coupes et les creux des vis.
  function mesh(piece,p,faces){
    const n=new Map(), normals=[];
    for(const [a,b,c,g] of faces){
      const f=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));normals.push(f);
      if(g===0)continue;
      const ids=[a,b,c];
      for(let j=0;j<3;j++){
        const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        const k=g+':'+i,w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        n.set(k,add(n.get(k)||[0,0,0],mul(f,w)));
      }
    }
    faces.forEach(([a,b,c,g],j)=>{
      const f=normals[j],ids=[a,b,c];
      piece.tri.push([...ids.map(i=>p[i]),...ids.map(i=>{
        if(!g)return f;
        const v=unit(n.get(g+':'+i));return dot(v,f)>1e-7?v:f;
      })]);
    });
  }
  const quad=(f,a,b,c,d,g)=>f.push([a,b,c,g],[a,c,d,g]);
  // Demi-ellipse enveloppante. La peau s'incline vers le pilote en haut.
  function repere(t){
    const c=Math.cos(t),s=Math.sin(t),n=unit([.268*c,0,.22*s]);
    return {p:[.22*c-.10,0,.268*s],n,H:.029+.111*c*c*(3-2*c),lean:.052*(.12+.88*c)};
  }
  function point(r,y,d){return add(add(r.p,[0,y,0]),mul(r.n,d-r.lean*(y-.006)/(r.H-.006)));}
  // Profil ferme : ame mince, epaulement progressif puis jonc de 8 mm.
  function profil(r,loin){
    const H=r.H,b=.006;
    const pos=loin?[[.0018,b+.003],[.004,H-.003]]:
      [[.0011,b+.0008],[.0018,b+.003],[.0018,b+(H-b)*.50],[.0024,H-.010],[.004,H-.004],[.0029,H-.0011]];
    return [[0,b],...pos,[0,H],...pos.slice().reverse().map(([d,y])=>[-d,y])];
  }
  // Sections convexes par bandes, meme lorsque le jonc est plus large que l'ame.
  function sweep(piece,N,K,section){
    const p=[],f=[];
    for(let i=0;i<=N;i++)p.push(...section(-PI/2+PI*i/N));
    for(let i=0;i<N;i++)for(let j=0;j<K;j++){
      const a=i*K+j,b=i*K+(j+1)%K;quad(f,a,b,b+K,a+K,1);
    }
    const m=K/2;
    for(const [base,flip] of [[0,true],[N*K,false]]){
      const cap=(a,b,c)=>f.push(flip?[base+a,base+c,base+b,0]:[base+a,base+b,base+c,0]);
      cap(0,1,K-1);
      for(let j=1;j<m-1;j++){cap(j,j+1,K-j-1);cap(j,K-j-1,K-j);}
      cap(m-1,m,m+1);
    }
    mesh(piece,p,f);
  }
  function vis(piece,r,angle,loin){
    const y=.020,axis=unit(add(r.n,[0,r.lean/(r.H-.006),0]));
    const a=unit(cross([0,1,0],axis)),b=cross(axis,a);
    const u=add(mul(a,Math.cos(angle)),mul(b,Math.sin(angle))),v=cross(axis,u);
    const centre=point(r,y,.0013),p=[],f=[];
    const coord=(x,y,z)=>add(add(centre,mul(u,x)),add(mul(v,y),mul(axis,z)));
    const s=.15,c=Math.sqrt(1-s*s),R=.0046;
    const contour=loin?Array.from({length:6},(_,i)=>[Math.cos(i*TAU/6),Math.sin(i*TAU/6)]):
      [[c,s],[.70710678,.70710678],[0,1],[-.70710678,.70710678],[-c,s],[-c,-s],[-.70710678,-.70710678],[0,-1],[.70710678,-.70710678],[c,-s]];
    const k=contour.length,rings=loin?[[.82,-.0006],[1,.0017]]:[[.82,-.0006],[1,.0005],[.86,.0021]];
    for(const [scale,z] of rings)for(const [x,y] of contour)p.push(coord(R*scale*x,R*scale*y,z));
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<k;j++){
      const a=i*k+j,b=i*k+(j+1)%k;quad(f,a,b,b+k,a+k,1);
    }
    for(let j=1;j<k-1;j++)f.push([0,j+1,j,0]);
    const t=(rings.length-1)*k;
    if(loin){for(let j=1;j<k-1;j++)f.push([t,t+j,t+j+1,0]);}
    else{
      // Une vraie fente creuse, sans decalque ni traits peints.
      for(let j=1;j<4;j++)f.push([t,t+j,t+j+1,0]);
      for(let j=6;j<9;j++)f.push([t+5,t+j,t+j+1,0]);
      const q=p.length,rr=.86*R;
      for(const [x,y] of [[.78,s],[-.78,s],[-.78,-s],[.78,-s]])p.push(coord(rr*x,rr*y,.00065));
      const e=[t,t+4,t+5,t+9];
      for(let j=0;j<4;j++)quad(f,e[j],e[(j+1)%4],q+(j+1)%4,q+j,0);
      quad(f,q,q+1,q+2,q+3,0);
    }
    mesh(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.55,souplesse:0,rayon:.29,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=random(seed(o.graine));
      const make=(nom,mat,couleur)=>({nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM});
      // Le contrat poste ne fournit pas d'alpha : la laque simule les reflets fumes.
      const ecran=make('ecran',16,[.087,.076,.061]),joint=make('joint',7.25,[.021,.023,.025]),visserie=make('vis',1.125,[.22,.20,.18]);
      const N=loin?8:36;
      sweep(ecran,N,loin?6:14,t=>{const r=repere(t);return profil(r,loin).map(([d,y])=>point(r,y,d));});
      const K=loin?6:8;
      sweep(joint,N,K,t=>{const r=repere(t);return Array.from({length:K},(_,j)=>{
        const section=loin?[[0,0],[.0053,.0005],[.007,.006],[0,.013],[-.007,.006],[-.0053,.0005]]:
          [[0,0],[.0053,.0005],[.007,.0035],[.0065,.0105],[0,.013],[-.0065,.0105],[-.007,.0035],[-.0053,.0005]];
        const [d,y]=section[j];return add(r.p,add([0,y,0],mul(r.n,d)));
      });});
      for(let i=0;i<7;i++)vis(visserie,repere((i-3)*.455),r()*PI,loin);
      return [ecran,joint,visserie];
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
