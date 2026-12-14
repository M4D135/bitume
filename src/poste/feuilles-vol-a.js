(function(B){'use strict';B.poste=B.poste||{};
  // Effet local en mètres, x avant, y haut, z droite. Sol plan y=0.
  // Le moteur lit les tableaux SoA en place : taille = longueur du limbe,
  // largeur = largeur totale, couleur RGB linéaire entrelacée, normales nx/ny/nz.
  // Rotation : Ry(lacet) Rz(tangage) Rx(roulis), angles en radians.
  // mode : 0 posé, 1 aérien, 2 roulant. vent = m/s suivant x, ou {x,z}/[x,z].
  // Les feuilles sortant du domaine local réapparaissent au bord opposé.
  const PI=Math.PI, TAU=2*PI, H=1/120, XMIN=-35, XMAX=16, ZMAX=5.2;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const fini=(v,d=0)=>Number.isFinite(v)?v:d;
  const angle=v=>v-TAU*Math.floor((v+PI)/TAU);
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function creer(n,graine){
    n=clamp(Math.floor(fini(n)),0,65536);
    let s=seed(graine);
    function r(){s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;}
    const e={n,temps:0,reste:0,mode:new Uint8Array(n),couleur:new Float32Array(3*n)};
    for(const k of ['x','y','z','vx','vy','vz','lacet','tangage','roulis','nx','ny','nz','taille','largeur','phase','frequence','masse','seuil','repos','sens'])e[k]=new Float32Array(n);
    for(let i=0;i<n;i++){
      e.x[i]=XMIN+(XMAX-XMIN)*r();
      const bord=r()<.76;
      e.z[i]=(r()<.5?-1:1)*(bord?4.25+.95*r():.12+4.13*r());
      e.taille[i]=.10+.12*Math.pow(r(),1.45);e.largeur[i]=e.taille[i]*(.48+.38*r());
      e.lacet[i]=TAU*r()-PI;e.tangage[i]=.16*(r()-.5);e.roulis[i]=.24*(r()-.5);
      e.phase[i]=TAU*r();e.frequence[i]=.72+.65*r();e.masse[i]=.78+.55*r();
      e.seuil[i]=2.4+2.7*r();e.repos[i]=.45*r();e.sens[i]=r()<.5?-1:1;
      // Or fané, bronze et quelques limbes olive, jamais néon.
      const c=r(), f=.72+.50*r(), j=3*i;
      e.couleur[j]=(c<.09?.055:c<.48?.150:c<.82?.29:.48)*f;
      e.couleur[j+1]=(c<.09?.061:c<.48?.096:c<.82?.13:.245)*f;
      e.couleur[j+2]=(c<.09?.013:c<.48?.016:c<.82?.026:.038)*f;
      if(r()<.10){e.mode[i]=1;e.y[i]=.35+3.1*r();e.vy[i]=-.35-.5*r();e.tangage[i]=.8*(r()-.5);e.roulis[i]=.9*(r()-.5);}
      const sol=orientation(e,i);
      if(e.mode[i]===0)e.y[i]=sol;
    }
    return e;
  }
  // Normale unitaire et hauteur du limbe elliptique incliné (pas de pénétration).
  function orientation(e,i){
    const p=e.tangage[i], b=e.roulis[i], a=e.lacet[i];
    const cp=Math.cos(p),sp=Math.sin(p),cb=Math.cos(b),sb=Math.sin(b),ca=Math.cos(a),sa=Math.sin(a);
    e.nx[i]=-ca*sp*cb+sa*sb;e.ny[i]=cp*cb;e.nz[i]=sa*sp*cb+ca*sb;
    return .004+Math.hypot(.5*e.taille[i]*sp,.5*e.largeur[i]*cp*sb);
  }
  function avancer(e,dt,vent){
    if(!e||!Number.isFinite(dt)||dt<=0)return e;
    // Pas fixe : 30/60/120 Hz donnent la même trajectoire à vent constant.
    let wx=0,wz=0;
    if(typeof vent==='number')wx=fini(vent);
    else if(vent){wx=fini(vent.x,fini(vent[0]));wz=fini(vent.z,fini(vent[1]));}
    wx=clamp(wx,-30,30);wz=clamp(wz,-30,30);
    e.reste+=Math.min(.25,dt);
    const pas=Math.floor((e.reste+1e-10)/H);
    e.reste=Math.max(0,e.reste-pas*H);
    const intensite=Math.hypot(wx,wz), ax=intensite>0?wx/intensite:1,az=intensite>0?wz/intensite:0;
    for(let k=0;k<pas;k++){
      e.temps+=H;
      const t=e.temps, souffle=.61+.17*Math.sin(t*1.43)+.10*Math.sin(t*3.07+.8);
      for(let i=0;i<e.n;i++){
        const ph=e.phase[i], m=e.masse[i];
        const p=t*TAU*e.frequence[i]+ph;
        const poche=Math.sin(t*1.9-e.x[i]*.31-e.z[i]*.57);
        const vague=Math.sin(t*2.7+ph+e.x[i]*.29+e.z[i]*.53);
        const g=intensite*Math.max(.12,souffle+.23*poche+.11*vague);
        let vx=e.vx[i],vy=e.vy[i],vz=e.vz[i],y=e.y[i];
        let mode=e.mode[i];
        if(mode!==1){
          e.repos[i]=Math.max(0,e.repos[i]-H);
          if(g>e.seuil[i]*1.8&&e.repos[i]===0&&vague>.18){
            mode=1;vy=.70+Math.min(3.6,(g-e.seuil[i])* .43);e.repos[i]=.65+.25*m;
          }else if(g>e.seuil[i]*.72){
            mode=2;
            const cible=Math.min(2.6,.24*(g-e.seuil[i]*.72));
            vx+=(ax*cible-vx)*H*5;vz+=(az*cible-vz)*H*5;
            e.lacet[i]=angle(e.lacet[i]+e.sens[i]*H*(.4+cible));
            e.roulis[i]=angle(e.roulis[i]+H*e.sens[i]*(2+10*cible));
            e.tangage[i]+=(.34*Math.sin(p)-e.tangage[i])*H*7;
          }else{
            const amort=Math.exp(-10*H);vx*=amort;vz*=amort;
            // Repose sur le côté le plus proche, sans demi-tour brutal.
            const plat=(Math.cos(e.roulis[i])>=0?0:PI)+.17*Math.sin(ph);
            const pente=.12*Math.cos(ph*1.7);
            e.roulis[i]=angle(e.roulis[i]+angle(plat-e.roulis[i])*H*10);
            e.tangage[i]+=(pente-e.tangage[i])*(1-amort);
            if(Math.hypot(vx,vz)<.022&&Math.abs(angle(plat-e.roulis[i]))<.025)mode=0;
          }
        }
        if(mode===1){
          // Trainée quadratique approchée par une vitesse terminale variable.
          // Le balancier latéral est déphasé du roulis : flutter, pas une toupie.
          const oscill=Math.sin(p), travers=.78*oscill+.16*Math.sin(.53*p+ph);
          const errance=.25*Math.sin(.73*p+ph);
          const dx=ax*(g*.58+errance)-az*travers,dz=az*(g*.58+errance)+ax*travers;
          vx+=(dx-vx)*H*2.5/m;vz+=(dz-vz)*H*2.5/m;
          const chute=-(.55+.45*m+.22*Math.cos(p*2));
          vy+=(chute-vy)*H*(vy>0?1.7:3.1);
          e.tangage[i]+=angle(.60*Math.sin(p+.9)-e.tangage[i])*H*5;
          e.roulis[i]=angle(e.roulis[i]+angle(.94*oscill+ .28*Math.sin(.51*p)-e.roulis[i])*H*5);
          e.lacet[i]=angle(e.lacet[i]+H*(.38*e.sens[i]+.65*oscill));
          y+=vy*H;
          const sol=orientation(e,i);
          if(y<=sol){y=sol;vy=0;mode=2;e.repos[i]=.50+.35*m;vx*=.36;vz*=.36;}
        }else{vy=0;y=orientation(e,i);}
        let x=e.x[i]+vx*H,z=e.z[i]+vz*H;
        if(x<XMIN||x>XMAX)x=XMIN+((x-XMIN)%(XMAX-XMIN)+(XMAX-XMIN))%(XMAX-XMIN);
        if(z< -ZMAX||z>ZMAX)z=-ZMAX+((z+ZMAX)%(2*ZMAX)+2*ZMAX)%(2*ZMAX);
        e.x[i]=x;e.y[i]=y;e.z[i]=z;e.vx[i]=vx;e.vy[i]=vy;e.vz[i]=vz;e.mode[i]=mode;
      }
    }
    return e;
  }
  B.poste['feuilles-vol-a']={creer,avancer};
})(globalThis.BITUME=globalThis.BITUME||{});
