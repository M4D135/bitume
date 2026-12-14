(function(B){'use strict';B.poste=B.poste||{};
  const {sin,cos,exp,PI,round,floor,min,max,sqrt,abs}=Math;
  const TAU=2*PI;
  function entier(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){
      let h=2166136261;
      for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function alea(g){
    let s=g||0x6d2b79f5;
    return ()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296;};
  }
  function coefficient(hz,taux){return 1-exp(-TAU*min(hz,taux*.45)/taux);}
  // Bruit circulaire : les filtres prennent leur état initial dans la fin
  // du tampon, pas dans le silence. Le champ diffus reste feutré sous le casque.
  function fond(g,d,taux,r,force){
    const n=g.length;
    for(let i=0;i<n;i++){g[i]=2*r()-1;d[i]=2*r()-1;}
    const a=coefficient(110,taux),b=coefficient(920,taux),c=coefficient(3000,taux);
    let bas=0,mil=0,haut=0,cote=0;
    for(let i=-min(n,round(taux*.16));i<n;i++){
      const j=i<0?n+i:i,x=g[j],y=d[j];
      bas+=a*(x-bas);mil+=b*(x-mil);haut+=c*(x-haut);cote+=b*(y-cote);
      if(i<0)continue;
      const t=TAU*i/n;
      const enveloppe=(.037+.062*force)*(1+.13*sin(3*t+.8)+.08*cos(7*t));
      const centre=.58*bas+.78*(mil-bas)+.15*(haut-mil);
      const lateral=.22*cote+.012*y;
      g[i]=enveloppe*(centre+lateral);d[i]=enveloppe*(centre-lateral);
    }
  }
  // Une goutte = contact amorti, réponse propre de la coque/visière,
  // puis éclatement d'une pellicule d'eau. Aucun échantillon enregistré.
  function goutte(g,d,taux,r,debut,taille,pan,visiere,force,relief=1){
    const n=g.length;
    const masse=.20+taille*.80;
    const duree=(visiere?.019:.031)+.028*masse;
    const nb=max(4,round(taux*duree));
    const gain=(.029+.27*masse*masse)*(.48+.52*force)*relief;
    const f0=(visiere?1280:320)/( .72+.56*masse)*( .80+.40*r());
    const f1=f0*(visiere?1.83:2.47),f2=f0*(visiere?3.12:4.83);
    const w0=TAU*min(f0,taux*.43)/taux,w1=TAU*min(f1,taux*.43)/taux,w2=TAU*min(f2,taux*.43)/taux;
    const k0=2*cos(w0),k1=2*cos(w1),k2=2*cos(w2);
    let s0=0,p0=-sin(w0),s1=0,p1=-sin(w1),s2=0,p2=-sin(w2);
    const e0=exp(-1/(taux*(visiere?.0026:.0075)*(.6+masse))),e1=exp(-1/(taux*.0027)),e2=exp(-1/(taux*.0014));
    const e3=exp(-1/(taux*(.0028+.003*masse))),e4=exp(-1/(taux*.00060));
    let a0=1,a1=1,a2=1,a3=1,a4=1,bruit=0,precedent=0;
    const filtre=coefficient(visiere?3800:1900,taux);
    const attaque=max(2,round(taux*(visiere?.00024:.00040)));
    const fin=max(2,round(taux*.004));
    const gl=sqrt((1-pan*.75)*.5),gd=sqrt((1+pan*.75)*.5);
    const retard=round(taux*.00030*abs(pan));
    let il=(debut+(pan>0?retard:0))%n,ir=(debut+(pan<0?retard:0))%n;
    for(let i=0;i<nb;i++){
      const x=2*r()-1;bruit+=filtre*(x-bruit);
      const choc=.43*bruit+.20*(bruit-precedent);precedent=bruit;
      const q0=k0*s0-p0,q1=k1*s1-p1,q2=k2*s2-p2;
      const corps=(visiere?.43:.66)*s0*a0+(visiere?.29:.20)*s1*a1+.10*s2*a2;
      const bord=min(1,i/attaque,(nb-1-i)/fin);
      const v=gain*bord*bord*(corps+choc*(.78*a3+.56*a4));
      g[il]+=gl*v;d[ir]+=gd*v;
      if(++il===n)il=0;if(++ir===n)ir=0;
      p0=s0;s0=q0;p1=s1;s1=q1;p2=s2;s2=q2;
      a0*=e0;a1*=e1;a2*=e2;a3*=e3;a4*=e4;
    }
  }
  function terminer(g,d,taux){
    // Même valeur aux deux lèvres : réparation douce, sans trou de volume.
    const n=g.length,m=max(2,round(taux*.0015));
    for(const a of [g,d]){
      const ecart=(a[n-1]-a[0])*.5;
      for(let i=0;i<m;i++){
        const u=1-i/m,w=u*u*(3-2*u);
        a[i]+=ecart*w;a[n-1-i]-=ecart*w;
      }
      let somme=0;for(let i=0;i<n;i++)somme+=a[i];
      const dc=somme/n;for(let i=0;i<n;i++)a[i]-=dc;
    }
    let pic=0;for(let i=0;i<n;i++)pic=max(pic,abs(g[i]),abs(d[i]));
    if(pic>.82){const k=.82/pic;for(let i=0;i<n;i++){g[i]*=k;d[i]*=k;}}
  }
  B.poste['pluie-casque-c']={
    creer(options){
      const o=options&&typeof options==='object'?options:{};
      const taux=Number.isFinite(o.taux)?max(8000,min(192000,round(o.taux))):48000;
      const force=Number.isFinite(o.force)?max(0,min(1,o.force)):.72;
      const n=taux*6,gauche=new Float32Array(n),droite=new Float32Array(n);
      if(force===0)return {gauche,droite};
      const seed=entier(o.graine),variante=o.variante===undefined?0:entier(o.variante);
      const r=alea(seed^Math.imul(variante+1,0x9e3779b1));
      fond(gauche,droite,taux,alea(seed^Math.imul(variante+5,0x85ebca6b)),force);
      const nombre=round(80+265*force),phase=r()*TAU;
      const proportion=o.variante==='visiere'?.79:o.variante==='coque'?.23:.49;
      // Arrivées indépendantes, avec regroupements irréguliers : les impacts minuscules
      // portent le grain, les plus gros restent individualisés et spatialisés.
      for(let i=0;i<nombre;i++){
        const t=r();
        const position=floor(n*(t+.024*sin(TAU*3*t+phase)+1))%n;
        const u=r(),taille=u*u,pan=1.8*r()-.9,visiere=r()<proportion;
        goutte(gauche,droite,taux,r,position,taille,pan,visiere,force);
        // Une grosse goutte sur la visière éclate parfois en un second
        // contact, très proche mais plus léger, sur la pellicule humide.
        if(visiere&&taille>.37&&r()<.65){
          const retour=(position+round(taux*(.002+.008*r())))%n;
          goutte(gauche,droite,taux,r,retour,taille*.5,pan,true,force,.31);
        }
      }
      terminer(gauche,droite,taux);
      return {gauche,droite};
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
