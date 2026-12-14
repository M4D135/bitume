(function(B){'use strict';B.poste=B.poste||{};
  // Angles en radians, temps en secondes ; RGB linéaire ADDITIF, sans tonemapping.
  // La silhouette des feuilles et l'occlusion spatiale restent au moteur.
  // Direction E : table immuable construite une seule fois ; aucun objet créé
  // dans les deux fonctions chaudes. Pas de cache dépendant de l'ordre d'appel.
  const noir = Object.freeze([0, 0, 0]);
  const clamp = x => Math.max(0, Math.min(1, x));
  const doux = x => { x = clamp(x); return x*x*(3-2*x); };
  const A = 453, H = 113;
  const table = [];

  // Pas angulaire de 0,007° près du disque, puis 0,028° et 0,224°.
  function angleDe(i) {
    return i <= 128 ? i/8192 : i <= 384 ? .015625+(i-128)/2048 : .140625+(i-384)/256;
  }
  function hauteurDe(i) {
    return i <= 80 ? (i-32)/512 : .09375+(i-80)/64;
  }
  // Deux diffusions (forward scattering étroit et voile large), bord du
  // disque adouci. Extinction progressive au-delà de l'auréole.
  function teinte(a,h) {
    const visible = doux((h+.0625)/.078125);
    const haut = doux(h/.59375);
    const noyau = 1-doux((a-.0034)/.0060);
    const q = a/(.027-.007*haut), p = a/(.115-.030*haut);
    const proche = .295/(1+q*q)**2;
    const large = .09/(1+p*p)**2;
    const bord = 1-doux((a-.20)/.20625);
    const coeur = .61*noyau;
    // Le cœur surexposé blanchit la lumière diffusée juste devant le disque.
    const ambre = 1-noyau;
    const g = .97-ambre*(.35-.21*haut);
    const b = .91-ambre*(.69-.24*haut);
    return Object.freeze([
      visible*bord*(coeur+proche+large),
      visible*bord*(coeur*(.985+.015*haut)+proche*g+large*(.44+.20*haut)),
      visible*bord*(coeur*(.94+.06*haut)+proche*b+large*(.105+.20*haut))
    ]);
  }
  for(let j=0;j<H;j++) for(let i=0;i<A;i++) {
    table.push(j===0 || i===A-1 ? noir : teinte(angleDe(i),hauteurDe(j)));
  }

  function profil(angle,hauteurSoleil) {
    if (!Number.isFinite(angle)||!Number.isFinite(hauteurSoleil)) return noir;
    const a = Math.abs(angle), h = hauteurSoleil;
    if(a>=.40625 || h<=-.0625) return noir;
    const i = a<=.015625 ? (a*8192+.5)|0 : a<=.140625 ? (128+(a-.015625)*2048+.5)|0 : (384+(a-.140625)*256+.5)|0;
    const j = h<=.09375 ? (h*512+32.5)|0 : h>=.59375 ? H-1 : (80+(h-.09375)*64+.5)|0;
    return table[j*A+i];
  }
  function vague(t) {
    const x = 1-Math.abs(2*(t-Math.floor(t))-1);
    return x*x*(3-2*x);
  }
  // Deux cycles doux sans bruit blanc ni oscillation rapide.
  function scintille(temps) {
    if(!Number.isFinite(temps)) return .95;
    return .89+.075*vague(temps/13+.21)+.035*vague(temps/23+.63);
  }
  B.poste['halo-soleil-e']={profil,scintille};
})(globalThis.BITUME=globalThis.BITUME||{});
