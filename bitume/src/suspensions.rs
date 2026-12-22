//! physique.js, suspension et appui sur trois sondes par pneu. Les ancrages sont en coordonnées monde.
use crate::conduite::{Pneus, Surface};
#[cfg(feature = "reference-node")]
use ferro::fmath::mac::{cos, sin, tan};
#[cfg(not(feature = "reference-node"))]
use ferro::fmath::{
    navigateur::{cos, sin},
    tan,
};

pub type Point = [f64; 3];
#[derive(Clone, Copy, Default)]
pub struct Auto {
    pub cg: Point,
    pub omega: Point,
    pub vitesse: Point,
    pub haut: Point,
    pub avant: Point,
    pub droite: Point,
    pub s: f64,
    pub d: f64,
    pub cap: f64,
    pub y: f64,
    pub devers: f64,
    pub braquage: f64,
    pub masse: f64,
    pub repartition: f64,
    pub au_sol: usize,
    pub surface: u32,
    pub en_l_air: f64,
    pub saut_physx: Option<f64>,
}
#[derive(Clone, Copy, Default)]
pub struct Impact {
    pub touche: bool,
    pub distance: f64,
    pub point: Point,
    pub normale: Point,
    pub surface: u32,
}
pub const HERBE: u32 = 0;
pub const VIBREUR: u32 = 1;
pub const PISTE: u32 = 2;
#[derive(Clone, Copy, Default)]
pub struct Roue {
    pub ancrage: Point,
    pub x: f64,
    pub z: f64,
    pub rayon: f64,
    pub largeur: f64,
    pub raideur: f64,
    pub cassee: bool,
    pub distant: Option<f64>,
    pub hauteur_forme: f64,
    pub braquage_forme: f64,
    pub impact: Impact,
    pub distance: f64,
    pub decalage: f64,
    pub charge: f64,
    pub capacite: f64,
    pub fx: f64,
    pub fy: f64,
    pub surface: u32,
    pub point: Point,
    pub normale: Point,
    pub tangente: Point,
    pub droite: Point,
    pub vitesse: Point,
}
pub trait Sol {
    fn sonder(
        &mut self,
        roue: usize,
        j: usize,
        origine: Point,
        direction: Point,
        portee: f64,
    ) -> Impact;
    fn hauteur_vibreur(&self, s: f64, d: f64) -> f64;
    fn forme(&mut self, roue: usize, y: f64, qy: f64, qw: f64);
}

pub fn vitesse_point(a: &Auto, point: Point) -> Point {
    let r0 = point[0] - a.cg[0];
    let r1 = point[1] - a.cg[1];
    let r2 = point[2] - a.cg[2];
    let w = a.omega;
    let v = a.vitesse;
    let mut out = [0.0f64; 3];
    out[0] = v[0] + w[1] * r2 - w[2] * r1;
    out[1] = v[1] + w[2] * r0 - w[0] * r2;
    out[2] = v[2] + w[0] * r1 - w[1] * r0;
    out
}

const PROFIL_MASSE: f64 = 600.0;
const PROFIL_COURSE_REPOS: f64 = 0.08;
const PROFIL_COURSE_LIBRE: f64 = 0.105;
const PROFIL_COURSE_MAX: f64 = 0.17;
const PROFIL_AMORTISSEMENT: f64 = 0.64;
const PROFIL_FORCE_MAX_ROUE: f64 = 30000.0;
const PATCH: i32 = 3;
const DEMI_PATCH: f64 = 0.3;

fn clamp(x: f64, a: f64, b: f64) -> f64 {
    if x < a {
        a
    } else if x > b {
        b
    } else {
        x
    }
}

pub fn suspensions(a: &mut Auto, roues: &mut [Roue; 4], sol: &mut impl Sol, dt: f64) {
    let mut nb: usize = 0;
    let mut dominant: f64 = -1.0;
    let mut surface: u32 = HERBE;
    let dir = [-a.haut[0], -a.haut[1], -a.haut[2]];
    let braque = a.braquage;
    let ca = cos(braque);
    let sa = sin(braque);
    let ct = cos(a.cap);
    let st = sin(a.cap);
    let fwd = a.avant;
    let rgt = a.droite;
    let t_av = fwd[0] * ct + fwd[2] * st;
    let f_av = fwd[2] * ct - fwd[0] * st;
    let t_lat = rgt[0] * ct + rgt[2] * st;
    let l_lat = rgt[2] * ct - rgt[0] * st;
    let devers = tan(a.devers);
    for (i, roue) in roues.iter_mut().enumerate() {
        let anchor = roue.ancrage;
        let (cd, sd, braquage) = if i < 2 {
            (ca, sa, braque)
        } else {
            (1.0, 0.0, 0.0)
        };
        let lx = rgt[0] * cd - fwd[0] * sd;
        let ly = rgt[1] * cd - fwd[1] * sd;
        let lz = rgt[2] * cd - fwd[2] * sd;
        let s_roue = a.s + roue.x * t_av + roue.z * t_lat;
        let d_roue = a.d + roue.x * f_av + roue.z * l_lat;
        let masse_roue = a.masse
            * (if i < 2 {
                a.repartition
            } else {
                1.0 - a.repartition
            })
            / 2.0;
        let amort = 2.0 * (roue.raideur * masse_roue).sqrt() * PROFIL_AMORTISSEMENT;
        let decal_max = DEMI_PATCH * roue.largeur;
        let mut charge = 0.0f64;
        let mut pxx = 0.0f64;
        let mut pyy = 0.0f64;
        let mut pzz = 0.0f64;
        let mut nx = 0.0f64;
        let mut ny = 0.0f64;
        let mut nz = 0.0f64;
        let mut meilleure = 0.0f64;
        let mut surface_roue = HERBE;
        roue.charge = 0.0;
        roue.capacite = 0.0;
        roue.fx = 0.0;
        roue.fy = 0.0;
        for j in 0..PATCH {
            let jj = j as f64;
            let decal = (jj - 1.0) * decal_max;
            let from = [
                anchor[0] + lx * decal,
                anchor[1] + ly * decal,
                anchor[2] + lz * decal,
            ];
            let hit = sol.sonder(i, j as usize, from, dir, roue.rayon + PROFIL_COURSE_MAX);
            let incidence = if hit.touche {
                hit.normale[0] * a.haut[0] + hit.normale[1] * a.haut[1] + hit.normale[2] * a.haut[2]
            } else {
                1.0
            };
            let axial = if hit.touche {
                hit.normale[0] * lx + hit.normale[1] * ly + hit.normale[2] * lz
            } else {
                0.0
            };
            let support = roue.rayon * (0.0f64.max(1.0 - axial * axial)).sqrt()
                + roue.largeur * 0.5 * axial.abs();
            let rayon = if hit.touche && incidence > 0.35 {
                support / incidence
            } else {
                roue.rayon
            };
            let mut distance = if hit.touche {
                hit.distance
            } else {
                roue.rayon + PROFIL_COURSE_MAX
            };
            let mut gx = if hit.touche { hit.point[0] } else { from[0] };
            let mut gy = if hit.touche { hit.point[1] } else { from[1] };
            let mut gz = if hit.touche { hit.point[2] } else { from[2] };
            let surf = if hit.touche { hit.surface } else { HERBE };
            if hit.touche && surf == VIBREUR && incidence > 0.35 && a.haut[1] >= 0.15 {
                let s_j = s_roue + decal * (lx * ct + lz * st);
                let d_j = d_roue + decal * (lz * ct - lx * st);
                let t_sol =
                    (from[1] - (a.y - d_j * devers + sol.hauteur_vibreur(s_j, d_j))) / a.haut[1];
                if t_sol.is_finite() && t_sol > 0.0 {
                    distance = t_sol;
                    gx = from[0] + dir[0] * t_sol;
                    gy = from[1] - a.haut[1] * t_sol;
                    gz = from[2] + dir[2] * t_sol;
                }
            }
            if j == 1 {
                roue.impact = hit;
                roue.distance = distance;
                roue.decalage = if let Some(v) = roue.distant {
                    v
                } else {
                    clamp(PROFIL_COURSE_REPOS - (distance - rayon), -0.085, 0.075)
                };
                let hauteur = roue.rayon + roue.decalage;
                if !((hauteur - roue.hauteur_forme).abs() < 0.00025
                    && (braquage - roue.braquage_forme).abs() < 0.0007)
                {
                    // La forme arrière reste droite dans le seuil, mais le jeu applique le même quaternion aux quatre formes.
                    sol.forme(i, hauteur, -sin(braque / 2.0), cos(braque / 2.0));
                    roue.hauteur_forme = hauteur;
                    roue.braquage_forme = braquage;
                }
            }
            if !hit.touche
                || incidence < 0.35
                || a.haut[1] < 0.15
                || hit.normale[1] < 0.12
                || roue.cassee
            {
                continue;
            }
            let nrm_sonde = hit.normale;
            let gp = [gx, gy, gz];
            let vp = vitesse_point(a, gp);
            if j == 1 {
                roue.vitesse = vp;
            }
            let vitesse = vp[0] * nrm_sonde[0] + vp[1] * nrm_sonde[1] + vp[2] * nrm_sonde[2];
            let compression = PROFIL_COURSE_LIBRE - (distance - rayon);
            let part = if compression > 0.0 {
                clamp(
                    roue.raideur / (PATCH as f64) * compression - amort / (PATCH as f64) * vitesse,
                    0.0,
                    PROFIL_FORCE_MAX_ROUE * a.masse / PROFIL_MASSE / (PATCH as f64),
                )
            } else {
                0.0
            };
            if part <= 0.0 {
                continue;
            }
            charge += part;
            pxx += part * gx;
            pyy += part * gy;
            pzz += part * gz;
            nx += part * nrm_sonde[0];
            ny += part * nrm_sonde[1];
            nz += part * nrm_sonde[2];
            if part > meilleure {
                meilleure = part;
                surface_roue = surf;
            }
        }
        roue.charge = charge;
        if charge > 0.0 {
            nb += 1;
            roue.point = [pxx / charge, pyy / charge, pzz / charge];
            let norme = (nx * nx + ny * ny + nz * nz).sqrt();
            let norme = if norme != 0.0 { norme } else { 1.0 };
            let nrm = [nx / norme, ny / norme, nz / norme];
            roue.normale = nrm;
            roue.surface = surface_roue;
            if charge > dominant {
                surface = surface_roue;
                dominant = charge;
            }
            let dot = a.avant[0] * nrm[0] + a.avant[1] * nrm[1] + a.avant[2] * nrm[2];
            let mut tan = [
                a.avant[0] - nrm[0] * dot,
                a.avant[1] - nrm[1] * dot,
                a.avant[2] - nrm[2] * dot,
            ];
            let mut len = (tan[0] * tan[0] + tan[1] * tan[1] + tan[2] * tan[2]).sqrt();
            if len == 0.0 {
                len = 1.0;
            }
            tan[0] /= len;
            tan[1] /= len;
            tan[2] /= len;
            roue.tangente = tan;
            roue.droite = [
                tan[1] * nrm[2] - tan[2] * nrm[1],
                tan[2] * nrm[0] - tan[0] * nrm[2],
                tan[0] * nrm[1] - tan[1] * nrm[0],
            ];
        }
    }
    a.au_sol = nb;
    a.surface = surface;
    if nb != 0 {
        a.en_l_air = 0.0;
    } else {
        a.en_l_air += dt;
    }
    if let Some(t) = a.saut_physx {
        let nt = t + dt;
        if nb > 0 && nt > 0.1 {
            a.saut_physx = None;
        } else {
            a.saut_physx = Some(nt);
        }
    }
}

#[derive(Clone, Copy)]
pub struct Pose {
    pub position: Point,
    pub quaternion: [f64; 4],
}

impl Pose {
    pub fn nouvelle(position: Point, cap: f64, tangage: f64, roulis: f64) -> Self {
        let (cy, sy) = (cos(cap / 2.), -sin(cap / 2.));
        let (cz, sz) = (cos(tangage / 2.), sin(tangage / 2.));
        let (cx, sx) = (cos(roulis / 2.), sin(roulis / 2.));
        Self {
            position,
            quaternion: [
                cy * cz * sx + sy * sz * cx,
                sy * cz * cx + cy * sz * sx,
                cy * sz * cx - sy * cz * sx,
                cy * cz * cx - sy * sz * sx,
            ],
        }
    }
    pub fn tourner(self, [x, y, z]: Point) -> Point {
        let [qx, qy, qz, qw] = self.quaternion;
        let tx = 2. * (qy * z - qz * y);
        let ty = 2. * (qz * x - qx * z);
        let tz = 2. * (qx * y - qy * x);
        [
            x + qw * tx + qy * tz - qz * ty,
            y + qw * ty + qz * tx - qx * tz,
            z + qw * tz + qx * ty - qy * tx,
        ]
    }
    pub fn monde(self, v: Point) -> Point {
        let p = self.tourner(v);
        std::array::from_fn(|i| p[i] + self.position[i])
    }
}

/// Les cotes physiques restent celles de pneus.js, indépendamment du dessin.
pub fn monoplace(masse: f64, repartition: f64) -> [Roue; 4] {
    crate::pneus::ROUES.map(|r| {
        let part = if r.avant {
            repartition
        } else {
            1. - repartition
        };
        let rayon = r.r;
        Roue {
            x: r.x,
            z: r.z,
            rayon,
            largeur: r.l,
            normale: [0., 1., 0.],
            distance: PROFIL_COURSE_MAX + rayon,
            raideur: masse * 9.81 * part / 2. / (PROFIL_COURSE_LIBRE - PROFIL_COURSE_REPOS),
            hauteur_forme: f64::NAN,
            braquage_forme: f64::NAN,
            ..Default::default()
        }
    })
}

pub fn positionner(a: &mut Auto, roues: &mut [Roue; 4], pose: Pose) {
    a.avant = pose.tourner([1., 0., 0.]);
    a.haut = pose.tourner([0., 1., 0.]);
    a.droite = pose.tourner([0., 0., 1.]);
    a.cg = pose.monde([2.70 * (a.repartition - 0.5), 0.33, 0.]);
    for w in roues {
        w.ancrage = pose.monde([w.x, w.rayon + PROFIL_COURSE_REPOS, w.z]);
    }
}

#[derive(Clone, Copy, Default)]
pub struct Efforts {
    pub avant: [f64; 2],
    pub arriere: [f64; 2],
    pub resistance: [f64; 2],
    pub appui: f64,
    pub retenue: bool,
    pub recuperation: bool,
    pub frein: f64,
    pub gaz: f64,
    pub rapport: i8,
    pub vitesse: f64,
}

#[derive(Clone, Copy)]
pub struct Gomme {
    pub pneus: Pneus,
    pub usure: [f64; 4],
    pub adherence_degats: f64,
    pub chaussee: Surface,
}
impl Gomme {
    pub fn capacite(self, i: usize, w: &Roue, facteur_arriere: f64) -> f64 {
        let mu = match w.surface {
            PISTE => crate::PROFIL.mu_piste,
            VIBREUR => 1.58,
            _ => 0.94,
        };
        crate::PROFIL.adherence(
            mu * self.adherence_degats
                * facteur_arriere
                * self.pneus.adherence(self.chaussee, self.usure[i]),
            w.charge,
        )
    }
}

/// Répartit les efforts du véhicule. Une force sans point agit au centre de gravité.
pub fn appliquer(
    a: &Auto,
    pose: Pose,
    roues: &mut [Roue; 4],
    efforts: Efforts,
    gomme: Gomme,
    dt: f64,
    mut force: impl FnMut(Point, Option<Point>),
) {
    let retenue = efforts.retenue
        || efforts.recuperation
        || (efforts.frein > 0.08
            && efforts.vitesse.abs() < 0.45
            && efforts.gaz == 0.
            && efforts.rapport != -1);
    let poids = roues.iter().map(|w| w.charge).sum::<f64>();
    for i in 0..4 {
        let total = roues[i & 2].capacite + roues[(i & 2) + 1].capacite;
        let w = &mut roues[i];
        if w.charge <= 0. {
            continue;
        }
        let (fx, fy) = if retenue {
            let masse = a.masse * w.charge / poids.max(1.);
            let [x, y, z] = w.vitesse;
            let statique =
                |[u, v, t]: Point| -masse * (x * u + y * v + z * t) / dt + masse * 9.81 * v;
            let mut fx = statique(w.tangente);
            let mut fy = statique(w.droite);
            w.capacite = gomme.capacite(i, w, 1.);
            let effort = ferro::fmath::hypot2(fx, fy);
            if effort > w.capacite {
                fx *= w.capacite / effort;
                fy *= w.capacite / effort;
            }
            (fx, fy)
        } else {
            let [x, y] = if i < 2 {
                efforts.avant
            } else {
                efforts.arriere
            };
            (
                x * w.capacite / total.max(1.),
                y * w.capacite / total.max(1.),
            )
        };
        w.fx = fx;
        w.fy = fy;
        force(
            std::array::from_fn(|j| {
                w.normale[j] * w.charge + w.tangente[j] * fx + w.droite[j] * fy
            }),
            Some(w.point),
        );
    }
    let [rx, ry] = efforts.resistance;
    force(
        std::array::from_fn(|j| a.avant[j] * rx + a.droite[j] * ry),
        None,
    );
    if efforts.appui > 0. {
        let appui = efforts.appui * (0.24 + 0.76 * (a.au_sol as f64 / 4.));
        for (x, part) in [(1.35, 0.45), (-1.35, 1. - 0.45)] {
            force(
                a.haut.map(|v| -v * appui * part),
                Some(pose.monde([x, 0.3, 0.])),
            );
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[derive(Default)]
    struct Plat {
        formes: usize,
        sondes: usize,
    }
    impl Sol for Plat {
        fn sonder(&mut self, _: usize, _: usize, o: Point, _: Point, _: f64) -> Impact {
            self.sondes += 1;
            Impact {
                touche: true,
                point: [o[0], 0., o[2]],
                normale: [0., 1., 0.],
                distance: o[1],
                surface: PISTE,
            }
        }
        fn hauteur_vibreur(&self, _: f64, _: f64) -> f64 {
            unreachable!()
        }
        fn forme(&mut self, _: usize, _: f64, _: f64, _: f64) {
            self.formes += 1;
        }
    }
    #[test]
    fn appui_statique_et_roue_endommagee() {
        let mut a = Auto {
            masse: 600.,
            repartition: 0.44,
            saut_physx: Some(0.099),
            ..Default::default()
        };
        let mut r = monoplace(a.masse, a.repartition);
        let mut sol = Plat::default();
        let pose = Pose::nouvelle([0.; 3], 0., 0., 0.);
        positionner(&mut a, &mut r, pose);
        suspensions(&mut a, &mut r, &mut sol, 1. / 120.);
        assert_eq!((a.au_sol, a.surface, a.saut_physx), (4, PISTE, None));
        assert!((r.iter().map(|w| w.charge).sum::<f64>() - 600. * 9.81).abs() < 1e-10);
        r[0].cassee = true;
        r[3].distant = Some(0.02);
        suspensions(&mut a, &mut r, &mut sol, 1. / 120.);
        assert_eq!((a.au_sol, r[0].charge, r[3].decalage), (3, 0., 0.02));
        assert_eq!((sol.sondes, sol.formes), (24, 5));
    }
    #[test]
    fn devers_arrondi_du_moteur() {
        assert_eq!(
            ferro::fmath::tan(3. / 128.).to_bits(),
            0.02344179247759764_f64.to_bits()
        );
    }
}
