//! Normales du ruban de piste construit par le décor : différence centrée
//! entre les deux rangées voisines du maillage.
use crate::meteo::math::{borner, cos, max, min, ou_zero, sin, tan};
use crate::track::Circuit;

/// Rangée du maillage : station, tangente et droite de la piste.
#[derive(Clone, Copy, Debug)]
pub struct Cadre {
    pub i: usize,
    pub t: [f64; 3],
    pub r: [f64; 3],
}
/// Rangée préparée, à interroger pour chacun de ses sommets.
#[derive(Clone, Copy, Debug)]
pub struct Rangee {
    cadre: Cadre,
    demi: f64,
    largeur_bord: f64,
    d: [f64; 3],
    dr: [f64; 2],
    pente: f64,
    devers: f64,
    gauche: f64,
    droite: f64,
}
impl Rangee {
    /// `None` si la station n'existe pas.
    pub fn preparer(c: &Circuit, cadre: Cadre, largeur_bord: f64, marche: f64) -> Option<Self> {
        let (i, n) = (cadre.i, c.nombre_stations());
        if i >= n {
            return None;
        }
        // Une extrémité de spéciale n'a qu'une voisine.
        let avant = match i {
            0 if c.ouvert => i,
            0 => n - 1,
            _ => i - 1,
        };
        let apres = match i + 1 {
            j if j < n => j,
            _ if c.ouvert => i,
            _ => 0,
        };
        let (a, b) = (c.station(avant), c.station(apres));
        let bit = |s: &[f64; 12], k: u8| f64::from(s[11] as u8 >> k & 1);
        Some(Self {
            cadre,
            demi: c.largeur / 2.,
            largeur_bord,
            d: [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
            dr: [sin(a[3]) - sin(b[3]), cos(b[3]) - cos(a[3])],
            pente: c.station(i)[5],
            devers: tan(b[6]) - tan(a[6]),
            gauche: (bit(&b, 0) - bit(&a, 0)) * marche,
            droite: (bit(&b, 1) - bit(&a, 1)) * marche,
        })
    }
    /// Normale au décalage `d` de l'axe. En virage, un mètre d'axe n'est pas
    /// un mètre au bord intérieur.
    pub fn normale(&self, d: f64, transverse: f64, bord: bool) -> [f64; 3] {
        let Cadre { t, r, .. } = self.cadre;
        let x = self.d[0] + d * self.dr[0];
        let z = self.d[2] + d * self.dr[1];
        let avance = x * t[0] + z * t[2];
        let travers = x * r[0] + z * r[2];
        let mut hauteur = self.d[1] - max(-self.demi, min(self.demi, d)) * self.devers;
        if bord {
            let part = borner((d.abs() - self.demi) / self.largeur_bord, 0., 1.);
            hauteur += part * if d < 0. { self.gauche } else { self.droite };
        }
        let pente = if avance > 1e-5 {
            (hauteur - transverse * travers) / avance
        } else {
            ou_zero(self.pente)
        };
        let ny = 1. / (1. + pente * pente + transverse * transverse).sqrt();
        [
            -(pente * t[0] + transverse * r[0]) * ny,
            ny,
            -(pente * t[2] + transverse * r[2]) * ny,
        ]
    }
}
