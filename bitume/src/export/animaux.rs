//! Modèles des animaux : formes, clés d'animation, peuplement des quatre saisons et contenu du fichier `.faune`.
//!
//! Tout se calcule en double précision, avec les fonctions `Math` de Node, puis s'écrit en simple précision.
pub mod bibliotheque;
pub mod especes;
pub mod formes;
pub mod habitat;
pub mod hasard;
mod oiseaux;
pub mod peuplement;
mod poses;
mod quadrupedes;
#[cfg(test)]
mod tests;

use crate::circuit::{Parcours, max};
use bibliotheque::{Bibliotheque, Plage, pigment};
use especes::{Famille, Saison};
use ferro::fmath::{
    hypot2, hypot3,
    v8::{cos, pow, sin},
};
use formes::{Rang, TAU, Triangle, V3};
use habitat::{Decor, Grille};
use peuplement::{Appui, Peuplement, Trajet};
pub use poses::Bestiaire;
use poses::{Cle, Modele, Robe};
use std::collections::HashMap;
use std::f64::consts::SQRT_2;

const SIGNATURE: u32 = 0x4246_4131;
/// Clés d'une boucle d'animation.
const CLES: usize = 16;
/// Points d'une boucle de thermique, de côte ou de remontée.
const POINTS_BOUCLE: usize = 48;

/// Mouvement d'un membre, tel que le fichier le numérote.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Genre {
    Sol,
    Plane,
    Cotier,
    Migrateur,
    Marin,
    Pature,
}
impl Genre {
    fn vole(self) -> bool {
        matches!(self, Self::Plane | Self::Cotier | Self::Migrateur)
    }
}
struct Membre {
    entiers: [u32; 9],
    reels: [f64; 8],
}
struct Piece {
    plage: Plage,
    taille: V3,
    /// Position et quaternion à chaque clé.
    cles: Vec<[f64; 7]>,
}
/// Pièces d'un modèle, par niveau de détail, et rayon qui les contient toutes.
#[derive(Clone, Copy)]
struct Assemblage {
    debuts: [u32; 4],
    rayon: f64,
}
/// Contenu d'un fichier `.faune` avant compression.
struct Fichier<'a> {
    bete: &'a Bestiaire,
    formes: &'a mut dyn FnMut(Rang) -> Plage,
    modeles: HashMap<(&'static str, usize, bool), Assemblage>,
    membres: Vec<Membre>,
    pieces: Vec<Piece>,
    positions: Vec<[f64; 6]>,
    couleurs: Vec<u32>,
}
/// Quaternion des trois angles d'un volume.
fn rotation(r: V3) -> [f64; 4] {
    let [a, b, c] = r.map(|t| sin(t * 0.5));
    let [d, e, f] = r.map(|t| cos(t * 0.5));
    [
        a * e * f - d * b * c,
        d * b * f + a * e * c,
        d * e * c - a * b * f,
        d * e * f + a * b * c,
    ]
}
/// Un individu à écrire.
struct Individu<'a> {
    espece: &'static especes::Espece,
    robe: &'a Robe,
    cornes: usize,
    graine: f64,
    genre: Genre,
    saison: u32,
}
/// Instant de départ, durée et période d'un trajet, fréquence des battements.
struct Rythme {
    temps: f64,
    duree: f64,
    periode: f64,
    frequence: f64,
}
impl Fichier<'_> {
    /// Range les pièces du modèle à sa première rencontre, et les couleurs de l'individu à chaque fois.
    fn modele(&mut self, i: &Individu) -> (Assemblage, u32) {
        let vole = i.genre.vole();
        let cle = (i.espece.cle, i.cornes, vole);
        let connu = self.modeles.get(&cle).copied();
        let debut = self.couleurs.len() as u32;
        let mut debuts = [self.pieces.len() as u32; 4];
        let mut rayon = 0.;
        for lod in 1..=3 {
            let premiere = self.pieces.len();
            for j in 0..if connu.is_some() { 1 } else { CLES } {
                let tour = j as f64 / CLES as f64;
                let phase = TAU * j as f64 / CLES as f64;
                let pose = Cle {
                    cou: -0.74 + 0.13 * cos(phase * 3.) + 1.4 * pow(0.5 + 0.5 * cos(phase), 6.),
                    regard: 0.29 * sin(phase * 2.),
                    queue: 0.35 * sin(phase * 3.),
                    battement: tour,
                    diedre: if i.genre == Genre::Plane { 0.14 } else { 0.05 },
                    bat: if i.genre == Genre::Plane { 0.12 } else { 0.66 },
                    caudale: if i.genre == Genre::Marin {
                        0.17 * sin(phase)
                    } else {
                        0.
                    },
                };
                let volumes = (self.bete).poser(i.espece, lod, i.cornes, vole, pose, i.robe);
                for (rang, v) in volumes.iter().enumerate() {
                    if j == 0 {
                        self.couleurs.push(pigment(v.couleur, v.matiere));
                        if connu.is_some() {
                            continue;
                        }
                        self.pieces.push(Piece {
                            plage: (self.formes)(v.forme),
                            taille: v.s,
                            cles: Vec::with_capacity(CLES),
                        });
                    }
                    let ([x, y, z], [a, b, c, d]) = (v.p, rotation(v.r));
                    self.pieces[premiere + rang]
                        .cles
                        .push([x, y, z, a, b, c, d]);
                    let portee = hypot3(x, y, z) + 0.5 * hypot3(v.s[0], v.s[1], v.s[2]);
                    rayon = max(rayon, portee);
                }
            }
            debuts[usize::from(lod)] = self.pieces.len() as u32;
        }
        let assemblage = connu.unwrap_or(Assemblage { debuts, rayon });
        self.modeles.insert(cle, assemblage);
        (assemblage, debut)
    }
    fn ajouter(&mut self, i: &Individu, poses: &[Appui], r: &Rythme) {
        let Some(premiere) = poses.first() else {
            return;
        };
        let (assemblage, couleurs) = self.modele(i);
        let echelle = premiere.echelle;
        let hauteur = match self.bete.modele(i.espece.corps) {
            Modele::Baleine(_) => oiseaux::LONGUEUR_BALEINE * 0.3,
            Modele::Oiseau(m) if i.genre.vole() => m.envergure * 0.5,
            Modele::Oiseau(m) => m.hauteur,
            Modele::Quadrupede(m) => m.rig.hauteur,
        };
        let [a, b, c, d] = assemblage.debuts;
        self.membres.push(Membre {
            entiers: [
                a,
                b,
                c,
                d,
                couleurs,
                i.saison,
                i.genre as u32,
                self.positions.len() as u32,
                poses.len() as u32,
            ],
            reels: [
                assemblage.rayon * echelle,
                hauteur * echelle,
                echelle,
                i.graine,
                r.temps,
                r.duree,
                r.periode,
                r.frequence,
            ],
        });
        let places = poses
            .iter()
            .map(|p| [p.x, p.y, p.z, p.cap, p.tangage, p.roulis]);
        self.positions.extend(places);
    }
    /// Bêtes au sol, pâturages puis volants d'une saison.
    fn saison(&mut self, decor: &Decor, eau: f64, etat: &Peuplement, saison: u32) {
        let au_repos = |graine: f64| Rythme {
            temps: 0.,
            duree: 1.,
            periode: 1.,
            frequence: 0.095 + 0.055 * graine,
        };
        for (i, a) in etat.animaux.iter().enumerate() {
            let individu = Individu {
                espece: etat.groupes[a.groupe].espece,
                robe: &a.robe,
                cornes: a.cornes,
                graine: a.graine,
                genre: Genre::Sol,
                saison,
            };
            let place = etat.appui(decor, self.bete, i);
            self.ajouter(&individu, &[place], &au_repos(a.graine));
        }
        for site in &etat.patures {
            for i in 0..site.n {
                let (a, place) = etat.brouteur(decor, self.bete, site, i);
                let individu = Individu {
                    espece: etat.groupes[site.groupe].espece,
                    robe: &a.robe,
                    cornes: a.cornes,
                    graine: a.graine,
                    genre: Genre::Pature,
                    saison,
                };
                self.ajouter(&individu, &[place], &au_repos(a.graine));
            }
        }
        for v in &etat.volants {
            let mut v = v.clone();
            let robe = v.robe();
            for k in 0..v.oiseaux.len() {
                let o = v.oiseaux[k];
                let boucle = |rayon: f64| TAU * rayon / v.v;
                let (genre, duree, nombre) = match &mut v.trajet {
                    Trajet::Spirale { .. } => (Genre::Plane, boucle(o.r), POINTS_BOUCLE),
                    Trajet::Boucle { periode, .. } if v.espece.famille == Famille::Marin => {
                        (Genre::Marin, 0.24 * *periode, POINTS_BOUCLE)
                    }
                    Trajet::Boucle { a, b, .. } => {
                        let rayon = hypot2(*a, *b) / SQRT_2;
                        (Genre::Cotier, boucle(rayon), POINTS_BOUCLE)
                    }
                    Trajet::Traversee { d, periode, .. } => {
                        let duree = 2. * *d / v.v;
                        *periode = max(duree + 1., *periode);
                        (Genre::Migrateur, duree, (*d / 4.).ceil() as usize)
                    }
                };
                // Un trajet ouvert reprend à sa propre période ; une boucle se referme.
                let ouvert = match v.trajet {
                    Trajet::Traversee { periode, .. } => Some(periode),
                    Trajet::Boucle { periode, .. } if genre == Genre::Marin => Some(periode),
                    _ => None,
                };
                let n = nombre as f64;
                let poses: Vec<_> = (0..nombre + usize::from(ouvert.is_some()))
                    .filter_map(|j| {
                        let j = j as f64;
                        let t = if ouvert.is_some() {
                            crate::circuit::min(j / n, 0.999999) * duree - v.phase
                        } else {
                            j * duree / n
                        };
                        v.pose(&decor.sol, eau, k, t)
                    })
                    .collect();
                let individu = Individu {
                    espece: v.espece,
                    robe: &robe,
                    cornes: 0,
                    graine: o.battement % 1.,
                    genre,
                    saison,
                };
                let rythme = Rythme {
                    temps: ouvert.map_or(0., |p| v.phase % p),
                    duree,
                    periode: ouvert.unwrap_or(duree),
                    frequence: match genre {
                        Genre::Plane => 3.1,
                        Genre::Cotier if v.espece.cle == "pelican" => 1.9,
                        Genre::Cotier => 3.4,
                        Genre::Migrateur => 2.9,
                        _ => 0.45,
                    },
                };
                self.ajouter(&individu, &poses, &rythme);
            }
        }
    }
    fn ecrire(&self) -> Vec<u8> {
        let mut o = Vec::new();
        let entiers = |o: &mut Vec<u8>, v: &[u32]| {
            v.iter().for_each(|v| o.extend(v.to_le_bytes()));
        };
        let reels = |o: &mut Vec<u8>, v: &[f64]| {
            v.iter().for_each(|v| o.extend((*v as f32).to_le_bytes()));
        };
        let taille = [
            self.membres.len(),
            self.pieces.len(),
            self.positions.len(),
            self.couleurs.len(),
        ];
        entiers(&mut o, &[SIGNATURE]);
        entiers(&mut o, &taille.map(|n| n as u32));
        for m in &self.membres {
            entiers(&mut o, &m.entiers);
            reels(&mut o, &m.reels);
        }
        for p in &self.pieces {
            entiers(&mut o, &[p.plage.depart, p.plage.compte]);
            reels(&mut o, &p.taille);
            p.cles.iter().for_each(|c| reels(&mut o, c));
        }
        self.positions.iter().for_each(|p| reels(&mut o, p));
        entiers(&mut o, &self.couleurs);
        o
    }
}

/// Animaux d'un circuit pour les quatre saisons : contenu du fichier `.faune` avant compression.
///
/// Les formes rencontrées rejoignent la bibliothèque commune, `observer` reçoit chaque peuplement.
pub fn fabriquer(
    c: &Parcours,
    decor: &Decor,
    grille: &Grille,
    bete: &Bestiaire,
    bibliotheque: &mut Bibliotheque,
    mut observer: impl FnMut(&Peuplement),
) -> Vec<u8> {
    let mut formes = |rang: Rang| {
        let f = &bete.formes.0[rang];
        bibliotheque.enregistrer(&f.nom, &f.triangles, 0).plage
    };
    let mut f = Fichier {
        bete,
        formes: &mut formes,
        modeles: HashMap::new(),
        membres: Vec::new(),
        pieces: Vec::new(),
        positions: Vec::new(),
        couleurs: Vec::new(),
    };
    for (rang, saison) in Saison::TOUTES.into_iter().enumerate() {
        let etat = Peuplement::nouveau(c, decor, grille, bete, saison);
        observer(&etat);
        f.saison(decor, grille.eau, &etat, rang as u32);
    }
    f.ecrire()
}
/// Sommets d'une forme en simple précision : position puis normale, trois par triangle.
pub fn sommets(triangles: &[Triangle]) -> impl Iterator<Item = [f32; 6]> {
    triangles.iter().flat_map(|t| {
        (0..3).map(|i| {
            let (p, n) = (t[i], t[i + 3]);
            [p[0], p[1], p[2], n[0], n[1], n[2]].map(|v| v as f32)
        })
    })
}
