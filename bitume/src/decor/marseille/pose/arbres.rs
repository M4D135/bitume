//! Pins, cyprès et platanes des collines et du Prado.
use super::*;
use crate::decor::marseille::objet::Arbre;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Saison {
    Printemps,
    Ete,
    Automne,
    Hiver,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Essence {
    Conifere,
    Pin,
    Feuillu,
}

/// Bruit des teintes de saison, de `src/saisons.js`.
fn bruit(x: f64, z: f64, sel: u32) -> f64 {
    let px = (x * 0.8 - z * 0.6) / 73.;
    let pz = (x * 0.6 + z * 0.8) / 73.;
    let (ix, iz) = (px.floor(), pz.floor());
    let (fx, fz) = (px - ix, pz - iz);
    let u = fx * fx * (3. - 2. * fx);
    let v = fz * fz * (3. - 2. * fz);
    let hache = |a: f64, b: f64| {
        let a = (a as i64 as u32).wrapping_mul(374761393);
        let h = a ^ (b as i64 as u32).wrapping_mul(668265263) ^ sel;
        let h = (h ^ (h >> 13)).wrapping_mul(1274126177);
        f64::from(h ^ (h >> 16)) / 4294967296.
    };
    let (a, b) = (hache(ix, iz), hache(ix + 1., iz));
    let (c, d) = (hache(ix, iz + 1.), hache(ix + 1., iz + 1.));
    a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
/// Feuillage teinté par la saison : la part de `saisons.teinte` qui sert au thème `cote`, sans neige.
fn teinter(saison: Saison, caduc: bool, base: V, x: f64, z: f64) -> V {
    let n = bruit(x, z, 139);
    let nuance = bruit(x + 197., z - 311., 277);
    let (cible, part) = match (saison, caduc) {
        (Saison::Printemps, true) => {
            let t = max(0., min(1., (n - 0.38) / (0.72 - 0.38)));
            let floraison = t * t * (3. - 2. * t);
            let fleur = if nuance < 0.5 {
                [0.96, 0.94, 0.88]
            } else {
                [0.96, 0.64, 0.76]
            };
            (fleur, floraison * 0.94)
        }
        (Saison::Printemps, false) => (
            [
                base[0] * 0.88,
                min(1., base[1] * 1.22 + 0.025),
                base[2] * 0.94,
            ],
            0.30,
        ),
        (Saison::Ete, _) => (
            [0.24, 0.27, 0.095],
            if caduc {
                0.10 + 0.10 * n
            } else {
                0.04 + 0.05 * n
            },
        ),
        (Saison::Automne, true) => {
            let f = 0.92 + 0.16 * nuance;
            ([0.68 * f, 0.30 * f, 0.075 * f], 0.84 + 0.12 * nuance)
        }
        (Saison::Automne, false) => ([base[0] * 0.96, base[1] * 0.92, base[2] * 1.03], 0.55),
        (Saison::Hiver, _) => ([0.25, 0.32, 0.28], 0.13),
    };
    std::array::from_fn(|k| max(0., min(1., base[k] + (cible[k] - base[k]) * part)))
}

/// Emplacement et teintes d'un arbre.
struct Plant {
    essence: Essence,
    p: V,
    s: V,
    r: V,
    couleur: V,
    ecorce: V,
    nu: bool,
    variante: u32,
}
impl Plant {
    /// Pièces d'un modèle de FERRO Botany : `botanique.modeles`, avec les matières de Marseille.
    fn modele(&self, loin: bool, qualite: Qualite) -> Vec<Objet> {
        let essence = match self.essence {
            Essence::Conifere => "conifere",
            Essence::Pin => "pin",
            Essence::Feuillu => "feuillu",
        };
        let caduque = self.essence == Essence::Feuillu;
        let distance = if loin { "loin" } else { "proche" };
        let palier = match qualite {
            Qualite::Basse => "low",
            Qualite::Moyenne => "medium",
            Qualite::Haute => "high",
        };
        let variante = match self.variante {
            0 => String::new(),
            v => format!("-v{v}"),
        };
        let ombre = if caduque { [0.81, 0.86, 0.81] } else { [1.; 3] };
        let lumiere = if caduque {
            [1.17, 1.12, 0.91]
        } else {
            [1.12, 1.08, 0.91]
        };
        let moyen = if caduque {
            [0.94, 0.96, 0.85]
        } else {
            [1.0432, 1.0288, 0.9676]
        };
        let feuilles: &[(&str, V)] = match (self.nu, loin) {
            (true, _) => &[],
            (_, true) => &[("", moyen)],
            (_, false) => &[("-feuillage", ombre), ("-clair", lumiere)],
        };
        let (bois, feuillage) = if caduque {
            (26.25, 27.25)
        } else {
            (26.375, 27.375)
        };
        let piece = |nom: String, mat: f64, couleur: V, bois: bool| {
            let mut objet = Objet::nouveau(nom, self.p, self.s, self.r, mat, couleur);
            objet.arbre = Some(Arbre { bois, releve: None });
            objet
        };
        let nom = if self.nu {
            // Le squelette d'hiver est celui du feuillu.
            format!("arbre-feuillu-nu-{distance}-{palier}{variante}")
        } else {
            format!("arbre-{essence}-{distance}-{palier}{variante}-bois")
        };
        let mut pieces = vec![piece(nom, bois, self.ecorce, true)];
        pieces.extend(feuilles.iter().map(|(partie, teinte)| {
            let nom = format!("arbre-{essence}-{distance}-{palier}{variante}{partie}");
            let couleur = std::array::from_fn(|k| self.couleur[k] * teinte[k]);
            piece(nom, feuillage, couleur, false)
        }));
        pieces
    }
}

impl Chantier<'_> {
    pub(super) fn arbres(&mut self) {
        let qualite = self.outils.qualite_arbres.unwrap_or(self.outils.qualite);
        let (pas, nombre) = if self.leger { (72, 2) } else { (34, 5) };
        for s in (780_i64..).step_by(pas) {
            if s as f64 >= self.c.longueur - 80. {
                break;
            }
            let p = self.position(s as f64);
            for m in 0..nombre {
                let Some(plant) = self.planter(&p, s, m) else {
                    continue;
                };
                let mut proche = plant.modele(false, qualite);
                let espece = match plant.essence {
                    Essence::Feuillu => "platane",
                    Essence::Conifere => "cypres",
                    Essence::Pin => "pin",
                };
                if let Some(arbre) = proche.first_mut().and_then(|o| o.arbre.as_mut()) {
                    arbre.releve = Some((plant.s[1], espece));
                }
                self.groupes.push(Groupe {
                    origine: Origine::Arbre,
                    objets: proche,
                    loin: Loin::Autres(plant.modele(true, qualite)),
                    x: plant.p[0],
                    z: plant.p[2],
                });
            }
        }
    }

    /// Un arbre sur la terre ferme, loin de la route, des murs et des pentes.
    fn planter(&self, p: &Position, s: i64, m: i64) -> Option<Plant> {
        let graine = i64::from(self.graine);
        let h1 = hache(s + m * 31, graine + 17);
        let h2 = hache(s + m * 59, graine + 43);
        let h3 = hache(s + m * 83, graine + 71);
        let prado = s > 4950;
        let cote = if prado && m == 0 { 1. } else { -1. };
        let ecart = 19. + h1 * 95.;
        let x = p.x + p.rx * ecart * cote + (h2 - 0.5) * 22.;
        let z = p.z + p.rz * ecart * cote + (h3 - 0.5) * 22.;
        if self.route.situer(x, z).distance < 16. {
            return None;
        }
        let y = self.sol_autour(x, z, 3.5);
        if y < if self.mesure { 0.6 } else { 1.8 } {
            return None;
        }
        if self.bati.is_some_and(|b| b.occupe(x, z, 3.)) {
            return None;
        }
        let [gauche, droite] = [x - 4., x + 4.].map(|x| self.sol(x, z, y));
        let [avant, arriere] = [z - 4., z + 4.].map(|z| self.sol(x, z, y));
        if hypot2((gauche - droite) / 8., (avant - arriere) / 8.) > 0.65 {
            return None;
        }
        let promenade = prado && ecart < 44.;
        let essence = if promenade {
            Essence::Feuillu
        } else if h3 > 0.76 {
            Essence::Conifere
        } else if h3 > 0.42 {
            Essence::Pin
        } else {
            Essence::Feuillu
        };
        let (haut, large, couleur) = match essence {
            Essence::Conifere => (
                11.0,
                0.36,
                [0.10 + h2 * 0.04, 0.24 + h3 * 0.05, 0.09 + h1 * 0.03],
            ),
            Essence::Pin => (
                11.5,
                0.92,
                [0.15 + h2 * 0.06, 0.33 + h3 * 0.07, 0.12 + h1 * 0.04],
            ),
            Essence::Feuillu => (
                9.8,
                0.92,
                [0.19 + h2 * 0.06, 0.38 + h3 * 0.06, 0.13 + h1 * 0.04],
            ),
        };
        let taille = haut + h2 * 5.2;
        let rayon = taille * large;
        let caduc = essence == Essence::Feuillu;
        let saison = self.outils.saison;
        Some(Plant {
            essence,
            p: [x, y + taille * 0.5, z],
            s: [rayon, taille, rayon],
            r: [0., h1 * PI * 2., 0.],
            couleur: saison.map_or(couleur, |saison| teinter(saison, caduc, couleur, x, z)),
            ecorce: if caduc {
                [0.54 + h1 * 0.06, 0.51 + h2 * 0.05, 0.42 + h3 * 0.05]
            } else {
                [0.34, 0.22, 0.14]
            },
            nu: caduc && saison == Some(Saison::Hiver),
            variante: (h2 * 3.) as u32 % 3,
        })
    }
}
