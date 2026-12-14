(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='feuillu-miniature-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque enveloppe est fermee et orientee; lissage pondere par l'angle.
  function mesh(p,v,f){
    const n=v.map(()=>[0,0,0]);
    for(const ids of f){
      const a=v[ids[0]],b=v[ids[1]],c=v[ids[2]],d=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const i=ids[j],u=sub(v[ids[(j+1)%3]],v[i]),w=sub(v[ids[(j+2)%3]],v[i]);
        n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
      }
    }
    const nn=n.map(unit);
    for(const [a,b,c] of f){const face=unit(cross(sub(v[b],v[a]),sub(v[c],v[a])));
      // Aux plis tres aigus, on conserve une normale dans l'hemisphere externe.
      const normal=i=>dot(nn[i],face)>.015?nn[i]:unit(add(nn[i],mul(face,1.05-dot(nn[i],face))));
      p.tri.push([v[a],v[b],v[c],normal(a),normal(b),normal(c)]);
    }
  }
  // Tube effile, anneaux dans le repere perpendiculaire a l'axe du rameau.
  function tube(p,centres,rayons,k,phase){
    const w=unit(sub(centres[centres.length-1],centres[0]));
    const u=unit(cross(Math.abs(w[1])>.9?[0,0,1]:[0,1,0],w)),v=cross(w,u);
    const pts=[],fs=[];
    for(let j=0;j<centres.length;j++)for(let i=0;i<k;i++){
      const a=phase+i*TAU/k,r=rayons[j]*(1+.10*Math.cos(3*a+.4*j));
      let q=add(centres[j],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));
      if(j===0&&centres[0][1]===0)q[1]=0;
      pts.push(q);
    }
    for(let j=0;j<centres.length-1;j++)for(let i=0;i<k;i++){
      const a=j*k+i,b=j*k+(i+1)%k;fs.push([a,b,b+k],[a,b+k,a+k]);
    }
    const off=(centres.length-1)*k;
    for(let i=1;i<k-1;i++)fs.push([0,i+1,i],[off,off+i,off+i+1]);
    mesh(p,pts,fs);
  }
  // Couronne en lobes, non spheriques : anneaux decales, silhouette dechiquetee.
  function lobe(p,c,r,k,rings,phase,rand,rough){
    const pts=[add(c,[0,-r[1],0])],fs=[];
    for(let j=0;j<rings;j++){
      const lat=-Math.PI/2+Math.PI*(j+1)/(rings+1),cl=Math.cos(lat),sl=Math.sin(lat);
      for(let i=0;i<k;i++){
        const a=phase+i*TAU/k+.12*Math.sin(j+phase),d=1+rough*(rand()-.5);
        pts.push(add(c,[r[0]*cl*Math.cos(a)*d,r[1]*(sl+.09*cl*Math.sin(3*a+phase)),r[2]*cl*Math.sin(a)*d]));
      }
    }
    const top=pts.length;pts.push(add(c,[.06*r[0],r[1],-.04*r[2]]));
    for(let i=0;i<k;i++){
      const next=(i+1)%k;fs.push([0,1+i,1+next]);
      for(let j=0;j<rings-1;j++){
        const a=1+j*k+i,b=1+j*k+next;fs.push([a,a+k,b+k],[a,b+k,b]);
      }
      fs.push([top,1+(rings-1)*k+next,1+(rings-1)*k+i]);
    }
    mesh(p,pts,fs);
  }
  // Bouquets en petits volumes aplatis tangents a l'enveloppe, pas en aiguilles.
  function bouquet(p,c,dir,largeur,epaisseur,longueur,phase){
    const n=unit(dir),u=unit(cross(Math.abs(n[1])>.9?[1,0,0]:[0,1,0],n)),v=cross(n,u);
    const w=add(mul(u,Math.cos(phase)),mul(v,Math.sin(phase))),a=cross(n,w);
    const pts=[add(c,mul(w,-longueur*.78)),add(c,mul(w,longueur)),add(c,mul(a,largeur)),add(c,mul(n,epaisseur)),add(c,mul(a,-largeur)),add(c,mul(n,-epaisseur))],fs=[];
    for(let i=0;i<4;i++){const j=2+i,k=2+(i+1)%4;fs.push([0,k,j],[1,j,k]);}mesh(p,pts,fs);
  }
  const palettes={
    automne:[[.022,.031,.007],[.055,.061,.012],[.150,.096,.016],[.30,.175,.028],[.62,.36,.06]],
    ete:[[.020,.038,.007],[.039,.073,.012],[.065,.104,.019],[.11,.16,.031],[.21,.26,.056]],
    printemps:[[.030,.052,.009],[.065,.100,.015],[.12,.16,.025],[.18,.24,.046],[.29,.34,.075]],
    hiver:[[.055,.035,.012],[.085,.053,.015],[.13,.073,.023],[.19,.10,.03],[.26,.14,.037]]
  };
  B.poste[NOM]={placement:{recul:[1.2,8],pas:.76,souplesse:.20,rayon:.46,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
      const s=seed(o.graine),r=rng(s),phase=r()*TAU;
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],index=Object.create(null);
      const piece=(nom,mat,couleur)=>index[nom]||(pieces.push(index[nom]={nom:'poste-'+NOM+'-'+nom,mat,couleur:couleur.slice(),groupe:NOM,tri:[]}),index[nom]);
      const bois=piece('tronc',26,[.050,.036,.026]);
      const rameau=()=>piece('rameaux',26,[.070,.048,.029]);
      const feuille=i=>piece('feuillage-'+i,27,palettes[saison][i]);
      const orient=(x,y,z)=>[x*Math.cos(phase)-z*Math.sin(phase)+.024*vent*y*y,y,x*Math.sin(phase)+z*Math.cos(phase)];
      const pied=orient(0,0,0),bas=orient(.009,.10,-.009),fourche=orient(-.012,.35,.006),haut=orient(.025,.69,.012);
      tube(bois,loin?[pied,fourche,haut]:[pied,bas,fourche,haut],loin?[.033,.019,.005]:[.037,.026,.019,.005],loin?4:8,phase);
      // Trois charpentieres desaxees; cotes approximees sur la maquette 02.
      const masses=[[-.146,.626,.045,.183,.224,.164],[.135,.680,.061,.174,.213,.163],[.012,.794,-.100,.158,.206,.151]];
      for(let i=0;i<3;i++){
        const rr=rng(s^Math.imul(i+1,0x9e3779b1)),m=masses[i];
        const c=orient(m[0]+.018*(rr()-.5),m[1]+(i===2?0:.025*(rr()-.5)),m[2]+.025*(rr()-.5));
        const depart=mix(fourche,haut,.13+i*.24),coude=mix(depart,c,.55),fin=mix(coude,c,.86);
        tube(rameau(),loin?[depart,fin]:[depart,coude,fin],loin?[.011,.003]:[.014,.009,.0025],loin?3:5,phase+i);
        if(!loin)for(let j=0;j<1;j++){
          const a=phase+i*2.4+j*2.7,b=mix(coude,c,.33+j*.23),q=add(c,[.115*Math.cos(a),.095*(j?1:-.12),.115*Math.sin(a)]);
          tube(rameau(),[b,q],[.005,.0015],3,a);
        }
        if(saison==='hiver'){
          // Les trois masses disparaissent en hiver, les ramilles restent.
          for(let j=0;j<(loin?2:7);j++){
            const a=j*2.4+phase,base=mix(coude,c,.25+.65*rr()),q=add(c,[.13*Math.cos(a),.09+.085*rr(),.13*Math.sin(a)]);
            tube(rameau(),[base,q],[.003,.0009],3,a);
          }
          continue;
        }
        const taille=saison==='printemps'?.91:1;
        const rad=[m[3]*taille,m[4]*taille,m[5]*taille];
        // Trois coeurs compacts caches dans des houppes plus petites, non des boules nues.
        lobe(feuille(i===2?1:0),c,loin?rad:mul(rad,.74),6,2,phase+i*.87,rr,loin?.35:.46);
        const n=loin?(i===2?2:1):8;
        for(let j=0;j<n;j++){
          const a=phase+i*2.1+j*2.39996,sl=loin?(.40+.30*j):(-.64+1.50*(j+.5)/n),cl=Math.sqrt(1-sl*sl);
          const q=add(c,[rad[0]*.78*cl*Math.cos(a),rad[1]*.83*sl,rad[2]*.78*cl*Math.sin(a)]);
          const tone=loin?(j===0?2:3):((j+i)%7===0?3:(j+i)%3===0?2:(j+i)%2);
          lobe(feuille(tone),q,loin?[.106,.102,.091]:[.075+.027*rr(),.077+.035*rr(),.071+.026*rr()],loin?4:6,1,a,rr,.46);
        }
        if(!loin)for(let j=0;j<15;j++){
          const a=phase+i*.81+j*2.399963,sl=-.62+1.54*(j+.5)/15,cl=Math.sqrt(1-sl*sl);
          const dir=[cl*Math.cos(a),sl,cl*Math.sin(a)];
          const q=add(c,[rad[0]*dir[0]*(.89+.14*rr()),rad[1]*dir[1]*(.95+.10*rr()),rad[2]*dir[2]*(.89+.14*rr())]);
          bouquet(feuille(1+((j+i*2)%4)),q,dir,.023+.014*rr(),.008+.007*rr(),.028+.016*rr(),rr()*TAU);
        }
      }
      // Hauteur de catalogue exactement 1 m en feuillage, independante de la graine.
      // Echelle uniforme, donc les normales ne sont pas modifiees.
      if(saison!=='hiver'){
        let h=0;const points=new Set();
        for(const p of pieces)for(const t of p.tri)for(let j=0;j<3;j++){points.add(t[j]);h=Math.max(h,t[j][1]);}
        for(const p of points)for(let j=0;j<3;j++)p[j]/=h;
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
