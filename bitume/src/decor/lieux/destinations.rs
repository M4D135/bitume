//! Six destinations supplémentaires, traduites de `src/destinations.js` : fjord, Carpates, Écosse, sierra, corail et
//! Andes.
use super::formes::{ARCHE_NATURELLE, GALETS};
use super::{Cadre, Lieux, Lot, Marqueur, Modele, Objet, Outils, ajouter_voilier, cadre};
use crate::circuit::{Echantillon, Maths, Parcours, arrondi, max, min};
use crate::decor::calcul::{PI, Vecteur, dans_couvert, inclinaison, moins, ramener};
use crate::decor::paysages::secteurs::Secteur;
use crate::decor::{Limites, Mobile, Proche, Terrain};
use std::borrow::Cow;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Destination {
    pub id: &'static str,
    pub nom: &'static str,
    pub lieu: &'static str,
    pub theme: &'static str,
    pub graine: u32,
    pub longueur: f64,
}
#[rustfmt::skip]
pub const CATALOGUE: [Destination; 6] = [
    Destination { id: "fjord", nom: "Fjord-d’Argent", lieu: "Norvège · fjord de granit et cascade", theme: "fjord", graine: 223, longueur: 5100. },
    Destination { id: "carpates", nom: "Crêtes-des-Carpates", lieu: "Roumanie · col boisé et citadelle", theme: "carpates", graine: 241, longueur: 5300. },
    Destination { id: "ecosse", nom: "Landes-d’Écosse", lieu: "Highlands · bruyères et loch brumeux", theme: "ecosse", graine: 257, longueur: 4700. },
    Destination { id: "sierra", nom: "Sierra-Cuivrée", lieu: "Canyons ocre · arche et viaduc rouge", theme: "sierra", graine: 271, longueur: 5000. },
    Destination { id: "corail", nom: "Baie-du-Corail", lieu: "Lagon turquoise · atoll et phare blanc", theme: "corail", graine: 283, longueur: 4500. },
    Destination { id: "andes", nom: "Col-des-Andes", lieu: "Cordillère · haute altitude et observatoire", theme: "andes", graine: 293, longueur: 5600. },
];

/// Palette et relief d'une destination.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Theme {
    pub nom: &'static str,
    pub ciel_haut: Vecteur,
    pub ciel_bas: Vecteur,
    pub brume: Vecteur,
    /// Hauteur et azimut du soleil, en degrés.
    pub soleil: [f64; 2],
    pub couleur_soleil: Vecteur,
    pub ambiance: Vecteur,
    pub densite_brume: f64,
    pub vent: f64,
    pub biome: &'static str,
    pub herbe: Vecteur,
    pub herbe_claire: Vecteur,
    pub terre: Vecteur,
    pub roche: Vecteur,
    pub sable: Vecteur,
    pub neige: Vecteur,
    pub relief: f64,
    pub echelle: f64,
    pub essence: Option<&'static str>,
    pub densite: f64,
    pub marge: f64,
    pub eau: Option<f64>,
    pub montagnes: bool,
    pub aride: bool,
    pub pacifique: bool,
}
impl Theme {
    /// Direction du soleil : hauteur au-dessus de l'horizon, azimut depuis −z vers +x.
    pub fn direction_soleil(&self, m: Maths) -> Vecteur {
        let [h, a] = self.soleil.map(|v| v * PI / 180.);
        [m.sin(a) * m.cos(h), m.sin(h), -m.cos(a) * m.cos(h)]
    }
}
#[rustfmt::skip]
pub const THEMES: [Theme; 6] = [
    Theme {
        nom: "fjord", ciel_haut: [0.13, 0.28, 0.48], ciel_bas: [0.58, 0.68, 0.76], brume: [0.54, 0.64, 0.72],
        soleil: [19., 140.], couleur_soleil: [1.22, 1.18, 1.10], ambiance: [0.30, 0.35, 0.42],
        densite_brume: 0.00085, vent: 0.75, biome: "montagne",
        herbe: [0.17, 0.31, 0.16], herbe_claire: [0.25, 0.40, 0.21], terre: [0.26, 0.24, 0.21],
        roche: [0.27, 0.29, 0.32], sable: [0.46, 0.45, 0.42], neige: [0.93, 0.95, 0.98],
        relief: 46., echelle: 480., essence: Some("conifere"), densite: 0.42, marge: 960.,
        eau: Some(-6.), montagnes: true, aride: false, pacifique: false,
    },
    Theme {
        nom: "carpates", ciel_haut: [0.16, 0.34, 0.58], ciel_bas: [0.64, 0.73, 0.80], brume: [0.58, 0.66, 0.72],
        soleil: [18., 48.], couleur_soleil: [1.30, 1.22, 1.04], ambiance: [0.31, 0.35, 0.37],
        densite_brume: 0.00080, vent: 0.55, biome: "montagne",
        herbe: [0.20, 0.35, 0.14], herbe_claire: [0.30, 0.45, 0.18], terre: [0.31, 0.25, 0.17],
        roche: [0.41, 0.39, 0.36], sable: [0.54, 0.50, 0.42], neige: [0.92, 0.94, 0.97],
        relief: 44., echelle: 460., essence: Some("conifere"), densite: 0.56, marge: 920.,
        eau: None, montagnes: true, aride: false, pacifique: false,
    },
    Theme {
        nom: "ecosse", ciel_haut: [0.20, 0.30, 0.44], ciel_bas: [0.62, 0.66, 0.70], brume: [0.58, 0.62, 0.66],
        soleil: [19., 211.], couleur_soleil: [1.16, 1.14, 1.06], ambiance: [0.32, 0.35, 0.39],
        densite_brume: 0.00120, vent: 0.90, biome: "foret",
        herbe: [0.22, 0.32, 0.17], herbe_claire: [0.39, 0.26, 0.34], terre: [0.28, 0.23, 0.18],
        roche: [0.36, 0.36, 0.35], sable: [0.52, 0.48, 0.42], neige: [0.90, 0.92, 0.95],
        relief: 34., echelle: 420., essence: Some("conifere"), densite: 0.26, marge: 880.,
        eau: Some(-4.5), montagnes: false, aride: false, pacifique: false,
    },
    Theme {
        nom: "sierra", ciel_haut: [0.12, 0.32, 0.62], ciel_bas: [0.84, 0.70, 0.52], brume: [0.72, 0.56, 0.40],
        soleil: [20., 285.], couleur_soleil: [1.40, 1.18, 0.86], ambiance: [0.38, 0.33, 0.28],
        densite_brume: 0.00060, vent: 0.65, biome: "desert",
        herbe: [0.54, 0.36, 0.20], herbe_claire: [0.68, 0.48, 0.27], terre: [0.58, 0.31, 0.16],
        roche: [0.52, 0.26, 0.14], sable: [0.78, 0.60, 0.38], neige: [0.92, 0.92, 0.94],
        relief: 38., echelle: 440., essence: None, densite: 0., marge: 1020.,
        eau: None, montagnes: false, aride: true, pacifique: false,
    },
    Theme {
        nom: "corail", ciel_haut: [0.09, 0.44, 0.78], ciel_bas: [0.70, 0.86, 0.93], brume: [0.66, 0.82, 0.89],
        soleil: [20., 125.], couleur_soleil: [1.38, 1.28, 1.04], ambiance: [0.35, 0.41, 0.44],
        densite_brume: 0.00072, vent: 0.70, biome: "cote",
        herbe: [0.18, 0.44, 0.18], herbe_claire: [0.28, 0.54, 0.23], terre: [0.52, 0.46, 0.30],
        roche: [0.56, 0.54, 0.48], sable: [0.88, 0.83, 0.68], neige: [0.95, 0.96, 0.98],
        relief: 22., echelle: 380., essence: Some("pin"), densite: 0.34, marge: 860.,
        eau: Some(-3.5), montagnes: false, aride: false, pacifique: true,
    },
    Theme {
        nom: "andes", ciel_haut: [0.07, 0.24, 0.58], ciel_bas: [0.58, 0.70, 0.84], brume: [0.58, 0.68, 0.80],
        soleil: [18., 317.], couleur_soleil: [1.36, 1.28, 1.14], ambiance: [0.30, 0.35, 0.43],
        densite_brume: 0.00062, vent: 0.85, biome: "montagne",
        herbe: [0.30, 0.36, 0.19], herbe_claire: [0.42, 0.44, 0.24], terre: [0.40, 0.31, 0.22],
        roche: [0.44, 0.39, 0.35], sable: [0.62, 0.54, 0.42], neige: [0.95, 0.96, 0.99],
        relief: 48., echelle: 520., essence: None, densite: 0.08, marge: 1050.,
        eau: None, montagnes: true, aride: false, pacifique: false,
    },
];
/// Palette de ce nom.
pub fn theme(nom: &str) -> Option<&'static Theme> {
    THEMES.iter().find(|t| t.nom == nom)
}

/// Loin de la ligne de départ et des stands.
fn hors_zone_depart(c: &Parcours, s: f64) -> bool {
    let l = c.longueur;
    let s = ramener(s, l);
    if s < 340. || s > l - 340. {
        return false;
    }
    c.stands.as_ref().is_none_or(|stands| {
        let debut = ramener(stands.debut - 90., l);
        let fin = ramener(stands.fin + 90., l);
        !if debut < fin {
            s >= debut && s <= fin
        } else {
            s >= debut || s <= fin
        }
    })
}
struct Site {
    x: f64,
    y: f64,
    z: f64,
    cap: f64,
}
fn trouver_site(c: &Parcours, o: &Outils, fraction: f64, dmin: f64, dmax: f64) -> Option<Site> {
    let m = c.maths;
    let a_cote = |f: &Echantillon, d: f64| {
        let (x, z) = (f.x - m.sin(f.cap) * d, f.z + m.cos(f.cap) * d);
        Site {
            x,
            y: o.terrain.sol(x, z),
            z,
            cap: f.cap,
        }
    };
    for k in 0..28 {
        let avance = f64::from(k * 145);
        let s = match o.secteur {
            Some(secteur) => {
                let s = secteur.position(fraction, avance);
                if !hors_zone_depart(c, s) || dans_couvert(c, s, 45.) {
                    continue;
                }
                s
            }
            None => (c.longueur * fraction + avance) % c.longueur,
        };
        let f = c.echantillon(s);
        let cote = if k % 2 == 1 { 1. } else { -1. };
        let d = dmin + f64::from(k * 37 % 100) / 100. * (dmax - dmin);
        let x = f.x - m.sin(f.cap) * cote * d;
        let z = f.z + m.cos(f.cap) * cote * d;
        if (o.interroger)(x, z, 60.).d >= max(20., dmin * 0.72) {
            return Some(Site {
                x,
                y: o.terrain.sol(x, z),
                z,
                cap: f.cap,
            });
        }
    }
    if o.secteur.is_some() {
        return None;
    }
    Some(a_cote(
        &c.echantillon(c.longueur * fraction % c.longueur),
        dmax,
    ))
}
/// Abscisse et échantillon de la portion la plus droite, sur `demi` mètres de part et d'autre.
fn ligne_droite(
    c: &Parcours,
    secteur: Option<&Secteur>,
    fraction: f64,
    demi: f64,
) -> Option<(f64, Echantillon)> {
    let mut meilleure = None;
    let mut courbure_min = f64::INFINITY;
    for k in 0..36 {
        let avance = f64::from(k * 115);
        let s = match secteur {
            Some(secteur) => secteur.position(fraction, avance),
            None => (c.longueur * fraction + avance) % c.longueur,
        };
        if !hors_zone_depart(c, s) || dans_couvert(c, s, 45.) {
            continue;
        }
        if let Some(courbure) = courbure_autour(c, secteur, s, demi)
            && courbure < courbure_min
        {
            courbure_min = courbure;
            meilleure = Some(s);
        }
    }
    let s = match meilleure {
        Some(s) => s,
        None if secteur.is_some() || demi != 0. => return None,
        None => max(400., min(c.longueur - 400., c.longueur * 0.45)),
    };
    Some((s, c.echantillon(s)))
}
/// Plus forte courbure à moins de `demi` mètres ; `None` si la portion n'est pas libre.
fn courbure_autour(c: &Parcours, secteur: Option<&Secteur>, s: f64, demi: f64) -> Option<f64> {
    let mut courbure = 0.;
    let mut d = -demi;
    while d <= demi {
        let ici = (s + d + c.longueur) % c.longueur;
        if demi != 0.
            && (!hors_zone_depart(c, ici)
                || dans_couvert(c, ici, 12.)
                || secteur.is_some_and(|s| s.decoupage.a(ici).theme != s.theme))
        {
            return None;
        }
        let i = (ici / c.pas).floor() as usize % c.n.max(1);
        courbure = max(courbure, c.courbure.lire(i).abs());
        d += 8.;
    }
    Some(courbure)
}

/// Pont haubané du fjord et la gorge qu'il franchit.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pont {
    pub s: f64,
    pub f: Echantillon,
    pub demi: f64,
    pub tx: f64,
    pub tz: f64,
}
/// Transition adoucie de 1, avant `a`, à 0 après `b`.
fn gorge(a: f64, b: f64, d: f64) -> f64 {
    let t = max(0., min(1., (b - d) / (b - a)));
    t * t * (3. - 2. * t)
}
impl Pont {
    pub fn planifier(c: &Parcours, secteur: Option<&Secteur>) -> Option<Self> {
        const DEMI: f64 = 48.;
        if secteur.map_or(&c.theme, |s| &s.theme) != "fjord" {
            return None;
        }
        let (s, f) = ligne_droite(c, secteur, 0.32, DEMI)?;
        Some(Self {
            s,
            f,
            demi: DEMI,
            tx: c.maths.cos(f.cap),
            tz: c.maths.sin(f.cap),
        })
    }
    /// Altitude `h` du terrain creusée sous le pont.
    pub fn relief(&self, c: &Parcours, x: f64, z: f64, q: Proche, h: f64) -> f64 {
        let (dx, dz) = (x - self.f.x, z - self.f.z);
        let travers = -dx * self.tz + dz * self.tx;
        let long = dx * self.tx + dz * self.tz;
        if long.abs() >= self.demi + 12. || travers.abs() >= 145. {
            return h;
        }
        let autre_route =
            (q.i).is_some_and(|i| c.ecart(self.s, i as f64 * c.pas).abs() > self.demi + 26.);
        let libre = if autre_route {
            1. - gorge(22., 53., q.d)
        } else {
            1.
        };
        let part =
            gorge(15., self.demi + 12., long.abs()) * gorge(84., 145., travers.abs()) * libre;
        h + (min(h, self.f.y - 24.) - h) * part
    }
    fn construire(
        &self,
        c: &Parcours,
        terrain: &dyn Terrain,
        limites: &Limites,
        leger: bool,
    ) -> Lot {
        const BETON: Vecteur = [0.59, 0.63, 0.66];
        const ACIER: Vecteur = [0.74, 0.78, 0.80];
        let (m, f) = (c.maths, &self.f);
        let w = c.largeur / 2.;
        let mut lot = Lot {
            x: f.x,
            z: f.z,
            ..Lot::default()
        };
        // Bord de la chaussée à `ds` mètres du milieu, écarté de `retrait`.
        let rive = |ds: f64, cote: f64, retrait: f64| -> Vecteur {
            let s = (self.s + ds + c.longueur) % c.longueur;
            let p = c.echantillon(s);
            let n = (s / c.pas).floor();
            let t = s / c.pas - n;
            let l = if cote < 0. { limites.g } else { limites.d };
            let lire = |i: usize| l.get(i % c.n.max(1)).copied().unwrap_or(f64::NAN);
            let (a, b) = (lire(n as usize), lire(n as usize + 1));
            let d = a + (b - a) * t + retrait;
            let y = p.y - cote * w * m.tan(p.devers) - 0.02 * (d - w - 1.2);
            [
                p.x - m.sin(p.cap) * cote * d,
                y,
                p.z + m.cos(p.cap) * cote * d,
            ]
        };
        let poutre = |a: Vecteur, b: Vecteur, hauteur: f64, largeur: f64, mat, couleur| {
            let v = moins(b, a);
            let p = std::array::from_fn(|k| (a[k] + b[k]) / 2.);
            let s = [m.norme(v), hauteur, largeur];
            Objet::neuf("box", p, s, inclinaison(m, v), mat, couleur)
        };
        let droit = [0., -f.cap, 0.];
        let mut tetes = [[0.; 3]; 2];
        for (cote, tete) in [-1., 1.].into_iter().zip(&mut tetes) {
            let [x, y, z] = rive(0., cote, 1.9);
            let bas = [(0., 0.), (-2., 0.), (2., 0.), (0., -2.), (0., 2.)]
                .map(|(dx, dz)| terrain.sol(x + dx, z + dz))
                .into_iter()
                .fold(f64::INFINITY, min)
                - 2.;
            let haut = max(y + 33., bas + 34.);
            let pile = |h: f64, s, couleur| Objet::neuf("box", [x, h, z], s, droit, 9., couleur);
            lot.poser(
                pile((bas + haut) / 2., [3.2, haut - bas, 2.4], BETON).solide("pylone-fjord"),
                true,
            );
            lot.poser(
                pile(bas + 1.5, [5.6, 3., 4.6], [0.41, 0.44, 0.47]).solide("fondation-fjord"),
                true,
            );
            *tete = [x, haut - 7., z];
            let haubans: &[f64] = if leger {
                &[-40., -20., 20., 40.]
            } else {
                &[-40., -29., -18., 18., 29., 40.]
            };
            for &ds in haubans {
                let assise = rive(ds, cote, 1.6);
                let ancre = [assise[0], assise[1] + 0.55, assise[2]];
                let distant = ds.abs() >= 29. || leger;
                lot.poser(
                    Objet::neuf(
                        "box",
                        [ancre[0], assise[1] + 0.27, ancre[2]],
                        [1.15, 0.62, 0.9],
                        droit,
                        9.,
                        BETON,
                    ),
                    distant,
                );
                let attache = [x, haut - 1. - max(0., 40. - ds.abs()) * 0.12, z];
                lot.poser(poutre(attache, ancre, 0.17, 0.17, 0., ACIER), distant);
            }
        }
        lot.poser(poutre(tetes[0], tetes[1], 1.3, 1.8, 9., BETON), true);
        // Chaque culée soutient le bout du tablier suivant son dévers et entre dans les deux talus.
        for ds in [-self.demi + 1., self.demi - 1.] {
            let (g, d) = (rive(ds, -1., 3.3), rive(ds, 1., 3.3));
            let haut = min(g[1], d[1]) - 1.15;
            let sol = min(
                min(terrain.sol(g[0], g[2]), terrain.sol(d[0], d[2])),
                terrain.sol((g[0] + d[0]) / 2., (g[2] + d[2]) / 2.),
            );
            let bas = min(haut - 1.6, sol - 1.2);
            let y = (haut + bas) / 2.;
            lot.poser(
                poutre([g[0], y, g[2]], [d[0], y, d[2]], haut - bas, 2.4, 9., BETON)
                    .solide("culee-fjord"),
                true,
            );
            let sous = |p: Vecteur| [p[0], p[1] - 1.42, p[2]];
            lot.poser(
                poutre(sous(g), sous(d), 0.7, 2.4, 9., BETON).solide("appui-fjord"),
                true,
            );
        }
        lot
    }
}

fn marqueur(nom: &'static str, p: Vecteur, rayon: f64, hauteur: f64) -> Marqueur {
    Marqueur {
        nom: Cow::Borrowed(nom),
        genre: "",
        p,
        rayon,
        hauteur,
    }
}
impl Lieux {
    /// Pose la destination du paysage ; `None` hors des six thèmes. `pont` : celui dont la gorge a creusé le terrain.
    pub fn poser_destination(
        &self,
        c: &Parcours,
        outils: &mut Outils,
        pont: Option<&Pont>,
    ) -> Option<Vec<Marqueur>> {
        let nom = outils.secteur.map_or(&c.theme, |s| &s.theme);
        let repere = match theme(nom)?.nom {
            "fjord" => pont.map(|pont| self.fjord(c, outils, pont)),
            "carpates" => carpates(c, outils),
            "ecosse" => ecosse(c, outils),
            "sierra" => self.sierra(c, outils),
            "corail" => corail(c, outils),
            _ => andes(c, outils),
        };
        Some(repere.into_iter().collect())
    }
    /// Pont haubané, puis cascade et son lac.
    fn fjord(&self, c: &Parcours, o: &mut Outils, pont: &Pont) -> Marqueur {
        let f = &pont.f;
        (o.ajouter)(pont.construire(c, o.terrain, &o.limites, o.leger));
        if let Some(s) = trouver_site(c, o, 0.65, 55., 110.) {
            let cascade = Objet::neuf(
                "bitume-lieu-cascade",
                [s.x, s.y + 24., s.z],
                [8.5, 52., 4.2],
                [0.15, -s.cap + 0.2, 0.],
                12.,
                [0.80, 0.92, 0.98],
            );
            let lac = Objet::neuf(
                "bitume-lieu-lac-organique",
                [s.x, s.y + 0.45, s.z],
                [26., 0.9, 21.],
                [0., -s.cap + 0.4, 0.],
                12.,
                [0.10, 0.30, 0.42],
            );
            (o.ajouter)(Lot::repris(
                vec![cascade.emission(0.22), lac],
                usize::MAX,
                s.x,
                s.z,
            ));
        }
        marqueur(
            "Grand Pont du Fjord-d’Argent",
            [f.x, f.y + 12., f.z],
            115.,
            48.,
        )
    }
    /// Arche de grès au-dessus d'une droite et quatre blocs, chacun sur son propre appui.
    fn sierra(&self, c: &Parcours, o: &mut Outils) -> Option<Marqueur> {
        const GRES: Vecteur = [0.56, 0.25, 0.14];
        let (s, _) = ligne_droite(c, o.secteur, 0.45, 0.)?;
        let f: Cadre = cadre(c, arrondi(s / c.pas) as i64);
        let modele = Modele {
            forme: ARCHE_NATURELLE,
            haut: 21.,
            epais: 9.2,
            mat: 23.,
            couleur: GRES,
        };
        let arche = self.arche_route(&f, &o.limites, o.terrain, &modele, None);
        let mut objets = arche.objets;
        if objets.is_empty() {
            return None;
        }
        let sol = arche.sol.unwrap_or_default();
        for rang in 0..4 {
            let i = f64::from(rang);
            let cote = if rang % 2 == 1 { 1. } else { -1. };
            let lateral = cote * (arche.portee / 2. + 3. + i * 0.8);
            let ds = if rang < 2 { 3.5 } else { -5. };
            let mut pierre = Objet {
                mobile: Some(Mobile {
                    genre: "éboulis",
                    masse: 4400. + 850. * i,
                }),
                ..Objet::neuf(
                    GALETS[0],
                    [
                        arche.cx + f.r[0] * lateral + f.t[0] * ds,
                        0.,
                        arche.cz + f.r[2] * lateral + f.t[2] * ds,
                    ],
                    [2.4 + i * 0.27, 1.45 + 0.22 * i, 1.9 + 0.32 * i],
                    [0.06 * i, i * 1.7, -0.08],
                    23.,
                    GRES,
                )
            };
            if self.appuyer_eboulis(&sol, &mut pierre, f.r, cote) {
                objets.push(pierre);
            }
        }
        (o.ajouter)(Lot::repris(objets, usize::MAX, arche.cx, arche.cz));
        Some(marqueur(
            "Grande Arche de la Sierra",
            [arche.cx, arche.sommet - 9., arche.cz],
            105.,
            42.,
        ))
    }
}

/// Donjon, quatre tours à toits coniques et courtines.
fn carpates(c: &Parcours, o: &mut Outils) -> Option<Marqueur> {
    const PIERRE: Vecteur = [0.50, 0.47, 0.42];
    const TOIT: Vecteur = [0.24, 0.18, 0.17];
    let s = trouver_site(c, o, 0.42, 48., 95.)?;
    let mut lot = Lot {
        x: s.x,
        z: s.z,
        ..Lot::default()
    };
    let droit = |forme: &'static str, p, taille, mat, couleur| {
        Objet::neuf(forme, p, taille, [0.; 3], mat, couleur)
    };
    lot.poser(
        droit(
            "cylinder",
            [s.x, s.y + 15., s.z],
            [11., 30., 11.],
            9.,
            PIERRE,
        ),
        true,
    );
    lot.poser(
        droit("cone", [s.x, s.y + 34., s.z], [13., 10., 13.], 1., TOIT),
        true,
    );
    for (dx, dz) in [(-14., -10.), (14., -10.), (-14., 10.), (14., 10.)] {
        let (x, z) = (s.x + dx, s.z + dz);
        let y = o.terrain.sol(x, z);
        lot.poser(
            droit("cylinder", [x, y + 10., z], [5.5, 22., 5.5], 9., PIERRE),
            true,
        );
        lot.poser(droit("cone", [x, y + 24., z], [7.; 3], 1., TOIT), false);
    }
    for (dx, dz, sx, sz) in [
        (0., -10., 28., 2.2),
        (0., 10., 28., 2.2),
        (-14., 0., 2.2, 20.),
        (14., 0., 2.2, 20.),
    ] {
        lot.poser(
            droit(
                "bevel",
                [s.x + dx, s.y + 7., s.z + dz],
                [sx, 15., sz],
                9.,
                PIERRE,
            ),
            true,
        );
    }
    (o.ajouter)(lot);
    Some(marqueur(
        "Citadelle des Carpates",
        [s.x, s.y + 18., s.z],
        110.,
        46.,
    ))
}

/// Château de pierre grise et cercle de neuf menhirs ; rien si l'un des deux n'a pas de place.
fn ecosse(c: &Parcours, o: &mut Outils) -> Option<Marqueur> {
    let m = c.maths;
    let s = trouver_site(c, o, 0.38, 45., 90.)?;
    let cercle = trouver_site(c, o, 0.72, 32., 65.)?;
    let rot = [0., -s.cap, 0.];
    let chateau = vec![
        Objet::neuf(
            "bevel",
            [s.x, s.y + 11., s.z],
            [10., 22., 10.],
            rot,
            9.,
            [0.38, 0.39, 0.40],
        ),
        Objet::neuf(
            "bevel",
            [s.x + 11., s.y + 6., s.z],
            [14., 12., 8.],
            rot,
            9.,
            [0.42, 0.43, 0.44],
        ),
    ];
    let menhirs = (0..9)
        .map(|rang| {
            let i = f64::from(rang);
            let a = i * PI * 2. / 9. + m.sin(i * 3.7) * 0.22;
            let d = 12.5 + m.sin(i * 2.3) * 3.4;
            let (x, z) = (cercle.x + m.cos(a) * d, cercle.z + m.sin(a) * d);
            let y = o.terrain.sol(x, z);
            let penche = m.sin(i * 4.1) * 0.14;
            let tiers = f64::from(rang % 3);
            Objet::neuf(
                "bitume-lieu-rocher-alpin",
                [x, y + 2.4, z],
                [
                    2.1 + f64::from(rang % 2) * 0.6,
                    4.8 + tiers * 1.3,
                    1.7 + tiers * 0.3,
                ],
                [penche, a + i * 0.7, -penche * 0.7],
                23.,
                [0.36, 0.37, 0.38],
            )
        })
        .collect();
    (o.ajouter)(Lot::repris(chateau, usize::MAX, s.x, s.z));
    (o.ajouter)(Lot::repris(menhirs, 4, cercle.x, cercle.z));
    Some(marqueur(
        "Château des Highlands",
        [s.x, s.y + 14., s.z],
        105.,
        42.,
    ))
}

/// Phare sur son îlot et voiliers au mouillage.
fn corail(c: &Parcours, o: &mut Outils) -> Option<Marqueur> {
    const BLANC: Vecteur = [0.94, 0.94, 0.92];
    /// Sable du catalogue FERRO.
    const SABLE: f64 = 24.75;
    let m = c.maths;
    let lagon = o.terrain.lagon().copied().unwrap_or_default();
    let [x, y, z] = match lagon.rive {
        Some(p) => [p.x, p.y, p.z],
        None => {
            let s = trouver_site(c, o, 0.35, 55., 110.)?;
            [s.x, s.y, s.z]
        }
    };
    let pose = |forme: &'static str, h: f64, s, mat, couleur| {
        Objet::neuf(forme, [x, y + h, z], s, [0.; 3], mat, couleur)
    };
    let phare = vec![
        pose(GALETS[0], 1.5, [24., 5., 22.], SABLE, [0.74, 0.68, 0.54]),
        pose("cylinder", 9., [5.2, 12., 5.2], 13.2, BLANC),
        pose("cylinder", 18., [4.5, 8., 4.5], 13.2, [0.84, 0.14, 0.10]),
        pose("cylinder", 25., [3.8, 7., 3.8], 13.2, BLANC),
        pose("cylinder", 30.5, [3.2; 3], 16., [1.0, 0.94, 0.72]).emission(2.2),
        pose("sphere", 32.5, [3.4, 2.2, 3.4], 0., [0.82, 0.14, 0.10]),
    ];
    (o.ajouter)(Lot::repris(phare, 5, x, z));
    if let Some(p) = lagon.mouillage {
        let (tx, tz) = (m.cos(p.cap), m.sin(p.cap));
        let mut voiliers = Vec::new();
        for ecart in [0., 17.] {
            let (vx, vz) = (p.x + ecart * tx, p.z + ecart * tz);
            // La coque entière doit tenir sur l'eau, jusqu'à la proue et aux deux bords.
            let a_flot = [-5., 5.].into_iter().all(|d| {
                [-2., 2.].into_iter().all(|l| {
                    let (px, pz) = (vx + d * tx - l * tz, vz + d * tz + l * tx);
                    o.terrain.niveau_eau_a(px, pz).is_finite()
                })
            });
            if a_flot {
                ajouter_voilier(&mut voiliers, vx, vz, p.y, -p.cap, -p.cap + 0.35);
            }
        }
        if !voiliers.is_empty() {
            (o.ajouter)(Lot::repris(voiliers, usize::MAX, p.x, p.z));
        }
    }
    Some(marqueur(
        "Phare de la Baie-du-Corail",
        [x, y + 18., z],
        110.,
        44.,
    ))
}

/// Observatoire à trois coupoles.
fn andes(c: &Parcours, o: &mut Outils) -> Option<Marqueur> {
    let s = trouver_site(c, o, 0.50, 50., 105.)?;
    let mut lot = Lot {
        x: s.x,
        z: s.z,
        ..Lot::default()
    };
    for (dx, dz, r) in [(0., 0., 9.5), (-18., 8., 6.5), (16., -9., 6.0)] {
        let (x, z) = (s.x + dx, s.z + dz);
        let y = o.terrain.sol(x, z);
        lot.poser(
            Objet::neuf(
                "cylinder",
                [x, y + r * 0.55, z],
                [r * 2., r * 1.1, r * 2.],
                [0.; 3],
                13.2,
                [0.72, 0.75, 0.79],
            ),
            true,
        );
        lot.poser(
            Objet::neuf(
                "sphere",
                [x, y + r * 1.1, z],
                [r * 1.95, r * 1.85, r * 1.95],
                [0.; 3],
                16.,
                [0.94, 0.95, 0.97],
            ),
            true,
        );
        lot.poser(
            Objet::neuf(
                "box",
                [x, y + r * 1.5, z + r * 0.65],
                [r * 0.28, r * 0.9, r * 0.4],
                [0.4, 0., 0.],
                7.,
                [0.08, 0.10, 0.14],
            ),
            false,
        );
    }
    (o.ajouter)(lot);
    Some(marqueur(
        "Observatoire des Andes",
        [s.x, s.y + 12., s.z],
        110.,
        46.,
    ))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn chaque_destination_a_sa_palette() {
        for d in CATALOGUE {
            assert_eq!(theme(d.theme).unwrap().nom, d.theme);
        }
        assert_eq!(theme("foret"), None);
        let [_, y, _] = THEMES[0].direction_soleil(Maths::V8);
        assert!(y > 0.32 && y < 0.33);
    }
}
