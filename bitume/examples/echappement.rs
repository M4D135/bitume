//! Rejoue les entrées de controles/echappement-entrees.mjs et écrit le même
//! flux que controles/echappement-ref.js.
//! echappement ENTRÉES.f64 SORTIE.f64 jsc|v8
use bitume::{
    echappement::{Calcul, Echappement, Genre, Impulsion, Moteur, enveloppe, tirage},
    feu_moteur::{Extinction, FeuMoteur},
    pots::{Pots, TAILLE},
};

struct Entree(std::vec::IntoIter<f64>);
impl Entree {
    fn f(&mut self) -> f64 {
        self.0.next().expect("entrées tronquées")
    }
    fn n(&mut self) -> usize {
        self.f() as usize
    }
    fn moteur(&mut self) -> Option<Moteur> {
        let [drapeaux, regime, gaz, rapport, vitesse, coupure] = std::array::from_fn(|_| self.f());
        let d = drapeaux as u32;
        (d & 1 != 0).then_some(Moteur {
            regime,
            gaz,
            rapport: rapport as i32,
            vitesse,
            coupure,
            abandon: d & 2 != 0,
            casse: d & 4 != 0,
            accident: d & 8 != 0,
            recuperation: d & 16 != 0,
            reparation: d & 32 != 0,
        })
    }
}

fn flammes(e: &Echappement, s: &mut Vec<f64>) {
    let sorties = || e.voitures.iter().flat_map(|v| &v.sorties);
    for i in sorties().flat_map(|o| &o.impulsions) {
        let Impulsion {
            t0,
            vie,
            force,
            long,
            large,
            genre,
            forme,
            teinte,
            roulis,
            lacet,
            tangage,
            bouffee,
        } = *i;
        s.push(t0);
        s.extend([vie, force, long, large].map(f64::from));
        s.extend([genre.map_or(0., |g| f64::from(g as u8)), f64::from(forme)]);
        s.extend([teinte, roulis, lacet, tangage, bouffee].map(f64::from));
    }
    s.extend(sorties().map(|o| f64::from(o.prochaine)));
}

fn etat(e: &Echappement, avant: usize, t: f64, s: &mut Vec<f64>) {
    s.extend([e.horloge, e.dernier, e.sons.n as f64]);
    for son in e.sons.depuis(avant) {
        let genre = f64::from(son.genre as u8);
        s.extend([son.voiture as f64, genre, son.t, son.force]);
        s.extend([f64::from(son.variante), son.hauteur]);
    }
    let b = e.bilan();
    s.extend([b.flammes, b.evenements].map(|n| n as f64));
    s.extend([b.detonations, b.crepitements, b.rates].map(f64::from));
    for (k, v) in e.voitures.iter().enumerate() {
        let (c, r) = (&v.crepitements, &v.rupteur);
        s.extend([f64::from(u8::from(v.vu)), v.rapport.into()]);
        s.extend([v.vitesse, v.regime, v.gaz].map(f64::from));
        s.extend([v.t_gaz, f64::from(c.phase as u8), c.t0, c.cle.into()]);
        s.extend([c.k.into(), c.prochain, c.intensite.into()]);
        s.extend([f64::from(u8::from(r.actif)), r.t0, r.cle.into(), r.k.into()]);
        s.extend([r.prochain, v.fin, v.intensite.into()]);
        for a in &v.attentes {
            s.extend(a.map_or([f64::INFINITY, 0., 0., 0., 0.], |a| {
                let genre = f64::from(a.genre as u8);
                [a.t, a.force.into(), genre, a.cle.into(), a.indice.into()]
            }));
        }
        s.push(e.intensite(k, t + 0.013));
    }
}

fn courses(q: &mut Entree, calcul: Calcul, s: &mut Vec<f64>) {
    let mut pots = Pots::default();
    let mut e = Echappement::avec_calcul(0, 0, calcul);
    let (mut ordre, mut table, mut base, mut pas) = (vec![], vec![], 0, 0);
    loop {
        match q.n() {
            0 => return flammes(&e, s),
            1 => {
                flammes(&e, s);
                e.liberer();
                flammes(&e, s);
                let n = q.n();
                e = Echappement::avec_calcul(n, q.f() as u32, calcul);
                table = vec![0.; q.n()];
                base = q.n();
                ordre = (0..q.n()).map(|_| q.n()).collect::<Vec<_>>();
                for i in 0..ordre.len() {
                    if let Some(hauteur) = table.get_mut(base + i * TAILLE + 4) {
                        *hauteur = 1.;
                    }
                }
                pas = 0;
            }
            op @ (2 | 3) => {
                let horloge = q.f();
                let moteurs: Vec<_> = (0..q.n()).map(|_| q.moteur()).collect();
                let avant = e.sons.n;
                pots.pas(&mut e, &moteurs, horloge, &ordre, &mut table, base);
                if op == 2 {
                    q.f();
                }
                etat(&e, avant, horloge, s);
                // Vraie course : les pots et leurs deux voisins.
                s.extend(if op == 2 {
                    &table[base - 1..base + 12 * TAILLE + 1]
                } else {
                    &table[..]
                });
                pas += 1;
                if pas % 16 == 0 {
                    flammes(&e, s);
                }
            }
            4 => e.liberer(),
            _ => {}
        }
    }
}

fn fonctions(q: &mut Entree, calcul: Calcul, s: &mut Vec<f64>) {
    while q.n() == 20 {
        let e = Echappement::creer(0, q.f() as u32);
        let k = q.n();
        let genre = match q.n() {
            1 => Genre::Detonation,
            2 => Genre::Crepitement,
            _ => Genre::Rate,
        };
        s.push(e.cle(k, genre, q.f()).into());
        s.push(tirage(q.f() as u32, q.f() as u32));
        s.push(enveloppe(calcul, q.f(), q.f()));
    }
}

fn feux(q: &mut Entree, s: &mut Vec<f64>) {
    let mut etats = vec![(FeuMoteur::default(), Extinction::default()); q.n()];
    for _ in 0..q.n() {
        let op = q.n();
        let (e, st) = &mut etats[q.n()];
        let [a, b, c] = std::array::from_fn(|_| q.f());
        let mut saute = false;
        match op {
            10 => e.chauffer(a, b, c),
            11 => {
                st.t += a;
                e.eteindre(st, a);
            }
            12 => saute = e.enflammer(a),
            13 => e.bruler(a, b, c != 0.),
            14 => e.reparer(),
            16 => {
                st.t = a;
                e.eteindre(st, b);
            }
            17 => {
                assert_eq!([e.feu, e.brasier, e.integrite.unwrap_or(-1.)], [a, b, c]);
                continue;
            }
            _ => {
                *st = Extinction {
                    feu_avant: if a != 0. { b } else { e.feu },
                    ..Default::default()
                }
            }
        }
        let vrai = |b: bool| f64::from(u8::from(b));
        s.extend([e.chauffe, e.feu, e.brasier, vrai(e.choc)]);
        s.extend([e.integrite.unwrap_or(-1.), st.t, vrai(st.poudre)]);
        s.extend([st.fin_feu.unwrap_or(-1.), e.sante(), e.puissance()]);
        s.extend([e.fumee(), vrai(e.noire()), vrai(saute)]);
    }
}

fn main() {
    let mut args = std::env::args().skip(1);
    let mut suivant = || args.next().expect("ENTRÉES SORTIE jsc|v8");
    let (source, sortie, moteur) = (suivant(), suivant(), suivant());
    let calcul = match moteur.as_str() {
        "jsc" => Calcul::JavaScriptCore,
        "v8" => Calcul::V8,
        _ => panic!("jsc ou v8"),
    };
    let octets = std::fs::read(source).unwrap();
    let nombres = octets
        .as_chunks::<8>()
        .0
        .iter()
        .map(|o| f64::from_le_bytes(*o));
    let mut q = Entree(nombres.collect::<Vec<_>>().into_iter());
    let mut s = Vec::new();
    courses(&mut q, calcul, &mut s);
    fonctions(&mut q, calcul, &mut s);
    feux(&mut q, &mut s);
    assert_eq!(q.0.len(), 0, "entrées lues à moitié");
    let sortie = std::fs::File::create(sortie).unwrap();
    let mut flux = std::io::BufWriter::new(sortie);
    for v in &s {
        std::io::Write::write_all(&mut flux, &v.to_le_bytes()).unwrap();
    }
    println!("Rust, variante {moteur} : {} valeurs", s.len());
}
