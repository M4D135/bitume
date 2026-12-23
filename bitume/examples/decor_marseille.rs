//! Banc du décor de Marseille : exécute les cas de `controles/decor-marseille-entrees.mjs` et écrit le même flux que
//! `controles/decor-marseille-ref.cjs`.
//!   decor_marseille ENTRÉES SORTIE
use bitume::circuit::{Maths, Parcours, creer_marseille};
use bitume::decor::marseille::*;
use std::collections::HashMap;
use std::fs::File;
use std::io::{BufWriter, Write};

struct Flux(BufWriter<File>);
impl Flux {
    fn suite(&mut self, v: impl IntoIterator<Item = f64>) {
        for x in v {
            let x = if x.is_nan() { f64::NAN } else { x };
            self.0.write_all(&x.to_le_bytes()).expect("écriture");
        }
    }
    fn num<const N: usize>(&mut self, v: [f64; N]) {
        self.suite(v);
    }
    fn n(&mut self, v: usize) {
        self.num([v as f64]);
    }
    fn oui(&mut self, v: bool) {
        self.num([f64::from(v)]);
    }
    fn nombres<T: Copy + Into<f64>>(&mut self, v: &[T]) {
        self.n(v.len());
        self.suite(v.iter().map(|&x| x.into()));
    }
    fn texte(&mut self, t: &str) {
        self.n(t.encode_utf16().count());
        self.suite(t.encode_utf16().map(f64::from));
    }
    fn nappe(&mut self, o: &Nappe) {
        self.nombres(&o.sommets);
        self.nombres(&o.indices);
        self.num(o.centre);
        self.num([o.rayon]);
        self.nombres(&o.herbe);
        self.n(match o.surface {
            Surface::Terrain => 0,
            Surface::Eau => 1,
            Surface::Panorama => 2,
        });
    }
    fn objet(&mut self, o: &Objet) {
        self.texte(&o.forme);
        self.num(o.p);
        self.num(o.s);
        self.oui(o.r.is_some());
        self.suite(o.r.into_iter().flatten());
        self.num([o.mat]);
        self.num(o.couleur);
        self.num([o.emission.unwrap_or(f64::NAN)]);
        self.oui(o.monde);
        self.texte(o.architecture);
        self.texte(o.partie);
        self.nombres(&o.masque.concat().concat());
        self.texte(o.solide.map_or("", Solide::genre));
        self.num([o.solide.map_or(f64::NAN, |_| f64::from(Solide::GROUPE))]);
        let releve = o.arbre.and_then(|a| a.releve);
        self.num([
            o.arbre.map_or(f64::NAN, |a| f64::from(a.bois)),
            releve.map_or(f64::NAN, |r| r.0),
        ]);
        self.texte(releve.map_or("", |r| r.1));
    }
    fn pose(&mut self, pose: &Pose) {
        self.n(pose.groupes.len());
        let mut rangs = HashMap::new();
        for g in &pose.groupes {
            self.oui(g.origine == Origine::Arbre);
            self.num([g.x, g.z]);
            self.n(g.objets.len());
            self.n(match g.loin {
                Loin::Rien => 0,
                Loin::Memes => 1,
                Loin::Autres(_) => 2,
            });
            for o in &g.objets {
                rangs.insert(std::ptr::from_ref(o), rangs.len());
                self.objet(o);
            }
            if let Loin::Autres(loin) = &g.loin {
                self.n(loin.len());
                loin.iter().for_each(|o| self.objet(o));
            }
        }
        self.n(pose.objets().count());
        for o in pose.objets() {
            self.n(rangs[&std::ptr::from_ref(o)]);
        }
        self.n(pose.marqueurs.len());
        for m in &pose.marqueurs {
            self.texte(m.nom);
            self.num(m.p);
            self.num([m.rayon, m.hauteur]);
        }
    }
    fn anneaux(&mut self) {
        let mut r = alea(4677);
        for i in 0..6000 {
            let anneau: Vec<_> = (0..3 + i % 8)
                .map(|_| [(r() * 12.).floor(), (r() * 12.).floor() / 2.])
                .collect();
            match trianguler(&anneau) {
                Some(t) => {
                    self.n(t.len() * 3);
                    self.suite(t.concat().into_iter().map(|i| i as f64));
                }
                None => self.num([-1.]),
            }
        }
    }
    fn fonctions(&mut self, m: &Marseille, c: &Parcours) {
        let mut s = -20.;
        while s < c.longueur + 20. {
            for genre in ["herbe", "jupe", "bitume"] {
                self.oui(couper_accotement(c, s, genre));
            }
            s += 1.25;
        }
        let mut autre = c.clone();
        autre.id = "sierra".into();
        self.oui(couper_accotement(&autre, 2200., "herbe"));
        self.n(ouvrages(&autre).len());
        self.oui(m.terrain(&autre, &Reglages::default()).is_some());
        self.oui(m.poser(&autre, &outils()).is_some());
        for (nom, zone) in ouvrages(c) {
            self.num([zone.debut, zone.fin]);
            self.texte(nom);
        }
        for p in &PONTS_MACONNES {
            self.texte(p.nom);
            self.num([p.debut, p.fin, p.naissance]);
            self.nombres(&p.arches.concat());
            self.num(p.pierre);
        }
    }
}
fn outils() -> Outils<'static> {
    Outils {
        sol: None,
        qualite: Qualite::Haute,
        qualite_arbres: None,
        saison: None,
        rochers: ROCHERS_GALETS,
        arbres: false,
    }
}

fn alea(graine: u32) -> impl FnMut() -> f64 {
    let mut a = graine;
    move || {
        a = a.wrapping_add(0x6D2B79F5);
        let t = (a ^ (a >> 15)).wrapping_mul(1 | a);
        let t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
        f64::from(t ^ (t >> 14)) / 4294967296.
    }
}
#[rustfmt::skip]
const LIMITES: [f64; 32] = [
    -0., -1e-20, 1e-20, 12., -12., 192., -192., 191.99999999999997, -1052., -956., -107., -11., 30., 175., 40., 350., 1260.,
    -2584., 1176., -860., 4676., -7152., -3664., 944., 3984., -3984., -3680., 1728., 1920., 9e4, -1e7, 1e12,
];
fn sondes(c: &Parcours, nombre: usize) -> Vec<[f64; 2]> {
    let mut r = alea(20261223);
    let limites = LIMITES.iter().flat_map(|&x| LIMITES.map(|z| [x, z]));
    let trace = (0..c.n).step_by(97).map(|i| [c.x[i], c.z[i]]);
    (limites.chain(trace))
        .chain((0..nombre).map(|i| {
            let k = (r() * c.n as f64) as usize;
            let (u, v) = (r() - 0.5, r() - 0.5);
            match i % 8 {
                0..3 => [c.x[k] + u * 80., c.z[k] + v * 80.],
                3 | 4 => [c.x[k] + u * 900., c.z[k] + v * 900.],
                5 => [u * 5200. - 600., v * 7000. + 1800.],
                6 => [(u * 400.).floor() * 12., (v * 500.).floor() * 12. + 1800.],
                _ => [u * 16000., v * 16000.],
            }
        }))
        .collect()
}
fn qualite(v: f64) -> Option<Qualite> {
    match v {
        0. => Some(Qualite::Basse),
        1. => Some(Qualite::Moyenne),
        2. => Some(Qualite::Haute),
        _ => None,
    }
}

fn main() {
    let arguments: Vec<String> = std::env::args().collect();
    let entrees: Vec<f64> = std::fs::read(&arguments[1])
        .expect("entrées")
        .chunks_exact(8)
        .map(|b| f64::from_le_bytes(b.try_into().expect("huit octets")))
        .collect();
    let mut f = Flux(BufWriter::new(File::create(&arguments[2]).expect("sortie")));
    let complet = Marseille::charger();
    for (rang, l) in entrees.chunks_exact(24).enumerate() {
        let &[
            graine,
            dx,
            dy,
            dz,
            echelle,
            largeur,
            pont,
            dpont,
            stands,
            dstands,
            darrivee,
            dlongueur,
            modules,
            matieres,
            organique,
            cinema,
            neige,
            horizon,
            palier,
            arbres,
            saison,
            sans_sol,
            etapes,
            nombre,
        ] = l
        else {
            unreachable!()
        };
        let (modules, etapes) = (modules as u32, etapes as u32);
        let garder = |bit: u32| modules & bit != 0;
        let m = Marseille {
            relief: complet.relief.clone().filter(|_| garder(1)),
            bati: complet.bati.clone().filter(|_| garder(2)),
            frioul: complet.frioul.clone().filter(|_| garder(4)),
        };
        let mut c = creer_marseille(graine as u32, Maths::V8);
        for i in 0..c.n {
            let (x, y, z) = (c.x[i], c.y[i], c.z[i]);
            c.x.ecrire(i, x * echelle + dx);
            c.y.ecrire(i, y + dy);
            c.z.ecrire(i, z * echelle + dz);
        }
        if !largeur.is_nan() {
            c.largeur = largeur;
        }
        match pont {
            1. => c.ponts.clear(),
            2. => c.ponts.iter_mut().for_each(|p| {
                p.debut += dpont;
                p.fin += dpont;
            }),
            _ => {}
        }
        if stands == 1. {
            c.stands = None;
        } else if stands == 2.
            && let Some(v) = &mut c.stands
        {
            for k in [
                &mut v.debut,
                &mut v.fin,
                &mut v.garage0,
                &mut v.garage1,
                &mut v.mur0,
                &mut v.mur1,
                &mut v.s_box,
            ] {
                *k += dstands;
            }
        }
        c.arrivee += darrivee;
        c.longueur += dlongueur;
        f.n(rang);
        f.n(c.n);
        if etapes & 8 != 0 {
            f.n(m.formes().count());
            for forme in m.formes() {
                f.texte(&forme.nom);
                f.n(forme.triangles.len());
                f.suite(forme.triangles.iter().flatten().flatten().copied());
            }
        }
        let reglages = Reglages {
            matieres: matieres != 0.,
            organique: organique != 0.,
            decor_cinema: cinema != 0.,
            neige_volume: neige != 0.,
            horizon: match horizon {
                1. => Horizon::Complet,
                2. => Horizon::Etendu,
                3. => Horizon::Couloir,
                _ => Horizon::Defaut,
            },
        };
        let terrain = m.terrain(&c, &reglages).expect("circuit de Marseille");
        if etapes & 1 != 0 {
            f.n(terrain.nappes.len());
            terrain.nappes.iter().for_each(|o| f.nappe(o));
            let g = Terrain::GRILLE;
            f.num(terrain.bornes);
            f.num([NIVEAU_MER, g.x0, g.z0, g.pas]);
            f.oui(g.alterne);
            f.oui(g.diagonales_inversees);
        }
        if etapes & 4 != 0 {
            for [x, z] in sondes(&c, nombre as usize) {
                f.num([x, z, terrain.sol(x, z), terrain.sol_rendu(x, z)]);
                let ile = m.frioul.as_ref().and_then(|v| v.hauteur(x, z));
                f.num([ile.unwrap_or(f64::NAN)]);
                for r in [0., 3., 20.] {
                    f.oui(m.bati.as_ref().is_some_and(|b| b.occupe(x, z, r)));
                }
            }
        }
        if etapes & 16 != 0 {
            f.fonctions(&m, &c);
        }
        if etapes & 32 != 0 {
            f.anneaux();
        }
        if etapes & 2 != 0 {
            let sol = |x, z| terrain.sol(x, z);
            let outils = Outils {
                sol: (sans_sol == 0.).then_some(&sol),
                qualite: qualite(palier).unwrap_or_default(),
                qualite_arbres: qualite(arbres),
                saison: match saison {
                    0. => Some(Saison::Printemps),
                    1. => Some(Saison::Ete),
                    2. => Some(Saison::Automne),
                    3. => Some(Saison::Hiver),
                    _ => None,
                },
                rochers: if garder(16) {
                    ROCHERS_CALANQUES
                } else {
                    ROCHERS_GALETS
                },
                arbres: garder(8),
            };
            f.pose(&m.poser(&c, &outils).expect("circuit de Marseille"));
        }
    }
    f.0.flush().expect("écriture");
}
