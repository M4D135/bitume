//! BITUME · physique.js, contact entre pneus et zone d'impact.
use crate::suspensions::{Point, Pose, Roue};
use ferro::fmath::hypot2;
#[derive(Clone, Copy)]
pub struct Chassis {
    pub pose: Pose,
    pub distant: bool,
    pub velocity: Point,
    pub before_velocity: Point,
    pub right: Point,
    pub forward: Point,
    pub up: Point,
    pub angular: Point,
    pub airborne: f64,
    pub offsets: [f64; 4],
}
#[derive(Clone, Copy)]
pub struct Pression {
    pub poids: f64,
    pub p: Point,
    pub n: Point,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Envol {
    pub grimpe_a: bool,
    pub roue: usize,
    pub force: f64,
    pub vitesse: Point,
    pub rotation: Point,
    pub reaction: Option<Point>,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Zone {
    Avant,
    Arriere,
    Gauche,
    Droite,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Localisation {
    pub zone: Zone,
    pub front: bool,
    pub cote: f64,
    pub oblique: f64,
    pub roue: Option<usize>,
}
pub fn envol(
    temps: f64,
    dernier: Option<f64>,
    a: &Chassis,
    c: &Chassis,
    magnitude: f64,
    impact: Pression,
    roues: &[Roue; 4],
) -> Option<Envol> {
    if temps - dernier.unwrap_or(f64::NEG_INFINITY) < 0.65 {
        return None;
    }
    let va = hypot2(a.velocity[0], a.velocity[2]);
    let vc = hypot2(c.velocity[0], c.velocity[2]);
    let vmax = va.max(vc);
    if vmax < 16.0 || magnitude < 180.0 {
        return None;
    }
    let vitesse_a = if a.distant {
        a.velocity
    } else {
        a.before_velocity
    };
    let vitesse_c = if c.distant {
        c.velocity
    } else {
        c.before_velocity
    };
    let delta_x = vitesse_a[0] - vitesse_c[0];
    let delta_z = vitesse_a[2] - vitesse_c[2];
    let vitesse_relative = hypot2(delta_x, delta_z);
    if vitesse_relative < 3.0 {
        return None;
    }
    let seuil_fermeture = 3.0 - 2.5 * ((vitesse_relative - 16.0) / 24.0).clamp(0.0, 1.0);
    let cx = impact.p[0] / impact.poids;
    let cz = impact.p[2] / impact.poids;
    struct Contact {
        i: usize,
        j: usize,
        avant_sur_arriere: i32,
        fermeture: f64,
        score: f64,
    }
    let mut meilleur: Option<Contact> = None;
    for (i, ra) in roues.iter().enumerate() {
        let pa = a.pose.monde([ra.x, ra.rayon + a.offsets[i], ra.z]);
        for (j, rc) in roues.iter().enumerate() {
            let pb = c.pose.monde([rc.x, rc.rayon + c.offsets[j], rc.z]);
            let dx = pb[0] - pa[0];
            let dy = pb[1] - pa[1];
            let dz = pb[2] - pa[2];
            let dist_xz = hypot2(dx, dz);
            let seuil = (ra.rayon + rc.rayon) * 0.95 + (ra.largeur + rc.largeur) * 0.35 + 0.14;
            if dist_xz > seuil || dy.abs() > ra.rayon + rc.rayon + 0.12 {
                continue;
            }
            if hypot2(cx - pa[0], cz - pa[2]) > ra.rayon + ra.largeur * 0.5 + 0.24
                || hypot2(cx - pb[0], cz - pb[2]) > rc.rayon + rc.largeur * 0.5 + 0.24
            {
                continue;
            }
            let fermeture = (dx * delta_x + dz * delta_z) / dist_xz.max(0.001);
            if fermeture < seuil_fermeture {
                continue;
            }
            let avant_sur_arriere: i32 = if i < 2 && j >= 2 {
                1
            } else if j < 2 && i >= 2 {
                -1
            } else {
                0
            };
            let score = (if avant_sur_arriere != 0 { 2.0 } else { 1.0 }) / (dist_xz + 0.05);
            let meilleur_remplace = match &meilleur {
                None => true,
                Some(m) => score > m.score,
            };
            if meilleur_remplace {
                meilleur = Some(Contact {
                    i,
                    j,
                    avant_sur_arriere,
                    fermeture,
                    score,
                });
            }
        }
    }
    let m = meilleur?;
    if m.avant_sur_arriere == 0 && (vmax < 24.0 || magnitude < 380.0) {
        return None;
    }
    let grimpe_a = if m.avant_sur_arriere == 1 {
        true
    } else if m.avant_sur_arriere == -1 {
        false
    } else {
        va >= vc
    };
    let l = if grimpe_a { a } else { c };
    let cible = if grimpe_a { c } else { a };
    if l.distant || l.airborne > 0.22 {
        return None;
    }
    let i_roue = if grimpe_a { m.i } else { m.j };
    let cote = if roues[i_roue].z < 0. { -1. } else { 1. };
    let u = ((vmax - 15.0) / 55.0).clamp(0.0, 1.0);
    let est_engrenage = m.avant_sur_arriere != 0;
    let vy = (0.48 * m.fermeture).min(if est_engrenage {
        3.2 + 6.2 * crate::puissance::choc(u)
    } else {
        2.1 + 3.5 * u
    });
    let prise = ((m.fermeture - 3.0) / 10.0).clamp(0.0, 1.0);
    let cabrage = prise
        * if est_engrenage {
            1.5 + 2.7 * u
        } else {
            0.7 + u
        };
    let roulis = -cote
        * prise
        * if est_engrenage {
            1.2 + 2.3 * u
        } else {
            1.0 + 1.7 * u
        };
    let lacet = cote * prise * (0.55 + 0.95 * u);
    let mut vel_envol = [0.0; 3];
    vel_envol[0] = l.velocity[0] * 0.93;
    vel_envol[1] = l.velocity[1].max(0.0) + vy;
    vel_envol[2] = l.velocity[2] * 0.93;
    let mut ang_envol = [0.0; 3];
    for (k, w) in ang_envol.iter_mut().enumerate() {
        *w = (l.angular[k] + l.right[k] * cabrage + l.forward[k] * roulis + l.up[k] * lacet)
            .clamp(-7.5, 7.5);
    }
    let mut reaction: Option<Point> = None;
    if !cible.distant && cible.airborne < 0.2 {
        let i_cible = if grimpe_a { m.j } else { m.i };
        let cote_c = if roues[i_cible].z < 0. { -1. } else { 1. };
        let mut vel_cible = [0.0; 3];
        vel_cible[0] = cible.velocity[0] * 0.97 - cible.right[0] * cote_c * (1.2 + 1.4 * u);
        vel_cible[1] = cible.velocity[1] + 0.55 + 0.7 * u;
        vel_cible[2] = cible.velocity[2] * 0.97 - cible.right[2] * cote_c * (1.2 + 1.4 * u);
        reaction = Some(vel_cible);
    }
    Some(Envol {
        grimpe_a,
        roue: i_roue,
        force: vy,
        vitesse: vel_envol,
        rotation: ang_envol,
        reaction,
    })
}

pub fn zone_impact(ph: &Chassis, imp: Pression) -> Localisation {
    let dx = imp.p[0] / imp.poids - ph.pose.position[0];
    let dy = imp.p[1] / imp.poids - ph.pose.position[1];
    let dz = imp.p[2] / imp.poids - ph.pose.position[2];
    let x = dx * ph.forward[0] + dy * ph.forward[1] + dz * ph.forward[2];
    let z = dx * ph.right[0] + dy * ph.right[1] + dz * ph.right[2];
    let long =
        (imp.n[0] * ph.forward[0] + imp.n[1] * ph.forward[1] + imp.n[2] * ph.forward[2]).abs();
    let lat = (imp.n[0] * ph.right[0] + imp.n[1] * ph.right[1] + imp.n[2] * ph.right[2]).abs();
    let flanc = z.abs() > 0.48 && (lat > long * 1.35 || x.abs() < 0.8);
    let zone = if flanc {
        if z < 0.0 { Zone::Gauche } else { Zone::Droite }
    } else if x >= 0.0 {
        Zone::Avant
    } else {
        Zone::Arriere
    };
    let side = if z.abs() > 0.08 { z.signum() } else { 0.0 };
    let oblique = if z.abs() > 0.10 {
        (z / 0.85).clamp(-1.0, 1.0)
    } else {
        0.0
    };
    let roue = if z.abs() > 0.47 {
        let base = if x >= 0.0 { 0 } else { 2 };
        Some(base + if z > 0.0 { 1 } else { 0 })
    } else {
        None
    };
    Localisation {
        zone,
        front: x >= 0.0,
        cote: side,
        oblique,
        roue,
    }
}

use crate::{conduite::Etat, degats::Evenement};
use ferro::fmath::hypot3;
use std::collections::BTreeMap;

pub struct Vehicule {
    pub id: u32,
    pub joueur: bool,
    pub masse: f64,
    pub chassis: Chassis,
    pub etat: Etat,
}
#[derive(Clone, Copy)]
pub struct Contact {
    pub a: u32,
    pub b: u32,
    pub impulsion: Point,
    pub position: Point,
    pub normale: Point,
}
pub struct Solide {
    pub groupe: u32,
    pub genre: String,
}
#[derive(Debug, PartialEq)]
pub enum Signal {
    Envol {
        id: u32,
        cible: u32,
        force: f64,
        roue: usize,
    },
    Contact {
        a: u32,
        b: u32,
        force: f64,
    },
    Choc {
        id: u32,
        force: f64,
        obstacle: String,
        acteur: u32,
    },
    Conduite(u32, Evenement),
}
/// Le moteur conserve la vitesse lue au début du pas. Les écritures dans
/// le monde physique ne doivent pas changer les calculs des paires suivantes.
#[derive(Debug, PartialEq)]
pub enum Ecriture {
    Vitesse(u32, Point),
    Rotation(u32, Point),
}
type Paire = (u32, u32);
fn paire(a: u32, b: u32) -> Paire {
    (a.min(b), a.max(b))
}
fn norme([x, y, z]: Point) -> f64 {
    hypot3(x, y, z)
}
struct Grappe {
    a: u32,
    b: u32,
    total: Point,
    impact: Pression,
}
#[derive(Default)]
pub struct Collisions {
    pub chocs: BTreeMap<Paire, f64>,
    pub envols: BTreeMap<Paire, f64>,
    pub obstacles: BTreeMap<(u32, u32), f64>,
    index: BTreeMap<Paire, usize>,
    grappes: Vec<Grappe>,
}
pub struct Monde<'a> {
    /// Clés physiques, distinctes des identifiants de course.
    pub voitures: &'a mut BTreeMap<u32, Vehicule>,
    pub solides: &'a BTreeMap<u32, Solide>,
    pub roues: &'a [Roue; 4],
    pub signaux: &'a mut Vec<Signal>,
    pub ecritures: &'a mut Vec<Ecriture>,
}
impl Collisions {
    /// Premier ordre rencontré, conservé pour les outils de suivi de PhysX.
    pub fn impacts(&self) -> impl Iterator<Item = (u32, u32, Point, Pression)> + '_ {
        self.grappes.iter().map(|g| (g.a, g.b, g.total, g.impact))
    }

    pub fn traiter(&mut self, temps: f64, pas: u64, contacts: &[Contact], monde: Monde<'_>) {
        let Monde {
            voitures,
            solides,
            roues,
            signaux,
            ecritures,
        } = monde;
        self.index.clear();
        self.grappes.clear();
        // L'ordre de la Map JavaScript est celui du premier contact reçu.
        for c in contacts {
            if !voitures.contains_key(&c.a) && !voitures.contains_key(&c.b) {
                continue;
            }
            let i = *self.index.entry(paire(c.a, c.b)).or_insert_with(|| {
                self.grappes.push(Grappe {
                    a: c.a,
                    b: c.b,
                    total: [0.; 3],
                    impact: Pression {
                        poids: 0.,
                        p: [0.; 3],
                        n: [0.; 3],
                    },
                });
                self.grappes.len() - 1
            });
            let g = &mut self.grappes[i];
            let poids = norme(c.impulsion);
            g.impact.poids += poids;
            for k in 0..3 {
                g.impact.p[k] += c.position[k] * poids;
                g.impact.n[k] += c.normale[k] * poids;
                g.total[k] += c.impulsion[k];
            }
        }
        for g in &self.grappes {
            let key = paire(g.a, g.b);
            let magnitude = norme(g.total);
            let old = self.chocs.get(&key).copied().unwrap_or(f64::NEG_INFINITY);
            if let (Some(a), Some(b)) = (voitures.get(&g.a), voitures.get(&g.b))
                && let Some(e) = envol(
                    temps,
                    self.envols.get(&key).copied(),
                    &a.chassis,
                    &b.chassis,
                    magnitude,
                    g.impact,
                    roues,
                )
            {
                let (acteur, autre, id, cible) = if e.grimpe_a {
                    (g.a, g.b, a.id, b.id)
                } else {
                    (g.b, g.a, b.id, a.id)
                };
                ecritures.push(Ecriture::Vitesse(acteur, e.vitesse));
                ecritures.push(Ecriture::Rotation(acteur, e.rotation));
                if let Some(reaction) = e.reaction {
                    ecritures.push(Ecriture::Vitesse(autre, reaction));
                }
                self.envols.insert(key, temps);
                signaux.push(Signal::Envol {
                    id,
                    cible,
                    force: e.force,
                    roue: e.roue,
                });
            }
            let mut rival: Option<usize> = None;
            let mut admissible = false;
            for (acteur, autre) in [(g.a, g.b), (g.b, g.a)] {
                let cible = voitures.get(&autre).map(|v| v.id);
                let Some(v) = voitures.get_mut(&acteur) else {
                    continue;
                };
                if v.chassis.distant {
                    continue;
                }
                let id = v.id;
                let force = magnitude / v.masse;
                let solid = solides.get(&autre);
                if let Some(s) = solid {
                    if s.groupe == 1 && g.impact.n[1].abs() > 0.65 * g.impact.poids {
                        continue;
                    }
                    self.obstacles.insert((id, autre), temps);
                    v.etat.rail = ["lisse", "gliss", "mur", "rail", "parapet"]
                        .iter()
                        .any(|mot| s.genre.contains(mot));
                }
                if force < 0.35 {
                    continue;
                }
                admissible = true;
                if temps - old < 0.22 {
                    continue;
                }
                if let Some(b) = cible {
                    if let Some(i) = rival {
                        if let Signal::Contact { force: f, .. } = &mut signaux[i] {
                            *f = f.max(force);
                        }
                    } else {
                        rival = Some(signaux.len());
                        signaux.push(Signal::Contact { a: id, b, force });
                    }
                } else {
                    let obstacle = solid
                        .map(|s| s.genre.as_str())
                        .filter(|s| !s.is_empty())
                        .unwrap_or("debris")
                        .to_owned();
                    signaux.push(Signal::Choc {
                        id,
                        force,
                        obstacle,
                        acteur: autre,
                    });
                }
                let loc = zone_impact(&v.chassis, g.impact);
                for e in v.etat.subir_choc(force, Some(loc)) {
                    signaux.push(Signal::Conduite(id, e));
                }
                if v.joueur
                    && let Some(e) = v.etat.annuler_derive()
                {
                    signaux.push(Signal::Conduite(id, e));
                }
                v.etat.choc = 0.4;
            }
            if admissible {
                self.chocs.insert(key, temps);
            }
        }
        if pas.is_multiple_of(120) {
            self.chocs.retain(|_, t| temps - *t <= 2.);
            self.envols.retain(|_, t| temps - *t <= 2.);
        }
    }
}
