(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Menu face +x, largeur z, hauteur y, dimensions en mètres.
  const W = .080, H = .018, GAP = .002, HEIGHT = 3 * H + 2 * GAP;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const finite = (v, d) => Number.isFinite(v) ? v : d;
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(v => v / Math.hypot(...a));
  const normal = (a,b,c) => unit(cross(sub(b,a),sub(c,a)));
  const blend = (a,b,t) => a.map((v,i) => v+(b[i]-v)*t);
  const smooth = t => t*t*(3-2*t);
  const index = v => Number.isInteger(v) && v >= 0 && v < 3 ? v : -1;

  // Contour CCW dans le plan (z,y), coins tangents. Les caps sont séparés
  // des flancs pour garder un reflet net sur la surface satinée.
  function rect(w,h,r,n) {
    if (!n) return [[w/2,-h/2],[w/2,h/2],[-w/2,h/2],[-w/2,-h/2]];
    const p=[];
    for (let k=0;k<4;k++) {
      const a=k*Math.PI/2, cz=(k===0||k===3?1:-1)*(w/2-r), cy=(k<2?1:-1)*(h/2-r);
      for(let j=0;j<=n;j++) {
        const t=a+j*Math.PI/(2*n);
        p.push([cz+r*Math.cos(t),cy+r*Math.sin(t)]);
      }
    }
    return p;
  }
  const point = (x,p) => [x,p[1],p[0]];
  function emit(p,a,b,c,na,nb=na,nc=na) {p.tri.push([a,b,c,na,nb,nc]);}
  // Prismes convexes fermés. Normales de flanc interpolées autour des coins
  // mais pas entre les bandes de chanfrein, ni sur les arêtes des pictos.
  function solid(p, profiles, lisse) {
    const rings=profiles.map(([x,poly])=>poly.map(v=>point(x,v)));
    const n=rings[0].length, last=rings[rings.length-1];
    for(let i=1;i<n-1;i++) {
      emit(p,rings[0][0],rings[0][i],rings[0][i+1],[-1,0,0]);
      emit(p,last[0],last[i+1],last[i],[1,0,0]);
    }
    for(let k=0;k<rings.length-1;k++) {
      const a=rings[k], b=rings[k+1];
      const normals=a.map((v,i)=>normal(v,b[i],b[(i+1)%n]));
      for(let i=0;i<n;i++) {
        const j=(i+1)%n, f=normals[i];
        const avg=g=>unit(f.map((v,h)=>v+normals[g][h]));
        const ni=lisse?avg((i+n-1)%n):f, nj=lisse?avg(j):f;
        emit(p,a[i],b[i],b[j],ni,ni,nj);
        emit(p,a[i],b[j],a[j],ni,nj,nj);
      }
    }
  }
  function plaque(p,profiles,n) {
    solid(p,profiles.map(([x,w,h,r])=>[x,rect(w,h,r,n)]),!!n);
  }
  function glyphe(p,poly,x0=.00446,x1=.00545) {solid(p,[[x0,poly],[x1,poly]],false);}
  function barre(p,z0,y0,z1,y1,w) {
    const d=Math.hypot(z1-z0,y1-y0), dz=-(y1-y0)*w/(2*d), dy=(z1-z0)*w/(2*d);
    glyphe(p,[[z0-dz,y0-dy],[z1-dz,y1-dy],[z1+dz,y1+dy],[z0+dz,y0+dy]]);
  }
  // Roue dentée annulaire, fermée aussi sur les parois du trou. Aucun texte.
  function roue(p,z,y,loin) {
    const n=loin?6:32, outer=[], inner=[];
    for(let i=0;i<n;i++) {
      const a=i*2*Math.PI/n, r=loin?.0041:(i%4===1||i%4===2?.0045:.00365);
      outer.push([z+r*Math.cos(a),y+r*Math.sin(a)]);
      inner.push([z+.00205*Math.cos(a),y+.00205*Math.sin(a)]);
    }
    const a=outer.map(v=>point(.00446,v)), b=outer.map(v=>point(.00545,v));
    const c=inner.map(v=>point(.00446,v)), d=inner.map(v=>point(.00545,v));
    function quad(v,w,x,y) {const n=normal(v,w,x);emit(p,v,w,x,n);emit(p,v,x,y,n);}
    for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      quad(a[i],a[j],c[j],c[i]); quad(b[i],d[i],d[j],b[j]);
      quad(a[i],b[i],b[j],a[j]); quad(c[i],c[j],d[j],d[i]);
    }
  }
  function picto(p,i,loin,damier) {
    const z=-.026;
    if(i===0) glyphe(p,[[z-.0033,-.0045],[z+.0047,0],[z-.0033,.0045]]);
    if(i===1) {
      barre(p,z-.0038,-.005,z-.0018,.0048,.0011);
      const flag=[[z-.0029,.0001],[z+.0047,-.0006],[z+.0058,.004],[z-.0019,.0049]];
      glyphe(p,flag);
      if(damier) {
        const uv=(u,v)=>blend(blend(flag[0],flag[1],u),blend(flag[3],flag[2],u),v);
        for(let row=0;row<2;row++) for(let col=0;col<4;col++) if((row+col)%2===0) {
          const u=col/4,v=row/2, u1=(col+1)/4,v1=(row+1)/2;
          glyphe(damier,[uv(u+.015,v+.025),uv(u1-.015,v+.025),uv(u1-.015,v1-.025),uv(u+.015,v1-.025)],.00543,.00562);
        }
      }
    }
    if(i===2) roue(p,z,0,loin);
    // Repère de sous-menu triangulaire à droite, indépendant du pictogramme.
    if(!loin) barre(p,-.016,-.0038,-.016,.0038,.00038);
    glyphe(p,[[.029,-.00165],[.0313,0],[.029,.00165]]);
  }
  B.poste['context-menu'] = {
    placement: {recul:[0,0],pas:.10,souplesse:0,rayon:.074,raccord:0},
    // temps et tempsSurvol : ms écoulées (160/110 ms). progression et
    // progressionSurvol : fractions linéaires alternatives. survol : 0..2,
    // -1 pour aucun ; survolPrecedent permet la sortie progressive de la ligne.
    // pointClic : [z,y] local au menu, par défaut coin supérieur gauche.
    // À t=0, échelle nulle représentée par un tableau vide, pas de faces dégénérées.
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const t=clamp(finite(o.progression,finite(o.temps,160)/160),0,1);
      if(t===0) return [];
      const scale=1-Math.pow(1-t,3);
      if(scale<.0001) return [];
      const h=smooth(clamp(finite(o.progressionSurvol,finite(o.tempsSurvol,110)/110),0,1));
      const actif=index(o.survol), ancien=index(o.survolPrecedent);
      const pivot=Array.isArray(o.pointClic)?o.pointClic:[];
      const pz=clamp(finite(pivot[0],-W/2),-W/2,W/2), py=clamp(finite(pivot[1],HEIGHT),0,HEIGHT);
      const pieces=[], n=loin?0:4;
      for(let i=0;i<3;i++) {
        const a=(i===actif?h:0)+(i===ancien?1-h:0), slide=.002*a;
        const cy=HEIGHT-H/2-i*(H+GAP);
        const piece=(nom,mat,couleur)=>{const p={nom:'poste-context-menu-'+i+'-'+nom,tri:[],mat,couleur,groupe:'context-menu'};pieces.push(p);return p;};
        const corps=piece('corps',7.375,[.028,.023,.019]);
        const bord=piece('liseret',1.125,blend([.16,.112,.075],[1,.48,.055],a));
        const face=piece('face',17,blend([.052,.039,.030],[.132,.068,.025],a));
        const icone=piece('icones',18.125,blend([.63,.47,.32],[.98,.76,.46],a));
        if(loin) {
          plaque(corps,[[0,W,H,0],[.0032,W,H,0]],n);
          plaque(bord,[[.00315,.0796,.0176,0],[.0037,.0796,.0176,0]],n);
          plaque(face,[[.00365,.0784,.0164,0],[.0045,.0784,.0164,0]],n);
        } else {
          plaque(corps,[[0,.0788,.0168,.0027],[.00065,W,H,.0033],[.00275,W,H,.0033],[.0032,.079,.017,.0028]],n);
          plaque(bord,[[.0031,.0789,.0169,.00275],[.00338,.0796,.0176,.0031],[.0037,.0793,.0173,.00295]],n);
          plaque(face,[[.00365,.0786,.0166,.0026],[.00415,.0786,.0166,.0026],[.0045,.0779,.0159,.00225]],n);
        }
        const damier=i===1&&!loin?piece('damier',18.125,[.068,.046,.026]):null;
        picto(icone,i,loin,damier);
        for(const p of [corps,bord,face,icone,...(damier?[damier]:[])]) {
          const cache=new Map();
          for(const tri of p.tri) for(let j=0;j<3;j++) {
            const v=tri[j];
            if(!cache.has(v)) cache.set(v,[v[0]*scale,py+(v[1]+cy-py)*scale,pz+(v[2]+slide-pz)*scale]);
            tri[j]=cache.get(v);
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
