(function(B){'use strict';B.poste=B.poste||{};
  const NOM='chene-sombre-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(x){
    if(typeof x==='number'&&Number.isFinite(x))return x>>>0;
    if(typeof x==='string'){let h=2166136261;for(let i=0;i<x.length;i++)h=Math.imul(h^x.charCodeAt(i),16777619);return h>>>0;}
    return 450;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par angle, indépendantes sur les deux faces du limbe mince.
  function mesh(p,v,f,pli){
    const n=v.map(()=>[0,0,0]), fn=[];
    for(const t of f){const d=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));fn.push(d);
      for(let j=0;j<3;j++){const i=t[j],a=sub(v[t[(j+1)%3]],v[i]),b=sub(v[t[(j+2)%3]],v[i]);n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const ns=n.map(a=>Math.hypot(...a)>1e-12?unit(a):[0,1,0]);
    f.forEach((t,k)=>{const d=fn[k];p.tri.push([...t.map(i=>v[i]),...t.map(i=>pli||dot(ns[i],d)<.08?d:ns[i])]);});
  }
  // Sections successives avec repère transporté, sillons longitudinaux vrillés.
  function tube(p,pts,rs,cotes,r,relief,sol){
    const v=[],f=[],phase=r()*TAU, ridges=Array.from({length:cotes},()=>r()), twist=(r()-.5)*.24;
    let u;
    for(let k=0;k<pts.length;k++){
      const w=unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(0,k-1)]));
      if(!u)u=unit(cross(Math.abs(w[1])>.86?[1,0,0]:[0,1,0],w));
      else u=unit(sub(u,mul(w,dot(w,u))));
      const b=cross(w,u);
      for(let j=0;j<cotes;j++){
        const a=phase+j*TAU/cotes+twist*Math.sin(k*.42), rr=rs[k]*(1+relief*(.65*Math.sin(j*2.6+.4*Math.sin(k*.7+j))+.7*(ridges[j]-.5)));
        const x=add(pts[k],add(mul(u,rr*Math.cos(a)),mul(b,rr*Math.sin(a))));
        if(sol)x[1]=k===0&&pts[0][1]===0?0:Math.max(0,x[1]);v.push(x);
      }
    }
    for(let k=0;k<pts.length-1;k++)for(let j=0;j<cotes;j++){
      const a=k*cotes+j,b=k*cotes+(j+1)%cotes,c=b+cotes,d=a+cotes;f.push([a,b,d],[b,c,d]);}
    const a=v.length,b=a+1;v.push(pts[0].slice(),pts[pts.length-1].slice());if(sol&&pts[0][1]===0)v[a][1]=0;
    for(let j=0;j<cotes;j++){const k=(j+1)%cotes,z=(pts.length-1)*cotes;f.push([a,k,j],[b,z+j,z+k]);}
    mesh(p,v,f,false);
  }
  // Limbe fermé, lobes alternés et nervure bombée : aucune carte alpha.
  function feuille(p,c,d,long,larg,angle,lod,r){
    const w=unit(d), a=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0])), b=cross(w,a);
    const u=add(mul(a,Math.cos(angle)),mul(b,Math.sin(angle))), n=cross(w,u);
    const contour=lod===0?[[0,0],[.27,-.66],[.42,-.45],[.64,-1],[1,0],[.67,.88],[.43,.48],[.22,.65]]:lod===1?[[0,0],[.31,-.85],[.72,-.72],[1,0],[.72,.72],[.31,.85]]:lod===3?[[0,0],[.32,-.80],[.72,-.83],[1,0],[.51,.91]]:[[0,0],[.48,-1],[1,0],[.48,1]];
    const bend=(r()-.30)*long*.16, asym=.85+r()*.3;
    const v=contour.map(([t,s])=>add(c,add(mul(w,long*(t-.48)),add(mul(u,larg*s*(s>0?asym:1)),mul(n,bend*t*t-larg*.14*Math.abs(s))))));
    const k=v.length, mid=add(c,mul(n,bend*.25));v.push(add(mid,mul(n,larg*.11)),add(mid,mul(n,-larg*.033)));
    // Le contour est antihoraire dans le repère (w,u), donc sommet avant dessous.
    const dessus=[],dessous=[];for(let j=0;j<k;j++){const i=(j+1)%k;dessus.push([k,j,i]);dessous.push([k+1,i,j]);}
    mesh(p,v,dessus,false);mesh(p,v,dessous,false);
  }
  B.poste[NOM]={placement:{recul:[2.4,9],pas:10.8,souplesse:.20,rayon:9.2,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), lod=o.niveau===2?2:o.niveau===1?1:0;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[], par={};
      const pal={automne:[[.022,.031,.007],[.039,.044,.010],[.073,.046,.017],[.128,.074,.021],[.043,.028,.012]],
        printemps:[[.031,.057,.009],[.066,.105,.019],[.095,.148,.026],[.15,.20,.039],[.028,.051,.011]],
        ete:[[.018,.032,.006],[.028,.049,.008],[.048,.077,.012],[.074,.108,.017],[.025,.038,.007]],
        hiver:[[.055,.031,.012],[.079,.044,.016],[.11,.062,.022],[.145,.082,.029],[.042,.024,.009]]}[saison];
      function piece(n,mat,couleur){if(!par[n]){par[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[n]);}return par[n];}
      const tronc=piece('tronc',26,[.025,.017,.012]), bois=piece('charpente',26,[.035,.024,.016]);
      const r=rng(s^0x9e3779b9), incl=[(r()-.5)*.70,0,(r()-.5)*.65], phase=r()*TAU;
      function axe(h){const t=h/16;return [incl[0]*t+.48*Math.sin(t*5.2)*t,h,incl[2]*t+.39*Math.sin(t*4.4+phase)*t];}
      function rayon(h){return .35*Math.pow(Math.max(.015,1-(h-1.3)/15),.79);}
      const hs=lod===0?[0,.15,.4,.8,1.3,2,2.7,3.5,4.4,5.5,6.6,7.8,9,10.3,11.6,12.8,14,15.1,15.77]:lod===1?[0,.35,1.3,3,5.5,8,10.6,13,15.77]:[0,1.3,5.5,10.5,15.77];
      tube(tronc,hs.map(axe),hs.map(h=>h===0?.55:h===.15?.48:h===.4?.40:rayon(h)),[24,10,5][lod],rng(s^712),[.26,.09,.04][lod],true);
      // Contreforts courts et irréguliers, enterrés à leur extrémité.
      if(lod<2)for(let i=0;i<(lod===0?6:3);i++){
        const q=rng(s^Math.imul(i+1,3533)),a=phase+i*TAU/6+.35*(q()-.5),d=[Math.cos(a),0,Math.sin(a)],l=.7+.65*q();
        tube(tronc,[add(axe(.46),mul(d,.16)),add([0,.17,0],mul(d,l*.54)),add([0,.052,0],mul(d,l))],[.17,.125,.027],lod===0?7:4,q,.13,true);
      }
      const bouquets=[];
      function bouquet(c,d,q){bouquets.push({c,d,seed:(q()*4294967296)>>>0});}
      // Neuf charpentières décalées en hauteur, prolongées de coudes et fourches.
      for(let i=0;i<9;i++){
        const q=rng(s^Math.imul(i+1,0x85ebca6b)),a=phase+i*2.399963+.55*(q()-.5), d=[Math.cos(a),0,Math.sin(a)], lat=[-d[2],0,d[0]];
        const h=[5.1,5.9,7.1,7.8,8.5,9.3,10.5,11.2,12.5][i]+.65*(q()-.5), L=([4.3,5.15,5.45,5.5,5.2,5.4,4.7,4.0,3.3][i])*(.87+.22*q()), rise=1.2+1.65*q()+(i>5?.5:0), side=(q()-.5)*2.1;
        const A=axe(h), C=add(A,add(mul(d,L*.30),[0,.34+.21*q(),0])), D=add(A,add(mul(d,L*.67),add(mul(lat,side*.4),[0,rise*.46,0]))), E=add(A,add(mul(d,L),add(mul(lat,side),[0,rise,0])));
        const R=rayon(h)*(.76+.18*q());
        if(lod<2||i%2===0&&i!==8)tube(bois,lod===0?[A,C,mix(C,D,.42),D,E]:lod===1?[A,C,D,E]:[A,D,E],lod===0?[R,R*.79,R*.58,R*.46,.025]:lod===1?[R,R*.73,R*.43,.025]:[R,R*.42,.025],[9,5,4][lod],rng(s^Math.imul(i+1,997)),[.15,.07,0][lod],false);
        for(let j=0;j<4;j++){
          const T=j===3?mix(D,E,.84):mix(C,E,.20+j*.21), sign=j%2?1:-1, angle=a+sign*(.65+.65*q());
          const dir=[Math.cos(angle),0,Math.sin(angle)], len=(1.1+1.30*q())*(j===3?.79:1), up=.65+1.20*q();
          const M=add(T,add(mul(dir,len*.46),[0,up*.24,0])), F=add(T,add(mul(dir,len),[0,up,0]));F[1]=Math.min(F[1],15.22);
          if(lod===0||lod===1&&j%2===0)tube(bois,[T,M,F],[R*(.36-.04*j),R*.15,.012],lod===0?5:3,rng(s^Math.imul(i*4+j+1,5519)),.08,false);
          // Deux bouquets près de la fourche, deux aux extrémités, avec des vides.
          for(let k=0;k<4;k++){
            const az=angle+(k-1.5)*.85+.45*(q()-.5), dr=[Math.cos(az),0,Math.sin(az)];
            const P=add(mix(M,F,.35+.20*k),add(mul(dr,.38+.53*q()),[0,(q()-.35)*.85,0]));P[1]=Math.min(P[1],15.36);
            bouquet(P,dr,q);
          }
        }
        if(i<8)for(let k=0;k<2;k++){
          const dr=mul(lat,k?1:-1), P=add(mix(C,D,.35+.4*k),add(mul(dr,.55+.46*q()),[0,.62+.6*q(),0]));
          bouquet(P,dr,q);
        }
      }
      // Petite cime irrégulière, jamais un dôme uniforme.
      for(let i=0;i<9;i++){
        const q=rng(s^Math.imul(i+1,43171)),a=phase+i*2.399963,dr=[Math.cos(a),0,Math.sin(a)];
        const P=add(axe(14.68+.88*q()),mul(dr,.42+.98*q()));
        if(lod===0&&i%2===0)tube(bois,[axe(P[1]-.65),P],[.031,.009],4,rng(s^Math.imul(i+1,231)),.06,false);
        bouquet(P,dr,q);
      }
      // Sélection et taille des bouquets par LOD ; pas de changement de charpente.
      bouquets.forEach(({c,d,seed:bs},i)=>{
        if(lod===2&&i%4!==0)return;
        const q=rng(bs), teinte=Math.floor(q()*5), taille=.76+.40*q();
        if(saison==='hiver'&&q()>.10)return;
        const count=lod===0?6:1;
        for(let j=0;j<count;j++){
          const t=j%3===2?(teinte+1+Math.floor(q()*3))%5:teinte, p=piece('feuilles-'+t,27,pal[t]);
          const a=q()*TAU, u=[Math.cos(a),0,Math.sin(a)], w=unit(add(add(mul(d,.60),mul(u,.70)),[0,.08+.65*(q()-.5),0]));
          const P=add(c,add(mul(u,(.12+.73*q())*(lod===0?1:.35)),[0,.96*(q()-.5),vent*.15*(c[1]/16)]));
          const scale=taille*(.64+.70*q())*(lod===0?1:lod===1?1.82:2.65);
          feuille(p,P,w,.88*scale,.31*scale,q()*TAU,lod===0?(j===0?0:j===5?2:3):lod,q);
        }
      });
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
