//! Champ de hauteur, couleurs du sol et nappes : le relief mesuré, son repli calculé et la mer.
use super::bati::Bati;
use super::donnees::Grille;
use super::maths::*;
use super::objet::{FLOTTANTS, Nappe, Surface};
use super::route::{Place, Route, sur_pont_maconne};
use super::{Marseille, NIVEAU_MER};
use crate::circuit::{NOTRE_DAME, Parcours};
use std::collections::{HashMap, HashSet};

/// Maille du sol et côté d'une tuile (m).
const PAS: f64 = 12.;
const TUILE: f64 = 192.;
const MAILLES: usize = 16;
const COTE: usize = MAILLES + 1;
/// Tuiles de la mer.
const TUILE_MER: f64 = 512.;
const MAILLES_MER: usize = 4;

/// Grille du sol, pour découper les soutènements.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct GrilleHabillage {
    pub x0: f64,
    pub z0: f64,
    pub pas: f64,
    pub alterne: bool,
    pub diagonales_inversees: bool,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Horizon {
    /// Couloir en décor de cinéma, complet sinon.
    #[default]
    Defaut,
    Complet,
    Etendu,
    /// Relief limité à 360 m de la route.
    Couloir,
}
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Reglages {
    /// Matières procédurales du thème en place.
    pub matieres: bool,
    pub organique: bool,
    pub decor_cinema: bool,
    pub neige_volume: bool,
    pub horizon: Horizon,
}

/// Altitude mesurée et part de la mesure, nulle au bord de la grille.
fn mesurer(g: &Grille, x: f64, z: f64) -> Option<(f64, f64)> {
    let x1 = g.x0 + (g.nx - 1) as f64 * g.pas;
    let z1 = g.z0 + (g.nz - 1) as f64 * g.pas;
    if !(x > g.x0 && z > g.z0 && x < x1 && z < z1) {
        return None;
    }
    let (fx, fz) = ((x - g.x0) / g.pas, (z - g.z0) / g.pas);
    let (i, j) = (fx.floor(), fz.floor());
    let y = g.interpoler((i as usize, j as usize), fx - i, fz - j);
    let bord = plus_petit([x - g.x0, x1 - x, z - g.z0, z1 - z]);
    Some((y, lisse(0., 48., bord)))
}
/// Plages des Catalans, du Prophète et du Prado.
fn plage(s: f64) -> f64 {
    borner(
        lisse(1340., 1440., s) * (1. - lisse(1620., 1740., s))
            + lisse(3400., 3520., s) * (1. - lisse(3780., 3900., s))
            + lisse(4860., 5150., s),
        0.,
        1.,
    )
}
/// Butte des Cinq-Avenues, qui relève `h` sans jamais remonter le fond.
fn cinq_avenues(h: f64, x: f64, z: f64, distance: f64) -> f64 {
    if !(x > 350. && x < 1260. && z > -160. && z < 760.) {
        return h;
    }
    let d = hypot2(x - 804., z - 297.);
    let butte = 16. * exp(-(d * d) / 88200.) * lisse(60., 150., distance);
    if butte > 0.05 && butte > h {
        melange(h, butte, lisse(0.05, 1.0, butte))
    } else {
        h
    }
}

/// Champ de hauteur du circuit.
pub(super) struct Champ<'a> {
    pub route: Route<'a>,
    relief: Option<&'a Grille>,
    bati: Option<&'a Bati>,
}
impl<'a> Champ<'a> {
    fn nouveau(c: &'a Parcours, m: &'a Marseille) -> Self {
        Self {
            route: Route::nouvelle(c),
            relief: m.relief.as_ref(),
            bati: m.bati.as_ref(),
        }
    }
    fn mesurer(&self, x: f64, z: f64) -> Option<(f64, f64)> {
        mesurer(self.relief?, x, z)
    }

    /// Altitude du sol, toujours sous la chaussée et creusée sous les ponts.
    fn hauteur(&self, x: f64, z: f64) -> (f64, Place) {
        let c = self.route.c;
        let q = self.route.situer(x, z);
        let Place { d, distance, s, .. } = q;
        let viaduc = c.ponts.first();
        let sous_pont = match viaduc {
            Some(p) if distance < 74. && s >= p.debut - 26. && s <= p.fin + 26. => {
                let long = lisse(p.debut - 24., p.debut + 8., s)
                    * (1. - lisse(p.fin - 8., p.fin + 24., s));
                long * (1. - lisse(24., 74., distance))
            }
            _ => 0.,
        };
        if let Some(v) = &c.stands
            && s >= v.debut - 48.
            && s <= v.fin + 48.
            && d > -34.
            && d < v.d_fond + 36.
        {
            let pente = c.pente.lire(q.indice);
            let pente = if pente.is_nan() { 0. } else { pente };
            return (q.y_route - 1.4 - 36. * pente.abs(), q);
        }
        let (y_mesure, part) = self.mesurer(x, z).unwrap_or((0., 0.));
        let sous_tablier = part > 0.
            && distance < 30.
            && (viaduc.is_some_and(|p| s >= p.debut - 4. && s <= p.fin + 4.)
                || sur_pont_maconne(s));
        if distance <= 28. && !sous_tablier {
            // Bandeau de la chaussée : il peut descendre vers le quai ou la plage, jamais monter.
            let mut h = q.y_route - 0.58 - lisse(10., 28., distance) * 0.65;
            if d > 14. && s < 750. && part < 1. {
                h = melange(h, -3.6, lisse(14., 28., d) * (1. - part));
            }
            if part > 0. && distance > 13. && y_mesure < h {
                h = melange(h, max(y_mesure, -4.4), lisse(13., 28., distance) * part);
            }
            if sous_pont > 0. && part < 1. {
                h = melange(h, -4.4, sous_pont * (1. - part));
            }
            return (h, q);
        }
        let h = if part >= 1. {
            relief_mesure(x, z, &q, y_mesure, sous_tablier)
        } else {
            let calcule = relief_calcule(x, z, &q, sous_pont);
            if part > 0. {
                let mesure = relief_mesure(x, z, &q, y_mesure, sous_tablier);
                melange(calcule, mesure, part)
            } else {
                calcule
            }
        };
        (h, q)
    }

    fn couleur(&self, x: f64, z: f64, y: f64, ny: f64, q: &Place) -> V {
        let Place { s, d, .. } = *q;
        let n1 = fbm(x * 0.008 + 2.3, z * 0.008 - 4.1, 3);
        let derive = (n1 - 0.5) * 12.;
        let mesure = self.relief.is_some();
        let (mut roche, mut sableuse, mut urbain) = (0., 1., 0.);
        if mesure {
            let mer_a = |r: f64| {
                ([[r, 0.], [-r, 0.], [0., r], [0., -r]].iter()).any(
                    |o| matches!(self.mesurer(x + o[0], z + o[1]), Some((h, _)) if h < NIVEAU_MER),
                )
            };
            if mer_a(16.) {
                roche = 1.;
            } else if mer_a(26.) {
                roche = 0.6;
            }
            sableuse = if d > 0. && q.distance < 220. {
                plage(s)
            } else {
                0.
            };
            roche *= (1. - sableuse) * (1. - lisse(10., 22., y));
            if let Some(bati) = self.bati {
                urbain = if bati.occupe(x, z, 9.) {
                    0.9
                } else if bati.occupe(x, z, 20.) {
                    0.5
                } else {
                    0.
                };
            }
        }
        let calcaire = max(
            max(lisse(0.90, 0.62, ny), 0.72 * lisse(48., 125., y)),
            if mesure {
                roche
            } else {
                0.55 * lisse(5., 28., d + derive)
            },
        );
        let vers = |c: V, cible: V, t: f64| std::array::from_fn(|k| melange(c[k], cible[k], t));
        let mut c = [0.15 + n1 * 0.09, 0.22 + n1 * 0.08, 0.08 + n1 * 0.04];
        if calcaire > 0. {
            let cn = fbm(x * 0.011 + 9.2, z * 0.011 + 5.7, 3);
            let clair = if mesure { 0.20 * roche } else { 0. };
            let pierre = [
                0.52 + clair + cn * 0.14,
                0.49 + clair + cn * 0.13,
                0.42 + clair + cn * 0.11,
            ];
            c = vers(c, pierre, calcaire);
        }
        let parc =
            0.65 * lisse(4950., 5300., s) * lisse(0., 4., y) * (1. - lisse(10., 34., d + derive));
        c = vers(
            c,
            [0.10 + n1 * 0.05, 0.24 + n1 * 0.07, 0.07 + n1 * 0.03],
            parc,
        );
        let sable = (1. - lisse(0.6, 5.2, y + (n1 - 0.5))) * lisse(3., 21., d + derive) * sableuse;
        let mouille = (1. - lisse(-1.5, 2.6, y)) * 0.06;
        c = vers(
            c,
            [
                0.54 + n1 * 0.10,
                0.46 + n1 * 0.08,
                0.30 + n1 * 0.05 - mouille,
            ],
            sable,
        );
        if urbain > 0. {
            c = vers(
                c,
                [0.53 + n1 * 0.06, 0.51 + n1 * 0.06, 0.48 + n1 * 0.05],
                urbain,
            );
        }
        c
    }
}

/// Relief mesuré hors du bandeau. Seul le môle du MuCEM est aplani.
fn relief_mesure(x: f64, z: f64, q: &Place, y: f64, sous_tablier: bool) -> f64 {
    let mut h = y;
    if sous_tablier {
        h = if h < 0. {
            min(h, melange(-2.5, h, lisse(8., 30., q.distance)))
        } else {
            min(h, q.y_route - 3.)
        };
    }
    if x > -1052. && x < -956. && z > -107. && z < -11. {
        let part = 1. - lisse(38., 46., max((x + 1004.).abs(), (z + 59.).abs()));
        if part > 0. {
            h = melange(h, 2.4, part);
        }
    }
    h
}

/// Relief calculé, hors de la grille mesurée et dans le fondu de son bord.
fn relief_calcule(x: f64, z: f64, q: &Place, sous_pont: f64) -> f64 {
    let calanque = cretes(x * 0.0018 + 1.4, z * 0.0018 + 2.9, 4);
    if q.d > 0. {
        cote_mer(x, z, q, sous_pont, calanque)
    } else {
        cote_terre(x, z, q, sous_pont, calanque)
    }
}
fn cote_mer(x: f64, z: f64, q: &Place, sous_pont: f64, calanque: f64) -> f64 {
    let Place {
        d,
        distance,
        y_route,
        s,
        ..
    } = *q;
    let sableuse = plage(s);
    let pharo = lisse(780., 920., s) * (1. - lisse(1180., 1320., s));
    let limite = melange(56., 118., max(sableuse * 0.75, pharo));
    let descente = lisse(26., limite, d);
    let h_plage = melange(y_route - 0.9, -4.4, descente) + sin(d * 0.05) * 0.3 * (1. - descente);
    let falaise = melange(y_route - 0.9, -5.0, lisse(26., 72. + pharo * 48., d))
        + (calanque * 7.5 - 2.0) * (1. - lisse(55., 115., d)) * lisse(28., 42., d);
    let mut h = melange(falaise, h_plage, sableuse);
    // Quai net du Vieux-Port.
    if s < 780. {
        let port = melange(y_route - 0.6, -4.0, lisse(16., 36., d));
        h = melange(h, port, 1. - lisse(680., 780., s));
    }
    // Rive nord : quai, ville et buttes du Panier.
    if z < 70. && x > -1120. && x < 190. {
        let part = lisse(-1120., -1040., x)
            * (1. - lisse(90., 190., x))
            * (1. - lisse(20., 70., z))
            * lisse(-620., -520., z);
        if part > 0. {
            let ville = melange(
                2.6,
                melange(5.5, 3.0, lisse(-350., -560., z)),
                lisse(-60., -140., z),
            );
            let butte = |cx: f64, cz: f64, sg: f64| {
                let d2 = (x - cx) * (x - cx) + (z - cz) * (z - cz);
                exp(-d2 / (2. * sg * sg))
            };
            let buttes = (18. * butte(-740., -90., 160.)
                + 26. * butte(-320., -170., 200.)
                + 22. * butte(-150., -470., 220.))
                * lisse(-60., -160., z);
            h = melange(h, ville + buttes, part);
        }
    }
    // Coin est du bassin, sous l'ombrière.
    if x > 30. && x < 175. && z > 40. && z < 360. {
        let part = lisse(30., 55., x)
            * (1. - lisse(140., 175., x))
            * lisse(40., 70., z)
            * (1. - lisse(320., 360., z));
        if part > 0. {
            h = melange(h, 2.6, part);
        }
    }
    // Plateau du palais du Pharo.
    if pharo > 0. {
        let plateau = (y_route - 2.2) - lisse(280., 420., d) * (y_route + 3.5);
        let part = pharo * lisse(16., 80., d);
        if part > 0. && plateau > h {
            h = melange(h, plateau, part);
        }
    }
    // Éperon de La Joute.
    if x > -1000. && x < -700. && z > 20. && z < 320. {
        let joute = hypot2(x + 856., z - 167.);
        let part = (1. - lisse(60., 130., joute)) * lisse(60., 150., distance);
        if part > 0. {
            h = melange(h, 7.5, part);
        }
    }
    h = cinq_avenues(h, x, z, distance);
    if sous_pont > 0. {
        h = melange(h, -4.6, sous_pont);
    }
    h
}
fn cote_terre(x: f64, z: f64, q: &Place, sous_pont: f64, calanque: f64) -> f64 {
    let bosses = (fbm(x * 0.0028 + 3.1, z * 0.0028 - 1.7, 4) - 0.5) * 14.;
    let terre = -q.d;
    let prado = lisse(3050., 3550., z);
    let d_roucas = hypot2(x + 420., z - 2550.);
    let roucas = 52. * exp(-(d_roucas * d_roucas) / (2. * 480. * 480.));
    let [nx, ny, nz] = NOTRE_DAME;
    let d_garde = hypot2(x - nx, z - nz);
    let garde = (ny - 16.) * exp(-(d_garde * d_garde) / (2. * 330. * 330.));
    let monde = melange(
        18. + roucas + garde + calanque * 28. + bosses,
        5. + calanque * 6. + bosses * 0.3,
        prado,
    );
    let mut h = melange(
        q.y_route - 1.1,
        melange(q.y_douce, monde, lisse(28., 360., terre)),
        lisse(28., 88., terre),
    );
    if d_garde < 900. {
        let sommet = 16. + garde + calanque * 8. * (1. - lisse(100., 30., d_garde));
        h = max(h, melange(h, sommet, lisse(34., 120., q.distance)));
    }
    h = cinq_avenues(h, x, z, q.distance);
    if sous_pont > 0. {
        h = melange(h, -4.4, sous_pont);
    }
    h
}

/// Sol de Marseille : ses nappes, celles des îles et la mer.
pub struct Terrain<'a> {
    pub(super) champ: Champ<'a>,
    pub nappes: Vec<Nappe>,
    /// Rang de la nappe de chaque tuile de sol.
    tuiles: HashMap<(i64, i64), usize>,
    /// x et z les plus petits, puis les plus grands.
    pub bornes: [f64; 4],
}
impl<'a> Terrain<'a> {
    pub const GRILLE: GrilleHabillage = GrilleHabillage {
        x0: 0.,
        z0: 0.,
        pas: PAS,
        alterne: true,
        diagonales_inversees: true,
    };

    pub(super) fn nouveau(c: &'a Parcours, m: &'a Marseille, reglages: &Reglages) -> Self {
        let cinema = reglages.decor_cinema;
        let couloir = match reglages.horizon {
            Horizon::Defaut => cinema,
            horizon => horizon == Horizon::Couloir,
        };
        let portee = if couloir { 360. } else { 420. };
        let champ = Champ::nouveau(c, m);
        let (actives, bornes) = activer(c, portee, cinema);
        let mut nappes = Vec::new();
        let mut tuiles = HashMap::new();
        for cle in actives {
            if let Some(nappe) = champ.tuile(cle, reglages) {
                tuiles.insert(cle, nappes.len());
                nappes.push(nappe);
            }
        }
        if !cinema && let Some(frioul) = &m.frioul {
            nappes.extend(frioul.nappes(NIVEAU_MER));
        }
        champ.mer(cinema, &mut nappes);
        Self {
            champ,
            nappes,
            tuiles,
            bornes,
        }
    }

    /// Altitude calculée du sol.
    pub fn sol(&self, x: f64, z: f64) -> f64 {
        self.champ.hauteur(x, z).0
    }
    /// Altitude du sol dessiné, ou calculée hors des tuiles émises.
    pub fn sol_rendu(&self, x: f64, z: f64) -> f64 {
        let (tx, tz) = ((x / TUILE).floor(), (z / TUILE).floor());
        let Some(&rang) = self.tuiles.get(&(tx as i64, tz as i64)) else {
            return self.sol(x, z);
        };
        let sommets = &self.nappes[rang].sommets;
        let (gx, gz) = ((x - tx * TUILE) / PAS, (z - tz * TUILE) / PAS);
        let (i, j) = (gx.floor(), gz.floor());
        let (u, v) = (gx - i, gz - j);
        let (i, j) = (i as usize, j as usize);
        let y = |i: usize, j: usize| {
            (sommets.get((j * COTE + i) * FLOTTANTS + 1)).map_or(f64::NAN, |&y| f64::from(y))
        };
        let (a, b, d, e) = (y(i, j), y(i + 1, j), y(i, j + 1), y(i + 1, j + 1));
        if (i + j) & 1 == 1 {
            if u >= v {
                a + (b - a) * u + (e - b) * v
            } else {
                a + (e - d) * u + (d - a) * v
            }
        } else if u + v <= 1. {
            a + (b - a) * u + (d - a) * v
        } else {
            e + (d - e) * (1. - u) + (b - e) * (1. - v)
        }
    }
}

/// Tuiles à bâtir, dans l'ordre où l'original les demande, et bornes du sol.
fn activer(c: &Parcours, portee: f64, cinema: bool) -> (Vec<(i64, i64)>, [f64; 4]) {
    let mut vues = HashSet::new();
    let mut actives = Vec::new();
    let mut carre = |nx: std::ops::RangeInclusive<i64>, nz: std::ops::RangeInclusive<i64>| {
        for x in nx {
            for z in nz.clone() {
                if vues.insert((x, z)) {
                    actives.push((x, z));
                }
            }
        }
    };
    let tuile = |v: f64| (v / TUILE).floor() as i64;
    let rayon = (portee / TUILE).ceil() as i64;
    let [mut x0, mut z0, mut x1, mut z1] = [
        f64::INFINITY,
        f64::INFINITY,
        f64::NEG_INFINITY,
        f64::NEG_INFINITY,
    ];
    for i in 0..c.n {
        let (x, z) = (c.x[i], c.z[i]);
        (x0, z0, x1, z1) = (min(x0, x), min(z0, z), max(x1, x), max(z1, z));
        if i % 4 == 0 || i == c.n - 1 {
            let (tx, tz) = (tuile(x), tuile(z));
            carre(tx - rayon..=tx + rayon, tz - rayon..=tz + rayon);
        }
    }
    // Colline de Notre-Dame de la Garde et versant entre le Vieux-Port et la Corniche.
    if !cinema {
        carre(tuile(-1500.)..=tuile(450.), tuile(350.)..=tuile(2550.));
    }
    let (gx, gz) = (tuile(NOTRE_DAME[0]), tuile(NOTRE_DAME[2]));
    let r = if cinema { 2 } else { 3 };
    carre(gx - r..=gx + r, gz - r..=gz + r);
    // Rive nord du Vieux-Port, puis Cinq-Avenues.
    carre(-6..=0, -4..=-2);
    carre(3..=5, 0..=2);
    let bornes = [
        min(x0 - portee, -2600.),
        min(z0 - portee, -300.),
        max(x1 + portee, 700.),
        max(z1 + portee, 4500.),
    ];
    (actives, bornes)
}

impl Champ<'_> {
    /// Tuile du sol ; rien si elle est entièrement sous la mer.
    fn tuile(&self, (nx, nz): (i64, i64), reglages: &Reglages) -> Option<Nappe> {
        let (x0, z0) = (nx as f64 * TUILE, nz as f64 * TUILE);
        let mut places = Vec::with_capacity(COTE * COTE);
        let mut hauteurs = Vec::with_capacity(COTE * COTE);
        let (mut bas, mut haut) = (f64::INFINITY, f64::NEG_INFINITY);
        for k in 0..COTE {
            for j in 0..COTE {
                let (y, q) = self.hauteur(x0 + j as f64 * PAS, z0 + k as f64 * PAS);
                hauteurs.push(y as f32);
                places.push(q);
                bas = if y < bas { y } else { bas };
                haut = if y > haut { y } else { haut };
            }
        }
        if haut < NIVEAU_MER - 1.8 {
            return None;
        }
        let h = |i: usize| f64::from(hauteurs[i]);
        let ombrer = reglages.organique && (reglages.decor_cinema || reglages.neige_volume);
        let matiere = if reglages.matieres { 25.125 } else { 25. };
        let mut sommets = Vec::with_capacity(COTE * COTE * FLOTTANTS);
        for k in 0..COTE {
            for j in 0..COTE {
                let i = k * COTE + j;
                let (x, z, y) = (x0 + j as f64 * PAS, z0 + k as f64 * PAS, h(i));
                // Le voisin d'une autre tuile garde sa double précision, celui de la tuile est déjà arrondi.
                let voisin = |dedans: bool, i: usize, dx: f64, dz: f64| {
                    if dedans {
                        h(i)
                    } else {
                        self.hauteur(x + dx, z + dz).0
                    }
                };
                let gauche = voisin(j > 0, i.wrapping_sub(1), -PAS, 0.);
                let droite = voisin(j < COTE - 1, i + 1, PAS, 0.);
                let avant = voisin(k > 0, i.wrapping_sub(COTE), 0., -PAS);
                let arriere = voisin(k < COTE - 1, i + COTE, 0., PAS);
                let n = [gauche - droite, 2. * PAS, avant - arriere];
                let l = hypot3(n[0], n[1], n[2]);
                let n = n.map(|v| v / l);
                let c = self.couleur(x, z, y, n[1], &places[i]);
                let ombre = if ombrer && y > 0. {
                    self.ombre(x, z, y, n[1])
                } else {
                    0.
                };
                let sommet = [
                    x,
                    y,
                    z,
                    n[0],
                    n[1],
                    n[2],
                    0.,
                    0.,
                    0.,
                    matiere,
                    c[0] * (1. - 0.25 * ombre),
                    c[1] * (1. - 0.21 * ombre),
                    c[2] * (1. - 0.12 * ombre),
                ];
                sommets.extend(sommet.map(|v| v as f32));
            }
        }
        let mut indices = Vec::with_capacity(MAILLES * MAILLES * 6);
        let mut herbe = Vec::new();
        let plat = |v: usize| f64::from(sommets[v * FLOTTANTS + 4]) >= 0.78;
        for k in 0..MAILLES {
            for j in 0..MAILLES {
                let v00 = k * COTE + j;
                let [a, b, c, d] = [v00, v00 + COTE, v00 + 1, v00 + COTE + 1].map(|v| v as u32);
                let premier = indices.len() as u32;
                indices.extend(if (k + j) & 1 == 1 {
                    [a, d, c, a, b, d]
                } else {
                    [a, b, c, b, d, c]
                });
                if h(v00) > 2.2 && plat(v00) && plat(v00 + 1) {
                    herbe.extend([premier, premier + 3]);
                }
            }
        }
        Some(Nappe {
            sommets,
            indices,
            centre: [
                (x0 + (x0 + TUILE)) * 0.5,
                (bas + haut) * 0.5,
                (z0 + (z0 + TUILE)) * 0.5,
            ],
            rayon: hypot3(TUILE, haut - bas, TUILE) * 0.5,
            herbe,
            surface: Surface::Terrain,
        })
    }
    /// Ombre du relief vers le soleil, sondée à quatre distances.
    fn ombre(&self, x: f64, z: f64, y: f64, ny: f64) -> f64 {
        const SOLEIL: V = [-0.48, 0.73, 0.43];
        let biais = 4.5 + 14. * (1. - ny);
        [78., 155., 260., 390.].iter().fold(0., |ombre, dist| {
            let (sol, _) = self.hauteur(x + SOLEIL[0] * dist, z + SOLEIL[2] * dist);
            let dh = sol - (y + biais + SOLEIL[1] * dist);
            if dh > 0. {
                max(ombre, min(1., dh / (0.30 * dist + 15.)))
            } else {
                ombre
            }
        })
    }

    /// Mer jusqu'aux îles : turquoise près des plages, bleue au large.
    fn mer(&self, cinema: bool, nappes: &mut Vec<Nappe>) {
        const COTE: usize = MAILLES_MER + 1;
        let pas = TUILE_MER / MAILLES_MER as f64;
        for tx in -15..2 {
            for tz in -3..11 {
                let (x0, z0) = (f64::from(tx) * TUILE_MER, f64::from(tz) * TUILE_MER);
                let (cx, cz) = (x0 + TUILE_MER * 0.5, z0 + TUILE_MER * 0.5);
                let q = self.route.situer(cx, cz);
                if q.d < -380. && cz > 520. || cinema && q.distance > 680. {
                    continue;
                }
                let mut sommets = Vec::with_capacity(COTE * COTE * FLOTTANTS);
                for k in 0..COTE {
                    for j in 0..COTE {
                        let (x, z) = (x0 + j as f64 * pas, z0 + k as f64 * pas);
                        let large = lisse(25., 480., max(0., self.route.situer(x, z).d));
                        let sommet = [
                            x,
                            NIVEAU_MER,
                            z,
                            0.,
                            1.,
                            0.,
                            x / 1600.,
                            z / 1600.,
                            0.,
                            12.,
                            melange(0.012, 0.008, large),
                            melange(0.26, 0.11, large),
                            melange(0.45, 0.30, large),
                        ];
                        sommets.extend(sommet.map(|v| v as f32));
                    }
                }
                let mut indices = Vec::with_capacity(MAILLES_MER * MAILLES_MER * 6);
                for k in 0..MAILLES_MER {
                    for j in 0..MAILLES_MER {
                        let v00 = (k * COTE + j) as u32;
                        let v10 = v00 + COTE as u32;
                        indices.extend([v00, v10, v00 + 1, v10, v10 + 1, v00 + 1]);
                    }
                }
                nappes.push(Nappe {
                    sommets,
                    indices,
                    centre: [cx, NIVEAU_MER, cz],
                    rayon: hypot3(TUILE_MER, 4., TUILE_MER) * 0.5,
                    herbe: Vec::new(),
                    surface: Surface::Eau,
                });
            }
        }
    }
}
