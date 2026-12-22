//! physique.js, projection sur la chaussée et mise en place d'une monoplace.
use crate::{
    Circuit,
    conduite::Etat,
    suspensions::{Impact, Point, Pose, Roue},
};
#[cfg(feature = "reference-node")]
use ferro::fmath::mac::{atan, atan2, cos, sin, tan};
#[cfg(not(feature = "reference-node"))]
use ferro::fmath::navigateur::{atan, atan2, cos, sin};
#[cfg(not(feature = "reference-node"))]
use ferro::fmath::tan;
use ferro::{dynamics::ramener, fmath::hypot2};

/// Les rayons appartiennent au circuit. On ne calcule ceux d'une station
/// que la première fois qu'un véhicule s'en approche.
pub struct Projecteur<'a> {
    circuit: &'a Circuit,
    rayons: Vec<f64>,
}
impl<'a> Projecteur<'a> {
    pub fn nouveau(circuit: &'a Circuit) -> Self {
        Self {
            circuit,
            rayons: vec![0.; circuit.nombre_stations()],
        }
    }
    fn rayon2(&mut self, sommet: usize) -> f64 {
        if self.rayons[sommet] != 0. {
            return self.rayons[sommet];
        }
        let c = self.circuit;
        let [x, _, z, ..] = c.station(sommet);
        let mut distance2 = f64::INFINITY;
        let mut echelle = 1f64;
        let borne = |a: f64, b: f64| 0f64.max(a.min(b)).max(-a.max(b));
        segments(c, sommet, 12, |k, _, [a, b], [d, e]| {
            if k.abs_diff(sommet as isize) <= 3 {
                return;
            }
            let [ax, bx, az, bz] = [a - x, d - x, b - z, e - z];
            let dx = borne(ax, bx);
            let dz = borne(az, bz);
            distance2 = distance2.min(dx * dx + dz * dz);
            echelle = echelle
                .max(ax.abs())
                .max(bx.abs())
                .max(az.abs())
                .max(bz.abs());
        });
        let marge = 1e-6 + 1e-12 * (echelle + x.abs() + z.abs());
        let rayon = 0.5 * distance2.sqrt() - marge;
        self.rayons[sommet] = if rayon > 0. { rayon * rayon } else { -1. };
        self.rayons[sommet]
    }
    /// Renvoie l'abscisse curviligne et le décalage signé. Le test de
    /// proximité limite la recherche à sept segments sans changer les égalités.
    pub fn projeter(&mut self, x: f64, z: f64, s: f64) -> [f64; 2] {
        let c = self.circuit;
        let n = c.nombre_stations();
        let centre = (ramener(s, c.longueur) / c.pas).floor() as usize;
        let sommet = centre.min(n - 1);
        let [a, _, b, ..] = c.station(sommet);
        let (dx, dz) = (x - a, z - b);
        let marge = dx.abs() + dz.abs() + 1.;
        let [xmin, xmax, zmin, zmax] = [x - marge, x + marge, z - marge, z + marge];
        let certifie = n > 25 && centre == sommet && dx * dx + dz * dz < self.rayon2(sommet);
        let mut meilleur = [f64::INFINITY, s, 0., 0.];
        let chercher = |centre, rayon, meilleur: &mut [f64; 4]| {
            segments(c, centre, rayon, |_, i, [ax, az], [bx, bz]| {
                if ax < xmin && bx < xmin
                    || ax > xmax && bx > xmax
                    || az < zmin && bz < zmin
                    || az > zmax && bz > zmax
                {
                    return;
                }
                let [dx, dz, rx, rz] = [bx - ax, bz - az, x - ax, z - az];
                let l2 = dx * dx + dz * dz;
                let t = if l2 > 0. {
                    ((rx * dx + rz * dz) / l2).clamp(0., 1.)
                } else {
                    0.
                };
                let (ex, ez) = (rx - t * dx, rz - t * dz);
                let d2 = ex * ex + ez * ez;
                if d2 < meilleur[0] {
                    *meilleur = [d2, (i as f64 + t) * c.pas, ez * dx - ex * dz, l2];
                }
            })
        };
        chercher(centre, if certifie { 3 } else { 12 }, &mut meilleur);
        if meilleur[0] > 100. * 100. {
            chercher(n / 2, n.div_ceil(2) - 1, &mut meilleur);
        }
        let [_, s, num, l2] = meilleur;
        [
            ramener(s, c.longueur),
            if l2 > 0. { num / l2.sqrt() } else { 0. },
        ]
    }
}
fn segments(
    c: &Circuit,
    centre: usize,
    rayon: usize,
    mut f: impl FnMut(isize, usize, [f64; 2], [f64; 2]),
) {
    let n = c.nombre_stations() as isize;
    let (a, b) = (
        centre as isize - rayon as isize,
        centre as isize + rayon as isize,
    );
    let (a, b) = if c.ouvert {
        (a.max(0), b.min(n - 2))
    } else {
        (a, b)
    };
    for k in a..=b {
        let i = k.rem_euclid(n) as usize;
        let j = if i + 1 == n as usize { 0 } else { i + 1 };
        let [ax, _, az, ..] = c.station(i);
        let [bx, _, bz, ..] = c.station(j);
        f(k, i, [ax, az], [bx, bz]);
    }
}
#[derive(Clone, Copy)]
pub struct Depart {
    pub pose: Pose,
    pub cap: f64,
}
impl Depart {
    /// Le rappel interroge uniquement le maillage statique du sol, à la verticale.
    pub fn placer(
        c: &Circuit,
        e: &Etat,
        roues: &[Roue; 4],
        mut sonde: impl FnMut(Point, f64) -> Impact,
    ) -> Self {
        let q = c.echantillon(e.s);
        let cap = q.cap + e.psi + e.beta;
        let rel = cap - q.cap;
        let pente = q.pente * cos(rel) - tan(q.devers) * sin(rel);
        let mut tangage = atan(pente);
        let mut devers = atan(q.pente * sin(rel) + tan(q.devers) * cos(rel));
        let x = q.x - sin(q.cap) * e.d;
        let z = q.z + cos(q.cap) * e.d;
        let demi = c.largeur / 2.;
        let d = if c.id == "ovale-des-forges" {
            e.d.clamp(-demi, demi)
        } else {
            e.d
        };
        let mut y = q.y - d * tan(q.devers);
        let sol = sonde([x, y + 5., z], 18.);
        let [nx, ny, nz] = sol.normale;
        if sol.touche && ny > 0.65 {
            let (co, si) = (cos(cap), sin(cap));
            tangage = atan2(-(nx * co + nz * si), ny);
            devers = atan2((-nx * si + nz * co) * cos(tangage), ny);
            y = sol.point[1];
        }
        let mut pose = Pose::nouvelle([x, y, z], cap, tangage, devers);
        for r in roues {
            let [x, h, z] = pose.monde([r.x, r.rayon, r.z]);
            let sol = sonde([x, h + 3., z], 10.);
            if sol.touche {
                y = y.max(sol.point[1] + r.rayon - (h - pose.position[1]) + 0.025);
            }
        }
        pose.position[1] = y;
        Self { pose, cap }
    }
    pub fn lancer_sur_sol(&self, vitesse: f64) -> Point {
        let [x, y, z] = self.pose.tourner([1., 0., 0.]);
        let pente = y / hypot2(x, z);
        let inv = 1. / hypot2(1., pente);
        [
            cos(self.cap) * vitesse * inv,
            pente * vitesse * inv,
            sin(self.cap) * vitesse * inv,
        ]
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn stations_et_appuis() {
        for c in &crate::CIRCUITS {
            let mut p = Projecteur::nouveau(c);
            for i in [0, 5, c.nombre_stations() / 2, c.nombre_stations() - 2] {
                let s = i as f64 * c.pas;
                let q = c.echantillon(s);
                let a = p.projeter(q.x, q.z, s);
                assert!(a[1].abs() < 1e-8);
                assert_eq!(a, p.projeter(q.x, q.z, s));
                let e = Etat::new(s, 0.);
                let mut n = 0;
                let d =
                    Depart::placer(c, &e, &crate::suspensions::monoplace(600., 0.44), |_, _| {
                        n += 1;
                        Impact::default()
                    });
                assert_eq!(n, 5);
                let [x, y, z] = d.lancer_sur_sol(33.);
                assert!(((x * x + y * y + z * z).sqrt() - 33.).abs() < 1e-10);
            }
        }
    }
}
