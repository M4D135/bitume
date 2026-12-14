(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Ouverture dans le plan yz ; x positif vers l'extérieur, bas y=0.
  // Acier inox représenté par les deux matières métalliques FERRO disponibles.
  const TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 46;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(s) {
    return () => { s=(s+0x6d2b79f5)>>>0; let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  function triangle(p,a,b,c,na,nb,nc) {
    if (!na) na=nb=nc=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd) {
    triangle(p,a,b,c,na,nb,nc); triangle(p,a,c,d,na,nc,nd);
  }
  // Anneau réellement creux : chaque profil fermé suit les quatre côtés.
  function cadre(p,profils) {
    const rings=profils.map(([x,d])=>[[x,d,-.25+d],[x,.30-d,-.25+d],
      [x,.30-d,.25-d],[x,d,.25-d]]);
    for(let k=0;k<rings.length;k++) for(let i=0;i<4;i++) {
      const a=rings[k],b=rings[(k+1)%rings.length],j=(i+1)%4;
      quad(p,a[i],a[j],b[j],b[i]);
    }
  }
  // Prisme selon z, section xy antihoraire, flancs lissés et bouts plans.
  function barre(p,profil,z0,z1) {
    const n=profil.length,a=profil.map(([x,y])=>[x,y,z0]),b=profil.map(([x,y])=>[x,y,z1]);
    const faces=profil.map(([x,y],i)=>{const [u,v]=profil[(i+1)%n];return unit([v-y,x-u,0]);});
    const ns=faces.map((v,i)=>unit(add(v,faces[(i+n-1)%n])));
    for(let i=0;i<n;i++) {const j=(i+1)%n;quad(p,a[i],a[j],b[j],b[i],ns[i],ns[j],ns[j],ns[i]);}
    for(let i=1;i<n-1;i++){triangle(p,a[0],a[i+1],a[i]);triangle(p,b[0],b[i],b[i+1]);}
  }
  function boite(p,x0,x1,y0,y1,z0,z1) {
    const a=[x0,y0,z0],b=[x1,y0,z0],c=[x1,y1,z0],d=[x0,y1,z0];
    const e=[x0,y0,z1],f=[x1,y0,z1],g=[x1,y1,z1],h=[x0,y1,z1];
    quad(p,a,d,c,b);quad(p,e,f,g,h);quad(p,a,b,f,e);
    quad(p,d,h,g,c);quad(p,a,e,h,d);quad(p,b,c,g,f);
  }
  // Tube balayé ; repère tangent continu (les trajectoires ne sont pas selon z).
  function tube(p,centres,rayons,n) {
    const rings=[],norm=[];
    for(let k=0;k<centres.length;k++) {
      const t=unit(sub(centres[Math.min(k+1,centres.length-1)],centres[Math.max(0,k-1)]));
      const u=unit(cross(t,[0,0,1])),v=cross(t,u),r=rayons[k];
      const ns=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(i*TAU/n)),mul(v,Math.sin(i*TAU/n))));
      norm.push(ns);rings.push(ns.map(q=>add(centres[k],mul(q,r))));
    }
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=rings[k],b=rings[k+1],u=norm[k],v=norm[k+1];
      quad(p,a[i],a[j],b[j],b[i],u[i],u[j],v[j],v[i]);
    }
    const a=rings[0],b=rings[rings.length-1];
    for(let i=1;i<n-1;i++){triangle(p,a[0],a[i+1],a[i]);triangle(p,b[0],b[i],b[i+1]);}
  }
  B.poste['grille-extract']={
    placement:{recul:[0,.12],pas:.60,souplesse:0,rayon:.30,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-grille-extract-'+nom,tri:[],mat,couleur,groupe:'grille-extract'};pieces.push(p);return p;};
      const inox=piece('cadre-inox',1.125,[.36,.38,.40]);
      cadre(inox,loin?[[-.015,0],[.034,0],[.034,.012],[-.015,.012]]:
        [[-.015,0],[.030,0],[.034,.0015],[.034,.0105],[.030,.012],[-.012,.012],[-.015,.0105],[-.015,.0015]]);
      const lames=piece('barreaux-inox',1.125,[.55,.57,.60]);
      // 12 barreaux de 8 mm, jour de 15 mm, pas de 23 mm.
      for(let i=0;i<12;i++){
        const y=.0235+.023*i;
        const profil=loin?[[.023,y+.004],[.011,y],[.023,y-.004]]:
          Array.from({length:12},(_,j)=>[.019+.004*Math.cos(j*TAU/12),y+.004*Math.sin(j*TAU/12)]);
        barre(lames,profil,-.239,.239);
      }
      const fond=piece('fond-moteur',7,[.026,.023,.020]);
      boite(fond,-.080,-.074,.039,.261,-.205,.205);
      const chaud=piece('collecteur-chaud',17,[.38+.025*r(),.086+.015*r(),.031]);
      if(loin){barre(chaud,[[-.038,.169],[-.075,.13],[-.038,.092]],-.17,.17);return pieces;}
      const joint=piece('joint',7.25,[.027,.023,.019]);
      // Conduit évasé à l'entrée, resserré autour du moteur à l'arrière.
      cadre(joint,[[-.080,.034],[-.015,.011],[-.015,.015],[-.076,.038]]);
      const bloc=piece('carter',1.125,[.085,.087,.089]);
      boite(bloc,-.074,-.054,.055,.245,-.193,.193);
      const ailettes=piece('ailettes',7,[.048,.052,.054]);
      for(let i=0;i<8;i++){const y=.064+i*.024;boite(ailettes,-.054,-.049,y,y+.004,-.190,.190);}
      const ox=piece('collecteur-oxyde',17,[.19,.069,.043]);
      for(let i=0;i<4;i++){
        const z=-.15+.1*i, d=(r()-.5)*.010;
        tube(i===0||i===3?ox:chaud,[[-.052,.238,z],[-.031,.215,z+d],[-.022,.159,z+.006],
          [-.029,.105,z+.022],[-.060,.073,z+.03]],[.015,.016,.018,.017,.015],8);
      }
      boite(ox,-.060,-.035,.059,.079,-.181,.204);
      boite(bloc,-.063,-.042,.231,.251,-.181,.181);
      const vis=piece('fixations',1.25,[.42,.43,.45]);
      const fentes=piece('empreintes',7,[.045,.039,.034]);
      for(const y of [.006,.294])for(const z of [-.218,.218]){
        tube(vis,[[.032,y,z],[.0355,y,z]],[.0035,.0031],6);
        boite(fentes,.0355,.0358,y-.00038,y+.00038,z-.0022,z+.0022);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
