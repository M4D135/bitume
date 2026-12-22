//! Naissances d'une saison : troupeaux, volants et pâturages, dans l'ordre des tirages d'origine.
use super::especes::*;
use super::formes::*;
use super::habitat::*;
use super::hasard::{Alea, bruit, hacher};
use super::poses::{Bestiaire, Modele, Robe};
use crate::circuit::{Parcours, arrondi, max, min};
use ferro::fmath::{
    hypot2,
    v8::{atan, atan2, cos, pow, sin},
};
use std::collections::HashMap;
use std::f64::consts::PI;

/// Place d'un animal à un instant.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Appui {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub cap: f64,
    pub tangage: f64,
    pub roulis: f64,
    pub echelle: f64,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Groupe {
    pub espece: &'static Espece,
    pub hx: f64,
    pub hz: f64,
    /// Rayon du domaine et écart entre bêtes.
    pub hr: f64,
    pub espacement: f64,
    /// Premier animal et nombre.
    pub debut: usize,
    pub n: usize,
    habitat: Habitat,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Animal {
    pub groupe: usize,
    pub x: f64,
    pub z: f64,
    pub cap: f64,
    pub echelle: f64,
    /// 0 aucune, 1 celles du mâle, 2 celles de la femelle.
    pub cornes: usize,
    pub jeune: bool,
    pub male: bool,
    pub graine: f64,
    pub(super) robe: Robe,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Trajet {
    /// Ascendance thermique dont le centre dérive.
    Spirale { ax: f64, az: f64, wx: f64, wz: f64 },
    /// Boucle allongée au-dessus de l'eau ; `periode` est celle des remontées de la baleine.
    Boucle {
        a: f64,
        b: f64,
        psi: f64,
        eau: f64,
        periode: f64,
    },
    /// Traversée du ciel en V, sur une ligne tirée à chaque passage.
    Traversee { d: f64, periode: f64, graine: f64 },
}
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Oiseau {
    pub r: f64,
    pub th: f64,
    pub dh: f64,
    pub echelle: f64,
    pub battement: f64,
    /// Place dans le V.
    pub rang: f64,
    pub cote: f64,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Volant {
    pub espece: &'static Espece,
    pub phase: f64,
    pub sens: f64,
    pub cx: f64,
    pub cz: f64,
    pub h: f64,
    pub v: f64,
    pub trajet: Trajet,
    pub oiseaux: Vec<Oiseau>,
}
/// Troupeau secondaire autour d'un groupe.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pature {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub phase: f64,
    pub graine: i32,
    pub n: usize,
    pub groupe: usize,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Peuplement {
    pub theme: String,
    pub saison: Saison,
    pub groupes: Vec<Groupe>,
    pub animaux: Vec<Animal>,
    pub volants: Vec<Volant>,
    pub patures: Vec<Pature>,
}

/// Partie du circuit et son paysage.
struct Plage {
    debut: f64,
    fin: f64,
    theme: String,
}
/// Paysages successifs d'un circuit à deux tronçons, ramenés sur un tour.
fn secteurs(c: &Parcours) -> Option<Vec<Plage>> {
    let raccord = c.raccord.as_ref()?;
    let l = c.longueur;
    if !(l > 0. && c.pas > 0.) || c.n == 0 {
        return None;
    }
    let repere = |v: f64| {
        if v >= 0. && v <= l {
            v
        } else {
            (v % l + l) % l
        }
    };
    let parties: Vec<_> = raccord
        .troncons_themes
        .iter()
        .filter(|(t, z)| !t.theme.is_empty() && z.debut.is_finite() && z.fin.is_finite())
        .map(|(t, z)| (t.theme, repere(z.debut), repere(z.fin)))
        .collect();
    let mut bornes = vec![0., l];
    bornes.extend(parties.iter().flat_map(|&(_, a, b)| [a, b]));
    bornes.sort_by(f64::total_cmp);
    bornes.dedup();
    let mut plages: Vec<Plage> = Vec::new();
    for paire in bornes.windows(2) {
        let (debut, fin) = (paire[0], paire[1]);
        let milieu = (debut + fin) / 2.;
        let theme = parties
            .iter()
            .find(|&&(_, a, b)| {
                if a <= b {
                    milieu >= a && milieu < b
                } else {
                    milieu >= a || milieu < b
                }
            })
            .map_or(c.theme.as_str(), |p| p.0);
        match plages.last_mut().filter(|p| p.theme == theme) {
            Some(p) => p.fin = fin,
            None => plages.push(Plage {
                debut,
                fin,
                theme: theme.into(),
            }),
        }
    }
    Some(plages)
}

struct Chantier<'a> {
    c: &'a Parcours,
    decor: &'a Decor<'a>,
    grille: &'a Grille,
    bete: &'a Bestiaire,
    alea: Alea,
    sortie: Peuplement,
}
impl Peuplement {
    /// Animaux d'une saison. `graine` remplace celle du circuit.
    pub fn nouveau(
        c: &Parcours,
        decor: &Decor,
        grille: &Grille,
        bete: &Bestiaire,
        saison: Saison,
    ) -> Self {
        let theme = if c.id == "marseille" {
            "marseille"
        } else if biome(&c.theme).is_some() {
            &c.theme
        } else {
            "foret"
        };
        let graine =
            c.graine.filter(|&g| g != 0).unwrap_or(1) ^ hacher(&format!("animaux:{theme}"));
        let mut t = Chantier {
            c,
            decor,
            grille,
            bete,
            alea: Alea(graine),
            sortie: Self {
                theme: theme.into(),
                saison,
                groupes: Vec::new(),
                animaux: Vec::new(),
                volants: Vec::new(),
                patures: Vec::new(),
            },
        };
        let (debut, fin) = if c.ouvert {
            let arrivee = if c.arrivee.is_nan() {
                c.longueur
            } else {
                c.arrivee
            };
            (c.depart, arrivee)
        } else {
            (0., c.longueur)
        };
        if let Some(plages) = secteurs(c) {
            for p in plages {
                let (debut, fin) = (max(p.debut, debut), min(p.fin, fin));
                if fin - debut >= c.pas {
                    let connu = biome(&p.theme).is_some();
                    t.peupler(if connu { &p.theme } else { theme }, debut, fin);
                }
            }
        } else {
            t.peupler(theme, debut, fin);
        }
        t.naitre(graine);
        t.paturer();
        t.sortie
    }
    /// Place au repos d'un animal, à l'aplomb du sol dessiné.
    pub fn appui(&self, decor: &Decor, bete: &Bestiaire, i: usize) -> Appui {
        let a = &self.animaux[i];
        let e = self.groupes[a.groupe].espece;
        appuyer(
            &decor.sol,
            bete.modele(e.corps),
            [a.x, a.z],
            a.cap,
            a.echelle,
        )
    }
    /// Bête `i` d'un pâturage : l'animal du groupe qu'elle copie, et sa place.
    pub fn brouteur(
        &self,
        decor: &Decor,
        bete: &Bestiaire,
        site: &Pature,
        i: usize,
    ) -> (&Animal, Appui) {
        let g = &self.groupes[site.groupe];
        let a = &self.animaux[g.debut + i % g.n];
        let k = i as f64;
        let graine = (site.graine as u32).wrapping_add(i as u32);
        let tour = site.phase + k * 2.399963;
        let rayon = 1.8 + 2.25 * (k + 0.5).sqrt();
        let place = [site.x + cos(tour) * rayon, site.z + sin(tour) * rayon];
        let echelle = a.echelle * (0.90 + 0.15 * bruit(graine));
        let cap = site.phase + 1.6 * bruit(graine.wrapping_add(137));
        let modele = bete.modele(g.espece.corps);
        (a, appuyer(&decor.sol, modele, place, cap, echelle))
    }
}
/// Tangage et roulis suivent la pente sous le corps, bornés.
fn appuyer(sol: &Sol, md: Modele, [x, z]: [f64; 2], cap: f64, echelle: f64) -> Appui {
    let (long, large) = match md {
        Modele::Quadrupede(m) => (m.q.l, m.q.w),
        Modele::Oiseau(m) => (m.o.long, m.o.rayon),
        Modele::Baleine(_) => (super::oiseaux::LONGUEUR_BALEINE, 0.),
    };
    let (l, w) = (long * echelle * 0.5, large * echelle * 1.2);
    let (c, s) = (cos(cap), sin(cap));
    let avant = sol.hauteur(x + c * l, z + s * l);
    let arriere = sol.hauteur(x - c * l, z - s * l);
    let droite = sol.hauteur(x - s * w, z + c * w);
    let gauche = sol.hauteur(x + s * w, z - c * w);
    Appui {
        x,
        y: sol.hauteur(x, z),
        z,
        cap,
        tangage: borner(atan2(avant - arriere, 2. * l), -0.45, 0.45),
        roulis: borner(atan2(gauche - droite, 2. * w), -0.3, 0.3),
        echelle,
    }
}

impl Chantier<'_> {
    fn effectif(&mut self, e: &Espece) -> usize {
        let [a, b] = e.effectif;
        min(6., a + (self.alea.tirer() * (b - a + 1.)).floor()) as usize
    }
    fn peupler(&mut self, theme: &str, debut: f64, fin: f64) {
        let Some((cles, bande)) = biome(theme) else {
            return;
        };
        let especes: Vec<&'static Espece> = cles
            .iter()
            .filter_map(|cle| ESPECES.iter().find(|e| e.cle == *cle))
            .filter(|e| e.saisons.contains(&self.sortie.saison))
            .collect();
        let terrestres: Vec<_> = especes.iter().filter(|e| e.famille.au_sol()).collect();
        let longueur = fin - debut;
        let nombre = terrestres.len() as f64;
        let rotations = max(1., arrondi(longueur / (155. * max(1., nombre))));
        for &e in &especes {
            if !e.famille.au_sol() {
                let groupes = match e.famille {
                    Famille::Migrateur | Famille::Marin => 2,
                    _ => max(2., arrondi(longueur / 650.)) as usize,
                };
                self.placer_volants(e, groupes, debut, fin);
                continue;
            }
            let (corps, espacement) = match self.bete.modele(e.corps) {
                Modele::Quadrupede(m) => (m.rig.longueur * 0.5, m.rig.longueur * 0.75),
                Modele::Oiseau(m) => (m.envergure * 0.35, 0.9),
                Modele::Baleine(_) => (1., 0.9),
            };
            let marge = max(2., corps * e.echelle);
            let hab = Habitat {
                bande: Some(bande),
                marge,
                d: [GARDE_BORD + marge + DEMI_CASE + 4., bande - 6.],
                rayon: min(6., e.habitat.rayon),
                espace: min(180., e.habitat.espace),
                ..e.habitat
            };
            let pas_secteur = longueur / (rotations * nombre);
            let rang = terrestres.iter().position(|t| t.cle == e.cle).unwrap_or(0) as f64;
            for g in 0..rotations as usize {
                let secteur = g as f64 * nombre + rang;
                let c = self.c;
                let plancher = if c.raccord.is_some() {
                    (debut / c.pas).ceil()
                } else {
                    0.
                };
                let n = c.n as f64;
                let premier = min(
                    n - 1.,
                    max(plancher, ((debut + secteur * pas_secteur) / c.pas).floor()),
                );
                let dernier = min(n, ((debut + (secteur + 1.) * pas_secteur) / c.pas).ceil());
                let premiere_bande = if g == 0 { bande_de(e, &hab) } else { None };
                let Some((x, z, habitat)) =
                    self.choisir_domaine(e, &hab, premiere_bande, premier, dernier)
                else {
                    continue;
                };
                let n = self.effectif(e);
                self.sortie.groupes.push(Groupe {
                    espece: e,
                    hx: x,
                    hz: z,
                    hr: hab.rayon,
                    espacement: espacement * e.echelle,
                    debut: 0,
                    n,
                    habitat,
                });
            }
        }
    }
    /// Tire des points au bord de la piste jusqu'à en trouver un praticable, dégagé et visible du pilote.
    fn choisir_domaine(
        &mut self,
        e: &Espece,
        hab: &Habitat,
        bande: Option<[f64; 2]>,
        debut: f64,
        fin: f64,
    ) -> Option<(f64, f64, Habitat)> {
        let (c, g) = (self.c, self.grille);
        let relache = Habitat {
            ny: [max(0.3, hab.ny[0] - 0.08), 1.],
            arbres: [0., 255.],
            ..*hab
        };
        for essai in 0..700 {
            let large = essai >= 450;
            let hb = if large { &relache } else { hab };
            let b = bande.filter(|_| essai < 300).unwrap_or(hab.d);
            let i = (debut + self.alea.tirer() * (fin - debut)).floor() as usize;
            let cote = self.alea.cote();
            let bord = if cote > 0. {
                c.largeur_d[i]
            } else {
                c.largeur_g[i]
            };
            let dist = bord + mix(b[0], b[1], pow(self.alea.tirer(), 1.6));
            let x = c.x[i] - sin(c.cap[i]) * cote * dist;
            let z = c.z[i] + cos(c.cap[i]) * cote * dist;
            let Some(k) = g.case(x, z) else {
                continue;
            };
            let du_bord = g.du_bord(k);
            if du_bord < b[0] || du_bord > b[1] || !g.praticable(hb, Some(k), !large) {
                continue;
            }
            let bons = (0..12)
                .filter(|&q| {
                    let a = f64::from(q) / 12. * TAU;
                    let r = hab.rayon * if q & 1 == 1 { 0.45 } else { 0.85 };
                    g.praticable(hb, g.case(x + cos(a) * r, z + sin(a) * r), false)
                })
                .count();
            if bons < if hab.etroit { 5 } else { 9 } {
                continue;
            }
            let voisin = self.sortie.groupes.iter().any(|v| {
                let ecart = if v.espece.cle == e.cle {
                    hab.espace
                } else {
                    v.hr + hab.rayon + 25.
                };
                hypot2(v.hx - x, v.hz - z) < ecart
            });
            if !voisin && self.visible(i, k, x, z) {
                return Some((x, z, *hb));
            }
        }
        None
    }
    /// Aucun relief ne cache le domaine à un pilote 65 m avant lui.
    fn visible(&self, i: usize, k: usize, x: f64, z: f64) -> bool {
        let c = self.c;
        let derriere = i as i64 - arrondi(65. / c.pas) as i64;
        let j = if c.ouvert {
            derriere.max(0)
        } else {
            derriere.rem_euclid(c.n as i64)
        } as usize;
        let (hauteur, oeil) = (self.grille.sol(k) + 0.55, c.y[j] + 1.25);
        (1..8).all(|p| {
            let u = f64::from(p) / 8.;
            let sol = self.decor.sol.hauteur(mix(c.x[j], x, u), mix(c.z[j], z, u));
            // Un sol non fini ne cache rien.
            !(sol > mix(oeil, hauteur, u))
        })
    }

    fn placer_volants(&mut self, e: &'static Espece, groupes: usize, debut: f64, fin: f64) {
        let c = self.c;
        let secteur = (fin - debut) / groupes as f64;
        for g in 0..groupes {
            let g = g as f64;
            let point = |alea: &mut Alea| {
                let i = ((debut + (g + alea.tirer()) * secteur) / c.pas).floor();
                min(c.n as f64 - 1., i) as usize
            };
            let n = self.effectif(e);
            let phase = self.alea.tirer() * 1000.;
            let sens = self.alea.cote();
            let altitude =
                |alea: &mut Alea| e.altitude[0] + alea.tirer() * (e.altitude[1] - e.altitude[0]);
            let mut f = Volant {
                espece: e,
                phase,
                sens,
                cx: 0.,
                cz: 0.,
                h: 0.,
                v: 14.,
                trajet: Trajet::Traversee {
                    d: 0.,
                    periode: 0.,
                    graine: 0.,
                },
                oiseaux: Vec::new(),
            };
            match e.famille {
                Famille::Plane => {
                    let r = &mut self.alea;
                    let i = point(r);
                    let cote = r.cote();
                    let d = 22. + r.tirer() * 32.;
                    f.cx = c.x[i] - sin(c.cap[i]) * cote * d;
                    f.cz = c.z[i] + cos(c.cap[i]) * cote * d;
                    f.trajet = Trajet::Spirale {
                        ax: 8. + r.tirer() * 14.,
                        az: 8. + r.tirer() * 14.,
                        wx: TAU / (220. + r.tirer() * 160.),
                        wz: TAU / (260. + r.tirer() * 160.),
                    };
                    f.h = altitude(r);
                    let rayon = 16. + r.tirer() * 16.;
                    f.v = 9. + r.tirer() * 3.;
                    for _ in 0..n {
                        f.oiseaux.push(Oiseau {
                            r: rayon * (0.75 + 0.5 * r.tirer()),
                            th: r.tirer() * TAU,
                            dh: (r.tirer() - 0.5) * 20.,
                            echelle: 0.94 + 0.12 * r.tirer(),
                            battement: r.tirer() * 100.,
                            ..Oiseau::default()
                        });
                    }
                }
                Famille::Migrateur => {
                    let (premier, dernier) = if c.raccord.is_some() {
                        (
                            (debut / c.pas).ceil() as usize,
                            min(c.n as f64, (fin / c.pas).ceil()) as usize,
                        )
                    } else {
                        (0, c.n)
                    };
                    let bornes = |t: &[f64]| {
                        (t.get(premier..dernier).unwrap_or(&[]).iter())
                            .fold((f64::INFINITY, f64::NEG_INFINITY), |(a, b), &v| {
                                (min(a, v), max(b, v))
                            })
                    };
                    let ((x0, x1), (z0, z1)) = (bornes(&c.x), bornes(&c.z));
                    let r = &mut self.alea;
                    (f.cx, f.cz) = ((x0 + x1) / 2., (z0 + z1) / 2.);
                    let periode = 170. + r.tirer() * 60.;
                    f.h = altitude(r);
                    f.trajet = Trajet::Traversee {
                        d: hypot2(x1 - x0, z1 - z0) * 0.5 + 500.,
                        periode,
                        graine: (r.tirer() * 1e9).floor(),
                    };
                    for k in 0..n {
                        f.oiseaux.push(Oiseau {
                            rang: k.div_ceil(2) as f64,
                            cote: match k {
                                0 => 0.,
                                k if k & 1 == 1 => 1.,
                                _ => -1.,
                            },
                            echelle: 0.94 + 0.12 * r.tirer(),
                            battement: r.tirer() * 0.3,
                            ..Oiseau::default()
                        });
                    }
                }
                _ => {
                    let marin = e.famille == Famille::Marin;
                    let baie = self.decor.lagon;
                    let ailleurs = |b: &Lagon| {
                        b.s < debut + g * secteur
                            || b.s >= debut + (g + 1.) * secteur
                            || b.mouillage.is_none()
                    };
                    if baie.as_ref().is_some_and(ailleurs) {
                        continue;
                    }
                    let Some((x, z, a, b, psi)) = self.chercher_eau(marin, baie, point) else {
                        continue;
                    };
                    let eau =
                        (self.grille.case(x, z)).map_or(self.grille.eau, |k| self.grille.eau(k));
                    (f.cx, f.cz) = (x, z);
                    let pelican = e.cle == "pelican";
                    f.v = if marin {
                        1.6
                    } else if pelican {
                        10.
                    } else {
                        8.5
                    };
                    let r = &mut self.alea;
                    if !marin {
                        f.h = altitude(r);
                    }
                    let periode = if marin { 48. + r.tirer() * 20. } else { 0. };
                    f.trajet = Trajet::Boucle {
                        a,
                        b,
                        psi,
                        eau,
                        periode,
                    };
                    for k in 0..n {
                        f.oiseaux.push(Oiseau {
                            th: if pelican {
                                -(k as f64) * 8. / max(1., a)
                            } else {
                                r.tirer() * TAU
                            },
                            dh: (r.tirer() - 0.5) * 6.,
                            echelle: 0.94 + 0.12 * r.tirer(),
                            battement: r.tirer() * 100.,
                            ..Oiseau::default()
                        });
                    }
                }
            }
            self.sortie.volants.push(f);
        }
    }
    /// Plan d'eau assez profond pour une boucle entière : centre, demi-axes et orientation.
    fn chercher_eau(
        &mut self,
        marin: bool,
        baie: Option<Lagon>,
        point: impl Fn(&mut Alea) -> usize,
    ) -> Option<(f64, f64, f64, f64, f64)> {
        let (c, g, r) = (self.c, self.grille, &mut self.alea);
        let baignee = |x: f64, z: f64| baie.as_ref().is_none_or(|b| (b.eau)(x, z).is_finite());
        for essai in 0..900 {
            let i = point(r);
            let cote = r.cote();
            let d = if marin {
                55. + r.tirer() * 65.
            } else {
                24. + r.tirer() * 48.
            };
            let (x, z) = if let Some([mx, mz]) = baie.and_then(|b| b.mouillage) {
                let (tour, rayon) = if essai > 0 {
                    (r.tirer() * TAU, r.tirer() * 32.)
                } else {
                    (0., 0.)
                };
                (mx + cos(tour) * rayon, mz + sin(tour) * rayon)
            } else {
                (
                    c.x[i] - sin(c.cap[i]) * cote * d,
                    c.z[i] + cos(c.cap[i]) * cote * d,
                )
            };
            let Some(k) = g.case(x, z) else {
                continue;
            };
            let profondeur = if marin { 12. } else { 0.6 };
            if !baignee(x, z) || g.eau(k) - g.sol(k) < profondeur {
                continue;
            }
            let (a, b) = if marin {
                (22. + r.tirer() * 16., 12. + r.tirer() * 8.)
            } else {
                (14. + r.tirer() * 14., 7. + r.tirer() * 7.)
            };
            let psi = baie.map_or(c.cap[i], |b| b.cap);
            let libre = (0..16).all(|q| {
                let t = f64::from(q) / 16. * TAU;
                let px = x + a * cos(t) * cos(psi) - b * sin(t) * sin(psi);
                let pz = z + a * cos(t) * sin(psi) + b * sin(t) * cos(psi);
                g.case(px, pz).is_some_and(|k| {
                    let fond = g.eau(k) - g.sol(k);
                    f64::from(g.d[k]) >= if marin { 24. } else { 18. }
                        && baignee(px, pz)
                        && if marin {
                            fond > 8.
                        } else {
                            baie.is_none() || fond > 0.15
                        }
                })
            });
            if libre {
                return Some((x, z, a, b, psi));
            }
        }
        None
    }

    /// Âge, sexe, taille, robe et place des bêtes, en tournesol autour du centre de chaque groupe.
    fn naitre(&mut self, graine: u32) {
        let r = &mut self.alea;
        let saison = self.sortie.saison;
        for (index, g) in self.sortie.groupes.iter_mut().enumerate() {
            g.debut = self.sortie.animaux.len();
            let e = g.espece;
            let jeunes = e.jeunes.filter(|j| j.saisons.contains(&saison));
            // Instant du premier retour au pâturage, inutile ici.
            r.tirer();
            for m in 0..g.n {
                let jeune = jeunes.filter(|j| m > 0 && r.chance(j.part));
                let male = e
                    .male
                    .filter(|male| jeune.is_none() && (m == 0 || r.chance(male.part)));
                let mut echelle = mix(e.taille[0], e.taille[1], r.tirer()) * e.echelle;
                if let Some(male) = male {
                    echelle *= male.echelle;
                }
                if let Some(jeune) = jeune {
                    echelle *= jeune.echelle;
                }
                let cornes = match (e.cornes, male) {
                    (Some(_), Some(m)) => usize::from(m.sans_bois_au != Some(saison)),
                    (Some(c), None) if jeune.is_none() && e.cornes_deux_sexes => {
                        1 + usize::from(c.autre_taille().is_some())
                    }
                    (Some(_), None) if jeune.is_none() && e.male.is_none() => 1,
                    _ => 0,
                };
                let robe = robe_de(e, saison, r, male, jeune);
                let numero = self.sortie.animaux.len();
                let (mut x, mut z) = (g.hx, g.hz);
                let m = m as f64;
                for essai in 0..12 {
                    let essai = f64::from(essai);
                    let rayon = min(
                        g.hr * 0.9,
                        g.espacement * 1.15 * (m + 0.5 + essai * 3.).sqrt(),
                    );
                    let th = (m + essai * 0.37) * 2.39996 + r.tirer() * 0.4;
                    let (px, pz) = (g.hx + cos(th) * rayon, g.hz + sin(th) * rayon);
                    let case = self.grille.case(px, pz);
                    if self.grille.praticable(&g.habitat, case, false) {
                        (x, z) = (px, pz);
                        break;
                    }
                }
                let cap = r.tirer() * TAU - PI;
                // Phase du pas, bête couchée et durée de l'activité : la simulation les emploie, pas le fichier.
                for _ in 0..3 {
                    r.tirer();
                }
                self.sortie.animaux.push(Animal {
                    groupe: index,
                    x,
                    z,
                    cap,
                    echelle,
                    cornes,
                    jeune: jeune.is_some(),
                    male: male.is_some(),
                    graine: bruit(graine.wrapping_add((numero as u32).wrapping_mul(7919))),
                    robe,
                });
            }
        }
    }

    /// Pâturages secondaires : au plus un par case de 32 m, près d'un troupeau de même habitat.
    fn paturer(&mut self) {
        const MAILLE: f64 = 32.;
        const VOISINAGE: f64 = 160.;
        let (g, groupes) = (self.grille, &self.sortie.groupes);
        if self.sortie.animaux.is_empty() && self.sortie.volants.is_empty() {
            return;
        }
        let case = |v: f64, maille: f64| (v / maille).floor() as i64;
        let mut proches: HashMap<(i64, i64), Vec<usize>> = HashMap::new();
        for (rang, v) in groupes.iter().enumerate() {
            if v.espece.famille == Famille::Troupeau {
                let (i, j) = (case(v.hx, VOISINAGE), case(v.hz, VOISINAGE));
                for (i, j) in (-1..=1).flat_map(|dz| (-1..=1).map(move |dx| (i + dx, j + dz))) {
                    proches.entry((i, j)).or_default().push(rang);
                }
            }
        }
        let graine_circuit = self.c.graine.unwrap_or(0);
        let mut patures = Vec::new();
        for j in case(g.z0, MAILLE)..=case(g.z0 + f64::from(g.nz) * CASE, MAILLE) {
            let z = (j as f64 + 0.5) * MAILLE;
            let ligne = case(z - g.z0, CASE);
            let Some(ligne) = usize::try_from(ligne).ok().and_then(|l| g.lignes.get(l)) else {
                continue;
            };
            let bord = |i: i32| case(g.x0 + f64::from(i) * CASE, MAILLE);
            for i in bord(ligne.premier)..=bord(ligne.fin) {
                let graine = (i as u32).wrapping_mul(73856093)
                    ^ (j as u32).wrapping_mul(19349663)
                    ^ graine_circuit;
                let x = (i as f64 + 0.28 + 0.44 * bruit(graine)) * MAILLE;
                let Some(k) = g.case(x, z) else {
                    continue;
                };
                let d = f64::from(g.d[k]);
                if !g.libre(k) || d < f64::from(g.bords[k]) + 22. || d > 120. || g.ny[k] == 0 {
                    continue;
                }
                // Une bande d'oiseaux doit pouvoir tourner au-dessus de la case.
                let degage = carre_de(12).all(|(dx, dz)| {
                    g.case(x + dx, z + dz)
                        .is_some_and(|k| g.libre(k) && g.ny[k] != 0)
                });
                let voisins = proches.get(&(case(x, VOISINAGE), case(z, VOISINAGE)));
                let Some(voisins) = voisins.filter(|_| degage) else {
                    continue;
                };
                if bruit(graine.wrapping_add(85)) > 0.52 {
                    continue;
                }
                let mut choix = None;
                let mut distance = 150. * 150.;
                let mut trop_pres = false;
                for &rang in voisins {
                    let v = &groupes[rang];
                    let d = carre(v.hx - x) + carre(v.hz - z);
                    if d < 18. * 18. {
                        trop_pres = true;
                        break;
                    }
                    if d < distance && g.praticable(&v.espece.habitat, Some(k), true) {
                        choix = Some(rang);
                        distance = d;
                    }
                }
                let Some(groupe) = choix.filter(|_| !trop_pres) else {
                    continue;
                };
                let habitat = &groupes[groupe].espece.habitat;
                if !carre_de(8).all(|(dx, dz)| g.praticable(habitat, g.case(x + dx, z + dz), false))
                {
                    continue;
                }
                patures.push(Pature {
                    x,
                    y: g.sol(k) + 1.,
                    z,
                    phase: TAU * bruit(graine.wrapping_add(77)),
                    graine: graine as i32,
                    n: 3 + (bruit(graine.wrapping_add(47)) * 4.).floor() as usize,
                    groupe,
                });
            }
        }
        self.sortie.patures = patures;
    }
}
/// Points d'un carré de demi-côté `r`, tous les quatre mètres.
fn carre_de(r: i32) -> impl Iterator<Item = (f64, f64)> {
    let cote = move || (-r..=r).step_by(4).map(f64::from);
    cote().flat_map(move |dz| cote().map(move |dx| (dx, dz)))
}
/// Bande où le peloton dérange le premier groupe d'une espèce.
fn bande_de(e: &Espece, hab: &Habitat) -> Option<[f64; 2]> {
    if e.fuite <= 0. {
        return None;
    }
    let d0 = if e.famille == Famille::Echassier {
        max(hab.d[0], D_MIN + 10. + hab.rayon)
    } else {
        hab.d[0]
    };
    Some([d0, max(d0 + 25., min(hab.d[1], e.fuite * 1.45))])
}
fn robe_de(
    e: &Espece,
    saison: Saison,
    r: &mut Alea,
    male: Option<Male>,
    jeune: Option<Jeunes>,
) -> Robe {
    let mut choisir = |n: usize| (r.tirer() * n as f64).floor() as usize;
    match e.robes {
        Robes::Pelages(robes) => {
            let robes = e.hiver.filter(|_| saison == Saison::Hiver).unwrap_or(robes);
            let mut robe = robes[choisir(robes.len())];
            if let Some(pelage) = jeune.and_then(|j| j.pelage) {
                robe = pelage;
            }
            if let Some(cou) = male.and_then(|m| m.cou) {
                robe.cou = cou;
            }
            Robe::Pelage(robe)
        }
        Robes::Plumages(robes) => Robe::Plumage(robes[choisir(robes.len())]),
        Robes::Baleine(robe) => {
            choisir(1);
            Robe::Baleine(robe)
        }
    }
}

impl Volant {
    pub(super) fn robe(&self) -> Robe {
        match self.espece.robes {
            Robes::Pelages(r) => Robe::Pelage(r[0]),
            Robes::Plumages(r) => Robe::Plumage(r[0]),
            Robes::Baleine(r) => Robe::Baleine(r),
        }
    }
    /// Place du volant `k` à l'instant `t`, fonction du seul temps. `None` : la baleine est sous l'eau, les oies ont
    /// quitté le ciel.
    pub fn pose(&self, sol: &Sol, eau: f64, k: usize, t: f64) -> Option<Appui> {
        let o = self.oiseaux[k];
        let tt = t + self.phase;
        let rang = k as f64;
        let mut p = Appui {
            x: 0.,
            y: 0.,
            z: 0.,
            cap: 0.,
            tangage: 0.,
            roulis: 0.,
            echelle: o.echelle * self.espece.echelle,
        };
        match self.trajet {
            Trajet::Spirale { ax, az, wx, wz } => {
                let cx = self.cx + ax * sin(wx * tt);
                let cz = self.cz + az * sin(wz * tt + 1.3);
                let th = o.th + self.sens * self.v / o.r * tt;
                (p.x, p.z) = (cx + o.r * cos(th), cz + o.r * sin(th));
                let relief = max(max(sol.hauteur(p.x, p.z), sol.hauteur(cx, cz)), eau);
                p.y = relief + self.h + o.dh + 7. * sin(0.05 * tt + rang);
                p.cap = th + self.sens * PI / 2.;
                p.roulis = self.sens * atan(self.v * self.v / (9.81 * o.r)) * 0.9;
                p.tangage = 0.03 * sin(0.4 * tt + rang);
            }
            Trajet::Boucle {
                a,
                b,
                psi,
                eau,
                periode,
            } => {
                let rayon = ((a * a + b * b) / 2.).sqrt();
                let th = o.th + self.sens * self.v / rayon * tt;
                let (ca, sa, cp, sp) = (cos(th), sin(th), cos(psi), sin(psi));
                let (lx, lz) = (a * ca, b * sa);
                p.x = self.cx + lx * cp - lz * sp;
                p.z = self.cz + lx * sp + lz * cp;
                let vx = (-a * sa * cp - b * ca * sp) * self.sens;
                let vz = (-a * sa * sp + b * ca * cp) * self.sens;
                p.cap = atan2(vz, vx);
                if self.espece.famille == Famille::Marin {
                    // Respire en surface, puis sonde caudale levée.
                    let u = (tt % periode) / periode;
                    if u < 0.14 {
                        p.y = eau - 0.45 + 0.12 * sin(tt * 1.3);
                        p.tangage = 0.02 * sin(tt);
                    } else if u < 0.24 {
                        let s = (u - 0.14) / 0.1;
                        p.tangage = -0.42 * lisse(0., 0.6, s);
                        p.y = eau - 0.45 - 7. * s * s;
                    } else {
                        return None;
                    }
                    return Some(p);
                }
                let q = a * a * sa * sa + b * b * ca * ca;
                let courbure = a * b / (q * q.sqrt());
                let pelican = self.espece.cle == "pelican";
                let (part, houle) = if pelican {
                    (0.2, 0.5 * sin(0.4 * tt))
                } else {
                    (1., 4. * sin(0.3 * tt + rang * 1.7))
                };
                p.y = max(eau, sol.hauteur(p.x, p.z)) + self.h + o.dh * part + houle;
                p.roulis = self.sens * atan(self.v * self.v * courbure / 9.81);
            }
            Trajet::Traversee { d, periode, graine } => {
                let passe = (tt / periode).floor();
                let dist = self.v * (tt - passe * periode) - d;
                if dist > d {
                    return None;
                }
                let tirage = (graine + passe * 131.) as i64 as u32;
                let ang = bruit(tirage) * TAU;
                let decal = (bruit(tirage.wrapping_add(7)) - 0.5) * d * 0.6;
                let (ca, sa) = (cos(ang), sin(ang));
                let lx = self.cx + ca * dist - sa * decal;
                let lz = self.cz + sa * dist + ca * decal;
                let (recul, lateral) = (-o.rang * 4.6, o.cote * o.rang * 3.4);
                p.x = lx + ca * recul - sa * lateral;
                p.z = lz + sa * recul + ca * lateral;
                p.y = max(sol.hauteur(lx, lz), eau)
                    + self.h
                    + o.rang * 0.4
                    + 0.6 * sin(tt * 0.7 + rang);
                p.cap = ang;
                p.roulis = 0.03 * sin(tt * 0.5 + rang);
            }
        }
        Some(p)
    }
}
