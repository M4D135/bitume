//! Abri d'un point sous les ouvrages couverts et leurs débords dessinés.
//! Les boîtes évitent seulement des rayons : la décision vient des solides.
use super::math::{cos, max, min, sin};
use crate::chaussee::Route;

/// Ouvrage préparé par `couverts` : son axe est une suite de
/// (x, y, z, abscisse, dévers).
#[derive(Clone, Copy, Debug)]
pub struct Ouvrage<'a> {
    pub mur: f64,
    pub hauteur: f64,
    pub tunnel: bool,
    pub axe: &'a [[f64; 5]],
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Boite {
    pub min: [f64; 3],
    pub max: [f64; 3],
    /// Enveloppe de l'ouvrage, et non d'un portail.
    pub logique: bool,
}
impl Boite {
    fn contient(&self, p: [f64; 3]) -> bool {
        (0..3).all(|k| p[k] >= self.min[k] && p[k] <= self.max[k])
    }
}
/// Enveloppes des ouvrages, puis des portails de chaque tunnel.
pub fn boites<R: Route>(route: &R, ouvrages: &[Ouvrage]) -> Vec<Boite> {
    let mut boites: Vec<Boite> = ouvrages
        .iter()
        .map(|o| {
            let (mut bas, mut haut) = ([f64::INFINITY; 3], [f64::NEG_INFINITY; 3]);
            let mut devers = 0.;
            for a in o.axe {
                for j in 0..3 {
                    bas[j] = min(bas[j], a[j]);
                    haut[j] = max(haut[j], a[j]);
                }
                devers = max(devers, sin(a[4]).abs() * o.mur);
            }
            let marge = o.mur + 3.;
            for j in [0, 2] {
                bas[j] -= marge;
                haut[j] += marge;
            }
            bas[1] -= 0.12 + devers;
            haut[1] += o.hauteur + 2. + devers;
            Boite {
                min: bas,
                max: haut,
                logique: true,
            }
        })
        .collect();
    for o in ouvrages.iter().filter(|o| o.tunnel) {
        for bout in [o.axe.first(), o.axe.last()].into_iter().flatten() {
            let q = route.relever(bout[3]);
            let (ca, sa) = (cos(q.cap).abs(), sin(q.cap).abs());
            let (lateral, longitudinal) = (o.mur + 14.3, 2.01);
            let ex = ca * longitudinal + sa * lateral;
            let ez = sa * longitudinal + ca * lateral;
            boites.push(Boite {
                min: [q.x - ex, q.y - 0.26, q.z - ez],
                max: [q.x + ex, q.y + max(o.hauteur + 8., 15.25) + 0.01, q.z + ez],
                logique: false,
            });
        }
    }
    boites
}
/// Vrai sous un toit dessiné. `lancer` envoie un rayon vertical de la
/// longueur donnée sur les toits statiques et rend le genre du solide touché.
pub fn sous_toit<'g>(
    p: [f64; 3],
    boites: &[Boite],
    lancer: impl FnOnce([f64; 3], f64) -> Option<&'g str>,
) -> bool {
    let distance = boites
        .iter()
        .filter(|b| b.contient(p))
        .fold(0., |d, b| max(d, b.max[1] - p[1]));
    distance > 0.01
        && matches!(
            lancer(p, distance),
            Some("voute-tunnel" | "voute-galerie" | "portail-tunnel")
        )
}
/// L'abri `logique` de `couverts` décide de l'intérieur ; la sonde complète
/// seulement les débords du toit.
pub fn abri_couverts<'g>(
    logique: bool,
    p: [f64; 3],
    boites: &[Boite],
    lancer: impl FnOnce([f64; 3], f64) -> Option<&'g str>,
) -> bool {
    logique || sous_toit(p, boites, lancer)
}
