//! Rejoue les entrées de controles/bords-ref.js sur le portage et écrit le même flux de doubles.
//! bords ENTREES SORTIES
use bitume::{
    bords::{self, Danger, Stands, TypeDanger, Zone},
    couverts::{self, Boite, Cote, Couvert, Couverts, Emprise, Erreur, Genre, Trace},
};
// Les fonctions des couverts, privées dans la bibliothèque, dans la même variante.
#[allow(dead_code)]
#[path = "../src/couverts/math.rs"]
mod math;
use std::{env, error::Error, fs};

struct Entrees {
    valeurs: Vec<f64>,
    position: usize,
}
impl Entrees {
    fn n(&mut self) -> f64 {
        self.position += 1;
        self.valeurs[self.position - 1]
    }
    fn b(&mut self) -> bool {
        self.n() != 0.
    }
    fn v<const N: usize>(&mut self) -> [f64; N] {
        std::array::from_fn(|_| self.n())
    }
    fn liste<T>(&mut self, mut f: impl FnMut(&mut Self) -> T) -> Vec<T> {
        (0..self.n() as usize).map(|_| f(self)).collect()
    }
    fn option<T>(&mut self, f: impl FnOnce(&mut Self) -> T) -> Option<T> {
        self.b().then(|| f(self))
    }
    fn texte(&mut self) -> String {
        String::from_utf16(&self.liste(|e| e.n() as u16)).unwrap()
    }
    fn zone(&mut self) -> Zone {
        let [debut, fin] = self.v();
        Zone { debut, fin }
    }
    fn ouvrages(&mut self) -> Vec<Couvert> {
        self.liste(|e| {
            let [genre, ouvert, debut, fin, mur, hauteur] = e.v();
            Couvert {
                genre: genre_de(genre),
                ouvert: match ouvert as u8 {
                    1 => Some(Cote::Gauche),
                    2 => Some(Cote::Droite),
                    _ => None,
                },
                debut,
                fin,
                mur,
                hauteur,
                id: e.option(Self::texte),
            }
        })
    }
}
fn genre_de(x: f64) -> Option<Genre> {
    match x as i32 {
        0 => Some(Genre::Tunnel),
        1 => Some(Genre::Galerie),
        _ => None,
    }
}

#[derive(Default)]
struct Sorties(Vec<u8>);
impl Sorties {
    fn n(&mut self, v: f64) {
        // JavaScript n'a qu'un NaN.
        let v = if v.is_nan() { f64::NAN } else { v };
        self.0.extend(v.to_le_bytes());
    }
    fn b(&mut self, v: bool) {
        self.n(f64::from(u8::from(v)));
    }
    fn i(&mut self, v: usize) {
        self.n(v as f64);
    }
    fn rang(&mut self, v: Option<usize>) {
        self.n(v.map_or(-1., |i| i as f64));
    }
    fn v(&mut self, v: &[f64]) {
        v.iter().for_each(|&x| self.n(x));
    }
    fn tab(&mut self, v: &[f64]) {
        self.i(v.len());
        self.v(v);
    }
    fn texte(&mut self, s: &str) {
        self.i(s.encode_utf16().count());
        s.encode_utf16().for_each(|c| self.n(f64::from(c)));
    }
    fn liste<T>(&mut self, v: &[T], mut f: impl FnMut(&mut Self, &T)) {
        self.i(v.len());
        v.iter().for_each(|x| f(self, x));
    }
    fn erreur<T>(&mut self, r: Result<T, Erreur>) -> Option<T> {
        match r {
            Ok(v) => {
                self.n(0.);
                Some(v)
            }
            Err(e) => {
                // 2 pour les RangeError de l'original, 1 pour les TypeError.
                let plage = matches!(e, Erreur::Intervalle | Erreur::Dimensions);
                self.n(if plage { 2. } else { 1. });
                self.texte(&e.to_string());
                None
            }
        }
    }
    fn emprise(&mut self, e: &Emprise) {
        // L'original compte cinq nombres par sommet.
        self.v(&[
            5. * e.debut as f64,
            5. * e.fin as f64,
            e.x0,
            e.x1,
            e.z0,
            e.z1,
        ]);
    }
    fn boites(&mut self, v: &[Boite]) {
        self.liste(v, |f, o| {
            f.v(&o.p);
            f.v(&o.s);
            f.v(&o.r);
            f.n(o.matiere);
            f.v(&o.couleur);
            f.b(o.emission.is_some());
            if let Some(x) = o.emission {
                f.n(x);
            }
            f.b(o.solide.is_some());
            if let Some(x) = o.solide {
                f.texte(x.genre);
                f.n(f64::from(x.groupe));
                f.b(x.surface.is_some());
                if let Some(s) = x.surface {
                    f.texte(s);
                }
            }
        });
    }
}

#[derive(Default)]
struct Colonnes {
    n: usize,
    pas: f64,
    longueur: f64,
    largeur: f64,
    ouvert: bool,
    explicite: bool,
    limites_f32: bool,
    c: [Vec<f64>; 9],
}
impl Colonnes {
    fn lire(e: &mut Entrees) -> Self {
        let [n, pas, longueur, largeur] = e.v();
        Self {
            n: n as usize,
            pas,
            longueur,
            largeur,
            ouvert: e.b(),
            explicite: e.b(),
            limites_f32: e.b(),
            c: std::array::from_fn(|_| e.liste(Entrees::n)),
        }
    }
    fn trace(&self) -> Trace<'_> {
        let [x, y, z, cap, devers, ..] = &self.c;
        Trace {
            n: self.n,
            pas: self.pas,
            longueur: self.longueur,
            ouvert: self.ouvert,
            explicite: self.explicite,
            x,
            y,
            z,
            cap,
            devers,
        }
    }
}

fn plan(e: &mut Entrees, f: &mut Sorties, c: &Colonnes) {
    let graine = e.n() as u32;
    let ovale_des_forges = e.b();
    let theme = e.texte();
    let ligne_droite = e.option(Entrees::zone);
    let stands = e.option(|e| {
        let [cote, detachee, debut, fin, mur0, mur1] = e.v();
        let [garage0, garage1, d, demi, d_fond] = e.v();
        Stands {
            cote,
            detachee: detachee != 0.,
            debut,
            fin,
            mur0,
            mur1,
            garage0,
            garage1,
            d,
            demi,
            d_fond,
        }
    });
    let couverts = e.ouvrages();
    let ponts = e.liste(Entrees::zone);
    let sauts = e.liste(Entrees::zone);
    const TYPES: [TypeDanger; 5] = [
        TypeDanger::Arbres,
        TypeDanger::Fosse,
        TypeDanger::Vide,
        TypeDanger::Muret,
        TypeDanger::Rochers,
    ];
    let declares = e.liste(|e| Danger {
        genre: TYPES[e.n() as usize],
        cote: if e.b() { -1. } else { 1. },
        debut: e.n(),
        fin: e.n(),
        nom: e.texte(),
    });
    let circuit = bords::Circuit {
        graine,
        ovale_des_forges,
        theme: &theme,
        n: c.n,
        pas: c.pas,
        longueur: c.longueur,
        largeur: c.largeur,
        courbure: &c.c[5],
        pente: &c.c[6],
        ligne_droite,
        stands,
        couverts: &couverts,
        ponts: &ponts,
        sauts: &sauts,
        bords: &declares,
    };
    let p = circuit.planifier();
    f.n(f64::from(p.graine));
    f.n(f64::from(bords::graine_bords(graine)));
    f.liste(&p.marques, |f, m| f.texte(m));
    f.liste(&p.dangers, |f, d| {
        let [i0, i1] = bords::bornes(c.pas, d);
        f.i(TYPES.iter().position(|t| *t == d.genre).unwrap());
        f.v(&[d.cote, d.debut, d.fin, i0, i1]);
        f.texte(&d.nom);
    });
    f.liste(&p.bandeaux, |f, b| {
        f.v(&[b.i as f64, b.cote]);
        f.texte(b.marque);
    });
    f.liste(&p.affiches, |f, a| {
        f.v(&[a.s, a.cote]);
        f.texte(a.marque);
    });
    f.liste(&p.passerelles, |f, a| {
        f.n(a.s);
        f.texte(a.marque);
    });
    let [mut g, mut d] = [c.c[7].clone(), c.c[8].clone()];
    let touches = if c.limites_f32 {
        let simple = |v: &[f64]| v.iter().map(|&x| x as f32).collect::<Vec<_>>();
        let double = |v: &[f32]| v.iter().map(|&x| f64::from(x)).collect();
        let (mut g32, mut d32) = (simple(&g), simple(&d));
        let touches = circuit.limites(&p, &mut g32, &mut d32);
        (g, d) = (double(&g32), double(&d32));
        touches
    } else {
        circuit.limites(&p, &mut g, &mut d)
    };
    f.i(touches);
    f.tab(&g);
    f.tab(&d);
    for i in -9..c.n as i64 + 9 {
        for cote in [-1., 1.] {
            f.b(bords::sans_glissiere(&p, c.n, c.pas, i, cote));
        }
    }
}

fn abris(e: &mut Entrees, f: &mut Sorties, c: &Colonnes) {
    let liste = e.ouvrages();
    let l = c.longueur;
    f.i(liste.len());
    for t in &liste {
        let p = t.politique();
        f.n(couverts::longueur(l, t));
        f.b(p.abri);
        f.b(p.interieur);
        f.n(p.exposition);
        f.b(p.echo);
        f.b(p.toit);
    }
    for [s, marge, genre] in e.liste(Entrees::v) {
        f.rang(couverts::segment(l, &liste, s, marge, genre_de(genre - 1.)));
        f.b(couverts::dans_tunnel(l, &liste, s, marge));
    }
    for [s, marge, degagement] in e.liste(Entrees::v) {
        let q = couverts::sortie(l, &liste, s, marge, degagement);
        f.b(q.is_some());
        if let Some(q) = q {
            f.n(q);
        }
    }
    let trace = c.trace();
    let prepare = match f.erreur(couverts::valider(l, &liste)) {
        Some(()) => f.erreur(Couverts::preparer(&trace, &liste)),
        None => None,
    };
    let attendu = e.b();
    let Some(prepare) = prepare else {
        assert!(!attendu, "refus propre au portage");
        return;
    };
    assert!(attendu, "refus manquant dans le portage");
    f.liste(prepare.blocs(), |f, b| {
        f.tab(b.axe.as_flattened());
        f.liste(&b.tranches, Sorties::emprise);
        f.emprise(&b.emprise);
    });
    for p in e.liste(Entrees::v::<3>) {
        let q = prepare.position(p);
        f.b(q.is_some());
        f.rang(q.map(|q| q.couvert));
        f.rang(q.map(|q| q.genre as usize));
        f.v(&q.map_or([0.; 4], |q| [q.s, q.d, q.sol, q.hauteur]));
        f.b(q.is_some());
        f.b(q.is_some_and(|q| q.interieur));
        f.b(q.is_some_and(|q| q.echo));
        let exposition = q.map_or(1., |q| q.exposition);
        f.n(exposition);
        f.n(match q.and_then(|q| q.ouvert) {
            None => 0.,
            Some(Cote::Gauche) => 1.,
            Some(Cote::Droite) => 2.,
        });
        f.b(prepare.abri(p));
        f.b(prepare.interieur(p));
        f.b(q.is_some());
        f.n(exposition);
    }
    galeries(f, &trace, &liste);
}

fn galeries(f: &mut Sorties, trace: &Trace, liste: &[Couvert]) {
    for t in liste {
        let Some(g) = f.erreur(couverts::construire_galerie(trace, t)) else {
            continue;
        };
        f.liste(&g.lots, |f, l| {
            f.boites(&l.objets);
            f.boites(&l.objets);
            f.v(&[l.x, l.z]);
        });
        f.liste(&g.lampes, |f, l| f.v(l));
    }
}

fn main() -> Result<(), Box<dyn Error>> {
    let [entrees, sorties] = [1, 2].map(|i| env::args().nth(i).expect("bords ENTREES SORTIES"));
    let octets = fs::read(entrees)?;
    let mut e = Entrees {
        valeurs: octets
            .as_chunks()
            .0
            .iter()
            .map(|b| f64::from_le_bytes(*b))
            .collect(),
        position: 0,
    };
    let mut f = Sorties::default();
    let mut colonnes = Colonnes::default();
    while e.position < e.valeurs.len() {
        match e.n() as u8 {
            1 => colonnes = Colonnes::lire(&mut e),
            2 => plan(&mut e, &mut f, &colonnes),
            3 => abris(&mut e, &mut f, &colonnes),
            4 => {
                let v = bords::identite(&e.texte());
                f.v(&v.fond);
                f.v(&v.accent);
                f.v(&v.texte);
                f.texte(v.embleme);
                f.tab(&v.lettres);
            }
            5 => {
                let rang = e.n() as usize;
                for [x, y, z] in e.liste(Entrees::v) {
                    f.n(match rang {
                        0 => math::sin(x),
                        1 => math::cos(x),
                        2 => math::tan(x),
                        3 => math::asin(x),
                        4 => math::atan2(x, y),
                        _ => math::hypot3(x, y, z),
                    });
                }
            }
            6 => galeries(&mut f, &colonnes.trace(), &e.ouvrages()),
            code => return Err(format!("code {code} inconnu, valeur {}", e.position).into()),
        }
    }
    fs::write(sorties, f.0)?;
    Ok(())
}
