//! Charges, forces et traces de la monoplace p65. Même calcul en natif et en WebAssembly.
//! Conserver l'ordre des sommes et les deux produits par la vitesse.
use super::{A, B, G, L, M, P, borne01, rampe};

pub struct Charges {
    pub appui: f64,
    pub essieux: [f64; 2],
    pub roues: [f64; 4],
}
pub fn charges(m: f64, v: f64, accel: [f64; 2], contacts: Option<[f64; 4]>) -> Charges {
    let appui = m * P.aero * v * v;
    if let Some(roues) = contacts {
        return Charges {
            appui,
            essieux: [roues[0] + roues[1], roues[2] + roues[3]],
            roues,
        };
    }
    let dx = m * accel[0] * 0.33 / L;
    let dy = m * accel[1] * 0.33 / 1.75;
    let av = (m * G * P.repartition + appui * 0.45 - dx).max(0.);
    let ar = (m * G * (1. - P.repartition) + appui * (1. - 0.45) + dx).max(0.);
    let fa = dy * 0.54;
    let ra = dy * (1. - 0.54);
    Charges {
        appui,
        essieux: [av, ar],
        roues: [av / 2. + fa, av / 2. - fa, ar / 2. + ra, ar / 2. - ra].map(|q| q.max(0.)),
    }
}

pub struct Efforts {
    pub avant: [f64; 2],
    pub total: [f64; 2],
    pub resistance: [f64; 2],
    pub acceleration: [f64; 2],
    pub moment: f64,
}
pub struct Caisse {
    pub masse: f64,
    pub aspiration: f64,
    pub herbe: bool,
    pub trainee: f64,
    pub roue_perdue: bool,
}
impl Caisse {
    /// L'hôte fournit les trois résultats transcendants pour conserver les arrondis
    /// de chaque bibliothèque mathématique, y compris hypot près de l'arrêt.
    pub fn efforts(
        &self,
        avant: [f64; 2],
        arriere: [f64; 2],
        vitesse: [f64; 2],
        trigo: [f64; 3],
    ) -> Efforts {
        let [cd, sd, vv] = trigo;
        let [x, y] = avant;
        let [u, w] = vitesse;
        let avant = [x * cd - y * sd, x * sd + y * cd];
        let fx = avant[0] + arriere[0];
        let fy = avant[1] + arriere[1];
        let moment = A * avant[1] - B * arriere[1];
        let m = self.masse;
        let mut resist = 0.00059 * (1. - 0.35 * borne01(self.aspiration)) * vv * vv;
        if vv > 0.1 {
            resist += 0.25;
            if self.herbe {
                resist += 2.5 + 0.05 * vv
            }
        }
        resist *= self.trainee;
        if self.roue_perdue {
            resist += 0.02 * vv;
        }
        let mut total = [fx, fy];
        if vv > 1e-6 {
            total[0] -= m * resist * u / vv;
            total[1] -= m * resist * w / vv;
        }
        Efforts {
            avant,
            total,
            resistance: [total[0] - fx, total[1] - fy],
            acceleration: [fx / m, fy / m],
            moment,
        }
    }
}
pub struct Traces {
    pub essieux: [f64; 2],
    pub roues: [f64; 4],
    pub sous_virage: f64,
    pub glisse: f64,
    pub depot: f64,
    pub distance_usure: f64,
}
impl Charges {
    pub fn traces(
        &self,
        angles: [f64; 2],
        patinage: f64,
        blocage: f64,
        v: f64,
        dt: f64,
        grele: f64,
    ) -> Traces {
        let derive = angles[0].abs() / P.alpha_av;
        let av = rampe(derive, 0.8, 1.6).max(blocage);
        let ar = rampe(angles[1].abs() / 0.095, 0.8, 1.6)
            .max(patinage)
            .max(blocage);
        let essieux = [av, ar];
        let roues = std::array::from_fn(|i| {
            essieux[i / 2] * borne01(2. * self.roues[i] / self.essieux[i / 2].max(1.))
        });
        let glisse = if v > 3. { borne01(av.max(ar)) } else { 0. };
        let distance = v.abs() * dt;
        let mut somme = 0.;
        let mut poids = 0.;
        for (s, q) in roues.iter().zip(self.roues) {
            somme += s;
            poids += q;
        }
        let depot = distance * 0.05 * (1. + 1.5 * somme * 0.25) * (poids / 6000.).min(2.);
        let distance_usure = if grele > 0. {
            distance * (1. + 0.6 * grele)
        } else {
            distance
        };
        Traces {
            essieux,
            roues,
            sous_virage: (derive - 1.).max(0.),
            glisse,
            depot,
            distance_usure,
        }
    }
}
pub fn volant_pour(v: f64, capacite: f64, courbure: f64) -> f64 {
    let v = v.max(1.);
    let cap = if capacite > 0. {
        capacite
    } else {
        P.mu_piste * (M * G * P.repartition + M * P.aero * v * v * 0.45)
    };
    (M * v * v * courbure * (B / L) / cap.max(1.)).clamp(-1., 1.)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn appui_mesure() {
        let c = charges(M, 50., [4., -7.], Some([1000., 500., 1500., 0.]));
        assert_eq!(c.essieux, [1500., 1500.]);
        let t = c.traces([0., 0.], 1., 0.5, 50., 0.01, 0.5);
        assert_eq!(t.roues, [0.5, 1. / 3., 1., 0.]);
        assert_eq!(t.distance_usure, 0.65);
        assert_eq!(t.glisse, 1.);
    }
    #[test]
    fn vent_et_roue_perdue() {
        let mut c = Caisse {
            masse: M,
            aspiration: 0.,
            herbe: false,
            trainee: 1.,
            roue_perdue: false,
        };
        let f = |c: &Caisse| c.efforts([200., 0.], [0., 0.], [10., 0.], [1., 0., 10.]);
        let a = f(&c);
        c.roue_perdue = true;
        let b = f(&c);
        assert_eq!(a.acceleration, b.acceleration);
        assert!(a.total[0] > b.total[0]);
        assert_eq!(a.moment, 0.);
    }
}
