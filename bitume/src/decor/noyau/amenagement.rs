//! Ligne droite principale : plan des tribunes et des stands, leurs volumes et la passerelle.
use super::super::batiments::{self, Maison, Site, Stands};
use super::super::calcul::Vecteur;
use super::super::{Cadre, Lointain, Lot, cadre, hauteur_route, ovale};
use super::lots::{Chantier, boite, cylindre};
use super::outils::{Alea, cadre_ouvrage, cap_rot, point_plan};
use super::themes::{GALVANISE, METAL_PEINT, publicite};
use crate::circuit::{Parcours, Zone, arrondi, max, min};

/// Abscisses de la ligne droite bordée de tribunes, comptées depuis le départ.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Enceinte {
    pub debut: f64,
    pub fin: f64,
}
/// Gradins droits, décrits au public. L'ovale a ses propres mesures et son toit coloré.
pub type Tribune = ovale::Tribune;
/// Bâtiment de stands décoratif, face aux tribunes.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct PlaceStands {
    pub s: f64,
    pub cote: f64,
    pub longueur: f64,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Gradins {
    pub tribunes: Vec<Tribune>,
    pub stands: Vec<PlaceStands>,
    pub enceinte: Enceinte,
}
/// Bâtiments détaillés, à la place des boîtes historiques.
#[derive(Clone, Debug, Default)]
pub struct Architecture<'a> {
    pub maisons: Vec<Maison<'a>>,
    /// Stands et leur abscisse.
    pub stands: Vec<(Stands, f64)>,
}
/// Place essayée pour une tribune. Une place refusée tire quand même ses spectateurs.
#[derive(Clone, Copy, Debug)]
pub(super) struct Candidat {
    f: Cadre,
    tribune: Tribune,
    disponible: bool,
}

/// Portion de ligne droite autour du départ, réduite aux abords des tribunes.
pub(super) fn abords_du_depart(c: &Parcours) -> [f64; 2] {
    let droite = c.ligne_droite.unwrap_or(Zone {
        debut: -200.,
        fin: 200.,
    });
    [
        max(-300., c.ecart(0., droite.debut) + 40.),
        min(260., c.ecart(0., droite.fin) - 60.),
    ]
}
pub(super) fn planifier(c: &Parcours) -> (Vec<Candidat>, Gradins) {
    if c.partition == "ovale-des-forges" {
        let plan = ovale::plan_gradins(c);
        let candidats = plan.iter().map(|&(f, tribune)| Candidat {
            f,
            tribune,
            disponible: true,
        });
        let gradins = Gradins {
            tribunes: plan.iter().map(|p| p.1).collect(),
            stands: Vec::new(),
            enceinte: Enceinte {
                debut: 0.,
                fin: c.longueur,
            },
        };
        return (candidats.collect(), gradins);
    }
    let [avant, apres] = abords_du_depart(c);
    let (debut, fin) = (avant - 10., apres + 50.);
    let mut gradins = Gradins {
        tribunes: Vec::new(),
        stands: Vec::new(),
        enceinte: if c.ouvert {
            Enceinte {
                debut: max(0., debut),
                fin: min(c.longueur, fin),
            }
        } else {
            Enceinte { debut, fin }
        },
    };
    let mut candidats = Vec::new();
    if c.id == "marseille" {
        return (candidats, gradins);
    }
    let bandes = bandes_stands(c);
    let premier = avant + 30.;
    // Sur une étape, le premier toit tient entièrement après la ligne.
    let sur_route = premier + max(0., (-premier / 72.).ceil()) * 72.;
    let decalage = if c.ouvert {
        max(0., 33. - sur_route)
    } else {
        0.
    };
    let mut position = premier;
    while position < apres - 30. {
        let s = if position >= 0. {
            position + decalage
        } else {
            position
        };
        let f = cadre_ouvrage(c, s / c.pas);
        let tribune = decrire(c, &f, s);
        let disponible = disponible(c, &tribune, &bandes);
        if disponible {
            gradins.tribunes.push(tribune);
        }
        candidats.push(Candidat {
            f,
            tribune,
            disponible,
        });
        position += 72.;
    }
    let mut s = avant + 40.;
    while s < apres - 20. {
        let voie =
            (c.stands.as_ref()).is_some_and(|v| s + 46. >= v.debut - 4. && s - 46. <= v.fin + 4.);
        if !voie {
            gradins.stands.push(PlaceStands {
                s,
                cote: 1.,
                longueur: 60.,
            });
        }
        s += 60.;
    }
    (candidats, gradins)
}
fn decrire(c: &Parcours, f: &Cadre, s: f64) -> Tribune {
    let w = c.largeur / 2.;
    Tribune {
        s,
        x: f.x,
        y: hauteur_route(c.maths, f, -w, w) - 0.2,
        z: f.z,
        a: f.a,
        cote: -1.,
        recul: -(w + 9.),
        longueur: 64.,
        marches: 8,
        profondeur: 1.15,
        haut: 0.5,
        toit: [f64::NAN; 3],
        couvert: true,
        socle: None,
    }
}
/// Quadrilatères de la voie de service, tronçon par tronçon.
fn bandes_stands(c: &Parcours) -> Vec<[[f64; 2]; 4]> {
    let Some(v) = &c.stands else {
        return Vec::new();
    };
    let mut coupures = vec![v.debut, v.fin];
    let mut s = (v.debut / c.pas).ceil() * c.pas;
    while s < v.fin {
        coupures.push(s);
        s += c.pas;
    }
    let reperes = [
        v.mur0,
        v.mur1,
        v.garage0 - 18.,
        v.garage0 - 4.,
        v.garage0,
        v.garage1,
        v.garage1 + 4.,
        v.garage1 + 18.,
    ];
    coupures.extend(reperes.iter().filter(|&&s| s > v.debut && s < v.fin));
    coupures.sort_by(f64::total_cmp);
    coupures.dedup();
    let cote = if v.cote < 0. { -1. } else { 1. };
    let point = |s: f64, d: f64| {
        let f = cadre_ouvrage(c, s / c.pas);
        [f.x + f.r[0] * d, f.z + f.r[2] * d]
    };
    let proche = |s: f64| {
        if cote < 0. {
            c.bande_stands(s)[1] + 0.2
        } else {
            c.largeur / 2. - 0.2
        }
    };
    (coupures.windows(2))
        .map(|t| {
            let (a, b) = (t[0], t[1]);
            let milieu = (a + b) / 2.;
            let garage = milieu >= v.garage0 - 4. && milieu <= v.garage1 + 4.;
            let bord = |s: f64| {
                if garage {
                    v.d_box + cote * 11.
                } else {
                    cote * c.bord_stands(s, cote)
                }
            };
            [
                point(a, proche(a)),
                point(b, proche(b)),
                point(b, bord(b)),
                point(a, bord(a)),
            ]
        })
        .collect()
}
/// L'emprise orientée de la tribune ne coupe aucun tronçon de la voie de service (axes séparateurs).
fn disponible(c: &Parcours, t: &Tribune, bandes: &[[[f64; 2]; 4]]) -> bool {
    let marches = f64::from(t.marches);
    let demi_l = t.longueur / 2. + 1.;
    let demi_p = marches * t.profondeur / 2. + 1.2;
    if c.ouvert && (t.s < demi_l || t.s + demi_l > c.longueur) {
        return false;
    }
    let (co, si) = (c.maths.cos(t.a), c.maths.sin(t.a));
    let d = t.recul + t.cote * marches * t.profondeur / 2.;
    let (cx, cz) = (t.x - si * d, t.z + co * d);
    bandes.iter().all(|bande| {
        let p = bande.map(|[x, z]| {
            [
                (x - cx) * co + (z - cz) * si,
                -(x - cx) * si + (z - cz) * co,
            ]
        });
        let cotes = p.iter().all(|v| v[0] > demi_l)
            || p.iter().all(|v| v[0] < -demi_l)
            || p.iter().all(|v| v[1] > demi_p)
            || p.iter().all(|v| v[1] < -demi_p);
        cotes
            || (0..4).any(|i| {
                let (a, b) = (p[i], p[(i + 1) % 4]);
                let (nx, nz) = (b[1] - a[1], a[0] - b[0]);
                let limite = demi_l * nx.abs() + demi_p * nz.abs();
                p.iter().all(|v| v[0] * nx + v[1] * nz > limite)
                    || p.iter().all(|v| v[0] * nx + v[1] * nz < -limite)
            })
    })
}

/// Point d'un bâtiment : écart à l'axe, hauteur et avance le long de la piste.
fn vers(f: &Cadre, y: f64, d: f64, h: f64, l: f64) -> Vecteur {
    [
        f.x + f.r[0] * d + f.t[0] * l,
        y + h,
        f.z + f.r[2] * d + f.t[2] * l,
    ]
}
/// Réglages communs aux tribunes d'un circuit.
struct Foule {
    /// Les spectateurs sont de vrais corps, dessinés à part.
    vivante: bool,
    organique: bool,
    mat: f64,
}
/// Gradins, spectateurs, dossier et toit. Les spectateurs se tirent même s'ils ne se posent pas.
fn tribune(f: &Cadre, t: &Tribune, foule: &Foule, r: &mut Alea) -> Lot {
    let mut lot = Lot::default();
    let rot = cap_rot(f.a);
    let (cote, longueur, haut, profondeur) = (t.cote, t.longueur, t.haut, t.profondeur);
    let marches = f64::from(t.marches);
    let vers = |d: f64, h: f64, l: f64| vers(f, t.y, d, h, l);
    let alizes = !t.toit[0].is_nan();
    let couleur_foule = |r: &mut Alea| {
        let rang = (r.tirer() * 8.).floor() as usize;
        publicite(rang, foule.organique).map(|v| v * (0.6 + r.tirer() * 0.4))
    };
    for m in 0..t.marches {
        let m = f64::from(m);
        let d = t.recul + cote * (m * profondeur + profondeur / 2.);
        // `socle || 0`
        let socle = t.socle.filter(|s| !s.is_nan()).unwrap_or(0.);
        let marche = boite(
            vers(d, ((m + 1.) * haut - socle) / 2., 0.),
            [longueur, (m + 1.) * haut + socle, profondeur],
            rot,
            22.375,
            [0.62, 0.62, 0.6],
        )
        .heurtable("gradin");
        lot.poser(marche, alizes || foule.vivante);
        if alizes {
            continue;
        }
        let mut k = -longueur / 2. + 0.6;
        while k < longueur / 2. - 0.4 {
            if !(r.tirer() < 0.22) {
                let silhouette = boite(
                    vers(d + cote * 0.1, (m + 1.) * haut + 0.34, k),
                    [0.42, 0.68, 0.36],
                    rot,
                    foule.mat,
                    couleur_foule(r),
                );
                if !foule.vivante {
                    lot.poser(silhouette, false);
                }
            }
            k += 0.62;
        }
        if !foule.vivante {
            let bloc = boite(
                vers(d, (m + 1.) * haut / 2. + 0.3, 0.),
                [longueur, (m + 1.) * haut + 0.6, profondeur],
                rot,
                18.,
                [0.42, 0.36, 0.34],
            );
            lot.loin.push(Lointain::Propre(Box::new(bloc)));
        }
    }
    let fond = t.recul + cote * (marches * profondeur + 0.3);
    let (h_toit, h_dossier) = if alizes {
        (marches * haut + 2.55, marches * haut + 0.38)
    } else {
        (7.4, 7.2)
    };
    let dossier = boite(
        vers(fond, h_dossier / 2., 0.),
        [longueur, h_dossier, 0.4],
        rot,
        21.875,
        [0.52, 0.30, 0.22],
    );
    lot.poser(dossier.heurtable("gradin"), true);
    if !t.couvert {
        return lot;
    }
    let toit = boite(
        vers(t.recul + cote * marches * profondeur * 0.5, h_toit, 0.),
        [longueur + 2., 0.3, marches * profondeur + 2.4],
        rot,
        24.125,
        if alizes { t.toit } else { [0.80, 0.82, 0.84] },
    );
    lot.poser(toit.heurtable("toit"), true);
    let mut k = -longueur / 2.;
    while k <= longueur / 2. {
        let pilier = cylindre(
            vers(t.recul - cote * 0.3, h_toit / 2., k),
            [0.22, h_toit, 0.22],
            GALVANISE,
            [0.7, 0.72, 0.74],
        );
        let bout = k == -longueur / 2. || k + 12. > longueur / 2.;
        lot.poser(pilier.heurtable("pilier"), bout);
        k += 12.;
    }
    let teinte = publicite((r.tirer() * 4.).floor() as usize, foule.organique);
    lot.poser(
        boite(
            vers(t.recul - cote * 0.9, h_toit - 0.5, 0.),
            [longueur + 2., 0.9, 0.12],
            rot,
            16.,
            teinte,
        ),
        false,
    );
    lot
}
/// Stands en boîtes, quand les bâtiments détaillés sont coupés.
fn stands_historiques(c: &Parcours, f: &Cadre, matieres: bool) -> Lot {
    const LONGUEUR: f64 = 60.;
    let w = c.largeur / 2.;
    let y = hauteur_route(c.maths, f, w, w) - 0.2;
    let (rot, recul) = (cap_rot(f.a), w + 13.);
    let vers = |d: f64, h: f64, l: f64| vers(f, y, d, h, l);
    let corps = || {
        boite(
            vers(recul + 6., 4., 0.),
            [LONGUEUR, 8., 12.],
            rot,
            13.2,
            [0.86, 0.84, 0.78],
        )
    };
    let mut lot = Lot::default();
    lot.poser(corps().heurtable("batiment"), false);
    lot.loin.push(Lointain::Propre(Box::new(corps())));
    let toit = boite(
        vers(recul + 6., 8.25, 0.),
        [LONGUEUR + 1., 0.5, 13.],
        rot,
        if matieres { METAL_PEINT } else { 0. },
        [0.30, 0.32, 0.34],
    );
    lot.poser(toit.heurtable("toit"), false);
    let mut k = -LONGUEUR / 2. + 3.;
    while k < LONGUEUR / 2. - 2. {
        let porte = boite(
            vers(recul - 0.02, 1.6, k),
            [4.4, 3.2, 0.12],
            rot,
            7.,
            [0.08, 0.09, 0.1],
        );
        lot.poser(porte, false);
        k += 6.;
    }
    for (h, s, mat, couleur) in [
        (0.55, [1.1, 0.5], 22.375, [0.82, 0.82, 0.8]),
        (1.2, [0.2, 0.54], 16., [0.86, 0.12, 0.08]),
    ] {
        let muret = boite(
            vers(w + 6.2, h, 0.),
            [LONGUEUR + 30., s[0], s[1]],
            rot,
            mat,
            couleur,
        );
        lot.poser(muret.heurtable("muret"), false);
    }
    lot
}

impl Chantier<'_, '_> {
    /// Tribunes à gauche, stands à droite.
    pub fn tribunes(
        &mut self,
        candidats: &[Candidat],
        gradins: &Gradins,
        public: bool,
        mut architecture: Option<&mut Architecture>,
    ) {
        let (c, m, w) = (self.c, self.m, self.w);
        // Bonnets de laine en altitude, quelle que soit la saison.
        let laine = self.theme.matieres && matches!(&*c.theme, "montagne" | "baikal");
        let foule = Foule {
            vivante: public,
            organique: self.organique,
            mat: if laine { 18.375 } else { 18. },
        };
        // L'ovale assoit ses tribunes sur le terrain après les avoir rangées.
        let mut assises = gradins.tribunes.iter();
        for k in candidats {
            let place = if k.disponible {
                assises.next().unwrap_or(&k.tribune)
            } else {
                &k.tribune
            };
            let lot = tribune(&k.f, place, &foule, &mut self.hasard);
            if !k.disponible {
                continue;
            }
            let rangs = self.deposer(lot, Some(k.f.i));
            if c.stands.is_some() {
                self.admis.extend(rangs.iter().flatten());
            }
        }
        for place in &gradins.stands {
            let f = cadre(c, arrondi(place.s / c.pas) as i64);
            let lot = match &mut architecture {
                Some(a) => {
                    let plan = Stands {
                        site: Site {
                            x: f.x,
                            z: f.z,
                            sol: hauteur_route(m, &f, w, w) - 0.2,
                            a: f.a,
                            graine: c.graine.unwrap_or(0),
                        },
                        demi_route: w,
                        longueur: 60.,
                    };
                    a.stands.push((plan, place.s));
                    let options = batiments::Options {
                        detail: !self.leger,
                        neige: false,
                        patine: self.organique,
                    };
                    let bati = batiments::stands(m, &plan, &options);
                    Lot {
                        objets: bati.objets,
                        loin: bati.loin,
                        ..Lot::default()
                    }
                }
                None => stands_historiques(c, &f, self.theme.matieres),
            };
            self.deposer(lot, Some(f.i));
        }
    }
    /// Passerelle publicitaire au milieu du tour, sur la première portion presque droite.
    pub fn passerelle(&mut self) {
        let (c, m, w) = (self.c, self.m, self.w);
        let Some(i) = (0..200)
            .map(|essai| ((0.45 + f64::from(essai) * 0.002) * c.n as f64).floor() as usize)
            .find(|&i| !(c.courbure.lire(i).abs() > 1. / 600.))
        else {
            return;
        };
        let f = cadre(c, i as i64);
        let l = min(self.limite(-1., i), self.limite(1., i)) + 1.;
        let y = hauteur_route(m, &f, 0., w);
        let rot = cap_rot(f.a);
        let mut objets = Vec::new();
        for cote in [-1., 1.] {
            let p = point_plan(&f, cote * l, y);
            let pile = boite(
                [p[0], y + 3.4, p[2]],
                [1.4, 6.8, 1.4],
                rot,
                22.375,
                [0.7, 0.7, 0.68],
            );
            objets.push(pile.heurtable("pilier"));
        }
        let tablier = boite(
            [f.x, y + 7.2, f.z],
            [2.6, 1.0, 2. * l + 1.4],
            rot,
            22.375,
            [0.74, 0.74, 0.72],
        );
        objets.push(tablier.heurtable("poutre"));
        let couleur = publicite((self.hasard.tirer() * 8.).floor() as usize, self.organique);
        for sens in [-1., 1.] {
            objets.push(boite(
                [
                    f.x + f.t[0] * sens * 1.32,
                    y + 7.2,
                    f.z + f.t[2] * sens * 1.32,
                ],
                [0.05, 0.8, 2. * l],
                rot,
                16.,
                couleur,
            ));
        }
        self.deposer(Lot::repris(objets, usize::MAX, f.x, f.z), Some(i));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::circuit::{Maths, Options, creer};
    #[test]
    fn les_tribunes_laissent_la_voie_des_stands() {
        let c = creer(42, &Options::default(), Maths::V8).expect("circuit");
        let (candidats, gradins) = planifier(&c);
        let libres = candidats.iter().filter(|k| k.disponible).count();
        assert_eq!(libres, gradins.tribunes.len());
        assert!(libres > 0 && gradins.enceinte.debut < gradins.enceinte.fin);
    }
}
