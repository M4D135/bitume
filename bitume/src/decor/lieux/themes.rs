//! Lieux de chaque paysage.
use super::*;

const BOITE: &str = "box";
const CYLINDRE: &str = "cylinder";
const CONE: &str = "bitume-lieu-cone";
const PONT: &str = "bitume-lieu-arche-pont";
const DROIT: Vecteur = [0.; 3];
const BLANC: Vecteur = [0.92, 0.93, 0.95];
const VERMILLON: Vecteur = [0.82, 0.14, 0.09];

fn site(fraction: f64, cote: f64, distances: [f64; 2], rayon: f64) -> Recherche {
    Recherche {
        fraction,
        cote,
        distances,
        rayon,
        eau: None,
    }
}
fn naturelle(haut: f64, epais: f64, mat: f64, couleur: Vecteur) -> Modele {
    Modele {
        forme: ARCHE_NATURELLE,
        haut,
        epais,
        mat,
        couleur,
    }
}

impl Pose<'_, '_> {
    fn tour(&mut self) -> f64 {
        self.hasard.tirer() * TAU
    }
    /// Arche naturelle isolée ; rien ni repère si elle ne trouve pas d'appui.
    fn arche_naturelle(&mut self, fraction: f64, modele: &Modele, nom: &'static str) {
        let Some(f) = self.passage(fraction, 0.012) else {
            return;
        };
        let a = self.arche(&f, modele, None);
        if !a.objets.is_empty() {
            self.deposer_tout(a.objets, a.cx, a.cz);
            self.marquer(nom, "arche", [a.cx, a.sommet, a.cz]);
        }
    }

    /// Route des Cimes : arche du col et belvédère.
    pub(super) fn cimes(&mut self) {
        if let Some(f) = self.passage(0.22, 0.012) {
            let modele = Modele {
                forme: PONT,
                haut: 15.5,
                epais: 4.4,
                mat: 3.,
                couleur: [0.52, 0.5, 0.47],
            };
            let mut a = self.arche(&f, &modele, Some((9., [0.44, 0.42, 0.39])));
            a.objets.push(Objet::neuf(
                BOITE,
                [a.cx, a.sommet + 0.45, a.cz],
                [5.4, 1.1, a.portee + 4.],
                [0., -f.a, 0.],
                3.,
                [0.58, 0.56, 0.52],
            ));
            self.deposer_tout(a.objets, a.cx, a.cz);
            self.marquer(
                "Arche du Col des Cimes",
                "arche",
                [a.cx, f.y + a.hauteur, a.cz],
            );
        }
        if let Some(Site { x, z, .. }) = self.site(&site(0.62, 1., [36., 95.], 16.)) {
            let yb = self.bas_emprise(x, z, 9.) - 0.8;
            let dessus = self.selon_neige([0.9, 0.93, 0.96], [0.42, 0.4, 0.38]);
            let objets = vec![
                Objet::neuf(
                    "bitume-lieu-rocher-alpin",
                    [x, yb + 3.2, z],
                    [20., 8., 18.],
                    [0., self.tour(), 0.],
                    9.,
                    [0.45, 0.44, 0.41],
                )
                .solide("roche-lieu"),
                Objet::neuf(
                    CYLINDRE,
                    [x, yb + 9.2, z],
                    [11., 5.2, 11.],
                    DROIT,
                    3.,
                    [0.62, 0.6, 0.56],
                )
                .solide("belvedere"),
                Objet::neuf(
                    CYLINDRE,
                    [x, yb + 12.1, z],
                    [12.4, 0.65, 12.4],
                    DROIT,
                    3.,
                    dessus,
                ),
                Objet::neuf(
                    CYLINDRE,
                    [x, yb + 13.2, z],
                    [2.4, 1.5, 2.4],
                    DROIT,
                    17.,
                    [0.74, 0.58, 0.26],
                ),
            ];
            self.deposer_tout(objets, x, z);
            self.marquer(
                "Belvédère Panoramique des Cimes",
                "belvedere",
                [x, yb + 13.5, z],
            );
        }
    }

    /// Val-Brûlé : viaduc et tour de l'horloge.
    pub(super) fn foret(&mut self) {
        if let Some(f) = self.passage(0.26, 0.012) {
            let modele = Modele {
                forme: PONT,
                haut: 15.,
                epais: 4.6,
                mat: 3.,
                couleur: [0.58, 0.54, 0.48],
            };
            let mut a = self.arche(&f, &modele, Some((3., [0.5, 0.47, 0.42])));
            let rot = [0., -f.a, 0.];
            let long = a.portee + 6.;
            a.objets.push(Objet::neuf(
                BOITE,
                [a.cx, a.sommet + 0.45, a.cz],
                [5.8, 1.2, long],
                rot,
                3.,
                [0.54, 0.5, 0.44],
            ));
            for sens in [-1., 1.] {
                a.objets.push(Objet::neuf(
                    BOITE,
                    [
                        a.cx + f.t[0] * sens * 2.6,
                        a.sommet + 1.5,
                        a.cz + f.t[2] * sens * 2.6,
                    ],
                    [0.45, 1.1, long],
                    rot,
                    3.,
                    [0.62, 0.58, 0.51],
                ));
            }
            self.deposer_tout(a.objets, a.cx, a.cz);
            self.marquer("Viaduc des Chênes", "viaduc", [a.cx, a.sommet + 1.5, a.cz]);
        }
        if let Some(Site { x, z, f, .. }) = self.site(&site(0.62, 1., [38., 92.], 12.)) {
            const H: f64 = 24.;
            let yb = self.bas_emprise(x, z, 6.) - 0.8;
            let a = -f.a;
            let toit = self.selon_neige([0.9, 0.93, 0.96], [0.22, 0.25, 0.3]);
            let mut objets = vec![
                Objet::neuf(
                    BOITE,
                    [x, yb + H * 0.5, z],
                    [6.4, H, 6.4],
                    [0., a, 0.],
                    3.,
                    [0.68, 0.63, 0.54],
                )
                .solide("tour-horloge"),
                Objet::neuf(
                    CONE,
                    [x, yb + H + 4.2, z],
                    [7.8, 8.5, 7.8],
                    [0., a, 0.],
                    1.,
                    toit,
                ),
            ];
            // Quatre cadrans lumineux.
            let (cos, sin) = (self.m.cos(-a), self.m.sin(-a));
            for (dx, dz, rot) in [
                (3.28, 0., a),
                (-3.28, 0., a),
                (0., 3.28, a + PI / 2.),
                (0., -3.28, a + PI / 2.),
            ] {
                objets.push(
                    Objet::neuf(
                        BOITE,
                        [
                            x + dx * cos - dz * sin,
                            yb + H - 4.2,
                            z + dx * sin + dz * cos,
                        ],
                        [0.14, 3.2, 3.2],
                        [0., rot, 0.],
                        5.,
                        [0.98, 0.95, 0.84],
                    )
                    .emission(1.2),
                );
            }
            self.deposer(objets, 3, x, z);
            self.marquer("Tour de l’Horloge", "monument", [x, yb + H + 8., z]);
        }
    }

    /// Port-Sable : phare, voiliers et arche maritime.
    pub(super) fn cote(&mut self) {
        let eau = self.o.terrain.niveau_eau().unwrap_or(-4.);
        let phare = Recherche {
            eau: Some(eau + 1.5),
            ..site(0.28, 1., [40., 105.], 16.)
        };
        if let Some(Site { x, z, .. }) = self.site(&phare) {
            const H: f64 = 34.;
            const ROUGE: Vecteur = [0.84, 0.14, 0.1];
            let yb = self.bas_emprise(x, z, 7.) - 1.2;
            let mut objets = vec![
                Objet::neuf(
                    GALETS[1],
                    [x, yb + 2.2, z],
                    [15., 5.5, 14.],
                    [0., self.tour(), 0.],
                    9.,
                    [0.44, 0.41, 0.36],
                )
                .solide("roche-lieu"),
                Objet::neuf(
                    CYLINDRE,
                    [x, yb + 3. + H * 0.5, z],
                    [5.8, H, 5.8],
                    DROIT,
                    16.,
                    [0.94, 0.93, 0.9],
                )
                .solide("phare"),
            ];
            for bande in 0..if self.o.leger { 3 } else { 4 } {
                objets.push(Objet::neuf(
                    CYLINDRE,
                    [x, yb + 7.5 + f64::from(bande) * 7.2, z],
                    [6.05, 2.8, 6.05],
                    DROIT,
                    16.,
                    ROUGE,
                ));
            }
            objets.push(
                Objet::neuf(
                    CYLINDRE,
                    [x, yb + 3. + H + 2.1, z],
                    [4.2, 3.6, 4.2],
                    DROIT,
                    5.,
                    [1., 0.88, 0.42],
                )
                .emission(2.2),
            );
            objets.push(Objet::neuf(
                CONE,
                [x, yb + 3. + H + 5.2, z],
                [5., 2.8, 5.],
                DROIT,
                16.,
                [0.78, 0.14, 0.1],
            ));
            self.deposer(objets, 5, x, z);
            self.marquer("Grand Phare du Cap", "phare", [x, yb + H + 6., z]);
        }
        if let Some(Site { x, z, f, .. }) = self.site_eau(0.68, eau, 22.) {
            let a = -f.a;
            let mut objets = vec![Objet::neuf(
                BOITE,
                [x, eau + 0.9, z],
                [28., 1.4, 4.2],
                [0., a, 0.],
                10.,
                [0.42, 0.3, 0.18],
            )];
            for v in 0..if self.o.leger { 2 } else { 3 } {
                let v = f64::from(v);
                let dec = (v - 1.) * 11.;
                ajouter_voilier(
                    &mut objets,
                    x + f.t[0] * dec + f.r[0] * 10.,
                    z + f.t[2] * dec + f.r[2] * 10.,
                    eau,
                    a + 0.15 * v,
                    a + 0.35,
                );
            }
            self.deposer_tout(objets, x, z);
            self.marquer("Port aux Voiliers", "port", [x, eau + 10., z]);
        }
        let modele = naturelle(17., 6.5, 9., [0.64, 0.58, 0.48]);
        self.arche_naturelle(0.5, &modele, "Arche Calcaire de la Côte");
    }

    /// Haut-Col : galerie paravalanche et téléphérique.
    pub(super) fn montagne(&mut self) {
        if let Some(f) = self.passage(0.32, 0.009) {
            const LONG: f64 = 54.;
            let lim_g = self.o.limites.gauche(f.i, 12.) + 2.8;
            let lim_d = self.o.limites.droite(f.i, 12.) + 2.8;
            let dec = (lim_d - lim_g) * 0.5;
            let portee = lim_g + lim_d + 3.2;
            let rot = [0., -f.a, 0.];
            let (cx, cz) = (f.x + f.r[0] * dec, f.z + f.r[2] * dec);
            // Mur en amont, colonnade ouverte en aval, dalle pare-neige.
            let mut objets = vec![
                Objet::neuf(
                    BOITE,
                    [
                        f.x - f.r[0] * (lim_g + 1.2),
                        f.y + 4.8,
                        f.z - f.r[2] * (lim_g + 1.2),
                    ],
                    [LONG, 11., 2.2],
                    rot,
                    3.,
                    [0.52, 0.51, 0.49],
                )
                .solide("galerie-paravalanche"),
            ];
            for k in -3..=3 {
                let k = f64::from(k);
                objets.push(
                    Objet::neuf(
                        BOITE,
                        [
                            f.x + f.t[0] * k * 8.2 + f.r[0] * (lim_d + 1.1),
                            f.y + 4.6,
                            f.z + f.t[2] * k * 8.2 + f.r[2] * (lim_d + 1.1),
                        ],
                        [1.4, 10.6, 1.5],
                        rot,
                        3.,
                        [0.55, 0.54, 0.51],
                    )
                    .solide("pilier-galerie"),
                );
            }
            objets.push(Objet::neuf(
                BOITE,
                [cx, f.y + 10.4, cz],
                [LONG + 2., 1., portee + 2.5],
                rot,
                3.,
                self.selon_neige([0.92, 0.95, 0.98], [0.46, 0.45, 0.43]),
            ));
            self.deposer_tout(objets, cx, cz);
            self.marquer("Galerie Paravalanche", "galerie", [cx, f.y + 11., cz]);
        }
        if let Some(f) = self.passage(0.7, 0.012) {
            self.telepherique(&f);
        }
    }
    fn telepherique(&mut self, f: &Cadre) {
        let lim_g = self.o.limites.gauche(f.i, 12.) + 6.5;
        let lim_d = self.o.limites.droite(f.i, 12.) + 6.5;
        let pied = |x: f64, z: f64| [x, bas_de(f, self.o.terrain, x, z), z];
        let pylones = [
            pied(f.x - f.r[0] * lim_g, f.z - f.r[2] * lim_g),
            pied(f.x + f.r[0] * lim_d, f.z + f.r[2] * lim_d),
        ];
        let haut = f.y + 26.;
        let rot = [0., -f.a, 0.];
        let mut objets = Vec::new();
        for [x, y, z] in pylones {
            let h = haut - y + 2.;
            objets.push(
                Objet::neuf(
                    BOITE,
                    [x, y + h * 0.5 - 1., z],
                    [2.2, h, 2.2],
                    rot,
                    0.,
                    [0.42, 0.44, 0.46],
                )
                .solide("pylone-telepherique"),
            );
            objets.push(Objet::neuf(
                BOITE,
                [x, haut, z],
                [6.5, 0.9, 1.4],
                rot,
                0.,
                [0.45, 0.47, 0.5],
            ));
        }
        let portee = lim_g + lim_d + 2.;
        let dec = (lim_d - lim_g) * 0.5;
        let (cx, cz) = (f.x + f.r[0] * dec, f.z + f.r[2] * dec);
        for ecart in [-2.2, 2.2] {
            objets.push(Objet::neuf(
                BOITE,
                [cx + f.t[0] * ecart, haut - 0.2, cz + f.t[2] * ecart],
                [0.22, 0.22, portee],
                rot,
                0.,
                [0.18, 0.19, 0.21],
            ));
        }
        if !self.o.leger {
            const CABINE: Vecteur = [3.6, 3.2, 2.6];
            objets.push(Objet::neuf(
                BOITE,
                [
                    cx - f.r[0] * 4. + f.t[0] * 2.2,
                    haut - 4.2,
                    cz - f.r[2] * 4. + f.t[2] * 2.2,
                ],
                CABINE,
                rot,
                16.,
                [0.86, 0.12, 0.1],
            ));
            objets.push(Objet::neuf(
                BOITE,
                [
                    cx + f.r[0] * 6. - f.t[0] * 2.2,
                    haut - 4.8,
                    cz + f.r[2] * 6. - f.t[2] * 2.2,
                ],
                CABINE,
                rot,
                16.,
                [0.94, 0.76, 0.12],
            ));
        }
        self.deposer(objets, 6, cx, cz);
        self.marquer("Téléphérique des Aiguilles", "telepherique", [cx, haut, cz]);
    }

    /// Lande-Noire : pont-arche, église et lagon géothermal.
    pub(super) fn islande(&mut self) {
        if let Some(f) = self.passage(0.24, 0.012) {
            let modele = Modele {
                forme: PONT,
                haut: 16.,
                epais: 3.6,
                mat: 0.,
                couleur: [0.13, 0.14, 0.16],
            };
            let mut a = self.arche(&f, &modele, Some((9., [0.14, 0.15, 0.17])));
            a.objets.push(Objet::neuf(
                BOITE,
                [a.cx, a.sommet + 0.45, a.cz],
                [5.4, 0.95, a.portee + 5.],
                [0., -f.a, 0.],
                0.,
                [0.16, 0.17, 0.19],
            ));
            self.deposer_tout(a.objets, a.cx, a.cz);
            self.marquer(
                "Pont-Arche Noir de la Faille",
                "pont",
                [a.cx, a.sommet + 1.5, a.cz],
            );
        }
        if let Some(Site { x, z, f, .. }) = self.site(&site(0.55, 1., [38., 92.], 14.)) {
            let yb = self.bas_emprise(x, z, 8.) - 0.8;
            let rot = [0., -f.a, 0.];
            let toit = self.selon_neige([0.92, 0.94, 0.97], [0.1, 0.1, 0.12]);
            let objets = vec![
                Objet::neuf(
                    BOITE,
                    [x, yb + 4.2, z],
                    [9., 8.4, 15.],
                    rot,
                    7.,
                    [0.12, 0.12, 0.13],
                )
                .solide("kirkja"),
                Objet::neuf(CONE, [x, yb + 12.2, z], [11.5, 9.2, 16.5], rot, 7., toit),
                Objet::neuf(
                    CYLINDRE,
                    [x, yb + 18.8, z],
                    [1.4, 9.5, 1.4],
                    DROIT,
                    16.,
                    BLANC,
                ),
                Objet::neuf(BOITE, [x, yb + 22., z], [3.6, 0.5, 0.5], rot, 16., BLANC),
            ];
            self.deposer_tout(objets, x, z);
            self.marquer("Kirkja Nordique", "monument", [x, yb + 23., z]);
        }
        if let Some(Site { x, z, .. }) = self.site(&site(0.8, -1., [44., 105.], 22.)) {
            let yb = self.o.terrain.sol(x, z);
            let mut objets = vec![
                Objet::neuf(
                    CYLINDRE,
                    [x, yb + 0.25, z],
                    [28., 0.8, 22.],
                    [0., self.tour(), 0.],
                    5.,
                    [0.28, 0.82, 0.88],
                )
                .emission(0.45),
            ];
            let nombre = if self.o.leger { 4 } else { 7 };
            for k in 0..nombre {
                let angle = f64::from(k) / f64::from(nombre) * TAU + self.hasard.tirer() * 0.4;
                let recul = 11. + self.hasard.tirer() * 5.;
                let fx = x + self.m.cos(angle) * recul;
                let fz = z + self.m.sin(angle) * recul;
                let fy = self.o.terrain.sol(fx, fz);
                let forme = if k % 2 == 0 {
                    "bitume-lieu-fumerolle"
                } else {
                    "bitume-lieu-rocher-volcan"
                };
                let s = [(4.5, 3.), (2.8, 2.2), (4.5, 3.)]
                    .map(|(bas, plage)| bas + self.hasard.tirer() * plage);
                objets.push(Objet::neuf(
                    forme,
                    [fx, fy + 1.4, fz],
                    s,
                    [0., self.tour(), 0.],
                    9.,
                    [0.24, 0.25, 0.26],
                ));
            }
            self.deposer(objets, 5, x, z);
            self.marquer("Lagon Géothermal", "lagon", [x, yb + 2., z]);
        }
    }

    /// Roche-Fauve : pyramides, arche en grès et oasis.
    pub(super) fn desert(&mut self) {
        if let Some(site) = self.site(&site(0.18, 1., [68., 140.], 38.)) {
            self.pyramides(&site);
        }
        let modele = naturelle(18., 7.5, 9., [0.64, 0.34, 0.18]);
        self.arche_naturelle(0.5, &modele, "Grande Arche Naturelle en Grès");
        let Some(Site { x, z, .. }) = self.site(&site(0.76, -1., [46., 115.], 22.)) else {
            return;
        };
        let (m, terrain) = (self.m, self.o.terrain);
        let yb = terrain.sol(x, z);
        let mut objets = vec![
            Objet::neuf(
                CYLINDRE,
                [x, yb + 0.25, z],
                [24., 0.7, 19.],
                [0., self.tour(), 0.],
                5.,
                [0.16, 0.62, 0.68],
            )
            .emission(0.22),
        ];
        let dunes = if self.o.leger { 3 } else { 5 };
        for d in 0..dunes {
            let angle = f64::from(d) / f64::from(dunes) * TAU;
            let (dx, dz) = (x + m.cos(angle) * 18., z + m.sin(angle) * 15.);
            objets.push(Objet::neuf(
                "bitume-lieu-dune",
                [dx, terrain.sol(dx, dz) + 1.8, dz],
                [16., 4.8, 12.],
                [0., angle, 0.],
                8.,
                [0.8, 0.63, 0.38],
            ));
        }
        let palmiers = if self.o.leger { 4 } else { 6 };
        for p in 0..palmiers {
            let angle = f64::from(p) / f64::from(palmiers) * TAU + 0.3;
            let (px, pz) = (x + m.cos(angle) * 11., z + m.sin(angle) * 9.);
            let py = terrain.sol(px, pz);
            let h = 9. + self.hasard.tirer() * 3.5;
            objets.push(Objet::neuf(
                CYLINDRE,
                [px, py + h * 0.5, pz],
                [0.85, h, 0.85],
                [0., 0., 0.08],
                10.,
                [0.4, 0.27, 0.15],
            ));
            objets.push(Objet::neuf(
                "bitume-lieu-palme",
                [px, py + h + 0.8, pz],
                [7.5, 3.8, 7.5],
                [0., self.tour(), 0.],
                11.,
                [0.18, 0.44, 0.14],
            ));
        }
        self.deposer(objets, 7, x, z);
        self.marquer("Oasis du Désert", "oasis", [x, yb + 10., z]);
    }
    /// Grande pyramide, puis trois voisines là où la piste laisse la place.
    fn pyramides(&mut self, s: &Site) {
        let yb = self.bas_emprise(s.x, s.z, 26.) - 2.2;
        let mut objets = vec![
            Objet::neuf(
                "bitume-lieu-pyramide",
                [s.x, yb + 22., s.z],
                [64., 44., 64.],
                [0., 0.28, 0.],
                9.,
                [0.78, 0.61, 0.36],
            )
            .solide("pyramide"),
        ];
        // Le long de la route puis en travers ; les signes suivent l'original.
        let (t, r) = (s.f.t, s.f.r);
        let place = |along: f64, travers: f64| {
            [
                s.x + t[0] * along + r[0] * s.cote * travers,
                s.z + t[2] * along + r[2] * s.cote * travers,
            ]
        };
        let [x, z] = place(58., 18.);
        if self.libre(x, z, 24.) {
            let y = self.bas_emprise(x, z, 18.) - 1.8;
            objets.push(
                Objet::neuf(
                    "bitume-lieu-pyramide-degres",
                    [x, y + 15., z],
                    [44., 30., 44.],
                    [0., 0.42, 0.],
                    9.,
                    [0.72, 0.54, 0.31],
                )
                .solide("pyramide"),
            );
        }
        let [x, z] = place(-48., 12.);
        if self.libre(x, z, 18.) {
            let y = self.bas_emprise(x, z, 12.) - 1.5;
            objets.push(
                Objet::neuf(
                    "bitume-lieu-pyramide",
                    [x, y + 11., z],
                    [32., 22., 32.],
                    [0., 0.18, 0.],
                    9.,
                    [0.75, 0.58, 0.34],
                )
                .solide("pyramide"),
            );
        }
        let [x, z] = place(32., -12.);
        if self.libre(x, z, 6.) {
            let y = self.bas_emprise(x, z, 3.) - 1.;
            objets.push(
                Objet::neuf(
                    "bitume-lieu-obelisque",
                    [x, y + 14., z],
                    [4.4, 28., 4.4],
                    [0., 0.28, 0.],
                    9.,
                    [0.7, 0.52, 0.3],
                )
                .solide("obelisque"),
            );
        }
        self.deposer_tout(objets, s.x, s.z);
        self.marquer("Nécropole des Pyramides", "pyramides", [s.x, yb + 44., s.z]);
    }

    /// Brume-de-Jade : portail torii et pagode.
    pub(super) fn asie(&mut self) {
        const NOIR: Vecteur = [0.12, 0.12, 0.13];
        if let Some(f) = self.passage(0.28, 0.01) {
            let lim_g = self.o.limites.gauche(f.i, 12.) + 3.2;
            let lim_d = self.o.limites.droite(f.i, 12.) + 3.2;
            let dec = (lim_d - lim_g) * 0.5;
            let portee = lim_g + lim_d + 4.;
            let rot = [0., -f.a, 0.];
            let (cx, cz) = (f.x + f.r[0] * dec, f.z + f.r[2] * dec);
            let mut objets = Vec::new();
            for (sens, lim) in [(-1., lim_g), (1., lim_d)] {
                let px = f.x + f.r[0] * sens * (lim + 1.);
                let pz = f.z + f.r[2] * sens * (lim + 1.);
                let py = bas_de(&f, self.o.terrain, px, pz) - 1.2;
                let h = (f.y + 13.5) - py;
                objets.push(
                    Objet::neuf(
                        CYLINDRE,
                        [px, py + h * 0.5, pz],
                        [1.8, h, 1.8],
                        DROIT,
                        16.,
                        VERMILLON,
                    )
                    .solide("torii"),
                );
                objets.push(
                    Objet::neuf(
                        GALETS[0],
                        [px, py + 1.6, pz],
                        [3.6, 2.4, 3.6],
                        DROIT,
                        9.,
                        [0.26, 0.27, 0.28],
                    )
                    .solide("socle-torii"),
                );
            }
            // Deux linteaux, chapeau noir et tablette.
            for (y, s, mat, couleur) in [
                (11.4, [1.2, 0.95, portee + 2.4], 16., VERMILLON),
                (13.8, [1.8, 1.25, portee + 6.8], 16., VERMILLON),
                (14.65, [2.1, 0.55, portee + 7.2], 7., NOIR),
                (12.6, [1.1, 1.6, 2.2], 7., NOIR),
            ] {
                objets.push(Objet::neuf(BOITE, [cx, f.y + y, cz], s, rot, mat, couleur));
            }
            self.deposer_tout(objets, cx, cz);
            self.marquer(
                "Grand Portail Torii Vermillon",
                "torii",
                [cx, f.y + 15., cz],
            );
        }
        if let Some(Site { x, z, .. }) = self.site(&site(0.64, 1., [40., 96.], 16.)) {
            let yb = self.bas_emprise(x, z, 9.) - 1.;
            let etages = if self.o.leger { 3. } else { 4. };
            let mut objets = vec![
                Objet::neuf(
                    BOITE,
                    [x, yb + 1.2, z],
                    [14., 2.4, 14.],
                    DROIT,
                    9.,
                    [0.44, 0.46, 0.45],
                )
                .solide("pagode"),
            ];
            let mut e = 0.;
            while e < etages {
                let (y, l) = (yb + 2.4 + e * 5.6, 12. - e * 1.9);
                objets.push(
                    Objet::neuf(
                        BOITE,
                        [x, y + 2.2, z],
                        [l * 0.66, 4.4, l * 0.66],
                        DROIT,
                        16.,
                        [0.78, 0.15, 0.1],
                    )
                    .solide("pagode"),
                );
                objets.push(Objet::neuf(
                    "bitume-lieu-toit-pagode",
                    [x, y + 5.2, z],
                    [l * 1.18, 3.2, l * 1.18],
                    DROIT,
                    1.,
                    [0.16, 0.28, 0.25],
                ));
                e += 1.;
            }
            objets.push(
                Objet::neuf(
                    CYLINDRE,
                    [x, yb + 2.4 + etages * 5.6 + 2.8, z],
                    [0.7, 6.2, 0.7],
                    DROIT,
                    5.,
                    [0.94, 0.78, 0.24],
                )
                .emission(1.2),
            );
            self.deposer_tout(objets, x, z);
            self.marquer(
                "Pagode des Brumes",
                "pagode",
                [x, yb + etages * 5.6 + 8., z],
            );
        }
    }

    /// Cap-Séquoia : pont suspendu et arche du séquoia.
    pub(super) fn pacifique(&mut self) {
        if let Some(f) = self.passage(0.26, 0.006) {
            self.pont_suspendu(&f);
        }
        let modele = naturelle(17., 6.2, 10., [0.38, 0.19, 0.1]);
        self.arche_naturelle(0.66, &modele, "Arche du Séquoia Géant");
    }
    fn pont_suspendu(&mut self, f: &Cadre) {
        const HAUT: f64 = 30.;
        const ROUGE: Vecteur = [0.78, 0.22, 0.1];
        let lim_g = self.o.limites.gauche(f.i, 13.) + 3.6;
        let lim_d = self.o.limites.droite(f.i, 13.) + 3.6;
        let rives = [(-1., lim_g), (1., lim_d)];
        let dec = (lim_d - lim_g) * 0.5;
        let portee = lim_g + lim_d + 2.4;
        let rot = [0., -f.a, 0.];
        let mut objets = Vec::new();
        for along in [-34., 34.] {
            let (bx, bz) = (f.x + f.t[0] * along, f.z + f.t[2] * along);
            for (sens, lim) in rives {
                let px = bx + f.r[0] * sens * (lim + 1.4);
                let pz = bz + f.r[2] * sens * (lim + 1.4);
                let py = bas_de(f, self.o.terrain, px, pz) - 2.;
                let h = (f.y + HAUT) - py;
                objets.push(
                    Objet::neuf(
                        BOITE,
                        [px, py + h * 0.5, pz],
                        [2.8, h, 2.8],
                        rot,
                        16.,
                        ROUGE,
                    )
                    .solide("pylone-pont"),
                );
            }
            // Entretoises largement au-dessus du gabarit routier.
            for (y, epaisseur) in [(13.5, 1.5), (25.5, 1.6)] {
                objets.push(Objet::neuf(
                    BOITE,
                    [bx + f.r[0] * dec, f.y + y, bz + f.r[2] * dec],
                    [2., epaisseur, portee + 2.5],
                    rot,
                    16.,
                    ROUGE,
                ));
            }
        }
        // Câbles en chaînette et suspentes, hors des limites de la piste.
        let segments = if self.o.leger { 6 } else { 10 };
        for (sens, lim) in rives {
            let rive = |u: f64| {
                [
                    f.x + f.t[0] * u * 34. + f.r[0] * sens * (lim + 1.4),
                    f.z + f.t[2] * u * 34. + f.r[2] * sens * (lim + 1.4),
                ]
            };
            for k in 0..segments {
                let u = |k: i32| -1. + 2. * f64::from(k) / f64::from(segments);
                let (u0, u1) = (u(k), u(k + 1));
                let y0 = f.y + 16. + 13. * u0 * u0;
                let y1 = f.y + 16. + 13. * u1 * u1;
                let [sx, sz] = rive((u0 + u1) * 0.5);
                let corde = [f.t[0] * (u1 - u0) * 34., y1 - y0, f.t[2] * (u1 - u0) * 34.];
                objets.push(Objet::neuf(
                    BOITE,
                    [sx, (y0 + y1) * 0.5, sz],
                    [self.m.norme(corde) + 0.35, 0.48, 0.48],
                    inclinaison(self.m, corde),
                    16.,
                    [0.74, 0.2, 0.09],
                ));
                if !self.o.leger && k > 0 {
                    let h = y0 - (f.y + 0.4);
                    let [vx, vz] = rive(u0);
                    objets.push(Objet::neuf(
                        BOITE,
                        [vx, f.y + 0.4 + h * 0.5, vz],
                        [0.22, h, 0.22],
                        rot,
                        0.,
                        [0.68, 0.22, 0.11],
                    ));
                }
            }
        }
        let (cx, cz) = (f.x + f.r[0] * dec, f.z + f.r[2] * dec);
        self.deposer(objets, 14, cx, cz);
        self.marquer(
            "Grand Pont Suspendu Vermillon",
            "pont-suspendu",
            [cx, f.y + HAUT, cz],
        );
    }

    /// Baïkal : chapelle, phare-jetée et portique.
    pub(super) fn baikal(&mut self) {
        let eau = self.o.terrain.niveau_eau().unwrap_or(-8.);
        let chapelle = Recherche {
            eau: Some(eau + 2.),
            ..site(0.3, 1., [36., 90.], 14.)
        };
        if let Some(Site { x, z, f, .. }) = self.site(&chapelle) {
            let yb = self.bas_emprise(x, z, 8.) - 1.;
            let rot = [0., -f.a, 0.];
            let toit = self.selon_neige([0.92, 0.94, 0.97], [0.18, 0.32, 0.28]);
            let mut objets = vec![
                Objet::neuf(
                    BOITE,
                    [x, yb + 1.2, z],
                    [11.5, 2.4, 15.5],
                    rot,
                    9.,
                    [0.44, 0.45, 0.46],
                )
                .solide("chapelle"),
                Objet::neuf(
                    BOITE,
                    [x, yb + 5.8, z],
                    [9.5, 7.6, 13.5],
                    rot,
                    10.,
                    [0.42, 0.26, 0.14],
                )
                .solide("chapelle"),
                Objet::neuf(CONE, [x, yb + 11.4, z], [11., 4.2, 15.], rot, 1., toit),
            ];
            // Trois bulbes sur leurs tambours.
            for (d, h, s) in [(0., 16.5, 4.4), (-4.2, 14.5, 3.1), (4.2, 14.5, 3.1)] {
                let (bx, bz) = (x + f.r[0] * d, z + f.r[2] * d);
                objets.push(Objet::neuf(
                    CYLINDRE,
                    [bx, yb + h - 2.6, bz],
                    [s * 0.58, 3.2, s * 0.58],
                    DROIT,
                    16.,
                    [0.92, 0.92, 0.9],
                ));
                objets.push(
                    Objet::neuf(
                        "bitume-lieu-bulbe",
                        [bx, yb + h, bz],
                        [s, s * 1.25, s],
                        DROIT,
                        5.,
                        [0.92, 0.72, 0.18],
                    )
                    .emission(0.32),
                );
            }
            self.deposer_tout(objets, x, z);
            self.marquer(
                "Chapelle Sibérienne aux Bulbes Dorés",
                "chapelle",
                [x, yb + 19., z],
            );
        }
        if let Some(Site { x, z, f, .. }) = self.site_eau(0.62, eau, 18.) {
            let (tx, tz) = (x + f.t[0] * 8., z + f.t[2] * 8.);
            let objets = vec![
                Objet::neuf(
                    BOITE,
                    [x, eau + 0.9, z],
                    [22., 1.2, 3.6],
                    [0., -f.a, 0.],
                    10.,
                    [0.38, 0.26, 0.15],
                ),
                Objet::neuf(
                    CYLINDRE,
                    [tx, eau + 6.5, tz],
                    [3.6, 12., 3.6],
                    DROIT,
                    16.,
                    BLANC,
                )
                .solide("phare-lac"),
                Objet::neuf(
                    CYLINDRE,
                    [tx, eau + 7.2, tz],
                    [3.8, 2.8, 3.8],
                    DROIT,
                    16.,
                    [0.14, 0.32, 0.68],
                ),
                Objet::neuf(
                    CYLINDRE,
                    [tx, eau + 13.4, tz],
                    [2.6, 2.4, 2.6],
                    DROIT,
                    5.,
                    [1., 0.9, 0.44],
                )
                .emission(2.),
            ];
            self.deposer_tout(objets, x, z);
            self.marquer("Phare-Jetée du Lac Baïkal", "phare", [tx, eau + 15., tz]);
        }
        if let Some(f) = self.passage(0.82, 0.012) {
            let lim_g = self.o.limites.gauche(f.i, 12.) + 3.;
            let lim_d = self.o.limites.droite(f.i, 12.) + 3.;
            let dec = (lim_d - lim_g) * 0.5;
            let portee = lim_g + lim_d + 3.6;
            let rot = [0., -f.a, 0.];
            let (cx, cz) = (f.x + f.r[0] * dec, f.z + f.r[2] * dec);
            let mut objets = Vec::new();
            for (sens, lim) in [(-1., lim_g), (1., lim_d)] {
                let px = f.x + f.r[0] * sens * (lim + 1.);
                let pz = f.z + f.r[2] * sens * (lim + 1.);
                let py = bas_de(&f, self.o.terrain, px, pz) - 1.;
                let h = (f.y + 12.2) - py;
                objets.push(
                    Objet::neuf(
                        CYLINDRE,
                        [px, py + h * 0.5, pz],
                        [1.6, h, 1.6],
                        DROIT,
                        10.,
                        [0.38, 0.24, 0.13],
                    )
                    .solide("portique-bois"),
                );
            }
            objets.push(Objet::neuf(
                BOITE,
                [cx, f.y + 12.2, cz],
                [2.2, 1.3, portee + 3.2],
                rot,
                10.,
                [0.36, 0.22, 0.12],
            ));
            objets.push(Objet::neuf(
                CONE,
                [cx, f.y + 14., cz],
                [3.6, 2.6, portee + 4.4],
                rot,
                1.,
                self.selon_neige([0.92, 0.94, 0.97], [0.18, 0.26, 0.22]),
            ));
            self.deposer_tout(objets, cx, cz);
            self.marquer(
                "Portique Sibérien en Rondins",
                "portique",
                [cx, f.y + 15., cz],
            );
        }
    }
}
