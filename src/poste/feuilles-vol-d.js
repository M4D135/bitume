(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI, PAS=1/120, BORD=12, MAX=32768;
  const borner=(v,a,b)=>Math.max(a,Math.min(b,v));
  const fini=v=>typeof v==='number'&&Number.isFinite(v);
  const angle=v=>v-TAU*Math.floor((v+Math.PI)/TAU);
  const espace=v=>v-2*BORD*Math.floor((v+BORD)/(2*BORD));
  function semence(g){
    if(fini(g))return g>>>0;
    if(typeof g==='string'){
      let h=2166136261;
      for(let j=0;j<g.length;j++)h=Math.imul(h^g.charCodeAt(j),16777619);
      return h>>>0;
    }
    return 620;
  }
  function creer(n,graine){
    n=fini(n)?borner(Math.floor(n),0,MAX):128;
    let s=semence(graine);
    function r(){s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;}
    // XYZ en mètres, angles d'Euler XYZ en radians, vitesses en m/s.
    // 0 = vol, 1 = culbute au sol, 2 = repos. Taille = longueur, largeur.
    const e={n,temps:0,reste:0,position:new Float32Array(3*n),vitesse:new Float32Array(3*n),
      angles:new Float32Array(3*n),taille:new Float32Array(2*n),couleur:new Float32Array(3*n),
      phase:new Float32Array(n),frequence:new Float32Array(n),masse:new Float32Array(n),
      courbure:new Float32Array(n),usure:new Float32Array(n),mode:new Uint8Array(n)};
    const palette=[[.150,.096,.016],[.44,.245,.035],[.62,.36,.06],[.24,.078,.021],[.075,.039,.017],[.11,.095,.025]];
    for(let i=0;i<n;i++){
      const j=3*i,k=2*i,L=.035+.09*r(),l=L*(.34+.42*r());
      e.taille[k]=L;e.taille[k+1]=l;e.phase[i]=TAU*r();e.frequence[i]=.48+1.12*r();e.masse[i]=.65+1.05*r();
      e.courbure[i]=.08+.28*r();e.usure[i]=.12+.78*r();
      const p=palette[Math.floor(r()*palette.length)],f=.84+.16*r();
      const poussiere=.14*e.usure[i];
      e.couleur[j]=p[0]*f*(1-poussiere)+.13*poussiere;
      e.couleur[j+1]=p[1]*f*(1-poussiere)+.085*poussiere;
      e.couleur[j+2]=p[2]*f*(1-poussiere)+.045*poussiere;
      let x=(r()*2-1)*BORD,z=(r()*2-1)*BORD;
      // Amas discrets de litière dans les creux, sans grille visible.
      if(r()<.48){const a=Math.floor((x+BORD)/4)*4-BORD+2,b=Math.floor((z+BORD)/4)*4-BORD+2;
        x=espace(a+.65*(x-a)+.55*Math.sin(b*.82));z=espace(b+.65*(z-b)+.55*Math.sin(a*.71));}
      e.position[j]=x;e.position[j+2]=z;
      e.angles[j]=.22*(r()-.5);e.angles[j+1]=TAU*r()-Math.PI;e.angles[j+2]=.22*(r()-.5);
      const auSol=r()<.67;
      e.mode[i]=auSol?2:0;
      e.position[j+1]=auSol?appui(L,l,e.angles[j],e.angles[j+2],e.courbure[i]):.24+3.4*r();
      if(!auSol){e.vitesse[j]=.4*(r()-.5);e.vitesse[j+1]=-.25-.55*r();e.vitesse[j+2]=.4*(r()-.5);}
    }
    return e;
  }
  // Enveloppe conservatrice d'une feuille recourbée : pas de pénétration du sol.
  function appui(L,l,a,c,k){return .002+L*(.5*Math.abs(Math.sin(c))+.07*k)+.5*l*Math.abs(Math.sin(a));}
  // Vent numérique longitudinal, vecteur [x,y,z], ou {x,y,z}, en m/s.
  // Le pas fixe absorbe les variations d'affichage ; les longues pauses sont écrêtées.
  function avancer(e,dt,vent){
    if(!fini(dt)||dt<=0)return e;
    let wx=0,wy=0,wz=0;
    if(fini(vent))wx=vent;
    else if(vent&&typeof vent==='object'){
      wx=fini(vent[0])?vent[0]:fini(vent.x)?vent.x:0;
      wy=fini(vent[1])?vent[1]:fini(vent.y)?vent.y:0;
      wz=fini(vent[2])?vent[2]:fini(vent.z)?vent.z:0;
    }
    wx=borner(wx,-25,25);wy=borner(wy,-8,8);wz=borner(wz,-25,25);
    e.reste+=Math.min(.25,dt);
    const pas=Math.floor((e.reste+1e-10)/PAS);e.reste=Math.max(0,e.reste-pas*PAS);
    const p=e.position,v=e.vitesse,a=e.angles,mode=e.mode,taille=e.taille;
    const force=Math.hypot(wx,wz),direction=-Math.atan2(wz,wx),D=PAS;
    for(let q=0;q<pas;q++){
      e.temps+=D;const t=e.temps;
      for(let i=0;i<e.n;i++){
        const j=i*3,k=i*2,L=taille[k],l=taille[k+1],m=e.masse[i],ph=e.phase[i];
        let x=p[j],y=p[j+1],z=p[j+2],vx=v[j],vy=v[j+1],vz=v[j+2],ax=a[j],ay=a[j+1],az=a[j+2],etat=mode[i];
        const onde=TAU*e.frequence[i]*t+ph;
        const bal=Math.sin(onde),flap=Math.sin(onde*1.63+ph);
        // Rafales spatiales cohérentes, variables mais sans générateur aléatoire par image.
        const rafale=.72+.30*Math.sin(.82*t+.23*x-.17*z)+.16*Math.sin(1.47*t-.31*z+.09*x);
        const ux=wx*rafale,uz=wz*rafale;
        const souffle=force*rafale;
        const seuil=2.3+1.7*m+.35*Math.sin(ph);
        if(etat!==0&&souffle+Math.max(0,wy)*1.6>seuil&&Math.sin(.69*t+.31*x+.24*z+ph)>.24){
          etat=0;vy=.55+.19*Math.min(7,souffle)+Math.max(0,wy)*.3;
        }
        if(etat===0){
          // Traînée anisotrope et portance oscillante : décrochage puis balancier.
          const amort=1.65/m,osc=1.35/m;
          vx+=(ux-vx)*amort*D+Math.cos(ay)*bal*osc*D;
          vz+=(uz-vz)*amort*D+Math.sin(ay)*bal*osc*D;
          const chute=.53+.48*m;
          const portance=Math.max(0,souffle-2.8)*(.08+.06*flap)*Math.exp(-y*.7);
          const ascendance=wy>0?wy*Math.max(0,1-y/4):wy;
          vy+=(ascendance+portance-chute+.32*bal-vy)*2.8*D;
          ax+=angle(.92*bal+.20*flap-ax)*7.0*D;
          az+=angle(.56*flap+.34*bal-az)*7.2*D;
          ay+=D*(.48*Math.sin(ph)+.62*bal+.08*(ux-uz));
          x+=vx*D;y+=vy*D;z+=vz*D;
          const sol=appui(L,l,ax,az,e.courbure[i]);
          if(y<=sol){y=sol;if(vy<=0){vy=0;vx*=.48;vz*=.48;etat=1;}}
        }else{
          // La litière sèche accroche puis se retourne par intermittence.
          const seuilRouler=.85+.8*m;
          const mobile=souffle>seuilRouler;
          const traction=mobile?Math.min(.53,.13+.07*(souffle-seuilRouler)):0;
          vx+=(ux*traction-vx)*(mobile?2.5:8)*D;
          vz+=(uz*traction-vz)*(mobile?2.5:8)*D;
          const vitesse=Math.hypot(vx,vz);
          etat=mobile||vitesse>.035?1:2;
          if(etat===1){
            // Roulement irrégulier plutôt que glissade uniforme de particules.
            const tour=borner(vitesse/(L*.7),0,14);
            const sens=Math.cos(ay-direction)>=0?1:-1;
            az=angle(az-sens*tour*D*(.66+.34*bal));
            ax+=angle(.24*flap-ax)*5*D;ay+=D*(.4*bal+tour*.12*Math.sin(ph))+angle(direction+(sens<0?Math.PI:0)-ay)*.85*D;
          }else{
            const plat=Math.cos(az)>=0?0:Math.PI;
            az+=angle(plat-az)*8*D;ax+=angle(.07*Math.sin(ph)-ax)*8*D;
            if(vitesse<.004){vx=0;vz=0;}
          }
          x+=vx*D;z+=vz*D;vy=0;y=appui(L,l,ax,az,e.courbure[i]);
        }
        // Tuile locale périodique : le rendu peut recentrer la litière sur la caméra.
        p[j]=espace(x);p[j+1]=Math.max(.002,y);p[j+2]=espace(z);
        v[j]=vx;v[j+1]=vy;v[j+2]=vz;a[j]=angle(ax);a[j+1]=angle(ay);a[j+2]=angle(az);mode[i]=etat;
      }
    }
    return e;
  }
  B.poste['feuilles-vol-d']={creer,avancer};
})(globalThis.BITUME=globalThis.BITUME||{});
