// Circulation de la Route sans fin. Les créneaux se déplacent en distance absolue et en temps de course.
(function (B) {
  'use strict';
  const PAS = 215, HORIZON = 370, CONTACT = 68;
  const TEINTES = [[.69,.28,.12],[.32,.51,.47],[.86,.78,.57],[.66,.68,.70],[.29,.34,.54],[.50,.25,.29]];
  const FINITIONS = [[.14,.20,.20],[.035,.038,.042],[.56,.55,.49],[.54,.58,.51],[.55,.027,.019]];
  const MATIERES = [17.125,18,7.25,1,16,16]; // caoutchouc : gomme du catalogue FERRO
  const ENVELOPPE = {lo:[-2.24,0,-.92],hi:[2.24,1.52,.92]};
  const DIMENSIONS = [4.48,1.52,1.84];

  // Une caisse, ses vitrages, le caoutchouc, les enjoliveurs et les deux couleurs de feux.
  // Les pièces de chaque matière partagent un maillage et le même repère que la collision.
  function modele(breakFamilial) {
    const faces = [[],[],[],[],[],[]];
    function quad(m,a,b,c,d) { faces[m].push([a,b,c],[a,c,d]); }
    function sections(m, profils, centre=0, bout=true, sansFlancs=false) {
      let dernier;
      for (const [x, bas, haut, lb, lh] of profils) {
        const a = [[x,bas,centre-lb],[x,bas,centre+lb],[x,haut,centre+lh],[x,haut,centre-lh]];
        if (dernier) for (let i=0;i<4;i++) { if(sansFlancs && i%2)continue;const j=(i+1)%4;quad(m,dernier[i],a[i],a[j],dernier[j]); }
        else quad(m,...a);
        dernier=a;
      }
      if(bout)quad(m,...dernier.slice().reverse());
    }
    const ar=breakFamilial?-2.15:-1.87, av=breakFamilial?2.16:1.86;
    const ceinture=[[ar,.38,.75,.72,.70],[ar+.16,.29,.86,.80,.82],[-1.04,.28,.91,.83,.84],
      [.63,.28,.88,.83,.83],[av-.20,.32,.80,.80,.77],[av,.41,.71,.72,.70]];
    sections(0,ceinture,0,false,true);
    const xAr=ar+.20, xToit=breakFamilial?xAr+.15:xAr+.38, toit=breakFamilial?1.46:1.39;
    const p=(x,y,z)=>[x,y,z];
    const arBas=[xAr,.86,.76], arHaut=[xToit,toit,.64], avHaut=[.42,toit-.035,.64], avBas=[1.02,.885,.76];
    const bord=(c,sg,delta=0)=>p(c[0],c[1],sg*(c[2]+delta));
    const face=(m,x,y0,y1,z0,z1,sens)=>{
      const coins=[p(x,y0,z0),p(x,y1,z0),p(x,y1,z1),p(x,y0,z1)];
      quad(m,...(sens>0?coins:coins.reverse()));
    };
    // Une seule épaisseur de verre à chaque baie. Le jour et le reflet du ciel se lisent au travers
    // des montants, des deux appuis-tête, de la tablette arrière et du dessus de planche de bord.
    quad(1,bord(avBas,1),bord(avBas,-1),bord(avHaut,-1),bord(avHaut,1));
    quad(1,bord(arBas,-1),bord(arBas,1),bord(arHaut,1),bord(arHaut,-1));
    sections(0,[[xToit-.018,toit-.027,toit+.012,.654,.64],[.44,toit-.060,toit-.025,.654,.63]]);
    quad(2,p(xAr,.903,-.74),p(xAr,.903,.74),p(.94,.903,.74),p(.94,.903,-.74));
    quad(2,p(.52,.94,-.71),p(.52,.94,.71),p(1.01,.895,.73),p(1.01,.895,-.73));
    for(const cote of [-.39,.39]){
      sections(2,[[-.30,.89,1.115,.23,.205],[-.16,.89,1.095,.23,.205]],cote,false);
      sections(2,[[-.27,1.09,1.245,.135,.12],[-.17,1.09,1.235,.135,.12]],cote);
    }
    // Museau ouvert et boucliers saillants. La calandre et les fonds des logements reculent
    // depuis la lèvre du capot ; les lentilles suivent le galbe vers les ailes.
    sections(2,[[av-.14,.31,.49,.78,.79],[av+.045,.34,.485,.715,.736]]);
    sections(2,[[ar-.035,.34,.49,.71,.73],[ar+.12,.31,.50,.78,.79]]);
    face(2,av-.047,.47,.713,-.71,.71,1);
    face(2,av+.004,.655,.713,-.32,.32,1);
    for(const y of [.54,.58,.62])face(3,av-.022,y,y+.009,-.29,.29,1);
    face(2,av+.052,.35,.477,-.29,.29,1);
    face(3,av+.055,.372,.46,-.235,.235,1);
    face(3,ar-.040,.38,.465,-.235,.235,-1);
    for(const z of [-.16,-.11,-.06,.035,.09,.14])face(2,av+.056,.388,.440,z,z+.014,1);
    face(2,ar-.005,.52,.70,-.70,.70,-1);
    for (const signe of [-1,1]) {
      const z=x=>signe*x;
      const cote=(m,coins)=>quad(m,...(signe<0?coins.reverse():coins));
      cote(1,[bord(arBas,signe),bord(avBas,signe),bord(avHaut,signe),bord(arHaut,signe)]);
      const montant=(haut,bas,epaisseur)=>{
        const a=bord(bas,signe,.008),b=bord(haut,signe,.008);
        const tab=[a,p(a[0]+epaisseur,a[1],a[2]),p(b[0]+epaisseur,b[1],b[2]),b];
        cote(0,epaisseur<0?tab.reverse():tab);
      };
      montant(avHaut,avBas,.070);montant(arHaut,arBas,breakFamilial?-.14:-.18);
      cote(2,[p(-.08,.865,z(.775)),p(.015,.865,z(.775)),p(.015,toit-.04,z(.658)),p(-.08,toit-.04,z(.658))]);
      cote(2,[p(ar+.23,.51,z(.835)),p(av-.24,.51,z(.835)),p(av-.24,.555,z(.84)),p(ar+.23,.555,z(.84))]);
      // Les bas de caisse s’interrompent au passage des pneumatiques. Les arches s’ouvrent
      // dans la tôle et la taille des flancs change du bas de porte jusqu’à la ceinture.
      const essieux=[ar+.60,av-.61], abscisses=new Set(ceinture.map(q=>q[0]));
      for(const x of essieux)for(const dx of [-.335,-.29,-.17,0,.17,.29,.335])abscisses.add(x+dx);
      let haut0,bas0;
      for(const x of [...abscisses].sort((a,b)=>a-b)){
        let i=0;while(i+2<ceinture.length && ceinture[i+1][0]<x)i++;
        const g=ceinture[i],h=ceinture[i+1],u=(x-g[0])/(h[0]-g[0]),y=g[2]+u*(h[2]-g[2]);
        const l=g[4]+u*(h[4]-g[4]),pied=g[1]+u*(h[1]-g[1]),dx=Math.min(...essieux.map(e=>Math.abs(x-e)));
        const arc=dx<.335?.32+Math.sqrt(.335*.335-dx*dx):pied;
        const haut=p(x,y,z(l)),bas=p(x,arc,z(l-.025));
        if(haut0)cote(0,[bas0,bas,haut,haut0]);
        haut0=haut;bas0=bas;
      }
      // Poignée encastrée, petit rétro horizontal et arête du capot autour de chaque aile.
      cote(2,[p(-.43,.733,z(.833)),p(-.28,.733,z(.833)),p(-.28,.756,z(.835)),p(-.43,.756,z(.835))]);
      sections(2,[[.70,.93,1.00,.065,.07],[.82,.94,1.01,.071,.061]],z(.833));
      quad(0,p(.72,.878,z(.56)),p(.69,.885,z(.61)),p(av-.22,.810,z(.68)),p(av-.23,.806,z(.65)));
      // Contour chromé, un retour noir sous chaque optique et deux pans de verre convergents.
      const optique=(m,x,y0,y1,interieur,exterieur,decal)=>{
        const a=p(x,y0,z(interieur)),b=p(x+decal,y0+.011,z(exterieur)),c=p(x+decal,y1-.012,z(exterieur)),e=p(x,y1,z(interieur));
        const coins=[a,b,c,e];quad(m,...(signe*Math.sign(x)>0?coins.reverse():coins));
      };
      optique(3,av-.015,.495,.706,.321,.681,-.013);
      optique(4,av-.006,.514,.688,.334,.430,.011);
      optique(4,av+.005,.519,.687,.430,.598,-.022);
      optique(4,av-.017,.524,.680,.625,.671,-.003);
      optique(5,ar-.009,.537,.690,.39,.683,.018);
      for (const x of [ar+.60,av-.61]) {
        for(let i=0;i<10;i++) {
          const ang=i*Math.PI/5, suite=(i+1)*Math.PI/5;
          const pt=(angle,r,largeur)=>[x+r*Math.cos(angle),.30+r*Math.sin(angle),z(largeur)];
          const a=pt(ang,.30,.865), b=pt(suite,.30,.865), c=pt(suite,.30,.73), d=pt(ang,.30,.73);
          const ca=pt(ang,i%2?.123:.159,.870), cb=pt(suite,i%2?.159:.123,.870);
          if(i>4)quad(2,...(signe>0?[d,c,b,a]:[a,b,c,d]));
          quad(2,...(signe>0?[a,b,cb,ca]:[ca,cb,b,a]));
          faces[3].push(signe>0?[ca,cb,[x,.30,z(.872)]]:[[x,.30,z(.872)],cb,ca]);
        }
      }
    }
    return faces.map((t,i)=>{
      const nom='bitume-civil-'+(breakFamilial?'break-':'compacte-')+i;
      const forme=B.carene.normaliser(B.carene.lisser(t,34),ENVELOPPE);
      globalThis.window?.FRender?.forme(nom,forme.triangles);
      return nom;
    });
  }
  const MODELES = [modele(false),modele(true)];
  function tirage(g,k,sens) {
    let h=Math.imul(k ^ g,0x45d9f3b) ^ Math.imul(sens,0x85ebca6b);
    h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
    return (h^(h>>>16))>>>0;
  }
  function nouveau(g,k,sens) {
    const h=tirage(g,k,sens), familial=Boolean(h&1), couleur=TEINTES[(h>>>8)%TEINTES.length];
    const p=[0,0,0],r=[0,0,0];
    return {sens,k,cle:2*k+(sens>0?1:0),q:[0,0,0,1],origine:PAS*(k+.5)+((h>>>16)/65536-.5)*82, familial, p,r,
      objets:MODELES[+familial].map((shape,i)=>({shape,p,r,s:DIMENSIONS,color:i?FINITIONS[i-1]:couleur,mat:MATIERES[i],surface:'object',
        fx:i===1,window:i===1,alpha:i===1?.48:1,emissive:i===4?.025:i===5?.09:0})), pose:[0,0,0,0,0,0,1], route:{}, id:null};
  }
  function creer(graine) {
    return {graine,voitures:new Map(),revision:0,prochaine:-Infinity,vitesses:[
      -(15+tirage(graine,0,-2)%6),14+tirage(graine,0,2)%6]};
  }
  function renouveler(t,c,humains,temps) {
    t.revision++;
    const origine=c.sansFinFenetre.sOrigine;
    for (const v of humains) {
      if (!v.humain && !v.joueur) continue;
      const sa=origine+v.etat.s;
      for (const sens of [-1,1]) {
        const decal=t.vitesses[(sens+1)/2]*temps, milieu=sa-decal;
        const i0=Math.floor((milieu-HORIZON-44)/PAS), i1=Math.floor((milieu+HORIZON+44)/PAS);
        for(let k=i0;k<=i1;k++) {
          const cle=2*k+(sens>0?1:0);
          let voiture=t.voitures.get(cle);
          if (!voiture) { voiture=nouveau(t.graine,k,sens);t.voitures.set(cle,voiture); }
          voiture.revision=t.revision;
        }
      }
    }
  }
  function retirer(v,p) {
    if(v.id===null)return;
    p.world.remove(v.id);p.solids.acteurs.delete(v.id);v.id=null;
  }
  function distance2(v,p) {
    let mini=Infinity;
    for(const ph of p.voitures) {
      if(ph.v.distant)continue;
      const dx=v.p[0]-ph.pose[0],dz=v.p[2]-ph.pose[2];
      mini=Math.min(mini,dx*dx+dz*dz);
    }
    return mini;
  }
  // Le trajet absolu reste analytique. Un civil hors champ et éloigné du joueur
  // ne demande une pose 3D que cinq fois par seconde pour la sélection spatiale.
  function poser(t,v) {
    if(v.tempsPose===t.temps)return;
    v.tempsPose=t.temps;
    const c=t.c,s=v.sAbsolu-c.sansFinFenetre.sOrigine;
    const e=B.circuit.echantillon(c,s,v.route);
    const d=v.sens*Math.max(1.55,Math.min(3.35,B.circuit.largeurA(c,s,v.sens)*.49));
    v.d=d;
    const cap=e.cap+(v.sens<0?Math.PI:0), pente=Math.atan(v.sens*e.pente), roulis=v.sens*e.devers;
    const q=B.physique.quaternion(cap,pente,roulis,v.q), [x,y,z,w]=q;
    // Centre à .76 m au-dessus du revêtement, le long de la normale de la voiture.
    const a=v.p;
    a[0]=e.x-Math.sin(e.cap)*d+.76*2*(x*y-w*z);
    a[1]=e.y-Math.tan(e.devers)*d+.76*(1-2*(x*x+z*z));
    a[2]=e.z+Math.cos(e.cap)*d+.76*2*(y*z+w*x);
    v.r[0]=Math.atan2(2*(y*z+w*x),1-2*(x*x+y*y));
    v.r[1]=-Math.asin(Math.max(-1,Math.min(1,2*(x*z-w*y))));
    v.r[2]=Math.atan2(2*(x*y+w*z),1-2*(y*y+z*z));
  }
  function actualiser(co) {
    const c=co.c, p=co.physique, t=p.traficCivil || (p.traficCivil=creer(c.graine));
    const temps=t.temps=co.horloge, origine=c.sansFinFenetre.sOrigine;
    t.c=c;
    const releve=temps>=t.prochaine || temps<t.prochaine-.21;
    if(releve) {
      renouveler(t,c,co.voitures,temps);t.prochaine=temps+.2;
    }
    for (const v of t.voitures.values()) {
      if(v.revision!==t.revision) {retirer(v,p);t.voitures.delete(v.cle);continue;}
      v.sAbsolu=v.origine+t.vitesses[(v.sens+1)/2]*temps;
      const s=v.sAbsolu-origine;
      v.visible=s>=2.5 && s<=c.longueur-2.5;
      if(!v.visible){retirer(v,p);continue;}
      if(releve || v.tempsPose===undefined) poser(t,v);
      const rayon=v.id===null?CONTACT:CONTACT+12;
      const marge=(temps-v.tempsPose)*30;
      if(distance2(v,p)>(rayon+marge)**2){retirer(v,p);continue;}
      poser(t,v);
      const a=v.p,q=v.q;
      if(distance2(v,p)>rayon*rayon){retirer(v,p);continue;}
      if(v.id===null) {
        const longueur=v.familial?2.08:1.81;
        v.id=p.world.addCompound(a,[
          {type:'box',half:[longueur,.28,.80],pose:[0,-.18,0,0,0,0,1]},
          {type:'box',half:[v.familial?1.12:.92,.25,.65],pose:[-.24,.31,0,0,0,0,1]}],
          {type:'kinematic',quaternion:q,group:B.physique.GROUPES.OBSTACLE,mask:B.physique.GROUPES.VOITURE,
            queryGroup:B.physique.GROUPES.OBSTACLE,friction:.45,restitution:.06});
        p.solids.acteurs.set(v.id,{genre:'vehicule-civil',groupe:B.physique.GROUPES.OBSTACLE});
      } else {
        for(let i=0;i<3;i++)v.pose[i]=a[i];
        for(let i=0;i<4;i++)v.pose[i+3]=q[i];
        p.world.setKinematicTarget(v.id,v.pose);
      }
    }
  }
  // La démo garde sa trajectoire en l'absence de circulation. À la rencontre d'un civil,
  // elle laisse la moitié de route de celui-ci libre, suffisamment tôt pour une F1 lancée.
  function eviter(co,e,ligne) {
    const t=co.physique?.traficCivil;
    if(!t)return ligne;
    const sa=co.c.sansFinFenetre.sOrigine+e.s;
    for(const v of t.voitures.values()) {
      if(!v.visible)continue;
      const ds=v.sAbsolu-sa, fermeture=e.v-t.vitesses[(v.sens+1)/2];
      if(ds < -6 || ds > 13+Math.max(4,fermeture)*2.4)continue;
      ligne=v.sens>0 ? Math.min(ligne,v.d-2.35) : Math.max(ligne,v.d+2.35);
    }
    return ligne;
  }
  function dessiner(p,visible,sortie) {
    if(!p?.traficCivil)return;
    const t=p.traficCivil;
    for(const v of t.voitures.values()) {
      if(!v.visible)continue;
      const a=v.p, marge=(t.temps-v.tempsPose)*30;
      if(visible && !visible(a[0],a[1],a[2],2.55+marge))continue;
      poser(t,v);
      if(!visible || !marge || visible(a[0],a[1],a[2],2.55))sortie.push(...v.objets);
    }
  }
  B.traficCivil={actualiser,dessiner,eviter};
})(globalThis.BITUME=globalThis.BITUME||{});
