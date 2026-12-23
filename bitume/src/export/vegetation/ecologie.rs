//! Répartition des prairies et des bosquets : un champ de bruit déterministe, indépendant de la route.
use crate::export::animaux::formes::lisse;

fn socle(biome: &str) -> u32 {
    match biome {
        "cote" => 0x6c8e_19f3,
        "montagne" => 0x438d_b527,
        "baikal" => 0x71cd_923f,
        _ => 0x25ab_3d71,
    }
}
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Richesse {
    pub herbe: f64,
    pub fleurs: f64,
    pub boisement: f64,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Ecologie {
    graine: u32,
    /// Seuils d'ouverture du paysage.
    ouverture: [f64; 2],
    /// Rotation et décalage du domaine : les axes de la maille ne se voient pas.
    rotation: [f64; 2],
    origine: [f64; 2],
}
impl Ecologie {
    pub fn nouvelle(graine: u32, biome: &str) -> Self {
        let g = graine ^ socle(biome);
        let [co, si] = if g & 1 != 0 { [0.8, 0.6] } else { [0.6, 0.8] };
        let mut e = Self {
            graine: g,
            ouverture: match biome {
                "foret" => [0.20, 0.46],
                "baikal" => [0.24, 0.51],
                _ => [0.38, 0.62],
            },
            rotation: [co, if g & 2 != 0 { -si } else { si }],
            origine: [0.; 2],
        };
        e.origine = [e.hache(17., 43., 5) * 8192., e.hache(71., 11., 7) * 8192.];
        e
    }
    fn hache(&self, x: f64, z: f64, sel: u32) -> f64 {
        let h = (x as i64 as u32).wrapping_mul(374_761_393)
            ^ (z as i64 as u32).wrapping_mul(668_265_263)
            ^ self.graine
            ^ sel;
        let h = (h ^ h >> 13).wrapping_mul(1_274_126_177);
        f64::from(h ^ h >> 16) / 4_294_967_296.
    }
    fn bruit(&self, x: f64, z: f64, sel: u32) -> f64 {
        let (ix, iz) = (x.floor(), z.floor());
        let doux = |t: f64| t * t * t * (t * (t * 6. - 15.) + 10.);
        let (u, v) = (doux(x - ix), doux(z - iz));
        let (a, b) = (self.hache(ix, iz, sel), self.hache(ix + 1., iz, sel));
        let c = self.hache(ix, iz + 1., sel);
        let d = self.hache(ix + 1., iz + 1., sel);
        a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
    }
    pub fn richesse(&self, x: f64, z: f64) -> Richesse {
        if !x.is_finite() || !z.is_finite() {
            return Richesse::default();
        }
        let ([co, si], [ox, oz]) = (self.rotation, self.origine);
        let (rx, rz) = (x * co - z * si + ox, x * si + z * co + oz);
        let px = rx + (self.bruit(rx / 510., rz / 510., 31) - 0.5) * 170.;
        let pz = rz + (self.bruit((rx + 713.) / 430., (rz - 319.) / 430., 47) - 0.5) * 170.;
        let paysage = 0.78 * self.bruit(px / 280., pz / 280., 101)
            + 0.22 * self.bruit(px / 610., pz / 610., 131);
        let ouverture = lisse(self.ouverture[0], self.ouverture[1], paysage);
        let poche = self.bruit(px / 63., pz / 63., 173);
        let fin = self.bruit(rx / 15., rz / 15., 211);
        let prairie = ouverture * lisse(0.35, 0.65, poche * 0.83 + fin * 0.17);
        let bois = 0.74 * self.bruit((px - 419.) / 109., (pz + 227.) / 109., 251)
            + 0.26 * self.bruit(rx / 39., rz / 39., 281);
        let herbe = lisse(0.18, 0.94, prairie);
        let boisement = ouverture * lisse(0.36, 0.67, bois);
        let massif = lisse(
            0.40,
            0.68,
            self.bruit((px + 179.) / 34., (pz - 311.) / 34., 307),
        );
        Richesse {
            herbe,
            fleurs: herbe * massif * (1. - boisement * 0.40),
            boisement,
        }
    }
}
