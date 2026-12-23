//! Réserve des objets du décor et rangement par lots de dessin.
//!
//! L'original partage ses objets entre le lot proche, le lot lointain et la case d'arbres, puis les modifie en place.
//! Ici, chaque objet vit une seule fois dans la réserve et les listes n'en gardent que le rang.
use super::super::calcul::Vecteur;
use super::super::{Limites, Lointain, Lot, Objet, Proche};
use super::axe::Index;
use super::outils::{Alea, graine as graine_du};
use super::terrain::Terrain;
use super::themes::{Profil, Theme};
use crate::circuit::{Maths, Parcours, arrondi, max, min};
use crate::decor::cadre;
use crate::decor::lieux::Lieux;
use std::collections::{HashMap, HashSet};

/// Longueur de piste d'un lot, en mètres.
const TRONCON: f64 = 150.;

/// Un lot de l'assemblage.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub(super) enum Cle {
    /// Tranche de 150 m de piste.
    Piste(i64),
    /// Case de 420 m, loin de la piste.
    Loin(i64, i64),
    /// Les mêmes, pour les bords de route.
    BordPiste(i64),
    BordLoin(i64, i64),
    /// Panneaux de virage et de saut.
    Repere(i64),
    Maison(usize),
}
#[derive(Clone, Debug, Default)]
pub(super) struct Groupe {
    pub objets: Vec<u32>,
    pub loin: Vec<u32>,
    pub lointain: bool,
    pub bascule: Option<f64>,
}
/// Lots dans l'ordre de leur ouverture.
#[derive(Clone, Debug, Default)]
pub(super) struct Groupes {
    pub liste: Vec<Groupe>,
    rangs: HashMap<Cle, usize>,
}
impl Groupes {
    pub fn ouvrir(&mut self, cle: Cle, lointain: bool) -> &mut Groupe {
        let rang = *self.rangs.entry(cle).or_insert_with(|| {
            self.liste.push(Groupe {
                lointain,
                ..Groupe::default()
            });
            self.liste.len() - 1
        });
        &mut self.liste[rang]
    }
}

/// Boîte qui contient la ligne des stands et ses abords.
#[derive(Clone, Copy, Debug)]
struct Reserve {
    x: [f64; 2],
    z: [f64; 2],
    d_fond: f64,
}
impl Reserve {
    fn nouvelle(c: &Parcours) -> Option<Self> {
        let v = c.stands.as_ref()?;
        let marge = v.d_box.abs() + 15.;
        let mut r = Self {
            x: [f64::INFINITY, f64::NEG_INFINITY],
            z: [f64::INFINITY, f64::NEG_INFINITY],
            d_fond: v.d_fond.abs(),
        };
        let mut s = v.debut;
        while s <= v.fin + c.pas {
            let f = cadre(c, arrondi(s / c.pas) as i64);
            r.x = [min(r.x[0], f.x - marge), max(r.x[1], f.x + marge)];
            r.z = [min(r.z[0], f.z - marge), max(r.z[1], f.z + marge)];
            s += c.pas;
        }
        Some(r)
    }
}

/// État partagé par les poseurs.
pub(super) struct Chantier<'e, 'a> {
    pub c: &'a Parcours,
    pub m: Maths,
    /// Demi-largeur de la chaussée.
    pub w: f64,
    pub theme: &'e Theme,
    pub saison: &'e Profil,
    pub limites: Limites<'e>,
    pub index: &'e Index,
    pub terrain: &'e Terrain<'a>,
    pub lieux: &'e Lieux,
    pub organique: bool,
    /// Palier de construction léger.
    pub leger: bool,
    pub graine: u32,
    pub hasard: Alea,
    pub objets: Vec<Objet>,
    pub groupes: Groupes,
    /// Pierres que les voitures poussent, hors des lots.
    pub mobiles: Vec<u32>,
    /// Objets déjà jugés compatibles avec la ligne des stands.
    pub admis: HashSet<u32>,
    reserve: Option<Reserve>,
}
impl<'e, 'a> Chantier<'e, 'a> {
    #[expect(
        clippy::too_many_arguments,
        reason = "un seul appel, dans l'assemblage"
    )]
    pub fn nouveau(
        c: &'a Parcours,
        theme: &'e Theme,
        saison: &'e Profil,
        limites: Limites<'e>,
        index: &'e Index,
        terrain: &'e Terrain<'a>,
        lieux: &'e Lieux,
        organique: bool,
        leger: bool,
    ) -> Self {
        let graine = graine_du_decor(c);
        Self {
            c,
            m: c.maths,
            w: c.largeur / 2.,
            theme,
            saison,
            limites,
            index,
            terrain,
            lieux,
            organique,
            leger,
            graine,
            hasard: Alea::neuf(graine),
            objets: Vec::new(),
            groupes: Groupes::default(),
            mobiles: Vec::new(),
            admis: HashSet::new(),
            reserve: Reserve::nouvelle(c),
        }
    }
    pub fn limite(&self, cote: f64, i: usize) -> f64 {
        let colonne = if cote < 0. {
            self.limites.g
        } else {
            self.limites.d
        };
        colonne.get(i).copied().unwrap_or(f64::NAN)
    }
    pub fn sol(&self, x: f64, z: f64) -> f64 {
        self.terrain.sol(x, z)
    }
    /// Un disque touche l'aire de service.
    pub fn dans_reserve(&self, x: f64, z: f64, rayon: f64) -> bool {
        let Some(r) = &self.reserve else {
            return false;
        };
        if x + rayon < r.x[0] || x - rayon > r.x[1] || z + rayon < r.z[0] || z - rayon > r.z[1] {
            return false;
        }
        let (c, m) = (self.c, self.m);
        let Some(i) = self.index.interroger(x, z, r.d_fond + rayon + 40.).i else {
            return false;
        };
        let (dx, dz) = (x - c.x[i], z - c.z[i]);
        let (co, si) = (m.cos(c.cap[i]), m.sin(c.cap[i]));
        c.emprise_stands(
            i as f64 * c.pas + dx * co + dz * si,
            -dx * si + dz * co,
            rayon,
        )
    }

    /// Met un lot en réserve et rend les rangs de ses deux listes.
    pub fn garder(&mut self, objets: Vec<Objet>, loin: Vec<Lointain>) -> [Vec<u32>; 2] {
        let debut = self.objets.len();
        self.objets.extend(objets);
        let proches = (debut as u32..self.objets.len() as u32).collect();
        let loin = loin
            .into_iter()
            .map(|l| match l {
                Lointain::Meme(rang) => (debut + rang) as u32,
                Lointain::Propre(o) => {
                    self.objets.push(*o);
                    self.objets.len() as u32 - 1
                }
            })
            .collect();
        [proches, loin]
    }
    fn cle(&self, x: f64, z: f64, proche: Option<usize>) -> Cle {
        match proche {
            Some(i) => Cle::Piste(self.tranche(i)),
            None => Cle::Loin((x / 420.).floor() as i64, (z / 420.).floor() as i64),
        }
    }
    fn tranche(&self, i: usize) -> i64 {
        (i as f64 * self.c.pas / TRONCON).floor() as i64
    }
    /// Range un lot sans séparer les pierres mobiles.
    pub fn deposer(&mut self, lot: Lot, proche: Option<usize>) -> [Vec<u32>; 2] {
        let cle = self.cle(lot.x, lot.z, proche);
        let rangs = self.garder(lot.objets, lot.loin);
        let groupe = self.groupes.ouvrir(cle, proche.is_none());
        groupe.objets.extend(&rangs[0]);
        groupe.loin.extend(&rangs[1]);
        rangs
    }
    pub fn ajouter(&mut self, lot: Lot) -> [Vec<u32>; 2] {
        self.ajouter_pres(lot, None)
    }
    /// `connu` : recherche déjà faite, valable à moins de 120 m.
    pub fn ajouter_pres(&mut self, lot: Lot, connu: Option<Proche>) -> [Vec<u32>; 2] {
        let q = connu
            .filter(|q| q.d < 120.)
            .unwrap_or_else(|| self.index.interroger(lot.x, lot.z, 300.));
        let proche = q.i.filter(|_| q.d < 330.);
        let cle = self.cle(lot.x, lot.z, proche);
        let rangs = self.garder(lot.objets, lot.loin);
        let groupe = self.groupes.ouvrir(cle, proche.is_none());
        for &o in &rangs[0] {
            if self.objets[o as usize].mobile.is_some() {
                self.mobiles.push(o);
            } else {
                groupe.objets.push(o);
            }
        }
        let fixes = rangs[1].iter().copied();
        groupe
            .loin
            .extend(fixes.filter(|&o| self.objets[o as usize].mobile.is_none()));
        rangs
    }
    /// Lots des bords de route, à part des lots historiques.
    pub fn ajouter_bord(&mut self, lot: Lot) {
        let q = self.index.interroger(lot.x, lot.z, 300.);
        let proche = q.i.filter(|_| q.d < 330.);
        let cle = match self.cle(lot.x, lot.z, proche) {
            Cle::Piste(k) => Cle::BordPiste(k),
            Cle::Loin(i, j) => Cle::BordLoin(i, j),
            autre => autre,
        };
        self.verser(cle, proche.is_none(), lot);
    }
    pub fn ajouter_repere(&mut self, lot: Lot) {
        let q = self.index.interroger(lot.x, lot.z, 80.);
        // Un point sans échantillon rejoint la tranche d'avant la ligne.
        let cle = Cle::Repere(q.i.map_or(-1, |i| self.tranche(i)));
        self.verser(cle, false, lot);
    }
    pub fn verser(&mut self, cle: Cle, lointain: bool, lot: Lot) {
        let [proches, loin] = self.garder(lot.objets, lot.loin);
        let groupe = self.groupes.ouvrir(cle, lointain);
        groupe.objets.extend(proches);
        groupe.loin.extend(loin);
    }

    /// Retire d'une liste ce qui empiète sur la ligne des stands. Une couronne refusée emporte son tronc.
    pub fn degager(&mut self, liste: &mut Vec<u32>, refuses: &mut HashSet<u32>) {
        let Some(r) = self.reserve else {
            return;
        };
        // Un objet de 64 m au plus, hors de cette garde, ne peut pas atteindre l'aire.
        let [xmin, xmax] = [r.x[0] - 64., r.x[1] + 64.];
        let [zmin, zmax] = [r.z[0] - 64., r.z[1] + 64.];
        liste.retain(|&rang| {
            let o = &self.objets[rang as usize];
            let ([x, _, z], [sx, sy, sz]) = (o.p, o.s);
            if (x < xmin || x > xmax || z < zmin || z > zmax)
                && sx.abs() <= 64.
                && sz.abs() <= 64.
                && sy <= 64.
                || self.admis.contains(&rang)
            {
                return true;
            }
            if refuses.contains(&rang) {
                return false;
            }
            let mut rayon = self.m.hypot(sx, sz) * 0.5 + 0.2;
            let tronc =
                o.collision == Some("tronc") || o.arbre.is_some_and(|a| a.partie == "tronc");
            if self.organique && tronc {
                rayon = max(rayon, sy * 0.55);
            }
            if self.dans_reserve(x, z, rayon) {
                refuses.insert(rang);
                return false;
            }
            self.admis.insert(rang);
            true
        });
    }
}
/// Graine du hasard partagé par les poseurs.
pub(super) fn graine_du_decor(c: &Parcours) -> u32 {
    let g = graine_du(c) * 7919. + 13.;
    super::super::calcul::entier32(g)
}
/// Boîte orientée, la primitive la plus fréquente.
pub(super) fn boite(p: Vecteur, s: Vecteur, r: Vecteur, mat: f64, couleur: Vecteur) -> Objet {
    Objet::neuf("box", p, s, r, mat, couleur)
}
pub(super) fn cylindre(p: Vecteur, s: Vecteur, mat: f64, couleur: Vecteur) -> Objet {
    Objet::neuf("cylinder", p, s, [0.; 3], mat, couleur)
}
impl Objet {
    pub(super) fn heurtable(mut self, genre: &'static str) -> Self {
        self.collision = Some(genre);
        self
    }
}
