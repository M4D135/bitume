(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, sin = Math.sin, cos = Math.cos, exp = Math.exp;
  const min = Math.min, max = Math.max, abs = Math.abs, cp = cos(.32), sp = sin(.32);
  const borne = (x, a, b) => max(a, min(b, x));
  // Coefficients des harmoniques avec phases propres aux conduits.
  const h2s=.12*cos(.61), h2c=.12*sin(.61), h3s=.085*cos(-1.11), h3c=.085*sin(-1.11);
  const h4s=.048*cos(.44), h4c=.048*sin(.44), h5s=.028*cos(-1.7), h5c=.028*sin(-1.7);
  function lisse(x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return x * x * (3 - 2 * x);
  }
  function graineEntiere(x, defaut) {
    if (typeof x === 'number' && Number.isFinite(x)) return x >>> 0;
    if (typeof x === 'string') {
      let h = 2166136261;
      for (let i = 0; i < x.length; i++) h = Math.imul(h ^ x.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return defaut;
  }
  function alea(graine) {
    let s = graine || 0x6d2b79f5;
    return () => {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return (s >>> 0) / 2147483648 - 1;
    };
  }
  // Modes amortis d'une impulsion, en unités réelles ; calcul récursif O(n).
  function choc(taux, modes) {
    const etats = modes.filter(m => m[0] < taux * .43).map(([f, duree, gain]) => {
      const r = exp(-1 / (taux * duree)), a = TAU * f / taux;
      return [2 * r * Math.cos(a), r * r, 0, -r * sin(a) * gain];
    });
    return () => {
      let s = 0;
      for (let j = 0; j < etats.length; j++) {
        const m = etats[j], v = m[0] * m[2] - m[1] * m[3];
        m[3] = m[2]; m[2] = v; s += v;
      }
      return s;
    };
  }
  B.poste['passage-rapport-b'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) && o.taux >= 8000 && o.taux <= 192000 ? Math.round(o.taux) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : 1;
      const graine = graineEntiere(o.graine, 442);
      const variante = graineEntiere(o.variante, 0);
      const r = alea((graine ^ Math.imul(variante, 0x9e3779b1) ^ 0x439ce72b) >>> 0);
      const n = Math.round(taux * .6), gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      // Une seule montée de rapport. Le coup de boîte et la combustion
      // résiduelle ne sont ni simultanés ni régulièrement espacés.
      const coupe = .117 + .009 * r(), reprise = .242 + .013 * r();
      const fAvant = 485 + 16 * r(), fApres = 351 + 20 * r();
      const tMetal = coupe + .041 + .005 * r();
      const tRetour = tMetal + .013 + .005 * r();
      const tPop = reprise - .034 + .010 * r();
      const tPop2 = tPop + .023 + .006 * r();
      const teinte = 1 + .07 * r();
      const metal = choc(taux, [[583*teinte,.022,.09],[1177*teinte,.014,.14],[1989*teinte,.009,.12],[2879*teinte,.006,.08]]);
      const retour = choc(taux, [[773*teinte,.015,.048],[1493*teinte,.011,.065],[2399*teinte,.006,.037]]);
      const pop = choc(taux, [[91*teinte,.041,.25],[184*teinte,.023,.17],[337*teinte,.014,.075],[709*teinte,.007,.046]]);
      const pet = choc(taux, [[133*teinte,.018,.055],[281*teinte,.010,.035],[551*teinte,.006,.025]]);
      const panMetal = .19 + .08*r(), panPop = -.15 + .07*r();
      const cBas = 1-exp(-TAU*210/taux), cMoy = 1-exp(-TAU*1700/taux);
      const cHaut = 1-exp(-TAU*Math.min(6600,taux*.37)/taux), cFluct = 1-exp(-TAU*27/taux);
      let bas=0, moy=0, haut=0, cote=0, fluct=0, phase=r()*TAU, rotor=r()*TAU, balancement=r()*TAU;
      let sommeG=0, sommeD=0, sommeFen=0;
      for (let i=0; i<n; i++) {
        const t=i/taux, blanc=r(), autre=r();
        bas += cBas*(blanc-bas); moy += cMoy*(blanc-moy); haut += cHaut*(blanc-haut);
        cote += cHaut*(autre-cote); fluct += cFluct*(blanc-fluct);
        const chute=lisse((t-coupe)/.080), relance=lisse((t-reprise)/.095);
        const charge=1-.94*lisse((t-coupe)/.011)+.94*relance;
        const f=fAvant+35*min(t,coupe)/coupe+(fApres-fAvant-35)*chute+55*relance*(t-reprise+.12)+fluct*26;
        phase += TAU*f/taux;
        rotor += TAU*(1140+1.6*f+fluct*95)/taux;
        balancement += TAU*(17+fluct*15)/taux;
        const irr=.86+.11*sin(phase/6+.9)+.29*fluct+.045*sin(balancement);
        // Les harmoniques partagent la phase, mais pas les déphasages acoustiques.
        const s1=sin(phase), c1=cos(phase), s2=2*s1*c1, c2=c1*c1-s1*s1;
        const s3=s2*c1+c2*s1, c3=c2*c1-s2*s1, s4=2*s2*c2, c4=c2*c2-s2*s2;
        const s5=s4*c1+c4*s1, c5=c4*c1-s4*s1;
        const moteur=irr*(.25*s1+h2s*s2+h2c*c2+h3s*s3+h3c*c3+h4s*s4+h4c*c4+h5s*s5+h5c*c5+.035*sin(phase/3+.7));
        const turbine=sin(rotor);
        const souffle=(haut-moy)*(.095+.065*relance)+.022*turbine*(1+.4*fluct);
        const inertie=(1-charge)*(.034*(haut-moy)+.009*turbine);
        let commun=charge*(moteur+souffle+.15*(moy-bas)) + inertie + (.016+.025*(1-charge))*bas;
        let lat=.028*charge*(cote-bas)+.012*charge*(s1*cp+c1*sp);
        const dM=t-tMetal, dR=t-tRetour, dP=t-tPop, dP2=t-tPop2;
        if(dM>=0 && dM<.13){const v=metal()+.27*(haut-bas)*exp(-dM/.004)*lisse(dM/.0005);commun+=v;lat+=panMetal*v;}
        if(dR>=0 && dR<.095){const v=retour()+.07*(haut-moy)*exp(-dR/.003);commun+=v;lat-=.18*v;}
        if(dP>=0 && dP<.24){const v=pop()+(.46*(moy-bas)+.26*bas+.18*(haut-moy))*exp(-dP/.019)*lisse(dP/.0008);commun+=v;lat+=panPop*v;}
        if(dP2>=0 && dP2<.12){const v=pet()+.13*(moy-bas)*exp(-dP2/.009);commun+=v;lat+=.09*v;}
        const fen=lisse(t/.009)*lisse((n-1-i)/(taux*.055));
        gauche[i]=(commun+lat)*fen; droite[i]=(commun-lat*.82)*fen;
        sommeG+=gauche[i]; sommeD+=droite[i]; sommeFen+=fen;
      }
      // Retrait exact de la composante continue, sans casser les bords.
      const dcG=sommeG/sommeFen, dcD=sommeD/sommeFen;
      let crete=0;
      for(let i=0;i<n;i++){
        const fen=lisse(i/(taux*.009))*lisse((n-1-i)/(taux*.055));
        gauche[i]-=dcG*fen; droite[i]-=dcD*fen;
        crete=max(crete,abs(gauche[i]),abs(droite[i]));
      }
      const gain=force*min(1,.86/max(1e-9,crete));
      for(let i=0;i<n;i++){gauche[i]*=gain;droite[i]*=gain;}
      return { gauche, droite };
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
