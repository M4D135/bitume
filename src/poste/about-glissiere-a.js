(function(B){'use strict';B.poste=B.poste||{};
  const NOM='about-glissiere-a';
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const lerp=(a,b,t)=>a+(b-a)*t;
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(g){let s=seed(g);return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par angle de coin, avec conservation des plis francs de la tôle.
  function mesh(piece,p,f){
    const adjacent=p.map(()=>[]),fn=f.map((t,i)=>{
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      t.forEach((j,k)=>{const a=sub(p[t[(k+1)%3]],p[j]),b=sub(p[t[(k+2)%3]],p[j]);adjacent[j].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);});return n;});
    f.forEach((t,i)=>{const ns=t.map(j=>{let n=[0,0,0];for(const [k,a] of adjacent[j])if(dot(fn[i],fn[k])>.45)n=add(n,mul(fn[k],a));n=unit(n);return dot(n,fn[i])>.08?n:fn[i];});piece.tri.push([...t.map(j=>p[j]),...ns]);});
  }
  const quad=(f,a,b,c,d)=>f.push([a,b,c],[a,c,d]);
  // Profil W : deux bourrelets saillants vers la chaussée (z négatif),
  // gorge centrale et ourlets adoucis. Coordonnées (hauteur relative, profondeur m).
  const detail=[[0,.022],[.035,.013],[.12,-.025],[.23,-.047],[.32,-.047],[.41,-.022],[.48,.014],[.52,.014],[.59,-.022],[.68,-.047],[.77,-.047],[.88,-.025],[.965,.013],[1,.022]];
  const simple=[[0,.022],[.23,-.047],[.32,-.047],[.50,.014],[.68,-.047],[.77,-.047],[1,.022]];
  function chemin(x,phase){
    const t=Math.max(0,Math.min(1,(x+2)/3.78));
    const s=t*t*(3-2*t), h=lerp(.316,.112,Math.pow(t,3));
    return {x,y:.444*(1-s),z:.007*Math.sin(Math.PI*t)*Math.sin(t*7+phase),h,d:lerp(1,.70,t*t)};
  }
  // Le dernier décimètre se retourne vers l'accotement ; la tranche n'est
  // jamais exposée en pointe. Le bord inférieur de l'about touche y=0.
  function nez(a){return {x:1.78+.135*Math.sin(a),y:0,z:.135*(1-Math.cos(a)),h:.112,d:.70,a};}
  function point(c,u,z,offset=0){const a=c.a||0;return[c.x-Math.sin(a)*(z*c.d+offset),c.y+c.h*u,c.z+Math.cos(a)*(z*c.d+offset)];}
  function rail(piece,stations,profil,ep=.0034){
    const p=[],f=[],m=profil.length,k=2*m;
    for(const c of stations){for(const [u,z] of profil)p.push(point(c,u,z));for(let j=m-1;j>=0;j--){const [u,z]=profil[j];p.push(point(c,u,z,ep));}}
    for(let i=0;i<stations.length-1;i++)for(let j=0;j<k;j++){const a=i*k+j,b=i*k+(j+1)%k;quad(f,a,b,b+k,a+k);}
    const end=(stations.length-1)*k;
    for(let j=0;j<m-1;j++){quad(f,k-1-j,k-2-j,j+1,j);quad(f,end+j,end+j+1,end+k-2-j,end+k-1-j);}
    mesh(piece,p,f);
  }
  function box(piece,x0,x1,y0,y1,z0,z1){
    const p=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],f=[];
    for(const q of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])quad(f,...q);mesh(piece,p,f);
  }
  // Cylindre suivant z : rondelle puis tête bombée (anneaux chanfreinés).
  function rivet(piece,x,y,z,n,rings){
    const p=[],f=[];for(const [dz,r] of rings)for(let j=0;j<n;j++){const a=2*Math.PI*j/n;p.push([x+r*Math.cos(a),y+r*Math.sin(a),z+dz]);}
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;quad(f,a,b,b+n,a+n);}
    const end=(rings.length-1)*n;
    for(let j=1;j<n-1;j++){f.push([0,j+1,j],[end,end+j,end+j+1]);}mesh(piece,p,f);
  }
  function profondeur(profil,u){for(let j=1;j<profil.length;j++)if(u<=profil[j][0])return lerp(profil[j-1][1],profil[j][1],(u-profil[j-1][0])/(profil[j][0]-profil[j-1][0]));return profil[profil.length-1][1];}
  // Petites plaques minces fermées, conformées à la pente et au profil.
  function patch(piece,x0,x1,u0,u1,profil,phase,ecart,ep){
    const p=[],f=[];for(const d of [ecart,ecart+ep])for(const [x,u] of [[x0,u0],[x0,u1],[x1,u1],[x1,u0]])p.push(point(chemin(x,phase),u,profondeur(profil,u),d));
    for(const q of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]])quad(f,...q);mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[.55,1.1],pas:4,souplesse:0,rayon:2.1,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),phase=r()*2*Math.PI;
      const pieces=[],p=(nom,mat,couleur)=>{const v={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(v);return v;};
      const acier=p('lisse-galvanisee',1.125,[.34,.29,.25]),profil=loin?simple:detail;
      const stations=[],n=loin?5:20;
      for(let i=0;i<=n;i++)stations.push(chemin(lerp(-2,1.78,i/n),phase));
      for(let i=1;i<=(loin?4:10);i++)stations.push(nez(2.48*i/(loin?4:10)));
      rail(acier,stations,profil);
      const support=p('poteaux-et-entretoises',1.125,[.265,.23,.205]);
      for(const x of [-1.76,-.10,1.20]){
        const c=chemin(x,phase),haut=c.y+c.h*.72,z=c.z+.12;
        if(loin){box(support,x-.049,x+.049,0,haut,c.z+.008,z+.040);}
        else{
          box(support,x-.060,x+.060,0,haut,z-.046,z-.032);
          box(support,x-.060,x+.060,0,haut,z+.032,z+.046);
          box(support,x-.009,x+.009,0,haut-.002,z-.033,z+.033);
          box(support,x-.075,x+.075,Math.max(0,haut-.095),haut+.009,c.z+.008,z-.045);
        }
      }
      const fixation=p('fixations',1.125,[.225,.205,.18]);
      for(const x of [-1.76,-.10,1.20]){const c=chemin(x,phase),u=.50,z=point(c,u,profondeur(profil,u))[2],y=c.y+c.h*u;
        if(loin)rivet(fixation,x,y,z,4,[[-.010,.012],[.002,.015]]);
        else{rivet(fixation,x,y,z,10,[[-.004,.020],[.003,.020]]);rivet(fixation,x,y,z,10,[[-.018,.010],[-.012,.014],[-.004,.014]]);}
      }
      // Réflecteur ivoire discret sur la crête, sans lettrage. Fond noir mat.
      const fond=p('semelle-reflecteur',7.375,[.043,.038,.033]),ref=p('reflecteur',17,[.62,.55,.37]);
      patch(fond,-.88,-.54,.675,.765,profil,phase,-.005,.003);
      patch(ref,-.866,-.554,.689,.751,profil,phase,-.007,.002);
      if(!loin){
        const usure=p('zinc-patine',7,[.27,.242,.216]),clair=p('frottements',1.125,[.415,.368,.325]);
        // Traces fines sur les sommets des ondes, irrégulières et sans aplats.
        for(let i=0;i<16;i++){const x=-1.95+r()*3.43,u=(i%2?.24:.70)+r()*.012,l=.025+.105*r();patch(i%3?usure:clair,x,x+l,u,u+.004+.007*r(),profil,phase,-.0012,.00065);}
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
