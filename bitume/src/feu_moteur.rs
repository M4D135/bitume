//! Chauffe du moteur, feu et extinction. Pied au plancher sur la Route sans
//! fin, le moteur prend feu en 50 s ; un gros choc l'enflamme partout.
use crate::echappement::{borner, max, min, ou_zero};

/// Par seconde, gaz au-delà de `PLEIN` : du froid au feu en 50 s.
const MONTE: f64 = 1. / 50.;
const PLEIN: f64 = 0.9;
const MI: f64 = 0.6;
const REFROIDIT: f64 = 1. / 30.;
const ARRET: f64 = 1. / 20.;
const FUMEE: f64 = 0.8;
pub const FEU_INITIAL: f64 = 0.06;
const FEU_CROIT: f64 = 1. / 22.;
const FEU_LENT: f64 = 0.45;
const PERTE: f64 = 0.45;
/// Secondes de plein brasier avant que la voiture soit perdue.
pub const BRASIER: f64 = 15.;
/// Au box : arrivée des extincteurs, durée de la poudre pour un plein
/// brasier, puis poudre après la dernière flamme.
pub const ARRIVEE: f64 = 1.2;
pub const ETEINDRE: f64 = 2.2;
pub const POUDRE: f64 = 0.8;
const REFROIDIR: f64 = 6.;
const CHOC_FEU: f64 = 30.;
const CHOC_EXPLOSION: f64 = 36.;
const FEU_CHOC: f64 = 0.35;
/// Puissance résiduelle pour rejoindre le box sur circuit.
pub const SECOURS: f64 = 0.25;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct FeuMoteur {
    pub chauffe: f64,
    pub feu: f64,
    /// Secondes passées en plein brasier.
    pub brasier: f64,
    /// Feu né d'un choc et non de la chauffe.
    pub choc: bool,
    /// Absente tant que rien n'a brûlé.
    pub integrite: Option<f64>,
}
/// Service au box d'une voiture en feu.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Extinction {
    /// Secondes depuis l'arrêt.
    pub t: f64,
    /// Feu à l'arrêt.
    pub feu_avant: f64,
    pub fin_feu: Option<f64>,
    /// Les extincteurs crachent.
    pub poudre: bool,
}

impl FeuMoteur {
    /// Un pas sur la route. `gaz` : accélérateur appliqué ; vitesse en m/s.
    pub fn chauffer(&mut self, gaz: f64, vitesse: f64, dt: f64) {
        if dt.is_nan() || dt <= 0. {
            return;
        }
        if self.feu > 0. {
            self.bruler(dt, gaz, true);
            return;
        }
        let g = borner(ou_zero(gaz), 0., 1.);
        let mut c = ou_zero(self.chauffe);
        if g >= PLEIN {
            c += dt * MONTE;
        } else if g > MI {
            c += dt * MONTE * (g - MI) / (PLEIN - MI);
        } else {
            c -= dt * REFROIDIT * (MI - g) / MI;
        }
        if vitesse.abs() < 1. {
            c -= dt * ARRET;
        }
        if c >= 1. {
            self.chauffe = 1.;
            self.feu = FEU_INITIAL;
            self.brasier = 0.;
            return;
        }
        self.chauffe = if c > 0. { c } else { 0. };
    }
    /// Un pas de service au box.
    pub fn eteindre(&mut self, st: &mut Extinction, dt: f64) {
        st.poudre = false;
        let brulait = st.feu_avant > 0.;
        let chaud = self.chauffe > 0.;
        if !(brulait || chaud) || st.t < ARRIVEE {
            return;
        }
        if self.feu > 0. {
            st.poudre = true;
            self.feu = max(0., self.feu - dt / ETEINDRE);
            if self.feu == 0. {
                self.brasier = 0.;
                self.choc = false;
                st.fin_feu = Some(st.t);
            }
            return;
        }
        if brulait && st.t < st.fin_feu.unwrap_or(ARRIVEE) + POUDRE {
            st.poudre = true;
        }
        self.chauffe = max(0., ou_zero(self.chauffe) - dt / REFROIDIR);
    }
    /// Casse à `force` m/s. Rend vrai si la voiture saute. Un feu moteur
    /// déjà pris reste un feu moteur, grandi s'il le faut.
    pub fn enflammer(&mut self, force: f64) -> bool {
        let f = ou_zero(force);
        if f < CHOC_FEU {
            return false;
        }
        let explose = f >= CHOC_EXPLOSION;
        let feu = if explose {
            1.
        } else {
            FEU_CHOC + (1. - FEU_CHOC) * (f - CHOC_FEU) / (CHOC_EXPLOSION - CHOC_FEU)
        };
        if !self.noire() {
            self.choc = true;
            self.brasier = 0.;
        }
        self.feu = max(ou_zero(self.feu), feu);
        explose
    }
    /// Un pas de feu. Hors de la Route sans fin, le brasier s'arrête quand
    /// il ne reste que la puissance de secours.
    pub fn bruler(&mut self, dt: f64, gaz: f64, sans_fin: bool) {
        if !self.noire() || dt.is_nan() || dt <= 0. {
            return;
        }
        self.chauffe = 1.;
        let allure = if gaz >= MI { 1. } else { FEU_LENT };
        self.feu = min(1., self.feu + dt * FEU_CROIT * allure);
        if self.feu >= 1. {
            let limite = if sans_fin {
                BRASIER
            } else {
                BRASIER * (1. - SECOURS / (1. - PERTE))
            };
            self.brasier = min(limite, ou_zero(self.brasier) + dt);
        }
        self.integrite = Some(self.sante());
    }
    pub fn reparer(&mut self) {
        if let Some(i) = &mut self.integrite {
            *i = 1.;
        }
    }
    /// L'intégrité mémorisée survit à la poudre, à un replacement et à un
    /// service interrompu.
    pub fn sante(&self) -> f64 {
        let feu = if self.feu > 0. {
            borner(
                (1. - PERTE * min(1., self.feu)) * (1. - ou_zero(self.brasier) / BRASIER),
                0.,
                1.,
            )
        } else {
            1.
        };
        min(self.integrite.unwrap_or(1.), feu)
    }
    pub fn puissance(&self) -> f64 {
        max(SECOURS, self.sante())
    }
    /// Force de la fumée, 0 à 1 : claire quand il chauffe, noire quand il brûle.
    pub fn fumee(&self) -> f64 {
        if self.feu > 0. {
            return 0.45 + 0.55 * min(1., self.feu);
        }
        let c = ou_zero(self.chauffe);
        if c >= FUMEE {
            0.15 + 0.85 * (c - FUMEE) / (1. - FUMEE)
        } else {
            0.
        }
    }
    /// Vrai aussi pour « en feu » : la fumée noircit avec la première flamme.
    pub fn noire(&self) -> bool {
        self.feu > 0.
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const DT: f64 = 1. / 120.;
    #[test]
    fn du_froid_au_brasier_puis_la_poudre() {
        let mut e = FeuMoteur::default();
        let mut pas = 0;
        while !e.noire() {
            e.chauffer(1., 60., DT);
            pas += 1;
        }
        assert!((5999..=6001).contains(&pas));
        for _ in 0..40 * 120 {
            e.chauffer(1., 60., DT);
        }
        assert_eq!((e.feu, e.brasier), (1., BRASIER));
        assert_eq!((e.sante(), e.puissance()), (0., SECOURS));
        let mut st = Extinction {
            feu_avant: e.feu,
            ..Default::default()
        };
        while e.chauffe > 0. {
            st.t += DT;
            e.eteindre(&mut st, DT);
        }
        assert!((st.fin_feu.unwrap() - ARRIVEE - ETEINDRE).abs() < 0.02);
        assert_eq!((e.feu, e.brasier, e.sante()), (0., 0., 0.));
        e.reparer();
        assert_eq!(e.puissance(), 1.);
    }
    #[test]
    fn feu_de_choc() {
        let mut e = FeuMoteur::default();
        assert!(!e.enflammer(29.9) && !e.noire());
        assert!(!e.enflammer(30.) && e.choc);
        assert_eq!(e.feu, FEU_CHOC);
        assert!(e.enflammer(36.));
        assert_eq!(e.feu, 1.);
        // Sur circuit, le brasier garde de quoi rentrer au box.
        for _ in 0..40 * 120 {
            e.bruler(DT, 1., false);
        }
        assert!((e.sante() - SECOURS).abs() < 1e-12);
    }
}
