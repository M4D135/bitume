//! Chaîne de traction p65 commune à la simulation native et aux deux clients.
//! L'ordre des événements suit le pas de conduite de la monoplace.
use super::{
    Commande, Derive, Etat, P, Pneus, Surface, Turbo, VP, borne01, exp_tau, rampe, sign, smooth,
};

/// Ordre de transfert des coefficients entre Rust natif et WebAssembly.
#[derive(Clone, Copy, Default)]
pub struct Filtres(pub [f64; 7]);
impl Filtres {
    pub fn calculer(dt: f64) -> Self {
        Self([0.25, 0.10, 0.16, 0.035, 0.09, 0.05, 0.22].map(|tau| exp_tau(tau, dt)))
    }
    fn regime(self, lancement: bool) -> f64 {
        self.0[if lancement { 4 } else { 5 }]
    }
    fn grille(self, montee: bool) -> f64 {
        self.0[if montee { 4 } else { 6 }]
    }
}
#[derive(Default, Clone, Copy)]
pub struct Transmission {
    pub commande: Commande,
    pub courbure: f64,
    pub en_piste: bool,
    pub boite_h: bool,
    pub physx: bool,
    pub embrayage: f64,
    pub dt: f64,
    pub filtres: Filtres,
}

#[derive(Default, Clone, Copy, Debug)]
pub struct Resultat {
    pub moteur: f64,
    pub embrayage: f64,
    pub melange: f64,
    pub tirage: f64,
    pub sens: f64,
    pub enveloppe: f64,
    pub debut: f64,
    pub niveau: usize,
    pub annule: bool,
    pub duree: f64,
    pub turbo: usize,
    pub parfait: bool,
    pub rapport: i32,
    pub rupteur: bool,
}

// Les six poussées du profil sont invariantes. Conserver l'arrondi du calcul
// initial 13 * (27 / vitesse de pointe)^0,8 des deux clients.
const POUSSEE: [f64; 6] = [
    13.,
    9.492626002857685,
    7.69540867775083,
    6.600273378449645,
    5.740970997979099,
    5.14559502266218,
];

impl Derive {
    pub fn eteindre(&mut self, doux: bool) {
        let ancien = *self;
        *self = Self {
            arme: ancien.arme,
            verrou: ancien.verrou,
            ..Self::default()
        };
        if doux {
            self.amorce = ancien.amorce;
            self.melange = ancien.melange;
            self.tirage = ancien.tirage;
        }
    }
}

impl Etat {
    fn piloter_derive(&mut self, e: Transmission, r: &mut Resultat) {
        let dr = &mut self.derive;
        let dt = e.dt;
        let k = e.courbure;
        let appui = e.commande.derive;
        if !appui {
            dr.verrou = false;
            dr.arme = 0.;
            dr.relache = (dr.relache + dt).min(0.25);
        }
        let hors = self.herbe || !e.en_piste || e.commande.frein >= 0.05;
        if dr.actif {
            if hors || self.v < 10. || self.beta.abs() > 0.85 {
                self.turbo = Turbo::default();
                dr.eteindre(true);
                dr.verrou = true;
                r.annule = true;
                return;
            }
            dr.grace = if k.abs() >= 0.0015 && k * dr.sens > 0. {
                0.18
            } else {
                dr.grace - dt
            };
            dr.duree += dt;
            dr.fenetre = (dr.fenetre - dt).max(0.);
            let cb = (-dr.sens * self.volant).max(0.);
            dr.contre = if cb >= dr.contre {
                cb
            } else {
                dr.contre + (cb - dr.contre) * e.filtres.0[0]
            };
            let qc = if dr.contre <= 0.78 {
                rampe(dr.contre, 0.10, 0.22)
            } else {
                1. - 0.30 * (dr.contre - 0.78) / (1. - 0.78)
            };
            let angle = dr.sens * self.beta;
            let qa = rampe(angle, 0.02, 0.06) * (1. - rampe(angle, 0.66, 0.84));
            dr.qualite = qc * qa;
            if dr.duree > 0.2 {
                let bon = dr.qualite >= 0.3;
                dr.perte = if bon {
                    (dr.perte - 2. * dt).max(0.)
                } else {
                    dr.perte + dt
                };
                dr.charge = if bon && dr.grace > 0. {
                    (dr.charge + dr.qualite * dt).min(2.2)
                } else {
                    (dr.charge - 0.2 * dt).max(0.)
                };
                dr.niveau = [0.5, 1.1, 1.9].partition_point(|v| dr.charge >= *v);
                if dr.niveau > dr.palier {
                    dr.palier = dr.niveau;
                    dr.fenetre = 0.22;
                    r.niveau = dr.niveau;
                }
            }
            if !appui {
                if (1..=3).contains(&dr.niveau) && dr.perte < 0.38 {
                    let parfait = dr.fenetre > 0. && dr.niveau == dr.palier;
                    let duree = [0., 0.6, 1.1, 1.6][dr.niveau] + if parfait { 0.2 } else { 0. };
                    self.turbo = Turbo {
                        reste: duree,
                        niveau: dr.niveau,
                        parfait,
                        duree,
                        ecoule: 0.,
                        poussee: self.turbo.poussee,
                    };
                    r.duree = duree;
                    r.turbo = dr.niveau;
                    r.parfait = parfait;
                }
                dr.eteindre(true);
            } else if dr.perte > 0.38 || dr.grace <= 0. {
                dr.eteindre(true);
                dr.verrou = true;
                r.annule = true;
            }
            return;
        }
        if !appui || dr.verrou {
            return;
        }
        dr.arme += dt;
        let possible = self.v >= 12.2 && !hors && self.turbo.reste <= 0. && dr.relache >= 0.25;
        if possible && k.abs() >= 0.0015 && self.volant.abs() >= 0.2 && self.volant * k > 0. {
            dr.eteindre(true);
            dr.actif = true;
            dr.sens = sign(k);
            dr.grace = 0.18;
            self.bond_t = 0.24;
            r.debut = dr.sens;
        } else if dr.arme >= 0.15 || !possible {
            dr.verrou = true;
            dr.relache = 0.;
        }
    }

    pub fn moteur(&mut self, e: Transmission) -> Resultat {
        let mut r = Resultat::default();
        self.piloter_derive(e, &mut r);
        let vitesse = if e.physx { self.v.abs() } else { self.v };
        let dt = e.dt;
        let dr = &mut self.derive;
        let (cible, coeff) = if dr.actif {
            (1., e.filtres.0[1])
        } else {
            (0., e.filtres.0[2])
        };
        dr.amorce += (cible - dr.amorce) * coeff;
        dr.melange += (dr.amorce - dr.melange) * coeff;
        dr.tirage += (cible - dr.tirage) * e.filtres.0[3];
        r.melange = if dr.melange < 1e-4 { 0. } else { dr.melange };
        r.tirage = if dr.tirage < 1e-4 { 0. } else { dr.tirage };
        r.sens = if dr.actif { dr.sens } else { sign(self.beta) };
        let t = &mut self.turbo;
        let c = e.commande;
        if t.reste > 0. && (c.frein >= 0.05 || self.herbe || !e.en_piste) {
            *t = Turbo::default();
        }
        let mut pousse = 0.;
        if t.reste > 0. {
            t.ecoule += dt;
            r.enveloppe = smooth(t.ecoule / 0.10).min(smooth(t.reste / 0.16));
            pousse =
                [0., 9., 13., 16.][t.niveau.min(3)] * r.enveloppe * borne01((92. - vitesse) / 2.);
            t.reste -= dt;
            if t.reste <= 1e-9 {
                *t = Turbo::default();
            }
        }
        t.poussee = pousse;
        if self.coupure > 0. {
            self.coupure -= dt;
        }
        if self.rupteur_t > 0. {
            self.rupteur_t -= dt;
        }
        let rapport = self.rapport.min(VP.len());
        self.rapport = rapport;
        let regime = |n: usize| {
            if n == 0 {
                P.ralenti
            } else {
                P.regime_brut(vitesse, VP[n - 1])
            }
        };
        if !e.boite_h && self.coupure <= 0. {
            if rapport < 6
                && (if c.manuelle {
                    c.haut
                } else {
                    rapport > 0 && regime(rapport) >= 12300.
                })
            {
                self.rapport += 1;
            } else if rapport > 1
                && (if c.manuelle {
                    c.bas && regime(rapport - 1) < 13000.
                } else {
                    regime(rapport - 1) < 11000.
                })
            {
                self.rapport -= 1;
            }
            if self.rapport != rapport {
                self.coupure = 0.08;
                r.rapport = self.rapport as i32 - rapport as i32;
            }
        }
        r.embrayage = if self.rapport == 0 {
            1.
        } else {
            borne01(e.embrayage)
        };
        let brut = regime(self.rapport);
        let lance = if self.rapport == 1 {
            4000. + 9000. * 0.70 * c.gaz
        } else {
            0.
        };
        let solidaire = brut.max(lance);
        let cible = if r.embrayage > 0. {
            solidaire + r.embrayage * (4000. + c.gaz * 9000. - solidaire)
        } else {
            solidaire
        };
        self.regime += (cible.clamp(4000., 13000.) - self.regime) * e.filtres.regime(lance > brut);
        let limite = brut >= 12800. && !(pousse > 0. && self.rapport == 6);
        if limite && c.gaz > 0.05 && self.rapport < 6 && self.rupteur_t <= 0. {
            r.rupteur = true;
            self.rupteur_t = 0.1;
        }
        if self.rapport > 0 && self.coupure <= 0. && !limite {
            r.moteur =
                c.gaz * POUSSEE[self.rapport - 1] * P.couple(self.regime) * (1. - r.embrayage);
            if self.herbe {
                r.moteur *= 0.65;
            }
        }
        r
    }
    pub fn sur_grille(&mut self, gaz: f64, filtres: Filtres) -> bool {
        if self.derive.actif {
            self.derive.eteindre(false);
        }
        self.v = 0.;
        self.omega = 0.;
        self.psi = 0.;
        self.beta = 0.;
        self.alat = 0.;
        self.along = 0.;
        self.charge_x = 0.;
        self.charge_y = 0.;
        self.glisse = 0.;
        self.patinage = 0.;
        self.turbo = Turbo::default();
        self.rapport = 1;
        self.coupure = 0.;
        self.derive.amorce = 0.;
        self.derive.melange = 0.;
        self.derive.tirage = 0.;
        let cible = 4000. + 9000. * gaz;
        self.regime += (cible - self.regime) * filtres.grille(cible > self.regime);
        if self.regime >= 12800. {
            self.regime = 12800. - 380.;
            true
        } else {
            false
        }
    }
}
pub fn conseil(s: Surface) -> Pneus {
    let mut choix = Pneus::Slicks;
    let mut max = -1.;
    for pneu in [Pneus::Slicks, Pneus::Inter, Pneus::Pluie, Pneus::Neige] {
        let a = pneu.adherence(s, 0.);
        if pneu.catalogue().disponible && a > max {
            choix = pneu;
            max = a;
        }
    }
    choix
}
pub fn adherence_voiture(p: Pneus, s: Surface, charges: [f64; 4], usure: [f64; 4]) -> f64 {
    let charge = |x: f64| if x.is_finite() { x.max(0.) } else { 0. };
    let mut resultat = f64::INFINITY;
    for i in [0, 2] {
        let q0 = charge(charges[i]);
        let q1 = charge(charges[i + 1]);
        let mut a = P.adherence(1., q0);
        let mut b = P.adherence(1., q1);
        if !(a + b).is_finite() || a + b <= 0. {
            a = P.adherence(1., P.charge_nominale);
            b = a;
        }
        let essieu =
            p.adherence(s, usure[i]) * (a / (a + b)) + p.adherence(s, usure[i + 1]) * (b / (a + b));
        resultat = resultat.min(essieu);
    }
    resultat
}

#[cfg(test)]
mod tests {
    use super::*;
    fn pas() -> Transmission {
        Transmission {
            dt: 0.01,
            en_piste: true,
            filtres: Filtres::calculer(0.01),
            ..Transmission::default()
        }
    }
    #[test]
    fn relache_dans_la_fenetre_et_freinage() {
        let mut v = Etat::new(0., 0.);
        v.v = 45.;
        v.derive = Derive {
            actif: true,
            niveau: 3,
            palier: 3,
            fenetre: 0.22,
            grace: 0.18,
            ..Derive::default()
        };
        let r = v.moteur(pas());
        assert_eq!((r.turbo, r.parfait, r.duree), (3, true, 1.8));
        assert!(!v.derive.actif && v.turbo.poussee > 0.);
        let mut frein = pas();
        frein.commande.frein = 0.05;
        v.moteur(frein);
        assert_eq!((v.turbo.reste, v.turbo.poussee), (0., 0.));
    }
    #[test]
    fn boite_h_au_point_mort() {
        let mut v = Etat::new(0., 0.);
        v.rapport = 0;
        let mut e = pas();
        e.boite_h = true;
        e.commande.gaz = 1.;
        e.commande.haut = true;
        e.commande.manuelle = true;
        let r = v.moteur(e);
        assert_eq!(v.rapport, 0);
        assert_eq!(r.embrayage, 1.);
        assert_eq!(r.moteur, 0.);
    }
}
