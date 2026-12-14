(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI, DUREE=1.8;
  const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
  const doux=x=>{x=borne(x,0,1);return x*x*(3-2*x);};
  function entier(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){
      let h=2166136261;
      for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function hasard(s){return ()=>{
    s=(s+0x6d2b79f5)|0;
    let t=Math.imul(s^(s>>>15),1|s);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  };}
  // Résonateur à deux pôles : lisse frappée, peau de carrosserie et nervures.
  function mode(f,dec,taux){
    f=Math.min(f,taux*.42);
    const r=Math.exp(-1/(dec*taux));
    const a=2*r*Math.cos(TAU*f/taux), b=-r*r;
    const gain=Math.sin(TAU*f/taux);
    let p=0,q=0;
    return x=>{const y=a*p+b*q+gain*x;q=p;p=y;return y;};
  }
  function synthetiser(o,taux){
    const force=Number.isFinite(o.force)?borne(o.force,0,1):.75;
    const variante=o.variante===undefined?0:entier(o.variante);
    const droiteProche=o.variante==='droite'||(o.variante!=='gauche'&&(variante&1)===0);
    const r=hasard(entier(o.graine)^Math.imul(variante+1,0x9e3779b1));
    const n=Math.round(taux*DUREE), gauche=new Float32Array(n),droite=new Float32Array(n);
    if(force===0)return {gauche,droite};
    // Les raccords et boulons interrompent brièvement le contact. Le dernier
    // rebond libère la lisse, qui continue à vibrer sans frottement.
    const instants=[.012,.22,.48,.78,1.07,1.32,1.43];
    const chocs=[];
    for(let j=0;j<instants.length;j++){
      const i=Math.round((instants[j]+(j?(r()-.5)*.064:0))*taux);
      const a=(.52+.48*r())*(j===0?1:j===6?.64:.72), signe=r()<.5?-1:1;
      chocs.push({i,a,signe,recul:1});
      // Jeu entre les raccords : un second choc, beaucoup plus léger.
      chocs.push({i:i+Math.round(taux*(.006+.012*r())),a:a*(.13+.14*r()),signe:-signe,recul:.12});
    }
    const phase=r()*TAU;
    const facteur=.91+.18*r(), duree=.94+.12*r();
    const rail1=mode(178*facteur,.145*duree,taux),rail2=mode(386*facteur,.103*duree,taux);
    const rail3=mode(737*facteur,.061*duree,taux),rail4=mode(1241*facteur,.035*duree,taux);
    const peau=mode(284*facteur,.033,taux);
    const coef=f=>1-Math.exp(-TAU*Math.min(f,taux*.44)/taux);
    const c1=coef(230),c2=coef(1350),c3=coef(5300),c4=coef(110),c5=coef(1900);
    const kImpact=Math.exp(-1/(.012*taux)),kRebond=Math.exp(-1/(.046*taux));
    const proche=droiteProche?droite:gauche,loin=droiteProche?gauche:droite;
    let bas=0,milieu=0,haut=0,lent=0,diffus=0,envImpact=0,rebond=0,indice=0;
    let ph1=phase,ph2=phase*.57,ph3=phase*.31, sommeP=0,sommeL=0,sommeFen=0;
    let pression=.6,sillon=1,deriv=0,mod2=0,adh=1;
    const retard=Math.max(1,Math.round(taux*.00072));
    for(let i=0;i<n;i++){
      const t=i/taux, w=2*r()-1, w2=2*r()-1;
      bas+=c1*(w-bas);milieu+=c2*(w-milieu);haut+=c3*(w-haut);
      lent+=c4*(w2-lent);diffus+=c5*(w2-diffus);
      let impulse=0;
      if(indice<chocs.length&&i===chocs[indice].i){
        const c=chocs[indice++];impulse=c.a*c.signe;envImpact+=c.a;rebond+=1.35*c.a*c.recul;
      }
      envImpact*=kImpact;rebond*=kRebond;
      const contact=doux(t/.024)*doux((1.465-t)/.105);
      if((i&15)===0){
        pression=.64+.13*Math.sin(TAU*2.7*t+phase)+.08*Math.sin(TAU*7.9*t);
        sillon=1+.31*Math.sin(TAU*(27*t+6*t*t)+phase)+.13*Math.sin(TAU*57*t+2*phase);
        deriv=110*Math.sin(TAU*3.1*t+phase);mod2=135*Math.sin(TAU*5*t);
        const a=Math.sin(TAU*11.3*t+phase);adh=.64+.36*a*a;
      }
      const charge=contact*(pression+.65*lent)*(1-.94*Math.min(1,rebond));
      const grain=(.73*(haut-milieu)+.35*(milieu-bas)+.16*(w-haut)+.075*bas)*charge*sillon;
      // Collage/glissement : deux crissements inharmoniques, pas une sirène.
      const freq=(1890+460*charge+deriv+350*lent)*facteur;
      ph1+=TAU*Math.min(freq,taux*.38)/taux;
      ph2+=TAU*Math.min(freq*1.63+mod2,taux*.43)/taux;
      ph3+=TAU*Math.min(870+380*charge+190*lent,taux*.38)/taux;
      const intermittent=doux((charge-.34)/.30)*adh;
      const cri=charge*intermittent*(.13*Math.sin(ph1)+.057*Math.sin(ph2)+.018*Math.sin(ph3));
      const claquement=envImpact*(.54*(w-bas)+.17*bas);
      const excitation=impulse+.0035*grain+.008*envImpact*w;
      const metal=.16*rail1(excitation)+.135*rail2(excitation)+.086*rail3(excitation)+.055*rail4(excitation);
      const caisse=.12*peau(impulse+.004*grain);
      const commun=grain+cri+claquement+metal+caisse;
      const fen=doux(t/.006)*doux((n-1-i)/(taux*.085));
      const p=fen*(commun+.035*charge*(diffus-lent));
      const l=fen*(.68*(grain+cri+claquement)+.82*metal+.91*caisse+.038*charge*(w2-diffus))
        +(i>=retard?.095*proche[i-retard]:0)*fen;
      proche[i]=p;loin[i]=l;sommeP+=proche[i];sommeL+=loin[i];sommeFen+=fen;
    }
    // Compensation continue pondérée : ne crée aucun saut aux extrémités.
    const dcP=sommeP/sommeFen,dcL=sommeL/sommeFen;
    let crete=0;
    for(let i=0;i<n;i++){
      const fen=doux(i/(taux*.006))*doux((n-1-i)/(taux*.085));
      proche[i]-=dcP*fen;loin[i]-=dcL*fen;
      crete=Math.max(crete,Math.abs(proche[i]),Math.abs(loin[i]));
    }
    const gain=Math.min(1.55,.86/Math.max(1e-9,crete))*Math.pow(force,.67);
    for(let i=0;i<n;i++){proche[i]*=gain;loin[i]*=gain;}
    proche[0]=loin[0]=proche[n-1]=loin[n-1]=0;
    return {gauche,droite};
  }
  // Au-delà de 48 kHz, la bande utile reste celle du cockpit : interpolation
  // sans relancer les résonateurs au taux du périphérique.
  function interpoler(a,n){
    const b=new Float32Array(n),rapport=(a.length-1)/(n-1);
    let somme=0,poids=0;
    for(let i=1;i<n-1;i++){
      const x=i*rapport,j=Math.floor(x),u=x-j;
      b[i]=a[j]+u*(a[j+1]-a[j]);somme+=b[i];poids+=Math.min(i,n-1-i,128)/128;
    }
    const dc=somme/poids;
    for(let i=1;i<n-1;i++)b[i]-=dc*Math.min(i,n-1-i,128)/128;
    return b;
  }
  B.poste['raclement-glissiere-d']={creer(options){
    const o=options&&typeof options==='object'?options:{};
    const taux=Number.isFinite(o.taux)?borne(Math.round(o.taux),8000,192000):48000;
    const son=synthetiser(o,Math.min(taux,48000));
    if(taux<=48000)return son;
    const n=Math.round(taux*DUREE);
    return {gauche:interpoler(son.gauche,n),droite:interpoler(son.droite,n)};
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
