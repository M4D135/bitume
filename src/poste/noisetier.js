(function(B){
  'use strict';
  B.poste=B.poste||{};
  // Corylus avellana : cépée, feuilles cordiformes dentées, involucres et chatons.
  // Axes métriques x avant, y haut, z droite. Toutes les couleurs sont linéaires.
  const TAU=2*Math.PI, Y=[0,1,0];
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dir=a=>[Math.cos(a),0,Math.sin(a)];
  const palettes={
    printemps:[[.079,.175,.026],[.115,.222,.037],[.056,.129,.019],[.153,.252,.047]],
    ete:[[.037,.101,.017],[.055,.141,.024],[.081,.169,.029],[.108,.186,.035]],
    automne:[[.252,.208,.032],[.405,.284,.044],[.115,.144,.024],[.305,.141,.032]],
    hiver:[]
  };
  function rng(seed){
    let s=typeof seed==='number'&&Number.isFinite(seed)?seed>>>0:2166136261;
    if(typeof seed==='string')for(let i=0;i<seed.length;i++)s=Math.imul(s^seed.charCodeAt(i),16777619)>>>0;
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  function axes(w){const u=unit(cross(Math.abs(w[1])>.94?[1,0,0]:Y,w));return [u,cross(w,u)];}
  // Lissage angulaire par secteur ; un pli (bord de feuille ou bout de tige)
  // conserve ses deux normales distinctes, mais jamais de fente géométrique.
  function surface(piece,p,faces){
    const sums=p.map(()=>[0,0,0]);
    const normals=faces.map(f=>unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]))));
    faces.forEach((f,i)=>f.forEach((k,j)=>{
      const a=sub(p[f[(j+1)%3]],p[k]),b=sub(p[f[(j+2)%3]],p[k]);
      sums[k]=add(sums[k],mul(normals[i],Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
    }));
    faces.forEach((f,i)=>piece.tri.push([...f.map(k=>p[k]),...f.map(k=>{
      const n=Math.hypot(...sums[k])>1e-12?unit(sums[k]):normals[i];
      // Les dents rentrantes peuvent produire une normale moyenne tangente.
      return dot(n,normals[i])>1e-6?n:unit(add(n,mul(normals[i],1.01-dot(n,normals[i]))));
    })]));
  }
  // Tube effilé fermé, anneaux continus et premier anneau exactement au sol.
  function tube(piece,centres,rayons,cotes,phase,sol=false){
    const p=[],f=[],caps=[];
    centres.forEach((c,i)=>{
      const w=sol&&i===0?Y:unit(sub(centres[Math.min(i+1,centres.length-1)],centres[Math.max(0,i-1)]));
      // Repère stable autour de l'axe global x ; évite toute torsion de 180°.
      const u=unit(cross(Math.abs(w[0])>.94?[0,0,1]:[1,0,0],w)),v=cross(w,u);
      for(let j=0;j<cotes;j++){
        const a=phase+j*TAU/cotes;
        p.push(add(c,add(mul(u,rayons[i]*Math.cos(a)),mul(v,rayons[i]*Math.sin(a)))));
      }
    });
    for(let i=0;i<centres.length-1;i++)for(let j=0;j<cotes;j++){
      const a=i*cotes+j,b=i*cotes+(j+1)%cotes,c=b+cotes,d=a+cotes;
      f.push([a,b,c],[a,c,d]);
    }
    surface(piece,p,f);
    const end=p.length-cotes;
    for(let j=1;j<cotes-1;j++)caps.push([0,j+1,j],[end,end+j,end+j+1]);
    surface(piece,p,caps);
  }
  // Forme cordiforme : sinus basal, lobes, dents alternées, pointe acuminée.
  // La nervure centrale se traduit par une courbure réelle, sans texture.
  function feuille(piece,base,d,longueur,largeur,roulis,detail){
    let u=unit(cross(Math.abs(d[1])>.94?[1,0,0]:Y,d)),n=cross(d,u);
    u=add(mul(u,Math.cos(roulis)),mul(n,Math.sin(roulis)));n=cross(d,u);
    const bord=[[0,0]], contour=detail===2?[[-.025,.34],[.17,.87],[.26,.73],[.39,1],[.48,.79],[.62,.89],[.77,.51]]:detail===1?[[.19,.82],[.52,1]]:[[.32,1]];
    bord.push(...contour,[1,0]);
    for(let i=contour.length-1;i>=0;i--)bord.push([contour[i][0]+(detail===2?.012:0),-contour[i][1]*.94]);
    const p=bord.map(([t,l])=>add(base,add(mul(d,t*longueur),add(mul(u,l*largeur),mul(n,longueur*(.046*Math.sin(Math.PI*t)-.070*Math.abs(l)-.06*t*t))))));
    const milieu=add(base,add(mul(d,longueur*.43),mul(n,longueur*.035)));
    const haut=p.length,bas=haut+1;
    p.push(add(milieu,mul(n,longueur*.046)),add(milieu,mul(n,-longueur*.025)));
    const ymax=Math.max(...p.map(v=>v[1]));
    if(ymax>3.5){const s=(3.5-base[1])/(ymax-base[1]);for(const v of p)v[1]=base[1]+(v[1]-base[1])*s;}
    const a=[],b=[];for(let i=0;i<haut;i++){const j=(i+1)%haut;a.push([haut,j,i]);b.push([bas,i,j]);}
    surface(piece,p,a);surface(piece,p,b);
  }
  // Fuseau fermé : enveloppe d'une noisette, coque ou chaton cylindroïde.
  function fuseau(piece,c,w,h,r,cotes,phase){
    const [u,v]=axes(w),p=[add(c,mul(w,-h*.5)),add(c,mul(w,h*.5))],f=[];
    for(let j=0;j<cotes;j++){
      const a=phase+j*TAU/cotes;p.push(add(c,add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));
    }
    for(let j=0;j<cotes;j++){const a=j+2,b=(j+1)%cotes+2;f.push([0,b,a],[1,a,b]);}
    surface(piece,p,f);
  }
  B.poste['noisetier']={
    placement:{recul:[2.15,4.5],pas:3.7,souplesse:.74,rayon:2.15,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
      const r=rng(o.graine),pieces=[],par=Object.create(null);
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const piece=(nom,mat,couleur)=>par[nom]||(pieces.push(par[nom]={nom:'poste-noisetier-'+nom,mat,couleur:couleur.slice(),groupe:'noisetier',tri:[]}),par[nom]);
      const bois=piece('tronc',26,[.083,.061,.041]),jeune=piece('rameaux',26,[.116,.084,.049]);
      const teinte=i=>piece('feuille-'+i,27,palettes[saison][i]);
      const orientation=r()*TAU, graines=Array.from({length:8},()=>Math.floor(r()*4294967296));
      const plie=p=>add(p,[.16*vent*(p[1]/3.5)**2,0,.045*vent*(p[1]/3.5)**2]);
      const fruits=[];
      for(let i=0;i<8;i++){
        const r=rng(graines[i]);
        const a=orientation+i*2.39996323+(r()-.5)*.54,rad=dir(a),tang=dir(a+Math.PI/2);
        const h=i===0?3.5:2.58+.76*r(),ecart=i===0?.28:.49+.50*r();
        const pied=mul(rad,.055+.13*r());
        const courbe=t=>plie(add(add(pied,mul(rad,ecart*t**1.65)),add(mul(tang,.23*Math.sin(t*Math.PI)*rCourbe),[0,h*t,0])));
        const rCourbe=2*r()-1,ep=.018+.014*r();
        const noeuds=loin?[0,.49,1]:[0,.28,.62,1],points=noeuds.map(courbe);
        const axe=t=>{let k=0;while(k<noeuds.length-2&&t>noeuds[k+1])k++;return mix(points[k],points[k+1],(t-noeuds[k])/(noeuds[k+1]-noeuds[k]));};
        tube(bois,points,(loin?[1,.58,.07]:[1,.76,.38,.07]).map(v=>ep*v),loin?3:5,a,true);
        const grainesBranches=Array.from({length:4},()=>Math.floor(r()*4294967296));
        for(let j=0;j<4;j++){
          const r=rng(grainesBranches[j]);
          const t=[.23,.44,.65,.92][j]+(r()-.5)*.11;
          const start=axe(t),az=a+(j%2?1:-1)*(.30+1.35*r()),d=dir(az);
          const len=[.68,.92,.78,.39][j]*(.80+.35*r());
          const end=add(start,add(mul(d,len),[0,[.51,.49,.42,.23][j]*(.78+.40*r()),0]));
          const bout=end.map((v,k)=>k===1?Math.min(v,3.38):v);
          if(loin&&j%2!==i%2)continue;
          fruits.push([bout,az,i,j]);
          tube(jeune,[start,bout],[.0075*(1-.12*j),.0014],3,az);
          if(saison==='hiver')continue;
          const nb=loin?(i<4&&j<2?2:1):8+(i+j)%2;
          for(let k=0;k<nb;k++){
            if(!loin&&k===3&&i<4&&j===1)continue;
            const f=loin?.57+.34*k:.09+.112*k;
            const surTige=!loin&&(k===0||k===2);
            const p=surTige?axe(j===3&&k===2?.997:Math.min(.989,t+(k===0?-.042:.072))):mix(start,bout,f),side=k%2?-1:1,theta=az+side*(.66+.8*r())+(r()-.5)*.25+(surTige?Math.PI*.73:0);
            let direction=unit(add(dir(theta),[0,-.72+1.50*r(),0]));
            // Les bouquets périphériques s'ouvrent vers la lumière, les feuilles
            // internes restent plus horizontales. Pas de couronne sphérique.
            const l=(loin?.43:(k===7?.175+.05*r():.218+.09*r()))*(saison==='printemps'?.81:1);
            if(p[1]+l*direction[1]>3.5)direction=unit([direction[0],-.12,direction[2]]);
            feuille(teinte((i+j+k+(r()<.21?1:0))%4),p,direction,l,l*(.40+.10*r()),(r()-.5)*2.1,loin?0:k===7?2:(k===3||k===4||k===5||k===6?1:0));
          }
        }
      }
      // Les fruits restent fixés aux extrémités, jamais en suspension isolée.
      if(saison==='ete'||saison==='automne'){
        const coque=piece('noisettes',26,saison==='ete'?[.188,.246,.059]:[.246,.112,.033]);
        const enveloppe=piece('involucres',27,saison==='ete'?[.089,.179,.034]:[.139,.122,.027]);
        for(let k=0;k<(loin?2:5);k++){
          const [p,a]=fruits[k*5+2],d=dir(a+Math.PI/2);
          if(!loin)tube(jeune,[p,add(p,[0,-.026,0])],[.003,.0015],3,a);
          for(let j=0;j<(loin?1:2);j++){
            const c=add(p,add(mul(d,loin?0:(j-.5)*.021),[0,-.023,0]));
            fuseau(enveloppe,c,Y,.037,.014,4,a);
            fuseau(coque,add(c,[0,-.014,0]),Y,.028,.012,loin?4:6,a+.4);
          }
        }
      }else{
        const chaton=piece('chatons',27,saison==='hiver'?[.175,.113,.029]:[.308,.227,.057]);
        for(let k=0;k<(loin?3:16);k++){
          const [p,a]=fruits[(k*7+1)%fruits.length],d=dir(a);
          const h=(saison==='hiver'?.045:.085)+.032*r(),w=unit(add([0,-1,0],mul(d,.13)));
          fuseau(chaton,add(p,mul(w,h*.5)),w,h,.007,4,a);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
