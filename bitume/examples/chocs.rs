//! Rejeu bit à bit de controles/chocs-ref.mjs, textes en UTF-8.
use bitume::{
    chocs::*,
    conduite::Etat,
    degats::{Degats, Evenement},
    suspensions::{Pose, monoplace},
};
use std::{array::from_fn, collections::BTreeMap};

struct Lecture<'a>(&'a [f64]);
impl Lecture<'_> {
    fn suivant(&mut self) -> f64 {
        let (t, q) = self.0.split_first().unwrap();
        self.0 = q;
        *t
    }
    fn entier(&mut self) -> u32 {
        self.suivant() as u32
    }
    fn vec<const N: usize>(&mut self) -> [f64; N] {
        from_fn(|_| self.suivant())
    }
    fn auto(&mut self, id: u32) -> Vehicule {
        let pose = Pose {
            position: self.vec(),
            quaternion: self.vec(),
        };
        let chassis = Chassis {
            pose,
            distant: self.entier() != 0,
            velocity: self.vec(),
            before_velocity: self.vec(),
            angular: self.vec(),
            airborne: self.suivant(),
            offsets: self.vec(),
            right: pose.tourner([0., 0., 1.]),
            forward: pose.tourner([1., 0., 0.]),
            up: pose.tourner([0., 1., 0.]),
        };
        let mut etat = Etat::new(17., 0.);
        etat.v = chassis.velocity[0];
        etat.gaz = 0.8;
        etat.degats = Some(Degats::default());
        etat.psi = self.suivant();
        etat.beta = self.suivant();
        etat.omega = self.suivant();
        etat.immunite = self.suivant();
        etat.derive.actif = self.entier() != 0;
        etat.turbo.reste = self.suivant();
        Vehicule {
            id: id - 10,
            joueur: id == 11,
            masse: 500. + id as f64 * 3.,
            chassis,
            etat,
        }
    }
}
fn b(val: bool) -> f64 {
    u8::from(val).into()
}
fn etat(d: &Degats, s: &mut Vec<f64>) {
    let z = d.zones;
    s.extend([d.adher, d.trainee, d.chocs as f64, d.pire]);
    s.extend(d.roues.map(b));
    s.extend([
        b(d.casse),
        d.teinte,
        d.cote,
        b(d.avant),
        z.avant,
        z.arriere,
        z.gauche,
        z.droite,
        z.pli,
        b(d.une_roue_perdue()),
        d.sante(),
        d.chiffrer_service(),
    ]);
}
fn evenement(e: Evenement, id: u32, s: &mut Vec<f64>) {
    let i = id as f64;
    match e {
        Evenement::Roue(k) => s.extend([1., i, k as f64]),
        Evenement::Casse { force, cote, avant } => s.extend([2., i, force, cote, b(avant)]),
        Evenement::DeriveAnnulee => s.extend([3., i]),
        Evenement::TurboCoupe => s.extend([4., i]),
        _ => panic!("{e:?}"),
    }
}
fn lire(r: &mut Lecture, d: &mut Degats) -> Vec<f64> {
    let mut s = vec![];
    let mode = r.entier();
    let a = r.auto(11);
    if mode == 1 {
        let loc = zone_impact(
            &a.chassis,
            Pression {
                poids: r.suivant(),
                p: r.vec(),
                n: r.vec(),
            },
        );
        s.extend([
            loc.zone as u8 as f64,
            b(loc.front),
            loc.cote,
            loc.oblique,
            loc.roue.map_or(-1., |i| i as f64),
        ]);
        let force = r.suivant();
        match r.entier() {
            1 => d.reparer_urgence(),
            2 => d.reparer(),
            _ => (),
        }
        for e in d.choc(force, (r.entier() != 0).then_some(loc)) {
            evenement(e, 0, &mut s);
        }
        etat(d, &mut s);
        let noms = format!(
            "{}#{}",
            d.avaries(false).join("|"),
            d.avaries(true).join("|")
        );
        s.extend(noms.bytes().map(f64::from));
        return s;
    }
    let mut voitures = BTreeMap::from([(11, a), (12, r.auto(12))]);
    let solides = BTreeMap::from([(21, 2, "rail"), (22, 1, "sol"), (23, 2, "borne")].map(
        |(i, groupe, nom)| {
            (
                i,
                Solide {
                    groupe,
                    genre: nom.into(),
                },
            )
        },
    ));
    let roues = monoplace(600., 0.44);
    let mut col = Collisions::default();
    while !r.0.is_empty() {
        let temps = r.suivant();
        let pas = r.entier();
        let contacts = (0..r.entier())
            .map(|_| Contact {
                a: r.entier(),
                b: r.entier(),
                impulsion: r.vec(),
                position: r.vec(),
                normale: r.vec(),
            })
            .collect::<Vec<_>>();
        let (mut signaux, mut ecritures) = (vec![], vec![]);
        col.traiter(
            temps,
            pas.into(),
            &contacts,
            Monde {
                voitures: &mut voitures,
                solides: &solides,
                roues: &roues,
                signaux: &mut signaux,
                ecritures: &mut ecritures,
            },
        );
        s.push(signaux.len() as f64);
        for e in signaux {
            match e {
                Signal::Conduite(i, ev) => evenement(ev, i, &mut s),
                Signal::Contact { a, b, force } => s.extend([5., a as f64, b as f64, force]),
                Signal::Choc {
                    id,
                    force,
                    obstacle,
                    acteur,
                } => {
                    let genre = ["debris", "rail", "sol", "borne"]
                        .iter()
                        .position(|&n| n == obstacle)
                        .unwrap();
                    s.extend([6., id as f64, force, genre as f64, acteur as f64]);
                }
                Signal::Envol {
                    id,
                    cible,
                    force,
                    roue,
                } => s.extend([7., id as f64, cible as f64, force, roue as f64]),
            }
        }
        s.push(ecritures.len() as f64);
        for action in ecritures {
            let (k, id, v) = match action {
                Ecriture::Vitesse(id, v) => (1., id, v),
                Ecriture::Rotation(id, v) => (2., id, v),
            };
            s.extend([k, id as f64]);
            s.extend(v);
        }
        s.extend([col.chocs.len() as f64, col.envols.len() as f64]);
        for v in voitures.values() {
            let e = &v.etat;
            s.extend([
                e.v,
                e.gaz,
                e.frein,
                e.psi,
                e.beta,
                e.omega,
                e.choc,
                b(e.rail),
                e.immunite,
                e.recuperation.unwrap_or(-1.),
                b(e.derive.actif),
                e.turbo.reste,
            ]);
            etat(e.degats.as_ref().unwrap(), &mut s);
            s.extend([21, 22, 23].map(|j| col.obstacles.get(&(v.id, j)).copied().unwrap_or(-1.)));
        }
    }
    s
}
fn main() {
    let data = std::fs::read(std::env::args_os().nth(1).unwrap()).unwrap();
    assert_eq!(data.len() % 8, 0);
    let vals: Vec<f64> = data
        .chunks_exact(8)
        .map(|a| f64::from_le_bytes(a.try_into().unwrap()))
        .collect();
    let mut r = Lecture(&vals);
    let mut d = Degats::default();
    let (mut n, mut cas, mut erreurs) = (0, 0, 0);
    while !r.0.is_empty() {
        let a = r.entier() as usize;
        let b = r.entier() as usize;
        let mut l = Lecture(&r.0[..a]);
        let calc = lire(&mut l, &mut d);
        assert!(l.0.is_empty());
        assert_eq!(calc.len(), b, "cas {cas}");
        for (k, (&u, &v)) in calc.iter().zip(&r.0[a..a + b]).enumerate() {
            if u.to_bits() != v.to_bits() {
                if erreurs < 10 {
                    eprintln!("cas {cas} valeur {k} rust {u:?} origine {v:?}");
                }
                erreurs += 1;
            }
        }
        r.0 = &r.0[a + b..];
        cas += 1;
        n += b;
    }
    println!("BITUME {cas} cas, {n} valeurs et octets, {erreurs} différences binaires");
    assert_eq!(cas, 8192);
    assert_eq!(erreurs, 0);
}
