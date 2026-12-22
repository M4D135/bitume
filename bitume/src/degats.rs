//! État de la caisse partagé par la conduite, l'affichage et les stands (degats.js).
use crate::chocs::{Localisation, Zone};
pub use crate::pneus::NOMS_ROUES;
const ADHER_MIN: f64 = 0.92;
const TRAINEE_MAX: f64 = 1.08;
pub const CHOC_ROUE: f64 = 20.;
pub const CHOC_CASSE: f64 = 30.;

#[derive(Clone, Copy, Debug, PartialEq, Default)]
pub struct Zones {
    pub avant: f64,
    pub arriere: f64,
    pub gauche: f64,
    pub droite: f64,
    pub pli: f64,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Degats {
    /// Le niveau Arcade conserve bosses et peinture, sans avarie mécanique.
    pub visuel: bool,
    pub adher: f64,
    pub trainee: f64,
    pub chocs: u32,
    pub pire: f64,
    pub roues: [bool; 4],
    pub casse: bool,
    pub teinte: f64,
    pub cote: f64,
    pub avant: bool,
    pub zones: Zones,
}
impl Default for Degats {
    fn default() -> Self {
        Self {
            visuel: false,
            adher: 1.,
            trainee: 1.,
            chocs: 0,
            pire: 0.,
            roues: [false; 4],
            casse: false,
            teinte: 0.,
            cote: 0.,
            avant: true,
            zones: Zones::default(),
        }
    }
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Evenement {
    Roue(usize),
    Casse { force: f64, cote: f64, avant: bool },
    TurboCoupe,
    DeriveAnnulee,
    Retour,
    Choc(f64),
}

impl Degats {
    fn teinter(&mut self) {
        self.teinte = ((1. - self.adher) / (1. - ADHER_MIN)).min(1.);
    }
    pub fn choc(&mut self, force: f64, impact: Option<Localisation>) -> Vec<Evenement> {
        let mut ev = Vec::new();
        let force = force.max(0.);
        if force < 2. || self.casse {
            return ev;
        }
        let teinte = self.teinte;
        self.chocs += 1;
        self.pire = self.pire.max(force);
        self.adher = (self.adher - 0.0025 * force).max(ADHER_MIN);
        self.trainee = (self.trainee + 0.002 * force).min(TRAINEE_MAX);
        self.teinter();
        if let Some(loc) = impact {
            if loc.cote.is_finite() {
                self.cote = ferro::dynamics::sign(loc.cote);
            }
            self.avant = loc.front;
            let charge = ((force - 1.) / 26.).min(0.95);
            let z = &mut self.zones;
            let cible = match loc.zone {
                Zone::Avant => {
                    z.pli = (z.pli - charge * loc.oblique).clamp(-1., 1.);
                    &mut z.avant
                }
                Zone::Arriere => &mut z.arriere,
                Zone::Gauche => &mut z.gauche,
                Zone::Droite => &mut z.droite,
            };
            *cible = (*cible + charge).min(1.);
        }
        if self.visuel {
            self.teinte = self.teinte.max(teinte);
            self.adher = 1.;
            self.trainee = 1.;
            return ev;
        }
        let restantes = 4 - self.roues_perdues();
        if force >= CHOC_ROUE && restantes > 0 {
            let index = impact
                .and_then(|loc| loc.roue)
                .filter(|&i| i < 4 && !self.roues[i])
                .unwrap_or_else(|| {
                    let rang = (((force - CHOC_ROUE) / 2.).floor() % restantes as f64) as usize;
                    (0..4).filter(|&i| !self.roues[i]).nth(rang).unwrap()
                });
            self.roues[index] = true;
            ev.push(Evenement::Roue(index));
        }
        if force >= CHOC_CASSE {
            self.casse = true;
            for (i, r) in self.roues.iter_mut().enumerate() {
                if !*r {
                    *r = true;
                    ev.push(Evenement::Roue(i));
                }
            }
            ev.push(Evenement::Casse {
                force,
                cote: self.cote,
                avant: self.avant,
            });
        }
        ev
    }
    pub fn reparer_urgence(&mut self) {
        self.roues = [false; 4];
        self.casse = false;
        self.adher = self.adher.max(0.96);
        let z = &mut self.zones;
        for v in [&mut z.avant, &mut z.arriere, &mut z.gauche, &mut z.droite] {
            *v = v.min(0.45);
        }
        z.pli = z.pli.clamp(-0.45, 0.45);
        self.teinter();
    }
    pub fn reparer(&mut self) {
        *self = Self {
            visuel: self.visuel,
            ..Self::default()
        };
    }
    pub fn une_roue_perdue(&self) -> bool {
        self.roues.contains(&true)
    }
    pub fn roues_perdues(&self) -> usize {
        self.roues.iter().filter(|&&r| r).count()
    }
    pub fn sante(&self) -> f64 {
        let a = (1. - self.adher) / (1. - ADHER_MIN);
        let t = (self.trainee - 1.) / (TRAINEE_MAX - 1.);
        let r = self.roues_perdues() as f64 / 4.;
        (1. - (0.4 * a + 0.2 * t + 0.3 * r + if self.casse { 0.1 } else { 0. })).clamp(0., 1.)
    }
    pub fn avaries(&self, detail: bool) -> Vec<String> {
        let mut liste = Vec::new();
        if self.adher < 0.995 {
            liste.push(
                if detail {
                    "adhérence réduite"
                } else {
                    "adhérence"
                }
                .into(),
            );
        }
        if self.trainee > 1.005 {
            liste.push(
                if detail {
                    "carrosserie endommagée"
                } else {
                    "carrosserie"
                }
                .into(),
            );
        }
        if detail && self.roues_perdues() == 4 {
            liste.push("quatre roues manquantes".into());
        } else {
            for (perdue, nom) in self.roues.iter().zip(NOMS_ROUES) {
                if *perdue {
                    liste.push(if detail {
                        format!("{nom} manquante")
                    } else {
                        nom.to_owned()
                    });
                }
            }
        }
        if self.casse {
            liste.push("caisse à redresser".into());
        }
        liste
    }
    pub fn chiffrer_service(&self) -> f64 {
        2.5 + 1.2 * self.roues_perdues() as f64
            + if self.casse { 3. } else { 0. }
            + (self.chocs as f64 * 0.12).min(3.)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        CIRCUITS,
        conduite::{Commande, DT, Etat},
    };
    fn cote(i: usize) -> Option<Localisation> {
        Some(Localisation {
            zone: Zone::Avant,
            front: true,
            cote: -1.,
            oblique: -0.8,
            roue: Some(i),
        })
    }
    #[test]
    fn pertes_localisees_et_ordre_de_casse() {
        let mut d = Degats::default();
        assert!(d.choc(1.999, cote(2)).is_empty());
        assert_eq!(d.choc(20., cote(2)), [Evenement::Roue(2)]);
        assert_eq!(d.choc(22., cote(2)), [Evenement::Roue(1)]);
        assert_eq!(
            d.choc(30., cote(3)),
            [
                Evenement::Roue(3),
                Evenement::Roue(0),
                Evenement::Casse {
                    force: 30.,
                    cote: -1.,
                    avant: true
                }
            ]
        );
        assert!(d.choc(99., None).is_empty());
        assert_eq!(d.pire, 30.);
        assert_eq!(d.zones.pli, 1.);
        assert!(
            d.avaries(true)
                .iter()
                .any(|a| a == "quatre roues manquantes")
        );
        d.reparer_urgence();
        assert_eq!(d.trainee, TRAINEE_MAX);
        assert_eq!((d.adher, d.chocs, d.zones.pli), (0.96, 3, 0.45));
        d.reparer();
        assert_eq!(d, Degats::default());
    }
    #[test]
    fn pas_de_gain_pendant_la_recuperation() {
        let mut e = Etat::new(192., 2.);
        e.distance = 489.;
        e.v = 45.;
        e.degats = Some(Degats::default());
        e.derive.actif = true;
        e.turbo.reste = 1.;
        assert_eq!(
            e.subir_choc(23., cote(1)),
            [Evenement::Roue(1), Evenement::DeriveAnnulee]
        );
        assert_eq!((e.v, e.turbo.reste, e.frein), (0., 0., 1.));
        let mut ev = vec![];
        let c = &CIRCUITS[0];
        for _ in 0..77 {
            e.pas_evenements(
                Commande {
                    gaz: 1.,
                    ..Default::default()
                },
                c,
                1.,
                &mut ev,
            );
        }
        assert!(ev.is_empty());
        assert!(e.subir_choc(32., None).is_empty());
        assert!(e.recuperer(c, DT, &mut ev));
        assert_eq!(ev, [Evenement::Retour]);
        assert_eq!((e.s, e.d, e.distance), (192., 0., 489.));
        assert!(e.subir_choc(35., cote(1)).is_empty());
        assert_eq!(e.immunite, 1.);
        assert_eq!(e.degats.unwrap().pire, 23.);
    }
    #[test]
    fn conduite_avec_carrosserie_endommagee() {
        let mut neuve = Etat::new(30., 0.);
        neuve.v = 50.;
        let mut usee = neuve;
        usee.degats = Some(Degats::default());
        usee.subir_choc(19., None);
        for e in [&mut neuve, &mut usee] {
            e.pas(Commande::default(), &CIRCUITS[0], 1.);
        }
        assert!(usee.cap_av < neuve.cap_av && usee.cap_ar < neuve.cap_ar && usee.v < neuve.v);
    }
}
