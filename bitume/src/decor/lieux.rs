//! Rochers organiques et lieux emblématiques des circuits, traduits de `src/lieux.js`.
//!
//! [`Lieux`] garde les formes que l'original bâtit au chargement. [`Lieux::poser`] place les lieux d'un paysage ;
//! ceux des six destinations sont dans [`destinations`].
pub mod arche;
mod calcaire;
pub mod destinations;
mod formes;
mod themes;

use super::calcul::{Hasard, PI, TAU, Vecteur, dans_couvert, inclinaison};
use super::{
    Cadre, Lot, MaillageSolide, Marqueur, Objet, Outils, Proche, Terrain, Triangle, cadre,
};
use crate::circuit::{Maths, Parcours, max, min};
pub use arche::{Arche, Face, Modele};
use formes::{ARCHE_NATURELLE, CALANQUES, GALETS};
use std::sync::Arc;

pub struct Lieux {
    maths: Maths,
    nature: bool,
    formes: Vec<(&'static str, Vec<Triangle>)>,
    arche: Arc<MaillageSolide>,
    pieds: Vec<Vecteur>,
}

impl Lieux {
    /// `nature` : le catalogue Nature de FERRO est chargé, comme dans la page web ; le décor natif s'en passe.
    pub fn nouveau(maths: Maths, nature: bool) -> Self {
        let formes = formes::toutes(maths, nature);
        let (arche, pieds) = formes
            .iter()
            .find(|f| f.0 == ARCHE_NATURELLE)
            .map(|f| formes::arche_solide(&f.1))
            .unwrap_or_default();
        Self {
            maths,
            nature,
            formes,
            arche: Arc::new(arche),
            pieds,
        }
    }
    /// Formes à enregistrer auprès du rendu, dans l'ordre d'origine.
    pub fn formes(&self) -> &[(&'static str, Vec<Triangle>)] {
        &self.formes
    }
    pub fn forme(&self, nom: &str) -> Option<&[Triangle]> {
        let f = self.formes.iter().find(|f| f.0 == nom)?;
        Some(&f.1)
    }

    /// Rocher d'un paysage. Deux blocs à strates remplacent des galets de la Corniche quand Nature est chargée.
    pub fn rocher_pour(&self, theme: &str, graine: u32) -> &'static str {
        let [a, b, c] = GALETS;
        let liste: &[&str] = match theme {
            "calanques" if self.nature => &[CALANQUES[0].0, CALANQUES[1].0, c],
            "desert" => &[a, b, c, "bitume-lieu-dune"],
            "islande" => &["bitume-lieu-rocher-volcan", b, c],
            "montagne" => &["bitume-lieu-rocher-alpin", a, c],
            "asie" => &["bitume-lieu-rocher-calcaire", b, a],
            "baikal" => &[a, b, "bitume-lieu-rocher-alpin"],
            _ => &GALETS,
        };
        let h = (graine ^ 0x045d_9f3b).wrapping_mul(0x27d4_eb2d);
        liste[h as usize % liste.len()]
    }

    /// Lieux emblématiques d'un paysage ; rend leurs repères.
    pub fn poser(&self, c: &Parcours, outils: Outils) -> Vec<Marqueur> {
        let graine = outils
            .secteur
            .and_then(|s| s.graine)
            .or(c.graine)
            .unwrap_or(1);
        let theme = outils
            .secteur
            .map(|s| s.theme.as_str())
            .filter(|t| !t.is_empty())
            .unwrap_or(&c.theme);
        let mut pose = Pose {
            lieux: self,
            m: self.maths,
            c,
            o: outils,
            hasard: Hasard::neuf(graine ^ 0x51a7_c9e3),
            marqueurs: Vec::new(),
        };
        if c.id == "route-des-cimes" {
            pose.cimes();
        } else {
            match theme {
                "" | "foret" => pose.foret(),
                "cote" => pose.cote(),
                "montagne" => pose.montagne(),
                "islande" => pose.islande(),
                "desert" => pose.desert(),
                "asie" => pose.asie(),
                "pacifique" => pose.pacifique(),
                "baikal" => pose.baikal(),
                _ => {}
            }
        }
        pose.marqueurs
    }
}

pub fn pyramide_pour(graine: u32) -> &'static str {
    let h = (graine ^ 0x1b87_3593).wrapping_mul(0x85eb_ca6b);
    if h & 3 == 0 {
        "bitume-lieu-pyramide-degres"
    } else {
        "bitume-lieu-pyramide"
    }
}

/// Voilier à flot : coque, mât et voile. `coque` et `voile` sont les caps des deux.
pub fn ajouter_voilier(objets: &mut Vec<Objet>, x: f64, z: f64, eau: f64, coque: f64, voile: f64) {
    objets.extend([
        Objet::neuf(
            GALETS[0],
            [x, eau + 0.6, z],
            [8.5, 1.8, 3.],
            [0., coque, 0.],
            16.,
            [0.92, 0.91, 0.88],
        ),
        Objet::neuf(
            "cylinder",
            [x, eau + 6.4, z],
            [0.22, 11., 0.22],
            [0.; 3],
            0.,
            [0.72, 0.74, 0.76],
        ),
        Objet::neuf(
            "bitume-lieu-voile",
            [x, eau + 6.8, z],
            [1.4, 9.5, 5.6],
            [0., voile, 0.],
            16.,
            [0.97, 0.96, 0.93],
        ),
    ]);
}

/// Place trouvée à `d` mètres de l'axe, du côté `cote`.
struct Site {
    x: f64,
    z: f64,
    f: Cadre,
    cote: f64,
}
/// Recherche d'une place : fraction du tour, côté préféré, distances, rayon et altitude minimale.
struct Recherche {
    fraction: f64,
    cote: f64,
    distances: [f64; 2],
    rayon: f64,
    eau: Option<f64>,
}

struct Pose<'a, 'b> {
    lieux: &'a Lieux,
    m: Maths,
    c: &'a Parcours,
    o: Outils<'b>,
    hasard: Hasard,
    marqueurs: Vec<Marqueur>,
}

fn bas_de(f: &Cadre, terrain: &dyn Terrain, x: f64, z: f64) -> f64 {
    min(f.y, terrain.sol(x, z))
}
fn sur_pont(c: &Parcours, s: f64) -> bool {
    c.ponts
        .iter()
        .any(|p| s >= p.debut - 45. && s <= p.fin + 45.)
}

impl Pose<'_, '_> {
    /// Échantillons examinés : ceux du secteur, sinon du tour entier.
    fn nombre(&self) -> usize {
        self.o.secteur.map_or(self.c.n, |s| s.n)
    }
    fn cadre(&self, fraction: f64, decalage: i64) -> Cadre {
        let i = match self.o.secteur {
            Some(s) => s.indice(fraction, decalage),
            None => {
                let n = self.c.n as i64;
                ((fraction * n as f64).floor() as i64 % n + decalage + n) % n
            }
        };
        cadre(self.c, i)
    }
    fn loin_du_depart(&self, f: &Cadre, distance: f64) -> bool {
        self.c.ecart(0., f.s).abs() >= distance
    }
    fn libre(&self, x: f64, z: f64, rayon: f64) -> bool {
        let Proche { i: Some(i), d } = (self.o.interroger)(x, z, 220.) else {
            return true;
        };
        let lim = &self.o.limites;
        d >= max(lim.gauche(i, 14.), lim.droite(i, 14.)) + rayon + 10.
    }
    fn bas_emprise(&self, x: f64, z: f64, r: f64) -> f64 {
        let sol = |x, z| self.o.terrain.sol(x, z);
        [
            sol(x, z),
            sol(x + r, z),
            sol(x - r, z),
            sol(x, z + r),
            sol(x, z - r),
        ]
        .into_iter()
        .reduce(min)
        .unwrap_or(f64::NAN)
    }

    /// Portion assez droite et dégagée pour enjamber la route.
    fn passage(&self, fraction: f64, courbure: f64) -> Option<Cadre> {
        let plage = (self.nombre() as f64 * 0.16).floor() as i64;
        for ecart in 0..plage {
            for sens in if ecart == 0 { &[0][..] } else { &[1, -1] } {
                let f = self.cadre(fraction, sens * ecart);
                if self.loin_du_depart(&f, 360.)
                    && !dans_couvert(self.c, f.s, 75.)
                    && !sur_pont(self.c, f.s)
                    && f.k.abs() <= courbure
                {
                    return Some(f);
                }
            }
        }
        self.o.secteur.is_none().then(|| self.cadre(fraction, 0))
    }
    fn site(&self, r: &Recherche) -> Option<Site> {
        let fin = (self.nombre() as f64 * 0.18).floor() as i64;
        for cote in [r.cote, -r.cote] {
            for ecart in (0..fin).step_by(3) {
                let f = self.cadre(r.fraction, ecart);
                if !self.loin_du_depart(&f, 320.) {
                    continue;
                }
                let mut d = r.distances[0];
                while d <= r.distances[1] {
                    let (x, z) = (f.x + f.r[0] * cote * d, f.z + f.r[2] * cote * d);
                    d += 12.;
                    if !self.libre(x, z, r.rayon) {
                        continue;
                    }
                    let y = self.o.terrain.sol(x, z);
                    if r.eau.is_some_and(|eau| y < eau) {
                        continue;
                    }
                    return Some(Site { x, z, f, cote });
                }
            }
        }
        None
    }
    /// Place au-dessus d'une eau assez profonde, sans être au large.
    fn site_eau(&self, fraction: f64, eau: f64, rayon: f64) -> Option<Site> {
        for ecart in (0..self.nombre() as i64).step_by(4) {
            let f = self.cadre(fraction, ecart);
            if !self.loin_du_depart(&f, 320.) {
                continue;
            }
            for cote in [-1., 1.] {
                for pas in 0..=6 {
                    let d = 55. + 18. * f64::from(pas);
                    let (x, z) = (f.x + f.r[0] * cote * d, f.z + f.r[2] * cote * d);
                    if !self.libre(x, z, rayon) {
                        continue;
                    }
                    let y = self.o.terrain.sol(x, z);
                    if y < eau - 0.8 && y > eau - 16. {
                        return Some(Site { x, z, f, cote });
                    }
                }
            }
        }
        None
    }

    fn arche(&self, f: &Cadre, modele: &Modele, piliers: arche::Piliers) -> Arche {
        self.lieux
            .arche_route(f, &self.o.limites, self.o.terrain, modele, piliers)
    }
    /// Pose les objets ; les `n` premiers restent au loin.
    fn deposer(&mut self, objets: Vec<Objet>, n: usize, x: f64, z: f64) {
        if !objets.is_empty() {
            (self.o.ajouter)(Lot::repris(objets, n, x, z));
        }
    }
    fn deposer_tout(&mut self, objets: Vec<Objet>, x: f64, z: f64) {
        self.deposer(objets, usize::MAX, x, z);
    }
    fn marquer(&mut self, nom: &'static str, genre: &'static str, p: Vecteur) {
        self.marqueurs.push(Marqueur::lieu(nom, genre, p));
    }
    fn selon_neige(&self, neige: Vecteur, sec: Vecteur) -> Vecteur {
        if self.o.neige { neige } else { sec }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn formes_fermees_dans_le_cube() {
        let lieux = Lieux::nouveau(Maths::V8, true);
        assert_eq!(lieux.formes().len(), 22);
        for (nom, triangles) in lieux.formes() {
            for p in triangles.iter().flat_map(|t| &t[..3]).flatten() {
                assert!(p.abs() <= 0.5001, "{nom}");
            }
        }
        assert_eq!(lieux.pieds.len(), 22);
        assert_eq!(lieux.arche.sommets.len() % 3, 0);
    }
    #[test]
    fn rochers_par_paysage() {
        let (web, natif) = (
            Lieux::nouveau(Maths::V8, true),
            Lieux::nouveau(Maths::V8, false),
        );
        let calanques: Vec<_> = (0..9).map(|g| web.rocher_pour("calanques", g)).collect();
        assert!(calanques.contains(&"bitume-lieu-calanque-13007"));
        for g in 0..40 {
            let forme = natif.rocher_pour("calanques", g);
            assert!(GALETS.contains(&forme));
            assert_eq!(
                natif.rocher_pour("inconnu", g),
                natif.rocher_pour("foret", g)
            );
        }
    }
}
