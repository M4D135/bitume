(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'interrupteurs-gauche', TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,k) => a.map(v => v*k);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 46;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h = Math.imul(h^g.charCodeAt(i),16777619);
    return h >>> 0;
  }
  // Construction en millimètres ; seuls les sommets exportés sont en mètres.
  // Les normales angle-pondérées conservent les reflets des petits chanfreins.
  function mesh(piece,p,f,nbFlancs) {
    const n=p.map(()=>[0,0,0]);
    for(const t of f) {
      const normal=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++) {
        const i=t[j], a=sub(p[t[(j+1)%3]],p[i]), b=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(normal,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const v=p.map(a=>mul(a,.001)), l=n.map(unit);
    for(const [k,t] of f.entries()) {
      const normal=k>=nbFlancs?unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))):null;
      piece.tri.push([...t.map(i=>v[i]),...t.map(i=>normal||l[i])]);
    }
  }
  // Anneaux CCW vus depuis l'extrémité positive de l'axe. Un profil annulaire
  // parcourt extérieur bas -> extérieur haut -> intérieur haut -> intérieur bas.
  function rings(piece,rs,n,ferme,ca,cb) {
    const p=rs.flat(), f=[];
    for(let k=0;k<rs.length-(ferme?0:1);k++) {
      const a=k*n,b=((k+1)%rs.length)*n;
      for(let i=0;i<n;i++) {const j=(i+1)%n;f.push([a+i,a+j,b+j],[a+i,b+j,b+i]);}
    }
    const nbFlancs=f.length;
    if(!ferme) {
      const a=p.push(ca)-1,b=p.push(cb)-1,k=(rs.length-1)*n;
      for(let i=0;i<n;i++) {const j=(i+1)%n;f.push([a,j,i],[b,k+i,k+j]);}
    }
    mesh(piece,p,f,nbFlancs);
  }
  function tour(piece,o,w,profil,n,ferme=false,flutes=false,hex=false) {
    const u=unit(cross(Math.abs(w[2])<.9?[0,0,1]:[0,1,0],w)),v=cross(w,u);
    const rs=profil.map(([t,r,g=0])=>Array.from({length:n},(_,i)=>{
      const a=TAU*i/n, d=r*(hex&&r>3&&i%2?Math.sqrt(3)/2:1)-(flutes?g*(1-Math.cos(8*a))/2:0);
      return add(add(o,mul(w,t)),add(mul(u,d*Math.cos(a)),mul(v,d*Math.sin(a))));
    }));
    rings(piece,rs,n,ferme,add(o,mul(w,profil[0][0])),add(o,mul(w,profil.at(-1)[0])));
  }
  function plaque(piece,loin) {
    const contour=(x,h,w,r)=>{
      const p=[];
      if(loin) return [[x,16-h+2,-w],[x,16+h-2,-w],[x,16+h,-w+2],[x,16+h,w-2],[x,16+h-2,w],[x,16-h+2,w],[x,16-h,w-2],[x,16-h,-w+2]];
      for(let k=0;k<4;k++) {
        const a=k*Math.PI/2, cy=16+(h-r)*(k===0||k===3?1:-1), cz=(w-r)*(k<2?1:-1);
        for(let j=0;j<4;j++) {const t=a+j*Math.PI/6;p.push([x,cy+r*Math.cos(t),cz+r*Math.sin(t)]);}
      }
      return p;
    };
    const rs=loin?[contour(0,16,38,0),contour(4,16,38,0)]:[
      contour(0,15.55,37.55,1.55),contour(.45,16,38,2),contour(3.55,16,38,2),contour(4,15.55,37.55,1.55)];
    rings(piece,rs,rs[0].length,false,[0,16,0],[4,16,0]);
  }
  function creer(options) {
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, g=seed(o.graine);
    const pieces=[], palette=Object.create(null), patine=((g>>>8)&255)/255;
    const piece=(nom,mat,couleur)=>{
      if(!palette[nom]) {palette[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(palette[nom]);}
      return palette[nom];
    };
    plaque(piece('bakelite',17,[.030+.007*patine,.017+.004*patine,.010+.003*patine]),loin);
    const coll=piece('collerettes',1.125,[.37,.35,.32]);
    const chrome=piece('leviers-chromes',1.25,[.72,.74,.76]);
    const vis=piece('fixations',1.125,[.31,.30,.27]);
    const w=[-1,0,0];
    for(let i=0;i<4;i++) {
      const z=-24+16*i, base=[0,16,z], pivot=[-3.4,16,z];
      const etat=Array.isArray(o.positions)?o.positions[i]:undefined;
      const signe=etat===true||etat===1?1:etat===false||etat===-1?-1:((g+i)&1?1:-1);
      const a=signe*26*Math.PI/180, axe=[-Math.cos(a),Math.sin(a),0];
      if(loin) {
        tour(coll,base,w,[[0,4.7],[3.2,3.8],[3.2,1.8],[0,1.8]],6,true);
        tour(chrome,pivot,axe,[[0,2.2],[3.3,1.3],[6,2],[12,.85]],6);
      } else {
        tour(coll,base,w,[[0,4.35],[.35,4.7],[1.15,4.7],[1.45,4.35],[1.45,2.65],[0,2.65]],20,true);
        tour(piece('ecrous',1.125,[.48,.46,.42]),base,w,[[1.25,3.8],[1.45,4.1],[2.25,4.1],[2.5,3.8],[2.5,2.7],[1.25,2.7]],12,true,false,true);
        tour(piece('joints-crans',7.375,[.018,.016,.014]),base,w,[[1.45,2.68],[2.8,2.68],[3.2,2.35],[1.45,1.8]],12,true);
        tour(chrome,pivot,axe,[[0,2.2],[1.6,2.35],[3.3,1.35],[5,1.45],[5.8,2,.30],[11.1,2,.30],[11.75,1.55,.09],[12,.85]],32,false,true);
      }
    }
    for(const z of [-33,33]) {
      const c=[0,16,z];
      if(loin) tour(vis,c,w,[[0,2.2],[.8,1.9]],6);
      else {
        tour(vis,c,w,[[0,2.3],[.25,2.3],[.72,2.05]],16);
        // Deux demi-têtes bombées laissent une vraie fente d'outil, sans texte.
        for(const s of [-1,1]) {
          const rs=[];
          for(const [x,r] of [[-.67,2.05],[-1.02,1.8],[-1.17,1.35]]) {
            const p=[];
            for(let j=0;j<8;j++) {
              const a=.15+j*(Math.PI-.3)/7;
              p.push([x,16+s*r*Math.sin(a),z-s*r*Math.cos(a)]);
            }
            // Le bord droit ferme la fente ; ordre CCW vu depuis -x.
            p.reverse();
            rs.push(p);
          }
          // Les anneaux avancent vers -x, donc l'ordre doit être CCW selon -x.
          rings(vis,rs,8,false,[-.67,16+s*.9,z],[-1.17,16+s*.65,z]);
        }
      }
    }
    return pieces;
  }
  // Échantillon optionnel du cran, à déclencher uniquement lors d'un changement
  // de position par le contrôleur. Différence d'une impulsion fenêtrée : DC nul.
  function clic(options) {
    const o=options&&typeof options==='object'?options:{};
    const taux=Number.isFinite(o.taux)?Math.max(8000,Math.min(96000,Math.round(o.taux))):48000;
    const force=Number.isFinite(o.force)?Math.max(0,Math.min(1,o.force)):1;
    const n=Math.ceil(.032*taux), gauche=new Float32Array(n), droite=new Float32Array(n);
    let s=seed(o.graine), prec=0, pic=0;
    for(let i=1;i<n-1;i++) {
      s=(Math.imul(s,1664525)+1013904223)>>>0;
      const t=i/taux, f=Math.min(1,t/.0007)*Math.exp(-t*205)*Math.sin(Math.PI*i/(n-2))**2;
      const v=i===n-2?0:f*(Math.sin(TAU*1700*t)+.42*Math.sin(TAU*3100*t)+.28*(s/2147483648-1));
      const d=v-prec;prec=v;gauche[i]=d;pic=Math.max(pic,Math.abs(d));
    }
    for(let i=0;i<n;i++) droite[i]=gauche[i]=gauche[i]*(pic?.72*force/pic:0);
    return {gauche,droite};
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.09,souplesse:0,rayon:.045,raccord:0},creer,clic};
})(globalThis.BITUME=globalThis.BITUME||{});
