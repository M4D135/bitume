(function(B){'use strict';B.poste=B.poste||{};
  const NOM='retro-ovale-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function alea(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Ovale tendu (maquette 05) : côtés légèrement aplatis, angles sans cassure.
  const CY=.161,CZ=.183,H=.065,W=.100;
  function contour(t){
    const c=Math.cos(t),s=Math.sin(t),k=(Math.abs(c)**2.65+Math.abs(s)**2.65)**(-1/2.65);
    return [H*s*k,W*c*k];
  }
  function point(x,r,t){const [y,z]=contour(t);return [x,CY+r*y,CZ+r*z];}
  // Maillage fermé orienté par construction. Normales pondérées par angle,
  // avec un repli local aux plis serrés pour ne jamais éclairer à l'envers.
  function emettre(p,pts,faces){
    const ns=pts.map(()=>[0,0,0]), fn=[];
    for(const f of faces){
      const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));fn.push(n);
      for(let j=0;j<3;j++){
        const a=sub(pts[f[(j+1)%3]],pts[f[j]]),b=sub(pts[f[(j+2)%3]],pts[f[j]]);
        ns[f[j]]=add(ns[f[j]],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const l=ns.map(unit);
    faces.forEach((f,i)=>p.tri.push([...f.map(j=>pts[j]),...f.map(j=>dot(l[j],fn[i])>.015?l[j]:fn[i])]));
  }
  // Profil axial : du nez (+x) vers le verre (-x), ou boucle de la lunette.
  function axial(p,profil,n,ferme=false){
    const pts=[],faces=[],rings=[];
    for(const [x,r] of profil){
      const ring=[];
      for(let j=0;j<(r===0?1:n);j++){ring.push(pts.length);pts.push(point(x,r,j*TAU/n));}
      rings.push(ring);
    }
    for(let k=0;k<rings.length-(ferme?0:1);k++){
      const a=rings[k],b=rings[(k+1)%rings.length];
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        if(a.length===1)faces.push([a[0],b[j],b[i]]);
        else if(b.length===1)faces.push([a[i],a[j],b[0]]);
        else faces.push([a[i],a[j],b[j]],[a[i],b[j],b[i]]);
      }
    }
    emettre(p,pts,faces);
  }
  // Tube profilé : les anneaux ont un repère transversal constant, les
  // extrémités sont obturées, le rayon longitudinal plus large que l'autre.
  function tube(p,sections,n){
    const axe=unit(sub(sections.at(-1)[0],sections[0][0]));
    const u=unit(sub([1,0,0],mul(axe,axe[0]))),v=cross(axe,u);
    const pts=[],f=[];
    for(const [c,a,b] of sections)for(let i=0;i<n;i++){
      const t=i*TAU/n;pts.push(add(c,add(mul(u,a*Math.cos(t)),mul(v,b*Math.sin(t)))));
    }
    for(let k=0;k<sections.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);
    }
    const a=pts.length;pts.push(sections[0][0],sections.at(-1)[0]);
    for(let i=0;i<n;i++){const j=(i+1)%n,k=(sections.length-1)*n;f.push([a,j,i],[a+1,k+i,k+j]);}
    emettre(p,pts,f);
  }
  // Minuscules éclats fermés, bas et allongés, tangents à leur support.
  function grain(p,c,n,u,a,b,h){
    const v=cross(n,u),pts=[add(c,mul(n,-h*.35)),add(c,mul(n,h))];
    for(let i=0;i<4;i++){const t=TAU*(i+.1)/4;pts.push(add(c,add(mul(u,a*Math.cos(t)),mul(v,b*Math.sin(t)))));}
    const f=[];for(let i=0;i<4;i++){const j=2+(i+1)%4;f.push([0,j,2+i],[1,2+i,j]);}emettre(p,pts,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:1,souplesse:0,rayon:.30,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(o.graine);
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const chrome=piece('coque-chrome',1.25,[.57,.54,.50]);
      const lunette=piece('lunette-chromee',1.25,[.72,.70,.65]);
      const joint=piece('joint-noir',7.25,[.022,.025,.026]);
      const miroir=piece('miroir',1.25,[.48,.51,.54]);
      const bras=piece('bras-rouge',16,[.42,.022,.016]);
      const pied=piece('semelle-et-jeu',7.375,[.032,.029,.026]);
      const fixation=piece('fixations',1.125,[.32,.30,.28]);
      const n=loin?12:48;
      // Coque emboutie bombée, creux réel derrière la glace ; épaisseur 1,6 mm.
      axial(chrome,loin?[[.044,0],[.035,.60],[.017,.91],[-.008,.982],[-.012,.960],[.014,.75],[.035,0]]:
        [[.044,0],[.037,.51],[.029,.72],[.018,.88],[.006,.963],[-.005,.984],[-.010,.983],[-.012,.965],[-.008,.950],[.006,.903],[.022,.70],[.034,.39],[.036,0]],n);
      // Lèvre extérieure roulée, fine ligne brillante autour du joint.
      axial(lunette,loin?[[-.012,1],[-.018,.98],[-.012,.95],[-.007,.97]]:
        [[-.008,.994],[-.012,1],[-.016,.991],[-.018,.975],[-.016,.956],[-.012,.951],[-.008,.967]],n,true);
      axial(joint,loin?[[-.012,.965],[-.016,.948],[-.013,.917],[-.009,.94]]:
        [[-.010,.964],[-.014,.961],[-.0165,.946],[-.016,.922],[-.012,.914],[-.009,.938]],loin?12:32,true);
      // Glace indépendante : bord derrière la lèvre de 2 mm, très légèrement convexe.
      axial(miroir,loin?[[.001,0],[-.004,.925],[-.014,.925],[-.0147,0]]:
        [[.001,0],[-.002,.63],[-.006,.929],[-.012,.929],[-.014,.920],[-.0146,.902],[-.0150,.47],[-.0152,0]],n);
      const a=[.006,.012,0],b=[.018,.122,Math.sqrt(.16**2-.11**2-.012**2)]; // axe 160 mm
      const t=(k)=>mix(a,b,k), s=(k,rx,rz)=>[t(k),rx,rz];
      tube(bras,loin?[s(0,.015,.010),s(.58,.011,.007),s(1,.018,.012)]:
        [s(0,.014,.009),s(.055,.016,.010),s(.22,.014,.009),s(.53,.011,.007),s(.79,.012,.008),s(.94,.016,.010),s(1,.018,.012)],loin?6:16);
      // Semelle oblongue au sol, liseré noir du jeu de montage et bague au pivot.
      tube(pied,[[[.006,0,0],.024,.016],[[.006,.005,0],.025,.0165],[[.006,.008,0],.020,.013]],loin?6:16);
      tube(fixation,[[[.006,.008,0],.018,.011],[[.006,.013,0],.016,.010]],loin?6:12);
      if(!loin){
        tube(fixation,[[t(.925),.0165,.011], [t(.953),.019,.013],[t(1),.019,.013]],12);
        for(const z of [-.012,.012])tube(fixation,[[[.006,.005,z],.0032,.0032],[[.006,.008,z],.0028,.0028]],8);
        const terni=piece('micro-piqures-chrome',1.125,[.32,.30,.27]);
        const poussiere=piece('poussiere-de-route',18.125,[.15,.115,.077]);
        const eclat=piece('eclats-peinture',1.125,[.36,.32,.28]);
        // Position des marques prélevée sur les vrais triangles, jamais en suspension.
        function marque(support,cible,filtre,a,b,h){
          const possibles=support.tri.filter(f=>filtre(mul(add(add(f[0],f[1]),f[2]),1/3)));
          const f=possibles[Math.floor(r()*possibles.length)];
          const u=unit(sub(f[1],f[0])),n=unit(cross(sub(f[1],f[0]),sub(f[2],f[0])));
          const k=.25+.20*r(),j=.22+.16*r();
          const c=add(mul(f[0],1-k-j),add(mul(f[1],k),mul(f[2],j)));
          grain(cible,c,n,u,a,b,h);
        }
        for(let i=0;i<16;i++)marque(lunette,i%4===0?poussiere:terni,
          c=>c[0]<-.013,.00045+.00065*r(),.00015+.00022*r(),.00010);
        // Poussière fine côté route sur le dessous de la coque.
        for(let i=0;i<8;i++)marque(chrome,poussiere,
          c=>c[0]>.012&&c[1]<CY-.028,.00035+.00045*r(),.00018+.00018*r(),.00009);
        // Quelques éclats sur l'arête avant du bras, pas un mouchetis uniforme.
        for(let i=0;i<7;i++)marque(bras,i%3===0?poussiere:eclat,
          c=>c[0]>.018&&c[1]>.032&&c[1]<.108,.00055+.001*r(),.00022+.00025*r(),.00015);
      }else{
        // Variation discrète, même silhouette et mêmes pièces structurelles.
        chrome.couleur[0]+=(r()-.5)*.012;
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
