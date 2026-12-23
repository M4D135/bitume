//! Assemblage d'un animal au repos : corps à l'origine, seules la tête, la queue et les ailes suivent la clé.
use super::especes::*;
use super::formes::*;
use super::{oiseaux, quadrupedes as quadru};
use crate::circuit::max;
use ferro::fmath::v8::{asin, atan2, cos, sin};
use std::f64::consts::PI;

const POIL: f64 = 18.;
const CORNE: f64 = 17.;
const NOIR: Rgb = [0.025, 0.022, 0.02];

/// Corps de toutes les espèces et leurs formes.
#[derive(Clone, Debug)]
pub struct Bestiaire {
    pub formes: Formes,
    pattes: quadru::Pattes,
    quadrupedes: Vec<quadru::Modele>,
    criniere_epaisse: Rang,
    oiseaux: Vec<oiseaux::Modele>,
    baleine: oiseaux::Baleine,
}
impl Default for Bestiaire {
    fn default() -> Self {
        Self::nouveau()
    }
}
#[derive(Clone, Copy, Debug)]
pub enum Modele<'a> {
    Quadrupede(&'a quadru::Modele),
    Oiseau(&'a oiseaux::Modele),
    Baleine(oiseaux::Baleine),
}
impl Bestiaire {
    pub fn nouveau() -> Self {
        let mut formes = Formes::default();
        let f = &mut formes;
        let pattes = quadru::Pattes::inscrire(f);
        let quadrupedes = quadru::MODELES
            .iter()
            .map(|&q| {
                // La première espèce cornue de chaque morphologie donne la forme de ses cornes.
                let cornes = (ESPECES.iter())
                    .filter(|e| e.corps == Corps::Quadrupede(q.nom))
                    .find_map(|e| e.cornes);
                quadru::Modele::inscrire(f, q, cornes)
            })
            .collect();
        let equide = (quadru::MODELES.iter())
            .find(|q| q.nom == "equide")
            .unwrap_or(&quadru::MODELES[0]);
        let criniere_epaisse = f.inscrire("equide-criniere-epaisse", equide.criniere(1.6));
        let oiseaux = oiseaux::MODELES
            .iter()
            .map(|&o| oiseaux::Modele::inscrire(f, o))
            .collect();
        let baleine = oiseaux::Baleine::inscrire(f);
        Self {
            formes,
            pattes,
            quadrupedes,
            criniere_epaisse,
            oiseaux,
            baleine,
        }
    }
    pub fn modele(&self, corps: Corps) -> Modele<'_> {
        let baleine = Modele::Baleine(self.baleine);
        match corps {
            Corps::Quadrupede(nom) => (self.quadrupedes.iter())
                .find(|m| m.q.nom == nom)
                .map_or(baleine, Modele::Quadrupede),
            Corps::Oiseau(nom) => (self.oiseaux.iter())
                .find(|m| m.o.nom == nom)
                .map_or(baleine, Modele::Oiseau),
            Corps::Baleine => baleine,
        }
    }
}

/// Volume placé, taille et angles d'Euler compris.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Piece {
    pub forme: Rang,
    pub p: V3,
    pub s: V3,
    pub r: V3,
    pub couleur: Rgb,
    pub matiere: f64,
}
/// Articulations que les clés font varier.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Cle {
    /// Négatif : la bête broute.
    pub cou: f64,
    pub regard: f64,
    pub queue: f64,
    pub battement: f64,
    pub diedre: f64,
    pub bat: f64,
    pub caudale: f64,
}
/// Robe d'un individu.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Robe {
    Pelage(Pelage),
    Plumage(Plumage),
    Baleine([Rgb; 3]),
}

fn repere(cap: f64, tangage: f64, roulis: f64) -> Matrice {
    let (ca, sa) = (cos(cap), sin(cap));
    let (ct, st) = (cos(tangage), sin(tangage));
    let (cr, sr) = (cos(roulis), sin(roulis));
    let (a00, a01, a02) = (ca * ct, -ca * st, -sa);
    let (a10, a11, a12) = (st, ct, 0.);
    let (a20, a21, a22) = (sa * ct, -sa * st, ca);
    [
        a00,
        a01 * cr + a02 * sr,
        -a01 * sr + a02 * cr,
        a10,
        a11 * cr + a12 * sr,
        -a11 * sr + a12 * cr,
        a20,
        a21 * cr + a22 * sr,
        -a21 * sr + a22 * cr,
    ]
}
fn fois_z(a: Matrice, t: f64) -> Matrice {
    let (c, s) = (cos(t), sin(t));
    let mut o = a;
    for r in [0, 3, 6] {
        let (x, y) = (a[r], a[r + 1]);
        o[r] = x * c + y * s;
        o[r + 1] = -x * s + y * c;
    }
    o
}
fn fois_x(a: Matrice, t: f64) -> Matrice {
    let (c, s) = (cos(t), sin(t));
    let mut o = a;
    for r in [0, 3, 6] {
        let (y, z) = (a[r + 1], a[r + 2]);
        o[r + 1] = y * c + z * s;
        o[r + 2] = -y * s + z * c;
    }
    o
}
fn fois_y(a: Matrice, t: f64) -> Matrice {
    let (c, s) = (cos(t), sin(t));
    let mut o = a;
    for r in [0, 3, 6] {
        let (x, z) = (a[r], a[r + 2]);
        o[r] = x * c - z * s;
        o[r + 2] = x * s + z * c;
    }
    o
}
fn point(base: V3, m: Matrice, v: V3) -> V3 {
    let ligne = |k: usize| base[k] + m[3 * k] * v[0] + m[3 * k + 1] * v[1] + m[3 * k + 2] * v[2];
    [ligne(0), ligne(1), ligne(2)]
}

struct Montage<'a> {
    bete: &'a Bestiaire,
    pieces: Vec<Piece>,
}
const UN: V3 = [1.; 3];
impl Montage<'_> {
    fn ajouter(&mut self, forme: Rang, m: Matrice, j: V3, k: V3, couleur: Rgb, matiere: f64) {
        let f = &self.bete.formes.0[forme];
        let c = std::array::from_fn(|i| f.centre[i] * k[i]);
        let m20 = m[6];
        let r = if m20 < 0.999999 && m20 > -0.999999 {
            [atan2(m[7], m[8]), -asin(m20), atan2(m[3], m[0])]
        } else {
            let quart = if m20 > 0. { -PI / 2. } else { PI / 2. };
            [atan2(-m[5], m[4]), quart, 0.]
        };
        self.pieces.push(Piece {
            forme,
            p: point(j, m, c),
            s: std::array::from_fn(|i| f.taille[i] * k[i]),
            r,
            couleur,
            matiere,
        });
    }
    fn poil(&mut self, forme: Rang, m: Matrice, j: V3, couleur: Rgb) {
        self.ajouter(forme, m, j, UN, couleur, POIL);
    }
    /// Membre étiré : longueur `l`, épaisseur `g`.
    fn membre(&mut self, forme: Rang, m: Matrice, j: V3, g: f64, l: f64, couleur: Rgb) {
        self.ajouter(forme, m, j, [g, l, g], couleur, POIL);
    }

    fn quadrupede(
        &mut self,
        e: &Espece,
        md: &quadru::Modele,
        lod: u8,
        cornes: usize,
        cle: Cle,
        robe: &Pelage,
    ) {
        let (q, rig) = (&md.q, &md.rig);
        let mb = repere(0., 0., 0.);
        let j0 = [0.; 3];
        if lod == 1 {
            return self.poil(md.loin[cornes], mb, j0, robe.torse[0]);
        }
        let torse = if lod == 3 { &md.torse } else { &md.torse_moyen };
        for (i, &forme) in torse.iter().enumerate() {
            let couleur = robe.torse.get(i).unwrap_or(&robe.torse[0]);
            self.poil(forme, mb, j0, *couleur);
        }
        let c = cle.cou;
        let (dc, dt) = if c < 0. {
            (rig.cou_broute * -c, rig.tete_broute * -c)
        } else {
            (rig.cou_alerte * c, rig.tete_alerte * c)
        };
        let j1 = point(j0, mb, [rig.b[0], rig.b[1], 0.]);
        let mn = fois_z(fois_y(mb, cle.regard * 0.55), dc);
        let uni = robe.cou[0];
        if lod == 3 {
            for (i, &forme) in md.cou.iter().enumerate() {
                self.poil(forme, mn, j1, *robe.cou.get(i).unwrap_or(&uni));
            }
            if let Some(criniere) = md.criniere {
                let forme = if e.crin_epais {
                    self.bete.criniere_epaisse
                } else {
                    criniere
                };
                self.poil(forme, mn, j1, robe.crins.unwrap_or(uni));
            }
            let j2 = point(j1, mn, [rig.e[0], rig.e[1], 0.]);
            let mt = fois_z(fois_y(mn, cle.regard * 0.45), q.tete.angle + dt);
            self.poil(md.tete, mt, j2, robe.tete);
            self.ajouter(md.yeux, mt, j2, UN, NOIR, CORNE);
            if let (1.., Some(formes)) = (cornes, md.cornes) {
                let k = if cornes == 1 { e.echelle_bois() } else { 1. };
                self.ajouter(formes[cornes - 1], mt, j2, [k; 3], robe.cornes, CORNE);
            }
        } else {
            self.poil(md.coutete[cornes], mn, j1, uni);
        }
        let ep = q.epaisseur;
        let pattes = self.bete.pattes;
        let famille = pattes.de(q);
        for p in 0..4 {
            let avant = p < 2;
            let (a, forme, epais) = if avant {
                (&rig.av, famille.bras, ep[0])
            } else {
                (&rig.ar, famille.cuisse, ep[1])
            };
            let z = if p & 1 == 1 { a.z } else { -a.z };
            let j3 = point(j0, mb, [a.x, a.y, z]);
            if lod == 3 {
                let m1 = fois_z(mb, a.t1);
                self.membre(forme, m1, j3, a.l1 * epais, a.l1, robe.pattes);
                let j2 = point(j3, m1, [0., -a.l1, 0.]);
                let m2 = fois_z(mb, a.t1 + a.t2);
                self.membre(famille.canon, m2, j2, a.l2 * ep[2], a.l2, robe.bas);
            } else {
                let m1 = fois_z(mb, a.t1 + a.t2 * 0.45);
                let l = a.l1 + a.l2;
                self.membre(pattes.moyenne, m1, j3, l * epais * 0.62, l, robe.pattes);
            }
        }
        if lod == 3 {
            let j1 = point(j0, mb, [md.attache_queue[0], md.attache_queue[1], 0.]);
            let m1 = fois_z(fois_y(mb, cle.queue), -0.25);
            self.poil(md.queue, m1, j1, robe.queue);
        }
    }

    fn oiseau_en_vol(&mut self, md: &oiseaux::Modele, lod: u8, cle: Cle, robe: &Plumage) {
        let o = &md.o;
        let mb = repere(0., 0., 0.);
        let j0 = [0.; 3];
        let ailes = robe.ailes.unwrap_or(robe.corps);
        let Some((voilure, aile)) = md.aile.zip(o.aile) else {
            return self.poil(md.corps, mb, j0, robe.corps);
        };
        if lod == 1 {
            return self.poil(voilure.silhouette, mb, j0, ailes);
        }
        self.poil(md.corps, mb, j0, robe.corps);
        let ph = TAU * cle.battement;
        let a1 = cle.diedre + cle.bat * sin(ph);
        let a2 = cle.bat * 0.55 * sin(ph - 0.7) + cle.diedre * 0.3;
        for cote in [-1., 1.] {
            let ep = voilure.epaule;
            let j1 = point(j0, mb, [ep[0], ep[1], cote * ep[2]]);
            let m1 = fois_x(mb, if cote > 0. { -a1 } else { PI + a1 });
            if lod == 2 {
                self.poil(voilure.loin, m1, j1, ailes);
                continue;
            }
            self.poil(voilure.int, m1, j1, ailes);
            let j2 = point(j1, m1, [0., 0., aile.int[0]]);
            let m2 = fois_x(m1, if cote > 0. { -a2 } else { a2 });
            self.poil(voilure.ext, m2, j2, ailes);
            if let Some(bout) = voilure.bout {
                self.poil(bout, m2, j2, robe.bout.unwrap_or(ailes));
            }
        }
        if lod != 3 && md.cou.is_none() {
            return;
        }
        let (cx, cy) = (o.long * 0.44, o.rayon * 0.25);
        let j2 = if let Some(cou) = md.cou {
            let (forme, bout) = cou.vol;
            let j1 = point(j0, mb, [cx, cy, 0.]);
            self.poil(forme, mb, j1, robe.cou.unwrap_or(robe.corps));
            point(j1, mb, [bout[0], bout[1], 0.])
        } else {
            point(j0, mb, [cx + o.tete * 0.6, cy + o.tete * 0.3, 0.])
        };
        if lod != 3 {
            return;
        }
        self.tete_oiseau(md, mb, j2, robe);
        if let Some(p) = o.pattes.filter(|p| p.tibia > 0.2) {
            // Longues pattes traînées derrière le corps.
            for cote in [-1., 1.] {
                let place = [-o.long * 0.2, -o.rayon * 0.2, cote * o.rayon * 0.25];
                let l = p.tibia + p.tarse;
                self.membre(
                    self.bete.pattes.oiseau,
                    fois_z(mb, -1.5),
                    point(j0, mb, place),
                    l * 0.06 * p.epais,
                    l,
                    robe.pattes.unwrap_or(robe.corps),
                );
            }
        }
    }
    fn tete_oiseau(&mut self, md: &oiseaux::Modele, m: Matrice, j: V3, robe: &Plumage) {
        self.poil(md.tete, m, j, robe.tete.unwrap_or(robe.corps));
        let bec = robe.bec.unwrap_or(robe.corps);
        self.ajouter(md.bec, m, j, UN, bec, CORNE);
    }
    fn oiseau_pose(&mut self, md: &oiseaux::Modele, lod: u8, cle: Cle, robe: &Plumage) {
        let o = &md.o;
        let Some((p, loin)) = o.pattes.zip(md.loin_pose) else {
            return;
        };
        if lod == 1 {
            return self.poil(loin, repere(0., 0., 0.), [0.; 3], robe.corps);
        }
        let c = cle.cou;
        let mb = repere(0., if c < 0. { 0.12 * c } else { 0. }, 0.);
        let j0 = [0., p.tibia + p.tarse + o.rayon * 0.55, 0.];
        self.poil(md.corps, mb, j0, robe.corps);
        if let Some(plumes) = md.plumes {
            self.poil(plumes, mb, j0, robe.plumes.unwrap_or(robe.corps));
        }
        if let (3, Some(pliee)) = (lod, md.pliee) {
            let dos = robe.dos.or(robe.ailes).unwrap_or(robe.corps);
            self.poil(pliee, mb, j0, dos);
        }
        let (mt, j2) = if let Some(cou) = md.cou {
            let (forme, bout) = cou.pose;
            let j1 = point(j0, mb, [o.long * 0.4, o.rayon * 0.2, 0.]);
            let dc = if c < 0. { -1.25 * -c } else { 0.12 * c };
            let mn = fois_z(fois_y(mb, cle.regard * 0.5), dc);
            self.poil(forme, mn, j1, robe.cou.unwrap_or(robe.corps));
            (
                fois_z(mn, if c < 0. { -1.1 * -c } else { 0. }),
                point(j1, mn, [bout[0], bout[1], 0.]),
            )
        } else {
            let place = [o.long * 0.5 + o.tete * 0.4, o.rayon * 0.45, 0.];
            (
                fois_z(
                    fois_y(mb, cle.regard * 0.6),
                    if c < 0. { -0.9 * -c } else { 0. },
                ),
                point(j0, mb, place),
            )
        };
        if lod == 3 {
            self.tete_oiseau(md, mt, j2, robe);
        }
        let couleur = robe.pattes.unwrap_or(robe.corps);
        let (l1, l2) = (p.tibia, p.tarse);
        let (large1, large2) = if md.plumes.is_some() {
            (1.35, 1.18)
        } else {
            (1., 1.)
        };
        let g1 = max(l1, 0.16) * 0.28 * p.epais * large1;
        let g2 = max(l2, 0.18) * 0.20 * p.epais * large2;
        let pattes = self.bete.pattes;
        for cote in [-1., 1.] {
            let place = [-o.long * 0.06, -o.rayon * 0.55, cote * o.rayon * 0.3];
            let j3 = point(j0, mb, place);
            let m1 = fois_z(mb, 0.);
            if lod == 3 {
                self.membre(pattes.oiseau, m1, j3, g1, l1, couleur);
                let j2 = point(j3, m1, [0., -l1, 0.]);
                self.membre(pattes.pied_oiseau, fois_z(m1, 0.), j2, g2, l2, couleur);
            } else {
                self.membre(pattes.oiseau, m1, j3, (g1 + g2) * 0.5, l1 + l2, couleur);
            }
        }
    }
    fn baleine(
        &mut self,
        md: oiseaux::Baleine,
        lod: u8,
        cle: Cle,
        [peau, marbre, caudale]: [Rgb; 3],
    ) {
        let mb = repere(0., 0., 0.);
        let j0 = [0.; 3];
        if lod == 1 {
            return self.poil(md.loin, mb, j0, peau);
        }
        self.poil(md.corps, mb, j0, peau);
        self.poil(md.marbre, mb, j0, marbre);
        let j1 = point(j0, mb, [-oiseaux::LONGUEUR_BALEINE * 0.5, -0.2, 0.]);
        self.poil(md.caudale, fois_z(mb, -cle.caudale), j1, caudale);
    }
}
impl Espece {
    /// Les cornes d'une morphologie sont sculptées à la taille de sa première espèce.
    fn echelle_bois(&self) -> f64 {
        let Some(cornes) = self
            .cornes
            .filter(|_| self.corps == Corps::Quadrupede("cervide"))
        else {
            return 1.;
        };
        let reference = (ESPECES.iter())
            .filter(|e| e.corps == self.corps)
            .find_map(|e| e.cornes);
        reference.map_or(1., |r| cornes.taille / r.taille)
    }
}
impl Bestiaire {
    /// Pièces d'un animal. `cornes` : 0 aucune, 1 celles du mâle, 2 celles de la femelle.
    pub fn poser(
        &self,
        e: &Espece,
        lod: u8,
        cornes: usize,
        en_vol: bool,
        cle: Cle,
        robe: &Robe,
    ) -> Vec<Piece> {
        let mut m = Montage {
            bete: self,
            pieces: Vec::with_capacity(18),
        };
        match (self.modele(e.corps), robe) {
            (Modele::Quadrupede(md), Robe::Pelage(r)) => {
                m.quadrupede(e, md, lod, cornes, cle, r);
            }
            (Modele::Oiseau(md), Robe::Plumage(r)) if en_vol => m.oiseau_en_vol(md, lod, cle, r),
            (Modele::Oiseau(md), Robe::Plumage(r)) => m.oiseau_pose(md, lod, cle, r),
            (Modele::Baleine(md), Robe::Baleine(r)) => m.baleine(md, lod, cle, *r),
            _ => {}
        }
        m.pieces
    }
}
