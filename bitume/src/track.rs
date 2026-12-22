//! Profil de la chaussée p65. Chaque station est un tableau de 12 f64 little-endian.
use ferro::dynamics::{angle, ramener};
#[derive(Clone, Copy, Debug)]
pub struct Circuit {
    pub nom: &'static str,
    pub id: &'static str,
    pub pas: f64,
    pub longueur: f64,
    pub fin: f64,
    pub largeur: f64,
    pub ouvert: bool,
    data: &'static [u8],
}
include!("catalogue.rs");
#[derive(Clone, Copy, Debug, Default)]
pub struct Point {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub cap: f64,
    pub courbure: f64,
    pub pente: f64,
    pub devers: f64,
    pub ligne: f64,
    pub vitesse: f64,
    pub limite_g: f64,
    pub limite_d: f64,
    pub vibreur: u8,
}
impl Circuit {
    pub fn ramener(&self, s: f64) -> f64 {
        if self.ouvert {
            s.clamp(0., self.longueur - self.pas)
        } else {
            ramener(s, self.longueur)
        }
    }
    pub fn ecart(&self, s: f64, t: f64) -> f64 {
        if self.ouvert {
            t - s
        } else {
            (t - s + self.longueur / 2.).rem_euclid(self.longueur) - self.longueur / 2.
        }
    }
    pub fn grille(&self, i: usize) -> f64 {
        if self.id == "ovale-des-forges" {
            -10. - 10. * (i / 2) as f64 - 0.6 * (i % 2) as f64
        } else {
            -10. - 8. * i as f64
        }
    }
    pub(crate) fn station(&self, i: usize) -> [f64; 12] {
        let start = i * 96;
        let mut out = [0.; 12];
        for (v, b) in out
            .iter_mut()
            .zip(self.data[start..start + 96].chunks_exact(8))
        {
            *v = f64::from_le_bytes(b.try_into().unwrap());
        }
        out
    }
    pub fn echantillon(&self, s: f64) -> Point {
        let n = self.data.len() / 96;
        let f = self.ramener(s) / self.pas;
        let i = f.floor() as usize % n;
        let t = f.fract();
        let a = self.station(i);
        let b = self.station((i + 1) % n);
        let mix = |j: usize| a[j] + (b[j] - a[j]) * t;
        let near = if t < 0.5 { a } else { b };
        Point {
            x: mix(0),
            y: mix(1),
            z: mix(2),
            cap: a[3] + angle(b[3] - a[3]) * t,
            courbure: mix(4),
            pente: mix(5),
            devers: mix(6),
            ligne: mix(7),
            vitesse: mix(8),
            limite_g: mix(9),
            limite_d: mix(10),
            vibreur: near[11] as u8,
        }
    }
    pub fn limite(&self, s: f64, cote: f64) -> f64 {
        let p = self.echantillon(s);
        if cote < 0. { p.limite_g } else { p.limite_d }
    }
    pub fn vibreur(&self, s: f64, cote: f64) -> bool {
        self.echantillon(s).vibreur & (if cote < 0. { 1 } else { 2 }) != 0
    }
}
impl Circuit {
    pub fn nombre_stations(&self) -> usize {
        self.data.len() / 96
    }
}
