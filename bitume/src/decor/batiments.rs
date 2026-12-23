//! Garages, maisons, postes de commissaires et marquage de la voie de service, traduits de `src/batiments.js`.
//!
//! Chaque bâtiment tire ses variations de sa position et de sa graine.
use super::calcul::{PI, Vecteur, entier32, fraction, moins, teinte_bornee};
use super::{Lointain, Objet, Solide};
use crate::circuit::{Maths, Parcours, arrondi, max, min};

const ACIER: Vecteur = [0.34, 0.38, 0.40];
const VITRE: Vecteur = [0.12, 0.23, 0.27];
const NOIR: Vecteur = [0.075, 0.08, 0.085];
/// Muret des stands : recul depuis le bord de la chaussée, épaisseur du mur et de sa lisse.
const MURET_RECUL: f64 = 6.2;
const MURET_EPAISSEUR: f64 = 0.5;
const MURET_LISSE: f64 = 0.54;

/// Pied d'un bâtiment : position, altitude du sol, cap et graine.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Site {
    pub x: f64,
    pub z: f64,
    pub sol: f64,
    pub a: f64,
    pub graine: u32,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Stands {
    pub site: Site,
    /// Demi-largeur de la chaussée.
    pub demi_route: f64,
    pub longueur: f64,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Maison<'a> {
    pub site: Site,
    pub l: f64,
    pub w: f64,
    pub h: f64,
    pub theme: &'a str,
    /// Altitude du point le plus bas sous le perron.
    pub bas: Option<f64>,
    pub enduit: Option<Vecteur>,
    /// Poste de commissaires.
    pub cabane: bool,
    /// Variante d'une maison du hameau sibérien, dont le corps est déjà bâti.
    pub baikal: Option<usize>,
}
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Options {
    pub detail: bool,
    pub neige: bool,
    /// Acier, verre et béton vieillis volume par volume.
    pub patine: bool,
}
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Batiment {
    pub objets: Vec<Objet>,
    pub loin: Vec<Lointain>,
}

/// Contact d'un volume : son genre d'obstacle et sa présence au loin.
type Role = (Option<&'static str>, bool);
const DETAIL: Role = (None, false);
const DISTANT: Role = (None, true);
const MUR: Role = (Some("batiment"), true);

struct Chantier {
    m: Maths,
    site: Site,
    genre: &'static str,
    cos: f64,
    sin: f64,
    graine: u32,
    bati: Batiment,
}
impl Chantier {
    fn neuf(m: Maths, mut site: Site, genre: &'static str) -> Self {
        let case = |v: f64| entier32(arrondi(v * 4.));
        // `a || 0` : un cap absent ou de −0 vaut 0.
        if site.a.is_nan() || site.a == 0. {
            site.a = 0.;
        }
        Self {
            m,
            site,
            genre,
            cos: m.cos(site.a),
            sin: m.sin(site.a),
            graine: site.graine
                ^ case(site.x).wrapping_mul(374_761_393)
                ^ case(site.z).wrapping_mul(668_265_263),
            bati: Batiment::default(),
        }
    }
    fn hasard(&self, i: f64) -> f64 {
        let n = self.graine ^ entier32(i + 1.).wrapping_mul(1_274_126_177);
        let n = (n ^ (n >> 16)).wrapping_mul(0x045d_9f3b);
        let n = (n ^ (n >> 16)).wrapping_mul(0x045d_9f3b);
        fraction(n ^ (n >> 16))
    }
    fn point(&self, [x, y, z]: Vecteur) -> Vecteur {
        let s = &self.site;
        [
            s.x + self.cos * x - self.sin * z,
            s.sol + y,
            s.z + self.sin * x + self.cos * z,
        ]
    }
    /// Variation propre à chaque composante de la couleur.
    fn teinte(&self, c: Vecteur, i: f64) -> Vecteur {
        teinte_bornee(c, |k| 1. + (self.hasard(i + k as f64) - 0.5) * 0.18)
    }
    fn deposer(&mut self, o: Objet, distant: bool) {
        if distant {
            self.bati.loin.push(Lointain::Meme(self.bati.objets.len()));
        }
        self.bati.objets.push(o);
    }
    #[allow(clippy::too_many_arguments)]
    fn tourne(
        &mut self,
        forme: &'static str,
        p: Vecteur,
        s: Vecteur,
        couleur: Vecteur,
        mat: f64,
        partie: &'static str,
        (solide, distant): Role,
        r: Vecteur,
    ) {
        let mut o = Objet::neuf(forme, self.point(p), s, r, mat, couleur);
        o.architecture = Some(self.genre);
        o.partie = Some(partie);
        // Une boîte suffit au contact ; les autres formes gardent leur maillage.
        if forme == "box" {
            o.collision = solide;
        } else {
            o.solide = solide.map(Solide::obstacle);
        }
        self.deposer(o, distant);
    }
    #[allow(clippy::too_many_arguments)]
    fn objet(
        &mut self,
        forme: &'static str,
        p: Vecteur,
        s: Vecteur,
        couleur: Vecteur,
        mat: f64,
        partie: &'static str,
        role: Role,
    ) {
        let droit = [0., -self.site.a, 0.];
        self.tourne(forme, p, s, couleur, mat, partie, role, droit);
    }
    fn boite(
        &mut self,
        p: Vecteur,
        s: Vecteur,
        couleur: Vecteur,
        mat: f64,
        partie: &'static str,
        role: Role,
    ) {
        self.objet("box", p, s, couleur, mat, partie, role);
    }
    fn biseau(
        &mut self,
        p: Vecteur,
        s: Vecteur,
        couleur: Vecteur,
        mat: f64,
        partie: &'static str,
        role: Role,
    ) {
        self.objet("bevel", p, s, couleur, mat, partie, role);
    }
    fn tube(
        &mut self,
        [p, q]: [Vecteur; 2],
        diametre: f64,
        couleur: Vecteur,
        mat: f64,
        partie: &'static str,
        (collision, distant): Role,
    ) {
        let (u, v) = (self.point(p), self.point(q));
        let [dx, dy, dz] = moins(v, u);
        let l = self.m.norme([dx, dy, dz]);
        let r = [
            self.m.acos(max(-1., min(1., dy / l))),
            self.m.atan2(dx, dz),
            0.,
        ];
        let o = Objet {
            architecture: Some(self.genre),
            partie: Some(partie),
            collision,
            ..Objet::neuf(
                "cylinder",
                std::array::from_fn(|k| (u[k] + v[k]) / 2.),
                [diametre, l, diametre],
                r,
                mat,
                couleur,
            )
        };
        self.deposer(o, distant);
    }
    /// Six pans suivent une courbe douce, avec les mêmes rotations pour les collisions.
    fn auvent(&mut self, [x, y, z]: Vecteur, l: f64, profondeur: f64, couleur: Vecteur) {
        let m = self.m;
        for j in 0..6 {
            let bord = |j: f64| {
                let u = j / 6. - 0.5;
                (u * profondeur, 0.34 * m.cos(u * PI))
            };
            let ((z0, y0), (z1, y1)) = (bord(f64::from(j)), bord(f64::from(j + 1)));
            self.tourne(
                "box",
                [x, y + (y0 + y1) / 2., z + (z0 + z1) / 2.],
                [l, 0.09, m.hypot(z1 - z0, y1 - y0) + 0.025],
                couleur,
                24.,
                "auvent",
                (Some("toit"), true),
                [-m.atan2(y1 - y0, z1 - z0), -self.site.a, 0.],
            );
        }
        let rive = z - profondeur / 2.;
        self.tube(
            [[x - l / 2., y, rive], [x + l / 2., y, rive]],
            0.11,
            ACIER,
            0.,
            "cheneau",
            DISTANT,
        );
    }
    /// Chiffre à sept segments.
    fn numero(&mut self, n: usize, [x, y, z]: Vecteur, taille: f64) {
        const CHIFFRES: [&str; 10] = [
            "abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg",
        ];
        for segment in CHIFFRES[n % 10].bytes() {
            let [dx, dy, w, h] = match segment {
                b'a' => [0., 0.45, 1., 0.14],
                b'b' => [0.43, 0.23, 0.14, 0.45],
                b'c' => [0.43, -0.23, 0.14, 0.45],
                b'd' => [0., -0.45, 1., 0.14],
                b'e' => [-0.43, -0.23, 0.14, 0.45],
                b'f' => [-0.43, 0.23, 0.14, 0.45],
                _ => [0., 0., 1., 0.14],
            };
            self.biseau(
                [x + dx * taille, y + dy * taille, z],
                [w * taille, h * taille, 0.045],
                [0.94, 0.91, 0.78],
                16.,
                "numero",
                DETAIL,
            );
        }
    }
    fn fenetre(&mut self, [x, y, z]: Vecteur, [l, h]: [f64; 2], cadre: Vecteur, volets: bool) {
        self.biseau(
            [x, y, z],
            [l + 0.22, h + 0.24, 0.16],
            cadre,
            10.,
            "cadre-fenetre",
            DETAIL,
        );
        self.boite(
            [x, y, z - 0.10],
            [l, h, 0.045],
            VITRE,
            7.,
            "vitrage",
            DETAIL,
        );
        let croisee = [x, y, z - 0.13];
        self.boite(croisee, [0.065, h, 0.06], cadre, 10., "meneau", DETAIL);
        self.boite(croisee, [l, 0.065, 0.06], cadre, 10., "traverse", DETAIL);
        self.biseau(
            [x, y - h / 2. - 0.16, z - 0.13],
            [l + 0.38, 0.14, 0.32],
            cadre,
            3.,
            "appui",
            DETAIL,
        );
        if !volets {
            return;
        }
        for cote in [-1., 1.] {
            let tirage = self.hasard(arrondi(x * 41.) + cote + 81.);
            let ouverture = (0.12 + tirage * 0.35) * cote;
            self.tourne(
                "bevel",
                [x + cote * (l * 0.66 + 0.12), y, z - 0.08],
                [l * 0.31, h + 0.12, 0.11],
                cadre,
                10.,
                "volet",
                DETAIL,
                [0., -self.site.a + ouverture, 0.],
            );
        }
    }
    fn finir(mut self, patine: bool) -> Batiment {
        let mut objets = std::mem::take(&mut self.bati.objets);
        if patine {
            for o in &mut objets {
                let c = o.couleur;
                // Les couleurs vives sont épargnées.
                if max(max(c[0], c[1]), c[2]) - min(min(c[0], c[1]), c[2]) > 0.14 {
                    continue;
                }
                let f = 0.84 + 0.24 * self.hasard(arrondi(o.p[0] * 7. + o.p[2] * 13.));
                o.couleur = [c[0] * f, c[1] * f * 0.995, c[2] * f * 0.96];
            }
        }
        Batiment {
            objets,
            loin: self.bati.loin,
        }
    }
}

/// Bâtiment des stands : six boxes, étage vitré et muret.
pub fn stands(m: Maths, plan: &Stands, options: &Options) -> Batiment {
    const BOXES: usize = 6;
    const BETON: Vecteur = [0.57, 0.58, 0.56];
    let mut t = Chantier::neuf(m, plan.site, "stands");
    let l = if plan.longueur == 0. || plan.longueur.is_nan() {
        60.
    } else {
        plan.longueur
    };
    let w = plan.demi_route;
    let front = w + 13.;
    let fond = front + 12.;
    let pas = l / BOXES as f64;
    let mur = t.teinte([0.82, 0.80, 0.73], 3.);
    // Parois, planchers et séparations : une baie ouverte est vraiment creuse.
    t.boite(
        [0., 4., fond - 0.18],
        [l, 8., 0.36],
        mur,
        13.2,
        "mur-arriere",
        MUR,
    );
    for cote in [-1., 1.] {
        t.boite(
            [cote * (l / 2. - 0.20), 4., front + 6.],
            [0.4, 8., 12.],
            mur,
            13.2,
            "mur-lateral",
            MUR,
        );
    }
    let toit = (Some("toit"), true);
    for (y, z, s, couleur, mat, partie, role) in [
        (0.11, front + 6., [l, 0.22, 12.], BETON, 3., "dalle", MUR),
        (
            4.35,
            front + 6.,
            [l, 0.26, 12.],
            BETON,
            3.,
            "plancher-etage",
            MUR,
        ),
        (
            8.12,
            front + 6.,
            [l + 1., 0.24, 13.],
            ACIER,
            24.,
            "toiture",
            toit,
        ),
        (
            4.85,
            front - 0.04,
            [l, 0.72, 0.30],
            mur,
            13.2,
            "allege",
            MUR,
        ),
        (
            7.78,
            front - 0.04,
            [l, 0.40, 0.30],
            mur,
            13.2,
            "corniche",
            MUR,
        ),
    ] {
        t.boite([0., y, z], s, couleur, mat, partie, role);
    }
    for j in 0..=BOXES {
        let x = -l / 2. + j as f64 * pas;
        if j > 0 && j < BOXES {
            t.boite(
                [x, 2.1, front + 6.],
                [0.22, 4.2, 11.65],
                BETON,
                3.,
                "separation",
                MUR,
            );
        }
        t.biseau(
            [x, 2.1, front],
            [0.52, 4.2, 0.48],
            BETON,
            3.,
            "pilastre",
            MUR,
        );
        t.boite(
            [x, 6.35, front - 0.02],
            [0.25, 2.55, 0.38],
            mur,
            3.,
            "pilier-etage",
            MUR,
        );
        t.tube(
            [[x, 0.08, front - 2.1], [x, 3.69, front - 2.1]],
            0.16,
            ACIER,
            0.,
            "poteau-auvent",
            (Some("pilier"), true),
        );
        t.tube(
            [[x, 3.68, front - 2.1], [x, 4.06, front + 0.3]],
            0.09,
            ACIER,
            0.,
            "console-auvent",
            DETAIL,
        );
    }
    for j in 0..BOXES {
        t.garage(
            j,
            -l / 2. + (j as f64 + 0.5) * pas,
            pas,
            front,
            fond,
            options.detail,
        );
    }
    // Chéneaux et descentes arrondis, ventilation décentrée.
    for z in [front - 0.38, fond + 0.38] {
        t.tube(
            [[-l / 2., 8.08, z], [l / 2., 8.08, z]],
            0.16,
            ACIER,
            0.,
            "cheneau",
            DISTANT,
        );
    }
    for x in [-l / 2. + 0.4, l / 2. - 0.4] {
        t.tube(
            [[x, 0.3, front + 0.2], [x, 7.94, front + 0.2]],
            0.13,
            ACIER,
            0.,
            "descente",
            DISTANT,
        );
    }
    for k in 0..3 {
        let k = f64::from(k);
        let x = -l * 0.3 + t.hasard(k + 170.) * l * 0.6;
        let z = front + 3. + t.hasard(k + 177.) * 5.;
        t.biseau(
            [x, 8.58, z],
            [1.4, 0.65, 1.15],
            ACIER,
            24.,
            "extracteur",
            DISTANT,
        );
        t.tube(
            [[x, 8.7, z], [x, 9.03, z]],
            0.55,
            ACIER,
            0.,
            "ventilation",
            DISTANT,
        );
    }
    let muret = (Some("muret"), true);
    t.boite(
        [0., 0.55, w + MURET_RECUL],
        [l + 30., 1.1, MURET_EPAISSEUR],
        [0.82, 0.82, 0.8],
        3.,
        "muret",
        muret,
    );
    t.boite(
        [0., 1.2, w + MURET_RECUL],
        [l + 30., 0.2, MURET_LISSE],
        [0.86, 0.12, 0.08],
        16.,
        "lisse-muret",
        muret,
    );
    t.finir(options.patine)
}
impl Chantier {
    /// Façade et mobilier d'un box centré en `x`.
    fn garage(&mut self, rang: usize, x: f64, pas: f64, front: f64, fond: f64, detail: bool) {
        const EQUIPES: [Vecteur; 4] = [
            [0.66, 0.12, 0.08],
            [0.14, 0.32, 0.46],
            [0.25, 0.40, 0.23],
            [0.63, 0.46, 0.12],
        ];
        let j = rang as f64;
        let equipe = EQUIPES[(self.hasard(j + 21.) * 4.) as usize % 4];
        let couleur = self.teinte(equipe, j + 32.);
        let ouvert = self.hasard(j + 51.) > 0.28;
        self.boite(
            [x, 6.35, front - 0.025],
            [pas - 0.4, 2.4, 0.18],
            VITRE,
            7.,
            "baie-etage",
            MUR,
        );
        for dx in [-pas * 0.25, 0., pas * 0.25] {
            self.boite(
                [x + dx, 6.35, front - 0.15],
                [0.09, 2.4, 0.10],
                ACIER,
                0.,
                "meneau",
                DETAIL,
            );
        }
        self.boite(
            [x, 6.35, front - 0.15],
            [pas - 0.4, 0.09, 0.10],
            ACIER,
            0.,
            "traverse",
            DETAIL,
        );
        let toile = self.teinte([0.75, 0.76, 0.72], j + 80.);
        self.auvent([x, 3.7, front - 1.], pas - 0.08, 2.8, toile);
        self.boite(
            [x, 4.05, front - 0.14],
            [pas - 0.48, 0.43, 0.20],
            couleur,
            24.,
            "enseigne",
            DISTANT,
        );
        // Un rideau relevé laisse douze mètres de profondeur.
        let (hauteur, y, lames) = if ouvert {
            (0.58, 3.5, 2)
        } else {
            (3.35, 1.78, 8)
        };
        let rideau = self.teinte([0.35, 0.38, 0.39], j + 11.);
        self.boite(
            [x, y, front - 0.06],
            [pas - 0.75, hauteur, 0.13],
            rideau,
            24.,
            "rideau",
            MUR,
        );
        self.tube(
            [
                [x - pas * 0.44, 3.84, front + 0.05],
                [x + pas * 0.44, 3.84, front + 0.05],
            ],
            0.25,
            ACIER,
            0.,
            "tambour",
            DETAIL,
        );
        if !detail {
            return;
        }
        self.numero(rang + 1, [x, 4.07, front - 0.27], 0.29);
        for k in 0..lames {
            let h = y - hauteur / 2. + 0.12 + f64::from(k) * (hauteur - 0.2) / f64::from(lames);
            self.boite(
                [x, h, front - 0.135],
                [pas - 0.9, 0.025, 0.026],
                [0.17, 0.19, 0.20],
                0.,
                "lame-rideau",
                DETAIL,
            );
        }
        if !ouvert {
            return;
        }
        let mx = x + (self.hasard(j + 121.) - 0.5) * 2.;
        let mz = fond - 2.1;
        self.biseau(
            [mx, 0.59, mz],
            [2.15, 1.12, 0.72],
            couleur,
            24.,
            "servante",
            DETAIL,
        );
        for k in 0..3 {
            self.boite(
                [mx, 0.37 + f64::from(k) * 0.26, mz - 0.38],
                [1.82, 0.035, 0.05],
                ACIER,
                0.,
                "tiroir",
                DETAIL,
            );
        }
        for cote in [-1., 1.] {
            let u = mx + cote * 0.8;
            self.tube(
                [[u, 0.16, mz - 0.3], [u, 0.16, mz + 0.3]],
                0.23,
                NOIR,
                7.,
                "roulettes",
                DETAIL,
            );
        }
        for k in 0..2 + (self.hasard(j + 131.) * 3.) as u32 {
            self.objet(
                "ring",
                [x - pas * 0.33, 0.26 + f64::from(k) * 0.25, front + 2.4],
                [0.84, 1.6, 0.84],
                NOIR,
                7.,
                "pneus",
                DETAIL,
            );
        }
        self.objet(
            "cylinder",
            [x + pas * 0.29, 0.6, front + 3.2],
            [0.6, 1.2, 0.6],
            couleur,
            24.,
            "bidon",
            DETAIL,
        );
        self.biseau(
            [x + pas * 0.18, 0.10, front + 1.1],
            [1.8, 0.12, 2.6],
            [0.18, 0.21, 0.22],
            7.,
            "tapis",
            DETAIL,
        );
        self.boite(
            [x, 3.58, front + 0.6],
            [2.7, 0.08, 0.18],
            [0.83, 0.85, 0.72],
            16.,
            "reglette",
            DETAIL,
        );
    }
}

/// Détails et volumes ajoutés autour du corps d'une maison ou d'un poste de commissaires.
pub fn maison(m: Maths, plan: &Maison, options: &Options) -> Batiment {
    const PIERRE: Vecteur = [0.44, 0.43, 0.38];
    const CHAPEAU: Vecteur = [0.29, 0.30, 0.29];
    let &Maison {
        site,
        l,
        w,
        h,
        theme,
        cabane,
        baikal,
        ..
    } = plan;
    let genre = if cabane { "commissaires" } else { "maison" };
    let mut t = Chantier::neuf(m, site, genre);
    let montagnard = matches!(theme, "montagne" | "baikal");
    let bois = t.teinte(
        if montagnard {
            [0.38, 0.25, 0.16]
        } else {
            [0.58, 0.65, 0.58]
        },
        14.,
    );
    if !cabane {
        t.pignons(plan);
    }
    for cote in [-1., 1.] {
        let z = cote * (w * 0.5 + 0.19);
        t.tube(
            [
                [-l * 0.5 - 0.25, h + 0.02, z],
                [l * 0.5 + 0.25, h + 0.02, z],
            ],
            0.12,
            ACIER,
            0.,
            "cheneau",
            DISTANT,
        );
        if options.detail {
            let x = l * 0.5 - 0.15;
            t.tube(
                [[x, 0.15, z], [x, h, z]],
                0.09,
                ACIER,
                0.,
                "descente",
                DETAIL,
            );
        }
    }
    if baikal.is_some() {
        t.biseau(
            [-l * 0.22, 6.45, 0.],
            [0.85, 0.14, 0.95],
            CHAPEAU,
            3.,
            "chapeau-cheminee",
            DISTANT,
        );
    } else if !cabane {
        let x = l * (0.12 + t.hasard(31.) * 0.22);
        let z = (t.hasard(32.) - 0.5) * w * 0.45;
        t.biseau(
            [x, h + w * 0.16 + 0.65, z],
            [0.55, 1.45, 0.7],
            [0.39, 0.35, 0.29],
            3.,
            "cheminee",
            MUR,
        );
        t.biseau(
            [x, h + w * 0.16 + 1.42, z],
            [0.78, 0.14, 0.90],
            CHAPEAU,
            3.,
            "chapeau-cheminee",
            DISTANT,
        );
    }
    let porte = if cabane {
        l * 0.3
    } else {
        (t.hasard(48.) - 0.5) * l * 0.26
    };
    if options.detail {
        if baikal.is_none() {
            let (places, taille) = if cabane {
                (&[-l * 0.22][..], [0.7, 0.8])
            } else {
                (&[-l * 0.29, l * 0.28][..], [1.35, 1.5])
            };
            for &x in places {
                t.fenetre([x, h * 0.57, -w / 2. - 0.07], taille, bois, !cabane);
            }
        }
        let large = if cabane { 0.65 } else { 1.05 };
        let haut = min(2.2, h * 0.86);
        t.biseau(
            [porte, haut / 2., -w / 2. - 0.065],
            [large + 0.2, haut + 0.18, 0.13],
            bois,
            10.,
            "encadrement-porte",
            DETAIL,
        );
        t.biseau(
            [porte, haut / 2., -w / 2. - 0.15],
            [large, haut, 0.075],
            [0.19, 0.17, 0.13],
            10.,
            "porte",
            DETAIL,
        );
        let poignee = |h: f64| [porte + large * 0.3, haut * h, -w / 2. - 0.21];
        t.tube(
            [poignee(0.48), poignee(0.59)],
            0.045,
            [0.54, 0.47, 0.28],
            0.,
            "poignee",
            DETAIL,
        );
    }
    // Les volumes physiques ne dépendent jamais du palier de détail.
    if !cabane {
        let mur = (Some("batiment"), false);
        let profondeur = 1.55 + t.hasard(52.) * 0.35;
        let bas = plan
            .bas
            .filter(|b| b.is_finite())
            .map_or(-0.24, |b| min(-0.24, b - site.sol));
        t.biseau(
            [porte, (bas + 0.18) / 2., -w / 2. - 0.34],
            [2.4, 0.18 - bas, 0.72],
            PIERRE,
            3.,
            "perron",
            mur,
        );
        let marches = max(1., min(8., ((0.18 - bas) / 0.28).ceil()));
        for k in 0..marches as u32 {
            let k = f64::from(k);
            let haut = bas + (k + 1.) * (0.18 - bas) / marches;
            t.boite(
                [
                    porte,
                    (bas + haut) / 2.,
                    -w / 2. - 0.68 - (marches - 1. - k + 0.5) * 0.32,
                ],
                [2.15, haut - bas, 0.33],
                PIERRE,
                3.,
                "marche",
                mur,
            );
        }
        for cote in [-1., 1.] {
            let x = porte + cote * 1.02;
            let z = -w / 2. - 1.35;
            t.tube(
                [[x, bas, z], [x, 2.5, z]],
                0.14,
                bois,
                10.,
                "poteau-porche",
                (Some("pilier"), false),
            );
        }
        let toile = if options.neige {
            [0.84, 0.87, 0.89]
        } else {
            bois
        };
        t.auvent([porte, 2.48, -w / 2. - 0.65], 2.6, profondeur, toile);
    }
    t.finir(options.patine)
}
impl Chantier {
    /// Pignons triangulaires sous les deux pans du toit.
    fn pignons(&mut self, plan: &Maison) {
        const RONDINS: [Vecteur; 3] = [[0.36, 0.24, 0.15], [0.46, 0.31, 0.18], [0.32, 0.30, 0.23]];
        let &Maison { l, w, h, .. } = plan;
        let pente = self.m.tan(0.53);
        let (base, montee, teinte, mat) = match plan.baikal {
            Some(v) => (0.02 + 0.55 * pente, w * 0.5 * pente, RONDINS[v % 3], 10.),
            None => {
                let enduit = plan.enduit.unwrap_or([0.8, 0.75, 0.66]);
                (0., w * 0.27, enduit, 13.2)
            }
        };
        if base != 0. {
            self.boite(
                [0., h + base / 2., 0.],
                [l - 0.06, base, w],
                teinte,
                10.,
                "haut-mur",
                MUR,
            );
        }
        for cote in [-1., 1.] {
            self.tourne(
                "wedge",
                [0., h + base + montee / 2., cote * w * 0.25],
                [w * 0.5, montee, l - 0.06],
                teinte,
                mat,
                "pignon",
                MUR,
                [0., -self.site.a - cote * PI / 2., 0.],
            );
        }
    }
}

/// Marquage de la voie de service et panneau de limitation.
pub fn voie_service(c: &Parcours) -> Batiment {
    let Some(s) = &c.stands else {
        return Batiment::default();
    };
    let m = c.maths;
    let mut bati = Batiment::default();
    let mut marque = |a: f64, d: f64, longueur: f64, largeur: f64, partie: &'static str| {
        let q = c.echantillon(a);
        bati.loin.push(Lointain::Meme(bati.objets.len()));
        bati.objets.push(Objet {
            architecture: Some("voie-service"),
            partie: Some(partie),
            ..Objet::neuf(
                "box",
                [
                    q.x - m.sin(q.cap) * d,
                    q.y - d * m.sin(q.devers) + 0.018,
                    q.z + m.cos(q.cap) * d,
                ],
                [longueur, 0.018, largeur],
                [q.devers, -q.cap, 0.],
                16.,
                [0.95, 0.75, 0.20],
            )
        });
    };
    let mut a = s.debut + 2.;
    while a < s.fin - 3. {
        marque(a, s.d - s.demi + 0.14, 3., 0.12, "ligne-voie");
        a += 8.;
    }
    for a in [s.garage0, s.garage1] {
        marque(a, s.d, 0.15, 2. * s.demi - 0.34, "limite-service");
    }
    let mut a = s.garage0 + 4.;
    while a < s.garage1 - 3. {
        marque(a, s.d, 0.16, min(1.9, s.demi * 1.4), "arret");
        marque(a - 1.2, s.d - s.demi + 0.34, 2.3, 0.12, "guide-arret");
        marque(a - 1.2, s.d + s.demi - 0.34, 2.3, 0.12, "guide-arret");
        a += 12.;
    }
    // Le panneau prévient avant l'entrée, en entier derrière la face extérieure du muret.
    const PANNEAU: f64 = 1.3;
    let q = c.echantillon(s.debut - 8.);
    let w = c.largeur / 2.;
    let recul = max(w, s.d + s.demi) + MURET_RECUL + MURET_LISSE / 2. + PANNEAU / 2. + 0.2;
    let site = Site {
        x: q.x - m.sin(q.cap) * recul,
        z: q.z + m.cos(q.cap) * recul,
        sol: q.y - w * m.sin(q.devers),
        a: q.cap - PI / 2.,
        graine: c.graine.unwrap_or(0),
    };
    let mut t = Chantier::neuf(m, site, "voie-service");
    t.bati = bati;
    t.tube(
        [[0.; 3], [0., 2.4, 0.]],
        0.10,
        ACIER,
        0.,
        "poteau-panneau",
        (Some("pilier"), true),
    );
    t.biseau(
        [0., 2.05, 0.],
        [PANNEAU, 1.25, 0.13],
        [0.18, 0.25, 0.27],
        16.,
        "panneau",
        DISTANT,
    );
    let kmh = arrondi(s.vitesse * 3.6) as usize;
    t.numero(kmh / 10, [-0.31, 2.05, -0.1], 0.42);
    t.numero(kmh % 10, [0.31, 2.05, -0.1], 0.42);
    t.finir(false)
}

#[cfg(test)]
mod tests {
    use super::*;
    const SITE: Site = Site {
        x: 12.,
        z: -40.,
        sol: 3.,
        a: 0.7,
        graine: 91,
    };
    #[test]
    fn le_palier_ne_change_pas_les_obstacles() {
        let plan = Stands {
            site: SITE,
            demi_route: 5.5,
            longueur: 60.,
        };
        let solides = |detail| {
            let options = Options {
                detail,
                ..Options::default()
            };
            let b = stands(Maths::V8, &plan, &options);
            let solides = b.objets.into_iter();
            solides
                .filter(|o| o.collision.is_some() || o.solide.is_some())
                .collect::<Vec<_>>()
        };
        assert_eq!(solides(true), solides(false));
    }
    #[test]
    fn perron_sans_altitude_connue() {
        let plan = Maison {
            site: SITE,
            l: 9.,
            w: 6.,
            h: 3.,
            theme: "cote",
            bas: Some(f64::NAN),
            enduit: None,
            cabane: false,
            baikal: None,
        };
        let b = maison(Maths::V8, &plan, &Options::default());
        let marches = b.objets.iter().filter(|o| o.partie == Some("marche"));
        assert_eq!(marches.count(), 2);
    }
}
