//! Sapins persistants et mélèzes caducs de la vallée de la Stura, traduits de `src/coniferes-alpins.js`.
use crate::circuit::{Maths, arrondi, max, min};
use crate::decor::calcul::{TAU, Vecteur, croix, fraction, moins, plus};
use crate::decor::{Objet, Triangle};

pub const VARIANTES: u32 = 3;
const FEUILLAGE: f64 = 27.;
const NEIGE: Vecteur = [0.78, 0.84, 0.88];

/// Finesse d'un mélèze.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Detail {
    Proche,
    Moyen,
    Leger,
    Loin,
}
impl Detail {
    pub const TOUS: [Self; 4] = [Self::Proche, Self::Moyen, Self::Leger, Self::Loin];
    fn nom(self) -> &'static str {
        match self {
            Self::Proche => "proche",
            Self::Moyen => "moyen",
            Self::Leger => "leger",
            Self::Loin => "loin",
        }
    }
    /// Valeur propre au proche, au moyen, sinon aux deux autres.
    fn choisir<T>(self, proche: T, moyen: T, autre: T) -> T {
        match self {
            Self::Proche => proche,
            Self::Moyen => moyen,
            _ => autre,
        }
    }
}
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Meleze {
    pub bois: Vec<Triangle>,
    pub toutes: Vec<Triangle>,
}
pub fn nom(detail: Detail, variante: u32, partie: &str) -> String {
    format!("arbre-alpin-meleze-{}-v{variante}-{partie}", detail.nom())
}

struct Crayon(Maths);
impl Crayon {
    /// Vecteur unité, sans garde sur le vecteur nul.
    fn unite(&self, v: Vecteur) -> Vecteur {
        let l = self.0.norme(v);
        v.map(|x| x / l)
    }
    /// Fût cannelé entre deux points. Les pointes n'ont pas d'anneau invisible.
    fn bois(
        &self,
        tri: &mut Vec<Triangle>,
        [a, b]: [Vecteur; 2],
        [r0, r1]: [f64; 2],
        faces: usize,
    ) {
        let axe = self.unite(moins(b, a));
        let i = if axe[1].abs() > 0.95 {
            [1., 0., 0.]
        } else {
            self.unite([-axe[2], 0., axe[0]])
        };
        let j = croix(axe, i);
        let n: Vec<Vecteur> = (0..faces)
            .map(|k| {
                let t = k as f64 * TAU / faces as f64;
                let (cos, sin) = (self.0.cos(t), self.0.sin(t));
                std::array::from_fn(|m| i[m] * cos + j[m] * sin)
            })
            .collect();
        let anneau = |centre: Vecteur, r: f64| {
            move |u: &Vecteur| -> Vecteur { std::array::from_fn(|k| centre[k] + r * u[k]) }
        };
        let bas: Vec<_> = n.iter().map(anneau(a, r0)).collect();
        let haut: Vec<_> = n.iter().map(anneau(b, r1)).collect();
        for k in 0..faces {
            let l = (k + 1) % faces;
            if r1 == 0. {
                let pointe = self.unite(plus(n[k], n[l]));
                tri.push([bas[k], bas[l], b, n[k], n[l], pointe]);
            } else {
                tri.push([bas[k], bas[l], haut[k], n[k], n[l], n[k]]);
                tri.push([haut[k], bas[l], haut[l], n[k], n[l], n[l]]);
            }
        }
    }
    /// Lame fuselée : les deux côtés s'amincissent vers le même sommet courbe.
    fn lance(
        &self,
        tri: &mut Vec<Triangle>,
        base: Vecteur,
        axe: Vecteur,
        [largeur, longueur, retombee]: [f64; 3],
    ) {
        let appui = if axe[1].abs() > 0.9 {
            [1., 0., 0.]
        } else {
            [0., 1., 0.]
        };
        let cote = self.unite(croix(axe, appui));
        let vertical = |k: usize, v: f64| if k == 1 { v } else { 0. };
        let milieu: Vecteur = std::array::from_fn(|k| {
            base[k] + axe[k] * longueur * 0.36 + vertical(k, longueur * 0.075)
        });
        let a = std::array::from_fn(|k| milieu[k] + cote[k] * largeur);
        let b = std::array::from_fn(|k| milieu[k] - cote[k] * largeur);
        let bout = std::array::from_fn(|k| base[k] + axe[k] * longueur - vertical(k, retombee));
        for (u, v) in [(a, bout), (bout, b)] {
            let n = self.unite(croix(moins(u, base), moins(v, base)));
            let dos = n.map(|x| -x);
            tri.push([base, u, v, n, n, n]);
            tri.push([base, v, u, dos, dos, dos]);
        }
    }
}

/// Charpentière courbe d'un mélèze.
struct Branche {
    est: f64,
    nord: f64,
    y: f64,
    longueur: f64,
    pente: f64,
    vrille: f64,
}
impl Branche {
    fn point(&self, u: f64, v: f64, h: f64) -> Vecteur {
        let l = self.longueur;
        let lateral = v + self.vrille * u * u;
        [
            self.est * l * u - self.nord * lateral,
            self.y + self.pente * u - 0.26 * l * u * (1. - u) + h,
            self.nord * l * u + self.est * lateral,
        ]
    }
    /// Lames autour d'un court rameau qui part de `depart` vers `depart + pas`.
    fn rosette(
        &self,
        c: &Crayon,
        tri: &mut Vec<Triangle>,
        [u, v, h]: Vecteur,
        [du, dv, dh]: Vecteur,
        (portee, phase, nombre): (f64, f64, u32),
    ) {
        let m = c.0;
        let base = self.point(u, v, h);
        let avant = c.unite(moins(self.point(u + du, v + dv, h + dh), base));
        let cote = c.unite(croix(avant, [0., 1., 0.]));
        let haut = c.unite(croix(cote, avant));
        for i in 0..nombre {
            let i = f64::from(i);
            let angle = phase + i * 2.399963;
            let (versant, horizontal) = (m.sin(angle), m.cos(angle));
            let axe = c.unite(std::array::from_fn(|k| {
                avant[k] * (0.64 + 0.16 * versant)
                    + cote[k] * horizontal * 0.83
                    + haut[k] * (0.32 + 0.45 * versant)
            }));
            let l = portee * (0.82 + 0.14 * m.cos(i * 1.9 + phase));
            let tailles = [
                l * (0.048 + 0.015 * (1. + versant)),
                l,
                l * (0.12 + 0.05 * horizontal),
            ];
            c.lance(tri, base, axe, tailles);
        }
    }
}

fn ramure(m: Maths, detail: Detail, variante: u32) -> Meleze {
    let c = Crayon(m);
    let mut g = Meleze::default();
    let mut etat = 51_541u32.wrapping_add(variante.wrapping_mul(9_049));
    let mut hasard = || {
        etat = etat.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        fraction(etat)
    };
    let loin = detail == Detail::Loin;
    let pans = match detail {
        Detail::Proche => 9,
        Detail::Loin => 4,
        _ => 6,
    };
    c.bois(
        &mut g.bois,
        [[0., -0.5, 0.], [0., 0.5, 0.]],
        [0.019, 0.001],
        pans,
    );
    let mut angle = hasard() * TAU;
    for etage in 0..10u32 {
        let t = f64::from(etage) / 9.;
        let nombre = 7 - arrondi(t * 3.) as u32;
        angle += 2.4 + (hasard() - 0.5) * 0.8;
        for rang in 0..nombre {
            let az = angle + TAU * (f64::from(rang) + (hasard() - 0.5) * 0.32) / f64::from(nombre);
            let y = -0.265 + t * 0.725 + (hasard() - 0.5) * 0.093 * (1. - t);
            let longueur = (0.055 + 0.40 * m.puissance(1. - t, 0.76)) * (0.82 + 0.18 * hasard());
            let pente = longueur * (-0.05 + t * 0.28 + (hasard() - 0.5) * 0.20);
            let b = Branche {
                est: m.cos(az),
                nord: m.sin(az),
                y,
                longueur,
                pente,
                vrille: (hasard() - 0.5) * 0.24 * longueur,
            };
            let largeur = longueur * 0.25 * (0.82 + 0.23 * hasard());
            let chute = longueur * 0.16 * (0.83 + 0.25 * hasard());
            let diametre = 0.0062 * (1. - t) + 0.001;
            if !loin || (etage + rang) % 2 == 0 {
                // Le bois suit la courbe de ses pousses, d'un seul segment à distance.
                let segments = detail.choisir(4, 2, 1);
                for k in 0..segments {
                    let t0 = f64::from(k) / f64::from(segments);
                    let t1 = f64::from(k + 1) / f64::from(segments);
                    let bout = if k + 1 == segments {
                        0.
                    } else {
                        diametre * (1. - 0.89 * t1)
                    };
                    c.bois(
                        &mut g.bois,
                        [b.point(t0, 0., 0.), b.point(t1, 0., 0.)],
                        [diametre * (1. - 0.89 * t0), bout],
                        3,
                    );
                }
            }
            if loin {
                // Une gerbe effilée de part et d'autre de la nervure.
                for signe in [-1., 1.] {
                    let base = b.point(0.10 + signe * 0.055, 0., 0.);
                    let bout = b.point(0.85 + signe * 0.105, signe * largeur * 0.92, -chute);
                    let direction = moins(bout, base);
                    let tailles = [largeur * 0.53, m.norme(direction), chute * 0.37];
                    c.lance(&mut g.toutes, base, c.unite(direction), tailles);
                }
                continue;
            }
            for rang in 0..3u32 {
                for signe in [-1., 1.] {
                    let pose = detail == Detail::Proche || !(rang == 1 || rang == 0 && signe == 1.);
                    if !pose {
                        continue;
                    }
                    let rang = f64::from(rang);
                    let u = 0.16 + rang * 0.235 + if signe == 1. { 0.035 } else { 0. };
                    let v = signe * largeur * (1.12 - 0.63 * u);
                    let h = -chute * (1. - 0.46 * u);
                    let du = 0.28 - 0.04 * u;
                    if detail != Detail::Leger {
                        c.bois(
                            &mut g.bois,
                            [b.point(u, 0., 0.), b.point(u + du, v, h)],
                            [0.0038 * (1. - t) + 0.0007, 0.],
                            3,
                        );
                    }
                    let sites = detail.choisir(3, 2, 1);
                    for j in 0..sites {
                        let le_long = (f64::from(j) + 0.55) / f64::from(sites);
                        let bouquet = (
                            longueur * detail.choisir(0.245, 0.32, 0.48),
                            az + rang * 1.61 + f64::from(j) * 2.7 + signe * 0.73,
                            detail.choisir(if j == 1 { 2 } else { 3 }, 3, 2),
                        );
                        b.rosette(
                            &c,
                            &mut g.toutes,
                            [u + le_long * du, le_long * v, le_long * h],
                            [du * 0.1, v * 0.1, h * 0.1],
                            bouquet,
                        );
                    }
                }
            }
            let attaches = detail.choisir(5, 3, 2);
            for j in 0..attaches {
                let u = 0.12 + f64::from(j) * 0.82 / f64::from(attaches - 1);
                let bouquet = (
                    longueur * detail.choisir(0.23, 0.28, 0.34),
                    az + f64::from(j) * 2.15,
                    detail.choisir(3, 2, 2),
                );
                b.rosette(&c, &mut g.toutes, [u, 0., 0.], [0.02, 0., 0.], bouquet);
            }
        }
    }
    g
}

/// Envergure de chaque côté du pied : ouest, est, nord et sud.
fn limites(g: &Meleze) -> [f64; 4] {
    let mut b = [0.; 4];
    for p in g.bois.iter().chain(&g.toutes).flat_map(|t| &t[..3]) {
        b = [
            min(b[0], p[0]),
            max(b[1], p[0]),
            min(b[2], p[2]),
            max(b[3], p[2]),
        ];
    }
    b
}
/// Géométrie d'un mélèze. Les versions allégées gardent l'envergure de la version proche.
pub fn construire(m: Maths, detail: Detail, variante: u32) -> Meleze {
    let mut g = ramure(m, detail, variante);
    if detail == Detail::Proche {
        return g;
    }
    let reference = limites(&ramure(m, Detail::Proche, variante));
    let b = limites(&g);
    let ratio: [f64; 4] = std::array::from_fn(|k| reference[k] / b[k]);
    let c = Crayon(m);
    for face in g.bois.iter_mut().chain(&mut g.toutes) {
        for k in 0..3 {
            let (p, n) = (face[k], face[k + 3]);
            let sx = ratio[if p[0] < 0. { 0 } else { 1 }];
            let sz = ratio[if p[2] < 0. { 2 } else { 3 }];
            face[k] = [p[0] * sx, p[1], p[2] * sz];
            face[k + 3] = c.unite([n[0] / sx, n[1], n[2] / sz]);
        }
    }
    g
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Essence {
    Sapin,
    Meleze,
    /// Mélèze d'hiver.
    MelezeNu,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Palier {
    Bas,
    Moyen,
    Haut,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pose {
    pub p: Vecteur,
    pub s: Vecteur,
    pub r: Vecteur,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Modeles {
    pub proche: Vec<Objet>,
    pub loin: Vec<Objet>,
}
/// Objets d'un arbre, un par matière.
pub fn modeles(
    essence: Essence,
    palier: Palier,
    pose: &Pose,
    couleur: Vecteur,
    ecorce: Vecteur,
    variante: u32,
    neige: bool,
) -> Modeles {
    let (mut arbre, genre) = if essence == Essence::Sapin {
        let sapin = sapin(palier, pose, couleur, ecorce, variante, neige);
        (sapin, "sapin")
    } else {
        let nu = essence == Essence::MelezeNu;
        let detail = match palier {
            Palier::Haut => Detail::Proche,
            Palier::Moyen => Detail::Moyen,
            Palier::Bas => Detail::Leger,
        };
        let surface = |detail| {
            let bois = [("bois", 26., ecorce), ("toutes", FEUILLAGE, couleur)];
            bois.into_iter()
                .take(if nu { 1 } else { 2 })
                .map(|(partie, mat, couleur)| Objet {
                    bois_arbre: Some(partie == "bois"),
                    ..Objet::neuf(
                        nom(detail, variante, partie),
                        pose.p,
                        pose.s,
                        pose.r,
                        mat,
                        couleur,
                    )
                })
                .collect()
        };
        let modeles = Modeles {
            proche: surface(detail),
            loin: surface(Detail::Loin),
        };
        (modeles, if nu { "meleze-nu" } else { "meleze" })
    };
    if let Some(o) = arbre.proche.first_mut() {
        o.essence_alpine = Some(genre);
        o.hauteur_arbre = Some(pose.s[1]);
    }
    arbre
}
/// Conifère du catalogue botanique, élargi dans l'emprise de la couronne alpine.
fn sapin(
    palier: Palier,
    pose: &Pose,
    couleur: Vecteur,
    ecorce: Vecteur,
    variante: u32,
    neige: bool,
) -> Modeles {
    const ECORCE: f64 = 26.375;
    let qualite = match palier {
        Palier::Bas => "low",
        Palier::Moyen => "medium",
        Palier::Haut => "high",
    };
    let suffixe = match variante % VARIANTES {
        0 => String::new(),
        v => format!("-v{v}"),
    };
    let taille = [pose.s[0] * 1.35, pose.s[1], pose.s[2] * 1.35];
    let teindre = |t: Vecteur| std::array::from_fn(|i| couleur[i] * t[i]);
    let mut clair = teindre([1.12, 1.08, 0.91]);
    let mut toutes = teindre([1.0432, 1.0288, 0.9676]);
    if neige {
        // Les bouquets exposés portent la neige.
        clair = NEIGE;
        toutes = std::array::from_fn(|i| 0.67 * toutes[i] + 0.33 * NEIGE[i]);
    }
    let objet = |distance: &str, partie: &str, mat, couleur| Objet {
        bois_arbre: Some(mat == ECORCE),
        ..Objet::neuf(
            format!("arbre-conifere-{distance}-{qualite}{suffixe}{partie}"),
            pose.p,
            taille,
            pose.r,
            mat,
            couleur,
        )
    };
    Modeles {
        proche: vec![
            objet("proche", "-bois", ECORCE, ecorce),
            objet("proche", "-feuillage", FEUILLAGE, teindre([1.; 3])),
            objet("proche", "-clair", FEUILLAGE, clair),
        ],
        loin: vec![
            objet("loin", "-bois", ECORCE, ecorce),
            objet("loin", "", FEUILLAGE, toutes),
        ],
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn envergure_constante() {
        let proche = limites(&construire(Maths::V8, Detail::Proche, 1));
        for detail in [Detail::Moyen, Detail::Leger, Detail::Loin] {
            let b = limites(&construire(Maths::V8, detail, 1));
            for k in 0..4 {
                assert!((b[k] - proche[k]).abs() < 1e-12);
            }
        }
    }
    #[test]
    fn arbre_nu_sans_feuillage() {
        let pose = Pose {
            p: [0.; 3],
            s: [2., 9., 2.],
            r: [0.; 3],
        };
        let couleurs = [0.2, 0.3, 0.1];
        let nu = |essence, palier| modeles(essence, palier, &pose, couleurs, couleurs, 2, false);
        let a = nu(Essence::MelezeNu, Palier::Bas);
        assert_eq!((a.proche.len(), a.loin.len()), (1, 1));
        assert_eq!(a.proche[0].hauteur_arbre, Some(9.));
        let s = nu(Essence::Sapin, Palier::Haut);
        assert_eq!(s.proche[1].forme, "arbre-conifere-proche-high-v2-feuillage");
        assert_eq!(s.loin[1].forme, "arbre-conifere-loin-high-v2");
    }
}
