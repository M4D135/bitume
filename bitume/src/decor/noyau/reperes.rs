//! Repères de conduite : freinage, chevrons, lisses colorées et annonces de sauts. Aucun tirage aléatoire.
use super::super::calcul::{Vecteur, ramener};
use super::super::objet::Repere;
use super::super::{Lot, Objet, angles, base, cadre, hauteur_route};
use super::amenagement::abords_du_depart;
use super::lots::{Chantier, boite};
use super::outils::{cap_rot, point_plan};
use crate::circuit::{Ouvrage, Parcours, arrondi, max, min};
use crate::virages::{self, Axe, Virage};

const BLANC: Vecteur = [0.98, 0.99, 0.96];
const GRIS: Vecteur = [0.38, 0.42, 0.45];
const NOIR: Vecteur = [0.03, 0.03, 0.035];

/// Virages annoncés et couleurs de bord qui les précèdent.
#[derive(Clone, Debug)]
pub(super) struct Reperes {
    pub virages: Vec<Virage>,
    /// Difficulté du virage sur sa courbe, zéro ailleurs.
    pub vibreurs: Vec<u8>,
    /// Côté de la lisse colorée, zéro sans couleur.
    pub glissieres: Vec<f64>,
}
/// Chemin de `a` à `b` dans le sens de la course.
pub(super) fn distance(c: &Parcours, a: f64, b: f64) -> f64 {
    ramener(b - a, c.longueur)
}
/// Le départ, les passages couverts et les ponts n'ont pas de repère.
fn sans_repere(c: &Parcours, s: f64) -> bool {
    const MARGE: f64 = 12.;
    let x = c.ecart(0., s);
    let [avant, apres] = abords_du_depart(c);
    if x >= avant - 10. - MARGE && x <= apres + 50. + MARGE {
        return true;
    }
    let couverts = if c.couverts.is_empty() {
        c.tunnel.as_slice()
    } else {
        &c.couverts
    };
    let couvre = |t: &Ouvrage, marge: f64| {
        distance(c, t.debut - marge, s) <= distance(c, t.debut, t.fin) + 2. * marge
    };
    couverts.iter().any(|t| couvre(t, MARGE)) || c.ponts.iter().any(|p| couvre(p, 20.))
}
impl Reperes {
    pub fn nouveaux(c: &Parcours) -> Self {
        let mut virages = virages::planifier(&Axe::from(c));
        virages.retain(|v| v.difficulte >= 2);
        let mut vibreurs = vec![0; c.n];
        let mut glissieres = vec![0.; c.n];
        let mut priorite = vec![f64::INFINITY; c.n];
        let periode = if c.ouvert { c.n.saturating_sub(1) } else { c.n };
        for v in &virages {
            // Approche de 120 m, courbe, puis sortie de 24 m.
            let debut = ((v.debut - 120.) / c.pas).floor() as i64 - 1;
            let fin = ((v.debut + v.longueur + 24.) / c.pas).ceil() as i64 + 1;
            for j in debut..=fin {
                let i = j.rem_euclid(periode.max(1) as i64) as usize;
                let s = i as f64 * c.pas;
                let courbe = distance(c, v.debut, s) <= v.longueur;
                let (avant, apres) = (distance(c, s, v.debut), distance(c, v.fin, s));
                let d = if courbe {
                    -1.
                } else if avant <= 120. {
                    avant
                } else if apres <= 24. {
                    apres + 120.
                } else {
                    f64::INFINITY
                };
                if d >= priorite[i] {
                    continue;
                }
                priorite[i] = d;
                glissieres[i] = -v.sens;
                vibreurs[i] = if courbe { v.difficulte } else { 0 };
            }
        }
        if c.ouvert && c.n > 0 {
            vibreurs[periode] = vibreurs[0];
            glissieres[periode] = glissieres[0];
        }
        for i in 0..c.n {
            if glissieres[i] != 0. && sans_repere(c, i as f64 * c.pas) {
                (vibreurs[i], glissieres[i]) = (0, 0.);
            }
        }
        Self {
            virages,
            vibreurs,
            glissieres,
        }
    }
}

/// Segments allumés de chaque chiffre, et leur place : écart latéral, hauteur, largeur et hauteur du trait.
const CHIFFRES: [&str; 10] = [
    "abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg",
];
fn segment(nom: u8) -> [f64; 4] {
    match nom {
        b'a' => [0., 0.58, 0.52, 0.12],
        b'b' => [0.26, 0.29, 0.12, 0.48],
        b'c' => [0.26, -0.29, 0.12, 0.48],
        b'd' => [0., -0.58, 0.52, 0.12],
        b'e' => [-0.26, -0.29, 0.12, 0.48],
        b'f' => [-0.26, 0.29, 0.12, 0.48],
        _ => [0., 0., 0.52, 0.12],
    }
}

/// Panneau planté hors des limites, face aux voitures.
struct Panneau {
    p: Vecteur,
    droite: Vecteur,
    avant: Vecteur,
    rot: Vecteur,
    lot: Lot,
}
impl Panneau {
    /// Point de la face : écart latéral, hauteur et avancée vers les voitures.
    fn face(&self, lateral: f64, hauteur: f64, avance: f64) -> Vecteur {
        let (p, r, t) = (self.p, self.droite, self.avant);
        [
            p[0] + r[0] * lateral - t[0] * avance,
            p[1] + hauteur,
            p[2] + r[2] * lateral - t[2] * avance,
        ]
    }
    fn poser(&mut self, p: Vecteur, s: Vecteur, couleur: Vecteur) -> &mut Objet {
        self.lot.poser(boite(p, s, self.rot, 16., couleur), true);
        let dernier = self.lot.objets.len() - 1;
        &mut self.lot.objets[dernier]
    }
    /// Barre inclinée entre deux points de la face.
    fn barre(&mut self, c: &Parcours, a: Vecteur, b: Vecteur, large: f64, couleur: Vecteur) {
        let m = c.maths;
        let axe: Vecteur = std::array::from_fn(|k| b[k] - a[k]);
        let rot = angles(m, base(m, axe, self.avant.map(|v| -v)));
        let long = m.hypot3(axe[0], axe[1], axe[2]);
        let milieu = std::array::from_fn(|k| (a[k] + b[k]) / 2.);
        self.poser(milieu, [long, 0.035, large], couleur).r = rot;
    }
    fn finir(mut self, repere: Repere, marquer: impl Fn(&mut Objet, Repere)) -> Lot {
        for o in &mut self.lot.objets {
            marquer(o, repere);
        }
        self.lot
    }
}

impl Chantier<'_, '_> {
    pub fn poser_reperes(&mut self, reperes: &Reperes) {
        for v in &reperes.virages {
            let approche: &[f64] = if v.difficulte == 3 {
                &[200., 150., 100., 50.]
            } else {
                &[150., 100., 50.]
            };
            for &metres in approche {
                self.panneau_virage(reperes, v, v.debut - metres, metres);
            }
            let nombre = max(2., min(5., (v.longueur / 38.).ceil()));
            let marge = min(14., v.longueur * 0.15);
            for j in 0..nombre as u32 {
                let part = (v.longueur - 2. * marge) * f64::from(j) / (nombre - 1.);
                self.panneau_virage(reperes, v, v.debut + marge + part, 0.);
            }
        }
    }
    /// Pied d'un panneau large de `largeur`, si toute son emprise reste hors des limites de chaque bras de piste.
    fn planter(&self, place: i64, cote: f64, largeur: f64) -> Option<(f64, Panneau)> {
        let (c, m, w) = (self.c, self.m, self.w);
        let f = cadre(c, place);
        let d = cote * (self.limite(cote, f.i) + largeur / 2. + 1.4);
        let y = hauteur_route(m, &f, cote * w, w) - 0.02 * (d.abs() - w - 1.2);
        let p = point_plan(&f, d, y);
        for lateral in [-largeur / 2., 0., largeur / 2.] {
            let (x, z) = (p[0] + f.r[0] * lateral, p[2] + f.r[2] * lateral);
            let i = self.index.interroger(x, z, 80.).i?;
            let q = cadre(c, i as i64);
            let ecart = (x - q.x) * q.r[0] + (z - q.z) * q.r[2];
            let bord = if ecart < 0. { -1. } else { 1. };
            if ecart.abs() < self.limite(bord, i) + 0.6 {
                return None;
            }
        }
        let panneau = Panneau {
            p,
            droite: f.r,
            avant: f.t,
            rot: cap_rot(f.a),
            lot: Lot {
                x: p[0],
                z: p[2],
                ..Lot::default()
            },
        };
        Some((f.s, panneau))
    }
    /// Annonce de freinage, ou chevrons quand `metres` est nul.
    fn panneau_virage(&mut self, reperes: &Reperes, v: &Virage, s: f64, metres: f64) {
        const LARGEUR: f64 = 3.2;
        let c = self.c;
        let place = arrondi(s / c.pas) as i64;
        let ici = cadre(c, place).s;
        if sans_repere(c, ici) {
            return;
        }
        // Dans un enchaînement, seuls les chevrons du virage en cours restent.
        let autre = |q: &&Virage| q.id != v.id && distance(c, q.debut, ici) <= q.longueur;
        if metres != 0. && reperes.virages.iter().any(|q| autre(&q)) {
            return;
        }
        let Some((s, mut n)) = self.planter(place, -v.sens, LARGEUR) else {
            return;
        };
        let marque = |o: &mut Objet, partie| o.symbole_virage = Some(partie);
        for cote in [-1., 1.] {
            let p = n.face(cote * 1.05, 1.3, 0.);
            marque(n.poser(p, [0.1, 2.6, 0.1], GRIS), "poteau");
        }
        let p = n.face(0., 2.7, 0.);
        marque(n.poser(p, [0.14, 1.9, LARGEUR], BLANC), "panneau");
        if metres != 0. {
            let p = n.face(0., 3.48, 0.1);
            marque(n.poser(p, [0.03, 0.12, 2.96], [0.82, 0.025, 0.02]), "bande");
            let chiffres = (metres as u32).to_string();
            for (i, chiffre) in chiffres.bytes().enumerate() {
                let decalage = (i as f64 - (chiffres.len() as f64 - 1.) / 2.) * 0.84;
                for nom in CHIFFRES[usize::from(chiffre - b'0')].bytes() {
                    let [dx, dy, sx, sy] = segment(nom);
                    let p = n.face(decalage + dx, 2.68 + dy, 0.1);
                    let trait_noir = n.poser(p, [0.03, sy, sx], [0.025, 0.035, 0.045]);
                    marque(trait_noir, "chiffre");
                }
            }
        } else {
            let p = n.face(0., 2.7, 0.1);
            marque(n.poser(p, [0.03, 1.55, 2.96], [0.025, 0.10, 0.25]), "fond");
            for centre in [-0.7, 0.7] {
                for cote in [-1., 1.] {
                    let a = n.face(centre - v.sens * 0.45, 2.7 + cote * 0.5, 0.14);
                    let b = n.face(centre + v.sens * 0.45, 2.7, 0.14);
                    n.barre(c, a, b, 0.19, BLANC);
                    if let Some(o) = n.lot.objets.last_mut() {
                        marque(o, "chevron");
                    }
                }
            }
        }
        let repere = Repere {
            virage: v.id as f64,
            s,
            sens: v.sens,
            metres,
            ..Repere::vide(if metres != 0. { "freinage" } else { "chevrons" })
        };
        let lot = n.finir(repere, |o, repere| {
            o.repere = Some(repere);
            if matches!(o.symbole_virage, Some("poteau" | "panneau")) {
                o.solide = Some(super::super::Solide::obstacle("repere-virage"));
            }
        });
        self.ajouter_repere(lot);
    }
    /// Panneaux jaunes à 150 m puis 60 m de chaque crête voulue, des deux côtés.
    pub fn annoncer_sauts(&mut self) {
        const LARGEUR: f64 = 2.6;
        let c = self.c;
        for saut in &c.sauts {
            for avant in [150., 60.] {
                for cote in [-1., 1.] {
                    let place = arrondi((saut.sommet - avant) / c.pas) as i64;
                    if sans_repere(c, cadre(c, place).s) {
                        continue;
                    }
                    let Some((s, mut n)) = self.planter(place, cote, LARGEUR) else {
                        continue;
                    };
                    let marque = |o: &mut Objet, partie| o.symbole_saut = Some(partie);
                    for pied in [-1., 1.] {
                        let p = n.face(pied * 0.85, 1.3, 0.);
                        marque(n.poser(p, [0.1, 2.6, 0.1], GRIS), "poteau");
                    }
                    let p = n.face(0., 2.75, 0.);
                    let jaune = [0.97, 0.74, 0.04];
                    marque(n.poser(p, [0.14, 1.7, LARGEUR], jaune), "panneau");
                    for sens in [-1., 1.] {
                        let a = n.face(sens * 0.78, 2.42, 0.14);
                        let b = n.face(0., 3.18, 0.14);
                        n.barre(c, a, b, 0.2, NOIR);
                        if let Some(o) = n.lot.objets.last_mut() {
                            marque(o, "bosse");
                        }
                    }
                    let p = n.face(0., 2.12, 0.14);
                    marque(n.poser(p, [0.03, 0.12, 2.0], NOIR), "route");
                    let repere = Repere {
                        s,
                        sommet: saut.sommet,
                        metres: avant,
                        cote,
                        ..Repere::vide("saut")
                    };
                    let lot = n.finir(repere, |o, repere| {
                        o.repere = Some(repere);
                        if matches!(o.symbole_saut, Some("poteau" | "panneau")) {
                            o.solide = Some(super::super::Solide::obstacle("repere-saut"));
                        }
                    });
                    self.ajouter_repere(lot);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::circuit::{Maths, Options, creer};
    #[test]
    fn le_depart_n_a_pas_de_repere() {
        let c = creer(42, &Options::default(), Maths::V8).expect("circuit");
        assert!(sans_repere(&c, 0.) && sans_repere(&c, c.longueur));
        let r = Reperes::nouveaux(&c);
        assert_eq!(r.glissieres[0], 0.);
        assert!(r.vibreurs.iter().any(|&v| v > 0));
    }
}
