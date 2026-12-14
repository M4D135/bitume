(function(B){'use strict';B.poste=B.poste||{};
  const NOM='arceau-cockpit-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function rng(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  function frame(t){
    const ref=Math.abs(t[0])<.9?[1,0,0]:[0,0,1];
    const u=unit(sub(ref,mul(t,dot(ref,t))));return [u,cross(t,u)];
  }
  function tri(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  function flat(p,a,b,c){const n=unit(cross(sub(b,a),sub(c,a)));tri(p,a,b,c,n,n,n);}
  function sweep(p,centres,tangents,n,radius){
    const q=[],ns=[];
    centres.forEach((c,k)=>{const [u,v]=frame(tangents[k]),r=Array.isArray(radius)?radius[k]:radius;
      q[k]=[];ns[k]=[];for(let j=0;j<n;j++){const a=j*TAU/n,d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));ns[k].push(d);q[k].push(add(c,mul(d,r)));}
    });
    for(let k=0;k<q.length-1;k++)for(let j=0;j<n;j++){
      const l=(j+1)%n,a=q[k][j],b=q[k][l],c=q[k+1][l],d=q[k+1][j];
      const na=ns[k][j],nb=ns[k][l],nc=ns[k+1][l],nd=ns[k+1][j];
      tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);
    }
    const end=q.length-1;
    for(let j=0;j<n;j++){const l=(j+1)%n,na=mul(tangents[0],-1),nb=tangents[end];
      tri(p,centres[0],q[0][l],q[0][j],na,na,na);tri(p,centres[end],q[end][j],q[end][l],nb,nb,nb);
    }
  }
  function cyl(p,a,b,n,r){const t=unit(sub(b,a));sweep(p,[a,b],[t,t],n,r);}
  // Prismes chanfreinés : normales planes des faces usinées, raccords fermés.
  function plate(p,x,z,dx,dz,loin){
    const cut=loin?0:.006, h=.007, bevel=loin?0:.0015;
    const outline=(a,b,c)=>c?[[a-c,b],[a,b-c],[a,-b+c],[a-c,-b],[-a+c,-b],[-a,-b+c],[-a,b-c],[-a+c,b]]:[[a,b],[a,-b],[-a,-b],[-a,b]];
    const rings=(loin?[[0,0],[h,0]]:[[0,0],[h-bevel,0],[h,bevel]]).map(([y,d])=>outline(dx/2-d,dz/2-d,Math.max(0,cut-d)).map(([a,b])=>[x+a,y,z+b]));
    const n=rings[0].length,last=rings.length-1;
    for(let k=0;k<last;k++)for(let i=0;i<n;i++){const j=(i+1)%n;flat(p,rings[k][i],rings[k][j],rings[k+1][j]);flat(p,rings[k][i],rings[k+1][j],rings[k+1][i]);}
    for(let i=1;i<n-1;i++){flat(p,rings[0][0],rings[0][i+1],rings[0][i]);flat(p,rings[last][0],rings[last][i],rings[last][i+1]);}
  }
  function tete(p,a,b,loin,angle){
    const n=loin?4:6,r=loin?.008:.0077, rings=(loin?[[a[1],r],[b[1],r]]:[[a[1],r],[b[1]-.0014,r],[b[1],r*.79]]).map(([y,rr])=>Array.from({length:n},(_,i)=>{const v=-i*TAU/n+angle;return [a[0]+rr*Math.cos(v),y,a[2]+rr*Math.sin(v)];}));
    const last=rings.length-1;
    for(let k=0;k<last;k++)for(let i=0;i<n;i++){const j=(i+1)%n;flat(p,rings[k][i],rings[k][j],rings[k+1][j]);flat(p,rings[k][i],rings[k+1][j],rings[k+1][i]);}
    for(let i=1;i<n-1;i++){flat(p,rings[0][0],rings[0][i+1],rings[0][i]);flat(p,rings[last][0],rings[last][i],rings[last][i+1]);}
  }
  // Cordon annulaire, petites ondulations des passes de soudure TIG.
  function weld(p,c,t,r,n,rand){
    const [u,v]=frame(t),q=[],ns=[],m=4;
    for(let i=0;i<n;i++){const a=i*TAU/n,d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),w=.00165+.00040*rand();q[i]=[];ns[i]=[];
      for(let j=0;j<m;j++){const b=j*TAU/m,normal=add(mul(d,Math.cos(b)),mul(t,Math.sin(b)));ns[i].push(normal);q[i].push(add(add(c,mul(d,r)),mul(normal,w)));}
    }
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const k=(i+1)%n,l=(j+1)%m;
      tri(p,q[i][j],q[k][j],q[k][l],ns[i][j],ns[k][j],ns[k][l]);tri(p,q[i][j],q[k][l],q[i][l],ns[i][j],ns[k][l],ns[i][l]);}
  }
  // Rayures sur la surface triangulée réelle, pas sur un cylindre idéal.
  function trace(p,face,len,w,rand,bas){
    const [a,b,c]=face,d=unit(cross(sub(b,a),sub(c,a)));
    const edges=[sub(b,a),sub(c,b),sub(a,c)].sort((u,v)=>dot(v,v)-dot(u,u));
    const t=unit(edges[0]),side=cross(t,d),k=bas?.055+.035*rand():.25+.2*rand();
    const centre=add(add(mul(a,(1-k)*.5),mul(b,(1-k)*.5)),mul(c,k));
    const points=[add(centre,mul(t,-len/2)),add(centre,mul(t,len/2)),add(centre,mul(side,w)),add(centre,mul(side,-w)),add(centre,mul(d,.00014)),add(centre,mul(d,-.00015))];
    for(const i of [4,5])for(const [a,b] of [[0,2],[2,1],[1,3],[3,0]]){let aa=a,bb=b;const n=cross(sub(points[aa],points[i]),sub(points[bb],points[i]));if(dot(n,sub(points[i],centre))<0)[aa,bb]=[bb,aa];flat(p,points[i],points[aa],points[bb]);}
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.55,souplesse:0,rayon:.34,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,rand=rng(o.graine),pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const chrome=piece('tube-chrome',1.25,[.64,.63,.61]),renfort=piece('jambes-force',1.25,[.46,.45,.43]);
    const plat=piece('platines',1.125,[.28,.27,.25]),boulon=piece('boulons',1.125,[.40,.39,.36]);
    const rondelle=loin?null:piece('rondelles',1.125,[.24,.23,.21]),soudure=loin?null:piece('soudures',1.125,[.32,.30,.28]);
    const usure=loin?null:piece('micro-rayures',1.125,[.43,.42,.40]),poussiere=loin?null:piece('poussiere',18.125,[.18,.145,.105]);
    const x=y=>.045-.07*y, y0=.010, z0=.190, theta=1.33, ry=.115,rz=.120,cy=.285;
    const arc=a=>[x(cy+ry*Math.cos(a)),cy+ry*Math.cos(a),rz*Math.sin(a)];
    const tan=a=>unit([.07*ry*Math.sin(a),-ry*Math.sin(a),rz*Math.cos(a)]);
    const foot=s=>[x(y0),y0,s*z0],c0=arc(-theta),c1=arc(theta);
    const t0=unit(sub(c0,foot(-1))),t1=unit(sub(foot(1),c1));
    const c=[foot(-1)],t=[t0],steps=loin?6:20;
    for(let i=0;i<=steps;i++){const a=-theta+2*theta*i/steps;c.push(arc(a));t.push(tan(a));}
    c.push(foot(1));t.push(t1);
    sweep(chrome,c,t,loin?8:16,.020);
    for(const s of [-1,1]){
      const f=foot(s),top=mix(f,arc(s*theta),.79),rear=[-.245,.013,s*.153],bt=unit(sub(top,rear));
      cyl(renfort,rear,top,loin?6:12,.014);
      plate(plat,f[0],f[2],.085,.064,loin);plate(plat,rear[0],rear[2],.084,.055,loin);
      for(const q of [f,rear])for(const dx of [-.028,.028]){
        const a=[q[0]+dx,.007,q[2]],b=[a[0],.0145,a[2]];
        if(loin){tete(boulon,a,b,true,Math.PI/6+.18*(rand()-.5)); }
        else{cyl(rondelle,a,[a[0],.009,a[2]],8,.010);tete(boulon,[a[0],.009,a[2]],b,false,Math.PI/6+.18*(rand()-.5));}
      }
      if(!loin){
        const mt=s<0?t0:mul(t1,-1);
        weld(soudure,add(f,mul(mt,.004)),mt,.0204,12,rand);
        weld(soudure,add(rear,mul(bt,.004)),bt,.0145,12,rand);
        weld(soudure,add(top,mul(bt,-.023)),bt,.0145,12,rand);
        const seg=s<0?0:steps+1;
        for(let i=0;i<6;i++){
          const j=Math.floor(rand()*16),f=chrome.tri[seg*32+j*2+(s>0?1:0)];
          trace(usure,f,.004+.010*rand(),.00018+.00022*rand(),rand,false);
        }
        for(let i=0;i<5;i++){
          const j=Math.floor(rand()*16),f=chrome.tri[seg*32+j*2+(s>0?1:0)];
          // Pour le pied droit, inverser le triangle pour placer la trace près du sol.
          trace(poussiere,s<0?f:[f[1],f[2],f[0]],.002+.004*rand(),.00035+.00045*rand(),rand,true);
        }
      }
    }
    if(!loin)for(let i=0;i<8;i++){
      const seg=2+Math.floor(rand()*(steps-2)),j=Math.floor(rand()*16);
      trace(usure,chrome.tri[seg*32+j*2],.002+.004*rand(),.00012+.00016*rand(),rand,false);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
