(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Arrivées étalées de plusieurs portions du canal de foudre. L'air et le
  // trajet diffus effacent le front d'onde : aucun impact ni bruit de métal.
  const DUREE = 10;
  const TAU = 2 * Math.PI;
  // Temps du maximum, largeur à l'avant, largeur à l'arrière, poids.
  const ARRIVEES = [
    [[1.12,.52,.79,.63],[2.65,.60,.92,1],[4.43,.68,.99,.73],[6.35,.72,1.15,.42],[8.02,.52,.79,.22]],
    [[.88,.43,.70,.46],[2.13,.53,.78,.76],[3.82,.64,.96,.96],[5.60,.63,.94,.62],[7.85,.78,1.15,.38]],
    [[1.44,.63,.88,.85],[3.08,.61,.92,.54],[4.87,.74,1.07,1],[6.87,.64,.94,.55],[8.27,.48,.68,.20]]
  ];
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let n = 2166136261;
      for (let i = 0; i < graine.length; i++) n = Math.imul(n ^ graine.charCodeAt(i), 16777619);
      return n >>> 0;
    }
    return 20;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
    };
  }
  const doux = x => x <= 0 ? 0 : x >= 1 ? 1 : x*x*(3-2*x);
  const coefficient = (hz, taux) => 1 - Math.exp(-TAU * hz / taux);

  B.poste['son-tonnerre-loin'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) && o.taux >= 1000 && o.taux <= 192000 ? Math.round(o.taux) : 48000;
      const force = Number.isFinite(o.force) ? Math.min(1, Math.max(0, o.force)) : .7;
      const variante = Number.isInteger(o.variante) && o.variante >= 0 && o.variante < 3 ? o.variante : 0;
      const n = taux * DUREE, gauche = new Float32Array(n), droite = new Float32Array(n);
      if (force === 0) return { gauche, droite };
      const r = alea(graineEntiere(o.graine) ^ Math.imul(variante+1, 0x9e3779b1));
      // Calcul à fréquence réduite : le tonnerre distant perd ses aigus.
      // Interpolation linéaire et filtrage en cascade, sans oscillateur tonal.
      const base = Math.min(taux, 4000), m = base * DUREE + 1;
      const g = new Float32Array(m), d = new Float32Array(m);
      const bosses = ARRIVEES[variante].map(([t,a,b,v]) => [t+.13*r(),a,b,v*(1+.12*r())]);
      const k12 = coefficient(12,base), k36 = coefficient(36,base);
      const k90 = coefficient(90+10*variante,base), k160 = coefficient(160-15*variante,base);
      const k240 = coefficient(240,base), k1 = coefficient(1.7,base);
      const exp=Math.exp, abs=Math.abs;
      let bas=0, bas2=0, dc=0, med=0, med2=0, md=0, diff=0, diff2=0, dd=0, diffR=0, diffR2=0, ddR=0, souffle=0;
      let texture=0;
      for (let i=0; i<m; i++) {
        const t=i/base;
        let env=0;
        for (let b=0;b<bosses.length;b++) {
          const bosse=bosses[b], x=(t-bosse[0])/(t<bosse[0]?bosse[1]:bosse[2]);
          env+=bosse[3]*(.86*exp(-2*x*x)+.14*exp(-.60*x*x));
        }
        const fenetre=doux(t/.55)*doux((DUREE-t)/1.45);
        bas+=k90*(r()-bas); bas2+=k36*(bas-bas2); dc+=k12*(bas2-dc);
        med+=k240*(r()-med); med2+=k160*(med-med2); md+=k36*(med2-md);
        diff+=k160*(r()-diff); diff2+=k90*(diff-diff2); dd+=k12*(diff2-dd);
        diffR+=k160*(r()-diffR); diffR2+=k90*(diffR-diffR2); ddR+=k12*(diffR2-ddR);
        souffle+=k1*(r()-souffle);
        texture+=k36*(r()-texture);
        const commun=(2.7*(bas2-dc)+.65*(1-.65*t/DUREE)*(med2-md)*(1+.4*texture))*env*fenetre*(1+1.6*souffle);
        const diffus=.55*env*fenetre;
        g[i]=commun+diffus*(diff2-dd); d[i]=commun+diffus*(diffR2-ddR);
      }
      let sg=0, sd=0;
      const dernier=n-1, rapport=(m-1)/dernier;
      for (let i=0;i<n;i++) {
        const x=i===dernier?m-1:i*rapport, j=x|0, f=x-j, k=j<m-1?j+1:j;
        gauche[i]=g[j]+(g[k]-g[j])*f; droite[i]=d[j]+(d[k]-d[j])*f;
        sg+=gauche[i]; sd+=droite[i];
      }
      // Supprime le continu avec une correction lisse, nulle aux extrémités.
      // Somme exacte des poids (4*u*(1-u))², pour u=i/(n-1).
      // Valeur et dérivée nulles aux deux bords.
      const poids=8/15*(dernier-1/(dernier*dernier*dernier));
      sg/=poids; sd/=poids;
      let crete=0;
      for (let i=0;i<n;i++) {
        const u=i/dernier, w=4*u*(1-u);
        gauche[i]-=sg*w*w; droite[i]-=sd*w*w;
        const a=abs(gauche[i]), b=abs(droite[i]);
        if(a>crete) crete=a; if(b>crete) crete=b;
      }
      const gain=.82*force/Math.max(crete,1e-8);
      for(let i=0;i<n;i++) { gauche[i]*=gain; droite[i]*=gain; }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
