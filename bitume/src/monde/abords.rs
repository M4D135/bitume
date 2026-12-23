//! Relief et rives du décor construit, lus par les plantations. Portage de Abords.hpp.
use super::calcul::{Calcul, V3, borner, min};
use ferro_rendu::V4;

/// Section de tunnel, de galerie ou de stands. `galerie` vaut 2 pour les stands.
#[repr(C)]
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Abri {
    pub debut: f32,
    pub fin: f32,
    pub demi_largeur: f32,
    pub galerie: f32,
}
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct BandeHerbe {
    pub a: V3,
    pub b: V3,
    pub c: V3,
    pub d: V3,
}
/// Quatre saisons, chacune avec les quatre pigments FERRO du quadrilatère ABCD.
#[repr(C, align(16))]
#[derive(Clone, Copy, Default, PartialEq, Eq, Debug)]
pub struct PigmentsHerbe(pub [[u32; 4]; 4]);
/// Pied et hauteur, puis angle, largeur relative, graine et essence.
#[repr(C)]
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Plante {
    pub p: V4,
    pub d: V4,
}
/// Altitude rendue hors de la grille ou sur un nœud immergé.
pub const SANS_SOL: f32 = -1e5;

#[derive(Clone, Default, PartialEq, Debug)]
pub struct Abords {
    pub bandes: Vec<BandeHerbe>,
    pub pigments: Vec<PigmentsHerbe>,
    pub abris: Vec<Abri>,
    pub altitudes: Vec<f32>,
    /// Arbres du décor affiché, pour les postes de caméra.
    pub arbres: Vec<Plante>,
    pub nx: i32,
    pub nz: i32,
    pub x0: f32,
    pub z0: f32,
    pub pas: f32,
}
impl Abords {
    fn dans(&self, s: f32, marge: f32, stands: bool) -> bool {
        self.abris
            .iter()
            .any(|a| (a.galerie == 2.) == stands && s >= a.debut - marge && s < a.fin + marge)
    }
    pub fn stands(&self, s: f32, marge: f32) -> bool {
        self.dans(s, marge, true)
    }
    pub fn couvert(&self, s: f32, marge: f32) -> bool {
        self.dans(s, marge, false)
    }
    /// Facteur de lumière naturelle et d'humidité près des entrées de tunnel.
    /// La marge d'origine est de 6 m.
    pub fn dehors(&self, s: f32, marge: f32) -> f32 {
        let mut part = 1.;
        for a in self.abris.iter().filter(|a| a.galerie != 2.) {
            let d = min(s - a.debut, a.fin - s);
            let k = borner(0.5 - d / (2. * marge), 0., 1.);
            part = min(part, k * k * (3. - 2. * k));
        }
        part
    }
    pub fn altitude<C: Calcul>(&self, x: f32, z: f32) -> f32 {
        let (nx, nz) = (self.nx, self.nz);
        if nx < 2 || nz < 2 {
            return SANS_SOL;
        }
        let (fx, fz) = ((x - self.x0) / self.pas, (z - self.z0) / self.pas);
        if fx < 0. || fz < 0. || fx >= (nx - 1) as f32 || fz >= (nz - 1) as f32 {
            return SANS_SOL;
        }
        let (i, j) = (fx as usize, fz as usize);
        let (u, v) = (fx - i as f32, fz - j as f32);
        let nx = nx as usize;
        let k = j * nx + i;
        let (Some(&[a, b]), Some(&[c, d])) = (
            self.altitudes.get(k..k + 2).and_then(|h| h.first_chunk()),
            self.altitudes
                .get(k + nx..k + nx + 2)
                .and_then(|h| h.first_chunk()),
        ) else {
            return SANS_SOL;
        };
        if min(min(min(a, b), c), d) < -90000. {
            return SANS_SOL;
        }
        let plan = |h: f32, dx: f32, u: f32, dz: f32, v: f32| C::somme(dz, v, C::somme(dx, u, h));
        // Même diagonale alternée que solRendu du décor organique FERRO.
        if (i + j) & 1 != 0 {
            if u + v <= 1. {
                plan(a, b - a, u, c - a, v)
            } else {
                plan(d, c - d, 1. - u, b - d, 1. - v)
            }
        } else if u >= v {
            plan(a, b - a, u, d - b, v)
        } else {
            plan(a, d - c, u, c - a, v)
        }
    }
}
