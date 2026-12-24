//! Sol de Marseille hors des parcs : calcaire clair et garrigue sèche à la place du vert de prairie du Web.
use crate::circuit::{Parcours, arrondi, max, min};
use crate::decor::Objet;
use crate::decor::noyau::{Index, Periode};

const ROCHE: [f64; 3] = [0.272, 0.254, 0.214];
const TOUFFE: [f64; 3] = [0.098, 0.110, 0.056];
const DALLAGE: [f64; 3] = [0.212, 0.203, 0.185];

/// `x | 0` : partie entière modulo 2³², zéro pour un nombre non fini.
pub(super) fn entier32(x: f64) -> u32 {
    if x.is_finite() {
        x.trunc().rem_euclid(4_294_967_296.) as u32
    } else {
        0
    }
}
fn tirage(a: f64, b: f64) -> f64 {
    let mut h = entier32(a).wrapping_mul(2_654_435_761) ^ entier32(b).wrapping_mul(40_503);
    h = (h >> 16 ^ h).wrapping_mul(0x045d_9f3b);
    h = (h >> 16 ^ h).wrapping_mul(0x045d_9f3b);
    f64::from((h >> 16 ^ h) & 0x7fff_ffff) / f64::from(0x7fff_ffff)
}
fn lisse(a: f64, b: f64, x: f64) -> f64 {
    let t = max(0., min(1., (x - a) / (b - a)));
    t * t * (3. - 2. * t)
}
fn bruit(x: f64, z: f64) -> f64 {
    let (i, j) = (x.floor(), z.floor());
    let (u, v) = (lisse(0., 1., x - i), lisse(0., 1., z - j));
    (tirage(i, j) * (1. - u) + tirage(i + 1., j) * u) * (1. - v)
        + (tirage(i, j + 1.) * (1. - u) + tirage(i + 1., j + 1.) * u) * v
}

/// Teintes sèches d'une saison le long d'un tracé.
pub struct Garrigue {
    seche: [f64; 3],
    axe: Index,
    pas: f64,
}
impl Garrigue {
    pub fn nouvelle(saison: Periode, c: &Parcours) -> Self {
        let seche = match saison {
            Periode::Printemps => [0.250, 0.245, 0.125],
            Periode::Ete => [0.325, 0.270, 0.160],
            Periode::Automne => [0.290, 0.245, 0.145],
            Periode::Hiver => [0.255, 0.235, 0.140],
        };
        Self {
            seche,
            axe: Index::nouveau(c),
            pas: c.pas,
        }
    }
    /// Teinte d'un sommet en (x, z), de normale verticale `ny` ; vrai en plus là où la garrigue pousse.
    pub fn teindre(
        &self,
        x: f64,
        z: f64,
        ny: f64,
        [r, g, b]: [f64; 3],
        accotement: bool,
    ) -> ([f64; 3], bool) {
        // Part végétale de la teinte : le jaune-vert de l'herbe. Le sable, la roche et les rues n'en ont pas.
        let clair = max(r, g);
        let vif = (min(r, g) - b) / clair;
        let mut vert = max(
            lisse(0.16, 0.34, vif) * lisse(0.90, 0.97, g / r),
            lisse(1.02, 1.25, g / r),
        );
        // Pelouses arrosées des plages du Prado et du parc Borély.
        let arrose = match self.axe.interroger(x, z, 300.).i {
            Some(i) => lisse(4950., 5300., i as f64 * self.pas),
            None => 0.,
        };
        let pente = 1. - ny;
        let mineral = if accotement {
            0.
        } else {
            lisse(0.26, 0.40, min(min(r, g), b))
                * (1. - lisse(0.36, 0.46, (r - b) / clair))
                * (1. - vert)
        };
        vert *= 1. - 0.72 * arrose;
        if vert <= 0. && mineral <= 0. {
            return ([r, g, b], false);
        }
        let large = bruit(x * 0.021, z * 0.021);
        let fin = bruit(x * 0.061 + 7.3, z * 0.061 - 3.1);
        let grain = tirage(arrondi(x), arrondi(z));
        let maquis = bruit(x * 0.034 - 11., z * 0.034 + 5.);
        let pierre = if accotement {
            0.15 * fin
        } else {
            min(
                0.90,
                0.80 * lisse(0.48, 0.80, 0.45 * large + 0.55 * fin + 1.1 * (1. - ny))
                    + 0.5 * lisse(0.25, 0.48, clair),
            )
        };
        let kermes = if accotement {
            0.25 * grain
        } else {
            0.85 * lisse(0.46, 0.66, 0.5 * maquis + 0.5 * grain) * (1. - 0.60 * pierre)
        };
        // Roche nue des talus, dallage à plat ; un peu d'herbe sèche sur les replats des pentes.
        let talus = lisse(0.02, 0.12, pente);
        let herbe = 0.45 * talus * (1. - lisse(0.25, 0.45, pente)) * lisse(0.42, 0.70, fin);
        let teinte = std::array::from_fn(|k| {
            let t = [r, g, b][k];
            let mut q = self.seche[k] + (ROCHE[k] - self.seche[k]) * pierre;
            q += (TOUFFE[k] - q) * kermes;
            if accotement {
                q *= 0.74;
            }
            let mut m = (ROCHE[k] * talus + DALLAGE[k] * (1. - talus)) * (0.84 + 0.32 * large);
            m += (self.seche[k] - m) * herbe;
            t + (q * (0.92 + 0.16 * grain) - t) * vert + (0.10 * t + 0.90 * m - t) * mineral
        });
        let pousse = max(vert * (0.45 + 0.55 * talus), mineral * talus) * (1. - arrose);
        (teinte, !accotement && pousse * (0.40 + 1.1 * maquis) > 0.42)
    }
}
/// Matière du sol de la ville hors accotements : la même couche, entrouverte où pousse la garrigue.
pub fn sol_ville(maquis: bool) -> f64 {
    if maquis { 25.375 } else { 25.25 }
}
/// Blocs du rivage et quai de Rive-Neuve : presque blancs sur le Web, ils prennent la pierre des talus.
pub fn pierre_ville(o: &Objet) -> [f64; 3] {
    let ton = if o.forme.starts_with("bitume-lieu-galet") {
        0.40
    } else if o.forme == "box" && o.mat == 23.125 && o.s[0] > 20. && o.s[1] < 4. {
        0.36
    } else {
        return o.couleur;
    };
    o.couleur.map(|x| x * ton)
}
