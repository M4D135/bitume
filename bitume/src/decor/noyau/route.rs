//! Chaussée, bordures et accotements : un ruban de bandes parallèles, découpé en lots de soixante rangées.
use super::super::calcul::{Vecteur, dans_couvert, lisse};
use super::super::lieux::destinations::Pont;
use super::super::marseille;
use super::super::nappe::{Atelier, PAS};
use super::super::paysages::{cimes, secteurs::Secteurs};
use super::super::{Cadre, Limites, Nappe, cadre, hauteur_route};
use super::outils::{bruit, fbm, graine, melange, point_plan};
use super::themes::{BETON, Profil, Theme, couleur_prairie};
use crate::circuit::{Maths, Parcours, max, min};
use crate::export::vegetation::{Ecologie, Richesse};

const LIGNES: usize = 60;
const LARGEUR_BORD: f64 = 1.2;
const HAUT_VIBREUR: f64 = 0.05;
const BAS_BORD: f64 = -0.015;
/// Pli toléré au milieu d'un quad d'enrobé dont le dévers tourne.
const PLI_ENROBE: f64 = 0.01;
const HAUT: Vecteur = [0., 1., 0.];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Genre {
    Jupe,
    Herbe,
    Bord,
    Ligne,
    /// Bande d'enrobé et son rang de gauche à droite.
    Asphalte(usize),
    CongerePied,
    CongereTalus,
    CongereCrete,
    VoieStands,
    TerrePlein,
    /// Dessous du pont.
    Intrados,
}
use Genre::*;

/// Arête extérieure d'une jupe entre deux rangées.
#[derive(Clone, Copy, Debug)]
pub(super) struct Rive {
    pub a: u32,
    pub b: u32,
    pub debut: f64,
    pub fin: f64,
    pub cote: f64,
}
/// Pied de jupe à descendre jusqu'au sol près du tremplin.
#[derive(Clone, Copy, Debug)]
struct Talus {
    exterieur: u32,
    interieur: u32,
    cote: f64,
    r: Vecteur,
}
/// Bord d'une lèvre du tremplin.
#[derive(Clone, Copy, Debug)]
struct Front {
    a: u32,
    b: u32,
    sens: f64,
    t: Vecteur,
}
#[derive(Clone, Debug, Default)]
pub(super) struct Troncon {
    pub nappe: Nappe,
    pub rives: Vec<Rive>,
    talus: Vec<Talus>,
    fronts: Vec<Front>,
}

/// Ce que la route lit du décor.
pub(super) struct Entree<'a> {
    pub c: &'a Parcours,
    pub theme: &'a Theme,
    pub limites: Limites<'a>,
    pub ecologie: Option<&'a Ecologie>,
    pub saison: &'a Profil,
    /// Vibreurs à repeindre en rouge vif, par échantillon.
    pub reperes: Option<&'a [u8]>,
    pub pont: Option<&'a Pont>,
    pub cimes: Option<&'a cimes::Plan<'a>>,
    pub secteurs: Option<&'a Secteurs>,
    pub organique: bool,
    pub neige_volume: bool,
}

/// Normales du ruban : différence centrée entre les deux rangées voisines, au même décalage de l'axe.
struct Eclairage {
    demi: f64,
    t: Vecteur,
    r: Vecteur,
    d: Vecteur,
    dr: [f64; 2],
    devers: f64,
    marches: [f64; 2],
    pente: f64,
}
impl Eclairage {
    fn rangee(c: &Parcours, f: &Cadre) -> Self {
        let m = c.maths;
        let i = f.i;
        let a = match i {
            0 if c.ouvert => 0,
            0 => c.n - 1,
            _ => i - 1,
        };
        let b = if i + 1 < c.n {
            i + 1
        } else if c.ouvert {
            i
        } else {
            0
        };
        let bit =
            |k: usize, rang: u8| f64::from(c.vibreur.get(k).copied().unwrap_or(0) >> rang & 1);
        let (ca, cb) = (c.cap.lire(a), c.cap.lire(b));
        let marche = HAUT_VIBREUR - BAS_BORD;
        let pente = c.pente.lire(i);
        Self {
            demi: c.largeur / 2.,
            t: f.t,
            r: f.r,
            d: [
                c.x.lire(b) - c.x.lire(a),
                c.y.lire(b) - c.y.lire(a),
                c.z.lire(b) - c.z.lire(a),
            ],
            dr: [m.sin(ca) - m.sin(cb), m.cos(cb) - m.cos(ca)],
            devers: m.tan(c.devers.lire(b)) - m.tan(c.devers.lire(a)),
            marches: [
                (bit(b, 0) - bit(a, 0)) * marche,
                (bit(b, 1) - bit(a, 1)) * marche,
            ],
            pente: if pente.is_nan() { 0. } else { pente },
        }
    }
    fn normale(&self, d: f64, transverse: f64, bord: bool) -> Vecteur {
        let (t, r) = (self.t, self.r);
        let (x, z) = (self.d[0] + d * self.dr[0], self.d[2] + d * self.dr[1]);
        let avance = x * t[0] + z * t[2];
        let travers = x * r[0] + z * r[2];
        let mut hauteur = self.d[1] - max(-self.demi, min(self.demi, d)) * self.devers;
        if bord {
            let part = max(0., min(1., (d.abs() - self.demi) / LARGEUR_BORD));
            hauteur += part * self.marches[usize::from(d >= 0.)];
        }
        let pente = if avance > 1e-5 {
            (hauteur - transverse * travers) / avance
        } else {
            self.pente
        };
        let ny = 1. / (1. + pente * pente + transverse * transverse).sqrt();
        [
            -(pente * t[0] + transverse * r[0]) * ny,
            ny,
            -(pente * t[2] + transverse * r[2]) * ny,
        ]
    }
}

/// Congères d'une rive pour la rangée en cours.
#[derive(Clone, Copy, Debug, Default)]
struct Neige {
    presente: bool,
    fin: f64,
    congere: f64,
    manteau: f64,
    pied: f64,
    pente: f64,
}

/// Section transversale d'une bande : décalages, hauteurs, matière et couleurs de gauche à droite.
#[derive(Clone, Copy)]
struct Section {
    d: [f64; 2],
    y: [f64; 2],
    n: [Vecteur; 2],
    mat: f64,
    couleurs: Couleurs,
}
#[derive(Clone, Copy)]
enum Couleurs {
    /// Celle du sol sous chaque sommet.
    Sol,
    Unie(Vecteur),
    Degrade(Vecteur, Vecteur),
}
impl Section {
    fn retourner(mut self) -> Self {
        self.d.swap(0, 1);
        self.y.swap(0, 1);
        self
    }
}

/// Peintures : pigments routiers usés en mode organique.
struct Peintures {
    blanc: Vecteur,
    rouge: Vecteur,
    blanc_bordure: Vecteur,
    rouge_virage: Vecteur,
    blanc_virage: Vecteur,
}
/// Quantités communes à toute la rangée.
struct Rangee {
    f: Cadre,
    tan_devers: f64,
    normale: Vecteur,
    limites: [f64; 2],
    voie: [f64; 2],
    proche_stand: f64,
    bord_stand: f64,
    distante: bool,
    sur_pont: bool,
    segment_pont: bool,
    part: f64,
    enrobe: Vecteur,
    distance: f64,
    raccord: f64,
    ages: [f64; 2],
    vibreur: u8,
    tranche: bool,
}

struct Ruban<'a> {
    e: &'a Entree<'a>,
    m: Maths,
    w: f64,
    g: f64,
    enrobe: usize,
    bandes: Vec<(Genre, f64)>,
    peintures: Peintures,
    neige_sol: f64,
    neige_3d: bool,
    cote_stands: f64,
    seconde: Option<Theme>,
    theme_second: &'a str,
    frontieres: Vec<f64>,
}

fn bandes_enrobe(c: &Parcours, largeur: f64) -> usize {
    let fin = if c.ouvert { c.n - 1 } else { c.n };
    let tangente = |i: usize| c.maths.tan(c.devers.lire(i));
    let pire = (0..fin).fold(0., |p, i| {
        max(p, (tangente((i + 1) % c.n) - tangente(i)).abs())
    });
    max(
        1.,
        min(16., (largeur * pire / 4. / PLI_ENROBE - 1e-9).ceil()),
    ) as usize
}

/// Construit les nappes de la route, dans l'ordre du tracé.
pub(super) fn nappes(e: &Entree) -> Vec<Troncon> {
    let ruban = Ruban::nouveau(e);
    let limite = if e.c.ouvert { e.c.n - 1 } else { e.c.n };
    (0..limite)
        .step_by(LIGNES)
        .map(|debut| ruban.troncon(debut, limite.min(debut + LIGNES)))
        .collect()
}

impl<'a> Ruban<'a> {
    fn nouveau(e: &'a Entree<'a>) -> Self {
        let c = e.c;
        let w = c.largeur / 2.;
        let enrobe = bandes_enrobe(c, 2. * w - 0.6);
        let mut bandes = vec![(Jupe, -1.), (Herbe, -1.), (Bord, -1.), (Ligne, -1.)];
        bandes.extend((0..enrobe).map(|q| (Asphalte(q), 0.)));
        bandes.extend([(Ligne, 1.), (Bord, 1.), (Herbe, 1.), (Jupe, 1.)]);
        let neige_3d = e.neige_volume && e.organique && e.saison.neige;
        if neige_3d {
            for cote in [-1., 1.] {
                bandes.extend([
                    (CongerePied, cote),
                    (CongereTalus, cote),
                    (CongereCrete, cote),
                ]);
            }
        }
        let cote_stands = match &c.stands {
            Some(v) if v.cote < 0. => -1.,
            _ => 1.,
        };
        if let Some(v) = &c.stands {
            bandes.push((VoieStands, cote_stands));
            if v.detachee {
                bandes.push((TerrePlein, cote_stands));
            }
        }
        if e.pont.is_some() {
            bandes.push((Intrados, 0.));
        }
        let secondaire = (e.secteurs).and_then(|s| s.plages.iter().find(|p| p.theme != c.theme));
        let theme_second = secondaire.map_or("", |p| p.theme.as_str());
        let seconde = Theme::nomme(theme_second, c.maths).map(|t| {
            if e.organique {
                t.photo(theme_second)
            } else {
                t
            }
        });
        let frontieres = match (e.secteurs, &seconde) {
            (Some(s), Some(_)) => {
                let l = &s.plages;
                (0..l.len())
                    .filter(|&i| l[(i + l.len() - 1) % l.len()].theme != l[i].theme)
                    .map(|i| l[i].debut)
                    .collect()
            }
            _ => Vec::new(),
        };
        let peintures = if e.organique {
            Peintures {
                blanc: [0.70, 0.69, 0.63],
                rouge: [0.47, 0.062, 0.038],
                blanc_bordure: [0.70, 0.65, 0.56],
                rouge_virage: [0.60, 0.045, 0.04],
                blanc_virage: [0.82, 0.82, 0.76],
            }
        } else {
            Peintures {
                blanc: [0.86, 0.86, 0.83],
                rouge: [0.74, 0.09, 0.07],
                blanc_bordure: [0.90, 0.90, 0.87],
                rouge_virage: [0.82, 0.025, 0.02],
                blanc_virage: [0.98, 0.99, 0.96],
            }
        };
        Self {
            e,
            m: c.maths,
            w,
            g: graine(c),
            enrobe,
            bandes,
            peintures,
            neige_sol: if e.saison.neige { 0.75 } else { 0. },
            neige_3d,
            cote_stands,
            seconde,
            theme_second,
            frontieres,
        }
    }
    /// Teinte de l'enrobé, blanchie par la neige hors des couverts.
    fn asphalte(&self, i: usize) -> Vecteur {
        let distance = i as f64 * self.e.c.pas;
        let mut col = if self.e.organique {
            let v = 0.064
                + 0.020 * fbm(distance / 78., 3.7, self.g + 5., 3)
                + 0.008 * fbm(distance / 19., 11.3, self.g + 29., 2);
            [v * 0.95, v * 0.98, v * 1.04]
        } else {
            let v = 0.165 + 0.035 * fbm(distance / 90., 3.7, self.g + 5., 2);
            [v, v, v * 1.04]
        };
        if self.neige_sol > 0. && !dans_couvert(self.e.c, distance, 0.) {
            let voile = if self.e.neige_volume && self.e.organique {
                0.22
            } else {
                1.
            };
            let neige = self.neige_sol * voile;
            for (v, blanc) in col.iter_mut().zip([0.84, 0.87, 0.90]) {
                *v += (blanc - *v) * neige;
            }
        }
        col
    }
    /// Part du second paysage à cette rangée.
    fn part_paysage(&self, f: &Cadre) -> f64 {
        let (Some(_), Some(secteurs)) = (&self.seconde, self.e.secteurs) else {
            return 0.;
        };
        let distance = self.frontieres.iter().fold(f64::INFINITY, |d, borne| {
            let ds = (f.s - borne).abs();
            min(min(d, ds), self.e.c.longueur - ds)
        });
        let dedans = secteurs.plage(f.i).theme == self.theme_second;
        lisse(-95., 95., if dedans { 1. } else { -1. } * distance)
    }
    fn teinte_bord(&self, x: f64, z: f64, part: f64) -> Vecteur {
        let g = self.g;
        let t = fbm(
            (0.82 * x + 0.57 * z) / 91.,
            (0.82 * z - 0.57 * x) / 91.,
            g + 391.,
            2,
        );
        let (fin, fin2) = if self.e.organique {
            (
                fbm(x / 17., z / 17., g + 733., 2),
                fbm(x / 61. + 0.31, z / 61. - 0.17, g + 734., 2),
            )
        } else {
            (0.5, 0.5)
        };
        let habitat = self.e.ecologie.map(|e| e.richesse(x, z));
        let teinter = |p: &Theme| self.teinter(p, t, [fin, fin2], habitat.as_ref());
        match &self.seconde {
            Some(b) if part == 1. => teinter(b),
            Some(b) if part != 0. => melange(teinter(self.e.theme), teinter(b), part),
            _ => teinter(self.e.theme),
        }
    }
    fn teinter(&self, p: &Theme, t: f64, [fin, fin2]: [f64; 2], e: Option<&Richesse>) -> Vecteur {
        let mut col = if p.aride {
            melange(p.terre, p.sable_ou_nan(), t)
        } else if p.volcanique {
            melange(p.terre, p.herbe, lisse(0.34, 0.78, t))
        } else {
            melange(p.herbe, p.herbe_claire, 0.19 + 0.56 * t)
        };
        if let Some(e) = e {
            col = couleur_prairie(p, col, e);
        }
        if self.e.organique {
            let nu = (0.82 + 0.22 * fin) * (0.92 + 0.16 * fin2);
            col = col.map(|v| v * nu);
            // Poches humides : l'herbe riche fonce et verdit.
            if e.is_some_and(|e| e.herbe > 0.55) {
                col = [col[0] * 0.94, col[1] * 1.03, col[2] * 0.92];
            }
        }
        col
    }
    /// Usure d'un sommet : gomme sur la trajectoire, réfections du tapis, délavage des rives.
    fn pigment_route(&self, couleur: Vecteur, d: f64, genre: Genre, r: &Rangee) -> Vecteur {
        let age = r.ages[usize::from(d >= 0.)];
        let exposition = lisse(0.38, 1., d.abs() / self.w) * age;
        let ligne = self.e.c.ligne.get(r.f.i);
        let gomme = match (genre, ligne) {
            (Asphalte(_), Some(ligne)) => {
                let d = if self.enrobe == 1 { 0. } else { d };
                0.26 * self.m.exp(-self.m.puissance((d - ligne) / 1.7, 2.))
            }
            _ => 0.,
        };
        let ton = if genre == Ligne {
            0.94 - 0.21 * exposition
        } else {
            1.10 - 0.27 * r.raccord + 0.115 * exposition
        };
        [
            couleur[0] * (1. - gomme) * ton * (1. + 0.033 * exposition),
            couleur[1] * (1. - gomme) * ton,
            couleur[2] * (1. - gomme * 1.04) * ton * (1. - 0.044 * exposition),
        ]
    }

    fn rangee(&self, i: usize) -> Rangee {
        let (e, c, w, g) = (self.e, self.e.c, self.w, self.g);
        let f = cadre(c, i as i64);
        let (sin, cos) = (self.m.sin(f.devers), self.m.cos(f.devers));
        let voie = c.stands.as_ref().map(|_| c.bande_stands(f.s));
        let (proche_stand, bord_stand) = match voie {
            Some([a, b]) if self.cote_stands < 0. => (-b, -a),
            Some([a, b]) => (a, b),
            None => (w, w),
        };
        let pres_du_pont = |s: f64| e.pont.is_some_and(|p| c.ecart(p.s, s).abs() <= p.demi);
        let distance = f.s;
        let age = |portee: f64, z: f64| {
            if e.organique {
                bruit(distance / portee, z, g + 1031.)
            } else {
                0.
            }
        };
        Rangee {
            f,
            tan_devers: self.m.tan(f.devers),
            normale: [sin * f.r[0], cos, sin * f.r[2]],
            limites: [e.limites.g[f.i], e.limites.d[f.i]],
            voie: voie.unwrap_or([w, w]),
            proche_stand,
            bord_stand,
            distante: (c.stands.as_ref())
                .is_some_and(|v| v.detachee && f.s >= v.debut && f.s <= v.fin),
            sur_pont: pres_du_pont(f.s),
            segment_pont: pres_du_pont(f.s - c.pas / 2.),
            part: self.part_paysage(&f),
            enrobe: self.asphalte(f.i),
            distance,
            raccord: if e.organique {
                lisse(0.46, 0.53, bruit(distance / 197., 6.2, g + 1021.))
            } else {
                0.
            },
            ages: [age(37., 11.), age(45., 17.)],
            vibreur: c.vibreur.get(f.i).copied().unwrap_or(0),
            tranche: (distance / if e.organique { 2. } else { 4. }).floor() % 2. != 0.,
        }
    }
    fn neige(&self, r: &Rangee, bord: f64) -> Neige {
        let c = self.e.c;
        let devant_stands = bord == self.cote_stands
            && (c.stands.as_ref()).is_some_and(|v| r.f.s >= v.debut - 14. && r.f.s <= v.fin + 14.);
        if !self.neige_3d || r.sur_pont || devant_stands || dans_couvert(c, r.f.s, 8.) {
            return Neige::default();
        }
        let (d, g) = (r.distance, self.g);
        let fin = bruit(d / 4.2, bord * 9.1, g + 947.);
        let lent = fbm(d / 16., bord * 4.3, g + 911., 3);
        let rafale = bruit(d / 9.5, bord * 6.7, g + 983.);
        let voisin = |d: f64| fbm(d / 9.5, bord * 4.3, g + 911., 3);
        Neige {
            presente: true,
            fin,
            congere: 0.46 + 0.32 * lent + 0.15 * fin + 0.11 * max(0., rafale - 0.35),
            manteau: 0.50 + 0.18 * fbm(d / 24., bord * 2.1, g + 971., 2),
            pied: 0.28 * lent + 0.18 * fin - 0.18,
            pente: (voisin(d + 2.2) - voisin(d - 2.2)) * 0.62,
        }
    }

    /// Section d'une bande, `None` quand elle s'interrompt.
    fn section(&self, genre: Genre, cote: f64, r: &Rangee, neige: &Neige) -> Option<Section> {
        let (c, w, f) = (self.e.c, self.w, &r.f);
        let hauteur = |d: f64| f.y - max(-w, min(w, d)) * r.tan_devers;
        let beton = Couleurs::Unie([0.38, 0.41, 0.42]);
        Some(match genre {
            VoieStands => {
                let v = c.stands.as_ref()?;
                if f.s < v.debut - c.pas || f.s > v.fin + c.pas {
                    return None;
                }
                Section {
                    d: r.voie,
                    y: [hauteur_route(self.m, f, self.cote_stands * w, w); 2],
                    n: [HAUT; 2],
                    mat: self.e.theme.asphalte_route(),
                    couleurs: Couleurs::Unie(r.enrobe),
                }
            }
            TerrePlein => {
                if !r.distante {
                    return None;
                }
                let debut = min(w + LARGEUR_BORD, r.proche_stand);
                let y_bord = hauteur_route(self.m, f, cote * w, w);
                let releve = if r.vibreur & masque(cote) != 0 {
                    HAUT_VIBREUR
                } else {
                    BAS_BORD
                };
                let y = y_bord + releve * min(1., (r.proche_stand - debut) / LARGEUR_BORD);
                let s = Section {
                    d: [debut, r.proche_stand],
                    y: [y, y_bord],
                    n: [HAUT; 2],
                    mat: 8.,
                    couleurs: Couleurs::Sol,
                };
                if cote < 0. {
                    Section {
                        d: [-r.proche_stand, -debut],
                        y: [y_bord, y],
                        ..s
                    }
                } else {
                    s
                }
            }
            Intrados => {
                if !r.sur_pont {
                    return None;
                }
                let d = [-(r.limites[0] + 3.3), r.limites[1] + 3.3];
                Section {
                    d,
                    y: [
                        hauteur_route(self.m, f, -w, w) - 0.02 * (-d[0] - w - 1.2) - 1.15,
                        hauteur_route(self.m, f, w, w) - 0.02 * (d[1] - w - 1.2) - 1.15,
                    ],
                    n: [[0., -1., 0.]; 2],
                    mat: BETON,
                    couleurs: beton,
                }
            }
            Asphalte(q) => {
                // Deux bandes voisines calculent leur bord commun par la même expression.
                let de = 2. * w - 0.6;
                let coupe = |q: usize| -w + 0.3 + de * q as f64 / self.enrobe as f64;
                let d0 = if q == 0 { -w + 0.3 } else { coupe(q) };
                let d1 = if q == self.enrobe - 1 {
                    w - 0.3
                } else {
                    coupe(q + 1)
                };
                Section {
                    d: [d0, d1],
                    y: [hauteur(d0), hauteur(d1)],
                    n: [r.normale; 2],
                    mat: self.e.theme.asphalte_route(),
                    couleurs: Couleurs::Unie(r.enrobe),
                }
            }
            _ => self.section_laterale(genre, cote, r, neige)?,
        })
    }
    /// Bandes d'une rive, calculées de l'intérieur vers l'extérieur puis remises de gauche à droite.
    fn section_laterale(
        &self,
        genre: Genre,
        bord: f64,
        r: &Rangee,
        neige: &Neige,
    ) -> Option<Section> {
        let (w, f, p) = (self.w, &r.f, &self.peintures);
        let gauche = bord < 0.;
        let y_bord = f.y - bord * w * r.tan_devers;
        let ext = r.limites[usize::from(!gauche)] + if r.sur_pont { 3.3 } else { 4. };
        // Dévers de plus de 7° : le côté haut prolonge la pente sur la bordure et le dégagement.
        let fort = !gauche && f.devers.abs() > 0.12 && -bord * r.tan_devers > 0.;
        let pente = if fort { -bord * r.tan_devers } else { 0. };
        let (releve_bord, releve_herbe) = if fort {
            (
                min(0.85, LARGEUR_BORD * pente * 0.75),
                min(0.55, 0.35 * pente * min(2.2, max(0., ext - w - 1.2))),
            )
        } else {
            (0., 0.)
        };
        let (t, rd) = (f.t, f.r);
        let (long, manteau) = (neige.pente, neige.manteau);
        let degrade = |a: Vecteur, b: Vecteur| {
            if gauche {
                Couleurs::Degrade(b, a)
            } else {
                Couleurs::Degrade(a, b)
            }
        };
        let mi_talus = bord * max(w + 0.38, w + LARGEUR_BORD * 0.44 + neige.pied * 0.55);
        let crete = bord * min(ext, w + LARGEUR_BORD + 1.08 + neige.pied * 0.78);
        let y_talus = y_bord + 0.13 + 0.05 * neige.fin + releve_bord;
        let uni = |v: Vecteur| Couleurs::Unie(v);
        let mut s = match genre {
            CongerePied | CongereTalus | CongereCrete if !neige.presente => return None,
            CongerePied => Section {
                d: [bord * (w + 0.10 + max(0., neige.pied * 0.25)), mi_talus],
                y: [y_bord + 0.006 + releve_bord, y_talus],
                n: [
                    [-bord * 0.32 * rd[0], 0.94, -bord * 0.32 * rd[2]],
                    [
                        -bord * 0.58 * rd[0] - long * 0.5 * t[0],
                        0.80,
                        -bord * 0.58 * rd[2] - long * 0.5 * t[2],
                    ],
                ],
                mat: 25.,
                couleurs: degrade([0.55, 0.61, 0.69], [0.68, 0.76, 0.87]),
            },
            CongereTalus => {
                let normale = |pente: f64, haut: f64| {
                    let x = -bord * pente * rd[0] - long * t[0];
                    let z = -bord * pente * rd[2] - long * t[2];
                    let l = self.m.hypot3(x, haut, z);
                    [x / l, haut / l, z / l]
                };
                Section {
                    d: [mi_talus, crete],
                    y: [y_talus, y_bord + neige.congere + releve_bord],
                    n: [normale(0.78, 0.58), normale(0.36, 0.91)],
                    mat: 25.,
                    couleurs: degrade([0.68, 0.76, 0.87], [0.96, 0.98, 1.0]),
                }
            }
            CongereCrete => Section {
                d: [crete, bord * min(ext, w + LARGEUR_BORD + 3.8)],
                y: [
                    y_bord + neige.congere + releve_bord,
                    y_bord + manteau + releve_bord,
                ],
                n: [
                    [-long * t[0] * 0.55, 0.975, -long * t[2] * 0.55],
                    [bord * 0.24 * rd[0], 0.97, bord * 0.24 * rd[2]],
                ],
                mat: 25.,
                couleurs: degrade([0.96, 0.98, 1.0], [0.89, 0.94, 0.99]),
            },
            Ligne => {
                let d0 = bord * (w - 0.3);
                Section {
                    d: [d0, bord * w],
                    y: [f.y - max(-w, min(w, d0)) * r.tan_devers, y_bord],
                    n: [r.normale; 2],
                    mat: 14.25,
                    couleurs: uni(p.blanc),
                }
            }
            Bord => {
                let vibreur = r.vibreur & masque(bord) != 0;
                let releve = if vibreur { HAUT_VIBREUR } else { BAS_BORD };
                let (mat, couleurs) = if vibreur {
                    (14.25, uni(self.vibreur(r)))
                } else if r.sur_pont {
                    (BETON, uni([0.38, 0.41, 0.42]))
                } else if neige.presente {
                    (25., uni([0.62, 0.68, 0.76]))
                } else {
                    (8., Couleurs::Sol)
                };
                Section {
                    d: [bord * w, bord * (w + LARGEUR_BORD)],
                    y: [y_bord, y_bord + releve + releve_bord],
                    n: [r.normale; 2],
                    mat,
                    couleurs,
                }
            }
            _ => {
                let herbe = genre == Herbe;
                let fin_herbe = |plat: f64| {
                    let y = if fort {
                        y_bord - 0.015 + releve_bord + releve_herbe
                    } else {
                        plat - 0.02 * (ext - w - 1.2)
                    };
                    y + manteau
                };
                let (mat, couleurs) = if neige.presente && herbe {
                    (25., uni([0.90, 0.94, 0.99]))
                } else if neige.presente {
                    (25., uni([0.86, 0.91, 0.97]))
                } else {
                    (8., Couleurs::Sol)
                };
                if herbe {
                    let depart = if neige.presente {
                        min(ext, w + LARGEUR_BORD + 3.8)
                    } else {
                        w + 1.2
                    };
                    Section {
                        d: [bord * depart, bord * ext],
                        y: [
                            y_bord - 0.015 + releve_bord + manteau,
                            fin_herbe(y_bord - 0.015 + releve_bord),
                        ],
                        n: [if fort { r.normale } else { HAUT }; 2],
                        mat,
                        couleurs,
                    }
                } else {
                    let y0 = fin_herbe(y_bord);
                    Section {
                        d: [bord * ext, bord * (ext + 4.)],
                        y: [y0, y0 - 2.6],
                        n: [HAUT; 2],
                        mat,
                        couleurs,
                    }
                }
            }
        };
        if r.sur_pont && matches!(genre, Herbe | Jupe) {
            s.mat = BETON;
            s.couleurs = uni([0.38, 0.41, 0.42]);
            if genre == Jupe {
                s.d[1] = s.d[0];
                s.y[1] = s.y[0] - 1.15;
                s.n = [[bord * rd[0], 0., bord * rd[2]]; 2];
            }
        }
        if bord == self.cote_stands {
            self.raccorder_stands(&mut s, genre, bord, r, y_bord, ext);
        }
        Some(if gauche { s.retourner() } else { s })
    }
    /// Le ruban remplace l'accotement sous les roues de la voie des stands, sans dalle superposée.
    fn raccorder_stands(
        &self,
        s: &mut Section,
        genre: Genre,
        cote: f64,
        r: &Rangee,
        y_bord: f64,
        ext: f64,
    ) {
        let w = self.w;
        let detachee = self.e.c.stands.as_ref().is_some_and(|v| v.detachee);
        if r.distante {
            let talus = y_bord - 0.02 * (ext - r.bord_stand);
            match genre {
                Bord => {
                    s.d[1] = cote * min(w + LARGEUR_BORD, r.proche_stand);
                    let part = (r.proche_stand - w - LARGEUR_BORD) / LARGEUR_BORD;
                    s.y[1] = y_bord + (s.y[1] - y_bord) * max(0., min(1., part));
                }
                Herbe => {
                    s.d[0] = cote * r.bord_stand;
                    s.y = [y_bord, talus];
                }
                Jupe => s.y = [talus, talus - 2.6],
                _ => {}
            }
        } else if !detachee && r.bord_stand > w && matches!(genre, Bord | Herbe) {
            s.d[0] = cote * max(cote * s.d[0], r.bord_stand);
            if cote * s.d[0] == r.bord_stand {
                s.y[0] = y_bord;
            }
            if cote * s.d[1] <= r.bord_stand {
                s.d[1] = cote * r.bord_stand;
                s.y[1] = y_bord;
            }
        }
    }
    /// Peinture d'une tranche de vibreur, salie en mode organique.
    fn vibreur(&self, r: &Rangee) -> Vecteur {
        let p = &self.peintures;
        let repere = (self.e.reperes)
            .and_then(|v| v.get(r.f.i))
            .is_some_and(|&v| v != 0);
        let col = match (repere, r.tranche) {
            (true, true) => p.rouge_virage,
            (true, false) => p.blanc_virage,
            (false, true) => p.rouge,
            (false, false) => p.blanc_bordure,
        };
        if !self.e.organique {
            return col;
        }
        let s = 0.86 + 0.26 * bruit(r.distance / 11., 23., self.g + 1049.);
        [col[0] * s, col[1] * s * 0.985, col[2] * s * 0.94]
    }

    fn troncon(&self, debut: usize, fin: usize) -> Troncon {
        let mut nap = Atelier::neuf();
        let mut sortie = Troncon::default();
        let (mut herbe, mut surfaces) = (Vec::new(), Vec::new());
        // Sommets de chaque bande à la rangée précédente.
        let mut precedents: Vec<Option<[u32; 2]>> = vec![None; self.bandes.len()];
        let c = self.e.c;
        for i in debut..=fin {
            let r = self.rangee(i);
            let f = &r.f;
            let eclairage = Eclairage::rangee(c, f);
            let neiges = [-1., 1.].map(|bord| self.neige(&r, bord));
            let mut dernier_bord = (f64::NAN, [0.; 3]);
            let mut pigment_enrobe = [0.; 3];
            for (b, &(genre, cote)) in self.bandes.iter().enumerate() {
                let neige = &neiges[usize::from(cote >= 0.)];
                let Some(mut s) = self.section(genre, cote, &r, neige) else {
                    precedents[b] = None;
                    continue;
                };
                let [d0, d1] = s.d;
                let roulant = matches!(genre, Asphalte(_) | Ligne | Bord | VoieStands);
                if roulant && d1 - d0 > 1e-5 {
                    let pente = (s.y[1] - s.y[0]) / (d1 - d0);
                    s.n = s.d.map(|d| eclairage.normale(d, pente, genre == Bord));
                }
                let (p0, p1) = (point_plan(f, d0, s.y[0]), point_plan(f, d1, s.y[1]));
                let (mut col0, mut col1) = match s.couleurs {
                    Couleurs::Unie(v) => (v, v),
                    Couleurs::Degrade(a, b) => (a, b),
                    Couleurs::Sol => {
                        let a = if d0 == dernier_bord.0 {
                            dernier_bord.1
                        } else {
                            self.teinte_bord(p0[0], p0[2], r.part)
                        };
                        let b = self.teinte_bord(p1[0], p1[2], r.part);
                        dernier_bord = (d1, b);
                        (a, b)
                    }
                };
                if self.e.organique && matches!(genre, Asphalte(_) | Ligne) {
                    col0 = match genre {
                        Asphalte(q) if q > 0 => pigment_enrobe,
                        _ => self.pigment_route(col0, d0, genre, &r),
                    };
                    col1 = self.pigment_route(col1, d1, genre, &r);
                    if genre != Ligne {
                        pigment_enrobe = col1;
                    }
                }
                let unie = match s.couleurs {
                    Couleurs::Unie(v) => Some(v),
                    _ => None,
                };
                if self.e.organique && genre == Bord && unie.is_none() {
                    let terre = self.e.theme.terre;
                    let gravier = [
                        terre[0] * 0.95 + 0.04,
                        terre[1] * 0.92 + 0.035,
                        terre[2] * 0.88 + 0.025,
                    ];
                    let col = if cote > 0. { &mut col0 } else { &mut col1 };
                    *col = melange(*col, gravier, 0.45);
                }
                let ia = nap.sommet(p0, s.n[0], s.mat, col0);
                let ib = nap.sommet(p1, s.n[1], s.mat, col1);
                if let Some(x) = &c.croisement
                    && (f.s - x.haut).abs() < 75.
                {
                    let rang = |s: f64| (s / c.pas + 0.5).floor() == f.i as f64;
                    let (exterieur, interieur) = if cote < 0. { (ia, ib) } else { (ib, ia) };
                    if genre == Jupe {
                        sortie.talus.push(Talus {
                            exterieur,
                            interieur,
                            cote,
                            r: f.r,
                        });
                    }
                    let depart = rang(x.envol);
                    if depart || rang(x.reception) {
                        sortie.fronts.push(Front {
                            a: ia,
                            b: ib,
                            sens: if depart { 1. } else { -1. },
                            t: f.t,
                        });
                    }
                }
                if let Some([mut pa, mut pb]) = precedents[b].filter(|_| !self.coupee(genre, f.s)) {
                    // Une bordure peinte s'arrête au joint : mêmes positions, attributs de la section suivante.
                    let precedent = &nap.sommets[pa as usize * PAS..][..PAS];
                    if genre == Bord
                        && (f64::from(precedent[9]) != s.mat
                            || unie.is_some_and(|v| precedent[10] != v[0] as f32))
                    {
                        [pa, pb] = [pa, pb].map(|v| {
                            let s0 = &nap.sommets[v as usize * PAS..][..PAS];
                            let p = [0, 1, 2].map(|k| f64::from(s0[k]));
                            let n = [3, 4, 5].map(|k| f64::from(s0[k]));
                            let col = unie.unwrap_or_else(|| self.teinte_bord(p[0], p[2], r.part));
                            nap.sommet(p, n, s.mat, col)
                        });
                    }
                    let depart = nap.indices.len() as u32;
                    if !r.segment_pont
                        && !self.neige_3d
                        && matches!(genre, Herbe | Jupe | TerrePlein)
                    {
                        herbe.extend([depart, depart + 3]);
                    }
                    nap.indices.extend(if genre == Intrados {
                        [pa, ib, pb, pa, ia, ib]
                    } else {
                        [pa, pb, ib, pa, ib, ia]
                    });
                    if genre == Jupe {
                        let (a, b) = if cote < 0. { (pa, ia) } else { (pb, ib) };
                        sortie.rives.push(Rive {
                            a,
                            b,
                            debut: f.s - c.pas,
                            fin: f.s,
                            cote,
                        });
                    }
                    let surface = match genre {
                        VoieStands | Asphalte(_) | Ligne => 1,
                        Bord if r.vibreur & masque(cote) != 0 => 2,
                        _ if r.segment_pont => 1,
                        _ => 3,
                    };
                    surfaces.extend([surface; 2]);
                }
                precedents[b] = Some([ia, ib]);
            }
        }
        sortie.nappe = nap.finir(self.m, "accotement", false);
        sortie.nappe.herbe = herbe;
        sortie.nappe.surfaces = surfaces;
        sortie
    }
    /// Le ruban s'ouvre au saut du Grand Huit ; l'accotement s'arrête sur les ponts des lieux.
    fn coupee(&self, genre: Genre, s: f64) -> bool {
        let c = self.e.c;
        let s = s - c.pas / 2.;
        let nom = match genre {
            Herbe => "herbe",
            Jupe => "jupe",
            _ => "",
        };
        c.croisement.is_some_and(|x| (s - x.haut).abs() < 10.)
            || self.e.cimes.is_some_and(|p| p.couper_accotement(s, nom))
            || marseille::couper_accotement(c, s, nom)
    }
}
/// Bit de `vibreur` d'une rive.
fn masque(cote: f64) -> u8 {
    if cote < 0. { 1 } else { 2 }
}

/// Descend les lèvres du tremplin jusqu'au terrain et ferme leurs deux fronts.
pub(super) fn raccorder_tremplin(
    c: &Parcours,
    route: &mut [Troncon],
    sol: impl Fn(f64, f64) -> f64,
) -> Vec<Nappe> {
    if c.croisement.is_none() {
        return Vec::new();
    }
    let m = c.maths;
    let mut fronts = [Atelier::neuf(), Atelier::neuf()];
    for n in route
        .iter_mut()
        .filter(|n| !n.talus.is_empty() || !n.fronts.is_empty())
    {
        let v = &mut n.nappe.sommets;
        let lire = |v: &[f32], k: usize| f64::from(v[k]);
        for t in &n.talus {
            let (a, b) = (PAS * t.interieur as usize, PAS * t.exterieur as usize);
            let pied = sol(lire(v, b), lire(v, b + 2)) - 0.06;
            v[b + 1] = min(lire(v, a + 1), pied) as f32;
            let d = m.hypot(lire(v, b) - lire(v, a), lire(v, b + 2) - lire(v, a + 2));
            let pente = (lire(v, a + 1) - lire(v, b + 1)) / max(0.01, d);
            let l = m.hypot(pente, 1.);
            for k in [a, b] {
                v[k + 3] = (t.cote * t.r[0] * pente / l) as f32;
                v[k + 4] = (1. / l) as f32;
                v[k + 5] = (t.cote * t.r[2] * pente / l) as f32;
            }
        }
        let (mut bas, mut haut) = ([f64::INFINITY; 3], [f64::NEG_INFINITY; 3]);
        for s in v.chunks_exact(PAS) {
            for j in 0..3 {
                bas[j] = min(bas[j], f64::from(s[j]));
                haut[j] = max(haut[j], f64::from(s[j]));
            }
        }
        n.nappe.centre = std::array::from_fn(|j| (bas[j] + haut[j]) / 2.);
        n.nappe.rayon = m.hypot3(haut[0] - bas[0], haut[1] - bas[1], haut[2] - bas[2]) / 2.;
        for f in &n.fronts {
            let [pa, pb] = [f.a, f.b].map(|k| {
                let s = &v[PAS * k as usize..];
                [0, 1, 2].map(|j| f64::from(s[j]))
            });
            if m.hypot(pa[0] - pb[0], pa[2] - pb[2]) < 1e-5 {
                continue;
            }
            let [bas_a, bas_b] = [pa, pb].map(|p| [p[0], min(p[1], sol(p[0], p[2]) - 0.08), p[2]]);
            let nap = &mut fronts[usize::from(f.sens <= 0.)];
            let no = [f.sens * f.t[0], 0., f.sens * f.t[2]];
            let i = [pa, pb, bas_b, bas_a].map(|p| nap.sommet(p, no, BETON, [0.35, 0.34, 0.30]));
            nap.indices.extend(if f.sens > 0. {
                [i[0], i[1], i[2], i[0], i[2], i[3]]
            } else {
                [i[0], i[2], i[1], i[0], i[3], i[2]]
            });
        }
    }
    fronts
        .into_iter()
        .filter(|n| !n.indices.is_empty())
        .map(|n| n.finir(m, "tremplin", false))
        .collect()
}
