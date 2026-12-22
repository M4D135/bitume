//! Rejoue les appels de `controles/chronometrage-entrees.mjs` et écrit le même flux que `chronometrage-ref.js`.
use bitume::chronometrage::{Chronometrage, Pilote, Voiture};

struct Flux {
    sortie: Vec<f64>,
    avant: Vec<f64>,
    etat: Vec<f64>,
    compare: usize,
}

fn meme(a: f64, b: f64) -> bool {
    a.to_bits() == b.to_bits() || (a.is_nan() && b.is_nan())
}

impl Flux {
    fn champ<const N: usize>(&mut self, t: &Chronometrage, f: impl Fn(&Pilote) -> [f64; N]) {
        for p in &t.pilotes {
            self.etat.extend(f(p));
        }
    }

    /// L'ordre est celui des champs de l'objet JavaScript.
    fn relever(&mut self, t: &Chronometrage, neuf: bool) {
        self.etat.clear();
        self.etat
            .extend([t.pilotes.len() as f64, t.longueur, t.n as f64, t.pas]);
        self.etat.extend(t.bornes);
        self.champ(t, |p| [f64::from(p.prochain)]);
        self.champ(t, |p| p.cumuls);
        self.champ(t, |p| p.secteurs);
        self.champ(t, |p| p.couleurs.map(|c| c as u8 as f64));
        self.champ(t, |p| p.perso_secteurs);
        self.champ(t, |p| p.perso_cumuls);
        self.champ(t, |p| [p.dernier_temps]);
        self.champ(t, |p| p.dernier_secteurs);
        self.champ(t, |p| p.dernier_couleurs.map(|c| c as u8 as f64));
        self.champ(t, |p| [p.couleur_tour as u8 as f64]);
        self.champ(t, |p| [p.t_fin]);
        self.champ(t, |p| [f64::from(p.n_passages)]);
        self.champ(t, |p| [p.passage.map_or(-1., |x| x as i8 as f64)]);
        self.champ(t, |p| [p.t_passage]);
        self.champ(t, |p| [p.temps_passage]);
        self.champ(t, |p| [p.ref_passage]);
        self.champ(t, |p| [f64::from(p.detenteur_passage)]);
        self.champ(t, |p| [p.couleur_passage as u8 as f64]);
        self.champ(t, |p| [f64::from(p.tour_passage)]);
        self.etat.extend(t.seance.meilleurs_secteurs);
        self.etat
            .extend(t.seance.detenteurs_secteurs.map(f64::from));
        self.etat
            .extend([t.seance.meilleur_tour, f64::from(t.seance.detenteur_tour)]);
        self.etat.extend(t.seance.cumuls_meilleur);
        self.etat.extend(&t.boucles);
        self.etat
            .extend(t.tours_boucles.iter().copied().map(f64::from));
        self.champ(t, |p| [f64::from(p.derniere)]);
        self.champ(t, |p| [p.t_derniere]);

        let place = self.sortie.len();
        self.sortie.push(0.);
        let mut changes = 0;
        for (rang, x) in self.etat.iter().enumerate() {
            if neuf || !meme(*x, self.avant[rang]) {
                self.sortie.extend([rang as f64, *x]);
                changes += 1;
            }
        }
        self.sortie[place] = f64::from(changes);
        self.compare += self.etat.len();
        std::mem::swap(&mut self.avant, &mut self.etat);
    }
}

fn main() {
    let mut arguments = std::env::args_os().skip(1);
    let entrees = std::fs::read(arguments.next().expect("entrées")).unwrap();
    let sortie = arguments.next().expect("sortie");
    assert_eq!(entrees.len() % 96, 0);
    let mut flux = Flux {
        sortie: Vec::new(),
        avant: Vec::new(),
        etat: Vec::new(),
        compare: 0,
    };
    let mut t = Chronometrage::creer(0, 1200., false, None);
    for appel in entrees.chunks_exact(96) {
        let e: [f64; 12] = std::array::from_fn(|i| {
            f64::from_le_bytes(appel[i * 8..i * 8 + 8].try_into().unwrap())
        });
        let v = Voiture {
            id: e[1] as usize,
            passages: e[2] as i32,
            debut_tour: e[3],
            tours: e[4] as i32,
            tour_valide: e[5] != 0.,
            fini: e[6] as u8 & 1 != 0,
            abandon: e[6] as u8 & 2 != 0,
        };
        match e[0] as u8 {
            0 => {
                let limites = (e[4] >= 0.).then(|| &e[5..5 + e[4] as usize]);
                t = Chronometrage::creer(v.id, e[2], e[3] != 0., limites);
                flux.relever(&t, true);
                continue;
            }
            1 => t.avancer(&v, e[7], e[8], e[9], e[10]),
            2 => t.ligne(&v, e[6], e[7], e[8] != 0., e[9] != 0.),
            3 => t.depart(v.id),
            4 => t.replacer(v.id, e[2]),
            5 => flux.sortie.push(t.heure(v.id, e[2] as i32)),
            6 => {
                let r = t.ecart(v.id, e[2] as usize);
                flux.sortie.extend([r.temps, f64::from(r.tours)]);
            }
            x => panic!("appel inconnu {x}"),
        }
        flux.relever(&t, false);
    }
    // JavaScript n'a qu'un NaN observable : même écriture des deux côtés.
    let octets: Vec<u8> = flux
        .sortie
        .iter()
        .flat_map(|x| if x.is_nan() { f64::NAN } else { *x }.to_le_bytes())
        .collect();
    std::fs::write(sortie, octets).unwrap();
    println!(
        "Rust : {} appels, {} valeurs d’état, {} nombres écrits",
        entrees.len() / 96,
        flux.compare,
        flux.sortie.len()
    );
}
