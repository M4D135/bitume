(function(B){'use strict';B.poste=B.poste||{};
  // Volant de course ancien, face pilote vers -x, diamètre 300 mm, y=0 au bas.
  const NOM='volant-trois-branches-b', T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 401;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Lissage angulaire par îlot : les deux faces usinées restent planes,
  // les biseaux et les parois des perçages gardent leur propre éclairage.
  function mesh(piece,p,f){
    const normals=new Map(), faces=[];
    for(const [a,b,c,g=0] of f){
      const ids=[a,b,c], n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      faces.push(n);
      for(let j=0;j<3;j++){
        const i=ids[j], u=sub(p[ids[(j+1)%3]],p[i]), v=sub(p[ids[(j+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)), key=g+':'+i;
        normals.set(key,add(normals.get(key)||[0,0,0],mul(n,w)));
      }
    }
    for(const [key,n] of normals)normals.set(key,unit(n));
    f.forEach(([a,b,c,g=0],i)=>{const n=faces[i];const ns=[a,b,c].map(k=>{const v=normals.get(g+':'+k);return dot(v,n)>1e-6?v:n;});piece.tri.push([p[a],p[b],p[c],...ns]);});
  }
  function torus(piece,n,m,point){
    const p=[],f=[],idx=(i,j)=>(i%n)*m+j%m;
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)p.push(point(T*i/n,T*j/m));
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)f.push([idx(i,j),idx(i+1,j),idx(i+1,j+1)],[idx(i,j),idx(i+1,j+1),idx(i,j+1)]);
    mesh(piece,p,f);
  }
  // Profil de révolution, arrière (+x) vers pilote (-x), axe x.
  // Les extrémités de rayon zéro sont de vrais pôles, sans triangles nuls.
  function lathe(piece,n,y,z,profil,phase=0){
    const p=[],f=[],rings=[];
    for(const [x,r] of profil){const l=[];if(!r){l.push(p.length);p.push([x,y,z]);}else for(let i=0;i<n;i++){const a=T*i/n+phase;l.push(p.length);p.push([x,y+r*Math.cos(a),z+r*Math.sin(a)]);}rings.push(l);}
    for(let k=0;k<rings.length-1;k++){
      const a=rings[k],b=rings[k+1],g=profil[k][2]||0;
      for(let i=0;i<n;i++){const j=(i+1)%n;if(a.length===1)f.push([a[0],b[i],b[j],g]);else if(b.length===1)f.push([a[i],b[0],a[j],g]);else f.push([a[i],b[i],b[j],g],[a[i],b[j],a[j],g]);}
    }
    mesh(piece,p,f);
  }
  // Fil en volume : extrémités effilées rentrant dans le cuir.
  function stitch(piece,a,b,c,r){
    const w=unit(sub(c,a)),u=unit(cross(w,Math.abs(w[0])<.9?[1,0,0]:[0,1,0])),v=cross(w,u);
    const p=[a,c],f=[];
    for(let j=0;j<4;j++){const t=T*j/4;p.push(add(b,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}
    for(let j=0;j<4;j++){const i=2+j,k=2+(j+1)%4;f.push([0,k,i],[1,i,k]);}
    mesh(piece,p,f);
  }
  const cross2=(a,b)=>a[0]*b[1]-a[1]*b[0];
  function ray(poly,a){
    const d=[Math.cos(a),Math.sin(a)];let dist=Infinity;
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length],e=[q[0]-p[0],q[1]-p[1]],den=cross2(d,e);
      if(Math.abs(den)<1e-12)continue;
      const t=cross2(p,e)/den,u=cross2(p,d)/den;
      if(t>0&&u>=-1e-8&&u<=1+1e-8)dist=Math.min(dist,t);
    }
    return [d[0]*dist,d[1]*dist];
  }
  // Un vrai anneau trapézoïdal extrudé, et non un disque noir sur une plaque.
  // Le trou reste traversant, y compris au niveau 1.
  function spoke(piece,angle,lower,far,r){
    const hole=.052+(r()-.5)*.003, width=lower?.83:1, h=(lower?.0056:.0064)*(1+(r()-.5)*.10);
    const skew=(r()-.5)*.0022, root=.021-hole, tip=.139-hole, mid=.077-hole;
    const poly=[[root,-.014*width],[root+.005,-.019*width],[mid,-.0168*width+skew*.25],[tip-.010,-.011*width+skew],[tip,-.0075*width+skew],[tip,.0075*width+skew],[tip-.010,.011*width+skew],[mid,.0162*width+skew*.4],[root+.005,.019*width],[root,.014*width]];
    const angles=far?[Math.PI/2,3*Math.PI/2]:Array.from({length:16},(_,i)=>T*(i+.22)/16);
    for(const v of poly){let t=Math.atan2(v[1],v[0]);if(t<0)t+=T;angles.push(t);}
    angles.sort((a,b)=>a-b);const aa=angles.filter((a,i)=>!i||a-angles[i-1]>1e-5), n=aa.length;
    const p=[],f=[],outer=aa.map(a=>ray(poly,a));
    // [relief axial, bord externe ?, facteur de retrait, groupe de normales]
    const layers=far?[[.003,1,1,1],[-.004,1,1,2],[-.004,0,1,3],[.003,0,1,4]]:
      [[.003,1,.982,1],[.002,1,1,1],[-.003,1,1,1],[-.004,1,.982,2],[-.004,0,1.14,3],[-.0031,0,1,3],[.0021,0,1,3],[.003,0,1.14,4]];
    for(const [x,ext,s] of layers)for(let i=0;i<n;i++){
      const a=aa[i],u=hole+(ext?outer[i][0]*s:h*s*Math.cos(a)),v=ext?outer[i][1]*s:h*s*Math.sin(a);
      const dish=.003+.005*(u-.075)/.10;
      p.push([x+dish,.15+u*Math.cos(angle)-v*Math.sin(angle),u*Math.sin(angle)+v*Math.cos(angle)]);
    }
    for(let k=0;k<layers.length;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,l=(k+1)%layers.length,a=k*n+i,b=k*n+j,c=l*n+i,d=l*n+j,g=layers[k][3];f.push([a,c,d,g],[a,d,b,g]);
    }
    mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.30,souplesse:0,rayon:.15,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},far=o.niveau===1,r=rng(seed(o.graine));
    const pieces=[],part=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const leather=part('cuir',28,[.025,.023,.021]), phase=T*r(), phase2=T*r();
    const radial=a=>.00082*Math.sin(a)**2*(Math.sin(3*a+phase)+.35*Math.sin(7*a+phase2));
    const thickness=a=>.013+.00048*Math.sin(a)**2*Math.sin(2*a+phase2);
    const center=a=>.0013*Math.sin(a+phase)+.0005*Math.sin(3*a+phase2);
    function surface(a,b,lift=0){const t=thickness(a),R=.15-t+radial(a)+(t+lift)*Math.cos(b),x=center(a)+(.0125+.0004*Math.sin(a+phase2)+lift)*Math.sin(b);return [x,.15+R*Math.cos(a),R*Math.sin(a)];}
    torus(leather,far?28:88,far?7:12,surface);
    if(!far){
      const seam=part('joint-cuir',28,[.016,.014,.013]), thread=part('couture',29.125,[.093,.071,.052]);
      const seamAngle=a=>4.10+.022*Math.sin(5*a+phase2)+.012*Math.sin(9*a+phase);
      // Petit bourrelet tangent à la face intérieure, volontairement ton sur ton.
      torus(seam,88,5,(a,b)=>{const beta=seamAngle(a),p=surface(a,beta,-.00004),rho=.00064;return [p[0]+rho*Math.sin(b),p[1]+rho*Math.cos(b)*Math.cos(a),p[2]+rho*Math.cos(b)*Math.sin(a)];});
      for(let i=0;i<54;i++){
        const a=T*(i+.35+.16*(r()-.5))/54,b=seamAngle(a),d=.18+.035*r(),da=.010+.006*r();
        stitch(thread,surface(a-da,b-d,-.00022),surface(a,b,.00062),surface(a+da,b+d,-.00022),.00030+.000055*r());
      }
    }
    const alu=part('branches-percees',1.125,[.31,.28,.25]);
    spoke(alu,1.44+.022*(r()-.5),false,far,r);
    spoke(alu,4.85+.023*(r()-.5),false,far,r);
    spoke(alu,Math.PI+.035*(r()-.5),true,far,r);
    const hub=part('flasque',1.125,[.205,.185,.165]);
    lathe(hub,far?12:36,.15,0,far?[[.020,0,1],[.009,.0335,2],[-.012,.035,3],[-.012,0]]:
      [[.020,0,1],[.020,.020,2],[.016,.030,2],[.008,.034,2],[-.009,.035,2],[-.012,.0325,3],[-.012,0]]);
    const dome=part('moyeu-bombe',1.125,[.32,.29,.26]);
    lathe(dome,far?16:36,.15,0,far?[[ -.011,0,1],[-.011,.025,2],[-.0165,.024,2],[-.020,.016,2],[-.021,0]]:
      [[-.011,0,1],[-.011,.0258,2],[-.0135,.0258,2],[-.016,.0244,2],[-.0185,.0215,2],[-.020,.016,2],[-.0208,.009,2],[-.021,0]]);
    const screws=part('six-vis',1.25,[.29,.27,.25]);
    for(let i=0;i<6;i++){
      const a=.06+i*T/6+.018*(r()-.5),rr=.0295+.00035*(r()-.5),y=.15+rr*Math.cos(a),z=rr*Math.sin(a),s=.00275+.00015*r(),rot=T*r();
      lathe(screws,6,y,z,far?[[-.0118,0,1],[-.0138,s,2],[-.0152,0]]:
        [[-.0118,0,1],[-.0118,s,2],[-.0145,s*.96,3],[-.0152,s*.70,4],[-.0152,s*.36,5],[-.0139,s*.29,6],[-.0139,0]],rot);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
