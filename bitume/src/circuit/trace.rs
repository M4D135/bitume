//! Tracé en plan, trajectoire et vitesses de référence ; circuits tirés d'une graine ou fournis en points métriques.
//!
//! Le tracé généré est un polygone étoilé dont les sommets s'arrondissent en arcs de cercle. L'ordre des tirages et
//! celui des sommes font partie du résultat.
use super::maths::{Maths, PI, angle, arrondi, borner, lisse, max, min, moyenne_circulaire, signe};
use super::{
    Colonne, Erreur, Genre, LARGEUR, LIMITE, Options, Ouvrage, PAS, Parcours, Zone, erreur, relief,
    stands,
};
use std::collections::HashMap;

pub(super) struct Alea(u32);
impl Alea {
    /// Le produit dépasse 2^53 : son arrondi en f64 précède la réduction sur 32 bits.
    fn nouveau(graine: u32, essai: u32, suite: f64) -> Self {
        Self((f64::from(graine) * 2654435761. + f64::from(essai) * 40503. + suite) as u64 as u32)
    }
    pub(super) fn tirer(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6D2B79F5);
        let mut t = self.0;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        f64::from(t ^ (t >> 14)) / 4294967296.
    }
}

fn polygone(m: Maths, r: &mut Alea, rayon: f64) -> Vec<[f64; 2]> {
    let n = 7. + (r.tirer() * 5.).floor();
    let pas = 2. * PI / n;
    let debut = r.tirer() * 2. * PI;
    let mut points = Vec::with_capacity(n as usize);
    for i in 0..n as usize {
        let a = debut + i as f64 * pas + (r.tirer() - 0.5) * pas * 0.55;
        let mut rr = rayon * (0.58 + r.tirer() * 0.42);
        // Sommet rentré : épingle ou enchaînement serré.
        if r.tirer() < 0.24 {
            rr *= 0.5 + r.tirer() * 0.15;
        }
        points.push([m.cos(a) * rr, m.sin(a) * rr]);
    }
    if r.tirer() < 0.5 {
        points.reverse();
    }
    points
}

struct Segment {
    depart: [f64; 2],
    cap: f64,
    k: f64,
    longueur: f64,
}
struct Coin {
    p: [f64; 2],
    ui: [f64; 2],
    uo: [f64; 2],
    theta: f64,
    r: f64,
    /// Côté qui suit le sommet.
    lv: f64,
}
/// Arrondit chaque sommet. `None` si un côté est trop court pour ses deux tangentes.
fn arrondir(m: Maths, points: &[[f64; 2]], r: &mut Alea) -> Option<Vec<Segment>> {
    let n = points.len();
    let mut coins = Vec::with_capacity(n);
    for i in 0..n {
        let (p0, p1, p2) = (points[(i + n - 1) % n], points[i], points[(i + 1) % n]);
        let (ux, uz) = (p1[0] - p0[0], p1[1] - p0[1]);
        let (vx, vz) = (p2[0] - p1[0], p2[1] - p1[1]);
        let (lu, lv) = (m.hypot(ux, uz), m.hypot(vx, vz));
        let (ui, uo) = ([ux / lu, uz / lu], [vx / lv, vz / lv]);
        let theta = m.atan2(ui[0] * uo[1] - ui[1] * uo[0], ui[0] * uo[0] + ui[1] * uo[1]);
        let ab = theta.abs();
        let mut rayon = if ab > 1.7 {
            24. + r.tirer() * 22.
        } else if ab > 1.05 {
            32. + r.tirer() * 60.
        } else if ab > 0.55 {
            55. + r.tirer() * 110.
        } else {
            120. + r.tirer() * 200.
        };
        if ab > 0.9 && r.tirer() < 0.3 {
            rayon = 24. + r.tirer() * 16.;
        }
        coins.push(Coin {
            p: p1,
            ui,
            uo,
            theta,
            r: rayon,
            lv,
        });
    }
    let tangente = |c: &Coin| c.r * m.tan(c.theta.abs() / 2.);
    // Il reste au moins 24 m de ligne droite entre deux coins.
    for i in 0..n {
        let j = (i + 1) % n;
        let cote = coins[i].lv;
        let somme = tangente(&coins[i]) + tangente(&coins[j]);
        if somme > cote - 24. {
            let f = (cote - 24.) / somme;
            coins[i].r *= f;
            coins[j].r *= f;
        }
        if coins[i].r < 23.9 || coins[j].r < 23.9 {
            return None;
        }
    }
    let bouts: Vec<_> = coins
        .iter()
        .map(|c| {
            let t = tangente(c);
            (
                [c.p[0] - c.ui[0] * t, c.p[1] - c.ui[1] * t],
                [c.p[0] + c.uo[0] * t, c.p[1] + c.uo[1] * t],
            )
        })
        .collect();
    let mut segments = Vec::with_capacity(2 * n);
    for (i, c) in coins.iter().enumerate() {
        let (entree, sortie) = bouts[i];
        let suivante = bouts[(i + 1) % n].0;
        segments.push(Segment {
            depart: entree,
            cap: m.atan2(c.ui[1], c.ui[0]),
            k: signe(c.theta) / c.r,
            longueur: c.r * c.theta.abs(),
        });
        segments.push(Segment {
            depart: sortie,
            cap: m.atan2(c.uo[1], c.uo[0]),
            k: 0.,
            longueur: m.hypot(suivante[0] - sortie[0], suivante[1] - sortie[1]),
        });
    }
    Some(segments)
}

/// Échantillonne tous les 2 m, après une mise à l'échelle qui rend la longueur multiple du pas, adoucit la courbure
/// sur ±16 m et réintègre le tracé en refermant la boucle.
fn echantillonner(m: Maths, segments: &[Segment]) -> (Vec<f64>, Vec<f64>) {
    let brut = segments.iter().fold(0., |l, s| l + s.longueur);
    let n = arrondi(brut / PAS) as usize;
    // Longueur visée infinie : l'original en tire des tableaux vides et rejette le tracé.
    if n == 0 {
        return Default::default();
    }
    let f = n as f64 * PAS / brut;
    let (mut seg, mut debut) = (0, 0.);
    let k: Vec<f64> = (0..n)
        .map(|i| {
            let s = (i as f64 + 0.5) * PAS;
            while seg < segments.len() - 1 && s > (debut + segments[seg].longueur) * f {
                debut += segments[seg].longueur;
                seg += 1;
            }
            segments[seg].k / f
        })
        .collect();
    const F: usize = 8;
    let lissee: Vec<f64> = (0..n)
        .map(|i| (0..=2 * F).fold(0., |s, j| s + k[(i + j + n - F) % n]) / (2 * F + 1) as f64)
        .collect();
    let (mut x, mut z) = (Vec::with_capacity(n), Vec::with_capacity(n));
    let mut a = segments[0].cap;
    let [mut px, mut pz] = segments[0].depart.map(|v| v * f);
    for &c in &lissee {
        x.push(px);
        z.push(pz);
        let am = a + c * PAS / 2.;
        px += m.cos(am) * PAS;
        pz += m.sin(am) * PAS;
        a += c * PAS;
    }
    // L'écart de fermeture se répartit le long du tour.
    let (ex, ez) = (px - x[0], pz - z[0]);
    for i in 0..n {
        x[i] -= ex * i as f64 / n as f64;
        z[i] -= ez * i as f64 / n as f64;
    }
    (x, z)
}

fn caps_et_courbures(m: Maths, x: &[f64], z: &[f64]) -> (Vec<f64>, Vec<f64>) {
    let n = x.len();
    let voisins = |i: usize| ((i + n - 1) % n, (i + 1) % n);
    let cap: Vec<f64> = (0..n)
        .map(|i| {
            let (a, b) = voisins(i);
            m.atan2(z[b] - z[a], x[b] - x[a])
        })
        .collect();
    let courbure = (0..n)
        .map(|i| {
            let (a, b) = voisins(i);
            angle(cap[b] - cap[a]) / (2. * PAS)
        })
        .collect();
    (cap, courbure)
}

/// Rang de départ et nombre d'échantillons de la plus longue droite, sur deux tours.
fn plus_longue_droite(courbure: &[f64]) -> (usize, usize) {
    let n = courbure.len();
    let mut meilleure = (0, 0);
    let mut debut = None;
    for j in 0..2 * n {
        let droit = courbure[j % n].abs() < 1. / 900.;
        if droit && debut.is_none() {
            debut = Some(j);
        }
        if let Some(d) = debut.filter(|_| !droit || j == 2 * n - 1) {
            let l = j - d;
            if l > meilleure.1 && l <= n {
                meilleure = (d % n, l);
            }
            debut = None;
        }
    }
    meilleure
}

/// Deux portions éloignées d'au moins 150 m le long du tour passent-elles à moins de `seuil` mètres ?
fn bras_trop_proches(x: &[f64], z: &[f64], seuil: f64) -> bool {
    let n = x.len();
    const ECART: usize = 75;
    if n < 2 * ECART {
        return false;
    }
    // Puissance de deux au-dessus de 59 et de 60 m, les deux seuils employés.
    const COTE: f64 = 64.;
    let case = |i: usize| {
        (x[i].is_finite() && z[i].is_finite())
            .then(|| ((x[i] / COTE).floor() as i64, (z[i] / COTE).floor() as i64))
    };
    let mut cases: HashMap<(i64, i64), Vec<usize>> = HashMap::new();
    for j in (ECART..n).step_by(2) {
        if let Some(c) = case(j - ECART) {
            cases.entry(c).or_default().push(j - ECART);
        }
        let Some((cx, cz)) = case(j) else {
            continue;
        };
        for a in cx.saturating_sub(1)..=cx.saturating_add(1) {
            for b in cz.saturating_sub(1)..=cz.saturating_add(1) {
                // La borne basse protège la jonction entre la fin et le départ.
                let proches = cases.get(&(a, b)).into_iter().flatten().rev();
                for &p in proches.take_while(|&&p| p + n - ECART >= j) {
                    let (dx, dz) = (x[p] - x[j], z[p] - z[j]);
                    let d2 = dx * dx + dz * dz;
                    if d2 < seuil * seuil && d2.sqrt() < seuil {
                        return true;
                    }
                }
            }
        }
    }
    false
}

fn nombre_virages(courbure: &[f64], seuil: f64) -> usize {
    let mut compte = 0;
    let mut dans = false;
    for k in courbure {
        let v = k.abs() > seuil;
        if v && !dans {
            compte += 1;
        }
        dans = v;
    }
    if dans && courbure[0].abs() > seuil && compte > 1 {
        compte -= 1;
    }
    compte
}

/// Glissières à 20 m, rapprochées à l'intérieur des virages serrés : le repère de la piste n'y vaut plus au-delà.
pub(super) fn limites(courbure: &[f64], largeur: f64) -> (Colonne, Colonne) {
    let n = courbure.len();
    const F: usize = 18;
    let (mut g, mut d) = (Colonne::simple(n), Colonne::simple(n));
    for i in 0..n {
        let (mut lg, mut ld) = (LIMITE, LIMITE);
        for j in 0..=2 * F {
            let k = courbure[(i + j + n - F) % n];
            if k > 1e-6 {
                ld = min(ld, 0.62 / k - 2.);
            } else if k < -1e-6 {
                lg = min(lg, 0.62 / -k - 2.);
            }
        }
        g.ecrire(i, max(largeur / 2. + 3.2, lg));
        d.ecrire(i, max(largeur / 2. + 3.2, ld));
    }
    (g, d)
}

/// Premier des `long` échantillons du tunnel, au milieu de la plus longue portion droite entre 30 et 92 % du tour.
pub fn choisir_tunnel(courbure: &[f64], long: usize) -> Option<usize> {
    let n = courbure.len() as f64;
    let fin = arrondi(0.92 * n) as usize;
    let droit = |i: usize| courbure[i].abs() < 1. / 400.;
    let mut meilleur: Option<(usize, usize)> = None;
    let mut i = arrondi(0.3 * n) as usize;
    while i < fin {
        if !droit(i) {
            i += 1;
            continue;
        }
        let j = (i..fin).find(|&j| !droit(j)).unwrap_or(fin);
        if j - i >= long && meilleur.is_none_or(|(_, l)| j - i > l) {
            meilleur = Some((i, j - i));
        }
        i = j;
    }
    meilleur.map(|(debut, l)| debut + (l - long) / 2)
}

pub(super) fn generer(graine: u32, options: &Options, m: Maths) -> Result<Parcours, Erreur> {
    let theme = options.theme.filter(|t| !t.is_empty()).unwrap_or("foret");
    let vise = options
        .longueur
        .filter(|&l| l != 0. && !l.is_nan())
        .unwrap_or(4500.);
    for essai in 0..400 {
        let mut r = Alea::nouveau(graine, essai, 0.);
        let mut echelle = vise / (2. * PI) * 1.02;
        let mut trace = None;
        for _ in 0..4 {
            let mut rr = Alea::nouveau(graine, essai, 7.);
            let points = polygone(m, &mut rr, echelle);
            trace = arrondir(m, &points, &mut rr);
            let Some(segments) = &trace else {
                break;
            };
            let l = segments.iter().fold(0., |s, g| s + g.longueur);
            if (l / vise - 1.).abs() < 0.03 {
                break;
            }
            echelle *= vise / l;
        }
        let Some(trace) = trace else {
            continue;
        };
        let (x, z) = echantillonner(m, &trace);
        let n = x.len();
        let l = n as f64 * PAS;
        if (l / vise - 1.).abs() > 0.08 {
            continue;
        }
        let (_, courbure) = caps_et_courbures(m, &x, &z);
        if courbure.iter().fold(0., |k, c| max(k, c.abs())) > 1. / 24. {
            continue;
        }
        let (debut, longue) = plus_longue_droite(&courbure);
        let droite = longue as f64 * PAS;
        if droite < 450.
            || nombre_virages(&courbure, 1. / 70.) < 3
            || bras_trop_proches(&x, &z, 60.)
        {
            continue;
        }
        // Le départ est à 35 % de la plus longue droite : son échantillon devient le premier.
        let avant = arrondi(droite * 0.35 / PAS);
        let decalage = (debut + avant as usize) % n;
        let tourner = |t: &[f64]| [&t[decalage..], &t[..decalage]].concat();
        let (x, z) = (tourner(&x), tourner(&z));
        let (cap, courbure) = caps_et_courbures(m, &x, &z);
        let debut_droite = -avant * PAS;
        let fin_droite = debut_droite + droite;
        let plat: Vec<f64> = (0..n)
            .map(|i| {
                let mut s = i as f64 * PAS;
                if s > l / 2. {
                    s -= l;
                }
                1. - lisse(0., 120., max(max(debut_droite - s, s - fin_droite), 0.))
            })
            .collect();
        let (y, pente) = relief::relief(m, l, theme, &mut r, &plat);
        let brut: Vec<f64> = courbure
            .iter()
            .map(|c| borner(c * 1.6, -0.045, 0.045))
            .collect();
        let mut devers = moyenne_circulaire(&brut, 10);
        for (d, p) in devers.iter_mut().zip(&plat) {
            *d *= 1. - p;
        }
        const V: usize = 8;
        let mut vibreur = vec![0; n];
        for i in (0..n).filter(|&i| courbure[i].abs() > 1. / 140.) {
            for j in 0..=2 * V {
                vibreur[(i + j + n - V) % n] = 3;
            }
        }
        let (mut limite_g, mut limite_d) = limites(&courbure, LARGEUR);
        // En montagne, 260 m passent sous la roche ; les limites se resserrent en entonnoir jusqu'aux portails.
        const LONG: usize = 130;
        const ENTONNOIR: usize = 20;
        let mut tunnel = None;
        if theme == "montagne"
            && !options.sans_tunnel
            && let Some(i0) = choisir_tunnel(&courbure, LONG)
        {
            let mur = LARGEUR / 2. + 1.6;
            tunnel = Some(Ouvrage {
                mur,
                hauteur: 6.4,
                ..Ouvrage::nouveau("", i0 as f64 * PAS, (i0 + LONG) as f64 * PAS)
            });
            for j in 0..=LONG + 2 * ENTONNOIR {
                let dehors = ENTONNOIR
                    .saturating_sub(j)
                    .max(j.saturating_sub(ENTONNOIR + LONG)) as f64
                    * PAS;
                let k = (i0 + j + n - ENTONNOIR) % n;
                for limite in [&mut limite_g, &mut limite_d] {
                    let v = min(limite[k], mur + dehors * 0.35);
                    limite.ecrire(k, v);
                }
            }
        }
        let voie = stands::fenetre(debut_droite, fin_droite);
        let mut c = Parcours {
            nom: match options.nom {
                Some(nom) if !nom.is_empty() => nom.to_owned(),
                _ => format!("Circuit {graine}"),
            },
            graine: Some(graine),
            theme: theme.to_owned(),
            essais: essai + 1,
            longueur: l,
            pas: PAS,
            n,
            largeur: LARGEUR,
            limite: LIMITE,
            x: x.into(),
            y: y.into(),
            z: z.into(),
            cap: cap.into(),
            courbure: courbure.into(),
            pente: pente.into(),
            devers: devers.into(),
            limite_g,
            limite_d,
            vibreur,
            ligne_droite: Some(Zone {
                debut: debut_droite,
                fin: fin_droite,
            }),
            secteurs: Some([
                arrondi(l / 3. / PAS) * PAS,
                arrondi(2. * l / 3. / PAS) * PAS,
            ]),
            sans_stands: voie.is_none(),
            stands: voie,
            tunnel,
            ..Parcours::vide(m)
        };
        if options.differer_trajectoire {
            c.preparer_stands();
        } else {
            c.preparer_parcours();
        }
        return Ok(c);
    }
    erreur(format!(
        "BITUME : aucun tracé valide pour la graine {graine}"
    ))
}

/// Trajectoire idéale : bande élastique à plusieurs échelles, bornée à la piste. Chaque passe lit les décalages que
/// la même passe vient d'écrire : l'ordre des plages compte.
pub(super) fn trajectoire(
    m: Maths,
    x: &[f64],
    z: &[f64],
    cap: &[f64],
    largeur: f64,
    ouvert: bool,
) -> Vec<f64> {
    let n = x.len();
    let borne = max(0.2, largeur / 2. - 1.4);
    let r: Vec<[f64; 2]> = cap.iter().map(|&a| [-m.sin(a), m.cos(a)]).collect();
    let mut d = vec![0.; n];
    let relaxer = |d: &mut [f64], i: usize, a: usize, b: usize| {
        let mx = (x[a] + r[a][0] * d[a] + x[b] + r[b][0] * d[b]) / 2.;
        let mz = (z[a] + r[a][1] * d[a] + z[b] + r[b][1] * d[b]) / 2.;
        let cible = (mx - x[i]) * r[i][0] + (mz - z[i]) * r[i][1];
        d[i] = borner(d[i] + 0.55 * (cible - d[i]), -borne, borne);
    };
    for (h, tours) in [(24, 140), (12, 140), (6, 120), (3, 100), (1, 80)] {
        for _ in 0..tours {
            if ouvert {
                for i in 1..n.saturating_sub(1) {
                    relaxer(&mut d, i, i.saturating_sub(h), (i + h).min(n - 1));
                }
            } else if 2 * h <= n {
                (0..h).for_each(|i| relaxer(&mut d, i, i + n - h, i + h));
                (h..n - h).for_each(|i| relaxer(&mut d, i, i - h, i + h));
                (n - h..n).for_each(|i| relaxer(&mut d, i, i - h, i + h - n));
            } else {
                for i in 0..n {
                    // Boucle plus courte que l'échelle : le reste de l'original peut être négatif. Il lit alors une
                    // case indéfinie et la trajectoire devient NaN.
                    let a = (i + n) as isize - h as isize;
                    match usize::try_from(a % n as isize) {
                        Ok(a) => relaxer(&mut d, i, a, (i + h) % n),
                        Err(_) => d[i] = f64::NAN,
                    }
                }
            }
        }
    }
    d
}

// Loi de vitesse de l'IA : adhérence, appui, plafond, freinage, et poussée à fond de la monoplace.
const MU: f64 = 1.55;
const AERO: f64 = 0.00155;
pub const VMAX: f64 = 86.;
const FREIN: f64 = 16.;
fn poussee(u: f64) -> f64 {
    max(0.05, min(12., 15.59 - 0.2592 * u + 0.000899 * u * u))
}
fn vitesse_virage(k: f64) -> f64 {
    let den = k - MU * AERO;
    if den <= 0. {
        VMAX
    } else {
        min(VMAX, (MU * 9.81 / den).sqrt())
    }
}
/// Vitesse d'où l'on atteint `v` après `pas` mètres à l'accélération `a`.
fn depuis(v: f64, a: f64, pas: f64) -> f64 {
    (v * v + 2. * a * pas).sqrt()
}

pub(super) fn vitesses(c: &Parcours) -> Vec<f64> {
    let (m, n) = (c.maths, c.n);
    let (px, pz): (Vec<f64>, Vec<f64>) = (0..n)
        .map(|i| {
            (
                c.x[i] - m.sin(c.cap[i]) * c.ligne[i],
                c.z[i] + m.cos(c.cap[i]) * c.ligne[i],
            )
        })
        .unzip();
    const H: usize = 3;
    let v = (0..n)
        .map(|i| {
            let (a, b) = if c.ouvert {
                (i.saturating_sub(H), (i + H).min(n - 1))
            } else {
                ((i + n - H) % n, (i + H) % n)
            };
            if c.ouvert && (a == i || b == i) {
                return VMAX;
            }
            let (ax, az) = (px[i] - px[a], pz[i] - pz[a]);
            let (bx, bz) = (px[b] - px[i], pz[b] - pz[i]);
            let (a1, a2) = (m.atan2(az, ax), m.atan2(bz, bx));
            let ds = (m.hypot(az, ax) + m.hypot(bz, bx)) / 2.;
            vitesse_virage(angle(a2 - a1).abs() / max(ds, 0.5))
        })
        .collect();
    enveloppes(v, c)
}
/// La vitesse visée ne varie jamais plus vite que la voiture ne freine ou n'accélère. Une route ouverte s'arrête
/// aussi après l'arrivée.
fn enveloppes(mut v: Vec<f64>, c: &Parcours) -> Vec<f64> {
    let (n, pas) = (c.n, c.pas);
    if c.ouvert {
        if c.arrivee.is_finite() && c.arrivee < (n - 1) as f64 * pas {
            let fin = min((n - 1) as f64, (c.arrivee / pas).ceil()) as usize;
            v[n - 1] = 2.;
            for i in (fin..n - 1).rev() {
                v[i] = min(v[i], depuis(v[i + 1], 10., pas));
            }
        }
        for i in (0..n - 1).rev() {
            v[i] = min(v[i], depuis(v[i + 1], FREIN, pas));
        }
        for i in 1..n {
            v[i] = min(v[i], depuis(v[i - 1], poussee(v[i - 1]), pas));
        }
        return v;
    }
    for j in (0..2 * n).rev() {
        let i = j % n;
        v[i] = min(v[i], depuis(v[(i + 1) % n], FREIN, pas));
    }
    for j in 1..=2 * n {
        let (i, p) = (j % n, (j % n + n - 1) % n);
        v[i] = min(v[i], depuis(v[p], poussee(v[p]), pas));
    }
    v
}

#[derive(Clone, Debug, PartialEq)]
pub struct VitessesTroncon {
    pub v: Vec<f64>,
    /// Contrainte des seuls virages qui suivent ; [`VMAX`] là où l'IA ne freine pas.
    pub frein: Vec<f64>,
}
/// Enveloppe prudente de l'IA sur un morceau de route isolé, décrit par ses caps tous les `pas` mètres, avec une
/// vitesse imposée à l'entrée et à la sortie.
pub fn vitesses_troncon(caps: &[f64], pas: f64, entree: f64, sortie: f64) -> VitessesTroncon {
    const H: usize = 3;
    let n = caps.len();
    let mut frein: Vec<f64> = (0..n)
        .map(|i| {
            let (a, b) = (i.saturating_sub(H), (i + H).min(n - 1));
            vitesse_virage(angle(caps[b] - caps[a]).abs() / ((b - a) as f64 * pas))
        })
        .collect();
    let mut v = vec![0.; n];
    if n > 0 {
        frein[n - 1] = min(frein[n - 1], sortie);
        for i in (0..n - 1).rev() {
            frein[i] = min(frein[i], depuis(frein[i + 1], FREIN, pas));
        }
        v[0] = min(frein[0], entree);
        for i in 1..n {
            v[i] = min(frein[i], depuis(v[i - 1], poussee(v[i - 1]), pas));
        }
    }
    VitessesTroncon { v, frein }
}

/// Sommet d'un tracé fourni, en mètres. Largeurs et limites se comptent depuis l'axe, le dévers est en radians.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct PointTrace {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub largeur_g: f64,
    pub largeur_d: f64,
    pub devers: f64,
    pub limite_g: f64,
    pub limite_d: f64,
}
impl PointTrace {
    /// Point plat dont les limites sont les bords.
    pub fn plat(x: f64, z: f64, largeur_g: f64, largeur_d: f64) -> Self {
        Self {
            x,
            z,
            largeur_g,
            largeur_d,
            limite_g: largeur_g,
            limite_d: largeur_d,
            ..Self::default()
        }
    }
    /// Champs dans l'ordre des colonnes de l'original.
    fn champs(&self) -> [f64; 8] {
        [
            self.x,
            self.y,
            self.z,
            self.largeur_g,
            self.largeur_d,
            self.devers,
            self.limite_g,
            self.limite_d,
        ]
    }
}
/// Polyligne fournie à [`creer_depuis_trace`]. Une boucle répète exactement son premier point à la fin.
#[derive(Clone, Debug, Default)]
pub struct Source {
    pub points: Vec<PointTrace>,
    pub nom: Option<String>,
    pub ouvert: bool,
    /// 2 m par défaut.
    pub pas_max: Option<f64>,
    /// Pas constant des points d'une route ouverte, gardés tels quels.
    pub pas_source: Option<f64>,
    pub depart: Option<f64>,
    pub arrivee: Option<f64>,
}

/// Rééchantillonne un tracé métrique fourni. Géométrie seulement : ni largeur unique, ni trajectoire, ni stands.
pub fn creer_depuis_trace(source: Source, m: Maths) -> Result<Parcours, Erreur> {
    let refuser = |message: String| Err(Erreur(format!("BITUME : tracé explicite — {message}")));
    let ouvert = source.ouvert;
    let points = source.points;
    if points.len() < if ouvert { 2 } else { 4 } || points.len() > 250001 {
        return refuser(
            "au moins trois sommets et leur fermeture explicite requis (250 000 segments maximum)"
                .into(),
        );
    }
    let pas_max = source.pas_max.unwrap_or(PAS);
    if !pas_max.is_finite() || pas_max <= 0. {
        return refuser("pasMax doit être strictement positif et fini".into());
    }
    if let Some(nom) = &source.nom
        && nom.trim().is_empty()
    {
        return refuser("nom invalide".into());
    }
    for (i, q) in points.iter().enumerate() {
        if !q.champs().iter().all(|v| v.is_finite()) {
            return refuser(format!(
                "point {i} : coordonnées/profils non finis ou manquants"
            ));
        }
        if q.largeur_g <= 0.
            || q.largeur_d <= 0.
            || q.limite_g < q.largeur_g
            || q.limite_d < q.largeur_d
        {
            return refuser(format!(
                "point {i} : largeurs positives et limites au-delà des bords requises"
            ));
        }
        if q.devers.abs() >= PI / 2. {
            return refuser(format!("point {i} : dévers hors du domaine de la chaussée"));
        }
    }
    let segments = points.len() - 1;
    if !ouvert && points[0] != points[segments] {
        return refuser(
            "boucle non fermée : dernier point et profils différents du premier".into(),
        );
    }
    if let Some(p) = source.pas_source
        && (!ouvert || !p.is_finite() || p <= 0. || p > pas_max || segments < 7)
    {
        return refuser("pas de la grille source invalide".into());
    }
    let mut abscisses = vec![0.; segments + 1];
    for i in 0..segments {
        let (a, b) = (&points[i], &points[i + 1]);
        let ds = m.hypot(b.x - a.x, b.z - a.z);
        if !ds.is_finite() || ds <= 1e-9 {
            return refuser(format!("segment {i} nul, vertical ou non fini"));
        }
        if let Some(p) = source.pas_source
            && (ds - p).abs() > 0.001 * p
        {
            return refuser("point hors de la grille source".into());
        }
        abscisses[i + 1] = match source.pas_source {
            None => abscisses[i] + ds,
            Some(p) => (i + 1) as f64 * p,
        };
        if !abscisses[i + 1].is_finite() || abscisses[i + 1] <= abscisses[i] {
            return refuser("longueur non représentable".into());
        }
    }
    for i in usize::from(ouvert)..segments {
        let a = &points[if ouvert {
            i - 1
        } else {
            (i + segments - 1) % segments
        }];
        let (b, d) = (&points[i], &points[i + 1]);
        let (ux, uz, vx, vz) = (b.x - a.x, b.z - a.z, d.x - b.x, d.z - b.z);
        let (lu, lv) = (m.hypot(ux, uz), m.hypot(vx, vz));
        if m.hypot(ux / lu + vx / lv, uz / lu + vz / lv) < 1e-8 {
            return refuser(format!("demi-tour ponctuel au sommet {i}"));
        }
    }
    let l = abscisses[segments];
    let n = match source.pas_source {
        None => max(8., (l / pas_max).ceil()),
        Some(_) => (segments + 1) as f64,
    };
    if n > 250000. {
        return refuser("résolution supérieure à 250 000 échantillons".into());
    }
    let pas = if ouvert { l / (n - 1.) } else { l / n };
    let n = n as usize;
    let mut c = Parcours {
        nom: source.nom.unwrap_or_else(|| "Tracé explicite".into()),
        genre: Genre::TraceExplicite,
        longueur: l,
        pas,
        n,
        ..Parcours::vide(m)
    };
    if ouvert {
        c.ouvert = true;
        c.depart = source.depart.unwrap_or(0.);
        c.arrivee = source.arrivee.unwrap_or(l);
        if !bornes_valides(&c) {
            return refuser("topologie ouverte : 0 <= depart < arrivee <= longueur requis".into());
        }
    }
    let mut colonnes: [Vec<f64>; 8] = std::array::from_fn(|_| Vec::with_capacity(n));
    let mut segment = 0;
    for i in 0..n {
        let s = if ouvert && i == n - 1 {
            l
        } else {
            i as f64 * pas
        };
        while segment < segments - 1 && s >= abscisses[segment + 1] {
            segment += 1;
        }
        let (a, b) = (points[segment].champs(), points[segment + 1].champs());
        let t = (s - abscisses[segment]) / (abscisses[segment + 1] - abscisses[segment]);
        for (k, colonne) in colonnes.iter_mut().enumerate() {
            colonne.push(a[k] + (b[k] - a[k]) * t);
        }
    }
    let [x, y, z, largeur_g, largeur_d, devers, limite_g, limite_d] = colonnes;
    // Dérivées centrées : périodiques sur une boucle, bornées aux bouts d'une route ouverte.
    let voisins = |i: usize| {
        if ouvert {
            let (a, b) = (i.saturating_sub(1), (i + 1).min(n - 1));
            (a, b, (b - a) as f64 * pas)
        } else {
            ((i + n - 1) % n, (i + 1) % n, 2. * pas)
        }
    };
    let (mut cap, mut pente) = (Vec::with_capacity(n), Vec::with_capacity(n));
    for i in 0..n {
        let (a, b, ds) = voisins(i);
        let (dx, dz) = (x[b] - x[a], z[b] - z[a]);
        if m.hypot(dx, dz) < 1e-9 || (b != i && m.hypot(x[b] - x[i], z[b] - z[i]) < 1e-9) {
            return refuser("tangente dégénérée : diminuer pasMax ou corriger le relevé".into());
        }
        cap.push(m.atan2(dz, dx));
        pente.push((y[b] - y[a]) / ds);
    }
    let courbure: Vec<f64> = (0..n)
        .map(|i| {
            let (a, b, ds) = voisins(i);
            angle(cap[b] - cap[a]) / ds
        })
        .collect();
    c.x = x.into();
    c.y = y.into();
    c.z = z.into();
    c.largeur_g = largeur_g.into();
    c.largeur_d = largeur_d.into();
    c.devers = devers.into();
    c.limite_g = limite_g.into();
    c.limite_d = limite_d.into();
    c.cap = cap.into();
    c.pente = pente.into();
    c.courbure = courbure.into();
    c.source = points;
    c.abscisses_source = abscisses;
    let problemes = valider_trace(&c);
    if !problemes.is_empty() {
        return refuser(problemes.join(" ; "));
    }
    Ok(c)
}
fn bornes_valides(c: &Parcours) -> bool {
    c.depart.is_finite()
        && c.arrivee.is_finite()
        && c.depart >= 0.
        && c.arrivee > c.depart
        && c.arrivee <= c.longueur
}

pub(super) fn valider_trace(c: &Parcours) -> Vec<String> {
    let n = c.n;
    if !(8..=250000).contains(&n)
        || !c.pas.is_finite()
        || c.pas <= 0.
        || !c.longueur.is_finite()
        || c.longueur <= 0.
    {
        return vec!["grille métrique invalide".into()];
    }
    let mut problemes = Vec::new();
    let attendue = if c.ouvert { n - 1 } else { n } as f64 * c.pas;
    if (c.longueur - attendue).abs() > max(1e-9, c.longueur * 1e-12) {
        problemes.push("longueur différente de n × pas".into());
    }
    let champs = [
        &c.x,
        &c.y,
        &c.z,
        &c.cap,
        &c.courbure,
        &c.pente,
        &c.devers,
        &c.largeur_g,
        &c.largeur_d,
        &c.limite_g,
        &c.limite_d,
    ];
    if !champs
        .iter()
        .all(|k| k.len() == n && k.iter().all(|v| v.is_finite()))
    {
        problemes.push("valeurs non finies ou tableaux de mauvaise taille".into());
        return problemes;
    }
    if c.ouvert && !bornes_valides(c) {
        problemes.push("bornes depart/arrivee invalides".into());
    }
    for i in 0..n {
        let j = (i + 1) % n;
        if (j != 0 || !c.ouvert) && c.maths.hypot(c.x[j] - c.x[i], c.z[j] - c.z[i]) < 1e-9 {
            problemes.push("segment échantillonné nul".into());
            break;
        }
        if c.largeur_g[i] <= 0.
            || c.largeur_d[i] <= 0.
            || c.limite_g[i] < c.largeur_g[i]
            || c.limite_d[i] < c.largeur_d[i]
            || c.devers[i].abs() >= PI / 2.
        {
            problemes.push("profil de chaussée invalide".into());
            break;
        }
    }
    problemes
}

/// Contrôle d'un circuit tiré d'une graine.
pub(super) fn valider(c: &Parcours) -> Vec<String> {
    let mut problemes = Vec::new();
    let champs = [
        &c.x,
        &c.y,
        &c.z,
        &c.cap,
        &c.courbure,
        &c.pente,
        &c.devers,
        &c.ligne,
        &c.vitesse,
    ];
    if !champs
        .iter()
        .all(|k| k.len() == c.n && k.iter().all(|v| v.is_finite()))
    {
        problemes.push("valeurs non finies ou tableaux de mauvaise taille".into());
    }
    if c.longueur != c.n as f64 * PAS {
        problemes.push("longueur différente de n × pas".into());
    }
    let dernier = c.n.wrapping_sub(1);
    let fx = c.x.lire(0) - c.x.lire(dernier);
    let fz = c.z.lire(0) - c.z.lire(dernier);
    if (c.maths.hypot(fx, fz) - PAS).abs() > 0.5 {
        problemes.push("boucle mal refermée".into());
    }
    let plus_grand = |k: &Colonne| k.iter().fold(0., |m, v| max(m, v.abs()));
    if plus_grand(&c.courbure) > 1. / 23.5 {
        problemes.push("rayon minimal inférieur à 24 m".into());
    }
    if plus_grand(&c.pente) > 0.07 {
        problemes.push("pente supérieure à 7 %".into());
    }
    if bras_trop_proches(&c.x, &c.z, 59.) {
        problemes.push("deux portions du tracé trop proches".into());
    }
    problemes
}
