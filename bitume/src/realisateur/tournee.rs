//! Ordre des démonstrations et attente sur l'accueil.
use crate::geometrie_piste::calcul::borner;

/// Secondes sans geste sur l'accueil avant la démonstration.
pub const ATTENTE: f64 = 5.;
/// Rang de la Route sans fin dans la tournée, après les neuf circuits.
pub const ROUTE_SANS_FIN: usize = 9;

/// mulberry32 du jeu Web. L'état initial vient de l'hôte.
#[derive(Clone, Copy, Default, PartialEq, Eq, Debug)]
pub struct Tirage {
    pub etat: u32,
}
impl Tirage {
    /// Nombre de l'intervalle [0, 1[.
    pub fn tirer(&mut self) -> f64 {
        self.etat = self.etat.wrapping_add(0x6D2B_79F5);
        let e = self.etat;
        let t = (e ^ (e >> 15)).wrapping_mul(1 | e);
        let t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
        f64::from(t ^ (t >> 14)) / 4_294_967_296.
    }
}

/// Les neuf circuits et la Route sans fin, chacun une fois avant tout retour, et jamais deux fois
/// le même de part et d'autre d'un nouveau mélange.
#[derive(Clone, Default, Debug)]
pub struct Tournee {
    pub alea: Tirage,
    reste: Vec<usize>,
    derniere: Option<usize>,
}
impl Tournee {
    pub fn new(graine: u32) -> Self {
        Self {
            alea: Tirage { etat: graine },
            ..Self::default()
        }
    }
    pub fn suivante(&mut self) -> usize {
        if self.reste.is_empty() {
            self.reste = (0..=ROUTE_SANS_FIN).collect();
            for k in (1..self.reste.len()).rev() {
                let autre = (self.alea.tirer() * (k + 1) as f64) as usize;
                self.reste.swap(k, autre);
            }
            if self.reste.last().copied() == self.derniere {
                self.reste.swap(0, ROUTE_SANS_FIN);
            }
        }
        let suivante = self.reste.pop().unwrap_or(0);
        self.derniere = Some(suivante);
        suivante
    }
}

/// Attente sur l'accueil. Le premier passage ne fait qu'armer le délai.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Attente {
    depuis: f64,
    pub armee: bool,
}
impl Attente {
    pub fn geste(&mut self, t: f64) {
        self.depuis = t;
        self.armee = true;
    }
    pub fn echue(&self, t: f64) -> bool {
        self.armee && t - self.depuis >= ATTENTE
    }
    /// Compte à rebours affiché, de 5 à 1.
    pub fn secondes(&self, t: f64) -> i32 {
        borner(
            (ATTENTE - (t - self.depuis)).ceil() as i32,
            1,
            ATTENTE as i32,
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn suite_du_jeu_web() {
        let mut t = Tirage { etat: 1 };
        for attendu in [
            0.6270739405881613,
            0.002735721180215478,
            0.5274470399599522,
            0.9810509674716741,
        ] {
            assert_eq!(t.tirer(), attendu);
        }
    }
    #[test]
    fn chaque_epreuve_une_fois() {
        for graine in 0..400u32 {
            let mut tournee = Tournee::new(graine.wrapping_mul(2_654_435_761));
            let mut avant = None;
            for _ in 0..4 {
                let mut vues = [false; ROUTE_SANS_FIN + 1];
                for _ in 0..=ROUTE_SANS_FIN {
                    let n = tournee.suivante();
                    assert!(Some(n) != avant && !vues[n]);
                    vues[n] = true;
                    avant = Some(n);
                }
            }
        }
    }
    #[test]
    fn compte_a_rebours() {
        let mut a = Attente::default();
        assert!(!a.echue(1e6));
        a.geste(10.);
        assert_eq!(
            [10., 10.2, 11.01, 14.99, 99.].map(|t| a.secondes(t)),
            [5, 5, 4, 1, 1]
        );
        assert!(!a.echue(14.999) && a.echue(15.));
    }
}
