(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const lisse=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
  function entier(x,defaut){
    if(typeof x==='number'&&Number.isFinite(x))return x>>>0;
    if(typeof x==='string'){
      let h=2166136261;
      for(let i=0;i<x.length;i++)h=Math.imul(h^x.charCodeAt(i),16777619);
      return h>>>0;
    }
    return defaut;
  }
  function alea(s){
    return ()=>{
      s=(s+0x6d2b79f5)|0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/2147483648-1;
    };
  }
  B.poste['raclement-glissiere-a']={
    creer(options){
      const o=options&&typeof options==='object'?options:{};
      const taux=Number.isFinite(o.taux)?Math.round(clamp(o.taux,8000,192000)):48000;
      const force=Number.isFinite(o.force)?clamp(o.force,0,1):.75;
      const n=Math.round(1.8*taux),gauche=new Float32Array(n),droite=new Float32Array(n);
      if(!force)return {gauche,droite};
      const graine=entier(o.graine,353),variante=entier(o.variante,0);
      const r=alea(graine^Math.imul(variante+1,0x9e3779b1));
      const couleur=.91+.09*r(),cote=variante&1?-1:1;
      // Irrégularités de pression de la tôle et joints successifs de la lisse.
      const temps=[.035,.207,.396,.683,.756,1.083,1.362];
      const coups=temps.map((t,i)=>({i:Math.round((t+.013*r())*taux),
        a:(i===0?1:i===3?.9:.47+.19*r()),largeur:Math.round((.025+.016*(r()+1))*taux)}));
      // Résonances amorties : flexion de l'acier, puis vibration de la tôle.
      const modes=[[185,15,.34],[347,20,.24],[683,26,.17],[1091,33,.12],[1837,55,.09],[2893,83,.06]]
        .map(([f,d,a])=>{
          const w=TAU*Math.min(f*couleur*(1+.045*r()),taux*.42)/taux;
          const p=Math.exp(-d/taux);
          return {a,co:2*p*Math.cos(w),p2:p*p,inj:Math.sin(w),x:0,y:0};
        });
      // Filtres de bruit à un pôle, adaptés à la fréquence d'échantillonnage.
      const pole=f=>1-Math.exp(-TAU*Math.min(f,taux*.42)/taux);
      const c0=pole(95),c1=pole(420),c2=pole(2200),c3=pole(6600),cp=pole(18),ch=pole(33);
      const cFar=pole(2600),retard=new Float32Array(Math.max(1,Math.round(taux*.00058)));
      const amortiChoc=Math.exp(-1/(.019*taux));
      let k=0,ip=0,contact=0,friction=0,l0=0,l1=0,l2=0,l3=0,far=0,dcL=0,dcR=0;
      let p0=0,p1=0,q0=0,q1=0,ac=0,bc=0,da=0,db=0;
      const d1=Math.exp(-TAU*47/taux),d2=Math.exp(-TAU*105/taux),d1c=d1*d1,d2c=d2*d2;
      const control=Math.max(1,Math.round(taux/180));
      let cible=0,dp=0,pression=.5,crissement=.4,bruitCible=0;
      let phase=0,frequence=0,df=0,accroche=0,dAccroche=0;
      const attaque=Math.round(.018*taux),fin=Math.round(1.48*taux),fondu=Math.round(.11*taux),relache=Math.round(.105*taux);
      const bordDebut=Math.round(.006*taux),pasPhase=TAU/taux;
      const gain=Math.pow(force,.8);
      let sommeL=0,sommeR=0;
      for(let i=0;i<n;i++){
        const t=i/taux;
        if(i%control===0){
          cible=clamp(.65+.25*r()+.15*Math.sin(TAU*6.7*t)+.12*Math.sin(TAU*13.9*t),.12,1);
          dp=(cible-pression)/control;
          crissement=.24+.76*lisse((cible-.36)/.56);
          const f=clamp((1350+670*cible+38*r()+280*Math.sin(TAU*1.9*t))*couleur,450,taux*.37);
          const ca=2*d1*Math.cos(TAU*f/taux),cb=2*d2*Math.cos(TAU*Math.min(f*1.84,taux*.43)/taux);
          if(i===0){ac=ca;bc=cb;frequence=f;}
          df=(f-frequence)/control;
          const griffe=lisse((cible-.48)/.42)*(.55+.45*Math.sin(TAU*2.7*t+.4));
          dAccroche=(griffe-accroche)/control;
          da=(ca-ac)/control;db=(cb-bc)/control;
          bruitCible=.86+.14*r();
        }
        pression+=dp;ac+=da;bc+=db;frequence+=df;accroche+=dAccroche;
        phase+=pasPhase*frequence;if(phase>=TAU)phase-=TAU;
        // Le bord de tôle mord, décroche, puis cesse de toucher vers 1,48 s.
        const suivant=k<coups.length?coups[k]:null;
        const distance=suivant?(suivant.i-i)/suivant.largeur:2;
        const dernier=k?coups[k-1]:null;
        const reprise=dernier?(i-dernier.i)/dernier.largeur:2;
        const bond=(k>0&&suivant? .27+.73*lisse(distance):1)*(.33+.67*lisse(reprise));
        const env=lisse(i/attaque)*lisse((fin-i)/relache)*bond;
        const w=r(),w2=r();
        l0+=c0*(w-l0);l1+=c1*(w-l1);l2+=c2*(w-l2);l3+=c3*(w-l3);
        contact+=cp*(w-contact);
        let impulsion=0;
        if(k<coups.length&&i===coups[k].i){
          impulsion=coups[k].a;friction+=impulsion;k++;
        }
        friction*=amortiChoc;
        const bruit=(l2-l1)*.92+(l3-l2)*.55+(l1-l0)*.62;
        const stick=(w-l2)*(.020+.035*crissement)*env*pression;
        const p=ac*p0-d1c*p1+stick; p1=p0;p0=p;
        const q=bc*q0-d2c*q1+stick*.63; q1=q0;q0=q;
        let metal=0;
        for(let j=0;j<modes.length;j++){
          const m=modes[j],x=m.co*m.x-m.p2*m.y+m.inj*(impulsion+.012*env*pression*(l1-l0));
          m.y=m.x;m.x=x;metal+=m.a*x;
        }
        const harmonique=frequence<taux*.225?.042*(1-lisse((frequence/taux-.18)/.045)):0;
        const chant=accroche*(.105*Math.sin(phase)+harmonique*Math.sin(phase*2+.6));
        const scrape=env*pression*bruitCible*(bruit*.95+crissement*(p*.76+q*.92)+contact*.24+chant);
        const choc=friction*((l3-l1)*.30+(l1-l0)*.40);
        const signal=scrape+choc+metal*.55;
        far+=cFar*(signal-far);
        const distant=retard[ip];retard[ip]=far;ip=(ip+1)%retard.length;
        const proche=signal*.96+env*pression*(w2-l0)*.035;
        const autre=.57*signal+.17*distant;
        let l=cote>0?autre:proche,rr=cote>0?proche:autre;
        dcL+=ch*(l-dcL);dcR+=ch*(rr-dcR);
        const bord=lisse(i/bordDebut)*lisse((n-1-i)/fondu);
        l=(l-dcL)*bord;rr=(rr-dcR)*bord;
        gauche[i]=l;droite[i]=rr;sommeL+=l;sommeR+=rr;
      }
      // Retire le résidu continu sans casser les bords du transitoire.
      let poids=0;
      for(let i=0;i<n;i++)poids+=lisse(i/fondu)*lisse((n-1-i)/fondu);
      let pic=0;
      for(let i=0;i<n;i++){
        const p=lisse(i/fondu)*lisse((n-1-i)/fondu)/poids;
        gauche[i]-=sommeL*p;droite[i]-=sommeR*p;
        pic=Math.max(pic,Math.abs(gauche[i]),Math.abs(droite[i]));
      }
      const limite=gain*Math.min(1,.86/Math.max(pic,1e-12));
      for(let i=0;i<n;i++){gauche[i]*=limite;droite[i]*=limite;}
      return {gauche,droite};
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
