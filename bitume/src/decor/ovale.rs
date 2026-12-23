//! Autodrome des Alizés : anneau, plage caribéenne, gradins et pelouse intérieure, traduits de
//! `src/ovale-forges-decor.js`. Cotes en mètres.
pub mod palmiers;

use super::calcul::{PI, Vecteur, dans_couvert};
use super::nappe::Atelier;
use super::{
    Cadre, Emprise, Interroger, Limites, Lointain, Lot, Marqueur, Masque, Nappe, Objet, Solide,
    Terrain, cadre, hauteur_route,
};
use crate::circuit::{Parcours, arrondi, max, min};
use crate::virages;
use std::borrow::Cow;

const ACIER: Vecteur = [0.14, 0.24, 0.25];
const CORAIL: Vecteur = [0.84, 0.34, 0.21];
const IVOIRE: Vecteur = [0.90, 0.85, 0.67];
const VERRE: Vecteur = [0.22, 0.45, 0.52];
const TOITURE: Vecteur = [0.13, 0.53, 0.52];
const BETON: Vecteur = [0.73, 0.72, 0.63];
const TOUR: f64 = 2.39996;

/// Palette et relief du thème `ovale`.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Theme {
    pub ciel_haut: Vecteur,
    pub ciel_bas: Vecteur,
    pub brume: Vecteur,
    pub soleil: Vecteur,
    pub couleur_soleil: Vecteur,
    pub ambiance: Vecteur,
    pub densite_brume: f64,
    pub vent: f64,
    pub biome: &'static str,
    pub herbe: Vecteur,
    pub herbe_claire: Vecteur,
    pub terre: Vecteur,
    pub sable: Vecteur,
    pub roche: Vecteur,
    pub eau: f64,
    pub relief: f64,
    pub echelle: f64,
    pub densite: f64,
    pub marge: f64,
}
/// Le soleil, à 20° de hauteur, éclaire la droite de biais.
pub const THEME: Theme = Theme {
    ciel_haut: [0.10, 0.44, 0.74],
    ciel_bas: [0.78, 0.91, 0.93],
    brume: [0.66, 0.84, 0.86],
    soleil: [-0.719846310393, 0.342020143326, -0.604022773555],
    couleur_soleil: [1.32, 1.21, 1.02],
    ambiance: [0.36, 0.40, 0.41],
    densite_brume: 0.0007,
    vent: 0.52,
    biome: "ovale",
    herbe: [0.23, 0.38, 0.16],
    herbe_claire: [0.46, 0.57, 0.25],
    terre: [0.44, 0.38, 0.22],
    sable: [0.88, 0.80, 0.62],
    roche: [0.42, 0.42, 0.40],
    eau: -4.,
    relief: 5.,
    echelle: 360.,
    densite: 0.,
    marge: 680.,
};

/// Mur extérieur et sa bande peinte. Un joint recouvert de 7 cm ferme les coins entre deux segments.
pub fn mur(
    milieu: Vecteur,
    longueur: f64,
    rot: Vecteur,
    haut: Vecteur,
    droite: Vecteur,
    s: f64,
) -> [Objet; 2] {
    let pose = |h: f64, d: f64| std::array::from_fn(|k| milieu[k] + haut[k] * h + droite[k] * d);
    let corps = Objet {
        ovale_forges: Some("mur-exterieur"),
        solide: Some(Solide::obstacle("glissiere")),
        ..Objet::neuf(
            "box",
            pose(0.49, 0.22),
            [longueur + 0.14, 1.12, 0.44],
            rot,
            22.,
            BETON,
        )
    };
    let impair = (s / 24.).floor() % 2. != 0.;
    let bande = Objet::neuf(
        "box",
        pose(0.82, -0.008),
        [longueur + 0.04, 0.18, 0.018],
        rot,
        24.,
        if impair { CORAIL } else { IVOIRE },
    );
    [corps, bande]
}

/// Plage dans le prolongement de la grande ligne droite. `n` pointe vers le large, `t` suit la rive.
#[derive(Clone, Copy, Debug)]
pub struct Littoral<'a> {
    c: &'a Parcours,
    niveau: f64,
    n: [f64; 2],
    t: [f64; 2],
    anneau: f64,
}
impl<'a> Littoral<'a> {
    pub fn nouveau(c: &'a Parcours, niveau: f64) -> Self {
        let a = c.cap.lire(0) + 0.43;
        let n = [c.maths.cos(a), c.maths.sin(a)];
        let anneau = (0..c.n).fold(f64::NEG_INFINITY, |b, i| {
            max(b, c.x.lire(i) * n[0] + c.z.lire(i) * n[1])
        });
        Self {
            c,
            niveau,
            n,
            t: [n[1], -n[0]],
            anneau,
        }
    }
    fn rive(&self, u: f64) -> f64 {
        let m = self.c.maths;
        self.anneau + 79. + 9. * m.sin(u / 92.) + 4. * m.cos(u / 43.)
    }
    /// Distance vers le large depuis la rive.
    pub fn distance(&self, x: f64, z: f64) -> f64 {
        x * self.n[0] + z * self.n[1] - self.rive(x * self.t[0] + z * self.t[1])
    }
    pub fn relief(&self, x: f64, z: f64, h: f64) -> f64 {
        let d = self.distance(x, z);
        if d <= -39. {
            return h;
        }
        let t = min(1., (d + 39.) / 26.);
        let raccord = t * t * (3. - 2. * t);
        h + (self.niveau - min(11., d * 0.105) - h) * raccord
    }
    /// NaN à sec.
    pub fn niveau_eau_a(&self, x: f64, z: f64) -> f64 {
        if self.distance(x, z) >= 0. {
            self.niveau
        } else {
            f64::NAN
        }
    }
    /// Mer en neuf bandes dont le pigment s'interpole ; la première suit le front d'écume.
    pub fn eau(&self) -> Nappe {
        const BANDES: [(f64, Vecteur); 9] = [
            (-12., [0.57, 0.82, 0.74]),
            (-1.3, [0.73, 0.89, 0.82]),
            (0.8, [0.83, 0.94, 0.87]),
            (3.7, [0.33, 0.79, 0.69]),
            (11., [0.17, 0.73, 0.65]),
            (42., [0.07, 0.62, 0.65]),
            (110., [0.035, 0.44, 0.56]),
            (350., [0.027, 0.32, 0.50]),
            (3400., [0.024, 0.27, 0.46]),
        ];
        let u0 = -(self.c.longueur + 2200.);
        let etendue = -u0 - u0;
        let segments = (etendue / 33.).ceil();
        let mut nappe = Atelier::neuf();
        for j in 0..=segments as u32 {
            let u = u0 + etendue * f64::from(j) / segments;
            for (k, (v, couleur)) in BANDES.into_iter().enumerate() {
                let p = self.rive(u) + v;
                let i = nappe.sommet(
                    [
                        self.t[0] * u + self.n[0] * p,
                        self.niveau,
                        self.t[1] * u + self.n[1] * p,
                    ],
                    [0., 1., 0.],
                    12.,
                    couleur,
                );
                if j > 0 && k > 0 {
                    let g = i - BANDES.len() as u32;
                    nappe.indices.extend([g - 1, g, i, i, i - 1, g - 1]);
                }
            }
        }
        nappe.finir(self.c.maths, "eau", true)
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Tribune {
    pub s: f64,
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub a: f64,
    pub cote: f64,
    pub recul: f64,
    pub longueur: f64,
    pub marches: u32,
    pub profondeur: f64,
    pub haut: f64,
    pub toit: Vecteur,
    pub couvert: bool,
    /// Hauteur sous la première marche, connue une fois la tribune assise.
    pub socle: Option<f64>,
}
/// Une tribune tous les 48 m environ, avec le cadre de son échantillon.
pub fn plan_gradins(c: &Parcours) -> Vec<(Cadre, Tribune)> {
    let nombre = (c.longueur / 48.).ceil();
    let pas = c.longueur / nombre;
    (0..nombre as u32)
        .map(|k| {
            let i = arrondi((f64::from(k) + 0.5) * pas / c.pas) as i64 % c.n.max(1) as i64;
            let f = cadre(c, i);
            let courbe = f.k.abs() > 1. / 250.;
            let limite = c.limite_d.lire(f.i);
            let limite = if limite == 0. || limite.is_nan() {
                c.limite
            } else {
                limite
            };
            let bord = c.largeur / 2.;
            let tribune = Tribune {
                s: f.s,
                x: f.x,
                y: hauteur_route(c.maths, &f, bord, bord) - 0.20,
                z: f.z,
                a: f.a,
                cote: 1.,
                recul: limite + 4.2,
                longueur: pas * if courbe { 0.60 } else { 0.74 },
                marches: if courbe { 4 } else { 6 },
                profondeur: 1.04,
                haut: 0.44,
                toit: [CORAIL, TOITURE, IVOIRE][k as usize % 3],
                couvert: k % 3 != 1,
                socle: None,
            };
            (f, tribune)
        })
        .collect()
}
/// Pose chaque tribune au-dessus du point le plus haut de son emprise.
pub fn asseoir(c: &Parcours, tribunes: &mut [Tribune], terrain: &dyn Terrain) {
    for t in tribunes {
        let (ca, sa) = (c.maths.cos(t.a), c.maths.sin(t.a));
        let (mut bas, mut haut) = (f64::INFINITY, f64::NEG_INFINITY);
        for u in [-t.longueur / 2., 0., t.longueur / 2.] {
            for d in [t.recul, t.recul + t.profondeur * f64::from(t.marches)] {
                let y = terrain.sol(t.x + ca * u - sa * d, t.z + sa * u + ca * d);
                bas = min(bas, y);
                haut = max(haut, y);
            }
        }
        t.y = haut + 0.04;
        t.socle = Some(t.y - bas + 0.14);
    }
}

/// Décor de la pelouse, des stands et des tribunes ; rend les repères.
pub fn poser(
    c: &Parcours,
    terrain: &dyn Terrain,
    limites: &Limites,
    interroger: &Interroger,
    ajouter: &mut dyn FnMut(Lot),
    tribunes: &[Tribune],
) -> Vec<Marqueur> {
    let n = c.n as f64;
    let moyenne = |k: &[f64]| k.iter().take(c.n).fold(0., |a, v| a + v) / n;
    let mut pose = Pose {
        c,
        terrain,
        interroger,
        ajouter,
        f: cadre(c, 0),
        cx: moyenne(&c.x),
        cz: moyenne(&c.z),
        marqueurs: Vec::new(),
    };
    pose.atelier();
    pose.auvents();
    pose.poste();
    pose.mats(limites);
    for (k, t) in tribunes.iter().enumerate() {
        pose.palmier(k, t);
    }
    for (k, [u, v]) in [
        [-120., 18.],
        [-82., -42.],
        [-38., 76.],
        [26., -18.],
        [74., 52.],
        [118., -64.],
    ]
    .into_iter()
    .enumerate()
    {
        pose.bosquet(u, v, 7. + (k % 3) as f64 * 2., k as u32);
    }
    pose.virages();
    pose.marqueurs
}

struct Pose<'a> {
    c: &'a Parcours,
    terrain: &'a dyn Terrain,
    interroger: &'a Interroger<'a>,
    ajouter: &'a mut dyn FnMut(Lot),
    /// Cadre de la ligne de départ, qui oriente la pelouse.
    f: Cadre,
    cx: f64,
    cz: f64,
    marqueurs: Vec<Marqueur>,
}
/// Bâtiment en cours sur une emprise vérifiée.
struct Chantier {
    u: f64,
    v: f64,
    sol: f64,
    lot: Lot,
}

impl Pose<'_> {
    /// Point de la pelouse, le long et en travers de la ligne droite.
    fn plan(&self, u: f64, v: f64) -> [f64; 2] {
        let (t, r) = (self.f.t, self.f.r);
        [self.cx + t[0] * u + r[0] * v, self.cz + t[2] * u + r[2] * v]
    }
    /// Une route passe à moins de `garde`.
    fn route_proche(&self, x: f64, z: f64, garde: f64) -> bool {
        let q = (self.interroger)(x, z, garde);
        q.i.is_some() && q.d <= garde
    }
    fn site(&self, u: f64, v: f64, demi_l: f64, demi_p: f64) -> Option<Chantier> {
        let [x, z] = self.plan(u, v);
        let garde = self.c.largeur / 2. + 26. + self.c.maths.hypot(demi_l, demi_p);
        if self.route_proche(x, z, garde) {
            return None;
        }
        let (mut bas, mut haut) = (f64::INFINITY, f64::NEG_INFINITY);
        for a in [-demi_l, demi_l] {
            for b in [-demi_p, demi_p] {
                let [px, pz] = self.plan(u + a, v + b);
                let y = self.terrain.sol(px, pz);
                bas = min(bas, y);
                haut = max(haut, y);
            }
        }
        let sol = haut + 0.12;
        let mut chantier = Chantier {
            u,
            v,
            sol,
            lot: Lot {
                x,
                z,
                ..Lot::default()
            },
        };
        let pied = bas - 0.28;
        self.element(
            &mut chantier,
            "box",
            [0., (pied - sol) / 2., 0.],
            [demi_l * 2., sol - pied, demi_p * 2.],
            22.,
            BETON,
            true,
        );
        chantier.lot.objets[0].masque_herbier = Some(Masque::Objet);
        Some(chantier)
    }
    #[allow(clippy::too_many_arguments)]
    fn element(
        &self,
        s: &mut Chantier,
        forme: &'static str,
        [a, h, b]: Vecteur,
        taille: Vecteur,
        mat: f64,
        couleur: Vecteur,
        distant: bool,
    ) {
        let [px, pz] = self.plan(s.u + a, s.v + b);
        let rot = [0., -self.f.a, 0.];
        let o = Objet::neuf(forme, [px, s.sol + h, pz], taille, rot, mat, couleur);
        s.lot.poser(o, distant);
    }
    fn terminer(&mut self, s: Chantier, nom: &'static str, h: f64) {
        self.marqueurs.push(Marqueur {
            nom: Cow::Borrowed(nom),
            genre: "batiment",
            p: [s.lot.x, s.sol + h, s.lot.z],
            rayon: 70.,
            hauteur: 25.,
        });
        (self.ajouter)(s.lot);
    }

    fn atelier(&mut self) {
        let Some(mut s) = self.site(-52., 16., 14., 7.) else {
            return;
        };
        let mut mettre = |forme, p, taille, mat, couleur, distant| {
            self.element(&mut s, forme, p, taille, mat, couleur, distant);
        };
        mettre(
            "box",
            [0., 2.1, 0.],
            [26., 4.2, 12.],
            22.,
            [0.88, 0.72, 0.46],
            true,
        );
        // Boxes de préparation éclairés par des sheds en tôle turquoise.
        for i in 0..3 {
            let x = -8.7 + f64::from(i) * 8.7;
            mettre(
                "wedge",
                [x, 4.96, 0.],
                [8.7, 1.60, 12.5],
                24.,
                TOITURE,
                true,
            );
            mettre(
                "box",
                [x - 4.36, 5.04, 0.],
                [0.10, 1.22, 11.8],
                0.,
                VERRE,
                true,
            );
            for z in [-3., 0., 3.] {
                mettre(
                    "box",
                    [x - 4.43, 5.04, z],
                    [0.09, 1.23, 0.12],
                    0.,
                    ACIER,
                    false,
                );
            }
        }
        for x in [-7., 6.] {
            mettre("box", [x, 1.67, -6.03], [5.6, 3.32, 0.12], 24., ACIER, true);
            mettre("box", [x, 2.55, -6.11], [5.1, 0.55, 0.09], 0., VERRE, false);
        }
        self.terminer(s, "Atelier des Alizés", 5.3);
    }
    fn poste(&mut self) {
        let Some(mut s) = self.site(36., -4., 4.4, 3.6) else {
            return;
        };
        let mut mettre = |p, taille, mat, couleur, distant| {
            self.element(&mut s, "box", p, taille, mat, couleur, distant);
        };
        for x in [-2.9, 2.9] {
            for z in [-2.1, 2.1] {
                mettre([x, 2.8, z], [0.42, 5.6, 0.42], 24., CORAIL, true);
            }
        }
        mettre([0., 5.65, 0.], [7.8, 0.45, 6.1], 0., ACIER, true);
        mettre([0., 6.35, 0.], [6.8, 1.1, 5.3], 24., IVOIRE, true);
        mettre([0., 7.56, 0.], [6.6, 1.4, 5.1], 0., VERRE, true);
        for x in [-3.35, 0., 3.35] {
            for z in [-2.6, 2.6] {
                mettre([x, 7.53, z], [0.14, 1.48, 0.13], 0., ACIER, false);
            }
        }
        mettre([0., 8.43, 0.], [7.8, 0.34, 6.1], 24., CORAIL, true);
        self.terminer(s, "Poste de chronométrage", 7.5);
    }

    /// Deux auvents ouverts au dos du box de service, à 13 m au moins de sa limite réservée.
    fn auvents(&mut self) {
        let Some(s) = self.c.stands.as_ref().filter(|s| s.cote < 0.) else {
            return;
        };
        let f = cadre(self.c, arrondi(s.s_box / self.c.pas) as i64);
        let (t, r) = (f.t, f.r);
        let d = s.d_fond - 22.;
        for u in [-22., 22.] {
            let x = f.x + t[0] * u + r[0] * d;
            let z = f.z + t[2] * u + r[2] * d;
            let (mut y, mut bas) = (f64::NEG_INFINITY, f64::INFINITY);
            for k in [-12., 0., 12.] {
                for l in [-4., 4.] {
                    let sol = (self.terrain).sol(x + t[0] * k + r[0] * l, z + t[2] * k + r[2] * l);
                    bas = min(bas, sol);
                    y = max(y, sol);
                }
            }
            let mut lot = Lot {
                x,
                z,
                ..Lot::default()
            };
            let mut pose = |[k, h, l]: Vecteur, taille, couleur, mat, distant| {
                let p = [x + t[0] * k + r[0] * l, y + h, z + t[2] * k + r[2] * l];
                let o = Objet {
                    masque_herbier: Some(Masque::Objet),
                    ..Objet::neuf("box", p, taille, [0., -f.a, 0.], mat, couleur)
                };
                lot.poser(o, distant);
            };
            pose(
                [0., (bas - y) / 2., 0.],
                [24., y - bas + 0.22, 8.],
                BETON,
                22.,
                true,
            );
            let toit = if u < 0. { TOITURE } else { CORAIL };
            pose([0., 4.65, 0.], [25., 0.26, 9.], toit, 24., true);
            for k in [-10.8, 0., 10.8] {
                for l in [-3.6, 3.6] {
                    pose([k, 2.32, l], [0.30, 4.65, 0.30], IVOIRE, 24., k != 0.);
                }
            }
            (self.ajouter)(lot);
        }
    }

    /// Quatre mâts de stade fixes ; leurs réflecteurs n'ajoutent aucune lumière dynamique.
    fn mats(&mut self, limites: &Limites) {
        let c = self.c;
        for fraction in [0.125, 0.338, 0.69, 0.89] {
            let i = arrondi(c.n as f64 * fraction) as i64 % c.n.max(1) as i64;
            let f = cadre(c, i);
            if (c.stands.as_ref()).is_some_and(|s| f.s >= s.debut - 15. && f.s <= s.fin + 15.) {
                continue;
            }
            let d = limites.d.get(f.i).copied().unwrap_or(f64::NAN) + 18.;
            let (x, z) = (f.x + f.r[0] * d, f.z + f.r[2] * d);
            let y = self.terrain.sol(x, z);
            let r = [0., -f.a, 0.];
            let boite =
                |h: f64, s, mat, couleur| Objet::neuf("box", [x, y + h, z], s, r, mat, couleur);
            let mut objets = vec![
                boite(0.05, [1.8, 0.55, 1.8], 22., BETON),
                Objet {
                    forme: "cylinder".into(),
                    ..boite(6.6, [0.45, 13.2, 0.45], 0., ACIER)
                },
                boite(13.3, [4.8, 1.05, 0.44], 24., ACIER),
            ];
            for k in 0..4 {
                let u = (f64::from(k) - 1.5) * 1.13;
                objets.push(Objet::neuf(
                    "bevel",
                    [
                        x + f.t[0] * u - f.r[0] * 0.25,
                        y + 13.30,
                        z + f.t[2] * u - f.r[2] * 0.25,
                    ],
                    [0.92, 0.74, 0.12],
                    r,
                    0.,
                    [0.83, 0.82, 0.71],
                ));
            }
            (self.ajouter)(Lot::repris(objets, 3, x, z));
        }
    }

    /// Palmier au bout d'une tribune, couché par le vent.
    fn palmier(&mut self, rang: usize, t: &Tribune) {
        let m = self.c.maths;
        let k = rang as f64;
        let cote = if rang.is_multiple_of(3) { 1. } else { -1. };
        let u = cote * (t.longueur / 2. + 3.2);
        let d = t.recul + if rang % 2 == 1 { 7.8 } else { 1.3 };
        let (ca, sa) = (m.cos(t.a), m.sin(t.a));
        let x = t.x + ca * u - sa * d;
        let z = t.z + sa * u + ca * d;
        let y = self.terrain.sol(x, z);
        let h = 7.6 + (rang % 5) as f64 * 0.62;
        let penche = 0.045 + 0.024 * (rang % 4) as f64;
        let vent = [m.cos(t.a + 0.33) * penche, -m.sin(t.a + 0.33) * penche];
        let mut lot = Lot {
            x,
            z,
            ..Lot::default()
        };
        lot.double(tronc(
            [x + vent[0] * h * 0.5, y + h * 0.49, z + vent[1] * h * 0.5],
            [0.38, h, 0.38],
            [vent[1], 0., -vent[0]],
            [0.48, 0.37, 0.24],
        ));
        lot.double(Objet::neuf(
            "alizes-palmes",
            [x + vent[0] * h, y + h - 0.12, z + vent[1] * h],
            [8.3, 4.1, 8.3],
            [0., k * TOUR, 0.],
            27.,
            [0.16 + (rang % 3) as f64 * 0.025, 0.36, 0.16],
        ));
        (self.ajouter)(lot);
    }

    /// Sable, lagune, trois palmiers et quatre arbustes.
    fn bosquet(&mut self, u: f64, v: f64, r: f64, graine: u32) {
        const VERT: Vecteur = [0.11, 0.31, 0.09];
        const CLAIR: Vecteur = [0.18, 0.42, 0.13];
        let m = self.c.maths;
        let [x, z] = self.plan(u, v);
        if self.route_proche(x, z, self.c.largeur / 2. + 24. + r) {
            return;
        }
        let mut y = f64::NEG_INFINITY;
        for a in [-r, r] {
            for b in [-r, r] {
                let [px, pz] = self.plan(u + a, v + b);
                let sol = self.terrain.sol(px, pz);
                if sol.is_finite() {
                    y = max(y, sol);
                }
            }
        }
        if !y.is_finite() {
            return;
        }
        let g = f64::from(graine);
        let mut lot = Lot {
            x,
            z,
            ..Lot::default()
        };
        for (h, cote, couleur) in [
            (0.02, r * 2.4, [0.82, 0.76, 0.58]),
            (0.05, r * 1.4, [0.18, 0.62, 0.68]),
        ] {
            let plaque = Objet::neuf(
                "box",
                [x, y + h, z],
                [cote, 0.04, cote],
                [0., g * TOUR, 0.],
                24.,
                couleur,
            );
            let masque_herbier = Some(Masque::Objet);
            lot.poser(
                Objet {
                    masque_herbier,
                    ..plaque
                },
                true,
            );
        }
        let teinte = |k: u32| if k % 2 == 1 { CLAIR } else { VERT };
        for k in 0..3 {
            let a = g * TOUR + f64::from(k) * 2.094;
            let d = r * (0.35 + 0.25 * f64::from((k + graine) % 3) / 2.);
            let (bx, bz) = (x + m.cos(a) * d, z + m.sin(a) * d);
            lot.double(tronc(
                [bx, y + 0.95, bz],
                [0.24, 1.9, 0.24],
                [0., a, 0.],
                [0.46, 0.35, 0.22],
            ));
            lot.double(Objet::neuf(
                "alizes-palmes",
                [bx, y + 1.95, bz],
                [3.4, 1.7, 3.4],
                [0., a + g, 0.],
                27.,
                teinte(k),
            ));
        }
        for k in 0..4 {
            let a = g * 1.7 + f64::from(k) * 1.57;
            let d = r * (0.55 + 0.2 * f64::from((k + graine) % 4) / 3.);
            lot.double(Objet::neuf(
                "alizes-arbuste",
                [x + m.cos(a) * d, y + 0.42, z + m.sin(a) * d],
                [1.1, 0.72, 1.1],
                [0., a, 0.],
                27.,
                teinte(k),
            ));
        }
        (self.ajouter)(lot);
    }

    /// Quatre virages nommés au plus. L'original lit en degrés un angle de plus d'un radian.
    fn virages(&mut self) {
        let c = self.c;
        let mut ajoutes = 0;
        for v in virages::planifier(&c.into()) {
            if ajoutes >= 4 {
                break;
            }
            let angle = if v.angle.abs() > 1. {
                v.angle.abs() * PI / 180.
            } else {
                v.angle.abs()
            };
            let nom = v.libelle();
            if !angle.is_finite()
                || angle < 0.55
                || !v.sommet.is_finite()
                || dans_couvert(c, v.sommet, 60.)
                || self.marqueurs.iter().any(|m| m.nom == nom)
            {
                continue;
            }
            let q = c.echantillon(v.sommet);
            self.marqueurs.push(Marqueur {
                nom: Cow::Borrowed(nom),
                genre: "virage",
                p: [q.x, q.y + 1.2, q.z],
                rayon: 45.,
                hauteur: 12.,
            });
            ajoutes += 1;
        }
    }
}
impl Lot {
    /// Ajoute l'objet et sa version lointaine, de même nom suivi de `-loin`.
    fn double(&mut self, o: Objet) {
        let loin = Objet {
            forme: format!("{}-loin", o.forme).into(),
            ..o.clone()
        };
        self.loin.push(Lointain::Propre(Box::new(loin)));
        self.objets.push(o);
    }
}
/// Tronc dont le pied circulaire écarte l'herbe et les animaux.
fn tronc(p: Vecteur, s: Vecteur, r: Vecteur, couleur: Vecteur) -> Objet {
    Objet {
        masque_herbier: Some(Masque::Cylindre),
        emprise_faune: Some(Emprise { p, s, r }),
        ..Objet::neuf("alizes-stipe", p, s, r, 26., couleur)
    }
}
