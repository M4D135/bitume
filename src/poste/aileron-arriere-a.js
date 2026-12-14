(function(B){'use strict';B.poste=B.poste||{};
  // 0299 A : monoplace vintage, x avant / y haut / z droite. Cotes en m.
  const NOM='aileron-arriere-a';
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const palette={blanc:[16,[.78,.74,.68]],rouge:[16,[.42,.022,.016]],
    filet:[16,[.42,.022,.016]],mat:[17,[.041,.035,.029]],
    semelle:[7.125,[.035,.037,.039]],vis:[1.125,[.32,.29,.26]],
    eclats:[18.125,[.23,.14,.088]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque anneau est CCW vu depuis +z. Faces fermées, normales pondérées
  // par angle avec rupture aux plis francs (bord de fuite, têtes de vis).
  function volume(piece,rings){
    const n=rings[0].length,k=rings.length,p=rings.flat(),f=[];
    for(let j=0;j<k-1;j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n,c=b+n,d=a+n;f.push([a,b,c],[a,c,d]);}
    const lateral=f.length;
    for(const j of [0,k-1]){
      const o=p.length;p.push(mul(rings[j].reduce(add,[0,0,0]),1/n));
      for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;f.push(j===0?[o,b,a]:[o,a,b]);}}
    const nf=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    const adj=p.map(()=>[]);
    f.forEach((t,i)=>t.forEach((v,j)=>{const a=sub(p[t[(j+1)%3]],p[v]),b=sub(p[t[(j+2)%3]],p[v]);
      adj[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);}));
    f.forEach((t,i)=>{const normals=t.map(v=>{if(i>=lateral)return nf[i];let s=[0,0,0];for(const [j,w] of adj[v])
      if(dot(nf[i],nf[j])>.57)s=add(s,mul(nf[j],w));return unit(s);});
      piece.tri.push([...t.map(v=>p[v]),...normals]);});
  }
  function prism(piece,outline,z0,z1){volume(piece,[z0,z1].map(z=>outline.map(([x,y])=>[x,y,z])));}
  // Coins arrondis par une courbe quadratique courte ; contour convexe.
  function arrondi(poly,r,n){const p=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[(i+poly.length-1)%poly.length],b=poly[i],c=poly[(i+1)%poly.length];
      const q=mix(b,a,Math.min(.25,r/Math.hypot(...sub(a,b)))),s=mix(b,c,Math.min(.25,r/Math.hypot(...sub(c,b))));
      for(let j=0;j<=n;j++){const t=j/n;p.push(q.map((_,d)=>(1-t)*(1-t)*q[d]+2*t*(1-t)*b[d]+t*t*s[d]));}
    }return p;
  }
  function biseau(piece,poly,z0,z1,r){const c=mul(poly.reduce(add,[0,0]),1/poly.length);
    const inset=poly.map(p=>{const d=sub(p,c);return sub(p,mul(d,r/Math.hypot(...d)));});
    volume(piece,[[z0,inset],[z0+r,poly],[z1-r,poly],[z1,inset]].map(([z,p])=>p.map(([x,y])=>[x,y,z])));}
  // Profil à nez rond, cambrure inversée, fuite mince mais non nulle.
  function profil(t,s,def,z){const [x0,y0,corde,pente,ep,cam]=def;
    const u=Math.abs(z)/.518, x=x0-corde*t-.004*u*u;
    const h=5*ep*(.2969*Math.sqrt(t)-.126*t-.3516*t*t+.2843*t*t*t-.1015*t*t*t*t);
    return [x,y0+pente*t-cam*4*t*(1-t)+.003*u*u+s*h,z];}
  // Deux volumes fermés par profil, séparés au joint de peinture. Pas de
  // surface superposée : le filet est une partie du profil, non un décalque.
  function section(def,n,z,t0,t1){const p=[];
    for(let i=0;i<=n;i++)p.push(profil(t0+(t1-t0)*(1-Math.cos(Math.PI*i/n))/2,1,def,z));
    for(let i=n;i>=(t0===0?1:0);i--)p.push(profil(t0+(t1-t0)*(1-Math.cos(Math.PI*i/n))/2,-1,def,z));return p;
  }
  function aile(piece,def,n,m,t0,t1){const rings=[];for(let i=0;i<m;i++)rings.push(section(def,n,-.516+1.032*i/(m-1),t0,t1));volume(piece,rings);}
  function disque(piece,x,y,z0,z1,rayon,n){const p=[];for(let i=0;i<n;i++){const a=2*Math.PI*i/n;p.push([x+rayon*Math.cos(a),y+rayon*Math.sin(a)]);}prism(piece,p,z0,z1);}
  B.poste[NOM]={placement:{recul:[0,0],pas:1.2,souplesse:0,rayon:.58,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const pieces=[],par=Object.create(null);function piece(n){if(!par[n]){const [mat,couleur]=palette[n];par[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[n]);}return par[n];}
      // Deux éléments indépendants, entrefer réel ; le liseré bas de la
      // maquette est rappelé sur le nez du plan blanc et celui du volet.
      const main=[.219,.274,.300,.041,.036,.011],flap=[-.053,.331,.166,.078,.024,.005];
      aile(piece('blanc'),main,loin?5:23,loin?2:9,.065,1);aile(piece('blanc'),flap,loin?5:19,loin?2:9,.028,1);
      aile(piece('filet'),main,loin?3:12,loin?2:9,0,.065);aile(piece('filet'),flap,loin?3:10,loin?2:9,0,.028);
      // Dérives 450 x 420 mm, rouges, coins doux et arêtes chanfreinées.
      const plaque=arrondi([[.225,.015],[.225,.405],[.201,.420],[-.194,.420],[-.225,.400],[-.225,.055],[-.165,0],[.165,0]],.012,loin?1:4);
      for(const z of [-.518,.518])biseau(piece('rouge'),plaque,z-.006,z+.006,.0025);
      // Mât central profilé, pied de montage et petite selle sous le plan.
      const mat=arrondi([[.038,.018],[.062,.258],[.036,.271],[-.059,.298],[-.077,.270],[-.055,.018]],.009,loin?1:3);
      biseau(piece('mat'),mat,-.024,.024,.003);
      const pied=arrondi([[.081,0],[.081,.018],[-.080,.018],[-.080,0]],.004,1);
      biseau(piece('semelle'),pied,-.048,.048,.0015);
      if(!loin){const selle=arrondi([[.081,.253],[.081,.269],[-.081,.310],[-.081,.294]],.003,2);biseau(piece('mat'),selle,-.048,.048,.0015);}
      // Vis affleurantes et quelques traces ponctuelles sur les dérives.
      for(const s of [-1,1]){
        const a=s>0?.5236:-.525,b=s>0?.525:-.5236;
        for(const [x,y] of (loin?[[.12,.286],[-.15,.382]]:[[.14,.28],[-.035,.309],[-.117,.366],[-.188,.387]]))
          disque(piece('vis'),x,y,a,b,.0035,loin?5:12);
        if(!loin)for(let i=0;i<15;i++){
          const x=.185+.027*r(),y=.065+.31*r(),rr=.00045+.0008*r(),az=r()*Math.PI;
          const poly=[];for(let j=0;j<5;j++){const t=2*Math.PI*j/5,u=rr*Math.cos(t),v=rr*(i%4===0?2.8:1.15)*Math.sin(t);
            poly.push([x+u*Math.cos(az)-v*Math.sin(az),y+u*Math.sin(az)+v*Math.cos(az)]);}
          prism(piece('eclats'),poly,s>0?.5239:-.5245,s>0?.5245:-.5239);
        }
      }return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
