(function(B){'use strict';B.poste=B.poste||{};
  // Erable de lisière, relief C. Repère métrique x avant, y haut, z droite.
  const NOM='erable-or-c', TAU=2*Math.PI;
  const A=(a,b)=>a.map((v,i)=>v+b[i]), S=(a,b)=>a.map((v,i)=>v-b[i]);
  const M=(a,k)=>a.map(v=>v*k), D=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const U=a=>M(a,1/Math.hypot(...a)), L=(a,b,t)=>A(a,M(S(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 449;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function repere(w){const u=U(X(w,Math.abs(w[1])<.92?[0,1,0]:[1,0,0]));return [u,X(w,u)];}
  function rad(a){return [Math.cos(a),0,Math.sin(a)];}
  function hausse(a,h){return A(a,[0,h,0]);}
  // Maillages orientés par construction. Normales pondérées par angle, pli dur
  // uniquement si la moyenne traverserait la surface (bord mince, extrémité).
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]), faces=[];
    for(const t of f){const fn=U(X(S(p[t[1]],p[t[0]]),S(p[t[2]],p[t[0]])));faces.push(fn);
      for(let j=0;j<3;j++){const i=t[j],a=S(p[t[(j+1)%3]],p[i]),b=S(p[t[(j+2)%3]],p[i]);n[i]=A(n[i],M(fn,Math.atan2(Math.hypot(...X(a,b)),D(a,b))));}}
    const smooth=n.map(U);
    for(let i=0;i<f.length;i++){const t=f[i],fn=faces[i];piece.tri.push([...t.map(j=>p[j]),...t.map(j=>D(smooth[j],fn)>.06?smooth[j]:fn)]);}
  }
  // Anneaux continus; le repère transporté évite les torsions aux fourches.
  // Les rayons sont réellement crénelés : sillons longitudinaux, racines évasées.
  function tube(piece,pts,rs,cotes,r,relief,sol=false){
    const p=[],f=[],phase=r()*TAU,profil=Array.from({length:cotes},()=>.82+.30*r());let u;
    for(let k=0;k<pts.length;k++){
      const w=U(S(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));
      u=u?U(S(u,M(w,D(u,w)))):repere(w)[0];const v=X(w,u);
      for(let j=0;j<cotes;j++){
        const a=phase+j*TAU/cotes;
        let rayon=rs[k]*(1+relief*(profil[j]-1)*3+relief*.19*Math.sin(3*a+k*.64));
        if(sol&&k===0)rayon*=1+.30*Math.pow(Math.max(0,Math.cos(a*4+.4)),2);
        let q=A(pts[k],A(M(u,Math.cos(a)*rayon),M(v,Math.sin(a)*rayon)));
        if(sol)q[1]=k===0?0:Math.max(.001,q[1]);p.push(q);
      }
    }
    for(let k=0;k<pts.length-1;k++)for(let j=0;j<cotes;j++){
      const a=k*cotes+j,b=k*cotes+(j+1)%cotes,c=b+cotes,d=a+cotes;f.push([a,b,d],[b,c,d]);}
    const bas=p.length,haut=bas+1,last=(pts.length-1)*cotes;p.push(pts[0].slice(),pts.at(-1).slice());
    for(let j=0;j<cotes;j++){const k=(j+1)%cotes;f.push([bas,k,j],[haut,last+j,last+k]);}
    mesh(piece,p,f);
  }
  // Limbe palmé en volume : nervure médiane saillante, lobes alternés,
  // bords gauchis et face inférieure distincte. Aucune carte plane.
  const PALME=[[0,0],[-.25,.12],[-.68,.37],[-.31,.40],[-.51,.76],[-.16,.65],[0,1],[.17,.65],[.55,.73],[.32,.39],[.68,.34],[.24,.10]];
  const SIMPLE=[[0,0],[-.64,.36],[-.26,.52],[0,1],[.28,.51],[.66,.34]];
  const LOBE=[[0,0],[-.64,.34],[-.26,.42],[-.44,.75],[0,1],[.49,.73],[.25,.42],[.67,.33]];
  function feuille(piece,base,w,long,large,roulis,r,niv){
    const [u0,v0]=repere(w),u=A(M(u0,Math.cos(roulis)),M(v0,Math.sin(roulis))),v=X(w,u);
    const contour=niv===0?PALME:niv===1?SIMPLE:niv===3?LOBE:[[0,0],[-.67,.43],[0,1],[.67,.43]];
    const p=[],f=[],courbe=.10+.15*r(),gauche=(r()-.5)*.11;
    for(const [x,y] of contour){p.push(A(base,A(M(w,long*y),A(M(u,large*x*(.93+.14*r())),M(v,long*(-courbe*y*y+gauche*x*y+.032*Math.sin(x*5)))))));}
    const milieu=A(base,A(M(w,long*.44),M(v,-courbe*long*.19)));
    const h=p.length;p.push(A(milieu,M(v,long*.035)),A(milieu,M(v,-long*.020)));
    // Dans le repère (u,w), le contour tourne dans le sens horaire; u×w=-v.
    for(let j=0;j<h;j++){const k=(j+1)%h;f.push([h,j,k],[h+1,k,j]);}
    mesh(piece,p,f);
  }
  const saisons={automne:[[.15,.096,.016],[.30,.16,.022],[.48,.265,.035],[.62,.36,.06],[.065,.070,.012]],
    printemps:[[.065,.105,.018],[.15,.24,.046],[.24,.34,.06],[.34,.44,.09],[.04,.082,.014]],
    ete:[[.022,.031,.007],[.035,.069,.015],[.061,.12,.021],[.105,.18,.035],[.028,.051,.011]]};
  const placement=Object.freeze({recul:Object.freeze([3.2,14]),pas:10.5,souplesse:.20,rayon:8.2,raccord:0});
  B.poste[NOM]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},niv=o.niveau===1?1:o.niveau===2?2:0;
    const saison=o.saison==='hiver'?'hiver':Object.hasOwn(saisons,o.saison)?o.saison:'automne';
    const g=seed(o.graine),tir=(a,b)=>rng(g^Math.imul(a,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
    const pieces=[],table=Object.create(null),piece=(nom,mat,couleur)=>table[nom]||(pieces.push(table[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM}),table[nom]);
    const tronc=piece('tronc',26,[.050,.036,.026]),bois=piece('charpente',26,[.044,.030,.021]);
    const r=tir(1,0),az=r()*TAU,penche=rad(az),cote=rad(az+Math.PI/2),vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const axe=y=>{const t=clamp((y-3)/11,0,1);return A([0,y,0],A(M(penche,1.55*t*t+.33*Math.sin(t*6)),M(cote,.68*Math.sin(t*3.7)+.20*vent*t*t)));};
    const hauteurs=[0,.18,.45,.9,1.6,2.4,3,3.8,4.7,5.6,6.6,7.6,8.7,9.8,10.9,12,13,14];
    const rayons=[.46,.43,.38,.35,.33,.31,.30,.286,.26,.23,.197,.16,.13,.105,.082,.058,.035,.008];
    const ids=niv===0?hauteurs.map((_,i)=>i):niv===1?[0,2,4,6,8,10,12,14,16,17]:[0,3,6,9,12,15,17];
    tube(tronc,ids.map(i=>axe(hauteurs[i])),ids.map(i=>rayons[i]),[22,9,5][niv],tir(2,0),[.43,.17,.04][niv],true);
    // Quatre empattements asymétriques, dont le pied ne traverse pas le sol.
    if(niv===0)for(let i=0;i<4;i++){
      const rr=tir(14,i),d=rad(az+i*1.59+.33*rr()),b=M(d,.22),q=M(d,.57),t=M(d,.96+.23*rr());
      tube(tronc,[hausse(b,.22),hausse(q,.12),hausse(t,.017)],[.18,.10,.011],5,rr,.24);
    }
    const bouquets=[];
    const ajouter=(p,d,k)=>bouquets.push({p,d,k});
    // Sept départs non équidistants et trois fourches latérales par charpentière.
    const departs=[4.45,5.22,6.12,7.0,8.05,9.15,10.4],longueurs=[3.78,3.26,3.76,3.45,3.10,2.72,2.09];
    for(let i=0;i<7;i++){
      const rr=tir(3,i),a=az+i*2.39996323+(rr()-.5)*.48,d=rad(a),e=rad(a+Math.PI/2),h=departs[i]+(rr()-.5)*.34,len=longueurs[i]*(.90+.16*rr()),rise=1.60+1.55*rr();
      const p=axe(h),q=A(p,A(M(d,len*.32),[0,rise*.12+.22,0])),s=A(p,A(M(d,len*.69),A(M(e,(rr()-.5)*1.30),[0,rise*.70,0]))),t=A(p,A(M(d,len),A(M(e,(rr()-.5)*1.10),[0,rise,0])));
      const radius=.22-(i*.020),path=niv===2?[p,s,t]:niv===1?[p,q,s,t]:[p,L(p,q,.52),q,s,t];
      tube(bois,path,niv===2?[radius,.056,.016]:niv===1?[radius,radius*.75,radius*.43,.014]:[radius,radius*.89,radius*.75,radius*.43,.014],[9,5,3][niv],tir(4,i),.18);
      for(let j=0;j<3;j++){
        const rj=tir(5,i*3+j),base=j===0?L(q,s,.16):j===1?L(q,s,.78):L(s,t,.72),side=j===1?-1:1;
        const ang=a+side*(.58+.58*rj())+(j===2?-.30:0),dir=rad(ang),l=(1.03+.63*rj())*(i>4?.76:1);
        const end=hausse(A(base,M(dir,l)),.65+.95*rj());end[1]=Math.min(end[1],13.13);
        const mid=hausse(L(base,end,.49),-.16-.15*rj());
        if(niv<2)tube(bois,niv===0?[base,L(base,mid,.45),mid,end]:[base,mid,end],niv===0?[radius*.44,radius*.34,.040,.008]:[radius*.44,.040,.008],[6,4][niv],tir(6,i*3+j),.12);
        for(let k=0;k<2;k++){
          const rk=tir(7,i*6+j*2+k),v=rad(ang+(k?-.87:.65)+(rk()-.5)*.35),b=k?L(mid,end,.67):mid,tip=hausse(A(b,M(v,.62+.42*rk())),.15+.61*rk());tip[1]=Math.min(tip[1],13.45);
          if(niv===0)tube(bois,[b,L(b,tip,.55),tip],[.024,.014,.0035],4,tir(8,i*6+j*2+k),.08);
          ajouter(tip,U(A(v,[0,.36,0])),i*6+j*2+k);
        }
      }
    }
    for(let i=0;i<5;i++){
      const rr=tir(9,i),a=az+i*2.53,d=rad(a),b=axe(11.15+i*.43),t=hausse(A(b,M(d,1.5-i*.20)),1.00+.32*rr());t[1]=Math.min(t[1],13.48);
      if(niv<2)tube(bois,[b,L(b,t,.56),t],[.075-i*.008,.031,.004],[6,4][niv],tir(10,i),.12);
      ajouter(t,U(A(d,[0,.6,0])),42+i);
    }
    if(niv===0)for(const {p,d,k} of bouquets)tube(bois,[p,A(p,M(d,.49))],[.009,.0025],3,tir(13,k),.06);
    if(saison==='hiver')return pieces;
    const palette=saisons[saison];
    // Les bouquets ont un axe sortant, un éventail incliné et des centres
    // disjoints. Les grands limbes du LOD conservent une silhouette découpée.
    for(const {p,d,k} of bouquets){
      const rr=tir(11,k),[u,v]=repere(d),n=[13,3,1][niv];if(niv===2&&k%4===2)continue;

      for(let j=0;j<n;j++){
        const rj=tir(12,k*16+j),a=rr()*TAU,spread=niv===2?0:.07+.43*rj(),offset=A(M(u,Math.cos(a)*spread),M(v,Math.sin(a)*spread*.92));
        const base=A(p,A(offset,M(d,(rj()-.50)*.68))),dir=U(A(M(d,.48),A(M(u,.65*Math.cos(a)),A(M(v,.66*Math.sin(a)),[0,-.62*rj(),0]))));
        const long=niv===2?1.05+.28*rj():niv===1?.84+.32*rj():.35+.23*rj();
        base[1]=Math.min(base[1],14-long*Math.max(0,dir[1])-.12);const large=long*(niv===2?1.04:.86+.28*rj());
        const teinte=rj(),c=saison==='automne'?(teinte<.08?4:teinte<.22?0:teinte<.42?1:teinte<.72?2:3):Math.floor(teinte*5);
        feuille(piece('feuilles-'+c,27,palette[c]),base,dir,long,large,rj()*TAU,rj,niv===0?(j<2?0:j<6?3:1):niv);
      }
      // Samare ailée en été/automne, petit bouton floral au printemps.
      if(niv===0&&k%5===1){const rf=tir(15,k),flor=saison==='printemps';
        feuille(piece(flor?'fleurs':'samares',27,flor?[.24,.31,.045]:saison==='ete'?[.24,.19,.037]:[.16,.077,.022]),p,U(A(d,[0,-.8,0])),flor?.08:.14,flor?.07:.042,rf()*TAU,rf,2);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
