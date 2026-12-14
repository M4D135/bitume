(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'canopee-voute-a', TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  const limite = (p,m=0) => [clamp(p[0],-3.5+m,3.5-m),clamp(p[1],5+m,9-m),clamp(p[2],-5+m,5-m)];
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g !== 'string') return 279;
    let h=2166136261;
    for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(s) {
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Normales interpolées sur chaque surface, avec pli aux coupes et au bord
  // des limbes. Les volumes, même les feuilles minces, restent fermés.
  function emet(p,p0,p1,p2,n0,n1,n2) {
    const n=unit(cross(sub(p1,p0),sub(p2,p0)));
    const ok=v=>dot(v,n)>1e-5?v:n;
    p.tri.push([p0,p1,p2,ok(n0),ok(n1),ok(n2)]);
  }
  function tube(p,points,rayons,cotes,phase) {
    const rings=[], normals=[], axes=[];
    let u;
    for(let j=0;j<points.length;j++) {
      const w=unit(sub(points[Math.min(j+1,points.length-1)],points[Math.max(0,j-1)]));
      if(!u) u=unit(cross(Math.abs(w[0])<.9?[1,0,0]:[0,1,0],w));
      else u=unit(sub(u,mul(w,dot(w,u))));
      const v=cross(w,u), ring=[], ns=[];
      axes.push(w);
      for(let k=0;k<cotes;k++) {
        const a=phase+k*TAU/cotes;
        const n=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        const relief=1+.09*Math.sin(k*2.7+phase)+.045*Math.sin(j*1.6+k*2.1);
        ring.push(add(points[j],mul(n,rayons[j]*relief))); ns.push(n);
      }
      rings.push(ring); normals.push(ns);
    }
    for(let j=0;j<rings.length-1;j++) for(let k=0;k<cotes;k++) {
      const l=(k+1)%cotes, a=rings[j], b=rings[j+1], n=normals[j], m=normals[j+1];
      emet(p,a[k],a[l],b[l],n[k],n[l],m[l]);
      emet(p,a[k],b[l],b[k],n[k],m[l],m[k]);
    }
    const last=rings.length-1;
    for(let k=0;k<cotes;k++) {
      const l=(k+1)%cotes, n=mul(axes[0],-1), m=axes[last];
      emet(p,points[0],rings[0][l],rings[0][k],n,n,n);
      emet(p,points[last],rings[last][k],rings[last][l],m,m,m);
    }
  }
  // Limbe en fuseau bombé, contour non symétrique, pointe infléchie.
  // Pas de cartes ni de surfaces transparentes. Même dessous au contre-jour.
  function feuille(p,c,az,incl,L,W,phase,detail) {
    const u=unit([Math.cos(az)*Math.cos(incl),Math.sin(incl),Math.sin(az)*Math.cos(incl)]);
    const v0=unit(cross([0,1,0],u)), n0=cross(u,v0);
    const v=add(mul(v0,Math.cos(phase)),mul(n0,Math.sin(phase))), n=cross(u,v);
    if(detail===-1) {
      // Petits limbes pliés : tétraèdre très mince, quatre silhouettes utiles.
      const pts=[add(c,mul(u,-L)),add(c,add(mul(v,-W),mul(n,-L*.055))),
        add(c,add(mul(u,L),mul(n,L*.13))),add(c,add(mul(v,W*.85),mul(n,L*.025)))];
      const milieu=mul(pts.reduce(add,[0,0,0]),.25);
      for(const f of [[0,1,2],[0,2,3],[0,3,1],[1,3,2]]) {
        let [a,b,d]=f.map(i=>pts[i]);
        if(dot(cross(sub(b,a),sub(d,a)),sub(a,milieu))<0) [b,d]=[d,b];
        const nn=dot(cross(sub(b,a),sub(d,a)),n)>0?n:mul(n,-1);
        emet(p,a,b,d,nn,nn,nn);
      }
      return;
    }
    const contour=detail===0?[[-1,0],[-.22,-1],[1,0],[.14,.90]]:detail===1?[[-1,0],[-.48,-.80],[.31,-.77],[1,0],[.04,.89]]:[[-1,0],[-.55,-.78],[.26,-1],[1,0],[.25,.83],[-.57,.62]];
    const pts=contour.map(([x,z])=>add(c,add(mul(u,x*L),add(mul(v,z*W),mul(n,L*(.16*x*x-.085*z*z+.07*x*z))))));
    const haut=add(c,mul(n,L*.13)), bas=add(c,mul(n,-L*.055));
    const normales=pts.map((q,i)=>unit(add(n,add(mul(u,contour[i][0]*-.23),mul(v,contour[i][1]*.33)))));
    for(let i=0;i<pts.length;i++) {
      const j=(i+1)%pts.length;
      emet(p,haut,pts[i],pts[j],n,normales[i],normales[j]);
      emet(p,bas,pts[j],pts[i],mul(n,-1),mul(normales[j],-1),mul(normales[i],-1));
    }
  }
  const PALETTES = {
    automne:[[.022,.031,.007],[.150,.096,.016],[.30,.16,.025],[.62,.36,.06],[.24,.104,.026]],
    printemps:[[.032,.073,.016],[.09,.17,.035],[.15,.25,.048],[.27,.39,.085],[.11,.19,.04]],
    ete:[[.018,.043,.009],[.034,.077,.014],[.062,.12,.021],[.13,.21,.036],[.048,.09,.014]],
    hiver:[[.055,.035,.012],[.12,.065,.016],[.16,.08,.019],[.24,.12,.027],[.09,.046,.017]]
  };
  // Les six départs, décalés dans la profondeur, ne forment pas des arceaux
  // symétriques. Le ciel s'ouvre en diagonale vers l'avant à droite.
  const CHARPENTE = [
    [-2.96,-1,5.23,-1.7,-.65,8.35],[-.55,-1,5.55,.65,.25,8.62],[2.75,-1,5.19,1.30,-.85,8.03],
    [-2.75,1,5.43,-1.15,-.55,7.90],[.10,1,5.16,-1.35,2.35,8.25],[2.95,1,5.66,2.40,-.30,8.44]
  ];
  function trou(p) {
    const x=p[0], z=p[2], dz=z-(1.20+.28*x+.16*Math.sin(x*2.2));
    return ((x-.65)/1.43)**2+(dz/(.90+.13*Math.cos(x*3.1)))**2 < 1;
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:7,souplesse:.20,rayon:6.11,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=Object.prototype.hasOwnProperty.call(PALETTES,o.saison)?o.saison:'automne';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const out=[], cache=Object.create(null);
      const piece=(nom,mat,col)=>cache[nom]||(out.push(cache[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:col.slice(),groupe:NOM}),cache[nom]);
      const bois=piece('charpente',26,[.050,.036,.026]), branche=piece('ramures',26,[.034,.025,.018]);
      const tirage=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      CHARPENTE.forEach(([x,sg,y,tx,tz,ty],i)=>{
        const r=tirage(1,i), a=[x,y,sg*4.77], fin=limite([tx+(r()-.5)*.24,ty+(r()-.5)*.18,tz+(r()-.5)*.24],.25);
        const points=[a,limite([mix(a,fin,.22)[0]+(r()-.5)*.65,y+1.10,sg*3.77],.23),
          limite([mix(a,fin,.49)[0]+(r()-.5)*.67,y+1.78,sg*2.55],.22),
          limite([mix(a,fin,.76)[0]+(r()-.5)*.49,fin[1]-.31,fin[2]+sg*.68],.15),fin];
        const R=.105+.055*r(), ph=r()*TAU;
        const arrondi=[a,limite(add(mix(a,points[1],.48),[(i%2?.15:-.18),.10,sg*.06]),.12),points[1],points[2],limite(add(mix(points[2],points[3],.50),[(i%2?-.18:.14),.13,-sg*.11]),.12),points[3],fin];
        tube(bois,loin?[points[0],points[2],points[4]]:arrondi,loin?[R,R*.62,.014]:[R,R*.94,R*.82,R*.59,R*.44,R*.26,.014],loin?4:6,ph);
        function bouquet(id,coude,end,n,large) {
          if(saison==='hiver') n=loin?0:1;
          for(let l=0;l<n;l++) {
            const h=tirage(4,id*23+l), a=h()*TAU, rr=(large?.23:.15)+(large?.69:.52)*Math.sqrt(h());
            const attache=mix(coude,end,.08+.92*h()), marge=loin?.47:.40;
            let c=limite(add(attache,[Math.cos(a)*rr,(h()-.48)*(large?.80:.62),Math.sin(a)*rr]),marge);
            if(trou(c)) continue;
            c=limite(add(c,[vent*.09*(.3+h()),0,vent*.05]),marge);
            if(trou(c)) continue;
            const e=h(), soleil=sg>0&&c[2]>-.15;
            const teinte=soleil?(e<.12?0:e<.37?1:e<.63?2:e<.93?3:4):(e<.44?0:e<.77?1:e<.91?2:4);
            const p=piece('feuilles-'+teinte,27,PALETTES[saison][teinte]);
            const L=loin?.30+h()*.14:l<3?.21+h()*.16:.095+h()*.145, W=L*(.49+.30*h());
            const az=Math.atan2(c[2]-attache[2],c[0]-attache[0])+(h()-.5)*.8;
            feuille(p,c,az,(h()-.5)*1.02,L,W,(h()-.5)*1.35,loin?0:l===0?2:l<3?1:-1);
          }
        }
        // Deux masses extérieures par branche, et non une couronne centrale.
        // Le plafond théorique est 6000 triangles (sans soustraire la trouée).
        const ext=limite(add(points[1],[(i%2?.6:-.6),.61,sg*.57]),.25), haut=limite(add(points[3],[(i%2?-.40:.40),.61,sg*.13]),.25);
        if(!loin) {
          tube(branche,[points[1],ext],[R*.22,.005],3,ph+.9);
          tube(branche,[points[3],haut],[R*.14,.004],3,ph+1.9);
        }
        bouquet(36+i*2,ext,limite(add(points[2],[0,.47,sg*.68]),.3),loin?1:17,true);
        bouquet(37+i*2,haut,limite(add(fin,[0,.28,sg*.24]),.3),loin?1:17,true);
        for(let j=0;j<2;j++) {
          const q=tirage(2,i*2+j), base=points[j+1], dir=j===0?-1:1;
          const bout=limite([base[0]+dir*(.95+q()*1.04),base[1]+.65+q()*.85,base[2]-sg*(.85+q()*1.45)],.31);
          const mid=limite(add(mix(base,bout,.40),[(q()-.5)*.28,.14,(q()-.5)*.28]),.22);
          const mid2=limite(add(mix(base,bout,.73),[(q()-.5)*.28,.19,(q()-.5)*.28]),.20);
          const f=[base,mid,mid2,bout], rr=R*(j===0?.45:.31);
          tube(branche,loin?[base,bout]:f,loin?[rr,.009]:[rr,rr*.69,rr*.38,.009],loin?3:5,q()*TAU);
          for(let k=0;k<3;k++) {
            const id=i*6+j*3+k, t=tirage(3,id), pied=f[k+1], cote=(k%2?1:-1)*dir;
            const end=limite([pied[0]+cote*(.35+t()*.63),pied[1]+(k===2?-.38:.18)+(t()-.5)*.48,pied[2]-sg*(.20+t()*.67)],.35);
            const coude=limite(add(mix(pied,end,.48),[(t()-.5)*.18,.15,(t()-.5)*.18]),.20);
            if(!loin) tube(branche,[pied,coude,end],[rr*.25,.008,.003],3,t()*TAU);
            bouquet(id,coude,end,loin?(k===2?1:2):17,false);
          }
        }
      });
      return out;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
