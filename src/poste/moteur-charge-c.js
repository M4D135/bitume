(function(B){'use strict';B.poste=B.poste||{};
  // V6 quatre temps à 10000 tr/min : 250 cycles de 720° en trois secondes.
  // Deux collecteurs, impulsions de pression dissymétriques, turbine et admission.
  const M=Math;
  const TAU=2*M.PI, CYCLES=250, TAILLE=2048, MASQUE=TAILLE-1;
  const borne=(v,a,b)=>M.max(a,M.min(b,v));
  function entier(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v!=='string')return 534;
    let h=2166136261;
    for(let i=0;i<v.length;i++)h=M.imul(h^v.charCodeAt(i),16777619);
    return h>>>0;
  }
  function alea(g){
    let s=g>>>0;
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=M.imul(s^(s>>>15),1|s);
      t^=t+M.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/2147483648-1;};
  }
  function lire(t,p){
    const i=M.floor(p), f=p-i, a=t[i&MASQUE];
    return a+(t[(i+1)&MASQUE]-a)*f;
  }
  // Réponse fréquentielle de deux collecteurs : impulsion courte avec détente,
  // réflexions retardées et résonances amorties (pas de sinusoïde unique).
  function collecteurs(taux,charge,r){
    const a=new Float64Array(TAILLE), b=new Float64Array(TAILLE);
    const avance=[],gain=[];
    for(let j=0;j<6;j++){avance[j]=j/6+.0028*r();gain[j]=1+.13*r();}
    const max=M.min(112,M.floor(taux*.43/(CYCLES/3)));
    for(let k=1;k<=max;k++){
      const hz=k*CYCLES/3, w=TAU*k;
      // Spectre d'une impulsion de souffle : attaque raide, queue plus lente.
      const x=hz/(1050+1800*charge), y=hz/(430+180*charge);
      const forme=(hz/(hz+110))/M.sqrt((1+x*x)*(1+.22*y*y));
      const res=1+.8/(1+((hz-510)/190)**2)+.72/(1+((hz-1490)/330)**2)
        +.28/(1+((hz-2840)/580)**2);
      let ar=0,ai=0,br=0,bi=0;
      for(let j=0;j<6;j++){
        const p=-w*avance[j], g=gain[j];
        if(j%2){br+=g*M.cos(p);bi+=g*M.sin(p);}
        else{ar+=g*M.cos(p);ai+=g*M.sin(p);}
      }
      const ph=-M.atan(x)-M.atan(y)*.65;
      const e1=-TAU*hz*.00041,e2=-TAU*hz*.00057;
      const ma=forme*res, ra=ma*(M.cos(ph)+.25*M.cos(ph+e1)),
        ia=ma*(M.sin(ph)+.25*M.sin(ph+e1)),
        rb=ma*(M.cos(ph)+.21*M.cos(ph+e2)),
        ib=ma*(M.sin(ph)+.21*M.sin(ph+e2));
      const ca=ar*ra-ai*ia, sa=ar*ia+ai*ra, cb=br*rb-bi*ib, sb=br*ib+bi*rb;
      const pas=w/TAILLE, cs=M.cos(pas), sn=M.sin(pas);
      let c=1,s=0;
      for(let i=0;i<TAILLE;i++){
        a[i]+=ca*c-sa*s;b[i]+=cb*c-sb*s;
        const nc=c*cs-s*sn;s=s*cs+c*sn;c=nc;
      }
    }
    let pic=0;
    for(let i=0;i<TAILLE;i++)pic=M.max(pic,M.abs(a[i]+b[i]));
    const g=1/M.max(pic,1);
    for(let i=0;i<TAILLE;i++){a[i]*=g;b[i]*=g;}
    return [a,b];
  }
  // Bruit exactement périodique : une première traversée amorce chaque filtre,
  // la seconde produit le signal. Le résidu initial est sous la précision float.
  function turbulence(n,taux,r){
    const brut=new Float32Array(n), bas=new Float32Array(n), haut=new Float32Array(n);
    for(let i=0;i<n;i++)brut[i]=r();
    const coef=f=>1-M.exp(-TAU*M.min(f,taux*.42)/taux);
    const c0=coef(110),c1=coef(820),c2=coef(2100),c3=coef(7600);
    let l=0,m=0,h=0,u=0;
    for(let passage=0;passage<2;passage++)for(let i=0;i<n;i++){
      const v=brut[i];l+=c0*(v-l);m+=c1*(v-m);h+=c2*(v-h);u+=c3*(v-u);
      if(passage){bas[i]=m-l;haut[i]=u-h;}
    }
    return [bas,haut];
  }
  B.poste['moteur-charge-c']={creer(options){
    const o=options&&typeof options==='object'?options:{};
    const taux=Number.isFinite(o.taux)?M.round(borne(o.taux,8000,192000)):48000;
    const force=Number.isFinite(o.force)?borne(o.force,0,1):1;
    const r=alea(entier(o.graine)^M.imul(entier(o.variante),0x9e3779b1));
    const n=3*taux, gauche=new Float32Array(n),droite=new Float32Array(n);
    const [a,b]=collecteurs(taux,force,r),[bas,haut]=turbulence(n,taux,r);
    const p0=r()*M.PI,p1=r()*M.PI,p2=r()*M.PI;
    // Toutes les fréquences sont des multiples de 1/3 Hz. La modulation
    // de phase revient elle aussi à son origine sans fondu ni baisse de régime.
    const turbine=M.round(3*M.min(taux*.28,2900+190*r()));
    const lame=M.round(3*M.min(taux*.40,5200+210*r()));
    const decal=M.round(taux*.00029), retard=M.round(taux*.00071);
    const bruitGain=borne(M.sqrt(taux/48000),.65,2);
    let sg=0,sd=0;
    const volume=.32+.68*force;
    for(let i=0;i<n;i++){
      const t=TAU*i/n, lent=M.sin(3*t+p0), tremble=M.sin(11*t+p1);
      const phase=(CYCLES*i/n+.021*lent+.009*tremble)*TAILLE;
      const aa=lire(a,phase),bb=lire(b,phase), puls=aa+bb;
      const aig=haut[i], souffle=bas[i];
      const pression=1+.028*lent+.023*tremble;
      const siffle=M.sin(t*turbine+.55*M.sin(7*t+p2)+.13*tremble);
      const pale=M.sin(t*lame+.37*M.sin(5*t+p1));
      const turbo=(.035+.083*force)*(siffle*(.65+.13*lent+.08*tremble)+.20*pale);
      const grain=bruitGain*((.10+.15*force)*aig*(.68+.32*M.min(1,M.abs(puls)))
        +(.17+.035*lent)*souffle);
      const chassis=.058*M.sin(t*500+p2)+.045*M.sin(t*250+p1);
      const moteur=pression*(.92*puls-.08*puls*puls*puls)+chassis;
      const j=(i+n-decal)%n,k=(i+n-retard)%n;
      const milieu=moteur+turbo+grain;
      const largeur=.14*(aa-bb)+bruitGain*(.10*(haut[j]-haut[k])+.035*bas[k]);
      // Saturation douce, pas de limiteur à mémoire ni d'écrêtage brutal.
      const g=volume*(milieu+largeur),d=volume*(milieu-largeur);
      gauche[i]=g/(1+.60*M.abs(g));droite[i]=d/(1+.60*M.abs(d));
      sg+=gauche[i];sd+=droite[i];
    }
    sg/=n;sd/=n;let pic=0;
    for(let i=0;i<n;i++){
      gauche[i]-=sg;droite[i]-=sd;pic=M.max(pic,M.abs(gauche[i]),M.abs(droite[i]));
    }
    const gain=M.min(1,.86/M.max(pic,1e-12));
    for(let i=0;i<n;i++){gauche[i]*=gain;droite[i]*=gain;}
    // Choisir une origine calme dans le signal périodique, sans modifier
    // ni supprimer d’échantillons. Le raccord conserve la pente naturelle.
    let origine=0, cout=Infinity;
    for(let i=1;i<M.floor(taux*.08);i++){
      const dg=gauche[i]-gauche[i-1],dd=droite[i]-droite[i-1];
      const cg=gauche[i+1]-gauche[i],cd=droite[i+1]-droite[i];
      const c=M.max(M.abs(dg),M.abs(dd))+.15*(M.abs(cg-dg)+M.abs(cd-dd));
      if(c<cout){cout=c;origine=i;}
    }
    if(origine)for(const canal of [gauche,droite]){
      canal.subarray(0,origine).reverse();canal.subarray(origine).reverse();canal.reverse();
    }
    return {gauche,droite};
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
