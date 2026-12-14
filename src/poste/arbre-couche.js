(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Chêne renversé : motte verticale, fût dans l'axe de la route (x),
  // charpente couchée et rameaux comprimés. Toutes les cotes sont en mètres.
  const TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  const bas = (p,r=.025) => [p[0],Math.max(r,p[1]),p[2]];
  function seed(g) {
    if (typeof g==='number' && Number.isFinite(g)) return g>>>0;
    if (typeof g!=='string') return 9;
    let h=2166136261;
    for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(s) {
    return () => { s=(s+0x6d2b79f5)>>>0; let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  const cadre = w => { const u=unit(cross(Math.abs(w[1])<.94?[0,1,0]:[0,0,1],w)); return [u,cross(w,u)]; };
  // Surfaces fermées, orientation topologique; normales pondérées par angle.
  // Un pli très aigu est séparé plutôt que d'inverser sa normale.
  function maillage(piece,p,f) {
    const n=p.map(()=>[0,0,0]), faces=[];
    for (const t of f) {
      const a=p[t[0]], b=p[t[1]], c=p[t[2]], d=unit(cross(sub(b,a),sub(c,a)));
      faces.push(d);
      for(let j=0;j<3;j++) {
        const k=t[j], u=sub(p[t[(j+1)%3]],p[k]), v=sub(p[t[(j+2)%3]],p[k]);
        n[k]=add(n[k],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const l=n.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(l[j],faces[i])>1e-6?l[j]:faces[i])]));
  }
  // Fût et ramifications : anneaux effilés, fissures longitudinales irrégulières.
  // La motte a un repère fixe et un contour ébréché de diamètre 2,50 m.
  function tube(piece,nodes,sides,phase,rough=.12,motte=false) {
    const p=[], f=[], m=nodes.length;
    let precedent;
    for(let k=0;k<m;k++) {
      const [c,r,rz=r]=nodes[k];
      const w=motte?[1,0,0]:unit(sub(nodes[Math.min(m-1,k+1)][0],nodes[Math.max(0,k-1)][0]));
      const u=precedent?unit(sub(precedent,mul(w,dot(precedent,w)))):cadre(w)[0], v=cross(w,u);
      precedent=u;
      for(let j=0;j<sides;j++) {
        const a=j*TAU/sides;
        let h=1+rough*(.6*Math.sin(a*5+phase+.32*k)+.4*Math.cos(a*9-phase-.23*k));
        if(motte) h=1-rough*Math.abs(Math.sin(2*a))*(.5+.5*Math.sin(5*a+phase+.4*k));
        p.push(add(c,add(mul(u,rz*Math.cos(a)*h),mul(v,r*Math.sin(a)*h))));
        if(motte) p[p.length-1][0]+=.05*Math.sin(3*a+phase+.4*k);
      }
    }
    p.push(nodes[0][0].slice(),nodes[m-1][0].slice());
    for(let j=0;j<sides;j++) {
      const q=(j+1)%sides;
      f.push([m*sides,q,j],[m*sides+1,(m-1)*sides+j,(m-1)*sides+q]);
      for(let k=0;k<m-1;k++) {
        const a=k*sides+j,b=k*sides+q,c=(k+1)*sides+q,d=(k+1)*sides+j;
        f.push([a,b,c],[a,c,d]);
      }
    }
    maillage(piece,p,f);
  }
  // Une feuille bombée (ou petit agrégat au LOD), jamais un plan transparent.
  function lame(piece,a,b,largeur,epaisseur,angle,lobee=false) {
    const w=unit(sub(b,a)), [u,v]=cadre(w), U=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle)));
    const V=cross(w,U), c=mix(a,b,.55);
    const p=lobee?[a.slice(),add(mix(a,b,.30),mul(U,largeur*.79)),add(mix(a,b,.66),mul(U,largeur)),b.slice(),add(mix(a,b,.69),mul(U,-largeur*.81)),add(mix(a,b,.28),mul(U,-largeur*.66))]:[a.slice(),add(c,mul(U,largeur)),b.slice(),add(c,mul(U,-largeur))];
    const n=p.length;
    p.push(add(c,mul(V,epaisseur)),add(c,mul(V,-epaisseur*.65)));
    const h=Math.min(...p.map(q=>q[1]));
    if(h<.012) for(const q of p) q[1]+=.012-h;
    const f=[];
    for(let i=0;i<n;i++) f.push([i,(i+1)%n,n],[(i+1)%n,i,n+1]);
    for(const t of f) if(dot(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])),sub(p[t[0]],add(c,[0,Math.max(0,.012-h),0])))<0) [t[1],t[2]]=[t[2],t[1]];
    maillage(piece,p,f);
  }
  // Mottes anguleuses et cailloux enchâssés : anneau irrégulier entre deux pôles.
  function bloc(piece,c,r,q) {
    const p=[add(c,[-r*.72,0,0]),add(c,[r*.42,.10*r,-.12*r])], f=[];
    const a0=q()*TAU;
    for(let i=0;i<6;i++) {
      const a=a0+i*TAU/6, d=r*(.69+.31*q());
      p.push(add(c,[r*.15*(q()-.5),d*Math.sin(a),d*Math.cos(a)]));
    }
    const h=Math.min(...p.map(v=>v[1]));
    if(h<.006) for(const v of p) v[1]+=.006-h;
    for(let i=0;i<6;i++) f.push([0,2+i,2+(i+1)%6],[1,2+(i+1)%6,2+i]);
    maillage(piece,p,f);
  }
  const troncs=[[[0,1.25,0],.49],[[1.5,.92,.035],.44],[[3.5,.63,.11],.39],[[5.6,.43,.02],.33],[[7.6,.36,-.11],.26],[[9.8,.28,-.20],.19],[[11.7,.23,-.09],.115],[[14,.12,.03],.035]];
  const ports=[[3,8.0,.24,-2.5],[3,7.85,.45,1.9],[4,10.4,.58,-3.15],[4,10.0,.21,2.95],[5,11.8,.26,-2.3],[5,12.1,.64,2.7],[6,14.4,.24,-1.7],[5,14.3,.57,1.55]];
  const feuilles={printemps:[[.095,.165,.032],[.139,.208,.045],[.064,.126,.024]],ete:[[.041,.087,.014],[.065,.129,.019],[.091,.148,.026]],automne:[[.255,.092,.019],[.36,.222,.035],[.125,.079,.023]],hiver:[[.098,.041,.013],[.126,.065,.016],[.071,.035,.012]]};
  B.poste['arbre-couche']={
    placement:{recul:[7,12],pas:48,souplesse:.08,rayon:18,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=Object.hasOwn(feuilles,o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?Math.max(0,Math.min(1,o.vent)):0;
      const pieces=[], index=Object.create(null);
      const part=(nom,mat,couleur)=>index[nom]||(pieces.push(index[nom]={nom:'poste-arbre-couche-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'arbre-couche'}),index[nom]);
      const hasard=(fam,i)=>rng(s^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const terre=part('motte',7,[.075,.046,.026]), mottes=part('terre-grumeleuse',7,[.10,.066,.037]);
      const bois=part('tronc',26,[.083,.062,.042]), ecorce=part('ecorce',26,[.105,.078,.050]);
      const charpente=part('charpente',26,[.079,.059,.041]);
      const racines=part('racines',26,[.10,.067,.039]), clair=part('aubier-arrache',26,[.285,.186,.087]);
      const rameaux=part('rameaux',26,[.073,.052,.034]), pierre=part('cailloux',23,[.104,.094,.076]);
      const feu=i=>part('feuille-'+i,27,feuilles[saison][i]);
      const fruit=()=>part(saison==='printemps'?'chatons':'glands',27,saison==='printemps'?[.21,.23,.047]:[.16,.093,.027]);
      const r=hasard(1,0), phase=r()*TAU;
      tube(terre,[[[-.53,1.25,0],.79,.77],[[-.27,1.25,0],1.18,1.19],[[.02,1.25,0],1.25,1.25],[[.32,1.25,0],1.12,1.18],[[.55,1.25,0],.64,.72]],loin?8:28,phase,.35,true);
      const fut=loin?troncs:troncs.flatMap((n,i)=>i===0?[n]:[[mix(troncs[i-1][0],n[0],.48),(troncs[i-1][1]+n[1])*.5],n]);
      tube(bois,fut,loin?6:16,phase,.18);
      // Racines exposées en doigts de longueur et d'angle variables, non symétriques.
      for(let i=0;i<13;i++) {
        if(loin&&i%2) continue;
        const q=hasard(2,i), a=i*TAU/13+(q()-.5)*.88;
        const radial=(d,x,da=0)=>bas([x,1.25+d*Math.sin(a+da),d*Math.cos(a+da)],.09);
        const p=radial(.08+.45*q(),-.55+.15*q(),.32*(q()-.5)), b=radial(.64+.25*q(),-.60-q()*.18,.28*(q()-.5)), c=radial(1.02+.13*q(),-.38-q()*.35,.43*(q()-.5));
        const d=radial(1.18+q()*.44,-.38-q()*.64,.55*(q()-.5)), rr=.045+q()*.095;
        tube(racines,loin?[[p,rr],[b,rr*.6],[d,.013]]:[[p,rr],[b,rr*.75],[c,rr*.48],[d,.012]],loin?4:7,q()*TAU,.16);
        if(!loin) for(let j=0;j<2;j++) {
          const t=j?c:b, e=bas(add(t,[-.14-q()*.21,.19*Math.cos(a)*(j?1:-1),-.25*Math.sin(a)*(j?1:-1)]),.035);
          tube(j?clair:racines,[[t,.026],[e,.005]],4,q()*TAU);
        }
        // Contreforts du côté du collet, visibles entre le fût et la terre.
        if(!loin) tube(racines,[[radial(.96,.27),rr*.55],[radial(.56,.63),rr*.8],[[1.2,.99,.1*Math.cos(a)],.036]],5,q()*TAU);
      }
      for(let i=0;i<(loin?5:30);i++) {
        const q=hasard(3,i), a=q()*TAU, d=1.15*Math.sqrt(q()), x=-.59-.06*q()+.11*Math.max(0,d-.7);
        const c=bas([x,1.25+d*Math.sin(a),d*Math.cos(a)],.10), l=.075+.12*q();
        if(loin) lame(i%5===0?pierre:mottes,add(c,[-.045,0,-l]),add(c,[.065,.07,l]),l,.06,a);
        else bloc(i%5===0?pierre:mottes,c,i%5===0?l*.7:l,q);
      }
      // Sillons épais et fissures du fût : côtes interrompues, pas de bandes planes.
      if(!loin) for(let i=0;i<22;i++) {
        const q=hasard(4,i), a=q()*TAU, k=Math.floor(q()*7), t=.05+.28*q(), longueur=.36+.23*q();
        const ns=[];
        for(let j=0;j<3;j++) {
          const v=t+j*longueur/2, p=mix(troncs[k][0],troncs[k+1][0],v), r=troncs[k][1]*(1-v)+troncs[k+1][1]*v;
          const angle=a+.19*Math.sin(i+j*1.2);
          ns.push([bas(add(p,[0,(r+.009)*Math.sin(angle),(r+.009)*Math.cos(angle)]),.04),r*(j===1?.061:.014)]);
        }
        tube(ecorce,ns,3,q()*TAU,.12);
      }
      // La chute n'est pas une rotation rigide : les branches latérales ont plié
      // et les rameaux sont éventaillés près du sol. Les graines sont indépendantes du LOD.
      ports.forEach(([idx,x,y,z],i)=>{
        const q=hasard(5,i), a=troncs[idx][0], b=[x+.38*(q()-.5),y+.16*(q()-.5),z*(.94+.12*q())];
        const c=add(mix(a,b,.43),[.12,.28+.13*q(),.15*(q()-.5)]), d=add(mix(c,b,.63),[0,.05,.16*(q()-.5)]);
        const rr=.13+.05*q();
        tube(charpente,loin?[[a,rr],[c,rr*.65],[b,.022]]:[[a,rr],[c,rr*.72],[d,rr*.38],[b,.016]],loin?4:8,q()*TAU);
        const horiz=unit([b[0]-a[0],0,b[2]-a[2]]), lateral=[-horiz[2],0,horiz[0]];
        // Quelques bouquets internes maintiennent la continuité du houppier tassé.
        if(!loin&&saison!=='hiver') for(let j=0;j<5;j++) {
          const r=hasard(10,i*5+j), p=mix(c,d,.08+j*.20), e=add(p,add(mul(horiz,.36+.21*r()),add(mul(lateral,(j%2?1:-1)*(.29+.29*r())),[0,.04+.08*r(),0])));
          lame(feu((i+j)%3),p,e,.16+.06*r(),.035,r()*TAU);
        }
        for(let j=0;j<3;j++) {
          if(loin&&j===1) continue;
          const r=hasard(6,i*3+j), p=j===0?c:j===1?d:mix(d,b,.65), signe=(i+j)%2?1:-1;
          const e=bas(add(p,add(mul(horiz,.58+.56*r()),add(mul(lateral,signe*(.46+.76*r())),[.15*(r()-.5),-.19+.18*r(),0]))),.065);
          const m=bas(add(mix(p,e,.48),[0,.12,0]),.10);
          tube(rameaux,loin?[[p,.048],[e,.009]]:[[p,.056],[m,.031],[e,.008]],loin?4:5,r()*TAU,.11);
          if(loin) {
            if(saison!=='hiver') for(let k=0;k<2;k++) {
              const t=mix(m,e,.40+.45*k), f=add(t,add(mul(horiz,.52),mul(lateral,(k?1:-1)*.39)));
              lame(feu((i+j+k)%3),t,f,.34,.075,r()*TAU);
            }
            if(j===2&&(saison==='automne'||saison==='printemps')) lame(fruit(),e,add(e,[.02,-.085,.03]),.035,.026,r()*TAU);
            continue;
          }
          for(let k=0;k<2;k++) {
            const h=hasard(7,i*6+j*2+k), t=mix(m,e,.17+.62*k), dir=unit(add(horiz,mul(lateral,(k?1:-1)*(.5+h()))));
            const f=bas(add(t,add(mul(dir,.44+.32*h()),[0,.13*(h()-.62),0])),.04);
            tube(rameaux,[[t,.021],[f,.004]],4,h()*TAU,.10);
            if(saison!=='hiver') for(let l=0;l<(saison==='printemps'?6:8);l++) {
              const q=hasard(8,(i*6+j*2+k)*10+l), u=mix(t,f,.03+.93*q()), cote=[-dir[2],0,dir[0]];
              const az=(l%2?1:-1)*(.17+.34*q()), longueur=.19+.24*q();
              const v=add(u,add(mul(dir,longueur+.04),add(mul(cote,az),[.08*(q()-.35)+vent*.045, .18*(q()-.40),0])));
              lame(feu((i+j+k+l)%3),u,v,.093+.108*q(),.012+.022*q(),q()*TAU,l===0);
            }
            if(k===1&&(saison==='automne'||saison==='printemps')) {
              const longueur=saison==='printemps'?.145:.065;
              lame(fruit(),f,add(f,[.015,-longueur,.025]),saison==='printemps'?.018:.034,.024,h()*TAU);
            }
          }
        }
      });
      // Échardes claires sur les racines sectionnées; litière près de la motte.
      if(!loin) for(let i=0;i<8;i++) {
        const q=hasard(9,i), a=q()*TAU, p=[-.48,.11+.045*q(),.96*Math.cos(a)];
        lame(clair,p,add(p,[-.24-.24*q(),.03,.15*Math.sin(a)]),.026,.018,q()*TAU);
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
