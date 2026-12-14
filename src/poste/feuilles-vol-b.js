(function(B){'use strict';B.poste=B.poste||{};
  // Particules locales : x avant, y haut, z droite. Metres, secondes, radian.
  // Position et vitesse XYZ, angles XYZ (rotation Rz * Ry * Rx), RGB lineaire.
  // contour : 24 sommets XYZ par feuille, en metres, autour de son centre.
  // Vent en m/s : scalaire signe selon x, vecteur XYZ ou objet {x,y,z}.
  // mode : 0 en vol, 1 au sol en mouvement, 2 au repos.
  // Tuile locale 36 x 14 m, sol plat y=0 ; recyclage par les bords x/z.
  // Le moteur utilise contour et couleur constants, et transforme via angles.
  const TAU=2*Math.PI, K=24, P=9, X=18, Z=7;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const fini=v=>typeof v==='number'&&Number.isFinite(v);
  const ventBorne=v=>fini(v)?clamp(v,-30,30):0;
  const wrap=(v,m)=>v>=m||v< -m?v-2*m*Math.floor((v+m)/(2*m)):v;
  const angle=v=>wrap(v,Math.PI);
  function graine32(g){
    if(fini(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 434;
  }
  function creer(n=128,graine=434){
    n=fini(n)?clamp(Math.floor(n),0,100000):128;
    let s=graine32(graine);
    function r(){s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;}
    const position=new Float32Array(3*n), vitesse=new Float32Array(3*n), angles=new Float32Array(3*n),
      couleur=new Float32Array(3*n), taille=new Float32Array(n), contour=new Float32Array(3*K*n),
      mode=new Uint8Array(n), attente=new Float32Array(n), parametres=new Float32Array(P*n);
    const phasesBord=[r()*TAU,r()*TAU,r()*TAU];
    const palette=[.150,.096,.016,.28,.112,.032,.42,.185,.045,.080,.038,.015,.022,.031,.007,.62,.36,.06];
    for(let i=0;i<n;i++){
      const j=3*i,p=P*i,base=3*K*i;
      const l=.043+.087*Math.pow(r(),1.4), forme=r(), largeur=l*(forme>.80?.82+.22*r():.34+.42*r()), phase=r()*TAU;
      taille[i]=l;parametres[p]=phase;parametres[p+1]=1.7+3.1*r();parametres[p+2]=.44+.74*r();
      parametres[p+3]=.80+2.6*r();parametres[p+4]=r()<.5?-1:1;parametres[p+5]=.7+1.4*r();
      parametres[p+6]=1.2+1.9*r();parametres[p+7]=r()*TAU;parametres[p+8]=.5+.7*r();
      const teinte=r(), k=3*(teinte<.29?0:teinte<.58?1:teinte<.76?2:teinte<.9?3:teinte<.96?4:5), lum=.68+.56*r();
      for(let c=0;c<3;c++)couleur[j+c]=palette[k+c]*lum;
      // Bord non periodique : pointes, petites dechirures, courbure seche.
      const asym=(r()-.5)*.38, vrille=(r()-.5)*.32, courbe=.045+.14*r(),
        lobePhase=r()*TAU, baseEtroite=.58+.30*r();
      for(let a=0;a<K;a++){
        const t=TAU*a/K+(a===0||a===K/2?0:(r()-.5)*.20), u=Math.cos(t), v=Math.sin(t), w=(r()-.5)*.27;
        let lobes=1;
        if(forme>.80)lobes=.62+.40*Math.pow(.5+.5*Math.cos(t*5+.35*Math.sin(t+lobePhase)),1.6);
        else if(forme>.52)lobes=.91+(.10+.14*r())*Math.sin(t*7+.5*Math.sin(t*2+lobePhase));
        else lobes=.98+(.025+.065*r())*Math.sin(a*2.45+lobePhase);
        let x=l*.5*u*(forme>.80?lobes:1), z=largeur*.5*v*(1+asym*u+w)*lobes*(u<0?1+(1-baseEtroite)*u:1);
        // Petiole fin, decentre : il prolonge le limbe et non un axe symetrique.
        if(a>=K/2-1&&a<=K/2+1){x=-l*(a===K/2?.65:.62);z=l*(.018*asym+(a===K/2?0:a<K/2?.012:-.012));}
        contour[base+3*a]=x;contour[base+3*a+1]=l*(courbe*u*u+vrille*u*v+.045*w+.035*Math.sin(t*3+lobePhase));contour[base+3*a+2]=z;
      }
      // Accumulations irregulieres le long des accotements, pas de grille.
      const x0=(r()*2-1)*X, cote=r()<.5?-1:1;
      const poche=.45*Math.sin(x0*.31+phasesBord[cote<0?0:1])+.35*Math.sin(x0*.76+phasesBord[2]);
      position[j]=x0;
      position[j+2]=r()<.76?cote*clamp(3.1+poche+3.1*Math.pow(r(),1.7),2.5,6.99):(r()*2-1)*3.1;
      const air=r()<.13; mode[i]=air?0:2; attente[i]=r()*.8;
      angles[j]=air?(r()-.5)*1.8:(r()-.5)*.17;angles[j+1]=r()*TAU-Math.PI;angles[j+2]=air?(r()-.5)*2:(r()-.5)*.12;
      position[j+1]=air?.35+3.8*Math.pow(r(),1.4):contact(contour,base,angles[j],angles[j+1],angles[j+2]);
      if(air){vitesse[j]=(r()-.5)*.8;vitesse[j+1]=-.45-r()*.6;vitesse[j+2]=(r()-.5)*.8;}
    }
    return {n,temps:0,sommetsParFeuille:K,position,vitesse,angles,couleur,taille,contour,mode,attente,parametres};
  }
  // Support exact du contour sur le sol, marge de 2 mm. Pas de matrice allouee.
  function contact(c,b,rx,ry,rz){
    const sx=Math.sin(rx),cx=Math.cos(rx),sy=Math.sin(ry),cy=Math.cos(ry),sz=Math.sin(rz),cz=Math.cos(rz);
    const a=sz*cy,d=sz*sy*sx+cz*cx,e=sz*sy*cx-cz*sx;
    // Rx : y'=cx*y-sx*z, z'=sx*y+cx*z ; Ry : x'=cy*x+sy*z'.
    let bas=0;
    for(let k=b;k<b+3*K;k+=3)bas=Math.min(bas,a*c[k]+d*c[k+1]+e*c[k+2]);
    return .002-bas;
  }
  function avancer(etat,dt,vent){
    if(!etat||!fini(dt)||dt<=0||etat.n===0)return etat;
    // Sous-pas de 1/60 s ; une reprise apres pause ne simule pas plus de .5 s.
    dt=Math.min(.5,dt);
    const wx=ventBorne(typeof vent==='number'?vent:vent&&(vent[0]??vent.x)),
      wy=ventBorne(typeof vent==='number'?0:vent&&(vent[1]??vent.y)),
      wz=ventBorne(typeof vent==='number'?0:vent&&(vent[2]??vent.z));
    const force=Math.hypot(wx,wz), steps=Math.ceil(dt*60), h=dt/steps;
    const pos=etat.position,vit=etat.vitesse,ang=etat.angles,pa=etat.parametres,mode=etat.mode,ct=etat.contour,attente=etat.attente;
    for(let step=0;step<steps;step++){
      const t=etat.temps+=h;
      const souffle=.74+.25*Math.sin(t*.91)+.17*Math.sin(t*.37+1.4);
      for(let i=0;i<etat.n;i++){
        const j=3*i,p=P*i,b=3*K*i, x=pos[j],z=pos[j+2],ph=pa[p],f=pa[p+1],masse=pa[p+2],
          seuil=pa[p+3],sens=pa[p+4],drag=pa[p+5],chute=pa[p+6],ph2=pa[p+7],reponse=pa[p+8];
        let vx=vit[j],vy=vit[j+1],vz=vit[j+2],rx=ang[j],ry=ang[j+1],rz=ang[j+2],y=pos[j+1];
        const vague=Math.sin(t*.88+x*.29-z*.31)+.46*Math.sin(t*1.77+x*.57+z*.19);
        const local=clamp(souffle+.21*vague,.15,1.55), ax=wx*local,az=wz*local, raf=force*local;
        const osc=t*f+ph+.32*Math.sin(t*.73+ph2), bal=Math.sin(osc), batt=Math.sin(osc*1.61+ph2);
        if(mode[i]!==0){
          // Une feuille retenue par le sol se decolle par impulsions, pas au seuil commun.
          attente[i]=Math.max(0,attente[i]-h);
          const leve=raf*(.46+.54*Math.max(0,Math.sin(t*2.15+ph+x*.17)))+Math.max(0,wy);
          if(attente[i]===0&&leve>seuil+3.1*masse){mode[i]=0;vy=.38+.21*Math.min(raf,12);y+=.008;}
          else if(raf>seuil*.7+.25){mode[i]=1;}
        }
        if(mode[i]===0){
          // Trainée terminale et portance oscillante : chute en lacets non synchrones.
          const k=1-Math.exp(-h*drag*1.5), oscX=.65*bal+.22*batt,oscZ=.73*Math.cos(osc+ph2)+.18*batt;
          vx+=(ax*.79+oscX*reponse-vx)*k;vz+=(az*.79+oscZ*reponse-vz)*k;
          const asc=clamp(wy*.52,-4,4)+Math.min(raf,15)*(.045+.085*Math.max(0,batt))-Math.max(0,y-3.8)*4;
          vy+=(asc-chute*(.78+.22*batt)-vy)*(1-Math.exp(-h*2.6));
          rx=angle(rx+h*4*angle(.92*bal+.19*Math.sin(osc*.47)-rx));rz=angle(rz+h*4*angle(.69*batt+.22*bal-rz));
          ry=angle(ry+h*sens*(.52+.13*raf+.6*batt));
          y+=vy*h;
          const sol=contact(ct,b,rx,ry,rz);
          if(y<=sol){y=sol;vy=0;mode[i]=1;attente[i]=.45+.70*masse;vx*=.68;vz*=.68;}
        }else{
          const rouler=mode[i]===1;
          const cible=rouler?Math.max(0,raf-seuil*.65)*.34:0;
          const k=1-Math.exp(-h*(rouler?3.7:8));
          vx+=((force>1e-6?wx/force*cible:0)-vx)*k;
          vz+=((force>1e-6?wz/force*cible:0)-vz)*k;
          const glisse=Math.hypot(vx,vz);
          if(glisse<.035&&raf<seuil*.7+.25){mode[i]=2;vx=0;vz=0;}
          const agite=mode[i]===1?Math.min(1,glisse*1.7):0;
          if(rouler&&glisse>.40){
            // Roulement saccade sur l'arete : l'axe suit la direction du glissement.
            const couple=3.0+2.6*Math.max(0,bal)+1.2*batt;
            rx=angle(rx-h*vz*couple);rz=angle(rz+h*vx*couple);
          }else{
            rx=angle(rx+h*5*angle(.08*Math.sin(ph)+agite*(.85*bal+.28*batt)-rx));
            rz=angle(rz+h*5*angle(.07*Math.cos(ph2)+agite*(.67*batt+.24*bal)-rz));
          }
          ry=angle(ry+h*sens*agite*(2.1+.36*raf+.8*bal));vy=0;
          y=contact(ct,b,rx,ry,rz);
        }
        pos[j]=wrap(x+vx*h,X);pos[j+1]=y;pos[j+2]=wrap(z+vz*h,Z);
        vit[j]=vx;vit[j+1]=vy;vit[j+2]=vz;ang[j]=rx;ang[j+1]=ry;ang[j+2]=rz;
      }
    }
    return etat;
  }
  B.poste['feuilles-vol-b']={creer,avancer};
})(globalThis.BITUME=globalThis.BITUME||{});
