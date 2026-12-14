(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI, imul=Math.imul;
  function cle(v,defaut){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v!=='string')return defaut;
    let h=2166136261;
    for(let i=0;i<v.length;i++)h=imul(h^v.charCodeAt(i),16777619);
    return h>>>0;
  }
  function melange(x){x=imul(x^(x>>>16),0x7feb352d);x=imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0;}
  const bruit=(i,s)=>melange(i^s)/2147483648-1;
  function alea(s){return ()=>{s=(s+0x9e3779b9)>>>0;return melange(s)/4294967296;};}
  const borne=(v,a,b)=>v<a?a:v>b?b:v;
  B.poste['pneus-mouille-a']={creer(options){
    const o=options&&typeof options==='object'?options:{};
    const taux=Number.isFinite(o.taux)&&o.taux>0?borne(Math.round(o.taux),8000,192000):48000;
    const force=Number.isFinite(o.force)?borne(o.force,0,1):1;
    const n=5*taux, gauche=new Float32Array(n),droite=new Float32Array(n);
    if(force===0)return {gauche,droite};
    const graine=melange(cle(o.graine,350)^melange(cle(o.variante,0)+0x278ad341));
    const r=alea(graine),s0=melange(graine+1),s1=melange(graine+2),s2=melange(graine+3);
    // Chaque bruit est indexé circulairement. Le filtre reçoit 0,75 s de fin
    // de boucle avant le premier échantillon, sans extinction à la jonction.
    const lp=f=>1-Math.exp(-TAU*Math.min(f,taux*.45)/taux);
    const a=lp(45),b=lp(195),c=lp(600),d=lp(1700),e=lp(5300),f=lp(8700),m=lp(2.4), mlent=lp(5.5), filtre=lp(6400);
    let bas=0,haut=0,mil=0,env=0, l0=0,l1=0,l2=0,l3=0,r0=0,r1=0,r2=0,r3=0, lf=0,rf=0, le=0,re=0;
    for(let i=-Math.floor(taux*.75);i<n;i++){
      const j=i<0?n+i:i, commun=bruit(j,s0), wl=bruit(j,s1),wr=bruit(j,s2);
      bas+=a*(commun-bas);haut+=b*(commun-haut);mil+=c*(commun-mil);env+=m*(commun-env);
      l0+=c*(wl-l0);l1+=d*(wl-l1);l2+=e*(wl-l2);l3+=f*(wl-l3);
      r0+=c*(wr-r0);r1+=d*(wr-r1);r2+=e*(wr-r2);r3+=f*(wr-r3);
      le+=mlent*(wl-le);re+=mlent*(wr-re);
      lf+=filtre*(.30*(l1-l0)+.34*(l2-l1)+.09*(l3-l2)-lf);
      rf+=filtre*(.30*(r1-r0)+.34*(r2-r1)+.09*(r3-r2)-rf);
      if(i<0)continue;
      // Graves solidaires de la caisse ; souffle des sculptures décorrélé.
      const roulement=.46*(haut-bas)+.17*(mil-haut), humide=1+13*env;
      const l=humide*borne(1+8*le,.58,1.42)*lf;
      const rr=humide*borne(1+8*re,.58,1.42)*rf;
      gauche[i]=roulement+l+.19*rr;droite[i]=roulement+rr+.19*l;
    }
    // Petites claques sur les flancs et bouffées d'eau dans les rainures.
    // Les événements passent aussi par l'origine circulaire du tampon.
    function impact(debut,duree,amplitude,pan,frequence,large){
      const longueur=Math.ceil(duree*taux), attaque=Math.max(2,Math.floor(taux*(large?.005:.00065)));
      const dec=Math.exp(-1/(taux*duree*.25)), alfa=lp(large?3600:5400), beta=lp(large?300:900);
      const angle=TAU*Math.min(frequence,taux*.37)/taux, cos=Math.cos(angle),sin=Math.sin(angle);
      let x=0,y=0, v=1,w=0, env=1, phase=melange(r()*4294967296)||1,j=debut;
      const gl=amplitude*(.58-.42*pan),gr=amplitude*(.58+.42*pan);
      for(let k=0;k<longueur;k++){
        phase^=phase<<13;phase^=phase>>>17;phase^=phase<<5;
        const q=(phase>>>0)/2147483648-1;
        x+=alfa*(q-x);y+=beta*(q-y);
        const nv=v*cos-w*sin;w=w*cos+v*sin;v=nv;
        const montee=k<attaque?k/attaque:1;
        const reste=longueur-k-1, fin=reste>attaque?1:reste/(attaque+1);
        const s=(x-y+(large?.025:.095)*v)*env*montee*fin;
        gauche[j]+=gl*s;droite[j]+=gr*s;
        if(++j===n)j=0;env*=dec;
      }
    }
    for(let k=0;k<42;k++){
      const debut=Math.floor(r()*n),pan=(r()<.5?-1:1)*(.64+.36*r());
      impact(debut,.008+.028*r(),.12+.20*r(),pan,1050+2600*r(),false);
    }
    const cote=r()<.5?-1:1;
    for(let k=0;k<10;k++){
      const debut=Math.floor(r()*n),pan=cote*(k%2?1:-1)*(.72+.28*r());
      impact(debut,.075+.14*r(),.27+.29*r(),pan,170+450*r(),true);
      // Une poche d’eau éjecte plusieurs gouttes vers le même flanc.
      for(let j=0;j<4;j++){
        const t=(debut+Math.floor(taux*(.006+j*.013+.019*r())))%n;
        impact(t,.007+.018*r(),.18+.26*r(),pan,1150+2100*r(),false);
      }
    }
    // Pas de DC. Même gain des deux oreilles pour garder la position des jets.
    let ml=0,mr=0;
    for(let i=0;i<n;i++){ml+=gauche[i];mr+=droite[i];}
    ml/=n;mr/=n;
    let pic=0;
    for(let i=0;i<n;i++){
      gauche[i]-=ml;droite[i]-=mr;
      const ag=gauche[i]<0?-gauche[i]:gauche[i], ad=droite[i]<0?-droite[i]:droite[i];
      if(ag>pic)pic=ag;if(ad>pic)pic=ad;
    }
    const gain=force*Math.min(2.3*Math.sqrt(Math.max(1,taux/48000)),.82/Math.max(pic,1e-12));
    for(let i=0;i<n;i++){gauche[i]*=gain;droite[i]*=gain;}
    // Choisit un point de lecture à pente faible dans les deux canaux :
    // aucune fenêtre de silence, aucune inversion de phase ni clic de reprise.
    let coupe=0,score=Infinity;
    for(let i=0;i<Math.floor(taux*.12);i++){
      const p=i===0?n-1:i-1, q=i+1;
      const dl=gauche[i]-gauche[p],dr=droite[i]-droite[p];
      const el=gauche[q]-gauche[i],er=droite[q]-droite[i];
      const s=dl*dl+dr*dr+.015*(el*el+er*er);
      if(s<score){score=s;coupe=i;}
    }
    if(coupe)for(const canal of [gauche,droite]){
      canal.subarray(0,coupe).reverse();canal.subarray(coupe).reverse();canal.reverse();
    }
    return {gauche,droite};
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
