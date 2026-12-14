(function(B){'use strict';B.poste=B.poste||{};
  const NOM='bouquet-feuilles-or-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const polar=a=>[Math.cos(a),0,Math.sin(a)];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 448;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palettes={
    automne:[[.150,.096,.016],[.34,.182,.025],[.62,.36,.06],[.022,.031,.007]],
    printemps:[[.115,.183,.035],[.19,.28,.053],[.32,.42,.09],[.035,.069,.014]],
    ete:[[.039,.078,.012],[.074,.133,.019],[.135,.207,.032],[.022,.042,.007]]
  };
  // Deux nappes courbes jointes au bord effilé. Les normales moyennées
  // restent séparées au bord : une feuille mince ne doit pas s'ombrer comme une pierre.
  function nappe(piece,centre,bord,inverse){
    const n=bord.length,faces=[];
    for(let i=0;i<n;i++){
      const a=bord[i],b=bord[(i+1)%n];
      faces.push(unit(cross(sub(a,centre),sub(b,centre))));
    }
    const nc=unit(faces.reduce(add,[0,0,0]));
    const nn=faces.map((v,i)=>unit(add(v,faces[(i+n-1)%n])));
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      piece.tri.push(inverse?[centre,bord[j],bord[i],mul(nc,-1),mul(nn[j],-1),mul(nn[i],-1)]:[centre,bord[i],bord[j],nc,nn[i],nn[j]]);
    }
  }
  function feuille(piece,base,d,longueur,r,loin){
    const lateral=unit(cross(d,[0,1,0])), haut=cross(lateral,d);
    const roulis=(r()-.5)*2.65, u=add(mul(lateral,Math.cos(roulis)),mul(haut,Math.sin(roulis))), v=cross(u,d);
    // Nervure bombée, lobes alternés, pointes retombantes ; les bords
    // ne sont jamais coplanaires. Longueur nominale du limbe 6 à 9 cm.
    const largeur=.67+.47*r(), cambrure=.12+.09*r(), vrille=(r()-.5)*.24;
    const decoupe=.43+.57*r();
    const dessin=loin?[[0,0],[.46,.43],[0,1],[-.43,.48]]:
      [[0,0],[.32,.23],[.25,.39],[.45,.60],[.22,.69],[0,1],[-.23,.68],[-.44,.58],[-.26,.39],[-.33,.23]];
    const bord=dessin.map(([x,y],i)=>{
      const creux=i===2||i===4||i===6||i===8;
      const a=x*largeur*(.86+.28*r())*(creux&&!loin?1+(1-decoupe)*.70:1), t=y===0||y===1?y:y+(.5-r())*.045;
      const pli=-cambrure*t*t-.16*Math.abs(a)+vrille*a*t+(i===0?0:(r()-.5)*.045);
      return add(base,mul(add(add(mul(u,a),mul(d,t)),mul(v,pli)),longueur));
    });
    const c=add(base,mul(add(mul(d,.46),mul(v,.085-cambrure*.21)),longueur));
    nappe(piece,add(c,mul(v,longueur*.011)),bord,false);
    nappe(piece,sub(c,mul(v,longueur*.011)),bord,true);
  }
  // Prismes triangulaires fermés, normales continues sur les flancs et
  // indépendantes aux coupes. Le premier anneau repose sur y=0.
  function tige(piece,a,b,rayon,fin,angle,sol){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    const p=[],f=[[0,2,1],[3,4,5]];
    for(let k=0;k<2;k++)for(let i=0;i<3;i++){
      const t=angle+i*TAU/3,rr=k?fin:rayon;
      const radial=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
      if(sol&&!k)radial[1]=0;
      p.push(add(k?b:a,mul(radial,rr)));
    }
    for(let i=0;i<3;i++){const j=(i+1)%3;f.push([i,j,j+3],[i,j+3,i+3]);}
    volume(piece,p,f,true);
  }
  function volume(piece,p,f,coupes){
    const c=mul(p.reduce(add,[0,0,0]),1/p.length), acc=p.map(()=>[0,0,0]);
    const faces=f.map((ix,k)=>{
      const t=ix.slice();let n=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(dot(n,sub(p[t[0]],c))<0){[t[1],t[2]]=[t[2],t[1]];n=mul(n,-1);}
      n=unit(n);if(!coupes||k>=2)for(const i of t)acc[i]=add(acc[i],n);
      return [t,n];
    });
    for(let k=0;k<faces.length;k++){
      const [t,n]=faces[k],ns=t.map(i=>{if(coupes&&k<2)return n;const l=unit(acc[i]);return dot(l,n)>1e-6?l:n;});
      piece.tri.push([...t.map(i=>p[i]),...ns]);
    }
  }
  function pointe(piece,a,b,r,sol){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    const p=[b];for(let i=0;i<3;i++){const t=i*TAU/3;const radial=add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)));if(sol)radial[1]=0;p.push(add(a,radial));}
    volume(piece,p,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]],false);
  }
  B.poste[NOM]={
    placement:{recul:[2,12],pas:.9,souplesse:.74,rayon:.61,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=o.saison==='hiver'||Object.hasOwn(palettes,o.saison)?o.saison:'automne';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const tirage=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const pieces=[],p={};
      const piece=(nom,mat,couleur)=>p[nom]||(p[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM},pieces.push(p[nom]),p[nom]);
      const bois=piece('rameaux',26,[.050,.036,.026]);
      const r0=tirage(1,0), phase=r0()*TAU;
      const origine=[0,0,0];
      const couleurs=palettes[saison];
      const plie=p=>[p[0]+vent*p[1]*.16,p[1],p[2]+vent*p[1]*.05];
      let id=0;
      for(let f=0;f<3;f++){
        const r=tirage(2,f),az=phase+[0,2.05,4.35][f]+(r()-.5)*.22;
        const rac=add(mul(polar(az),.155+.025*r()),[0,[.11,.20,.14][f]+.055*r(),0]);
        const coude=add(mix(origine,rac,.47),add(mul(polar(az+1.57),.026*(r()-.5)),[0,.026,0]));
        const primaire=t=>t<.47?mix(origine,coude,t/.47):mix(coude,rac,(t-.47)/.53);
        if(loin){pointe(bois,origine,plie(coude),.006,true);pointe(bois,plie(coude),plie(rac),.0044);}
        else{tige(bois,origine,plie(coude),.006,.0044,az,true);tige(bois,plie(coude),plie(rac),.0044,.003,az,false);}
        const angles=f===2?[-.68,.73]:[-.88,.12,.89];
        for(const ecart of angles){
          const i=id++,q=tirage(3,i),a=az+ecart+(q()-.5)*.22;
          const base=primaire(.56+.42*q());
          const milieu=add(base,add(mul(polar(a),.095+.050*q()),[0,-.015+.145*q(),0]));
          const bout=add(milieu,add(mul(polar(a+(q()-.5)*.30),.112+.032*q()),[0,-.055+.135*q(),0]));
          if(loin){pointe(bois,plie(base),plie(milieu),.0026);pointe(bois,plie(milieu),plie(bout),.0017);}
          else{tige(bois,plie(base),plie(milieu),.0026,.0017,a,false);tige(bois,plie(milieu),plie(bout),.0017,.00065,a,false);}
          if(saison==='hiver'){
            const bourgeon=piece('bourgeons',26,[.083,.047,.021]);
            pointe(bourgeon,plie(bout),plie(add(bout,add(mul(polar(a),.012),[0,.008,0]))),.0032);
            continue;
          }
          const n=i<4?8:7;
          for(let j=0;j<n;j++){
            const r=tirage(4,i*8+j);
            // Le LOD retient vingt feuilles sur les mêmes ancrages.
            if(loin&&j!==1&&j!==n-1&&!(i%2===0&&j===4))continue;
            const t=.14+.85*j/(n-1)+(r()-.5)*.05;
            const att=j===0||j===1&&i%2===0?primaire(.38+.45*r()):t<.5?mix(base,milieu,t*2):mix(milieu,bout,t*2-1);
            const signe=j%2?1:-1;
            const azimut=a+signe*(.45+.70*r())+(r()-.5)*.35;
            const radial=Math.atan2(att[2],att[0]), delta=Math.atan2(Math.sin(azimut-radial),Math.cos(azimut-radial));
            const angle=radial+Math.max(-1.18,Math.min(1.18,delta));
            const d=unit(add(polar(angle),[0,-.83+1.6*r(),0]));
            const l=.060+.026*r();
            // Des touches d'olive sous les feuilles hautes, trois ors distincts.
            const teinte=(j+i)%7===0?3:(j+2*i)%3;
            const nom=['or-ombre','or-ambre','or-soleil','olive'][teinte];
            feuille(piece(nom,27,couleurs[teinte]),plie(att),d,l,r,loin);
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
