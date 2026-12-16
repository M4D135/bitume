/* BITUME — décor privé de présentation FerroView. Aucun objet de course.
   Les arbres reprennent les formes de botanique déjà enregistrées. Les seuls
   maillages nouveaux sont la glissière, une touffe d'herbe, un sapin de maquette
   et un limbe tombé issu du feuillu ; route, vibreurs, bas-côtés et colline sont
   des nappes, comme en course. Rien n'est maillé au chargement de ce module. */
(function (B) {
  'use strict';
  const PREFIXE = 'ferroview-decor-';
  const SEGMENTS = 160, DEBUT = -110, PAS = 1.25, DEMI_ROUTE = 4.1, CENTRE = -2.42;
  const BUDGET = Object.freeze({
    arbres: 178, prochesHigh: 12, prochesMedium: 10, feuillusLointains: 84, coniferesLointains: 8, sousBois: 64,
    objetsArbres: 378, trianglesArbres: 471114, sectionsRoute: SEGMENTS,
    poteaux: 82, touffes: 460, feuillesSol: 64, formesPrivees: 11, objets: 986,
    trianglesDecor: 114228, trianglesTotal: 585342, nappes: 6, trianglesNappes: 108904
  });
  // Début d'automne de la maquette d'Accueil : verts profonds dorés par le contre-jour, sans rouge.
  // Maquette 01 : seuls les arbres voisins du soleil sont dorés. Les autres restent vert sombre, piqués d'or.
  // Vibreur de la maquette : rouge passé et blanc sali par la gomme, jamais la peinture neuve de la course.
  const VIBREUR_USE = Object.freeze({ rouge: [.175, .034, .020], blanc: [.285, .235, .185], lisere: [.150, .128, .106], eclats: [.135, .115, .095] });
  // Accueil : le contre-jour de la maquette tire les ors vers le cuivre ; l'olive y reste brun, jamais citron.
  const TEINTES_ACCUEIL = Object.freeze({ or: [.33, .178, .020], orange: [.175, .096, .014], olive: [.058, .056, .011] });
  const TEINTES_OMBRE = Object.freeze({ or: [.150, .096, .016], orange: [.044, .050, .010], olive: [.022, .031, .007] });
  let registres = null, maillages = null;

  function hasard(graine) {
    let n = graine >>> 0;
    return () => {
      n = (n + 0x6D2B79F5) >>> 0;
      let t = Math.imul(n ^ n >>> 15, 1 | n);
      t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const unite = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const moins = (a, b) => a.map((v, k) => v - b[k]);
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // Rayon minimal > 9 m : même la glissière intérieure à 7,15 m garde un
  // ruban régulier. La voiture demeure sur le tronçon tangent en x = 0.
  function axe(x) {
    return CENTRE + (x < 0 ? -38 * (1 - Math.exp(-((x / 46) ** 2))) : 9 * (Math.sin(x * .025) - x * .025));
  }
  function section(x) {
    const pente = x < 0 ? -76 * x / (46 * 46) * Math.exp(-((x / 46) ** 2)) : .225 * (Math.cos(x * .025) - 1);
    const l = Math.hypot(1, pente);
    return { x, z: axe(x), nx: -pente / l, nz: 1 / l };
  }
  // La voiture est garée près du bord gauche : la glissière de ce côté s'écarte devant les caméras et revient au loin.
  const rail = (x, signe) => signe < 0 ? 5.9 : 13.5 - 7.2 * Math.max(0, Math.min(1, (-8 - x) / 20));
  const point = (s, distance, y) => [s.x + s.nx * distance, y, s.z + s.nz * distance];
  // Îlot de l'Accueil, relevé sur la maquette : le vibreur du premier plan part en courbe vers la gauche, derrière les
  // panneaux, et la chaussée s'ouvre jusqu'à la glissière. Repère de la caméra : [profondeur, écart vers la droite], mètres.
  // Même caméra que ferroview-scene.js : focale 1 800 pixels, œil à 0,788 m, horizon à la ligne 436,3 de la maquette.
  const OEIL_ACCUEIL = [6.262, 2.342], AVANT = [-.96618, -.25784], DROITE = [.25784, -.96618], FOCALE = 1800, HAUT_OEIL = .788, HORIZON = 436.3;
  // Les relevés faits avec l'ancienne caméra (focale 1 492, œil à 0,72 m) gardent leur place à l'image.
  const recadre = ([d, e]) => { const k = FOCALE * HAUT_OEIL / (29.3 * d + 1074.5); return [d * k, e * k * 1492 / FOCALE]; };
  const ILOT = Object.freeze({ centre: [2.04, -6.91], rayon: 6.5, debut: [[-1.6, -1.30], [-.6, -.62], [.4, -.34], [1.3, -.235], [2.26, -.224], [2.62, -.267], [3.07, -.329], [3.78, -.541], [4.79, -.991]] });
  const versMonde = ([d, e], y = 0) => [OEIL_ACCUEIL[0] + AVANT[0] * d + DROITE[0] * e, y, OEIL_ACCUEIL[1] + AVANT[1] * d + DROITE[1] * e];
  const versCamera = (x, z) => [(x - OEIL_ACCUEIL[0]) * AVANT[0] + (z - OEIL_ACCUEIL[1]) * AVANT[1], (x - OEIL_ACCUEIL[0]) * DROITE[0] + (z - OEIL_ACCUEIL[1]) * DROITE[1]];
  let rive = null;
  function riveIlot() {
    if (rive) return rive;
    const cles = ILOT.debut.concat(Array.from({ length: 28 }, (_, i) => { const a = (33 + i * 6) * Math.PI / 180; return [ILOT.centre[0] + ILOT.rayon * Math.sin(a), ILOT.centre[1] + ILOT.rayon * Math.cos(a)]; })).map(recadre);
    rive = [];
    for (let i = 0; i < cles.length - 1; i++) {
      const a = cles[Math.max(0, i - 1)], b = cles[i], c = cles[i + 1], d = cles[Math.min(cles.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / .22));
      for (let k = 0; k < n; k++) { const t = k / n; rive.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
    }
    return rive;
  }
  // Pilotage : caméra de la maquette 03 (cameraPresentation), objectif décentré. Tout ce qui suit se lit au pixel de cette image.
  const VUE_PILOTAGE = Object.freeze({ oeil: [7.2633, .9183, 2.7019], cap: -1.31, focale: 1332.25, centre: 1213, horizon: 424.1 });
  const pointPilotage = (px, py, d) => { const v = VUE_PILOTAGE, u = (px - v.centre) / v.focale, s = Math.sin(v.cap), c = Math.cos(v.cap); return [v.oeil[0] + d * (s + u * c), v.oeil[1] + d * (v.horizon - py) / v.focale, v.oeil[2] + d * (-c + u * s)]; };
  const solPilotage = (px, py, y = 0) => { const v = VUE_PILOTAGE, p = pointPilotage(px, py, v.focale * (v.oeil[1] - y) / (py - v.horizon)); p[1] = y; return p; };
  const pixelPilotage = (x, z) => { const v = VUE_PILOTAGE, s = Math.sin(v.cap), c = Math.cos(v.cap), a = x - v.oeil[0], b = z - v.oeil[2], d = a * s - b * c; return d < .3 ? null : [v.centre + v.focale * (a * c + b * s) / d, v.horizon + v.focale * v.oeil[1] / d]; };
  // Caméra fixe de l'écran Conditions (cameraPresentation) : point du sol vu sous un pixel de la maquette 04.
  const VUE_CONDITIONS = Object.freeze({ oeil: [7.1934, .8791, 2.6501], cap: -1.5107, pente: -.0219, focale: 1359.5 });
  function solConditions(px, py, y = 0) {
    const { oeil, cap, pente, focale } = VUE_CONDITIONS, c = Math.cos(pente), s = Math.sin(pente), f = [Math.sin(cap), -Math.cos(cap)], u = (px - 836) / focale, v = (470.5 - py) / focale;
    const x = f[0] * (c - s * v) + Math.cos(cap) * u, z = f[1] * (c - s * v) + Math.sin(cap) * u, t = (y - oeil[1]) / (s + c * v);
    return [oeil[0] + x * t, y, oeil[2] + z * t];
  }
  const pointConditions = (px, py, d) => { const { oeil, cap, focale } = VUE_CONDITIONS, u = (px - 836) / focale; return [oeil[0] + d * (Math.sin(cap) + u * Math.cos(cap)), oeil[1] + d * (440.7 - py) / focale, oeil[2] + d * (-Math.cos(cap) + u * Math.sin(cap))]; };
  const pixelConditions = (x, y, z) => { const { oeil, cap, focale } = VUE_CONDITIONS, dx = x - oeil[0], dz = z - oeil[2], d = dx * Math.sin(cap) - dz * Math.cos(cap), e = dx * Math.cos(cap) + dz * Math.sin(cap); return [836 + focale * e / d, 440.7 - focale * (y - oeil[1]) / d, d]; };
  // Ligne brisée relevée à l'image : [abscisse, ordonnée].
  const suivre = (ligne, x) => { let i = 1; while (i < ligne.length - 1 && ligne[i][0] < x) i++; const [a, u] = ligne[i - 1], [b, v] = ligne[i]; return u + (v - u) * Math.max(0, Math.min(1, (x - a) / (b - a))); };
  const CRETE_CONDITIONS = [[880, 232], [1200, 246], [1250, 252], [1300, 259], [1350, 272], [1400, 281], [1450, 286], [1520, 284], [1560, 270], [1620, 256], [1720, 244]];
  const RIDEAU_CONDITIONS = [[880, 250], [1180, 262], [1232, 262], [1258, 290], [1282, 262], [1312, 262], [1340, 292], [1356, 326], [1378, 344], [1420, 342], [1462, 320], [1482, 318], [1508, 338], [1540, 346], [1580, 330], [1720, 320]];
  // Teintes du bitume mouillé relevées sur la maquette 04 : une maille tous les 40 × 24 pixels à partir de (940, 484), rouge, vert,
  // bleu et éclat des gouttes. Le dessin fin (gouttes, traînées, bords des reflets) est calculé par-dessus.
  const TEINTES_MOUILLE = Object.freeze([
    '714c389679513b113e23123a3e23123a3e23123a3e23123a3e23123a3e23123a130c06121f130a144826103f3b200e2f24150a1360443c2860443c2860443c2860443c2860443c2860443c28',
    '5f43321179594f153e23123a3e23123a3e23123a3e23123a3e23123a1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d60443c2860443c2860443c2860443c2860443c28',
    '654737217a5d531d342113203421132034211320342113202218110f1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d44261432684d4310684d4310684d4310684d4310',
    '5e49410b93695634523728325237283252372832523728322218110f1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d442614326b4d401f6b4d401f6b4d401f6b4d401f',
    '74524524b17a5d4deaa06f38eaa06f38eaa06f38281b131e2218110f1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d4426143227180d1a674c4218674c4218674c4218',
    '5a453d19835b463b80543c3380543c336342361b281b131e2218110f1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d4426143227180d1a21170f0b7955452879554528',
    '503d361185553b8587502b6238261e196342361b281b131e2218110f1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d4426143227180d1a21170f0b442c1d4d75514029',
    '4f3e34108857378b462e1f5538261e196342361b281b131e2218110f1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d4426143227180d1a21170f0b442c1d4d79513e26',
    '4f3e34108857378b432e233e482f2628754631212b1d14422e1f162460403026402e253062403146de7a3a65d077426b664537496d46304a904d2a85422c222c37271f21432e243380564121',
    '44312617744f3a486e4c3d37623e372b774436263322173b2b1d1412814f354064463a397f524144f9aa6942f9ab723eb97c6531c87b5b54e27c306e38241933291d1525754733677c533f27',
    '4431261763402c60725e593b674b4915844b41162c1f17162f2018166f442f552e20181e512b1f47d2683475df82566095675946f9995f3eee8236673522172230231c248a573f63754f3e2b',
    '3d2e27235b3c2d515e49413e6d534d2d72514b1f2f221b3f402e26387258506968433d28862d2521c5412073ae453068a3685442df83533fe7894f3e553a2e384a33284c8258464c5e42361b',
    '4237322650392e3b4b3b341c4f3f3a16614d46202f231c2756443b1d5f50502867423a238f503e62fdc07732c8775859b9755a379e614343995c41537c544255634233636f48344a5a3f321a',
    '372c2915593829794f382d2f47362e174d3f391240322d1248372f1f58423c2e5e473f218f503e62fdb76d39fa9f6642c982642fb973543db66b4a5a3e2c222d4430272054382a34422f2414',
    '3829221334251c0c3e2d231644332c0f473a360c483a360b47383210503c36285c433b1093665744ec864f4caf6544459f6a563cb0776230916555466045391739281e1360402f2e3e2d2411',
    '3829221334251c0c3e2d231644332c0f473a360c483a360b47383210503c36285c433b10b16c4e40f99a5d47a9695143543f372462493f2d7956483e6b4f432d4330261b46352c16402f2812',
    '3829221334251c0c3e2d231644332c0f473a360c483a360b47383210503c36288155403481554034c372494d9a654f347d5c501b58433c1243332c184c382f114a39320d48383320372a2309',
    '3829221334251c0c3e2d231644332c0f473a360c483a360b4738321040312b4640312b4640312b466e4a392a714e41485a443d155b463f13523e361a402f28083627200b3a2c250e3127220b',
    '3829221334251c0c3e2d231644332c0f473a360c483a360b47383210382b2603382b2603382b26033429255a5b433726513c3417422f280b3f312b05352a250b2e231f042a211c0c271e1905',
    '3829221334251c0c3e2d231644332c0f473a360c483a360b382b2603382b2603382b2603382b26033429255a302621364e3a322840312a0b3829230c3529240f2d221d042b211c07261e1905',
  ].map(l => Array.from({ length: 19 }, (_, c) => [0, 2, 4, 6].map(k => parseInt(l.slice(c * 8 + k, c * 8 + k + 2), 16)))));
  // Accueil : forêt de la maquette 01, par cases de 38 sur 28 pixels, hors panneaux et voiture. Chaque case donne la radiance de l'ombre,
  // celle des feuilles éclairées (trois valeurs chacune, 0,004 × 1,032^n sur deux caractères) et la part de ciel qui perce, sur quinze.
  // Ces radiances sont calées en boucle : on photographie l'écran, on compare case par case à la maquette, on corrige.
  const TEINTES_FORET = Object.freeze([
    '352f19615c460413e28140f00046422c120d000413d272f29130413e282b240e03d38223e39230433f2939331d03f3c26372b15044402a48412b039351f4e432d043402a554b35037341e584f3902926108377610322f195e58420413e2859513b020190381750e01714009a8b520211e08755e1101b1400988c76024200a86730e0241b057a6b00029200aae9a270403d27816a0a0322812b6991603f300ac5ad8613f2f0cb29664334290db1997e13b2e0fbb9d4b1553f0bc3a63513a2c0fcbb11a1473811be9d2517c480fbd8f418834a0cbe873b6be5b19c88f42e5e3513be6a3d791846cba8e7827066506c5f4908e81688c4d130958366a65f25394846e9e572329e8c6f9a551c09f8c6ba7602429b88669f5c1e0948360a05f261',
    '352f19615c460413e28140f00046422c120d000413d272f29130413e282b240e03d38223e39230433f2939331d03f3c26372b15044402a48412b039351f4e432d043402a554b35037341e584f390312e18665e48037331d433f2903f3b2558503a026220c756751056533d2a250f0322b15625e4805b57417d6526048452f6b5a440221c067f725c0261f09483b2503f3c26aa9006029240e77693c02e240e846d4f03d300cc5ab130392d16bda10b0312812c1a4080362b14ac96751372c16594e380433411ac998114f3d17b391524824d23b78642c5e401ab46a46d663414b7704273629126a432924a311b9f53311988650cbaf6929c8857cbb26e3968562c0a2662be9f6bcbb97c6b79a63cbbe837b59758cbb97869c894dcbaf632',
    '352f19615c460413e28140f00046422c120d000413d272f29130413e282b240e03d38223e39230433f2939331d03f3c26372b15044402a48412b039351f4e432d043402a554b35037341e584f39036321c564f390393620423f2903a3721413d270403c264f493303d3a243e3b250221e0869614b0514d3747381a02c291350451c029250f4a39040342812b197310221e083e320c0352a14a28b4a029230d45350703e3b2548442e038351f433f29036331d7368520312e188d7d5f0352b12b29e810342a14644e26046371aa385602684720a8885c5906e58a67f5ed553d1caf804e8433011af653973b2c0b9d5e281a78c1ec793253b89523c7983379f8731c17e273c8a141c79b447b69532c7963a59f862cc6861c3a3881ac78a263',
    '352f19615c460413e28140f00046422c120d000413d272f29130413e282b240e03d38223e39230433f2939331d03f3c26372b15044402a48412b039351f4e432d047432d281d07045422b2b1e08033301a4f4a34038341e635b45038341e635b4503b3822544731024210b71634b036321c36331d020180285784403c39237c6b5502b2812705e20046422c8a785d0312711a4880e04e4318bda8810382c11a990621312e18413315046422c73654502c2913756852037301a9f8b550403214a18c600453716a28f7905442219a8b7505a482aa9967f088806a98826c0897a64a2897118b7c66a1856f6403111a379481634b35b57718071553fbd802716f533dae7121184604abd80322735640b27427170523cba7f2a1654b35bb7d162',
    '352f19615c460413e28140f00046422c120d000413d272f29130413e282b240e03d38223e39230433f2939331d03f3c26372b15047442e261b05045422b2b1e08045422b2b1e08045422b2b1e0802e2a1438341e045422c36321b046422c33271104f4c3629200a0403c26432e1804c48322c28120251e08816f3c04e4b355a4e3803a3721675a44044412b594f390352b1597801203e3822947b4b03d311b8a73240332a148479630342b157f705a03936209f883303a2f198d78520443e28967e280716245a7916b0675e48a78d440625e489f8a63075725c9b8771071695399856f04238229d897303a2f168b681d040311b7a4f36056402a87674544b392385553b34a3a24835136244331d86573e143321c875e370362b158252160',
    '352f19615c460413e28140f00046422c120d000413d272f29130413e282b240e03d38223e3923047442e211b05045422b2b1e08045422b2b1e08045422b2b1e08045422b2b1e08045422b2b1e0802e2a1438341e044412b4b4731036331d54463004f4b35241d07055513b34200a045422c2b27110221d077f72500423f295c543e0302c1646422c0514d375b4e380342f197368510514e387d65330443822b49c6d0302c164b3d1b033301a9a845603c38227f6f590423620a49041054513bb1964c0483c257a654f068654f6e6b550706c5697816b046412b857d670423f295956400433a24a3861d056442ea2843108e6f55b198810947253b19a835684f39a680690725842b18e6b07a5e40b1936507b603ab196580685133b087510',
    '352f19615c460413e28140f00046422c120d000413d272f29130413e282b240e03b38213d3a240332f1937341e0332f1937341e0332f1937341e0332f1937341e0332f1937341e0332f1937341e03a36205e594302d2a14665e4802b271156523c04f4c36473923055523c271f09033301a241f090201d0755503a0423f295c543e0302c1646422c0514d375b4e380342f197368510514e387d65330443822b49c6d0302c164b3d1b033301a9a845603c38227f6f590423620a49041054513bb1964c0483c257a654f0625f4983796305c5943958067046432d867a640433b256d5d470473e285a4d37051442e967c6609a7d67ae986808d725cae976306b5640ae865906c5842ae89510695640a7804d065543e8b6c410594b358b6b380',
    '352f19615c460413e28140f00046422c120d000413d272f291303d3a2448432d0332f196059430332f196059430332f196059430332f196059430332f196059430332f196059430332f1960594303a372147442e0433f293d3923037341e4a473104f4c36473923055523c271f09033301a241f09029250f3d3a240423f295c543e0302c1646422c0514d375b4e380342f197368510514e387d65330635f49c0a26306f6c568a6f20063604aa48a4505e5a44927b5406c644e9a844f07a6f59a487470625c46a88a5d063604a81776105c5943958067046432d867a640433b256d5d470473e285a4d37069624c9b7e680917d679e806907c6e5894735d0685d4795735805f553f7f624705b543e755d3e058523c7a604305e564087673e0',
    '352f19615c460413e28140f00046422c120d000413d272f2913039351f554e380332f196059430332f196059430332f196059430332f196059430332f196059430332f196059430332f1960594303a372147442e0433f293d392303d3a2444402a04f4c36473923055523c271f09033301a241f09073705a9f8d4a03d392368614b06c67514f361b049452f4a47310615d475a543e079715bc1a1530897f68c3a75709b8d77bd9925088836db0902a07b745ea2854909286708f7653097856b96773e0827a64caa764068654f6c695306a665084725c0625e4882715b06a634d7e6c56055513b6f5d4707d715b92735d0917d679e806907c6e5894735d060564083664d0564f39705a40058523c785f4305f57418e6b3f05e553f9673450',
    '352f19615c460413e28140f00046422c120d000413d272f2913036331d5b533d0332f196059430332f196059430332f196059430332f196059430332f196059430332f196059430332f1960594303a372147442e0433f293d392307d77613c2b120736e58261d07068654f6d5937067644e967b4a073705a9f8d4a03d392368614b06c67514f361b049452f4a47310615d475a543e068634db79a4f0897f68c3a75709b8d77bd9925088836db0902a07b745ea2854909286708f7653097856b96773e0827a64caa764068654f6c695306a665084725c0766e587b6650092846e9279630706953816c56078735d725741077745ea0866a0706c56927e61064614b88765a0605c468773560625e4889734e068634d91784d0635f49967b4f0',
    '352f19615c460413e28140f00046422c120d000413d272f2913034311b5e56400332f196059430332f196059430332f196059430332f196059430332f196059430332f196059430332f1960594305d5a44543d27078755f422b1207d77613c2b120736e58261d07068654f6d593705a57417e6749073705a9f8d4a03d392368614b06c67514f361b049452f4a47310615d475a543e0413d27a18a420443a248c764d04d49338a6e3b0615e48957a2404f4c3660543e04c452f89704306559439e8347047402aa788430453f2964553f06a66509d8365081745e715640092846e9279630706953816c56078735d725741077745ea0866a0706c56927e61069654f8a795d05e5a448972520625f49937c58069654f917b5806a644eab8a610',
    '352f19615c460413e28140f00046422c120d00055513b6b4a3405d594383591b05c5842835a1b05a5741835b1a058553f845c1a056523c845e190534f398460190504d37815f180514e387a5a1605a56406c4c1206c6852512e1307d77613c2b120736e58261d07068654f6d5937035321b3b36200625f49332d1704946303d331d058543e6a553f02c29134c493305a57416d5a44053503a8d7c5b0423e284e4b350766e5874644e04b483267553f0473f2999814505d58428a755c0443d27957e540433c264e432d079715b75604a074705a6c553f07a735d8568520686049836b55078755f534d37063604a786a54058543e90755f054513b896f5904a4731806a5403a3721735d4703c3822735c46044412b8a6d57047432d93715b0',
    '352f19615c46055523c5a340b05e5b4582571b05e5b4582571b05e5a4482581b05d5a4482581b05c594383591b05b5842845b1a059553f855d1a055513b86601a04f4c36876419048452f87671a044412b82651e0504d376b4b2a03c3923413d270635e48352d1705f5b4527220c0403c26584c3605b5741765d4705e5943322b1504946308a765002a26106c5f44053503a5b503a043402a5c5640057543d71654f0595640634e3805f5c4645372104039237768520423f29544d3703e39234d4a340746c56463e280726e584e432d070685274553f0736a548b7c660605d4754432d07a76603f3721069654f8d725a05f5c4659473105c594350412b05d5a445b452f04b4731533f29048442e6d4d3705a56407e594304c49335239230',
    '5e5b4582571b05e5b4582571b05e5b4582571b05e5b4582571b05e5b4582571b05e5b4582571b05e5a4482581b05d5a4483581b05c5943835a1a05a5741855c1a056523c87611904c49338c6a16036321c997b10036331d24210b038351f55523c05f5c465f513b056513b29230d066624c322c1604a4630725b4505b543e392f19054513b66553f02a26106c5f44053503a5b503a043402a5c5640057543d71654f0595640634e3805f5c4645372103c3923504c3603a37213d3721069634d504d3707a755f54503a047432d58432d0827b6579634d058553f54422c06f6b556f634d075725c57452f077735d5a493305e5b45453e2805c594351442e0605d4758452f0514e3855432d048442e4d3b250504d374f3d2704a47313c301a0',
    '5e5b4582571b05e5b4582571b05e5b4582571b05e5b4582571b05e5b4582571b05e5b4582571b05e5b4582571b05e5b4582571b05e5b4582571b05e5b4582571b05e5b4582571b05e5b4582571b02a271167624c0201d077467510201d0728210b059553f6e5a440615e4847392306b6852342d170302d17655842069634d62533d069634d62533d0504d37685a44053503a5b503a043402a5c5640057543d71654f0595640634e380635f494b3d27066624c51432d066624c51432d06a614b59503a0514e386c594306f6c568d776105a57416d57410716c563e3a24074715b6b5d47076725c856c56078715b6f634d074705a47422c074715b53452f074715b634d37067644e42382205a56403e321c066634d5a452f05e5b453a2f190',
    '231c062e27100231c062e27100231c062e27100231c062e27100231c062e27100231c062e27100231c062e27100231c062e27100231c062e27100231c062e27100231c062e27100231c062e271003c38224a3c1701c18022b240e044412b4235190423e2828210b048452f39311b0615c463e321c03e3b25332d17075715b4c3b25075715b4c3b25075715b4c3b25067634d544731043402a5c5640057543d71654f0595640634e38064614b4e402a066624c51432d066624c51432d06a614b59503a0514e386c594306f6c568d776105a57416d57410716c563e3a24074715b6b5d47076725c856c56078715b6f634d076725c4d442e077745e544630076735d634d37067644e5c47310595640332c160605d47473a2405e5b453a2f190',
  ].map(l => Array.from({ length: 44 }, (_, c) => [0, 2, 4, 6, 8, 10, 12].map(k => k < 12 ? .004 * 1.032 ** parseInt(l.slice(c * 13 + k, c * 13 + k + 2), 16) : parseInt(l[c * 13 + 12], 16)))));
  // Lecture d'une table de forêt : cases de 38 sur 28 pixels à partir de l'abscisse x0, interpolées.
  const teinteDans = (T, x0 = 0) => (px, py) => { const u = Math.max(0, Math.min(T[0].length - 1.001, (px - x0) / 38 - .5)), v = Math.max(0, Math.min(T.length - 1.001, py / 28 - .5)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
    return T[j][i].map((a, k) => (a * (1 - f) + T[j][i + 1][k] * f) * (1 - g) + (T[j + 1][i][k] * (1 - f) + T[j + 1][i + 1][k] * f) * g); };
  const decoderForet = lignes => lignes.map(l => Array.from({ length: l.length / 13 }, (_, c) => [0, 2, 4, 6, 8, 10, 12].map(k => k < 12 ? .004 * 1.032 ** parseInt(l.slice(c * 13 + k, c * 13 + k + 2), 16) : parseInt(l[c * 13 + 12], 16))));
  // Conditions : forêt, versant et ciel de la maquette 04, de l'abscisse 988 au bord droit (dix-huit cases par rang), calés de même.
  const TEINTES_FORET_04 = Object.freeze(decoderForet([
    '372510795d1a0422e148d898d06b4133abaab51402e1a837aa403123129a7c28032230e643f2e0322410804d350503d30c7b4ae056381ec6a89d07f3610c1b1b008f483cc0b1b20aa4c24beb0b10622b0cc39a2f08f7656b897810947b5bc7a4670323a64c297060302452ac8e1a078582ea16c160',
    '372510795d1a0422e148d898d06b4133abaab50402e1a837aa403123129a7c2803e2f1fb49f8d048372cc7b0a70332414a6867a0a28375bda9a808d6445aba3ad060341cbbabab05c351ebfa8a30905004c394320492409b59a8c089745eb09e9a0847261b0791e0887663b6921507d6f639c8b7e0',
    '5b504493761d0664f309d8a720593c24ac998f03a2b1b8f818c035291bad99690413124bba69c048372cc7b0a70332414a6867a0a28375bda9a808d6445aba3ad060341cbbabab05c351ebfa8a30905004c394320492409b59a8c089745eb09e9a0847261b0791e0847363a5841b02f26208260420',
    '645c4f785c1a0615e4a9d8a73032342d98865d033271c9782710392d21bca7a103b2d206a534a0735a4ba6887c0b2a29e895b540ad9c9b6d514d0b09e9bb7a39d0b49e96b88c9104f341ab38d7c04a311ab28359047301ebea49b0452b0fa3764e043464a9e610d0283c457f5d120291c2d8d66130',
    '4e421c50360e0352b1b7b797302d2319675e47033271c9782710392d21bca7a103b2d206a534a0735a4ba6887c0b2a29e895b540ad9c9b6d514d0b09e9bb7a39d0b49e99b0828704f341aae8e7e04a311aa58072047301ebe9c900432b0f845033034231492590d0465a5463371103429429d83110',
    '402c0c9b690003d2c14ac770902f232d645e3f032261b8b5e2003b2a18a384730644e38af979607566619f817208e8e9b74524e0ae9c9a66514c0b39f9b80564d088716b7a534d0593f33a28a870683f30a8847b0523a2ac2a79d040290c6f43310392714894c1d02a42494730160352414b15a120',
    '2d312b3f2e18037291698806e02d221890775f033261bac896704e472b9d7a6804b3722ae989206b4f3f97848107368687f534c0786a67684c4907969667e504b0786664896e6408c6f6483797c09c7c709573670583b26a78882056371ac38b6e07d3d1cc7ab980322144c19a5d08a6651c7a77c0',
    '32372a57390502d24264531160302e34966e17034353e76541c03b322394703903f2e1b856c60042301f92898c06c503e706c790856f67634e59076625b814f4a07766618459460735d529758470976e59b5674707d4a36c681490c7957ec7814a0452e16c799580897561b9852c0847962b846240',
    '3f2c0cab7b000322623a980010272619362b560505140774a1a0362a3083621b041392566463304c3721b89685085665fb1968408b6665b998730935648b5b083098655fa98a4e0c79191af70490c7907fb9924a1c78341be8c484883b13c7aa581462d1ac68d2a037252d82411e0783113c7b8980',
    '3f2c0cab7b0002e232a94721302a20317c631f058544a79471f0392e347b5d1905458458f55190414642573e260473f376c68680493d36bb977d068597ac1a5650ae784ea99f4f0c7b095b8a94e3c7b269b29f495c77936b79c43b8f440ebd973a64b3015c794311372647c7a84903b2e3492401d0',
    '3729177e6116041403e4b422b041403e4b422b0464947543a2203a31368c7122038364e9c6f1b0463c3846595303c373783694b04c463d493c33070696b554642068788d5a463f0675c608d5040074574ca35c3c0a85533b0723526f4024b6563004b3430c7a24c0676051a3681e0362934aa750d0',
    '34423f7b4a19034423f7b4a19034423f7b4a19063594f67432303e312e9063200464d4c4a4a3e0413e3c7160500363333594e4203e3d39795a3904f3c2f7f6e5e0827d87824f4506f5e5c7d5a42061504199745a07257419b6b4208872648c66470403827674c2a07c6c6187694b0312f34474c2f0',
    '65605a4f3927045423e574c3b045423e574c3b0484d5046332603b3031896b3503b3e44825f280383a363f3942039333c856a4603f404281542f052473b81746f0574c4a6b573e0554a408b715d05e4d466f584705d5350886958061502f845f350554e45805c2106f635457382604139313e3d440',
    '7c766d46312503d3f3d65472c04847436e4f2b0645e5766372b0414442594d3e0393e44735c400403e3d69584804946427b634a03f40437d5d390544a417c67550504a47705d4c05a514b79604f05e524d69594c061544e6e5e52069605486632e0534936886424074706b5935230302c2e3f321d0',
    '7c766d46312503537375b3f2c03d3f3d65472c0645e5766372b0414442594d3e0393e44735c400403e3d695848047474773563b047484b6c4439050514c69463e04c514d7c494005f5a535e49400605953654d4205d5550644d4306a6a5f9e5b3706b5f4f6a5b400395b646643200362116485b710',
    '39303059422b0484945755a3d0484945755a3d057544f6e492d0414442594d3e0393e44735c40069707977543608a938985493d08a938985493d0818c8ba55a45094958ba16f5a0a9978db16e520b59c90c7b16b0bb9f93c7b4721a7988cc48c4306b5f4f6a5b400395b646643200362116485b710',
  ]));
  // Chaussée trempée de Conditions au couchant : gains par case (38 sur 28 pixels depuis 912, 476) qui calent sa peinture sur la
  // maquette 04. Trois gains par case, 0,1 × 1,02^n sur deux caractères ; même boucle de calage que les forêts.
  const GAINS_MOUILLE = Object.freeze([
    '73729e73729e73729e73729e73729e73729e73729e6a6c86565657454d5129343e5459482d435a4e5f5c405f57405f57405f57405f57405f57405f57',
    '9e9ab09e9ab09e9ab09e9ab09e9ab09e9ab07b798a5f6060565657454d5129343e5459482d435a595c5d9ea0a2dddddddddddddddddddddddddddddd',
    '87796e87796e87796e87796e87796e71675d47494d5f6060565657454d5129343e5459482d435a595c5d2e353d989092b6aaabb6aaabb6aaabb6aaab',
    '4f4f4d4f4f4d4f4f4d4f4f4d515852554d4747494d5f6060565657454d5129343e5459482d435a595c5d2e353d716d6c716e70716662716662716662',
    '67696b4747474747473f4348536156554d4747494d5f6060565657454d5129343e5459482d435a595c5d2e353d716d6c71757b736d6a82746b82746b',
    '81838740404059534a374049536156554d4747494d5f6060565657454d5129343e5459482d435a595c5d2e353d716d6c71757b5e63656c67647f746d',
    '5150503e3f436e6354374049536156554d4747494d5f6060565657454d5129343e5459482d435a595c5d2e353d716d6c71757b5e6365555658786f69',
    '5048485955526b5c4c51575b58605f635d523c3f455e544d665f5a68676b5b59566a5b49635b4e6264635b57516a73664544475e5c58605750847871',
    '5252545d564f8c85754f5355585a5840413946484b665b50504e50333736383d3d625b45403b38434f54624f35463e2e36444f5152556b6a5a84766b',
    '55504f3d3d3c5b4c455758585a5f5f5b52473a424b776651474e585560612e2c2f5d63444c5951585f5c634a2b574f34404953605652736b647b716b',
    '665c545b5756655e574a4d4f6664615a595d434547665b575858595957585042436f4b2f46413f67675d5355495b5d5676706c8a7a638275677f746d',
    '47494c58554d625a55545254614f395b58594e4d4d5755555d5a59615941403d3a67452c67554160615c746e606863583e373b5956577469606b6560',
    '47494c58554d625a55545254614f395b58594e4d4d5f565066584c564c504c5353685a354449455c59567e746b87786d7167624c474383756c6e6968',
    '47494c58554d625a55545254614f395b585952505154525354525330353451524a69624a6b665e69666c5c595b5852506f67656b6663786d65645e58',
    '47494c58554d625a55545254614f39504d4f453f41453f41453f4156545c8b78675e5a575e5858746b68716b6968645f535250514d495f5d5c625f5f',
    '47494c58554d625a55545254614f394b4648453f41453f41453f4156545c8b78675e5a57615c5b64605e736b656e6862535250514d495f5d5c625f5f',
    '47494c58554d625a55545254614f39484245453f41453f41453f4156545c8b78676d67657a72717a7271776f6b726b67535250514d495f5d5c625f5f',
  ].map(l => Array.from({ length: l.length / 6 }, (_, c) => [0, 2, 4].map(k => .1 * 1.02 ** parseInt(l.slice(c * 6 + k, c * 6 + k + 2), 16)))));
  const gainMouille = (px, py) => { const T = GAINS_MOUILLE; if (!T.length) return [1, 1, 1]; const u = Math.max(0, Math.min(T[0].length - 1.001, (px - 912) / 38 - .5)), v = Math.max(0, Math.min(T.length - 1.001, (py - 476) / 28 - .5)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
    return [0, 1, 2].map(k => (T[j][i][k] * (1 - f) + T[j][i + 1][k] * f) * (1 - g) + (T[j + 1][i][k] * (1 - f) + T[j + 1][i + 1][k] * f) * g); };
  // Valeur affichée → radiance d'une toile peinte (matière 18,875), mesurée sur une mire.
  const RADIANCE_PEINTE = [[0, .009], [4, .0125], [12, .020], [35, .040], [69, .080], [117, .158], [168, .315], [215, .60], [240, 1.3], [255, 2.6]];
  const radiancePeinte = v => { const t = RADIANCE_PEINTE; let i = 1; while (i < t.length - 1 && t[i][0] < v) i++; const [a, x] = t[i - 1], [b, y] = t[i]; return x + (y - x) * Math.max(0, Math.min(1, (v - a) / (b - a))); };
  const FUTS_FORET_04 = Object.freeze([[[1146, 100, 11], [1140, 200, 13], [1128, 300, 15], [1112, 430, 18]], [[1082, 140, 6], [1076, 250, 8], [1066, 410, 10]], [[1215, 120, 5], [1205, 220, 7], [1190, 330, 8]], [[1140, 190, 7], [1182, 150, 5], [1232, 122, 3]],
    [[1606, 30, 22], [1612, 150, 25], [1618, 280, 28], [1628, 440, 32]], [[1570, 190, 9], [1578, 300, 12], [1588, 440, 15]], [[1530, 250, 5], [1536, 340, 7], [1544, 440, 9]], [[1606, 60, 9], [1540, 30, 7], [1470, 10, 5]], [[1612, 140, 8], [1560, 112, 6], [1500, 100, 4]]]);
  // Fûts et branches relevés sur la même image : suites de [abscisse, ordonnée, largeur].
  const FUTS_FORET = Object.freeze([[[646, -10, 30], [632, 40, 27], [612, 110, 27], [600, 190, 30], [588, 320, 32], [576, 450, 36]], [[716, -10, 20], [692, 60, 20], [664, 105, 24], [642, 180, 25], [640, 310, 26], [616, 450, 32]], [[772, -6, 8], [742, 30, 12], [702, 78, 13], [664, 110, 14]],
    [[742, 30, 9], [738, 100, 13], [732, 190, 16], [698, 310, 22], [664, 450, 30]], [[848, -10, 17], [838, 60, 18], [822, 130, 19], [808, 200, 20], [768, 300, 22], [726, 450, 28]], [[838, 66, 8], [880, 30, 7], [930, 0, 5]], [[836, 70, 9], [900, 46, 7], [980, 22, 5], [1040, 12, 3]],
    [[1000, 30, 5], [992, 100, 8], [980, 190, 10], [960, 420, 14]], [[1048, 60, 5], [1026, 120, 8], [1008, 190, 10], [990, 420, 14]], [[900, 60, 5], [886, 130, 8], [876, 200, 10], [860, 420, 13]], [[1150, 20, 3], [1096, 44, 5], [1046, 66, 6]], [[560, 40, 5], [590, 34, 6], [618, 52, 7]],
    [[1342, 290, 5], [1341, 360, 8], [1338, 412, 10]], [[1402, 280, 5], [1400, 350, 8], [1396, 410, 9]], [[1366, 320, 3], [1364, 412, 6]], [[1306, 330, 3], [1308, 412, 6]], [[1240, 320, 4], [1236, 414, 7]], [[1180, 320, 4], [1170, 416, 8]], [[1112, 310, 5], [1100, 420, 10]], [[1444, 320, 5], [1440, 410, 9]],
    [[1496, 130, 9], [1450, 116, 6], [1400, 108, 4]], [[1478, -10, 24], [1490, 60, 27], [1502, 130, 30]], [[1478, 30, 8], [1450, 14, 6], [1410, 0, 4]], [[1560, 160, 12], [1536, 136, 9], [1510, 128, 7]]]);
  // Réponse de l'image (tons, brume, étalonnage du crépuscule) mesurée sur une mire posée au sol : [valeur affichée, pigment].
  const REPONSE = Object.freeze([
    [[0, 0], [6, .01], [15, .02], [30, .04], [50, .08], [77, .15], [115, .3], [160, .6], [206, 1.2], [232, 2.4], [255, 5]],
    [[0, .008], [2, .02], [10, .04], [24, .08], [43, .15], [74, .3], [114, .6], [162, 1.2], [205, 2.4], [255, 6]],
    [[0, .010], [9, .04], [26, .08], [46, .15], [76, .3], [113, .6], [158, 1.2], [202, 2.4], [255, 6]]]);
  const pigmentAffiche = c => c.map((v, k) => { const t = REPONSE[k]; let i = 1; while (i < t.length - 1 && t[i][0] < v) i++; const [a, x] = t[i - 1], [b, y] = t[i]; return x + (y - x) * Math.max(0, Math.min(1, (v - a) / (b - a))); });
  // Accueil, au-delà de la voiture : la chaussée part à droite, fait le tour d'un second îlot et monte vers la forêt. Tout est
  // relevé sur la maquette : [abscisse à l'image, ligne du sol] près de la caméra, [abscisse, profondeur] au loin.
  const solAccueil = d => d > 48 ? 1.38 * ((d - 48) / 46) ** 1.5 : 0;
  const auSol = ([px, py]) => { const d = FOCALE * HAUT_OEIL / (py - HORIZON); return [d, d * (px - 836) / FOCALE]; };
  const auLoin = ([px, d]) => [d, d * (px - 836) / FOCALE];
  const RIVE_DROITE = [[1640, 451], [1480, 455], [1345, 459.5], [1282, 467], [1263, 478], [1297, 491], [1345, 503], [1430, 526], [1530, 558], [1672, 575], [1860, 600], [2300, 660]].map(auSol);
  const RAIL_DROIT = [[1640, 458], [1500, 463], [1432, 471], [1403, 482], [1399, 497], [1500, 521], [1672, 556], [1900, 603], [2300, 690]].map(auSol);
  const BORDURE = [[1620, 98], [1500, 92], [1400, 86], [1300, 80], [1100, 69], [900, 50], [760, 37.6], [620, 27.4], [455, 18.7], [200, 13], [-200, 9.5]];
  const RAIL_FOND = [[1700, 105], [1600, 101], [1470, 95], [1300, 85], [1100, 74], [900, 60], [700, 50], [455, 38], [200, 30], [-200, 24]];
  // Profondeur d'une ligne du fond à une abscisse donnée.
  const profondeur = (ligne, px) => {
    for (let i = 0; i < ligne.length - 1; i++) { const a = ligne[i], b = ligne[i + 1]; if (px <= a[0] && px >= b[0]) return b[1] + (a[1] - b[1]) * (px - b[0]) / (a[0] - b[0]); }
    return px > ligne[0][0] ? ligne[0][1] : ligne[ligne.length - 1][1];
  };
  function courbe(cles, pas) {
    const sortie = [];
    for (let i = 0; i < cles.length - 1; i++) {
      const a = cles[Math.max(0, i - 1)], b = cles[i], c = cles[i + 1], d = cles[Math.min(cles.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / pas));
      for (let k = 0; k < n; k++) { const t = k / n; sortie.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
    }
    sortie.push(cles[cles.length - 1]); return sortie;
  }
  let contourDroit = null;
  const riveDroite = () => contourDroit || (contourDroit = courbe(RIVE_DROITE, .5));
  // Comparer les distances au carré. Les deux rives servent de masque
  // pour des milliers de sommets, un seul calcul de norme suffit par sommet.
  function distanceRive(q, bord) {
    let proche = Infinity, k = 0;
    for (let i = 0; i < bord.length; i++) {
      const dx = q[0] - bord[i][0], dz = q[1] - bord[i][1], e = dx*dx + dz*dz;
      if (e < proche) { proche = e; k = i; }
    }
    const a = bord[Math.max(0, k - 1)], b = bord[Math.min(bord.length - 1, k + 1)];
    const cote = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
    return (cote < 0 ? 1 : -1) * Math.sqrt(proche);
  }
  const dansDroite = q => distanceRive(q, riveDroite());
  // Vrai sur le bitume de l'Accueil, à une marge près.
  function surChaussee(x, z, marge = 0) {
    const q = versCamera(x, z); if (q[0] < .5) return false;
    const px = 836 + FOCALE * q[1] / q[0];
    return q[0] < profondeur(BORDURE, px) + marge && dansIlot(x, z) < marge && dansDroite(q) < marge;
  }
  // Distance signée au bord de l'îlot, positive vers l'herbe.
  const dansIlot = (x, z) => distanceRive(versCamera(x, z), riveIlot());
  function ecartRoute(x, z) {
    let d = Infinity, s = null;
    for (let t = -60; t <= 14; t += .5) { const q = section(t), e = Math.hypot(x - q.x, z - q.z); if (e < d) { d = e; s = q; } }
    return { s, d: (x - s.x) * s.nx + (z - s.z) * s.nz };
  }
  const limiteOuverte = x => rail(x, 1) - 1.35;

  function triangle(liste, a, b, c, dos = false, normale) {
    const n = normale || unite(croix(moins(b, a), moins(c, a)));
    if (produit(croix(moins(b, a), moins(c, a)), n) < 0) { const t = b; b = c; c = t; }
    liste.push([a, b, c, n, n, n]);
    if (dos) { const inverse = n.map(v => -v); liste.push([a, c, b, inverse, inverse, inverse]); }
  }
  function quad(liste, a, b, c, d, dos = false, normale) {
    triangle(liste, a, b, c, dos, normale);
    triangle(liste, a, c, d, dos, normale);
  }
  function normaliser(faces) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const t of faces) for (const p of t.slice(0, 3)) for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]);
    }
    const p = min.map((v, k) => (v + max[k]) / 2), s = min.map((v, k) => Math.max(.001, max[k] - v));
    // Le catalogue FERRO attend le cube unité. La pose rétablit ensuite les
    // mètres ; les normales locales compensent son échelle non uniforme.
    return { p, s, faces: faces.map(t => t.map((v, j) => j < 3
      ? v.map((x, k) => Math.max(-.5, Math.min(.5, (x - p[k]) / s[k]))) : unite(v.map((x, k) => x * s[k])))) };
  }
  function limbeTombe() {
    // Huit triangles (recto/verso) du premier vrai limbe ovale, remis à plat
    // dans son propre repère. Aucun grand bouquet de feuillage écrasé au sol.
    const source = B.botanique.forme('feuillu', false, 'medium', 'feuillage', 0).slice(0, 8);
    const origine = source[0][0], avant = unite(moins(source[0][2], origine));
    const haut = unite(source[0][3]), cote = unite(croix(avant, haut));
    const repere = p => [produit(p, avant), produit(p, haut), produit(p, cote)];
    const positions = source.map(t => t.slice(0, 3).map(p => repere(moins(p, origine))));
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const t of positions) for (const p of t) for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]);
    }
    const taille = Math.max(max[0] - min[0], max[2] - min[2]);
    return positions.map((t, i) => t.map(p => [
      (p[0] - (min[0] + max[0]) / 2) / taille,
      (p[1] - min[1]) / taille,
      (p[2] - (min[2] + max[2]) / 2) / taille
    ]).concat(source[i].slice(3, 6).map(n => unite(repere(n)))));
  }
  function sapin() {
    // Arbre de maquette pour l'île : quatre jupes dentelées et un tronc, pied en y = 0, hauteur 1.
    const faces = [], cotes = 7;
    for (const [bas, haut, rayon] of [[.10, .46, .30], [.28, .64, .245], [.47, .82, .18], [.66, 1, .11]]) for (let i = 0; i < cotes; i++) {
      const a0 = (i + bas * 3) / cotes * Math.PI * 2, a1 = (i + 1 + bas * 3) / cotes * Math.PI * 2, m = (a0 + a1) / 2;
      const p = (a, q, y) => [Math.cos(a) * rayon * q, y, Math.sin(a) * rayon * q], pointe = [0, haut, 0], creux = p(m, .62, bas + .05);
      triangle(faces, p(a0, 1, bas), creux, pointe, true); triangle(faces, creux, p(a1, 1, bas), pointe, true);
    }
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, b = a + Math.PI / 2, p = (t, y) => [Math.cos(t) * .035, y, Math.sin(t) * .035];
      quad(faces, p(a, 0), p(b, 0), p(b, .2), p(a, .2));
    }
    return faces;
  }
  function arbreIle() {
    // Une couronne opaque par rameau, frangée de feuilles. À vingt pixels de haut,
    // les feuilles seules laissaient voir le terrain à travers tous les arbres.
    const r = hasard(0xA4B2E), faces = [];
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * .4, b = a + Math.PI * .4, p = (t, y, q) => [Math.cos(t) * q, y, Math.sin(t) * q];
      quad(faces, p(a, -.04, .025), p(a, .77, .009), p(b, .77, .009), p(b, -.04, .025));
    }
    for (let i = 0; i < 20; i++) {
      const y = i / 19, a = i * 2.39996 + r() * .5, e = .205 * (1 - y * y) * (.38 + .62 * r());
      const c = [Math.cos(a) * e, .4 + y * .48, Math.sin(a) * e], t = .095 + r() * .033 - y * .016;
      const point = (angle, rayon, haut) => [c[0] + Math.cos(angle) * rayon * t, c[1] + t * haut, c[2] + Math.sin(angle) * rayon * t];
      const b = point(0, 0, -.96), h = point(0, 0, 1.15);
      const bord = Array.from({ length: 5 }, (_, j) => point(a + j * Math.PI * .4, .88 + r() * .25, r() * .34 - .12));
      const n = p => unite(moins(p, c));
      for (let j = 0; j < 5; j++) {
        const p = bord[j], q = bord[(j + 1) % 5];
        faces.push([p, q, b, n(p), n(q), n(b)], [q, p, h, n(q), n(p), n(h)]);
      }
      for (let j = 0; j < 13; j++) {
        const d = a + j * 2.4, e = r() * 1.65 - .65;
        const q = point(d, .94 * Math.sqrt(1 - e * e), e), feuille = () => q.map(v => v + (r() - .5) * t * 1.56);
        const u = feuille(), v = feuille(), w = feuille(), brut = croix(moins(v, u), moins(w, u)), haut = n(q);
        const plan = unite(brut), sens = produit(haut, plan) < 0 ? -1 : 1;
        triangle(faces, u, v, w, false, unite(haut.map((x, k) => x + plan[k] * sens)));
      }
    }
    return faces;
  }
  function pinIle(graine) {
    // Pin de la maquette : fût visible au pied, étages de plateaux d'aiguilles qui se resserrent, cime en pointe, silhouette ajourée.
    const r = hasard(0x3E71 + graine * 977), faces = [], penche = [(r() - .5) * .05, (r() - .5) * .05];
    const fut = y => [penche[0] * y * y, y, penche[1] * y * y];
    for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) {
      const y0 = k * .46, y1 = y0 + .46, q = y => .021 * (1 - y * .82), a = i * Math.PI * .4, b = a + Math.PI * .4;
      const p = (t, y) => { const c = fut(y); return [c[0] + Math.cos(t) * q(y), y, c[2] + Math.sin(t) * q(y)]; };
      quad(faces, p(a, y0), p(b, y0), p(b, y1), p(a, y1));
    }
    const etages = 11;
    for (let e = 0; e < etages; e++) {
      const y = .25 + e / (etages - 1) * .70, t = e / (etages - 1), rayon = (.205 * (1 - t) ** .72 + .022) * (.78 + r() * .40), n = e > 8 ? 3 : e > 5 ? 4 : 5, dep = r() * 6.28;
      for (let i = 0; i < n; i++) {
        const a = dep + i / n * Math.PI * 2 + (r() - .5) * .5, e0 = rayon * (.55 + r() * .25), axe = fut(y), c = [axe[0] + Math.cos(a) * e0, y + (r() - .5) * .035 - e0 * .10, axe[2] + Math.sin(a) * e0];
        const demi = [rayon * .46 + .018, .024 + .012 * (1 - t), rayon * .46 + .018];
        for (let j = 0; j < 20; j++) {
          const g = c.map((v, k) => v + (r() + r() - 1) * demi[k]), q = () => g.map((v, k) => v + (r() - .5) * demi[k] * 1.15), tri = [q(), q(), q()], brut = croix(moins(tri[1], tri[0]), moins(tri[2], tri[0]));
          if (Math.hypot(...brut) < 1e-7) continue;
          const m = [0, 1, 2].map(k => (tri[0][k] + tri[1][k] + tri[2][k]) / 3), haut = unite([(m[0] - axe[0]) * 1.5, .06 + (m[1] - c[1]) * 1.6, (m[2] - axe[2]) * 1.5]);
          const envers = produit(brut, haut) < 0, plan = unite(brut).map(v => envers ? -v : v), douce = unite(plan.map((v, k) => v * .45 + haut[k]));
          // Le pin est deux fois plus haut que large : la normale adoucie doit rester du bon côté après la mise au cube unité.
          const normale = (plan[0] * douce[0] + plan[2] * douce[2]) * .15 + plan[1] * douce[1] > .01 ? douce : plan;
          faces.push([...(envers ? [tri[0], tri[2], tri[1]] : tri), normale, normale, normale]);
        }
      }
    }
    return faces;
  }
  function buissonIle() {
    const r = hasard(0x7B15), faces = [];
    for (let i = 0; i < 64; i++) {
      const a = r() * 6.2832, h = r(), e = .46 * Math.sqrt(1 - h * h * .8) * Math.sqrt(r()), c = [Math.cos(a) * e, h * .85, Math.sin(a) * e], q = () => c.map(v => Math.max(0, v + (r() - .5) * .30)), tri = [q(), q(), q()];
      const brut = croix(moins(tri[1], tri[0]), moins(tri[2], tri[0])), haut = unite([c[0], .28 + c[1], c[2]]); if (Math.hypot(...brut) < 1e-6) continue;
      const envers = produit(brut, haut) < 0, normale = unite(unite(brut).map((v, k) => (envers ? -v : v) * .5 + haut[k]));
      faces.push([...(envers ? [tri[0], tri[2], tri[1]] : tri), normale, normale, normale]);
    }
    return faces;
  }
  // Affleurements de ChatGPT : deux sujets, trois matières chacun.
  let affleurements = null;
  function facesPierres() {
    affleurements = []; const faces = {};
    if (!B.poste?.rochers) return faces;
    for (const [k, type] of ['affleurement', 'falaise'].entries()) affleurements.push(B.poste.rochers.creer({ type, niveau: 0 }).filter(p => p.tri.length).map((p, j) => {
      const nom = 'pierre-' + k + '-' + j; faces[nom] = p.tri; return { nom, mat: p.mat, couleur: p.couleur, echelle: k ? .62 : 1 };
    }));
    return faces;
  }
  function rocher() {
    // Bloc calcaire à facettes franches, posé sur y = 0, large de 1.
    const r = hasard(0x20C5), faces = [], anneaux = [[-.05, .46], [.20, .50], [.42, .36], [.56, .14]], n = 7;
    const points = anneaux.map(([y, q], i) => Array.from({ length: n }, (_, j) => {
      const a = (j + i * .5) / n * Math.PI * 2, k = q * (.78 + r() * .44); return [Math.cos(a) * k, y + (r() - .5) * .09, Math.sin(a) * k * .8];
    }));
    for (let i = 0; i < points.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n;
      triangle(faces, points[i][j], points[i + 1][j], points[i][k]); triangle(faces, points[i][k], points[i + 1][j], points[i + 1][k]); }
    for (let j = 0; j < n; j++) triangle(faces, points[3][j], [0, .60, 0], points[3][(j + 1) % n]);
    return faces;
  }
  function touffe() {
    // Vingt-deux brins courbes, effilés, à double face : l'herbe haute du premier plan des maquettes.
    const r = hasard(0x6A55), faces = [];
    for (let i = 0; i < 22; i++) {
      const a = r() * Math.PI * 2, e = Math.sqrt(r()) * .5, x = Math.cos(a) * e, z = Math.sin(a) * e, cap = r() * Math.PI * 2;
      const h = .55 + r() * .45, penche = .12 + r() * .42, large = .020 + r() * .016, dx = Math.cos(cap), dz = Math.sin(cap);
      const p = (t, c) => [x + dx * penche * t * t - dz * c * large * (1 - t * .92), h * t * (1 - .18 * t * penche), z + dz * penche * t * t + dx * c * large * (1 - t * .92)];
      for (const [t0, t1] of [[0, .40], [.40, .75]]) quad(faces, p(t0, -1), p(t0, 1), p(t1, 1), p(t1, -1), true);
      triangle(faces, p(.75, -1), p(.75, 1), p(1, 0), true);
    }
    return faces;
  }
  // Branches d'érable du premier plan (src/poste/branche.js) : trois sujets, quatre matières chacun.
  let rameaux = null;
  function facesBranches() {
    rameaux = []; const faces = {};
    if (!B.poste?.branche) return faces;
    [[3, 2.7], [8, 3.2], [21, 2.3]].forEach(([graine, longueur], k) => {
      rameaux.push(B.poste.branche.creer({ graine, niveau: 0, longueur }).filter(p => p.tri.length).map((p, j) => {
        const nom = 'branche-' + k + '-' + j; faces[nom] = p.tri; return { nom, mat: p.mat, couleur: p.couleur };
      }));
    });
    return faces;
  }
  // Pose à l'image (repère 1672×941) : [abscisse, ordonnée de l'attache, distance, sujet, taille, cap en plus]. Elles partent
  // vers la gauche et retombent dans le haut du cadre, comme sur les maquettes Accueil et Conditions.
  const POSES_BRANCHES = {
    accueil: { oeil: [6.262, .788, 2.342], cap: -1.310, focale: 1800, horizon: 436.3, poses: [[1800, 70, 5.8, 0, .85, -.45], [1800, 215, 6.6, 1, .72, -.35], [1395, -100, 6.9, 0, .9, -.1]] },
    reglages: { oeil: VUE_PILOTAGE.oeil, cap: -1.31, focale: VUE_PILOTAGE.focale, horizon: VUE_PILOTAGE.horizon, centre: VUE_PILOTAGE.centre, poses: [[1730, 10, 6.4, 0, .80, -.25], [1500, 140, 8.6, 1, .74, -.3], [1345, 185, 9.4, 0, .66, 0], [1680, 215, 7.6, 2, .70, .2], [1430, -30, 8.4, 1, .86, 0], [1270, -40, 9.2, 0, .90, .1], [1130, -45, 10.2, 2, .95, 0], [1215, 355, 10.5, 2, .5, .1]] },
    conditions: { oeil: [7.1934, .8791, 2.6501], cap: -1.5107, focale: 1359.5, horizon: 440.7, poses: [[1800, 60, 6.4, 1, .8, .1], [1840, 215, 7.4, 0, .9, -.2], [1700, 20, 8.2, 2, .8, .3]] }
  };
  function branches(ecran, saison = 'automne') {
    const plan = POSES_BRANCHES[ecran], sortie = [];
    if (!plan || !rameaux?.length || saison === 'hiver') return sortie;
    const av = [Math.sin(plan.cap), -Math.cos(plan.cap)], dr = [Math.cos(plan.cap), Math.sin(plan.cap)], focale = plan.focale || 1492, horizon = plan.horizon || 470.5 - 1492 * .030;
    for (const [px, py, d, sujet, taille, tourne] of plan.poses) {
      const u = (px - (plan.centre || 836)) / focale, o = [plan.oeil[0] + d * (av[0] + u * dr[0]), plan.oeil[1] + d * (horizon - py) / focale, plan.oeil[2] + d * (av[1] + u * dr[1])];
      const cap = -Math.atan2(-dr[1], -dr[0]) + tourne, co = Math.cos(cap), si = Math.sin(cap);
      for (const p of rameaux[sujet]) {
        const m = maillages[p.nom], q = m.p.map(v => v * taille), bois = p.mat < 27;
        const couleur = bois ? p.couleur : saison === 'automne' ? p.couleur.map((v, k) => v * (ecran !== 'conditions' ? [2.5, 2.2, .85] : [1.35, 1.10, .80])[k]) : [.075, .125, .026].map(v => v * (.6 + p.couleur[0] * 2));
        sortie.push({ shape: PREFIXE + p.nom, p: [o[0] + q[0] * co + q[2] * si, o[1] + q[1], o[2] - q[0] * si + q[2] * co], s: m.s.map(v => v * taille), r: [0, cap, 0],
          color: couleur, mat: p.mat, outdoor: true, surface: 'object' });
      }
    }
    return sortie;
  }
  function construireMaillages() {
    const glissiere = [];
    const sections = Array.from({ length: SEGMENTS + 1 }, (_, i) => section(DEBUT + i * PAS));
    // Profil réel de tôle ondulée : ses quatre pans accrochent le soleil sans
    // emission. Deux faces, car les deux côtés du virage se voient à l'écran.
    const profilRail = [[0, .40], [-.06, .46], [.05, .54], [-.06, .62], [0, .68], [0, .74], [-.06, .80], [.05, .88], [-.06, .96], [0, 1.02]];
    for (let i = 0; i < SEGMENTS; i++) {
      const a = sections[i], b = sections[i + 1];
      for (const signe of [-1, 1]) {
        for (let j = 0; j < profilRail.length - 1; j++) {
          const [d0, h0] = profilRail[j], [d1, h1] = profilRail[j + 1];
          const ra = rail(a.x, signe), rb = rail(b.x, signe);
          quad(glissiere, point(a, signe * (ra + d0), h0), point(a, signe * (ra + d1), h1),
            point(b, signe * (rb + d1), h1), point(b, signe * (rb + d0), h0), true);
        }
      }
    }
    if (B.poste) pieces = construirePieces();
    if (pieces) glissiere.length = 0;
    return Object.fromEntries(Object.entries({ ...(pieces ? pieces.faces : { glissiere }), ...facesBranches(), feuille: limbeTombe(), touffe: touffe(), sapin: sapin(), 'arbre-ile': arbreIle(), rocher: rocher(), 'pin-0': pinIle(0), 'pin-1': pinIle(1), 'pin-2': pinIle(2), buisson: buissonIle(), ...facesPierres() })
      .map(([nom, faces]) => [nom, normaliser(faces)]));
  }
  // Pièces des maquettes (src/poste) : glissière à trois lames, vibreur usé sur béton, tapis d'herbe et feuilles mortes.
  // Une forme par matière et par tronçon ; proche des caméras, le détail entier, ailleurs la version moyenne.
  const VIBREUR = [-76, -16, 14, 34], GLISSIERE = [-108, -46, 10, 88];
  const BOSQUETS = Object.freeze({ arbre: 'jeune-arbre-b', bouquet: 'bouquet-feuilles-or-b', fougere: 'fougere-rousse-b' });
  // [genre, abscisse à l'image, profondeur, taille, éclat]
  const PLANTS = Object.freeze([
    ['arbre', 1432, 33, .62, 1.5], ['arbre', 1476, 30, .74, 1.7], ['arbre', 1522, 27, .66, 1.4], ['arbre', 1588, 25, .60, 1.2], ['arbre', 1640, 23, .70, 1.1], ['arbre', 1700, 21, .66, 1.1],
    ['arbre', 470, 43, .50, .7], ['arbre', 548, 47, .62, .8], ['arbre', 612, 49, .48, .7], ['arbre', 706, 55, .70, .9], ['arbre', 1086, 79, .80, 1.1], ['arbre', 1150, 81, .66, 1.0], ['arbre', 1236, 86, .60, 1.0],
    ['bouquet', 1500, 15.6, .62, 1.6], ['bouquet', 1556, 14.6, .70, 1.8], ['bouquet', 1606, 13.7, .66, 1.7], ['bouquet', 1650, 12.9, .60, 1.5], ['bouquet', 1440, 25, .8, 1.4], ['bouquet', 1474, 23, .9, 1.6],
    ['fougere', 1532, 13.4, .42, 1.1], ['fougere', 1630, 12.1, .46, 1.0], ['fougere', 1322, 27.5, .55, 1.1], ['fougere', 1384, 24, .5, 1.0], ['fougere', 1712, 11.6, .5, 1.0]]);
  // Lumière au sol relevée sur la maquette : [abscisse, ligne, demi-largeur, demi-hauteur, force], puis ombre de la voiture.
  const SOLEILS = Object.freeze([[1060, 766, 78, 24, 1.25], [1000, 800, 100, 30, .55], [890, 775, 70, 16, .45], [1262, 752, 44, 11, 1.1], [1385, 750, 46, 10, .8], [1322, 802, 62, 20, 1.1], [1240, 790, 60, 14, .5], [1512, 790, 66, 18, 1.1], [1600, 820, 50, 22, .5],
    [670, 668, 84, 11, .95], [590, 690, 60, 9, .55], [560, 622, 80, 12, .8], [760, 742, 60, 7, .30], [1080, 860, 90, 30, .50], [1200, 880, 80, 30, .35], [1420, 890, 90, 26, .45], [1560, 900, 80, 24, .35], [1560, 672, 70, 22, .9], [1640, 640, 60, 16, 1.0], [1620, 725, 60, 14, .7], [930, 880, 70, 22, .25]]);
  const OMBRES = Object.freeze([[1180, 726, 430, 15, .72], [1150, 672, 330, 30, .80], [912, 700, 80, 14, .85], [1480, 688, 100, 14, .80], [735, 612, 95, 10, .75], [800, 640, 170, 15, .55], [850, 734, 190, 24, .48], [660, 636, 110, 8, .40], [700, 712, 120, 10, .35]]);
  // Bord extérieur de la ligne blanche du vibreur, du premier plan vers le fond.
  const BORD_PILOTAGE = [[1444, 1030], [1430, 940], [1413, 897], [1388, 850], [1351, 800], [1307, 752], [1262, 716], [1224, 690], [1186, 666], [1150, 649], [1105, 634], [1040, 618], [930, 600]];
  const SOLEILS_PILOTAGE = Object.freeze([[1290, 652, 44, 9, 1.3], [1372, 642, 30, 4, 1.5], [1480, 645, 24, 5, 1.2], [1536, 637, 34, 4, 1.2], [1562, 678, 42, 9, 1.7], [1640, 640, 40, 6, 1.0], [1625, 706, 64, 11, .85], [1320, 672, 60, 13, .55], [1425, 702, 58, 12, .85], [1482, 746, 62, 20, .85], [1530, 792, 90, 22, .45],
    [1395, 762, 60, 18, .28], [1665, 682, 40, 9, .7], [1135, 598, 40, 6, 1.2], [1120, 570, 26, 4, 1.2], [1500, 441, 90, 5, .9], [1470, 480, 70, 9, .9], [1540, 512, 50, 8, 1.0], [1420, 500, 60, 12, .7], [1655, 520, 40, 10, 1.0]]);
  const OMBRES_PILOTAGE = Object.freeze([[1410, 616, 210, 11, .80], [1268, 618, 66, 12, .85], [1160, 586, 52, 8, .75], [1600, 604, 60, 8, .75]]);
  // Arbres de la maquette 03 : [abscisse du pied, profondeur, taille, essence, cap, éclat des feuilles].
  const ARBRES_PILOTAGE = Object.freeze([[1606, 15.5, .62, 'erable', .7, 1.9], [1700, 18, .60, 'hetre', 2.4, 1.7], [1206, 24, .80, 'hetre', 1.2, .75], [1240, 31, .86, 'chene', 2.2, .6], [1280, 27, .80, 'erable', 3.1, .8], [1112, 26, .88, 'chene', .5, .5], [1010, 29, .9, 'erable', 2.9, .5], [902, 25, .86, 'hetre', 4.4, .4],
    [792, 30, .9, 'chene', 5.1, .34], [690, 26, .86, 'erable', 1.9, .3], [592, 29, .92, 'hetre', .2, .26], [500, 25, .86, 'chene', 3.7, .22], [402, 28, .9, 'erable', 2.5, .2], [300, 24, .86, 'hetre', 5.6, .16], [192, 27, .9, 'chene', 1.4, .16], [82, 25, .86, 'erable', 4.0, .16], [-20, 28, .9, 'hetre', 2.0, .16],
    [1352, 46, .86, 'chene', 4.7, .8], [1452, 58, .42, 'erable', 1.0, 1.2], [1542, 46, .36, 'hetre', 3.3, 1.5]]);
  const FEUILLES_PILOTAGE = Object.freeze([[1232, 900, 1.05], [1270, 880, .62], [1236, 838, .62], [1292, 719, .50], [1306, 753, .46], [1196, 743, .36], [1203, 766, .32], [1232, 791, .36], [1168, 690, .30], [1418, 869, .30], [1262, 712, .28], [1398, 826, .26], [1180, 890, .5], [1300, 858, .24], [1512, 866, .24]]);
  const LIGNE_PILOTAGE = .078, LARGE_PILOTAGE = .285;
  let rivePosee = null;
  function rivePilotage() {
    if (rivePosee) return rivePosee;
    const p = BORD_PILOTAGE.map(([x, y]) => { const q = solPilotage(x, y); return versCamera(q[0], q[2]); }), sortie = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / .09));
      for (let k = 0; k < n; k++) { const t = k / n; sortie.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
    }
    return rivePosee = sortie;
  }
  const dansPilotage = (k, e) => { const bord = rivePilotage(), a = bord[k], b = bord[k + 1], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[1] - a[1]) / n * e, a[1] - (b[0] - a[0]) / n * e]; };
  const LIGNE_ILOT = .15, PEINTURE_ILOT = Object.freeze({ rouge: [.440, .085, .060], blanc: [.830, .700, .660], lisere: [.640, .530, .500], eclats: [.170, .135, .115] });
  // Début de la ligne reporté à une abscisse donnée.
  function depuis(ligne, s) {
    for (let i = 0; i < ligne.length - 1; i++) {
      const a = ligne[i], b = ligne[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (s < l) return [[a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l], ...ligne.slice(i + 1)];
      s -= l;
    }
    return ligne;
  }
  // Point de l'îlot à l'écart e de son bord, à l'abscisse k de la rive : [profondeur, écart].
  const dansBord = (k, e) => { const bord = riveIlot(), a = bord[k], b = bord[k + 1], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[1] - a[1]) / n * e, a[1] - (b[0] - a[0]) / n * e]; };
  const hautVibreur = e => { const t = (e - LIGNE_ILOT) / .44, l = v => v * v * (3 - 2 * v); return t <= 0 || t >= 1 ? .006 : .006 + .055 * (t < .62 ? l(t / .62) : 1 - l((t - .62) / .38)); };
  function jointIlot(bord = riveIlot(), dans = dansBord, g = .114, large = .153) {
    const tri = [], n = [0, 1, 0];
    for (let k = 0; k < bord.length - 2; k++) {
      const coin = (i, e, v) => versMonde(dans(i, e + .007 * (bruit(i * 1.7, v) - .5)), .0078), a = coin(k, g, 3), b = coin(k, large, 9), c = coin(k + 1, g, 3), d = coin(k + 1, large, 9);
      const haut = (p, q, s) => { const y = (q[2] - p[2]) * (s[0] - p[0]) - (q[0] - p[0]) * (s[2] - p[2]); tri.push(y > 0 ? [p, q, s, n, n, n] : [p, s, q, n, n, n]); };
      haut(a, b, c); haut(b, d, c);
    }
    return [{ nom: 'poste-joint-ilot', tri, mat: 18, couleur: [.095, .074, .060] }];
  }
  // Feuilles mortes du premier plan, une à une : [abscisse, ligne du sol, taille].
  const FEUILLES = Object.freeze([[722, 846, .62], [708, 902, .62], [751, 899, .42], [818, 907, .36], [506, 846, .58], [492, 822, .40], [450, 832, .70], [412, 818, .75], [640, 850, .34], [655, 852, .30], [431, 868, .55], [470, 750, .34], [395, 842, .6], [930, 742, .36], [546, 894, .34], [577, 742, .26], [372, 790, .5], [608, 786, .24], [1180, 874, .34], [1012, 822, .22]]);
  // Feuilles de Conditions : [abscisse, ligne du sol, taille, éclat].
  const FEUILLES_CONDITIONS = Object.freeze([[1095, 789, 1.25, 1.1], [1287, 797, 1.30, 1.1], [1262, 837, 1.20, 1], [958, 792, 0.75, 1], [915, 757, 1.25, 1.1], [1523, 799, 1.10, .8], [1012, 713, 1.55, .9], [936, 693, 1.15, .8], [978, 677, 1.25, 1.1],
    [934, 655, 0.75, .7], [462, 772, 1.05, .9], [563, 800, 1.00, 1.1], [500, 792, 0.85, .6], [600, 806, 0.60, .6], [390, 742, 0.75, .7], [1605, 690, 0.65, .7], [1440, 862, 0.75, .7]]);
  const ARBRES_CONDITIONS = Object.freeze([[1640, 27, 17, .4, .80], [1590, 35, 15, 2.1, .75], [1062, 30, 18, 1.2, .36], [1128, 38, 17, 3.0, .36], [935, 34, 18, 4.1, .20], [790, 38, 17, .9, .16], [640, 34, 18, 5.2, .16], [470, 40, 18, 2.6, .16]]);
  let pieces = null;
  function construirePieces() {
    const P = B.poste;
    if (!P.glissiere || !P.vibreur || !P.herbe) return null;
    const faces = {}, poses = [];
    const suite = (x0, x1, pas, f) => Array.from({ length: Math.round((x1 - x0) / pas) + 1 }, (_, i) => f(x0 + i * pas));
    const ranger = (nom, liste, mats) => {
      const groupes = new Map();
      for (const p of liste) { const cle = p.mat + '|' + p.couleur; if (!groupes.has(cle)) groupes.set(cle, []); groupes.get(cle).push(p); }
      let n = 0;
      for (const g of groupes.values()) {
        const tri = g.flatMap(p => p.tri); if (!tri.length) continue;
        const cle = nom + '-' + n++; faces[cle] = tri; poses.push({ nom: cle, mat: g[0].mat, couleur: mats ? mats(g[0]) : g[0].couleur });
      }
    };
    for (const signe of [-1, 1]) for (let k = 0; k < 3; k++) {
      const niveau = k === 1 ? 0 : 1, cote = signe < 0 ? 'g' : 'd';
      ranger('rail-' + cote + k, P.glissiere.creer({ points: suite(GLISSIERE[k], GLISSIERE[k + 1], 2, x => point(section(x), signe * rail(x, signe), -.07)), cote: signe, niveau, graine: 7 + k }), p => p.couleur.map(v => v * .34));
      ranger('vibreur-' + cote + k, P.vibreur.creer({ points: suite(VIBREUR[k], VIBREUR[k + 1], 1, x => point(section(x), signe * (DEMI_ROUTE - .005), .002)), cote: signe, niveau, graine: 3 + k, pas: .58, largeur: .56, lisere: .07 }), p => VIBREUR_USE[p.nom.split('-').pop()] || p.couleur);
    }
    // Accueil seul : vibreur de l'îlot, reprise du bord gauche au loin et vibreur du fond, au pied de la glissière.
    const use = p => VIBREUR_USE[p.nom.split('-').pop()] || p.couleur, peint = { pas: .58, largeur: .56, lisere: .07 };
    // La bande claire qui sépare le bitume du vibreur est peinte : blanc passé, plus large que sur le reste du décor.
    // Pas, phase et largeur des bandes relevés sur la maquette ; un joint creux et terreux les sépare de la ligne blanche.
    ranger('ilot-vibreur', P.vibreur.creer({ points: depuis(riveIlot(), .92).map(q => versMonde(q, .002)), cote: -1, niveau: 0, graine: 11, pas: .68, largeur: .44, lisere: LIGNE_ILOT }), p => PEINTURE_ILOT[p.nom.split('-').pop()] || p.couleur);
    ranger('ilot-joint', jointIlot(), p => p.couleur);
    ranger('pilotage-vibreur', P.vibreur.creer({ points: rivePilotage().map(q => versMonde(q, .002)), cote: -1, niveau: 0, graine: 11, pas: .44, largeur: LARGE_PILOTAGE, lisere: LIGNE_PILOTAGE }), p => PEINTURE_ILOT[p.nom.split('-').pop()] || p.couleur);
    ranger('pilotage-joint', jointIlot(rivePilotage(), dansPilotage, .066, .088), p => p.couleur.map(v => v * 1.7));
    const auDecor = (q, y = 0) => versMonde(q, solAccueil(q[0]) + y), acier = p => p.couleur.map((v, k) => v * [.46, .37, .31][k]);
    ranger('ilot-fond', P.vibreur.creer({ points: courbe(BORDURE.filter(q => q[0] <= 760).map(auLoin), 1).map(q => auDecor(q, .004)), cote: 1, niveau: 1, graine: 17, ...peint }), use);
    ranger('ilot-rail-droit', P.glissiere.creer({ points: courbe(RAIL_DROIT, 1.2).map(q => auDecor(q, -.05)), cote: -1, niveau: 0, graine: 8 }), acier);
    ranger('ilot-rail-fond', P.glissiere.creer({ points: courbe(RAIL_FOND.map(auLoin), 2).map(q => auDecor(q, -.05)), cote: 1, niveau: 1, graine: 9 }), acier);
    // Feuillages dorés de la maquette : jeunes arbres derrière les glissières, bouquets et fougères à leur pied.
    for (const [genre, module] of Object.entries(BOSQUETS)) if (P[module]) for (const graine of [3, 8]) ranger('bosquet-' + genre + '-' + (graine > 5 ? 1 : 0), P[module].creer({ graine, niveau: genre === 'arbre' ? 1 : 0, saison: 'automne' }));
    if (P['herbe-bord-c']) for (const k of [0, 1]) ranger('bosquet-bord-' + k, P['herbe-bord-c'].creer({ graine: 4 + k * 7, niveau: k, saison: 'automne' }));
    if (P['herbe-haute-seche-c']) ranger('bosquet-haute-0', P['herbe-haute-seche-c'].creer({ graine: 4, niveau: 1, saison: 'automne' }));
    if (P['feuilles-route-c']) P['feuilles-route-c'].creer({ graine: 4, niveau: 0, saison: 'automne' }).slice(0, 8).forEach((p, i) => ranger('bosquet-morte-' + i, [p]));
    for (const niveau of [0, 1]) {
      ranger('gazon-' + niveau, P.herbe.creer({ type: 'gazon', niveau, graine: 5 }));
      faces['feuilles-' + niveau] = P.herbe.creer({ type: 'feuilles', niveau, graine: 9 }).flatMap(p => p.tri);
    }
    return { faces, poses };
  }
  function enregistrer(renderer) {
    if (!renderer || typeof renderer.forme !== 'function') throw new TypeError('Registre FERRO absent');
    if (registres?.has(renderer)) return false;
    if (!B.botanique?.forme) throw new TypeError('Botanique absente du décor FerroView');
    if (!maillages) maillages = construireMaillages();
    for (const [nom, forme] of Object.entries(maillages)) renderer.forme(PREFIXE + nom, forme.faces);
    renderer.forme(PREFIXE + 'talus', Array(TALUS).fill([[-.5, 0, -.5], [0, 0, .5], [.5, 0, -.5], [0, 1, 0], [0, 1, 0], [0, 1, 0]]));
    if (!registres) registres = new WeakSet();
    registres.add(renderer);
    return true;
  }

  function poserPieces(objet, nappe) {
    for (const q of pieces.poses) if (!/^(gazon|bosquet)/.test(q.nom)) { const o = nappe(q.nom, q.couleur, q.mat); if (/^ilot-/.test(q.nom)) { o.accueilSeul = true; o.horsConditions = /^ilot-(vibreur|joint)/.test(q.nom); if (/rail/.test(q.nom)) o.mat = 14.25; if (/^ilot-vibreur-/.test(q.nom)) o.mat = 22.375; } else if (/^pilotage-/.test(q.nom)) { o.pilotageSeul = true; if (/vibreur/.test(q.nom)) o.mat = 22.375; } else if (/^(vibreur|rail)-/.test(q.nom)) o.horsAccueil = true; }
    // Carreaux de gazon de 1,5 m sur la bande qui sépare le vibreur du talus, puis des feuilles au pied du vibreur.
    const r = hasard(0x9A50), oeil = OEIL_ACCUEIL;
    const ecart = (x, z) => { let d = Infinity; for (let t = -24; t <= 12; t += .5) { const s = section(x + t * .5); d = Math.min(d, Math.hypot(x - s.x, z - s.z)); } return d; };
    for (let i = -26; i < 10; i++) for (let j = -34; j < 12; j++) {
      const x = (i + .5) * 1.5, z = (j + .5) * 1.5, d = ecart(x, z);
      if (d < DEMI_ROUTE + 1.30 || d > 12.4) continue;
      const loin = Math.hypot(x - oeil[0], z - oeil[1]) > 15;
      if (loin && d > 9.5) continue;
      for (const q of pieces.poses) if (q.nom.startsWith('gazon-' + (loin ? 1 : 0))) {
        const m = maillages[q.nom], f = .80 + .40 * bruit(x * .7, z * .7);
        const o = objet(PREFIXE + q.nom, [m.p[0] + x, m.p[1] - .034, m.p[2] + z], m.s.slice(), q.couleur.map(v => v * f), q.mat); o.herbeFerroview = o.color;
      }
    }
    // Herbe de l'îlot : carreaux décalés sous le vibreur, du pied de la caméra au bord de l'image.
    for (let i = -2; i < 7; i++) for (let j = -9; j < 1; j++) {
      const [x, , z] = versMonde([i * 1.28 + .3, j * 1.28]), d = dansIlot(x, z); if (d < 1.12) continue;
      for (const q of pieces.poses) if (q.nom.startsWith('gazon-0')) {
        const m = maillages[q.nom], f = .80 + .40 * bruit(x * .7, z * .7);
        const o = objet(PREFIXE + q.nom, [m.p[0] + x, m.p[1] - .004, m.p[2] + z], m.s.slice(), q.couleur.map(v => v * f), q.mat); o.herbeFerroview = o.color; o.accueilSeul = o.horsConditions = true;
      }
    }
    PLANTS.forEach(([genre, px, d, taille, eclat], i) => {
      const [x, , z] = versMonde(auLoin([px, d])), cap = i * 2.4, c = Math.cos(cap), n = Math.sin(cap); if (surChaussee(x, z, .3)) return;
      for (const q of pieces.poses) if (q.nom.startsWith('bosquet-' + genre + '-' + i % 2 + '-')) {
        const m = maillages[q.nom], p = m.p.map(v => v * taille), feuille = q.mat >= 27;
        const o = objet(PREFIXE + q.nom, [x + p[0] * c + p[2] * n, solAccueil(d) + p[1] - .02, z + p[2] * c - p[0] * n], m.s.map(v => v * taille), q.couleur.map(v => v * (feuille ? eclat : 1)), q.mat, [0, cap, 0]);
        if (feuille) o.herbeFerroview = o.color; o.accueilSeul = true;
      }
    });
    // Frange d'herbe qui mord sur la peinture, brins secs derrière, puis les feuilles tombées.
    const semer = (prefixe, [x, , z], y, taille, cap, teinte, pigment) => {
      const c = Math.cos(cap), n = Math.sin(cap), centre = /morte/.test(prefixe);
      for (const q of pieces.poses) if (q.nom.startsWith(prefixe)) {
        const m = maillages[q.nom], p = m.p.map(v => v * taille);
        const o = objet(PREFIXE + q.nom, [x + (centre ? 0 : p[0] * c + p[2] * n), y + p[1], z + (centre ? 0 : p[2] * c - p[0] * n)], m.s.map(v => v * taille), pigment || q.couleur.map((v, k) => v * teinte[k]), q.mat, [0, cap, 0]);
        o.herbeFerroview = o.color; if (conditions === 'pilotage') { o.pilotageSeul = true; continue; } o.accueilSeul = true; if (conditions) o.conditionsSeul = true; else o.horsConditions = true;
      }
    };
    let conditions = false;
    for (let k = 6; k < 52; k++) for (const e of [.43, .48, .53, .59, .66, .74, .83, .93, 1.05, 1.2, 1.38]) {
      const q = dansBord(k, e + (bruit(k * 3.1, e * 9) - .5) * .12); if (q[0] < 2.4 || q[0] > 9.5) continue;
      const f = .75 + .6 * bruit(k * 1.3, e * 17), sec = bruit(k * 2.3 + 5, e * 31) > .62;
      semer('bosquet-bord-' + (q[0] > 5.6 ? 1 : 0), versMonde(q), e < .5 ? .022 : 0, .30 + .24 * bruit(k * 5.7, e * 3), k * 2.1 + e * 40, sec ? [2.6 * f, 1.7 * f, .9 * f] : [1.5 * f, 1.6 * f, .8 * f]);
      if (e === .83 && k % 4 === 0) semer('bosquet-haute-', versMonde(dansBord(k, 1.25)), 0, .22, k * 1.9, [f, f, f]);
    }
    FEUILLES.forEach(([px, py, taille], i) => {
      const q = auSol([px, py]), [x, , z] = versMonde(q), e = dansIlot(x, z);
      semer('bosquet-morte-' + i % 8 + '-', [x, 0, z], e > 0 && e < .6 ? hautVibreur(e) : e >= .6 ? .07 : .004, taille, i * 2.4, i % 8 === 2 || i % 8 === 1 || i % 8 === 3 ? [3.2, 2.6, 1.8] : [1.8, 1.4, 1.1]);
    });
    // Conditions : touffes au bord gauche, du pied du vibreur vers l'herbe, et feuilles d'érable posées au pixel de la maquette 04.
    conditions = true;
    for (let i = 0; i < 190; i++) {
      const py = 728 + 108 * bruit(i * 1.7, 4.1) ** .9, bord = 590 + (py - 731), px = bord - 262 * bruit(i * 3.3, 9.7) ** 1.5 + 4, [x, , z] = solConditions(px, py), f = .7 + .9 * bruit(i * 2.9, 1.3), sec = bruit(i * 5.1, 7.7) > .60;
      semer('bosquet-bord-0', [x, 0, z], 0, .16 + .16 * bruit(i * 4.3, 2.2), i * 2.4, sec ? [4.4 * f, 3.4 * f, 1.0 * f] : [2.2 * f, 2.9 * f, .9 * f]);
    }
    FEUILLES_CONDITIONS.forEach(([px, py, taille, eclat], i) => semer('bosquet-morte-' + i % 8 + '-', solConditions(px, py), px < 640 ? .03 : .006, taille, i * 2.4 + .7, null, [.92, .37 + .12 * (i % 3), .050].map(v => v * eclat)));
    // Pilotage : herbe dorée au dos du vibreur et feuilles tombées, au pixel de la maquette 03.
    conditions = 'pilotage';
    { const bord = rivePilotage();
      for (let k = 0; k < bord.length - 1; k++) for (const e of [.385, .42, .46, .51, .57, .64, .72, .82, .94, 1.08, 1.25]) {
        const q = dansPilotage(k, e + (bruit(k * 3.1, e * 9) - .5) * .07), p = versMonde(q), vu = pixelPilotage(p[0], p[2]); if (!vu || vu[0] < 1085 || vu[1] > 1010 || vu[1] < 628) continue;
        const f = .75 + .7 * bruit(k * 1.3, e * 17), sec = bruit(k * 2.3 + 5, e * 31) > .52;
        semer('bosquet-bord-0', p, e < .45 ? .018 : 0, .17 + .17 * bruit(k * 5.7, e * 3), k * 2.1 + e * 40, sec ? [8.4 * f, 4.7 * f, 1.1 * f] : [3.0 * f, 3.0 * f, 1.0 * f]);
      }
    }
    FEUILLES_PILOTAGE.forEach(([px, py, taille], i) => semer('bosquet-morte-' + i % 8 + '-', solPilotage(px, py), px < 1150 + (py - 640) * 1.0 ? .045 : .006, taille * .62, i * 2.4 + .4, null, [.98, .46 + .10 * (i % 3), .060]));
    // Herbe du second îlot : trois rangs de carreaux, de la rive droite au pied de la glissière.
    riveDroite().forEach((q, i, bord) => {
      if (i % 3 || q[0] > 48 || q[0] < 5 || i > bord.length - 2) return;
      const b = bord[i + 1], l = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1;
      for (const e of [1.0, 2.3, 3.6]) {
        const [x, , z] = versMonde([q[0] + (b[1] - q[1]) / l * e, q[1] - (b[0] - q[0]) / l * e]), niveau = q[0] > 20 ? 1 : 0; if (surChaussee(x, z, .7)) continue;
        for (const g of pieces.poses) if (g.nom.startsWith('gazon-' + niveau)) {
          const m = maillages[g.nom], f = .95 + .50 * bruit(x * .7, z * .7);
          const o = objet(PREFIXE + g.nom, [m.p[0] + x, m.p[1] - .004, m.p[2] + z], m.s.slice(), g.couleur.map((v, k) => v * f * [1.25, 1.45, .9][k]), g.mat); o.herbeFerroview = o.color; o.accueilSeul = true;
        }
      }
    });
    for (let i = 0; i < 90; i++) {
      const s = section(-26 + r() * 38), signe = i % 3 ? 1 : -1, k = i < 46 ? 0 : 1, f = .55 + r() * .6, cap = r() * Math.PI * 2, e = .8 + r() * .5;
      const d = DEMI_ROUTE + (r() < .30 ? -.8 + r() * 1.5 : .85 + (r() ** 1.5) * 3), p = point(s, signe * d, d < DEMI_ROUTE ? .004 : d < DEMI_ROUTE + 1 ? .045 : .02);
      const m = maillages['feuilles-' + k], c = Math.cos(cap), n = Math.sin(cap);
      const o = objet(PREFIXE + 'feuilles-' + k, [p[0] + (m.p[0] * c + m.p[2] * n) * e, p[1] + m.p[1] * e, p[2] + (m.p[2] * c - m.p[0] * n) * e], m.s.map(v => v * e), [.28 * f, .125 * f, .024 * f], 27.25, [0, cap, 0]);
      o.herbeFerroview = o.color;
    }
  }
  function construire() {
    if (!B.botanique?.modeles) throw new TypeError('Botanique absente du décor FerroView');
    if (!maillages) throw new TypeError('Enregistrer le décor FerroView avant de construire ses instances');
    const objets = [], r = hasard(0xFE22013);
    const objet = (shape, p, s, color, mat = 18, rotation = [0, 0, 0]) => {
      const o = { shape, p, s, r: rotation, color, mat, outdoor: true, surface: 'object' };
      objets.push(o); return o;
    };
    const nappe = (nom, couleur, mat) => objet(PREFIXE + nom, maillages[nom].p.slice(), maillages[nom].s.slice(), couleur, mat);
    objet('box', [-18, -.23, -38], [290, .30, 290], [.042, .050, .030], 25);
    if (pieces) poserPieces(objet, nappe);
    else {
      nappe('glissiere', [.27, .285, .29], 0);
      for (let i = 0; i <= SEGMENTS; i += 4) {
        const s = section(DEBUT + i * PAS), cap = Math.atan2(-s.nx, s.nz);
        for (const signe of [-1, 1]) objet('box', point(s, signe * (rail(s.x, signe) + .05), .46), [.09, 1.10, .12], [.18, .19, .19], 0, [0, -cap, 0]);
      }
    }

    // Sous-bois : des houppiers bas et larges ferment le pied de la forêt, comme sur les maquettes. Ils gardent la trouée du
    // soleil et la route libres, et ne portent que leur version lointaine.
    // Plantations réparties dans le champ commun des caméras. Le premier
    // rideau porte des limbes individuels ; aucun LOD automatique n'ajoute
    // les 92 modèles proches du fond. Les houppiers étroits se chevauchent.
    function planter(distance, lateral, hauteur, diametre, qualite, loin, essence, index, ombre, dore) {
      // Abscisse et taille à l'image viennent de la maquette ; la focale plus longue recule l'arbre d'autant.
      const px = 836 + 1492 * lateral / distance; let recul = distance * FOCALE / 1492;
      const devant = profondeur(RAIL_FOND, px) + 2.5;
      if (px > -260 && px < 1720 && recul < devant && surChaussee(...[0, 2].map(k => versMonde([recul, lateral])[k]), 3)) { const k = (devant + 7 * r()) / recul; recul *= k; lateral *= k; hauteur *= k; diametre *= k; }
      // Trouée de ciel de la maquette : entre 1 225 et 1 375 pixels, aucun houppier ne dépasse la crête de la colline.
      const trouee = px > 1195 && px < 1392;
      if (trouee && recul > 24) { const plafond = (HORIZON - 205) * recul / FOCALE; if (hauteur > plafond) { diametre *= Math.max(.5, plafond / hauteur); hauteur = plafond; } }
      let [x, , z] = versMonde([recul, lateral]);
      let plusProche = null, ecart = Infinity;
      for (let j = 0; j <= SEGMENTS; j++) {
        const s = section(DEBUT + j * PAS), d = Math.hypot(x - s.x, z - s.z);
        if (d < ecart) { ecart = d; plusProche = s; }
      }
      const signe = (x - plusProche.x) * plusProche.nx + (z - plusProche.z) * plusProche.nz < 0 ? -1 : 1;
      const marge = (signe < 0 ? 6.5 : 7.4) + diametre * .10;
      if (ecart < marge) {
        x = plusProche.x + plusProche.nx * marge * signe;
        z = plusProche.z + plusProche.nz * marge * signe;
      }
      const vu = pixelConditions(x, hauteur, z), cache = vu[2] > 0 && vu[0] > 1205 - 680 * diametre / vu[2] && vu[0] < 1560 + 500 * diametre / vu[2] && vu[1] < 345;
      // Conditions : forêt sombre à gauche, dorée près du soleil.
      const reduit = cache ? Math.max(.2, Math.min(.98, (440.7 - suivre(RIDEAU_CONDITIONS, vu[0]) - 34 * bruit(x * 1.3, z * 1.7)) / (440.7 - vu[1]))) : 1;
      const voile = cache ? [.20, .22, .20] : vu[0] < 1400 ? [.42, .42, .38] : [.80, .85, .80];
      const gene = surChaussee(x, z, 1.2), nuance = .86 + .24 * r(), conifere = essence === 'conifere';
      const couleur = (conifere ? [.070, .062, .026] : [.092, .127, .043]).map(v => v * nuance);
      const pose = { p: [x, hauteur / 2 - .075, z], s: [diametre, hauteur, diametre * (.86 + .12 * r())],
        r: [(r() - .5) * .035, r() * Math.PI * 2, (r() - .5) * .025], outdoor: true, surface: 'object' };
      // Chênes, hêtres et érables modélisés pour ces maquettes : troncs droits, houppiers en nuages de feuilles.
      const noble = conifere || hauteur < 8 ? null : B.lisiereRoute?.pieces(['chene', 'erable', 'hetre'][index % 3], index, !loin && qualite === 'high' ? 0 : 1);
      if (noble) {
        const k = hauteur / 15.5, cap = r() * Math.PI * 2, clair = dore ? (distance > 50 ? .26 : .85) : (distance > 34 ? .6 : 1) * (.24 + ombre * 1.2), teintes = dore ? TEINTES_ACCUEIL : TEINTES_OMBRE;
        for (const f of noble) {
          const o = { shape: f.shape, p: [x, -.1, z], s: [k, k, k], r: [0, cap, 0], outdoor: true, surface: 'object', mat: f.mat,
            color: f.bois ? [.060 * nuance, .046 * nuance, .034 * nuance] : (teintes[f.shape.split('-').pop()] || f.couleur).map(v => v * nuance * clair) };
          o.foretFerroview = true; if (gene) o.horsAccueil = true; if (cache) { if (recul > 38) o.pivotConditions = [x, z, reduit]; else o.horsConditions = true; } if (o.mat >= 27) o.voileConditions = voile;
          if (!f.bois) { o.pigmentFerroview = o.color; }
          objets.push(o);
        }
        return;
      }
      const m = B.botanique.modeles(essence, qualite, pose, {
        variante: index % 3, couleur, ecorce: [.100 * nuance, .084 * nuance, .060 * nuance]
      });
      for (const o of m[loin ? 'loin' : 'proche']) {
        o.foretFerroview = true; if (gene) o.horsAccueil = true; if (cache) { if (recul > 38) o.pivotConditions = [x, z, reduit]; else o.horsConditions = true; } if (o.mat >= 27) o.voileConditions = voile;
        if (o.mat === 27 && !conifere) { o.ombreFerroview = ombre; if (dore) o.doreFerroview = true; }
        objets.push(o);
      }
    }
    // Premier plan de la maquette d'Accueil : [abscisse à l'image (largeur 1672), profondeur en mètres]. Quatre grands arbres
    // encadrent le soleil à droite ; les autres ferment la gauche par des troncs rapprochés.
    const proches = [[1505, 19], [1648, 16.5], [1476, 31], [1790, 15], [-120, 24], [60, 27], [215, 24.5], [400, 29], [545, 26], [690, 31], [835, 34], [985, 38]];
    proches.forEach(([px, d], i) => planter(d, d * (px - 836) / 1492, 13 + r() * 4, 5.6 + r() * 1.8, 'high', false, 'feuillu', i, i < 4 ? .62 : .10, i < 4));
    const moyens = [[130, 37], [310, 41], [480, 39], [620, 44], [770, 46], [905, 50], [1085, 52], [1180, 58], [1705, 41], [1490, 46]];
    // Accueil seul : les trois fûts qui encadrent le soleil à droite, à l'abscisse exacte de la maquette 01, derrière la glissière.
    if (pieces) for (const [px, d, k, essence, cap, clair] of [[1512, 17, .60, 'erable', .7, .9], [1572, 19.5, .56, 'hetre', 2.4, .8], [1638, 14, .64, 'chene', 4.1, .75]]) {
      const [x, , z] = versMonde([d, (px - 836) * d / FOCALE]);
      for (const f of B.lisiereRoute?.pieces([essence], 3, 0) || []) objets.push({ shape: f.shape, p: [x, -.1, z], s: [k, k, k], r: [0, cap, 0], outdoor: true, surface: 'object', mat: f.mat,
        color: f.bois ? [.052, .038, .027] : (TEINTES_ACCUEIL[f.shape.split('-').pop()] || f.couleur).map(v => v * clair), accueilSeul: true, horsConditions: true });
    }
    if (pieces) ARBRES_PILOTAGE.forEach(([px, d, k, essence, cap, clair], i) => {
      const [x, , z] = pointPilotage(px, 424.1, d);
      for (const f of B.lisiereRoute?.pieces([essence], i, d < 20 ? 0 : 1) || []) objets.push({ shape: f.shape, p: [x, -.1, z], s: [k, k, k], r: [0, cap, 0], outdoor: true, surface: 'object', mat: f.mat,
        color: f.bois ? [.052, .038, .027] : (TEINTES_ACCUEIL[f.shape.split('-').pop()] || f.couleur).map(v => v * clair), pilotageSeul: true });
    });
    moyens.forEach(([px, d], i) => planter(d, d * (px - 836) / 1492, 16 + r() * 4.5, 6.2 + r() * 1.6, 'medium', false, 'feuillu', i + 12, i < 7 ? .10 : .24, i > 6));
    // Conditions : troncs relevés sur la maquette 04, [abscisse du pied, profondeur, hauteur, cap, éclat].
    if (B.lisiereRoute) ARBRES_CONDITIONS.forEach(([px, d, hauteur, cap, eclat], i) => {
      const [x, , z] = pointConditions(px, 440, d), k = hauteur / 15.5, teintes = TEINTES_ACCUEIL;
      for (const f of B.lisiereRoute.pieces(['chene', 'hetre', 'erable'][i % 3], i, 0)) {
        const o = { shape: f.shape, p: [x, -.1, z], s: [k, k, k], r: [0, cap, 0], outdoor: true, surface: 'object', mat: f.mat, color: f.bois ? [.052, .040, .030] : (teintes[f.shape.split('-').pop()] || f.couleur).map(v => v * eclat * 2.6), conditionsSeul: true, foretFerroview: true };
        if (!f.bois) o.pigmentFerroview = o.color; objets.push(o);
      }
    });
    for (let i = 0; i < 84; i++) {
      const rangee = i < 44 ? 0 : 1, j = rangee ? i - 44 : i, d = (rangee ? 78 : 56) + r() * (rangee ? 26 : 18);
      // Trouée de ciel de la maquette : entre 1 225 et 1 375 pixels, aucun houppier lointain ne monte jusqu'au ciel.
      const angle = j % 6 === 0 ? .40 + r() * .40 : -.72 + ((j * .61803398875) % 1) * .98;
      planter(d, d * angle, (rangee ? 19 : 16) + r() * 6, 6.2 + r() * 2.4, 'high', true, 'feuillu', i + 20, angle < -.12 ? .10 : angle < .20 ? .12 : rangee ? .26 : .30, angle > .20);
    }
    for (let i = 0; i < 8; i++) {
      const d = 92 + r() * 14, angle = .255 + i * .016;
      planter(d, d * angle, 9 + r() * 4, 4.5 + r() * 1.5, 'high', true, 'conifere', i + 104, 1);
    }
    for (let i = 0; i < BUDGET.sousBois; i++) {
      const d = (i % 2 ? 25 : 44) + r() * 18, angle = -.80 + ((i * .61803398875) % 1) * 1.6;
      planter(d, d * angle, 3.2 + r() * 2.6, 4.6 + r() * 2.6, 'medium', true, 'feuillu', i + 200, angle < 0 ? .08 : .18);
    }
    // Herbe du premier plan, des deux côtés de la route, serrée près des caméras et plus lâche au loin.
    for (let i = 0; i < BUDGET.touffes; i++) {
      const s = section(i < 330 ? -7 + r() * 13 : -34 + r() * 30), gauche = i < 330 || i % 2;
      const p = point(s, (gauche ? 1 : -1) * (DEMI_ROUTE + .56 + (r() ** 1.6) * (gauche ? 4.2 : 2.2)), -.06), h = .13 + r() * .17, l = .24 + r() * .20;
      const f = .65 + r() * .6, sec = r();
      const c = maillages.touffe, cap = r() * Math.PI * 2, co = Math.cos(cap), si = Math.sin(cap), q = [c.p[0] * l, c.p[1] * h, c.p[2] * l];
      const brins = objet(PREFIXE + 'touffe', [p[0] + q[0] * co + q[2] * si, p[1] + q[1], p[2] - q[0] * si + q[2] * co], [c.s[0] * l, c.s[1] * h, c.s[2] * l],
        sec > .78 ? [.20 * f, .145 * f, .045 * f] : [.072 * f, .098 * f, .020 * f], 27, [0, cap, 0]);
      brins.herbeFerroview = brins.color;
    }
    // Lisière de l'îlot : une frange de touffes serrées derrière le vibreur.
    if (pieces) for (let i = 0; i < 150; i++) {
      const bord = riveIlot(), k = Math.floor(r() * (bord.length - 30)), a = bord[k], b = bord[k + 1], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = .60 + (r() ** 1.5) * 1.5;
      const [x, , z] = versMonde([a[0] + (b[1] - a[1]) / n * e, a[1] - (b[0] - a[0]) / n * e]), h = .10 + r() * .13, l = .22 + r() * .18, f = .65 + r() * .6, cap = r() * Math.PI * 2;
      const c = maillages.touffe, co = Math.cos(cap), si = Math.sin(cap), q = [c.p[0] * l, c.p[1] * h, c.p[2] * l];
      const o = objet(PREFIXE + 'touffe', [x + q[0] * co + q[2] * si, q[1] - .01, z - q[0] * si + q[2] * co], [c.s[0] * l, c.s[1] * h, c.s[2] * l], r() > .70 ? [.20 * f, .145 * f, .045 * f] : [.072 * f, .098 * f, .020 * f], 27, [0, cap, 0]);
      o.herbeFerroview = o.color; o.accueilSeul = true;
    }
    // L'herbe de bord de route que l'îlot a remplacée par de la chaussée ne pousse pas à l'Accueil.
    if (pieces) for (const o of objets) if (!o.accueilSeul && /-(gazon-|touffe|feuilles-)/.test(o.shape) && surChaussee(o.p[0], o.p[2], .8)) o.horsAccueil = true;
    for (let i = 0; i < BUDGET.feuillesSol; i++) {
      const s = section(-35 + r() * 51), signe = i % 2 ? -1 : 1;
      const distance = signe * (i < 44 ? 3.3 + r() * 1.6 : .45 + r() * 3.0);
      const taille = .032 + r() * .034, p = point(s, distance, .004);
      const f = .62 + r() * .40, angle = r() * Math.PI * 2, forme = maillages.feuille;
      const c = Math.cos(angle), si = Math.sin(angle), centre = forme.p.map(v => v * taille);
      const position = [p[0] + centre[0] * c + centre[2] * si, p[1] + centre[1], p[2] - centre[0] * si + centre[2] * c];
      objet(PREFIXE + 'feuille', position, forme.s.map(v => v * taille), [.29 * f, .13 * f, .026 * f], 27, [0, angle, 0]);
    }
    return objets;
  }

  // À appliquer après saisons.teinte, uniquement sur les objets de ce décor. En automne, chaque sujet reçoit son propre
  // mélange de vert olive, d'or et de brun : le pigment commun donnait une forêt d'une seule couleur.
  const OLIVE = [.062, .070, .016], OR = [.270, .150, .030], BRUN = [.150, .072, .020];
  function teinte(objet, couleur, saison) {
    const facteur = objet.ombreFerroview;
    if (objet.herbeFerroview) return saison === 'automne' || saison === 'hiver' ? objet.herbeFerroview : couleur;
    if (saison === 'automne' && objet.pigmentFerroview) return objet.pigmentFerroview;
    if (saison !== 'automne' || !facteur) return couleur;
    if (facteur < .15) return OLIVE.map((v, k) => (v + BRUN[k] * .25 * Math.abs(Math.sin(objet.p[2] * 3.1))) * .34);
    if (objet.doreFerroview) return OR.map((v, k) => v * (.55 + facteur) * (.8 + .2 * Math.sin(objet.p[0] * 9 + k * .2)));
    const h = Math.sin(objet.p[0] * 12.9898 + objet.p[2] * 78.233) * 43758.5453, u = h - Math.floor(h);
    const cible = u < .52 ? OLIVE : u < .84 ? OR : BRUN, autre = u < .30 ? OR : OLIVE;
    return cible.map((v, k) => (v * .74 + autre[k] * .26) * (.13 + facteur * 2.2));
  }
  // Forêt de l'île : semis sur les facettes réellement affichées, dégagé autour de la chaussée. Renvoie aussi les arêtes du
  // pourtour, pour le liseré doré du plateau.
  function boiser(sol, points, largeur) {
    const r = hasard(0x15A9D), arbres = [], aires = [], aretes = new Map(); let total = 0;
    const cle = p => p.map(v => Math.round(v / largeur * 4000)).join(',');
    for (let i = 0; i + 17 < sol.length; i += 18) {
      const t = [0, 6, 12].map(j => [sol[i + j], sol[i + j + 1], sol[i + j + 2]]);
      const aire = Math.abs(croix(moins(t[1], t[0]), moins(t[2], t[0]))[1]) / 2;
      if (!(aire > 0)) continue;
      total += aire; aires.push([total, t]);
      for (let j = 0; j < 3; j++) {
        const a = t[j], b = t[(j + 1) % 3], k = [cle(a), cle(b)].sort().join('|');
        if (aretes.has(k)) aretes.set(k, null); else aretes.set(k, [a, b, t[(j + 2) % 3]]);
      }
    }
    const rives = [...aretes.values()].filter(Boolean), pourtour = rives.map(([a, b]) => [a, b]), bord = plateau(pourtour, largeur), pente = talus(rives, bord, largeur);
    const libre = largeur * .031, rochers = [], buissons = [], pierres = [];
    const distance = p => { let d = Infinity; for (const q of points) d = Math.min(d, Math.hypot(p[0] - q[0], p[2] - q[2])); return d; };
    const tirer = (liste, somme) => {
      const x = r() * somme; let bas = 0, haut = liste.length - 1;
      while (bas < haut) { const m = bas + haut >> 1; if (liste[m][0] < x) bas = m + 1; else haut = m; }
      const t = liste[bas][1], u = Math.sqrt(r()), v = r(), n = unite(croix(moins(t[1], t[0]), moins(t[2], t[0])));
      return { p: t[0].map((q, k) => q * (1 - u) + t[1][k] * u * (1 - v) + t[2][k] * u * v), n: n[1] < 0 ? n.map(q => -q) : n };
    };
    const planter = (p, proche, surPente) => {
      // Des bosquets denses et des clairières : deux échelles de bruit, et l'arbre se tient d'autant plus loin de la route qu'il est haut.
      const place = bruit(p[0] / largeur * 8 + 4, p[2] / largeur * 8) * .72 + bruit(p[0] / largeur * 23, p[2] / largeur * 23 + 9) * .28;
      const ton = r(), f = .80 + r() * .45, pin = r() < .22, h = largeur * (pin ? .042 + r() * .024 : .033 + r() * .021) * (surPente ? .86 : 1);
      if (place < .39 || proche < libre + h * .40) return false;
      for (const a of arbres) if (Math.hypot(p[0] - a.p[0], p[2] - a.p[2]) < (h + a.s[1]) * .120) return false;
      const pigment = pin ? (ton < .7 ? [.021, .023, .009] : [.048, .042, .013]) : ton < .75 ? [.047, .041, .012] : [.102, .065, .017];
      arbres.push({ p, s: [h * (.92 + r() * .3), h, h * (.92 + r() * .3)], cap: r() * Math.PI * 2, color: pigment.map(c => c * f), pin, variante: Math.floor(r() * 3) });
      return true;
    };
    for (let essai = 0; essai < 5200 && arbres.length < 330 && aires.length; essai++) { const { p } = tirer(aires, total); planter(p, distance(p), false); }
    for (let essai = 0, n = 0; essai < 1400 && n < 90 && pente.aires.length; essai++) { const { p } = tirer(pente.aires, pente.total); if (planter(p, distance(p), true)) n++; }
    // Affleurements calcaires (src/poste/rochers.js) tournés vers l'aval, sur les pentes et dans les clairières.
    for (let essai = 0; essai < 900 && pierres.length < 13 && aires.length; essai++) {
      const enPente = pente.aires.length && essai % 3 === 0, { p, n } = enPente ? tirer(pente.aires, pente.total) : tirer(aires, total), d = distance(p);
      const e = largeur * (enPente ? .0065 + r() * .004 : .006 + r() * .0045);
      if (d < libre + e * 1.9 || !enPente && n[1] > .94 || pierres.some(q => Math.hypot(p[0] - q.p[0], p[2] - q.p[2]) < (e + q.e) * 3.3)) continue;
      pierres.push({ p: [p[0], p[1] - e * .77, p[2]], e, cap: Math.atan2(n[0], n[2]) + (r() - .5) * .5, type: r() < .5 ? 0 : 1, f: .85 + r() * .5 });
    }
    for (const q of pierres) for (let i = arbres.length - 1; i >= 0; i--) if (Math.hypot(arbres[i].p[0] - q.p[0], arbres[i].p[2] - q.p[2]) < q.e * 2.4) arbres.splice(i, 1);
    for (let essai = 0; essai < 2600 && buissons.length < 420 && aires.length; essai++) {
      const enPente = pente.aires.length && essai % 4 === 0, { p } = enPente ? tirer(pente.aires, pente.total) : tirer(aires, total);
      if (distance(p) < libre * .92 || bruit(p[0] / largeur * 17 - 8, p[2] / largeur * 17) < .40) continue;
      const g = largeur * (.018 + r() * .018), f = .7 + r() * .7, ton = r();
      buissons.push({ p, s: [g * (1 + r() * .6), g * (.55 + r() * .35), g * (1 + r() * .6)], cap: r() * Math.PI * 2, color: (ton < .6 ? [.105, .080, .024] : [.160, .104, .028]).map(c => c * f) });
    }
    for (let essai = 0; essai < 700 && rochers.length < 90 && aires.length; essai++) {
      const { p } = essai % 2 && pente.aires.length ? tirer(pente.aires, pente.total) : tirer(aires, total);
      if (distance(p) < libre || bruit(p[0] / largeur * 7 + 31, p[2] / largeur * 7 - 12) < .55) continue;
      const g = largeur * (.004 + r() * .009), f = .75 + r() * .5;
      rochers.push({ p: [p[0], p[1] - g * .12, p[2]], s: [g, g * (.7 + r() * .6), g], cap: r() * Math.PI * 2, color: [.215, .185, .148].map(c => c * f) });
    }
    return { arbres, buissons, rochers, pierres, pourtour, plateau: bord.anneau, talus: pente.faces, socle: pente.socle };
  }
  // La maquette n'a pas de falaise de terre : l'herbe descend du bord de l'île jusqu'au plateau de métal.
  const TALUS = 5120, RAYONS = 112;
  // Contour du plateau des maquettes : un galet lisse qui enveloppe toute l'île, quel que soit le découpage de son bord.
  function plateau(pourtour, largeur) {
    if (pourtour.length < 8) return { centre: [0, 0], rayons: [], anneau: [] };
    const tous = pourtour.flat(), centre = [0, 2].map(k => (Math.min(...tous.map(p => p[k])) + Math.max(...tous.map(p => p[k]))) / 2);
    const brut = Array(RAYONS).fill(0), pas = Math.PI * 2 / RAYONS;
    for (const p of tous) {
      const dx = p[0] - centre[0], dz = p[2] - centre[1], q = Math.hypot(dx, dz), a = Math.atan2(dz, dx) / pas;
      for (let j = -1; j <= 2; j++) { const i = (Math.floor(a) + j + RAYONS * 2) % RAYONS; brut[i] = Math.max(brut[i], q * Math.cos((Math.floor(a) + j - a) * pas)); }
    }
    let rayons = brut.map((_, i) => { let m = 0; for (let j = -18; j <= 18; j++) m = Math.max(m, brut[(i + j + RAYONS) % RAYONS] * Math.cos(j * pas) ** .9); return m; });
    for (let passe = 0; passe < 24; passe++) rayons = rayons.map((v, i) => v * .5 + (rayons[(i + RAYONS - 1) % RAYONS] + rayons[(i + 1) % RAYONS]) * .25);
    const marge = Math.max(0, ...rayons.map((v, i) => brut[i] - v)) + largeur * .016;
    rayons = rayons.map(v => v + marge);
    return { centre, rayons, anneau: rayons.map((v, i) => [centre[0] + Math.cos(i * pas) * v, centre[1] + Math.sin(i * pas) * v]) };
  }
  function talus(pourtour, bord, largeur) {
    const rangs = 5, vide = { faces: null, aires: [], total: 0, socle: null }, pas = Math.PI * 2 / RAYONS;
    if (!bord.rayons.length || pourtour.length * (rangs - 1) * 2 > TALUS) return vide;
    const socle = Math.min(...pourtour.flatMap(([a, b]) => [a[1], b[1]])) - largeur * .012, [cx, cz] = bord.centre, colonnes = new Map();
    // Sur le rayon d'un sommet : la rive opposée d'une anse si la terre reprend plus loin, sinon le bord du plateau.
    const colonne = p => {
      const cle = p.map(v => Math.round(v / largeur * 4000)).join(','); if (colonnes.has(cle)) return colonnes.get(cle);
      const dx = p[0] - cx, dz = p[2] - cz, q = Math.hypot(dx, dz) || 1e-9, ux = dx / q, uz = dz / q, a = (Math.atan2(dz, dx) / pas + RAYONS) % RAYONS, i = Math.floor(a) % RAYONS;
      const limite = bord.rayons[i] + (bord.rayons[(i + 1) % RAYONS] - bord.rayons[i]) * (a - Math.floor(a)); let t = limite, y = socle;
      for (const [g, h] of pourtour) {
        const ex = h[0] - g[0], ez = h[2] - g[2], d = ux * ez - uz * ex; if (Math.abs(d) < 1e-12) continue;
        const gx = g[0] - cx, gz = g[2] - cz, s = (gx * ez - gz * ex) / d, v = (gx * uz - gz * ux) / d;
        if (v >= 0 && v <= 1 && s > q + largeur * .004 && s < t) { t = s; y = g[1] + (h[1] - g[1]) * v; }
      }
      const fin = [cx + ux * t, y, cz + uz * t], anse = t < limite;
      const c = Array.from({ length: rangs }, (_, k) => {
        const f = k / (rangs - 1), creux = Math.sin(Math.PI * f), bosse = creux * (bruit(p[0] / largeur * 14 + k * .7, p[2] / largeur * 14) - .42) * largeur * .022;
        return p.map((v, j) => v + (fin[j] - v) * (j === 1 && !anse ? f * .62 + f * f * .38 : f) + (j === 1 && k && k < rangs - 1 ? anse ? -creux * largeur * .012 : bosse : 0)).map((v, j) => j === 1 ? Math.max(socle, v) : v);
      });
      colonnes.set(cle, c); return c;
    };
    const tri = [], normales = new Map(), aires = []; let total = 0;
    for (const [p, q, dedans] of pourtour) {
      // Seules les rives tournées vers le large descendent ; les autres reçoivent déjà le fond de l'anse.
      const mx = (p[0] + q[0]) / 2 - cx, mz = (p[2] + q[2]) / 2 - cz, nx = q[2] - p[2], nz = p[0] - q[0], sens = Math.sign(nx * (dedans[0] - p[0]) + nz * (dedans[2] - p[2]));
      if (-(nx * mx + nz * mz) * sens <= 0) continue;
      const g = colonne(p), h = colonne(q);
      for (let k = 0; k < rangs - 1; k++) for (const t of [[g[k], h[k], h[k + 1]], [g[k], h[k + 1], g[k + 1]]]) {
        let m = croix(moins(t[1], t[0]), moins(t[2], t[0])); if (m[1] < 0) { t.reverse(); m = m.map(v => -v); }
        if (Math.hypot(...m) < 1e-14) continue;
        tri.push(t); for (const p of t) { const s = normales.get(p) || [0, 0, 0]; normales.set(p, s.map((v, j) => v + m[j])); }
        if (k < rangs - 2 && m[1] > 0) { total += Math.hypot(...m) / 2; aires.push([total, t]); }
      }
    }
    if (!tri.length) return vide;
    const faces = new Float32Array(TALUS * 18);
    tri.forEach((t, i) => t.forEach((p, j) => faces.set([...p, ...unite(normales.get(p))], i * 18 + j * 6)));
    for (let i = tri.length; i < TALUS; i++) for (let j = 0; j < 3; j++) faces.set([...tri[0][0], 0, 1, 0], i * 18 + j * 6);
    return { faces, aires, total, socle };
  }
  // Nappes du sol : même format et mêmes matières que la route de course (asphalte cuit 21.125, terre 25.125), donc le même
  // grain. Les taches de soleil filtré par les feuilles sont portées par le pigment, étirées dans l'axe du soleil.
  function bruit(x, z) {
    const h = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
  }
  const lisser = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // vallee : écran Conditions, où la maquette ouvre le ciel au-dessus d'un versant bas.
  // mouillee : la chaussée perd ses taches de soleil et fonce, pour que les reflets du moteur y dessinent le ciel.
  function nappes(vallee = false, mouillee = false, dore = true, accueil = false, pilotage = false, detail = !!pieces) {
    const lot = () => ({ s: [], i: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
    const sommet = (n, p, mat, c) => {
      n.s.push(p[0], p[1], p[2], 0, 1, 0, 0, 0, 0, mat, c[0], c[1], c[2]);
      for (let k = 0; k < 3; k++) { n.min[k] = Math.min(n.min[k], p[k]); n.max[k] = Math.max(n.max[k], p[k]); }
    };
    const finir = n => ({ sommets: new Float32Array(n.s), indices: new Uint32Array(n.i), centre: n.min.map((v, k) => (v + n.max[k]) / 2),
      rayon: Math.hypot(...n.max.map((v, k) => v - n.min[k])) / 2 });
    // Axe du soleil au sol (voir LUMIERE de ferroview-scene.js) et axe perpendiculaire.
    const sx = -.7557, sz = -.6549;
    const tache = (x, z) => {
      const le = x * sx + z * sz, tr = -x * sz + z * sx;
      const gros = bruit(le * .55 + 3.7, tr * 1.3 - 1.3), fin = bruit(le * 1.9 - 9.1, tr * 4.2 + 4.4);
      return lisser(.60, .76, gros * .52 + fin * .48);
    };
    const bande = (distances, y, mat, couleur, pas = .32) => {
      const n = lot();
      const debut = -110, fin = 60, rangs = Math.round((fin - debut) / pas);
      const l = distances.length;
      for (let i = 0; i <= rangs; i++) { const s0 = section(debut + i * pas);
        for (const d of distances) { const p = point(s0, d, typeof y === 'function' ? y(d) : y), c = couleur(p, d); sommet(n, p, mat, c); } }
      for (let i = 0; i < rangs; i++) for (let j = 0; j < l - 1; j++) { const a = i * l + j, b = a + 1, c = a + l, d = c + 1; n.i.push(a, b, d, a, d, c); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    const suite = (a, b, nombre) => Array.from({ length: nombre + 1 }, (_, i) => a + (b - a) * i / nombre);
    const route = bande([...suite(-3.88, 3.88, 40), -DEMI_ROUTE, -4.09, -4.08, -3.96, 3.96, 4.08, 4.09, DEMI_ROUTE].sort((a, b) => a - b), 0, 21.125, (p, d) => {
      const t = mouillee ? 0 : tache(p[0], p[2]), use = .93 + .14 * bruit(p[0] * .4, p[2] * .4), gomme = 1 - .16 * Math.exp(-((Math.abs(d) - 1.1) ** 2) / .5);
      if (Math.abs(d) > 3.95 && Math.abs(d) < 4.085 && !(accueil && d > 0 && p[0] > -44)) return [.33, .285, .23].map(v => v * (.72 + .28 * bruit(p[0] * 2.3, p[2] * 2.3)));
      return (mouillee ? [.066, .062, .064] : [.060, .056, .058]).map((v, k) => (v + t * [.440, .290, .180][k]) * use * gomme);
    });
    const bord = signe => bande(suite(signe * (DEMI_ROUTE + .46), signe * 22, 34).sort((a, b) => a - b), d => -.045 - .03 * Math.min(1, (Math.abs(d) - DEMI_ROUTE) / 3), 25.125, p => {
      const t = mouillee ? 0 : tache(p[0], p[2]), feuilles = bruit(p[0] * 2.1, p[2] * 2.1);
      return [.050, .052, .016].map((v, k) => v + feuilles * [.055, .028, .006][k] + t * [.17, .115, .032][k]);
    }, .6);
    const vibreur = signe => {
      const n = lot(), pas = .46, profil = [[DEMI_ROUTE - .005, .002], [DEMI_ROUTE + .05, .026], [DEMI_ROUTE + .26, .040], [DEMI_ROUTE + .42, .034], [DEMI_ROUTE + .50, -.05]];
      for (let k = 0; k < 240; k++) {
        const x0 = -76 + k * pas, base = n.s.length / 13, peint = k % 2 ? [.33, .036, .020] : [.50, .43, .34];
        for (let e = 0; e < 2; e++) { const s0 = section(x0 + e * pas);
          for (const [d, h] of profil) { const p = point(s0, signe * d, h), use = .62 + .46 * bruit(p[0] * 5.1, p[2] * 5.1), sale = .55 + .45 * lisser(.18, .55, bruit(p[0] * 13, p[2] * 13));
            sommet(n, p, 14.25, peint.map(v => v * use * sale)); } }
        for (let j = 0; j < profil.length - 1; j++) { const a = base + j, b = a + 1, c = a + profil.length, d = c + 1; n.i.push(a, b, d, a, d, c, a, d, b, a, c, d); }
      }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    // Chaussée ouverte et sol de l'îlot de l'Accueil, tous deux tracés depuis le bord relevé sur la maquette.
    // Le bitume entier est tendu depuis la caméra : une colonne tous les quatre pixels, des rangs serrés au premier plan.
    const jourAccueil = (px, d, lointain) => {
      const py = HORIZON + FOCALE * HAUT_OEIL / d, pres = lisser(560, 638, py);
      // Au sortir du virage, l’ombre des branches rejoint celle du talus.
      const trouee = bruit((px + py * 1.8) * .013, py * .090);
      const fond = .14 + .48 * lisser(.37, .82, trouee);
      if (!pres) return [lointain, fond];
      const poids = (liste) => liste.reduce((s, [x, y, l, h, f]) => s + f * Math.exp(-(((px - x) / l) ** 2) - ((py - y) / h) ** 2), 0);
      // Le feuillage découpe la lumière en traînées couchées, fines au loin et plus larges au premier plan.
      const fil = bruit(px * .022 + py * .035, py * .16) * .6 + bruit(px * .06 + 40, py * .34) * .4;
      const jour = Math.max(0, Math.min(3.1, 2.04 * poids(SOLEILS) * (.24 + 1.7 * lisser(.28, .72, fil)))), noir = Math.min(.89, poids(OMBRES) * (.85 + .3 * fil));
      // Des trouées étirées vers la caméra restent visibles entre les
      // grandes ombres de branches sur le granulat de la ligne droite.
      const eclats = lisser(.46, .78, fil * .54 + trouee * .46);
      return [lointain * (1 - pres) + (jour + .41 * eclats) * pres, fond * (1 - pres) + (1 - noir) * pres];
    };
    const jourPilotage = (p, d, lointain) => {
      const v = pixelPilotage(p[0], p[2]); if (!v) return [lointain, 1];
      const [px, py] = v, pres = lisser(428, 452, py), poids = liste => liste.reduce((s, [x, y, l, h, f]) => s + f * Math.exp(-(((px - x) / l) ** 2) - ((py - y) / h) ** 2), 0);
      if (!pres) return [lointain, 1.12];
      const long = px * .91 + py * .42, large = py * .91 - px * .42, fil = bruit(long * .028, large * .20) * .55 + bruit(long * .075 + 40, large * .52) * .45;
      return [lointain * (1 - pres) + pres * Math.max(0, Math.min(3.6, 2.5 * poids(SOLEILS_PILOTAGE) * (.18 + 1.6 * lisser(.28, .72, fil)))), 1.12 * (1 - pres * Math.min(.86, poids(OMBRES_PILOTAGE) * (.85 + .3 * fil)))];
    };
    const ouverte = () => {
      // Remplir les deux tampons sans passer par des tableaux JS de
      // plusieurs millions de nombres. Le dessous du sol est invisible.
      const colonnes = 560, rangs = 230;
      const sommets = new Float32Array((colonnes + 1) * (rangs + 1) * 13);
      const indices = new Uint32Array(colonnes * rangs * 6);
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      let v = 0, t0 = 0;
      function poser(p, mat, couleur) {
        for (let k = 0; k < 3; k++) {
          sommets[v+k] = p[k]; sommets[v+10+k] = couleur[k];
          min[k] = Math.min(min[k],p[k]); max[k] = Math.max(max[k],p[k]);
        }
        sommets[v+4] = 1; sommets[v+9] = mat; v += 13;
      }
      for (let i = 0; i <= colonnes; i++) {
        const px = -300 + i * 4.3, fin = profondeur(BORDURE, px) + .35;   // colonne à l'image, en pixels de la maquette
        for (let j = 0; j <= rangs; j++) {
          const u = j / rangs, d = 1.15 * (fin / 1.15) ** (u < .12 ? u * 1.25 : u < .72 ? .15 + (u - .12) * .6 : .51 + (u - .72) * 1.75), q = [d, d * (px - 836) / FOCALE], p = versMonde(q, solAccueil(d)), sol = pilotage ? jourPilotage(p, d, tache(p[0], p[2])) : jourAccueil(px, d, tache(p[0], p[2])), t = sol[0], use = (.93 + .14 * bruit(p[0] * .4, p[2] * .4)) * sol[1];
          const trait = q[1] > 2 && d > 9 && d < 46 ? dansDroite(q) : -9, blanc = trait > -.17 && trait < .02;
          if (vallee && mouillee && d > 12) { const [vx, vy] = pixelConditions(...p), f = .74 + .5 * bruit(vx * .03, vy * .9), or = Math.exp(-(((vx - 1466) / 34) ** 2)) * (.5 + bruit(vx * .12, vy * 1.3));
            poser(p, 18.125, ton([164, 114, 86].map((v, k) => v * f + or * [110, 88, 40][k]))); continue; }
          if (accueil && !pilotage && !blanc) {
            // Le granulat casse la lumière entre deux trouées. Son échelle
            // est métrique et son contraste s'atténue au-delà de la voiture.
            const grain = 1 + .68 * (bruit(p[0] * 37, p[2] * 42) - .5) * (1 - lisser(4, 10, d));
            const ciel = 1 - .34 * lisser(4.8, 6.6, d);
            const k = use * grain * ciel * (1 - .42 * lisser(22, 60, d));
            poser(p, 21.125, [(.151 + t * .454) * k, (.14 + t * .273) * k, (.175 + t * .185) * k]);
            continue;
          }
          poser(p, 21.125, blanc ? [.42, .36, .29].map(v => v * (.72 + .28 * bruit(p[0] * 2.3, p[2] * 2.3))) : [.166, .148, .160].map((v, k) => (v + t * [.512, .298, .162][k]) * use * (1 - .42 * lisser(22, 60, d))));
        }
      }
      for (let i = 0; i < colonnes; i++) for (let j = 0; j < rangs; j++) { const a = i * (rangs + 1) + j, b = a + 1, c = a + rangs + 1, d = c + 1;
        indices[t0++] = a; indices[t0++] = d; indices[t0++] = b;
        indices[t0++] = a; indices[t0++] = c; indices[t0++] = d;
      }
      return { sommets, indices, vertexTint: 'smooth', centre: min.map((v,k)=>(v+max[k])/2),
        rayon: Math.hypot(...max.map((v,k)=>v-min[k]))/2 };
    };
    const herbeVive = (p, or = 1) => { const f = bruit(p[0] * 2.1, p[2] * 2.1), t = tache(p[0], p[2]); return [.036, .058, .014].map((v, k) => v * or + f * [.046, .040, .006][k] * or + t * [.13, .110, .026][k]); };
    // Sol du second îlot, de la rive droite vers l'intérieur, puis talus herbeux entre le bitume du fond et la forêt.
    const droite = () => {
      const n = lot(), bord = riveDroite(), rangs = 16, fond = [30, 19];
      for (const q of bord) { const l = Math.hypot(fond[0] - q[0], fond[1] - q[1]) || 1;
        for (let j = 0; j <= rangs; j++) { const k = (j / rangs) ** 1.6, p = versMonde([q[0] + (fond[0] - q[0]) * k, q[1] + (fond[1] - q[1]) * k], .006 + .05 * lisser(.3, 2, l * k)); sommet(n, p, 25.125, herbeVive(p, 1.15)); } }
      for (let i = 0; i < bord.length - 1; i++) for (let j = 0; j < rangs; j++) { const a = i * (rangs + 1) + j, b = a + 1, c = a + rangs + 1, d = c + 1; n.i.push(a, d, b, a, c, d, a, b, d, a, d, c); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    const talusFond = () => {
      const n = lot(), colonnes = 250, rangs = 14;
      for (let i = 0; i <= colonnes; i++) {
        const px = -300 + i * 8.4, debut = profondeur(BORDURE, px) + .2, fin = profondeur(RAIL_FOND, px) + 26;
        for (let j = 0; j <= rangs; j++) { const d = debut + (fin - debut) * (j / rangs) ** 1.5, p = versMonde([d, d * (px - 836) / FOCALE], solAccueil(d) + .012); sommet(n, p, 25.125, herbeVive(p, 1.3)); }
      }
      for (let i = 0; i < colonnes; i++) for (let j = 0; j < rangs; j++) { const a = i * (rangs + 1) + j, b = a + 1, c = a + rangs + 1, d = c + 1; n.i.push(a, d, b, a, c, d, a, b, d, a, d, c); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    // Pilotage : terre et herbe au dos du vibreur, posées un doigt au-dessus du bitume.
    const bordPilotage = () => {
      const n = lot(), bord = rivePilotage(), rangs = 14;
      for (let i = 0; i < bord.length - 1; i++) for (let j = 0; j <= rangs; j++) { const e = LIGNE_PILOTAGE + LARGE_PILOTAGE - .02 + 3.4 * (j / rangs) ** 1.6, p = versMonde(dansPilotage(i, e), .007 + .03 * lisser(.4, 1.2, e)); sommet(n, p, 25.125, herbeVive(p, .85)); }
      for (let i = 0; i < bord.length - 2; i++) for (let j = 0; j < rangs; j++) { const a = i * (rangs + 1) + j, b = a + 1, c = a + rangs + 1, d = c + 1; n.i.push(a, d, b, a, c, d, a, b, d, a, d, c); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    // Fond de la maquette 03 : futaie noire à gauche, sous-bois brun derrière l'aileron, brume dorée dans l'axe de la route, puis
    // le ciel du couchant criblé de feuilles en haut à droite. Un seul écran, derrière tous les arbres.
    const fondPilotage = () => {
      const n = lot(), colonnes = 620, etages = 130, d = 86;
      for (let i = 0; i <= colonnes; i++) for (let j = 0; j <= etages; j++) {
        const X = -60 + i * 3, Y = -40 + j * 3.75, f = .62 + .50 * bruit(X * .030, Y * .035) + .34 * bruit(X * .14, Y * .17), fut = lisser(.64, .70, bruit(X * .075 + 2.7, 1.3)) * lisser(60, 200, Y);
        const brume = lisser(1280, 1420, X) * lisser(120, 230, Y), droite = lisser(1140, 1260, X);
        const ciel = lisser(1385, 1425, X) * (1 - lisser(150, 178, Y + 16 * (bruit(X * .06, 3.1) - .5) - .10 * (X - 1480))), feuille = amas(X, Y, .075, 5), or = amas(X, Y, .060, 3) * (.12 + .88 * droite) * (1 - brume);
        const bois = [.011 + .040 * droite + .020 * brume, .0085 + .028 * droite + .020 * brume, .004 + .012 * droite + .034 * brume];
        const c = bois.map((v, k) => (v * f * (1 - .60 * fut * (1 - .6 * brume)) + or * [.46, .26, .020][k] * bruit(X * .3, Y * .3)) * (1 - ciel) + ciel * ((1 - feuille) * [3.2, 2.35, 1.30][k] + feuille * [.30, .17, .022][k]));
        sommet(n, pointPilotage(X, Y, d), 18.125, c);
      }
      for (let i = 0; i < colonnes; i++) for (let j = 0; j < etages; j++) { const a = i * (etages + 1) + j, b = a + etages + 1; n.i.push(a, a + 1, b + 1, a, b + 1, b, a, b + 1, a + 1, a, b, b + 1); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    const ilot = () => {
      const n = lot(), bord = riveIlot(), rangs = 12, fond = recadre(ILOT.centre);
      for (const q of bord) { const l = Math.hypot(fond[0] - q[0], fond[1] - q[1]), u = [(fond[0] - q[0]) / l, (fond[1] - q[1]) / l];
        for (let j = 0; j <= rangs; j++) { const e = .42 + (l - .42) * (j / rangs) ** 1.4, p = versMonde([q[0] + u[0] * e, q[1] + u[1] * e], .004 + .05 * lisser(.4, 3, e)), f = bruit(p[0] * 2.1, p[2] * 2.1);
          sommet(n, p, 25.125, [.050, .052, .016].map((v, k) => v + f * [.055, .028, .006][k] + tache(p[0], p[2]) * [.17, .115, .032][k])); } }
      for (let i = 0; i < bord.length - 1; i++) for (let j = 0; j < rangs; j++) { const a = i * (rangs + 1) + j, b = a + 1, c = a + rangs + 1, d = c + 1; n.i.push(a, d, b, a, c, d, a, b, d, a, d, c); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    // Fond de la vallée : un versant boisé dans la brume ferme l'horizon. Sa crête descend dans la trouée du soleil.
    // Gouttes rondes : une par maille au plus, taille et éclat tirés au sort. Renvoie 0 hors d'une goutte.
    const goutte = (px, py, l, h, graine) => {
      const s = px / l, w = py / h, u = s * .82 + w * .57, v = w * .82 - s * .57;
      const i = Math.floor(u), j = Math.floor(v), a = bruit(i + graine, j), b = bruit(i, j + graine + 31), c = bruit(i + 17, j + graine + 67); if (a < .52) return 0;
      const x = u - i - .26 - .48 * b, y = v - j - .26 - .48 * c, t = .10 + .25 * a;
      return Math.max(0, 1 - (x * x + y * y) / (t * t)) ** .7 * (.35 + .95 * c * c);
    };
    const bosse = (c, l, v) => Math.exp(-(((v - c) / l) ** 2));
    const maille = (pigment, hors, y, x0, x1, pas, y0, y1, pasY, mat = 18.125) => {
      const n = lot(), l = Math.round((x1 - x0) / pas) + 1, lignes = [], dehors = [];
      for (let py = y0; py < y1; py += pasY(py)) lignes.push(py);
      for (const py of lignes) for (let i = 0; i < l; i++) { const px = x0 + i * pas, p = solConditions(px, py, y); dehors.push(hors(px, py, p)); sommet(n, p, mat, pigment(px, py)); }
      for (let r = 0; r < lignes.length - 1; r++) for (let i = 0; i < l - 1; i++) { const a = r * l + i, b = a + 1, c = a + l, d = c + 1; if (!(dehors[a] && dehors[b] && dehors[c] && dehors[d])) n.i.push(a, d, b, a, c, d); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    // De jour et de nuit, le ciel mouillé est gris : mêmes reflets, sans l'or du couchant.
    const ton = c => { const q = pigmentAffiche(c.map(v => Math.max(0, Math.min(226, v)))); if (dore) return q; const g = .30 * q[0] + .55 * q[1] + .15 * q[2]; return [g * .62, g * .62, g * .62]; };
    const colline = () => {
      const n = lot(), colonnes = 420, etages = 7;
      for (let i = 0; i <= colonnes; i++) {
        const angle = -1.15 + 2.3 * i / colonnes, d = 118 + 10 * bruit(angle * 5, 2.2);
        const px = 836 + FOCALE * angle;
        const crete = (39 - 13.5 * lisser(930, 1130, px) + 2.5 * lisser(1290, 1400, px)) + 1.2 * (bruit(angle * 23, 7.1) - .5) + 1.1 * (bruit(angle * 60, 3.3) - .5) + 1.5 * (bruit(angle * 150, 1.7) - .5);
        for (let j = 0; j <= etages; j++) {
          const t = j / etages, recul = d + t * 26, [x, , z] = versMonde([recul, recul * angle]);
          const f = bruit(angle * 60, t * 9), brume = lisser(1060, 1250, px), c = [.010, .012, .004].map((v, k) => (v + f * [.020, .012, .002][k]) * (1 - brume) + brume * ([.150, .104, .062][k] * (.50 + .55 * f + .25 * t)));
          sommet(n, [x, -1 + crete * t, z], 14.125, c);
          const q = n.s.length - 13; n.s[q + 3] = .95; n.s[q + 4] = .10; n.s[q + 5] = .28;
        }
      }
      for (let i = 0; i < colonnes; i++) for (let j = 0; j < etages; j++) { const a = i * (etages + 1) + j, b = a + etages + 1; n.i.push(a, a + 1, b + 1, a, b + 1, b, a, b + 1, a + 1, a, b, b + 1); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    // Conditions : versant lointain puis rideau d'arbres dans la brume, dessinés au pixel de la maquette 04.
    const ecranBoise = (ligne, d, x0, x1, pas, etages, relief, teinte) => {
      const n = lot(), l = Math.round((x1 - x0) / pas) + 1;
      for (let i = 0; i < l; i++) { const px = x0 + i * pas, lisse = suivre(ligne, px), haut = lisse - relief * (bruit(px * .055, d) - .5) - relief * .8 * (bruit(px * .16, d + 3) - .5) - relief * .55 * (bruit(px * .42, d + 7) - .5);
        for (let j = 0; j <= etages; j++) { const py = haut + (441 - haut) * j / etages, c = teinte(px, py, Math.max(0, (py - lisse) / (441 - lisse))); sommet(n, pointConditions(px, py, d), 18.125, dore ? ton(c) : [.62, .80, .50].map(v => v * pigmentAffiche(c)[1])); } }
      for (let i = 0; i < l - 1; i++) for (let j = 0; j < etages; j++) { const a = i * (etages + 1) + j, b = a + etages + 1; n.i.push(a, a + 1, b + 1, a, b + 1, b, a, b + 1, a + 1, a, b, b + 1); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    const amas = (px, py, e, g) => lisser(.60, .74, bruit(px * e + g, py * e * 1.25) * .62 + bruit(px * e * 2.7 + 4, py * e * 3.1 + g) * .38);
    // La forêt entière de l'Accueil, feuille par feuille : fond aux teintes relevées, houppiers lointains dans la brume, fûts, branches,
    // limbes éclairés en bouquets et trouées de ciel. Elle remplace plusieurs centaines d'arbres modelés que la mise au point effaçait.
    const foretPeinte = E => {
      const n = lot(), SOLEIL = E.soleil, teinteForet = teinteDans(E.T, E.x0 || 0), TEINTES_FORET = E.T; let g = E.graine; const alea = () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const lieu = (px, py, d) => E.lieu(px, py, d > 50 ? d + E.d - 112 : d), CIEL = E.ciel || [2.9, 2.15, 1.35];
      const rayon = (px, py) => { const dx = px - SOLEIL[0], dy = py - SOLEIL[1], a = Math.atan2(dy, dx), l = Math.hypot(dx, dy); return (lisser(.50, .72, bruit(a * 17, 4.2) * .65 + bruit(a * 46, 8.8) * .35) - .30) * lisser(70, 190, l) * (1 - lisser(430, 700, l)) * (E.rayons ? lisser(E.rayons[0], E.rayons[1], a) * (1 - lisser(E.rayons[2], E.rayons[3], a)) : 0); };
      const peindre = (c, px, py) => { const r = rayon(px, py), e = E.voile ? E.voile(px, py) : 1; return c.map((v, k) => Math.max(0, v * (1 + .35 * r) + r * [.067, .046, .032][k]) * e); };
      const polygone = (px, py, d, l, h, angle, cotes, creux, coeur, bord) => {
        const a = n.s.length / 13, ca = Math.cos(angle), sa = Math.sin(angle); sommet(n, lieu(px, py, d), 18.875, coeur);
        for (let k = 0; k < cotes; k++) { const w = 2 * Math.PI * k / cotes, e = k % 2 ? creux : 1, x = Math.cos(w) * l * e, y = Math.sin(w) * h * e; sommet(n, lieu(px + x * ca - y * sa, py + x * sa + y * ca, d), 18.875, typeof bord === 'function' ? bord(x * sa + y * ca, h) : bord); }
        for (let k = 0; k < cotes; k++) { const b = a + 1 + k, c = a + 1 + (k + 1) % cotes; n.i.push(a, b, c, a, c, b); }
      };
      // Fond continu.
      { const colonnes = 296, etages = 80; for (let i = 0; i <= colonnes; i++) for (let j = 0; j <= etages; j++) { const px = -50 + i * 6, py = -24 + j * 6, c = teinteForet(px, py), ciel = lisser(.42, .80, c[6] / 15) * (E.versant ? .25 + .64 * lisser(.25, .75, bruit(px * .07, py * .09)) : 1), f = .80 + .36 * bruit(px * .05, py * .06);
          sommet(n, lieu(px, py, 112), 18.875, peindre([0, 1, 2].map(k => c[k] * f + (c[k + 3] - c[k]) * (E.versant ? .12 : .19)), px, py).map((v, k) => v * (1 - ciel) + CIEL[k] * ciel)); }
        for (let i = 0; i < colonnes; i++) for (let j = 0; j < etages; j++) { const a = i * (etages + 1) + j, b = a + etages + 1; n.i.push(a, a + 1, b + 1, a, b + 1, b, a, b + 1, a + 1, a, b, b + 1); } }
      // Houppiers du versant, du fond vers l'avant : ronds, clairs du côté du soleil, éteints dessous.
      if (E.versant) for (let j = 0; j < 17; j++) for (let i = 0; i < 26; i++) { const py = 80 + j * 11 + 17 * alea(), px = 1142 + i * 11 + 21 * alea(), crete = suivre([[1150, 60], [1235, 84], [1288, 80], [1345, 92], [1440, 118]], px); if (py < crete + 7) continue;
        const c = teinteForet(px, py), r = 7 + 11 * alea(), haut = [0, 1, 2].map(k => c[k] + (c[k + 3] - c[k]) * .85), bas = [0, 1, 2].map(k => c[k] * .90); polygone(px, py, 111.6 - j * .12, r, r * (.59 + .44 * alea()), .72 * (alea() - .5), 13, .80, peindre(haut.map((v, k) => (v + bas[k]) / 2), px, py), (y, h) => peindre(haut.map((v, k) => v + (bas[k] - v) * lisser(-1, .8, y / h)), px, py)); }
      // Fûts et branches.
      E.futs.forEach((suite, rang) => { const base = n.s.length / 13, pas = 8, total = (suite.length - 1) * pas;
        for (let i = 0; i <= total; i++) { const k = Math.min(suite.length - 2, Math.floor(i / pas)), f = i / pas - k, [x, y, w] = suite[k].map((v, m) => v + (suite[k + 1][m] - v) * f), [dx, dy] = [suite[k + 1][0] - suite[k][0], suite[k + 1][1] - suite[k][1]], l = Math.hypot(dx, dy) || 1, c = teinteForet(x, y);
          for (const [e, m] of [[-.5, .62], [-.1, .74], [.32, .92], [.5, 1.18]]) { const X = x - dy / l * w * e * (dy < 0 ? -1 : 1) * -1, Y = y + dx / l * w * e * (dy < 0 ? -1 : 1) * -1; const lisere = e > .4 ? lisser(.25, .7, bruit(X * .02 + rang, Y * .035)) : 0; sommet(n, lieu(X, Y, 106.3 - rang * .01), 18.875, peindre([0, 1, 2].map(k => (c[k] * (w < 13 ? .84 : .46) * m + [.019, .017, .015][k] + lisere * c[k + 3] * .37) * (.82 + .36 * bruit(X * .5, Y * .09))), X, Y)); } }
        for (let i = 0; i < total; i++) for (let j = 0; j < 3; j++) { const a = base + i * 4 + j, b = a + 4; n.i.push(a, a + 1, b + 1, a, b + 1, b, a, b + 1, a + 1, a, b, b + 1); } });
      // Limbes : bouquets éclairés, ombres entre eux. À droite, un sur quatre passe devant les grands fûts.
      for (let i = 0; i < E.feuilles; i++) {
        const px = E.semis[0] + E.semis[1] * alea(), py = -20 + 468 * alea(); if (E.libre(px, py, alea)) continue;
        const c = teinteForet(px, py), vide = c[6] / 15, amasse = bruit(px * .030 + 3, py * .036) * .55 + bruit(px * .095, py * .11 + 9) * .45; if (amasse < .40 + .30 * vide + .10 * alea()) continue;
        if (E.trouee(px, py) && alea() < .86) continue;
        const eclat = alea() ** 2.1 * (.25 + 1.25 * lisser(.44, .70, amasse)), s = (1.8 + 2.8 * alea() ** 1.5) * (px > 1290 && py < 190 ? 1.2 : 1), ombre = .55 + .60 * alea();
        let q = [0, 1, 2].map(k => c[k] * ombre + (c[k + 3] - c[k] * ombre) * Math.min(1.58, eclat * 1.34));
        const devant = E.devant(px) && alea() < .10 && vide < .5, d = devant ? 12.9 - .5 * alea() : py > 150 && alea() < .8 ? 108.9 - 2.4 * alea() : 106 - 2.4 * alea(), p = peindre(q, px, py); polygone(px, py, d, s, s * (.36 + .45 * alea()), alea() * Math.PI, 7, .76, p, p.map(v => v * .78));
      }
      // Les rameaux passent devant les fûts. Une ramure porte plusieurs grappes
      // voisines et partage leur exposition. Les feuilles pliées diffusent la
      // lumière sur deux pans distincts, à des profondeurs différentes.
      const rameaux = (x, y, d, rayon, soleil, voile) => {
        const angle = alea() * 6.28, sens = Math.cos(angle) > 0 ? 1 : -1;
        const teinte = teinteForet(x, y), transmission = E.versant ? [1.32, .61, .095] : [1.08, .31, .038];
        const bois = peindre([.026, .022, .017].map((c, i) => c + voile * teinte[i] * .58), x, y);
        const quad = i => n.i.push(i, i + 1, i + 2, i, i + 2, i + 3, i, i + 2, i + 1, i, i + 3, i + 2);
        const tige = (a, b, e) => {
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, i = n.s.length / 13;
          const nx = (b[1] - a[1]) * e / l, ny = (a[0] - b[0]) * e / l;
          for (const [q, k] of [[a, -1], [a, 1], [b, .28], [b, -.28]]) sommet(n, lieu(q[0] + k * nx, q[1] + k * ny, q[2]), 18.875, bois);
          quad(i);
        };
        const fourche = [x, y, d];
        tige([x - sens * rayon * .97, y + rayon * .6, d + .32], fourche, rayon * .026);
        for (let j = 0; j < 6; j++) {
          const a = angle + j * 2.40, longueur = rayon * (.25 + .67 * alea());
          const u = x + longueur * Math.cos(a), v = y + longueur * Math.sin(a) * .68;
          const z = d - .32 * alea(), or = soleil * (.22 + .96 * alea() ** 2);
          tige(fourche, [u, v, z], rayon * .011);
          for (let k = 0; k < 15; k++) {
            const b = k * 2.40 + a, ecart = rayon * .52 * Math.sqrt(alea());
            const px = u + ecart * Math.cos(b), py = v + ecart * Math.sin(b) * .8;
            const profondeur = z - .24 * alea(), taille = (.6 + .8 * alea()) * Math.min(6.6, rayon * .145) * (1 - .39 * lisser(116, 337, y));
            const cap = b + .58 * (alea() - .5), dx = taille * Math.cos(cap), dy = taille * Math.sin(cap);
            const pli = .32 + .52 * alea(), f = (.50 + .76 * alea()) * (1 - voile * .26);
            const dore = or * (.036 + 2.45 * alea() ** 4.5) * (1 - voile * .79);
            const c = peindre(transmission.map((canal, m) => canal * dore + teinte[m] * (.51 * f + .53 * voile) + [.014, .013, .013][m]), px, py);
            const i = n.s.length / 13;
            const point = (r, s, h, gain) => sommet(n, lieu(px + dx * r - dy * s, py + dy * r + dx * s, profondeur + taille * h * profondeur / 1750), 18.875, c.map(v => v * gain));
            point(-1, 0, -.18, .63); point(-.1, pli, .32, 1.30); point(1, 0, .1, 1); point(-.2, -pli, .44, .54);
            quad(i);
          }
        }
      };
      // Les plans se découvrent autour du soleil et au-dessus de la crête.
      const seuil = E.versant ? [[240, 368], [750, 310], [1100, 296], [1195, 96], [1255, 35], [1315, -55], [1375, 105], [1550, 162], [1710, 405]]
        : [[340, 342], [1000, 390], [1130, 371], [1210, 191], [1270, 97], [1410, 42], [1530, 124], [1590, 334], [1710, 397]];
      for (let i = 0; i < (E.versant ? 515 : 422); i++) {
        const x = 250 + alea() * 1460, y = alea() * 382 - 12;
        if (y > suivre(seuil, x) || x < 565 && y > 115 && y < 332 || Math.hypot(x - SOLEIL[0], y - SOLEIL[1]) < 32) continue;
        const bord = lisser(540, 1090, x), haut = 1 - lisser(120, 335, y);
        const eclat = (.035 + .445 * bord) * (.28 + .72 * haut) * (.24 + alea() * 1.33);
        rameaux(x, y, 24 + 20 * alea(), 25 + 23 * alea(), eclat, .07);
      }
      for (let i = 0; i < 155; i++) {
        const x = 960 + alea() * 605, y = 282 + alea() * 123;
        if (!E.versant && y < suivre(CRETE_CONDITIONS, x) + 35) continue;
        rameaux(x, y, 65 + alea() * 30, 11 + 12 * alea(), .20, .84);
      }
      // Trouées de ciel : pastilles rondes, d'autant plus vives que le soleil est près.
      for (let j = 0; j < TEINTES_FORET.length; j++) for (let i = 0; i < TEINTES_FORET[0].length; i++) { const part = TEINTES_FORET[j][i][6] / 15; if (!part || part > .74) continue;
        for (let k = 0, m = Math.round(part * 20); k < m; k++) { const px = (E.x0 || 0) + (i + alea()) * 38, py = (j + alea()) * 28, pres = Math.exp(-Math.hypot(px - SOLEIL[0], py - SOLEIL[1]) / 110), ouvert = Math.max(pres, E.ouvert(px, py)), r = 1.2 + 3.7 * alea() ** 1.25, T = TEINTES_FORET[j][i], v = CIEL.map((q, w) => T[w + 3] * (1.5 + alea()) * (1 - ouvert) + q * (.55 + .4 * alea() + .9 * pres) * ouvert); polygone(px, py, 103 - alea(), r, r * (.8 + .2 * alea()), alea() * 3, 8, 1, v, v.map(q => q * .85)); } }
      polygone(SOLEIL[0], SOLEIL[1], 101.5, 13, 12, .3, 12, .72, E.astre || [7, 4.6, 2.2], (E.astre || [7, 4.6, 2.2]).map(v => v * .44));
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    const foret01 = () => foretPeinte({ T: TEINTES_FORET, soleil: [1551, 58], graine: 20261214, d: 112, futs: FUTS_FORET, feuilles: 58500, semis: [-40, 1750], versant: true, rayons: [1.75, 2.05, 2.75, 3.0],
      lieu: (px, py, d) => versMonde([d, (px - 836) * d / FOCALE], HAUT_OEIL + d * (HORIZON - py) / FOCALE), libre: (px, py, alea) => px < 440 && py > 235 || alea() < .62 && px < 430,
      trouee: (px, py) => px > 1228 && px < 1395 && py > 62 && py < 190, devant: px => px > 1462, ouvert: (px, py) => lisser(1225, 1260, px) * (1 - lisser(1330, 1390, px)) * (1 - lisser(90, 130, py)) });
    // Conditions au couchant : la forêt, le versant embrumé et le ciel de la maquette 04. Le ciel et la crête restent lisses, sans limbes.
    const foret04 = () => { const crete = px => suivre([[1180, 252], [1240, 250], [1300, 258], [1400, 282], [1500, 296], [1560, 300]], px);
      return foretPeinte({ T: TEINTES_FORET_04, x0: 988, soleil: [1505, 275], graine: 20261215, d: 150, futs: FUTS_FORET_04, feuilles: 36200, semis: [425, 1295], versant: false, rayons: null, astre: [9, 5.2, 2.0], ciel: [2.6, 1.5, .8], lieu: pointConditions,
        libre: (px, py) => px > 1255 - .25 * Math.max(0, py - 150) && px < 1400 + 1.1 * Math.max(0, py - 190) && px < 1500 && py > 100 && py < crete(px) + 4, trouee: (px, py) => px > 1230 && px < 1530 && py > crete(px) && py < 425,
        devant: () => false, ouvert: () => 0,
        // À gauche de la zone relevée, derrière les panneaux, la forêt reste dans l'ombre.
        voile: px => .38 + .62 * lisser(660, 1040, px) }); };
    const versant = () => ecranBoise(CRETE_CONDITIONS, 160, 880, 1720, 2.6, 16, 9, (px, py, t) => {
      const f = .88 + .24 * bruit(px * .09, py * .16), or = Math.exp(-(((px - 1505) / 95) ** 2)) * (1 - lisser(.05, .55, t));
      return [[92, 118, 92], [58, 76, 66], [44, 60, 54]].map((c, k) => (c[0] + (c[1] - c[0]) * lisser(0, .34, t) + (c[2] - c[1]) * lisser(.42, .95, t)) * f + or * [85, 45, 4][k]);
    });
    const rideau = () => ecranBoise(RIDEAU_CONDITIONS, 112, 880, 1720, 1.9, 44, 22, (px, py, t) => {
      const f = .78 + .30 * bruit(px * .05, py * .07) + .22 * bruit(px * .21, py * .26), or = lisser(.62, .80, bruit(px * .13 + 4, py * .17) * .6 + bruit(px * .33, py * .4) * .4) * (1 - .6 * t);
      return [[62, 92], [44, 70], [32, 57]].map((c, k) => (c[0] + (c[1] - c[0]) * lisser(.15, .95, t)) * f + or * [46, 24, 2][k]);
    });
    // Chaussée trempée de Conditions, peinte au pixel pour sa caméra fixe : le ciel, la voiture et les roues y sont renversés.
    const miroir = () => maille((px, py) => {
      const x = px + (bruit(px * .045, py * .21) - .5) * 24 + (bruit(px * .13 + 5, py * .6) - .5) * 9, y = py + (bruit(px * .028 + 7, py * .14) - .5) * 12;
      const u = Math.max(0, Math.min(17.999, (x - 940) / 40)), v = Math.max(0, Math.min(18.999, (y - 484) / 24)), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
      const A = TEINTES_MOUILLE[j][i], B2 = TEINTES_MOUILLE[j][i + 1], C = TEINTES_MOUILLE[j + 1][i], D = TEINTES_MOUILLE[j + 1][i + 1];
      const c = [0, 1, 2, 3].map(k => (A[k] * (1 - fu) + B2[k] * fu) * (1 - fv) + (C[k] * (1 - fu) + D[k] * fu) * fv);
      // Bords nets de la maquette : capot rouge renversé, flanc rouge, soleils, filets d'or au ras des pneus.
      const oblique = py - .10 * (px - 1340), rouge = lisser(1262, 1318, x) * (1 - lisser(1378, 1402, x)) * lisser(722, 732, y - .10 * (x - 1340)) * (1 - lisser(758, 766, y)) * .75
        + lisser(1063, 1069, x) * (1 - lisser(1086, 1094, x)) * lisser(640, 656, y) * (1 - lisser(738, 752, y)) * .55;
      const soleil = 1.1 * bosse(1356, 24, x) * bosse(683, 13, y) + .95 * bosse(1483, 17, x) * bosse(711, 23, y) + .9 * bosse(1350, 25, x) * bosse(782, 18, y) + .40 * bosse(1347, 20, x) * bosse(838, 12, y)
        + .55 * bosse(1206, 4, x) * bosse(715, 34, y) + .40 * bosse(1123, 3, x) * bosse(690, 32, y) + .50 * bosse(1621, 5, x) * bosse(702, 34, y) + .60 * bosse(993, 9, x) * lisser(560, 600, y) * (1 - lisser(700, 790, y));
      for (let k = 0; k < 3; k++) c[k] += ([168, 42, 32][k] - c[k]) * Math.min(1, rouge);
      const strie = bruit(px * .021, oblique * .34), fin = bruit(px * .07 + 3, oblique * .9), grain = .80 + .26 * strie + .14 * fin, loin = lisser(660, 760, py), net = 1 - lisser(850, 905, py);
      const g = Math.max(goutte(px + py * .3, py, 6.2, 4.2, 3) * (1 - loin * .7), goutte(px - py * .2, py, 10.5, 7.2, 11) * loin) * (.45 + .55 * net);
      const raie = lisser(.70, .86, strie * .55 + bruit(px * .012 + 8, oblique * .55) * .45) * .55, e = c[3] * (.35 + .65 * lisser(25, 80, c[3])) * (1.5 * g + raie);
      const bas = 1 + .40 * lisser(800, 900, py) * lisser(1440, 1600, px);
      const affiche = [0, 1, 2].map(k => c[k] * grain * bas + e * [1.12, .92, .62][k] + soleil * (1.25 * lisser(.36, .70, strie * .5 + fin * .5) + .9 * g) * [50, 58, 40][k]);
      // Au couchant, la chaussée est une toile peinte : radiance directe, calée case par case sur la maquette.
      if (dore) { const gain = gainMouille(px, py); return affiche.map((v, k) => radiancePeinte(Math.max(0, Math.min(255, v))) * gain[k]); }
      return ton(affiche);
    }, (px, py, p) => { if (px < 905 && py < 716 || px < 762 + 1.555 * (py - 731) && py < 846) return true; const q = versCamera(p[0], p[2]); return dansDroite(q) > -.02 || q[0] > profondeur(BORDURE, 836 + FOCALE * q[1] / q[0]) - .05; }, .0018, 690, 1790, 2.7, 500, 960, py => py < 560 ? 1 : 1.8, dore ? 18.875 : 18.125);
    // Bord gauche de Conditions : ligne blanche, bitume, vibreur à bandes larges, terre et herbe, relevés sur la maquette 04.
    const bordConditions = () => maille((px, py) => {
      const t = py - 731, b = py - .04 * (px - 620) + (bruit(px * .11, 3.3) - .5) * 1.6, tr = (bruit(px * .16, py * .16) - .5) * 2.4;
      const strie = bruit(px * .035, py * .42), fin = bruit(px * .19 + 9, py * .33), fente = lisser(.66, .78, bruit(px * .048 + 2, py * .25 + 5) * .6 + fin * .4);
      const dans = (g, d) => lisser(g - 1.2, g + 1.2, px + tr) * (1 - lisser(d - 1.2, d + 1.2, px + tr));
      let c = [70, 53, 46].map(v => v * (.72 + .5 * strie));
      const poser = (teinte, f) => { for (let k = 0; k < 3; k++) c[k] += (teinte[k] - c[k]) * f; };
      poser([176, 141, 128].map(v => v * (.86 + .22 * strie) * (1 - .42 * fente)), dans(732 + 1.43 * t, 770 + 1.555 * t));
      const peint = dans(588 + t, 705 + 1.33 * t), blanc = lisser(732, 733, b) * (1 - lisser(758.4, 760, b)) + lisser(800, 801.6, b);
      poser(blanc > .5 ? [158, 122, 106].map(v => v * (.80 + .30 * strie) * (1 - .50 * fente) * (py < 760 ? .86 : 1)) : [122, 40, 24].map(v => v * (.72 + .42 * strie) * (1 - .30 * fente)), peint);
      poser([36, 26, 16], peint * Math.max(bosse(759.2, 1, b), bosse(800.8, 1, b)) * .55);
      const terre = 1 - lisser(584 + t, 592 + t, px + tr * 3); poser([70, 58, 20].map(v => v * (.55 + .8 * strie)), terre);
      const e = mouillee ? goutte(px, py, 10, 6.4, 5) * (1 - terre) * (peint > .5 ? .30 + .9 * bosse(26, 9, px - 705 - 1.33 * t + 40) : .5) : 0;
      return ton(c.map((v, k) => v + e * [150, 105, 66][k]));
    }, (px, py) => px > 782 + 1.555 * (py - 731), .0030, 330, 926, 1.75, 712, 842, () => 1.2);
    if (vallee && detail) return [bord(-1), bord(1), ...(dore ? [foret04()] : [versant(), rideau()]), ouverte(), droite(), talusFond(), bordConditions(), ...(mouillee ? [miroir()] : [])];
    if (accueil && pilotage && detail) return [...(dore ? [fondPilotage()] : []), colline(), ouverte(), bordPilotage(), droite(), talusFond()];
    if (accueil && detail) return [bord(-1), bord(1), ...(dore ? [foret01()] : [colline()]), ouverte(), ilot(), droite(), talusFond()];
    return [route, bord(-1), bord(1), ...(detail ? [] : [vibreur(-1), vibreur(1)]), colline(), ...(vallee && mouillee ? [miroir()] : [])];
  }
  // Proposition pure pour l'intégrateur : elle ne change jamais l'atmosphère
  // de la course, la pluie, le mouillé ou les conditions choisies par le joueur.
  function ambiance(moment = 'jour') {
    const soir = moment === 'crepuscule';
    return {
      sunDirection: soir ? [-.73, .045, -.68] : [-.78, .245, -.576],
      sunColor: soir ? [2.65, 1.12, .36] : [2.55, 1.64, .79],
      ambient: soir ? [.115, .135, .15] : [.15, .17, .18],
      skyTop: soir ? [.10, .13, .18] : [.085, .13, .17],
      skyBottom: soir ? [.72, .35, .15] : [.60, .46, .30],
      fog: soir ? [.23, .205, .18] : [.19, .215, .22],
      fogDensity: soir ? .0032 : .0025, wind: 0,
      outdoorZones: [{ x: 0, z: -30, w: 340, d: 340 }]
    };
  }
  B.ferroviewDecor = { construire, nappes, surChaussee, vueConditions: VUE_CONDITIONS, solConditions, branches, boiser, get affleurements() { return affleurements || []; }, get sapin() { return maillages?.sapin; }, maillage: nom => maillages?.[nom], enregistrer, teinte, ambiance, BUDGET };
})(globalThis.BITUME = globalThis.BITUME || {});
