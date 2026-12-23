//! Circulation de la Route sans fin, traduite de `src/trafic-civil.js`.
//!
//! Des créneaux avancent en distance absolue et en temps de course, dans les deux sens. Le module rend des poses et des
//! consignes ; les corps restent à la couche PhysX.
mod modele;

use crate::circuit::{Maths, Parcours, max, min};
use crate::route_sans_fin::calcul::{asin, atan};
pub use modele::{ENVELOPPE, modele};

/// Écart entre deux créneaux d'un même sens (m).
const PAS: f64 = 215.;
const HORIZON: f64 = 370.;
/// Distance d'une voiture de course où le civil prend un corps (m).
const CONTACT: f64 = 68.;
const TEINTES: [[f64; 3]; 6] = [
    [0.69, 0.28, 0.12],
    [0.32, 0.51, 0.47],
    [0.86, 0.78, 0.57],
    [0.66, 0.68, 0.70],
    [0.29, 0.34, 0.54],
    [0.50, 0.25, 0.29],
];
const FINITIONS: [[f64; 3]; 5] = [
    [0.14, 0.20, 0.20],
    [0.035, 0.038, 0.042],
    [0.56, 0.55, 0.49],
    [0.54, 0.58, 0.51],
    [0.55, 0.027, 0.019],
];
/// Matières des six pièces : tôle, verre, caoutchouc, chrome, optiques et feux.
const MATIERES: [f64; 6] = [17.125, 18., 7.25, 1., 16., 16.];
pub const DIMENSIONS: [f64; 3] = [4.48, 1.52, 1.84];
/// Hauteur du centre au-dessus du revêtement, le long de la normale (m).
const CENTRE: f64 = 0.76;
/// Contact du corps d'un civil.
pub const FROTTEMENT: f64 = 0.45;
pub const RESTITUTION: f64 = 0.06;

/// Boîte d'un corps composé : demi-dimensions et centre.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Boite {
    pub demi: [f64; 3],
    pub centre: [f64; 3],
}
/// Caisse et habitacle.
pub const fn boites(familial: bool) -> [Boite; 2] {
    let (caisse, habitacle) = if familial { (2.08, 1.12) } else { (1.81, 0.92) };
    [
        Boite {
            demi: [caisse, 0.28, 0.80],
            centre: [0., -0.18, 0.],
        },
        Boite {
            demi: [habitacle, 0.25, 0.65],
            centre: [-0.24, 0.31, 0.],
        },
    ]
}

/// Quaternion d'un cap, d'un tangage et d'un roulis : Ry(−cap) · Rz(tangage) · Rx(roulis).
pub fn quaternion(m: Maths, cap: f64, tangage: f64, roulis: f64) -> [f64; 4] {
    let (cy, sy) = (m.cos(cap / 2.), -m.sin(cap / 2.));
    let (cz, sz) = (m.cos(tangage / 2.), m.sin(tangage / 2.));
    let (cx, sx) = (m.cos(roulis / 2.), m.sin(roulis / 2.));
    [
        cy * cz * sx + sy * sz * cx,
        sy * cz * cx + cy * sz * sx,
        cy * sz * cx - sy * cz * sx,
        cy * cz * cx - sy * sz * sx,
    ]
}
fn tirage(graine: u32, k: i32, sens: i32) -> u32 {
    let mut h =
        (k as u32 ^ graine).wrapping_mul(0x045d_9f3b) ^ (sens as u32).wrapping_mul(0x85eb_ca6b);
    h = (h ^ (h >> 16)).wrapping_mul(0x7feb_352d);
    h = (h ^ (h >> 15)).wrapping_mul(0x846c_a68b);
    h ^ (h >> 16)
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Civil {
    /// 1 dans le sens du joueur, −1 en face.
    pub sens: i32,
    pub k: i32,
    /// Abscisse absolue à l'instant zéro.
    pub origine: f64,
    pub familial: bool,
    pub couleur: [f64; 3],
    /// Centre dans le monde.
    pub p: [f64; 3],
    pub q: [f64; 4],
    /// Angles de l'objet à dessiner.
    pub r: [f64; 3],
    pub s_absolu: f64,
    pub d: f64,
    pub visible: bool,
    /// La couche PhysX lui tient un corps.
    pub corps: bool,
    revision: u64,
    /// Instant de la pose ; NaN avant la première.
    temps_pose: f64,
}
impl Civil {
    fn nouveau(graine: u32, k: i32, sens: i32) -> Self {
        let h = tirage(graine, k, sens);
        Self {
            sens,
            k,
            origine: PAS * (f64::from(k) + 0.5) + (f64::from(h >> 16) / 65536. - 0.5) * 82.,
            familial: h & 1 == 1,
            couleur: TEINTES[(h >> 8) as usize % TEINTES.len()],
            p: [0.; 3],
            q: [0., 0., 0., 1.],
            r: [0.; 3],
            s_absolu: f64::NAN,
            d: f64::NAN,
            visible: false,
            corps: false,
            revision: 0,
            temps_pose: f64::NAN,
        }
    }
    /// Identité stable d'un créneau.
    pub fn cle(&self) -> i64 {
        2 * i64::from(self.k) + i64::from(self.sens > 0)
    }
    /// Position puis quaternion.
    pub fn pose(&self) -> [f64; 7] {
        let ([x, y, z], [a, b, c, w]) = (self.p, self.q);
        [x, y, z, a, b, c, w]
    }
    fn poser(&mut self, c: &Parcours, origine: f64, temps: f64) {
        if self.temps_pose == temps {
            return;
        }
        self.temps_pose = temps;
        let m = c.maths;
        let s = self.s_absolu - origine;
        let e = c.echantillon(s);
        let sens = f64::from(self.sens);
        let d = sens * max(1.55, min(3.35, c.largeur_a(s, sens) * 0.49));
        self.d = d;
        let demi_tour = if self.sens < 0 {
            std::f64::consts::PI
        } else {
            0.
        };
        self.q = quaternion(
            m,
            e.cap + demi_tour,
            atan(m, sens * e.pente),
            sens * e.devers,
        );
        let [x, y, z, w] = self.q;
        self.p = [
            e.x - m.sin(e.cap) * d + CENTRE * 2. * (x * y - w * z),
            e.y - m.tan(e.devers) * d + CENTRE * (1. - 2. * (x * x + z * z)),
            e.z + m.cos(e.cap) * d + CENTRE * 2. * (y * z + w * x),
        ];
        self.r = [
            m.atan2(2. * (y * z + w * x), 1. - 2. * (x * x + y * y)),
            -asin(m, max(-1., min(1., 2. * (x * z - w * y)))),
            m.atan2(2. * (x * y + w * z), 1. - 2. * (y * y + z * z)),
        ];
    }
    /// Carré de la distance en plan à la voiture de course la plus proche.
    fn distance2(&self, voitures: &[[f64; 3]]) -> f64 {
        voitures.iter().fold(f64::INFINITY, |mini, p| {
            let (dx, dz) = (self.p[0] - p[0], self.p[2] - p[2]);
            min(mini, dx * dx + dz * dz)
        })
    }
    /// Les six pièces à dessiner.
    pub fn objets(&self) -> [Objet; 6] {
        std::array::from_fn(|i| Objet {
            familial: self.familial,
            piece: i,
            p: self.p,
            r: self.r,
            taille: DIMENSIONS,
            couleur: match i.checked_sub(1) {
                None => self.couleur,
                Some(j) => FINITIONS[j],
            },
            matiere: MATIERES[i],
            vitre: i == 1,
            alpha: if i == 1 { 0.48 } else { 1. },
            emission: match i {
                4 => 0.025,
                5 => 0.09,
                _ => 0.,
            },
        })
    }
}
/// Pièce d'un civil prête à dessiner.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Objet {
    pub familial: bool,
    /// Rang dans [`modele`].
    pub piece: usize,
    pub p: [f64; 3],
    pub r: [f64; 3],
    pub taille: [f64; 3],
    pub couleur: [f64; 3],
    pub matiere: f64,
    pub vitre: bool,
    pub alpha: f64,
    pub emission: f64,
}
impl Objet {
    /// Nom de sa forme dans le moteur.
    pub fn forme(&self) -> String {
        nom_forme(self.familial, self.piece)
    }
}
pub fn nom_forme(familial: bool, piece: usize) -> String {
    let genre = if familial { "break" } else { "compacte" };
    format!("bitume-civil-{genre}-{piece}")
}

/// Ordre à la couche PhysX, dans l'ordre d'exécution. `cle` désigne le civil.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Consigne {
    /// Corps cinématique neuf, obstacle des seules voitures.
    Creer {
        cle: i64,
        familial: bool,
        pose: [f64; 7],
    },
    /// Cible cinématique du prochain pas.
    Viser {
        cle: i64,
        pose: [f64; 7],
    },
    Retirer {
        cle: i64,
    },
}

#[derive(Clone, Debug)]
pub struct Trafic {
    graine: u32,
    /// Par ordre d'apparition.
    voitures: Vec<Civil>,
    revision: u64,
    prochaine: f64,
    /// En face, puis dans le sens du joueur (m/s).
    vitesses: [f64; 2],
    temps: f64,
    consignes: Vec<Consigne>,
}
impl Trafic {
    pub fn nouveau(graine: u32) -> Self {
        let allure = |sens| f64::from(tirage(graine, 0, sens) % 6);
        Self {
            graine,
            voitures: Vec::new(),
            revision: 0,
            prochaine: f64::NEG_INFINITY,
            vitesses: [-(15. + allure(-2)), 14. + allure(2)],
            temps: 0.,
            consignes: Vec::new(),
        }
    }
    pub fn voitures(&self) -> &[Civil] {
        &self.voitures
    }
    /// Vitesse signée d'un sens de circulation.
    pub fn vitesse(&self, sens: i32) -> f64 {
        self.vitesses[usize::from(sens > 0)]
    }
    /// Garde les créneaux à portée des joueurs et ajoute ceux qui manquent.
    fn renouveler(&mut self, origine: f64, joueurs: &[f64], temps: f64) {
        self.revision += 1;
        for s in joueurs {
            let sa = origine + s;
            for sens in [-1, 1] {
                let milieu = sa - self.vitesse(sens) * temps;
                let i0 = ((milieu - HORIZON - 44.) / PAS).floor();
                let i1 = ((milieu + HORIZON + 44.) / PAS).floor();
                if !(i0.is_finite() && i1.is_finite()) {
                    continue;
                }
                for k in i0 as i32..=i1 as i32 {
                    let connu = |v: &&mut Civil| v.k == k && v.sens == sens;
                    if let Some(v) = self.voitures.iter_mut().find(connu) {
                        v.revision = self.revision;
                        continue;
                    }
                    let mut v = Civil::nouveau(self.graine, k, sens);
                    v.revision = self.revision;
                    self.voitures.push(v);
                }
            }
        }
    }
    /// Avance la circulation à l'instant `temps`. `joueurs` : abscisses des voitures pilotées, dans la fenêtre.
    /// `voitures` : positions des voitures de course simulées ici. Loin d'elles, une pose ne se refait que cinq fois par
    /// seconde.
    pub fn actualiser(
        &mut self,
        c: &Parcours,
        origine: f64,
        temps: f64,
        joueurs: &[f64],
        voitures: &[[f64; 3]],
    ) -> &[Consigne] {
        self.temps = temps;
        self.consignes.clear();
        let releve = temps >= self.prochaine || temps < self.prochaine - 0.21;
        if releve {
            self.renouveler(origine, joueurs, temps);
            self.prochaine = temps + 0.2;
        }
        let (revision, vitesses) = (self.revision, self.vitesses);
        let consignes = &mut self.consignes;
        self.voitures.retain_mut(|v| {
            let garde = v.revision == revision;
            let proche = garde && {
                v.s_absolu = v.origine + vitesses[usize::from(v.sens > 0)] * temps;
                let s = v.s_absolu - origine;
                v.visible = s >= 2.5 && s <= c.longueur - 2.5;
                v.visible && {
                    if releve || v.temps_pose.is_nan() {
                        v.poser(c, origine, temps);
                    }
                    let rayon = if v.corps { CONTACT + 12. } else { CONTACT };
                    let portee = rayon + (temps - v.temps_pose) * 30.;
                    let mut trop_loin = v.distance2(voitures) > portee * portee;
                    if !trop_loin {
                        v.poser(c, origine, temps);
                        trop_loin = v.distance2(voitures) > rayon * rayon;
                    }
                    !trop_loin
                }
            };
            let cle = v.cle();
            if proche {
                let pose = v.pose();
                consignes.push(if v.corps {
                    Consigne::Viser { cle, pose }
                } else {
                    Consigne::Creer {
                        cle,
                        familial: v.familial,
                        pose,
                    }
                });
            } else if v.corps {
                consignes.push(Consigne::Retirer { cle });
            }
            v.corps = proche;
            garde
        });
        &self.consignes
    }
    /// Ligne du pilote automatique : à la rencontre d'un civil, il lui laisse sa moitié de route.
    pub fn eviter(&self, origine: f64, s: f64, vitesse: f64, ligne: f64) -> f64 {
        let sa = origine + s;
        self.voitures
            .iter()
            .filter(|v| v.visible)
            .fold(ligne, |ligne, v| {
                let ds = v.s_absolu - sa;
                let fermeture = vitesse - self.vitesse(v.sens);
                if ds < -6. || ds > 13. + max(4., fermeture) * 2.4 {
                    ligne
                } else if v.sens > 0 {
                    min(ligne, v.d - 2.35)
                } else {
                    max(ligne, v.d + 2.35)
                }
            })
    }
    /// Pose les civils que la caméra voit et rend leurs pièces. `visible(centre, rayon)` teste une sphère ; sans lui,
    /// tout se dessine.
    pub fn dessiner(
        &mut self,
        c: &Parcours,
        origine: f64,
        visible: Option<&dyn Fn([f64; 3], f64) -> bool>,
    ) -> Vec<Objet> {
        let mut objets = Vec::new();
        for v in self.voitures.iter_mut().filter(|v| v.visible) {
            let marge = (self.temps - v.temps_pose) * 30.;
            if visible.is_some_and(|voir| !voir(v.p, 2.55 + marge)) {
                continue;
            }
            v.poser(c, origine, self.temps);
            if marge == 0. || visible.is_none_or(|voir| voir(v.p, 2.55)) {
                objets.extend(v.objets());
            }
        }
        objets
    }
}
