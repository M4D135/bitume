//! État de la chaussée au pas de simulation : eau, neige, grêle, gomme
//! déposée sur la ligne roulée et relief des vibreurs.
mod cellules;
mod piste;
pub mod ruban;
use crate::meteo::Meteo;
use crate::meteo::math::{arrondir, borner, cos, max, min, sin};
pub use cellules::{GOMME_CELLULE, GRELE_CELLULE, Gomme, MAX_CELLULES, Tapis};
pub use piste::{Fenetre, Piste, Releve, Route, Trace};
use std::f64::consts::TAU;

/// Épaisseur de tapis qui vaut une couverture pleine.
pub const SEUIL_COUVERTURE: f64 = 0.30;
/// Gomme déposée valant une couverture pleine.
pub const SEUIL_GOMME: f64 = 1.;
/// Plafond de gomme par cellule.
pub const GOMME_MAX: f64 = 3.;
pub const HAUTEUR_VIBREUR: f64 = 0.05;
pub const LARGEUR_VIBREUR: f64 = 1.2;
pub const ONDULATION_VIBREUR: f64 = 0.10;
pub const LONGUEUR_ONDE_VIBREUR: f64 = 2.4;

/// Part de 0 à 1 ; une valeur absente ou non finie vaut zéro.
fn part(x: f64) -> f64 {
    if x.is_finite() { borner(x, 0., 1.) } else { 0. }
}

/// Ce que la chaussée retient du profil de saison d'un circuit.
#[derive(Clone, Copy, Debug, Default)]
pub struct ProfilSaison {
    /// Thème « cote » : jamais de neige.
    pub cote: bool,
    pub neige: bool,
}
/// Initialise la neige d'une séance. Une couverture déjà fournie est gardée.
pub fn preparer(m: &mut Meteo, profil: ProfilSaison) {
    let neige = if m.reel { m.neige } else { profil.neige };
    m.precipitations_neige = Some(!profil.cote && neige);
    m.neige_sol = Some(match m.neige_sol {
        _ if profil.cote => 0.,
        Some(n) if n.is_finite() => part(n),
        _ if profil.neige => 0.75,
        _ => 0.,
    });
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Surface {
    pub eau: f64,
    pub neige: f64,
    pub abri: bool,
}
/// Surface à ciel ouvert. Sans météo, la piste est sèche.
pub fn exposee(m: Option<&Meteo>) -> Surface {
    let Some(m) = m else {
        return Surface::default();
    };
    // Une chute de neige n'est pas une pluie liquide, mais l'eau déjà
    // présente peut coexister avec elle.
    let pluie = if m.flocons() { 0. } else { part(m.pluie) };
    Surface {
        eau: max(pluie, 0.6 * part(m.mouille)),
        neige: part(m.neige_sol.unwrap_or(0.)),
        abri: false,
    }
}
/// Surface à l'abscisse `s`, sèche sous un ouvrage couvert.
pub fn lire<R: Route>(route: Option<&R>, s: f64, m: Option<&Meteo>) -> Surface {
    match route {
        Some(c) if s.is_finite() && c.couvert(s) => Surface {
            abri: true,
            ..Surface::default()
        },
        _ => exposee(m),
    }
}
/// Hauteur du vibreur sous une roue : rampe couronnée, ondulée dans le sens
/// de la marche, avec un nombre entier d'ondes par tour.
pub fn hauteur_vibreur<R: Route>(c: &R, s: f64, d: f64) -> f64 {
    if !s.is_finite() || !d.is_finite() {
        return 0.;
    }
    let (w, ad) = (c.largeur() / 2., d.abs());
    if ad <= w || ad > w + LARGEUR_VIBREUR || !c.vibreur(s, d) {
        return 0.;
    }
    let t = (ad - w) / LARGEUR_VIBREUR;
    let m = max(1., arrondir(c.longueur() / LONGUEUR_ONDE_VIBREUR));
    HAUTEUR_VIBREUR
        * (t * t * (3. - 2. * t))
        * (1. + ONDULATION_VIBREUR * sin(TAU * m * s / c.longueur()))
}
/// Point du monde au décalage `d` de l'axe, nul s'il n'est pas fini.
fn point<R: Route>(c: &R, s: f64, d: f64) -> (f64, f64) {
    let d = if d.is_finite() { d } else { 0. };
    let q = c.relever(s);
    (q.x - sin(q.cap) * d, q.z + cos(q.cap) * d)
}

#[derive(Clone, Copy, Debug)]
enum Courante {
    Circuit(usize),
    SansFin,
}
/// Gomme et grêle d'une séance. Une carte par circuit chargé, une seule pour
/// la Route sans fin, qui survit aux bascules de sa fenêtre.
#[derive(Clone, Debug, Default)]
pub struct Chaussee {
    cartes: Vec<(usize, Gomme)>,
    sans_fin: Option<(Fenetre, Gomme)>,
    derniere: Option<Courante>,
    grele: Option<Tapis>,
}
impl Chaussee {
    /// Oublie la gomme. Le tapis de grêle lié reste, comme dans l'original.
    pub fn nouvelle_seance(&mut self) {
        self.cartes.clear();
        self.sans_fin = None;
        self.derniere = None;
    }
    pub fn lier_grele(&mut self, tapis: Option<Tapis>) {
        self.grele = tapis;
    }
    /// Tapis lié, à faire évoluer par la grêle de la séance.
    pub fn grele_mut(&mut self) -> Option<&mut Tapis> {
        self.grele.as_mut()
    }
    /// Couverture de grêle de 0 à 1 au point du monde (x, z).
    pub fn couverture_grele(&self, x: f64, z: f64) -> f64 {
        if !x.is_finite() || !z.is_finite() {
            return 0.;
        }
        let moyenne = self.grele.as_ref().and_then(|g| g.moyenne(x, z));
        moyenne.map_or(0., |e| min(1., e / SEUIL_COUVERTURE))
    }
    /// Couverture de grêle en (s, d), nulle sous un ouvrage.
    pub fn lire_grele<R: Route>(&self, c: &R, s: f64, d: f64) -> f64 {
        if self.grele.is_none() || !s.is_finite() || c.couvert(s) {
            return 0.;
        }
        let (x, z) = point(c, s, d);
        self.couverture_grele(x, z)
    }
    /// Carte du circuit, créée au besoin ; elle devient la carte courante.
    fn carte(&mut self, trace: Trace) -> &mut Gomme {
        match trace {
            Trace::SansFin(f) => {
                self.derniere = Some(Courante::SansFin);
                let suite =
                    matches!(&self.sans_fin, Some((a, _)) if a.graine == f.graine && f.k0 >= a.k0);
                if !suite {
                    self.sans_fin = None;
                }
                let (fenetre, gomme) = self.sans_fin.get_or_insert_with(|| (f, Gomme::default()));
                *fenetre = f;
                gomme
            }
            Trace::Circuit(id) => {
                let i = match self.cartes.iter().position(|(c, _)| *c == id) {
                    Some(i) => i,
                    None => {
                        self.cartes.push((id, Gomme::default()));
                        self.cartes.len() - 1
                    }
                };
                self.derniere = Some(Courante::Circuit(i));
                &mut self.cartes[i].1
            }
        }
    }
    /// Dépose la gomme d'un pas dans la cellule sous (s, d) et rend son total.
    pub fn deposer_gomme<R: Route>(&mut self, c: &R, s: f64, d: f64, quantite: f64) -> f64 {
        if !s.is_finite() || !quantite.is_finite() || quantite <= 0. {
            return 0.;
        }
        let (x, z) = point(c, s, d);
        self.carte(c.trace()).deposer(x, z, quantite, GOMME_MAX)
    }
    /// Couverture de gomme de 0 à 1 au point (x, z) de la carte courante.
    pub fn couverture_piste(&self, x: f64, z: f64) -> f64 {
        if !x.is_finite() || !z.is_finite() {
            return 0.;
        }
        let moyenne = self.etat_piste().and_then(|g| g.moyenne(x, z));
        moyenne.map_or(0., |g| min(1., g / SEUIL_GOMME))
    }
    /// Couverture de gomme en (s, d), tunnels compris.
    pub fn lire_piste<R: Route>(&mut self, c: &R, s: f64, d: f64) -> f64 {
        if self.carte(c.trace()).is_empty() || !s.is_finite() {
            return 0.;
        }
        let (x, z) = point(c, s, d);
        self.couverture_piste(x, z)
    }
    /// Carte courante, celle du dernier circuit lu ou roulé.
    pub fn etat_piste(&self) -> Option<&Gomme> {
        match self.derniere? {
            Courante::Circuit(i) => self.cartes.get(i).map(|(_, g)| g),
            Courante::SansFin => self.sans_fin.as_ref().map(|(_, g)| g),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::CIRCUITS;
    fn piste(i: usize) -> Piste<'static, fn(f64) -> bool> {
        Piste {
            circuit: &CIRCUITS[i],
            couvert: |s| (100. ..200.).contains(&s),
        }
    }
    struct SansFin(Fenetre);
    impl Route for SansFin {
        fn trace(&self) -> Trace {
            Trace::SansFin(self.0)
        }
        fn largeur(&self) -> f64 {
            12.
        }
        fn longueur(&self) -> f64 {
            1e4
        }
        fn relever(&self, s: f64) -> Releve {
            Releve {
                x: s,
                ..Releve::default()
            }
        }
        fn vibreur(&self, _: f64, _: f64) -> bool {
            true
        }
        fn couvert(&self, _: f64) -> bool {
            false
        }
    }
    #[test]
    fn la_gomme_suit_la_seance() {
        let (mut c, p) = (Chaussee::default(), piste(3));
        assert_eq!(c.lire_piste(&p, 50., 1.), 0.);
        assert_eq!(c.deposer_gomme(&p, 50., 1., 0.4), 0.4);
        assert_eq!(c.deposer_gomme(&p, 50., 1., 9.), GOMME_MAX);
        assert!(c.lire_piste(&p, 50., 1.) > 0.);
        assert_eq!(c.lire_piste(&piste(4), 50., 1.), 0.);
        c.nouvelle_seance();
        assert!(c.etat_piste().is_none());
    }
    #[test]
    fn la_route_sans_fin_garde_sa_carte_en_avancant() {
        let mut c = Chaussee::default();
        let route = |graine, k0| SansFin(Fenetre { graine, k0 });
        c.deposer_gomme(&route(1, 0), 10., 0., 1.);
        assert_eq!(c.lire_piste(&route(1, 3), 10., 0.), 1.);
        assert_eq!(c.lire_piste(&route(1, 2), 10., 0.), 0.);
        c.deposer_gomme(&route(1, 2), 10., 0., 1.);
        assert_eq!(c.lire_piste(&route(2, 3), 10., 0.), 0.);
    }
    #[test]
    fn les_premieres_cellules_sont_oubliees() {
        let (mut c, r) = (Chaussee::default(), SansFin(Fenetre { graine: 1, k0: 0 }));
        for i in 0..=MAX_CELLULES {
            c.deposer_gomme(&r, 3. * i as f64 + 1.5, 1.5, 1.);
        }
        assert_eq!(c.etat_piste().map(Gomme::len), Some(MAX_CELLULES));
        assert_eq!(c.couverture_piste(0., 0.), 0.);
        assert_eq!(c.couverture_piste(3., 0.), 1.);
    }
    #[test]
    fn abri_grele_et_vibreur() {
        let (mut c, p) = (Chaussee::default(), piste(3));
        let m = Meteo {
            pluie: 0.8,
            ..Meteo::default()
        };
        assert_eq!(lire(Some(&p), 50., Some(&m)).eau, 0.8);
        assert!(lire(Some(&p), 150., Some(&m)).abri);
        let q = p.relever(50.);
        let mut tapis = Tapis::default();
        tapis.poser((q.x / 6.).floor(), (q.z / 6.).floor(), 0.15);
        c.lier_grele(Some(tapis));
        assert_eq!(c.lire_grele(&p, 50., 0.), 0.5);
        assert_eq!(c.lire_grele(&p, 150., 0.), 0.);
        assert_eq!(hauteur_vibreur(&p, 50., 3.), 0.);
        assert_eq!(hauteur_vibreur(&p, f64::NAN, 6.5), 0.);
    }
}
