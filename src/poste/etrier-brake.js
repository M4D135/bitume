(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Ensemble sur axe z, disque de rayon 0,14 m tangent au sol.
  const TAU = 2 * Math.PI, H = .14;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,k) => a.map(v=>v*k);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  const ax = [0,0,1];
  function tri(p,a,b,c,na,nb,nc) {
    const n=unit(cross(sub(b,a),sub(c,a)));
    // Les normales de plis sont séparées, les surfaces courbes interpolées.
    const safe=v=>v && dot(v,n)>1e-7 ? v : n;
    p.tri.push([a,b,c,safe(na),safe(nb),safe(nc)]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd) {
    tri(p,a,b,c,na,nb,nc); tri(p,a,c,d,na,nc,nd);
  }
  const pol = (r,a,z) => [r*Math.cos(a),H+r*Math.sin(a),z];
  const ang = (i,n) => -Math.PI/2+TAU*((i%n+n)%n)/n;
  const rad = a => [Math.cos(a),Math.sin(a),0];
  // Anneau fermé : faces planes, chants aux normales radiales.
  function anneau(p,ri,ro,z0,z1,n) {
    for(let i=0;i<n;i++) {
      const a=ang(i,n), b=ang(i+1,n), u=rad(a), v=rad(b);
      const A=pol(ri,a,z0), B=pol(ro,a,z0), C=pol(ro,b,z0), D=pol(ri,b,z0);
      const E=pol(ri,a,z1), F=pol(ro,a,z1), G=pol(ro,b,z1), I=pol(ri,b,z1);
      quad(p,E,F,G,I,ax,ax,ax,ax); quad(p,D,C,B,A,mul(ax,-1),mul(ax,-1),mul(ax,-1),mul(ax,-1));
      quad(p,B,C,G,F,u,v,v,u); quad(p,D,A,E,I,mul(v,-1),mul(u,-1),mul(u,-1),mul(v,-1));
    }
  }
  // Chaque secteur possède un trou octogonal traversant, pas de pastille sombre.
  // Les bords radiaux sont communs aux secteurs ; seuls les chants libres ferment.
  function disque(p,n,phase) {
    const ri=.063, ro=.14, rmid=(ri+ro)/2, z=.007;
    for(let i=0;i<n;i++) {
      const a=ang(i,n), b=ang(i+1,n), m=a+Math.PI/n;
      const bord=[[ri,a],[rmid,a],[ro,a],[ro,m],[ro,b],[rmid,b],[ri,b],[ri,m]];
      const c=pol(i%2?.105:.115,m+.018*Math.sin(i*2.39+phase),0);
      const trou=bord.map(([r,t])=>unit(sub(pol(r,t,0),c)));
      const rTrou=.0048;
      const haut=bord.map(([r,t])=>pol(r,t,z)), bas=bord.map(([r,t])=>pol(r,t,-z));
      const th=trou.map(v=>add(add(c,mul(v,rTrou)),[0,0,z]));
      const tb=trou.map(v=>add(add(c,mul(v,rTrou)),[0,0,-z]));
      for(let j=0;j<8;j++) {
        const k=(j+1)%8;
        quad(p,haut[j],haut[k],th[k],th[j],ax,ax,ax,ax);
        quad(p,bas[k],bas[j],tb[j],tb[k],mul(ax,-1),mul(ax,-1),mul(ax,-1),mul(ax,-1));
        const u=mul(trou[j],-1), v=mul(trou[k],-1);
        quad(p,tb[k],tb[j],th[j],th[k],v,u,u,v);
        if(j===2||j===3||j===6||j===7) {
          const s=j<4?1:-1, u=mul(rad(bord[j][1]),s), v=mul(rad(bord[k][1]),s);
          quad(p,bas[j],bas[k],haut[k],haut[j],u,v,v,u);
        }
      }
    }
  }
  // Prisme convexe en xy, extrusion z, chanfreins périphériques.
  function prisme(p,contour,z0,z1,biseau=0) {
    const n=contour.length, centre=mul(contour.reduce(add,[0,0,0]),1/n);
    const profil=biseau?[[z0,.88],[z0+biseau,1],[z1-biseau,1],[z1,.88]]:[[z0,1],[z1,1]];
    const rings=profil.map(([z,s])=>contour.map(v=>{const q=mix(centre,v,s);return [q[0],q[1],z];}));
    const last=rings.length-1;
    for(let i=1;i<n-1;i++) {
      tri(p,rings[0][0],rings[0][i+1],rings[0][i]);
      tri(p,rings[last][0],rings[last][i],rings[last][i+1]);
    }
    const normals=contour.map((v,i)=>{const d=sub(contour[(i+1)%n],v);return unit([d[1],-d[0],0]);});
    for(let k=0;k<last;k++) for(let i=0;i<n;i++) {
      const j=(i+1)%n, normal=normals[i];
      const u=unit(add(normals[(i+n-1)%n],normal)), v=unit(add(normal,normals[j]));
      const tilt=biseau?(k===0?-.8:k===last-1?.8:0):0;
      const slope=n=>unit(add(n,[0,0,tilt]));
      quad(p,rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],slope(u),slope(v),slope(v),slope(u));
    }
  }
  const rect=(x0,y0,x1,y1)=>[[x0,y0,0],[x1,y0,0],[x1,y1,0],[x0,y1,0]];
  // Profil axial fermé, axe arbitraire. Profil ordonné depuis l'origine.
  function cyl(p,o,w,profil,n,angle=0) {
    const u=unit(cross(Math.abs(w[2])>.9?[0,1,0]:ax,w)), v=cross(w,u);
    const dirs=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(angle+TAU*i/n)),mul(v,Math.sin(angle+TAU*i/n))));
    const rings=profil.map(([t,r])=>dirs.map(d=>add(add(o,mul(w,t)),mul(d,r))));
    const last=rings.length-1;
    for(let k=0;k<last;k++) {
      const [a,r]=profil[k], [b,s]=profil[k+1], tilt=(r-s)/(b-a);
      const norm=d=>unit(add(d,mul(w,tilt)));
      for(let i=0;i<n;i++) {const j=(i+1)%n;quad(p,rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],norm(dirs[i]),norm(dirs[j]),norm(dirs[j]),norm(dirs[i]));}
    }
    for(let i=1;i<n-1;i++) {tri(p,rings[0][0],rings[0][i+1],rings[0][i]);tri(p,rings[last][0],rings[last][i],rings[last][i+1]);}
  }
  // Durite : arc de longueur 0,30 m, repère transporté sans vrillage.
  const origine=[.153,.191,.049], d=[0,1,0], e=unit([.87,0,-.493]), bin=cross(d,e);
  const R=.155, longueur=.30;
  function cadre(t) {
    const a=longueur*t/R, c=add(origine,add(mul(d,R*Math.sin(a)),mul(e,R*(1-Math.cos(a)))));
    return [c,add(mul(d,Math.cos(a)),mul(e,Math.sin(a))),add(mul(d,-Math.sin(a)),mul(e,Math.cos(a)))];
  }
  function surface(t,a,r) {const [c,,u]=cadre(t);return add(c,add(mul(u,r*Math.cos(a)),mul(bin,r*Math.sin(a))));}
  function tuyau(p,centres,n,r,guide) {
    const rings=[], normals=[];
    for(let i=0;i<centres.length;i++) {
      const w=unit(sub(centres[Math.min(i+1,centres.length-1)],centres[Math.max(0,i-1)]));
      const u=unit(cross(guide,w)), v=cross(w,u);
      const ns=Array.from({length:n},(_,j)=>add(mul(u,Math.cos(TAU*j/n)),mul(v,Math.sin(TAU*j/n))));
      normals.push(ns);rings.push(ns.map(q=>add(centres[i],mul(q,r))));
    }
    const last=rings.length-1;
    for(let k=0;k<last;k++) for(let i=0;i<n;i++) {const j=(i+1)%n;quad(p,rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],normals[k][i],normals[k][j],normals[k+1][j],normals[k+1][i]);}
    for(let i=1;i<n-1;i++) {tri(p,rings[0][0],rings[0][i+1],rings[0][i]);tri(p,rings[last][0],rings[last][i],rings[last][i+1]);}
  }
  function graine(g) {
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste['etrier-brake']={
    placement:{recul:[0,0],pas:.65,souplesse:0,rayon:.40,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const phase=graine(o.graine)/4294967296*TAU, pieces=[];
      const p=(nom,mat,couleur)=>{const q={nom:'poste-etrier-brake-'+nom,tri:[],mat,couleur,groupe:'etrier-brake'};pieces.push(q);return q;};
      const rotor=p('disque',1.125,[.40,.415,.43]);
      if(loin)anneau(rotor,.063,.14,-.007,.007,12);else disque(rotor,16,phase);
      const moyeu=p('bol',17,[.12,.125,.13]);anneau(moyeu,.030,.064,-.014,.014,loin?6:12);
      const fonte=p('fonte',18.125,[.24,.255,.27]);
      const corps=loin?rect(.113,.080,.167,.200):[[.126,.080,0],[.148,.080,0],[.163,.090,0],[.170,.112,0],[.170,.168,0],[.163,.190,0],[.148,.200,0],[.126,.200,0],[.109,.180,0],[.109,.100,0]];
      prisme(fonte,corps,.035,.060,loin?0:.004);prisme(fonte,corps,-.060,-.035,loin?0:.004);
      for(const y of [.080,.182])prisme(fonte,rect(.146,y,.166,y+.018),-.035,.035);
      const pistons=p('pistons',1.25,[.67,.70,.73]);
      for(const s of [-1,1]) for(const y of [.115,.165]) {
        cyl(pistons,[.110,y,s*.016],[0,0,s],loin?[[0,.013],[.025,.013]]:[[0,.012],[.002,.015],[.025,.015]],loin?4:8,Math.PI/4);
      }
      if(!loin) {
        // Nervures de renfort moulées, légèrement bombées aux extrémités.
        const nervure=[[.126,.108,0],[.150,.096,0],[.150,.184,0],[.126,.172,0]];
        prisme(fonte,nervure,.059,.066,.0025);prisme(fonte,nervure,-.066,-.059,.0025);
        const garniture=p('plaquettes',7,[.047,.042,.038]);
        for(const s of [-1,1])prisme(garniture,rect(.083,.097,.126,.183),s>0?.010:-.016,s>0?.016:-.010);
        const fix=p('vis',1.125,[.26,.27,.29]);
        for(const s of [-1,1])for(const y of [.092,.188])cyl(fix,[.151,y,s*.060],[0,0,s],[[0,.0055],[.004,.0055]],6,phase);
        for(let i=0;i<4;i++)cyl(fix,pol(.047,TAU*i/4+Math.PI/4,.0135),ax,[[0,.0048],[.004,.0048]],6,phase);
      }
      const durite=p('durite',1.125,[.24,.26,.27]), steps=loin?6:15;
      tuyau(durite,Array.from({length:steps+1},(_,i)=>cadre(i/steps)[0]),loin?4:6,.0055,bin);
      if(!loin) {
        const raccord=p('raccords',1.125,[.40,.42,.43]);
        for(const t of [0,1]) {const [c,w]=cadre(t);cyl(raccord,c,mul(w,t===0?1:-1),[[0,.008],[.014,.008]],8,Math.PI/8);}
        for(const s of [-1,1]) {
          const fil=p(s<0?'tresse-gauche':'tresse-droite',1.25,s<0?[.49,.51,.53]:[.30,.32,.34]);
          for(let j=0;j<3;j++) {
            const centres=Array.from({length:22},(_,i)=>{const t=.04+.92*i/21,a=s*TAU*3*i/21+j*TAU/3+phase;return surface(t,a,.0055+(s>0?.0005:0));});
            tuyau(fil,centres,3,.00115,bin);
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
