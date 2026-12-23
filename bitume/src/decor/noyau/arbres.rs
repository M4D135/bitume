//! Arbres du circuit : silhouettes, saison, retenue et cases de dessin.
use super::super::calcul::{Vecteur, lisse};
use super::super::lieux::destinations::Pont;
use super::super::objet::PartieArbre;
use super::super::paysages::baikal;
use super::super::{Lointain, Lot, Objet, Proche};
use super::lots::{Chantier, cylindre};
use super::outils::{Alea, hache};
use super::terrain::Terrain;
use super::themes::{Famille, Profil, Theme};
use crate::circuit::arrondi;
use crate::export::vegetation::{Ecologie, Richesse};
use std::collections::{HashMap, HashSet};

/// Côté d'une case de dessin.
pub const CASE_ARBRES: f64 = 60.;

/// Endroit d'où tombent des feuilles.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SourceFeuilles {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub rayon: f64,
    pub sol: f64,
}
#[derive(Clone, Debug, Default)]
pub(super) struct Case {
    pub i: i64,
    pub j: i64,
    pub objets: Vec<u32>,
    pub loin: Vec<u32>,
}
/// Cases d'arbres, dans l'ordre de leur premier arbre.
#[derive(Clone, Debug, Default)]
pub(super) struct Cases {
    pub liste: Vec<Case>,
    rangs: HashMap<(i64, i64), usize>,
    /// Objets rangés ici, à retirer du mobilier.
    pub membres: HashSet<u32>,
}
impl Cases {
    pub fn ranger(&mut self, x: f64, z: f64, [objets, loin]: &[Vec<u32>; 2]) {
        let [i, j] = [x, z].map(|v| (v / CASE_ARBRES).floor() as i64);
        let rang = *self.rangs.entry((i, j)).or_insert_with(|| {
            self.liste.push(Case {
                i,
                j,
                ..Case::default()
            });
            self.liste.len() - 1
        });
        let case = &mut self.liste[rang];
        case.objets.extend(objets);
        case.loin.extend(loin);
        self.membres.extend(objets.iter().chain(loin));
    }
}
/// Peuplement du circuit et règles qui retiennent un arbre.
pub(super) struct Foret<'a> {
    pub ecologie: &'a Ecologie,
    pub pont: Option<&'a Pont>,
    pub maisons: &'a [baikal::Maison],
    /// Absent au palier le plus léger, où les arbres restent dans les lots du mobilier.
    pub cases: Option<Cases>,
    pub positions: Vec<[f64; 2]>,
    pub feuilles: Vec<SourceFeuilles>,
}

fn feuillage(p: Vecteur, s: Vecteur, lacet: f64, couleur: Vecteur) -> Objet {
    Objet::neuf("foliage", p, s, [0., lacet, 0.], 11., couleur)
}
/// Silhouette d'un arbre : tronc et couronnes, plus une couronne unique au loin. L'ordre des tirages fixe la suite.
pub(super) fn arbre([x, y, z]: Vecteur, essence: Option<&str>, r: &mut Alea) -> Lot {
    let (vert, taille) = match essence {
        Some("conifere") => ([0.10, 0.24, 0.11], 11.),
        Some("pin") => ([0.20, 0.32, 0.12], 9.),
        _ => ([0.17, 0.31, 0.09], 7.),
    };
    let v = r.varier(vert, 0.35);
    let h = taille * (0.75 + r.tirer() * 0.55);
    let penche = (r.tirer() - 0.5) * 0.12;
    let mut lot = Lot {
        x,
        z,
        ..Lot::default()
    };
    let tronc = Objet {
        r: [penche, 0., penche * 0.7],
        detail: Some(1.),
        ..cylindre(
            [x, y + h * 0.42, z],
            [h * 0.045, h * 0.84, h * 0.045],
            10.,
            [0.30, 0.21, 0.13],
        )
    };
    lot.poser(tronc.heurtable("tronc"), false);
    let loin = match essence {
        Some("pin") => {
            let decale = x + penche * h * 0.4;
            for (p, s, f) in [
                ([decale, y + h * 0.92, z], [0.78, 0.26], 1.),
                ([decale + 1., y + h * 0.82, z - 0.8], [0.5, 0.2], 0.9),
            ] {
                let s = [h * s[0], h * s[1], h * s[0]];
                lot.poser(feuillage(p, s, r.tirer() * 6., v.map(|q| q * f)), false);
            }
            feuillage([x, y + h * 0.9, z], [h * 0.8, h * 0.3, h * 0.8], 0., v)
        }
        Some("conifere") => {
            for k in 0..3 {
                let k = f64::from(k);
                let large = h * (0.42 - k * 0.1);
                lot.poser(
                    feuillage(
                        [x, y + h * (0.38 + k * 0.22), z],
                        [large, h * 0.34, large],
                        r.tirer() * 6.,
                        v.map(|q| q * (1. - k * 0.06)),
                    ),
                    false,
                );
            }
            feuillage([x, y + h * 0.56, z], [h * 0.4, h * 0.8, h * 0.4], 0., v)
        }
        _ => {
            let c = h * (0.62 + r.tirer() * 0.2);
            lot.poser(
                feuillage([x, y + h * 0.86, z], [c, c * 0.82, c], r.tirer() * 6., v),
                false,
            );
            let p = [
                x + (r.tirer() - 0.5) * 2.,
                y + h * 0.66,
                z + (r.tirer() - 0.5) * 2.,
            ];
            lot.poser(
                feuillage(
                    p,
                    [c * 0.7, c * 0.6, c * 0.7],
                    r.tirer() * 6.,
                    v.map(|q| q * 0.88),
                ),
                false,
            );
            feuillage([x, y + h * 0.8, z], [c * 1.05, c * 0.9, c * 1.05], 0., v)
        }
    };
    lot.loin.push(Lointain::Propre(Box::new(loin)));
    lot
}
fn est_tronc(o: &Objet) -> bool {
    o.collision == Some("tronc")
}
fn est_couronne(o: &Objet) -> bool {
    o.forme == "foliage" || !est_tronc(o) && o.forme.starts_with("arbre-")
}
/// Chaque objet d'un lot une seule fois : les proches, puis ceux que la version lointaine ne partage pas.
pub(super) fn parties(lot: &mut Lot) -> impl Iterator<Item = &mut Objet> {
    let propres = lot.loin.iter_mut().filter_map(|l| match l {
        Lointain::Propre(o) => Some(&mut **o),
        Lointain::Meme(_) => None,
    });
    lot.objets.iter_mut().chain(propres)
}
/// Saison du paysage dominant à cet endroit.
pub(super) fn saison_a<'t>(terrain: &'t Terrain, saison: &'t Profil, x: f64, z: f64) -> &'t Profil {
    match terrain.second_paysage(x, z) {
        Some((part, second)) if part >= 0.5 => second,
        _ => saison,
    }
}
impl Foret<'_> {
    /// Couleurs de saison, source de feuilles mortes et désignation des parties.
    pub fn habiller(
        &mut self,
        ch: &Chantier,
        lot: &mut Lot,
        essence: Option<&'static str>,
        sol_source: Option<f64>,
        habitat: &Richesse,
    ) {
        let (x, z) = (lot.x, lot.z);
        let saison = saison_a(ch.terrain, ch.saison, x, z);
        let pied = (lot.objets.iter().find(|o| est_tronc(o))).map(|o| (o.s[1], o.p[1]));
        let caduc = essence == Some("feuillu");
        let famille = if caduc {
            Famille::Caduc
        } else {
            Famille::Persistant
        };
        for o in parties(lot) {
            let couronne = est_couronne(o);
            if couronne && o.bois_arbre != Some(true) {
                o.couleur = saison.teinte(famille, o.couleur, o.p[0], o.p[2], Some(habitat));
            }
            if couronne || est_tronc(o) {
                let partie = if est_tronc(o) {
                    "tronc"
                } else if o.bois_arbre == Some(true) {
                    "bois"
                } else {
                    "feuillage"
                };
                o.arbre = Some(PartieArbre {
                    essence: essence.unwrap_or(""),
                    partie,
                });
                if ch.theme.baikal {
                    o.essence_baikal = essence;
                    if caduc && partie != "feuillage" {
                        o.couleur = [0.70, 0.72, 0.65];
                    }
                }
            }
        }
        if saison.feuilles
            && caduc
            && let Some((haut, milieu)) = pied
        {
            let h = haut / 0.84;
            let sol = milieu - h * 0.42 + 0.2;
            self.feuilles.push(SourceFeuilles {
                x,
                y: sol + h * 0.78,
                z,
                rayon: h * 0.36,
                sol: sol_source.unwrap_or(sol),
            });
        }
    }
    /// Pose l'arbre si le lieu est libre et assez boisé.
    pub fn retenir(
        &mut self,
        ch: &mut Chantier,
        mut lot: Lot,
        essence: Option<&'static str>,
        connu: Option<Proche>,
    ) {
        let (x, z, m) = (lot.x, lot.z, ch.m);
        if ch.dans_reserve(x, z, 5.) {
            return;
        }
        if let Some(p) = self.pont {
            let (dx, dz) = (x - p.f.x, z - p.f.z);
            if (dx * p.tx + dz * p.tz).abs() < p.demi + 10.
                && (dz * p.tx - dx * p.tz).abs() < ch.c.limite + 14.
            {
                return;
            }
        }
        let noye = (ch.terrain.niveau_eau_local(x, z)).is_some_and(f64::is_finite);
        if noye || (self.maisons.iter()).any(|k| m.hypot(k.x - x, k.z - z) < 18.) {
            return;
        }
        let habitat = self.ecologie.richesse(x, z);
        let hasard = || {
            hache(
                arrondi(x * 8.),
                arrondi(z * 8.),
                f64::from(ch.graine) + 337.,
            )
        };
        if !ch.theme.pacifique && (habitat.boisement < 0.08 || hasard() > habitat.boisement) {
            return;
        }
        self.habiller(ch, &mut lot, essence, None, &habitat);
        let rangs = ch.ajouter_pres(lot, connu);
        self.positions.push([x, z]);
        if let Some(cases) = &mut self.cases {
            cases.ranger(x, z, &rangs);
        }
    }
    pub fn essence(&self, terrain: &Terrain, th: &Theme, x: f64, z: f64) -> Option<&'static str> {
        match &terrain.baikal {
            Some(p) if th.baikal => Some(p.essence(x, z)),
            _ => th.essence,
        }
    }
}
/// Densité du bruit au-dessous de laquelle le terrain reste nu, selon la distance à la piste.
pub(super) fn seuil_de_futaie(densite: f64, dense: bool, distance: f64) -> f64 {
    let densite = if dense {
        crate::circuit::min(0.88, densite + 0.18)
    } else {
        densite
    };
    let bord = if dense { 19. } else { 30. };
    1. - densite + lisse(bord, 60., distance) * -0.08 + lisse(200., 460., distance) * 0.12
}
