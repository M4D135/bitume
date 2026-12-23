//! Faune et insectes du décor, portage de Faune.hpp.
//!
//! L'archive `.faune` est écrite par decor.cjs à partir des anatomies de animaux.js. Les boucles
//! d'ailes et de pâture restent locales au squelette ; les orbites, traversées et appuis
//! appartiennent à chaque individu et à sa saison. Ce module choisit, articule et range les
//! instances par maillage. L'hôte garde les tampons et reçoit les instances de [`Faune::afficher`],
//! [`Faune::groupes`] et [`Faune::insectes`].
mod archive;
mod articulation;
mod insectes;
mod reactions;

pub use insectes::{Essaim, Sommet, ailes};
pub use reactions::{Danger, Reaction, abriter};

use crate::monde::calcul::{Calcul, Natif, V3, borner, longueur, max};
use ferro_rendu::V4;
use std::f32::consts::TAU;

/// Instance du mobilier, des animaux et des insectes, telle que la lisent les nuanceurs.
#[repr(C)]
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct InstanceDecor {
    pub p: V4,
    pub a: V4,
    pub b: V4,
    pub c: V4,
    pub teinte: V4,
}
/// Poses d'un cycle d'ailes ou de pâture.
pub const CLES: usize = 16;

/// Troupeau au sol, le seul qui fuit les voitures.
pub const TROUPEAU: u32 = 0;
/// Oiseau en orbite dans un thermique.
pub const PLANEUR: u32 = 1;
/// Oiseau en orbite sur la côte.
pub const COTIER: u32 = 2;
pub const MIGRATEUR: u32 = 3;
pub const MARIN: u32 = 4;
/// Pâturage secondaire, au budget séparé.
pub const PATURE: u32 = 5;

#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Animal {
    /// Premier membre de chaque niveau de détail, puis la fin du dernier.
    pub debut: [u32; 4],
    pub teinte: u32,
    pub saison: u32,
    pub genre: u32,
    pub position: u32,
    /// Nombre de positions de la trajectoire.
    pub n: u32,
    pub rayon: f32,
    pub hauteur: f32,
    pub echelle: f32,
    pub phase: f32,
    pub depart: f32,
    pub duree: f32,
    pub periode: f32,
    pub frequence: f32,
}
/// Translation et quaternion d'un membre.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Cle {
    pub p: V3,
    pub q: V4,
}
/// Membre d'une anatomie : plage d'indices du maillage commun, taille et cycle.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Piece {
    pub premier: u32,
    pub nombre: u32,
    pub taille: V3,
    pub cycle: [Cle; CLES],
}
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Position {
    pub p: V3,
    pub cap: f32,
    pub pente: f32,
    pub roulis: f32,
}
/// Animal retenu pour une vue : sa taille en pixels et son opacité.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Candidat {
    pub i: u32,
    pub p: Position,
    pub px: f32,
    pub opacite: f32,
}
/// Ce qu'une vue demande à la faune.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Vue {
    pub saison: i32,
    /// Réglage d'image, de 0 (aucune) à 4.
    pub niveau: i32,
    pub temps: f32,
    pub oeil: V3,
    pub focale: f32,
    pub pluie: f32,
    pub nuit: f32,
    pub ombres: bool,
}

/// `C` choisit les arrondis du client Mac ou du client Windows.
#[derive(Clone, Debug)]
pub struct Faune<C: Calcul = Natif> {
    animaux: Vec<Animal>,
    pieces: Vec<Piece>,
    positions: Vec<Position>,
    couleurs: Vec<u32>,
    /// Premier animal de chaque saison, puis la fin.
    saisons: [u32; 5],
    habitats: Vec<V4>,
    cycles: [Essaim; 4],
    reactions: reactions::Troupeau,
    candidats: Vec<Candidat>,
    /// Instances de chaque membre, et membres qui en ont, dans l'ordre d'arrivée.
    lots: Vec<Vec<InstanceDecor>>,
    actifs: Vec<u32>,
    calcul: std::marker::PhantomData<C>,
}
impl<C: Calcul> Default for Faune<C> {
    fn default() -> Self {
        Self {
            animaux: vec![],
            pieces: vec![],
            positions: vec![],
            couleurs: vec![],
            saisons: [0; 5],
            habitats: vec![],
            cycles: std::array::from_fn(|i| ailes::<C>(i as u32)),
            reactions: reactions::Troupeau::default(),
            candidats: vec![],
            lots: vec![],
            actifs: vec![],
            calcul: std::marker::PhantomData,
        }
    }
}

/// `remainderf`, dont le résultat est exact. `y` est positif.
fn reste(x: f32, y: f32) -> f32 {
    let mut r = (x % (y + y)).abs();
    if r > 0.5 * y {
        r -= y;
        if r >= 0.5 * y {
            r -= y;
        }
    }
    if x.is_sign_negative() { -r } else { r }
}
fn melange<C: Calcul>(a: f32, b: f32, k: f32) -> f32 {
    C::somme(k, b - a, a)
}
fn melange3<C: Calcul>(a: V3, b: V3, k: f32) -> V3 {
    C::plus(a, b - a, k)
}

/// Seuils projetés de animaux.js, du niveau 1 au niveau 4.
struct Budget {
    total: usize,
    proches: usize,
    moyens: usize,
    patures: usize,
    proche: f32,
    moyen: f32,
    minimum: f32,
}
const BUDGETS: [Budget; 4] = {
    const fn budget(n: [usize; 4], px: [f32; 3]) -> Budget {
        Budget {
            total: n[0],
            proches: n[1],
            moyens: n[2],
            patures: n[3],
            proche: px[0],
            moyen: px[1],
            minimum: px[2],
        }
    }
    [
        budget([10, 0, 0, 4], [0., 0., 0.9]),
        budget([400, 5, 36, 12], [48., 9., 0.8]),
        budget([2000, 50, 360, 120], [38., 8., 0.7]),
        budget([2600, 64, 450, 160], [28., 6., 0.6]),
    ]
};
/// Compte un animal de plus tant que le budget le permet.
fn prendre(compte: &mut usize, budget: usize) -> bool {
    *compte += 1;
    *compte <= budget
}

impl<C: Calcul> Faune<C> {
    pub fn animaux(&self) -> &[Animal] {
        &self.animaux
    }
    pub fn pieces(&self) -> &[Piece] {
        &self.pieces
    }
    pub fn positions(&self) -> &[Position] {
        &self.positions
    }
    pub fn couleurs(&self) -> &[u32] {
        &self.couleurs
    }
    pub fn saisons(&self) -> [u32; 5] {
        self.saisons
    }
    /// Animaux de la dernière sélection, du plus grand au plus petit à l'écran.
    pub fn candidats(&self) -> &[Candidat] {
        &self.candidats
    }

    /// Lieu d'un animal à l'instant `t`, ou rien s'il est hors de sa traversée.
    pub fn position(&self, a: &Animal, t: f32) -> Option<Position> {
        let debut = a.position as usize;
        let poses = self.positions.get(debut..debut + a.n as usize)?;
        if a.n == 1 {
            return poses.first().copied();
        }
        let u = (a.depart + t) % a.periode;
        if !(u >= 0. && u < a.duree) {
            return None;
        }
        let boucle = a.genre <= COTIER;
        let dernier = poses.len().checked_sub(1)?;
        let etapes = if boucle { poses.len() } else { dernier };
        let phase = u / a.duree * etapes as f32;
        let i = (phase as usize).min(dernier);
        let g = &poses[i];
        let d = &poses[match (i < dernier, boucle) {
            (true, _) => i + 1,
            (false, true) => 0,
            (false, false) => i,
        }];
        let k = phase - i as f32;
        Some(Position {
            p: melange3::<C>(g.p, d.p, k),
            cap: C::somme(k, reste(d.cap - g.cap, TAU), g.cap),
            pente: melange::<C>(g.pente, d.pente, k),
            roulis: melange::<C>(g.roulis, d.roulis, k),
        })
    }

    /// Choisit les animaux d'une vue et range leurs membres. `visible` reçoit un centre, un rayon et
    /// une portée.
    pub fn selectionner(&mut self, vue: &Vue, mut visible: impl FnMut(V3, f32, f32) -> bool) {
        self.vider();
        self.candidats.clear();
        if !(1..=4).contains(&vue.niveau)
            || !(0..=3).contains(&vue.saison)
            || !vue.temps.is_finite()
        {
            return;
        }
        // Le budget de la vue principale n'est pas divisé par le nombre de glaces ou de pilotes.
        let b = &BUDGETS[vue.niveau as usize - 1];
        let t = max(0., vue.temps);
        let s = vue.saison as usize;
        for i in self.saisons[s]..self.saisons[s + 1] {
            let a = &self.animaux[i as usize];
            let couche = match a.genre {
                PLANEUR => vue.nuit >= 0.6 || vue.pluie >= 0.55,
                COTIER => vue.nuit >= 0.7,
                MIGRATEUR => vue.nuit >= 0.5,
                _ => false,
            };
            if couche {
                continue;
            }
            let Some(mut p) = self.position(a, t) else {
                continue;
            };
            if let Some(r) = self.reaction(i) {
                r.deplacer::<C>(&mut p);
            }
            let portee = if a.genre == PATURE { 202. } else { 360. };
            if !visible(p.p, a.rayon, if vue.ombres { 136. } else { portee }) {
                continue;
            }
            let d = longueur(p.p - vue.oeil);
            let px = a.hauteur * vue.focale / max(1., d);
            if d >= portee || px < b.minimum {
                continue;
            }
            let u = borner((portee - d) / (0.2 * portee), 0., 1.);
            self.candidats.push(Candidat {
                i,
                p,
                px,
                opacite: u * u * C::somme(-2., u, 3.),
            });
        }
        self.candidats
            .sort_unstable_by(|a, b| b.px.total_cmp(&a.px).then(a.i.cmp(&b.i)));
        let (mut total, mut proches, mut moyens, mut patures) = (0, 0, 0, 0);
        for k in 0..self.candidats.len() {
            let c = self.candidats[k];
            let garde = if self.animaux[c.i as usize].genre == PATURE {
                prendre(&mut patures, b.patures)
            } else {
                prendre(&mut total, b.total)
            };
            if !garde {
                continue;
            }
            let detail = if c.px >= b.proche && proches < b.proches {
                proches += 1;
                2
            } else if c.px >= b.moyen && moyens < b.moyens {
                moyens += 1;
                1
            } else {
                0
            };
            self.articuler(c.i, &c.p, t, c.opacite, detail);
        }
    }
    /// Oublie les instances de la vue précédente en gardant leur place en mémoire.
    pub fn vider(&mut self) {
        for i in self.actifs.drain(..) {
            self.lots[i as usize].clear();
        }
    }
    /// Membres à dessiner et leurs instances, comme le client Windows les soumet.
    pub fn groupes(&self) -> impl Iterator<Item = (u32, &Piece, &[InstanceDecor])> {
        self.actifs.iter().map(|&i| {
            let k = i as usize;
            (i, &self.pieces[k], self.lots[k].as_slice())
        })
    }
    /// Commandes du client Mac : au plus 4 Kio d'instances à la fois, la limite de
    /// `setVertexBytes`.
    pub fn afficher(
        &mut self,
        vue: &Vue,
        visible: impl FnMut(V3, f32, f32) -> bool,
        mut dessiner: impl FnMut(&Piece, &[InstanceDecor]),
    ) {
        self.selectionner(vue, visible);
        for (_, piece, lot) in self.groupes() {
            for bloc in lot.chunks(4096 / size_of::<InstanceDecor>()) {
                dessiner(piece, bloc);
            }
        }
    }
}

#[cfg(test)]
mod tests;
