(function(B){'use strict';B.poste=B.poste||{};
  const NOM='compte-tours-e', TAU=2*Math.PI, R=.055;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const pos=(x,r,a)=>[x,R+r*Math.cos(a),r*Math.sin(a)];
  const normale=(n,a)=>[n[0],n[1]*Math.cos(a),n[1]*Math.sin(a)];
  function triangle(p,a,b,c,na,nb,nc){
    if(dot(cross(sub(b,a),sub(c,a)),na)<0)p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  // Profil axial orienté de l'arrière vers la face visible (-x).
  // Les normales de chaque tronçon sont analytiques, les arêtes dures explicites.
  function tour(p,profil,n,ferme,lisse){
    const m=profil.length,k=ferme?m:m-1;
    const ns=Array.from({length:k},(_,i)=>{const a=profil[i],b=profil[(i+1)%m];return unit([b[1]-a[1],a[0]-b[0]]);});
    const anneaux=profil.map(([x,r])=>Array.from({length:n},(_,i)=>pos(x,r,i*TAU/n)));
    function bord(i,j){
      if(!lisse||profil[j][1]===0||(!ferme&&(j===0||j===m-1)))return ns[i];
      const a=ns[(j-1+k)%k],b=ns[j%k];
      return dot(a,b)>.36?unit([a[0]+b[0],a[1]+b[1]]):ns[i];
    }
    for(let i=0;i<k;i++){
      const j=(i+1)%m,A=anneaux[i],C=anneaux[j],u=bord(i,i),v=bord(i,j);
      for(let s=0;s<n;s++){
        const t=(s+1)%n,a=s*TAU/n,b=t*TAU/n;
        const na=profil[i][1]===0?[Math.sign(u[0]),0,0]:normale(u,a),nb=normale(u,b);
        const nc=profil[j][1]===0?[Math.sign(v[0]),0,0]:normale(v,a),nd=normale(v,b);
        if(profil[i][1]>0)triangle(p,A[s],A[t],C[t],na,nb,profil[j][1]===0?nc:nd);
        if(profil[j][1]>0)triangle(p,A[s],C[t],C[s],na,nd,nc);
      }
    }
  }
  // Prismes très minces, 12 triangles; au LOD les traits sont des tétraèdres.
  function volume(p,points,faces){
    const c=points.reduce((s,a)=>s.map((v,i)=>v+a[i]/points.length),[0,0,0]);
    for(const f of faces){const [a,b,d]=f.map(i=>points[i]);let n=unit(cross(sub(b,a),sub(d,a)));if(dot(n,sub(a,c))<0)n=n.map(v=>-v);triangle(p,a,b,d,n,n,n);}
  }
  function trait(p,a,r0,r1,largeur,loin){
    const pt=(x,r,t)=>[x,R+r*Math.cos(a)-t*Math.sin(a),r*Math.sin(a)+t*Math.cos(a)];
    const b=.00055,h=-.00078;
    if(loin){volume(p,[pt(b,r0,-largeur/2),pt(b,r0,largeur/2),pt(b,r1,0),pt(h,r0+.55*(r1-r0),0)],[[0,1,2],[0,3,1],[1,3,2],[2,3,0]]);return;}
    const pts=[pt(b,r0,-largeur/2),pt(b,r1,-largeur/2),pt(b,r1,largeur/2),pt(b,r0,largeur/2),pt(h,r0,-largeur/2),pt(h,r1,-largeur/2),pt(h,r1,largeur/2),pt(h,r0,largeur/2)];
    volume(p,pts,[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]]);
  }
  function hachage(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  B.poste[NOM]={placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.055,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,n=loin?16:48,pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const corps=piece('fond',7,[.005,.0045,.004]);
    tour(corps,loin?[[.018,0],[.0005,.052],[0,0]]:[[.018,0],[.018,.052],[.0005,.052],[0,0]],n,false,false);
    const chrome=piece('lunette',1.25,[.40,.38,.35]);
    tour(chrome,loin?[[.002,.0524],[.001,.055],[-.004,.054]]:[[.003,.0518],[.004,.054],[.001,.055],[-.0024,.055],[-.0041,.0541],[-.004,.0527],[-.0028,.0518]],n,true,true);
    const forts=piece('traits-majeurs',18.125,[.48,.37,.25]),fins=piece('traits-mineurs',18.125,[.36,.29,.21]);
    for(let i=0;i<50;i++){const grand=i%5===0||i===49,a=(-135+270*i/49)*Math.PI/180;trait(grand?forts:fins,a,grand?.041:.046,.050,grand?.00105:loin?.00083:.00062,loin);}
    const orange=piece('aiguille',17,[.65,.085,.008]);
    let h=hachage(o.graine);h=Math.imul(h^(h>>>16),0x45d9f3b);h=(h^(h>>>16))>>>0;
    const a=(-132+18*((h/4294967295+.5)%1))*Math.PI/180;
    const pt=(x,r,t)=>[x,R+r*Math.cos(a)-t*Math.sin(a),r*Math.sin(a)+t*Math.cos(a)];
    if(loin)volume(orange,[pt(-.001,-.009,-.002),pt(-.001,-.009,.002),pt(-.001,.042,0),pt(-.003,.004,0)],[[0,1,2],[0,3,1],[1,3,2],[2,3,0]]);
    else volume(orange,[pt(-.001,-.009,-.002),pt(-.001,-.009,.002),pt(-.001,.044,0),pt(-.003,-.009,-.0017),pt(-.003,-.009,.0017),pt(-.0022,.044,0)],[[0,1,2],[3,5,4],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]]);
    const moyeu=piece('moyeu',1.125,[.065,.058,.049]);
    tour(moyeu,loin?[[.0002,0],[-.0025,.0034],[-.004,0]]:[[.0002,0],[.0002,.0034],[-.003,.0034],[-.004,.0026],[-.004,0]],loin?4:20,false,true);
    // La pièce optique est isolée : matériau 1.25 autorisé, à affecter à une
    // passe transparente par l'intégrateur (le contrat RGB ne contient pas alpha).
    const verre=piece('verre',1.25,[.82,.85,.86]);
    tour(verre,loin?[[-.009,0],[-.0046,.052],[-.010,0]]:[[-.009,0],[-.0081,.025],[-.0046,.052],[-.0053,.052],[-.009,.025],[-.010,0]],n,false,true);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
