//! Relecture de controles/geometrie-ref.mjs. Aucun arrondi de comparaison.
use bitume::{
    CIRCUITS,
    conduite::Etat,
    projection::{Depart, Projecteur},
    suspensions::{Impact, monoplace},
};
use ferro::geometrie::{Boite, Rail, Statique, Trajet, fusionner};
use std::array::from_fn;

struct Banque {
    entrees: std::vec::IntoIter<f64>,
    differences: usize,
    n: usize,
}
impl Banque {
    fn suivant(&mut self) -> f64 {
        self.entrees.next().expect("fin prématurée")
    }
    fn groupe<const N: usize>(&mut self) -> [f64; N] {
        from_fn(|_| self.suivant())
    }
    fn boite(&mut self) -> Boite {
        Boite {
            min: self.groupe(),
            max: self.groupe(),
        }
    }
    fn statique(&mut self) -> Statique {
        Statique {
            centre: self.groupe(),
            demi: self.groupe(),
            rotation: self.groupe(),
            bornes: self.boite(),
            friction: self.suivant(),
            restitution: self.suivant(),
            orientee: self.suivant() != 0.,
            masque: self.suivant() as u32,
        }
    }
    fn verifier(&mut self, section: &str, serie: usize, obtenu: impl IntoIterator<Item = f64>) {
        for (i, x) in obtenu.into_iter().enumerate() {
            let y = self.suivant();
            self.n += 1;
            if x.to_bits() != y.to_bits() {
                if self.differences < 8 {
                    eprintln!("{section} {serie} valeur {i} Rust {x:?} JS {y:?}");
                }
                self.differences += 1;
            }
        }
    }
    fn bilan(&self, titre: &str) {
        println!(
            "{titre} · cumul {} valeurs · {} écarts",
            self.n, self.differences
        );
    }
}
fn main() {
    let fichier = std::env::args_os().nth(1).expect("fichier de référence");
    let octets = std::fs::read(fichier).unwrap();
    assert_eq!(octets.len() % 8, 0);
    let mut b = Banque {
        entrees: octets
            .chunks_exact(8)
            .map(|p| f64::from_le_bytes(p.try_into().unwrap()))
            .collect::<Vec<_>>()
            .into_iter(),
        differences: 0,
        n: 0,
    };
    for k in 0..8192 {
        let depart = b.groupe();
        let cible = b.groupe();
        let demi = b.groupe();
        let axe = b.suivant() as usize;
        let trajet = Trajet {
            depart,
            cible,
            demi,
            marge: b.suivant(),
            rail: (axe < 3).then_some(Rail {
                axe,
                min: -5.,
                max: 5.,
            }),
        };
        let obstacles: [Boite; 6] = from_fn(|_| b.boite());
        let c = trajet.limiter(&obstacles).unwrap();
        b.verifier(
            "trajet",
            k,
            c.position.into_iter().chain(c.normale).chain([
                c.fraction,
                c.touche.into(),
                c.corrige.into(),
                c.bloque.into(),
            ]),
        );
    }
    b.bilan("FERRO trajets");
    for k in 0..128 {
        let mut pieces: Vec<_> = (0..96).map(|_| b.statique()).collect();
        fusionner(&mut pieces);
        assert_eq!(pieces.len(), b.suivant() as usize);
        for p in pieces {
            b.verifier(
                "fusion",
                k,
                p.centre
                    .into_iter()
                    .chain(p.demi)
                    .chain(p.rotation)
                    .chain(p.bornes.min)
                    .chain(p.bornes.max)
                    .chain([
                        p.friction,
                        p.restitution,
                        p.orientee.into(),
                        f64::from(p.masque),
                    ]),
            );
        }
    }
    b.bilan("FERRO fusions");
    let roues = monoplace(600., 0.44);
    for c in &CIRCUITS {
        let mut projecteur = Projecteur::nouveau(c);
        for k in 0..1024 {
            let [x, z, s] = b.groupe();
            let a = projecteur.projeter(x, z, s);
            b.verifier(c.id, k, a);
            let mut e = Etat::new(a[0], a[1]);
            let [psi, beta, v] = b.groupe();
            e.psi = psi;
            e.beta = beta;
            let mut mesures = Vec::with_capacity(31);
            let d = Depart::placer(c, &e, &roues, |o, l| {
                mesures.extend(o);
                mesures.push(l);
                Impact {
                    touche: b.suivant() != 0.,
                    point: [o[0], b.suivant(), o[2]],
                    normale: b.groupe(),
                    ..Default::default()
                }
            });
            mesures.extend(d.pose.position);
            mesures.extend(d.pose.quaternion);
            mesures.push(d.cap);
            mesures.extend(d.lancer_sur_sol(v));
            b.verifier(c.id, k, mesures);
        }
        b.bilan(c.id);
    }
    for i in 0..65536 {
        let angle = b.suivant();
        b.verifier("tangente", i, [ferro::fmath::mac::tan(angle)]);
    }
    b.bilan("Dévers");
    assert_eq!(b.entrees.len(), 0);
    assert_eq!(b.differences, 0);
}
