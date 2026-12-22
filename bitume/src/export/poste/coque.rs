//! Coque du poste : peintures découpées dans la même peau, normales communes aux raccords.
use super::{Peau, ouvrir};
use crate::export::outils::*;
use std::collections::HashMap;

const ROUGE: V = [0.62, 0.035, 0.018];
const BLANC: V = [0.42, 0.40, 0.37];
const NOIR: V = [0.009, 0.008, 0.007];
const METAL: V = [0.55, 0.52, 0.47];
const VERNIS: V = [0.018, 0.016, 0.014];

const ARCHE_G: [[f64; 2]; 10] = [
    [0., 0.605],
    [0.079, 0.594],
    [0.121, 0.577],
    [0.151578393, 0.563059252],
    [0.170499585, 0.554569481],
    [0.189408542, 0.544196623],
    [0.208306883, 0.532885204],
    [0.227189788, 0.519694381],
    [0.235, 0.51],
    [0.256, 0.533],
];
const ARCHE_D: [[f64; 2]; 10] = [
    [0., 0.605],
    [0.079, 0.594],
    [0.121, 0.577],
    [0.146831575, 0.559285699],
    [0.165747978, 0.549382567],
    [0.184654485, 0.538540336],
    [0.203548407, 0.526289007],
    [0.217712444, 0.516868593],
    [0.235, 0.51],
    [0.256, 0.533],
];
const CAPOT_G: [[f64; 2]; 10] = [
    [0., 0.633278330],
    [0.017081631, 0.633278330],
    [0.045549462, 0.631006397],
    [0.074011570, 0.625327244],
    [0.102458353, 0.612836511],
    [0.130890017, 0.598080771],
    [0.159300954, 0.579928828],
    [0.204749267, 0.558386239],
    [0.255823357, 0.528929478],
    [0.256, 0.52880],
];
const CAPOT_D: [[f64; 2]; 10] = [
    [0., 0.633278330],
    [0.011387754, 0.633278330],
    [0.039855100, 0.629870489],
    [0.068317208, 0.624191529],
    [0.096762925, 0.610565972],
    [0.125190617, 0.593541857],
    [0.153595941, 0.573124399],
    [0.193361142, 0.553852732],
    [0.238760341, 0.526664653],
    [0.256, 0.51634],
];
const BORD_G: [[f64; 2]; 5] = [
    [-0.20, 0.542],
    [0.15, 0.542],
    [0.463500161, 0.540942828],
    [0.641586773, 0.538235092],
    [0.89, 0.52880],
];
const BORD_D: [[f64; 2]; 5] = [
    [-0.20, 0.542],
    [0.15, 0.5405],
    [0.555785667, 0.531893628],
    [0.741598780, 0.524092610],
    [0.89, 0.51634],
];
const SECTIONS: [f64; 5] = [0.64, 0.89, 0.90, 1.3, 1.9];
const LARGEURS: [f64; 5] = [0.256, 0.256, 0.256, 0.20, 0.12];
const HAUTEURS: [f64; 5] = [0.605, 0.633278330, 0.63172, 0.57, 0.35];

/// Hermite monotone : les cotes sont interpolées sans dépasser les sections.
fn profil(points: &[[f64; 2]], z: f64) -> f64 {
    let n = points.len();
    let d = |i: usize| (points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]);
    let m = |i: usize| {
        if i == 0 {
            0.
        } else if i == n - 1 {
            d(n - 2)
        } else if d(i - 1) * d(i) <= 0. {
            0.
        } else {
            2. / (1. / d(i - 1) + 1. / d(i))
        }
    };
    let mut i = 0;
    while i < n - 2 && z > points[i + 1][0] {
        i += 1;
    }
    let h = points[i + 1][0] - points[i][0];
    let t = (z - points[i][0]) / h;
    let t2 = t * t;
    let t3 = t2 * t;
    (2. * t3 - 3. * t2 + 1.) * points[i][1]
        + (t3 - 2. * t2 + t) * h * m(i)
        + (-2. * t3 + 3. * t2) * points[i + 1][1]
        + (t3 - t2) * h * m(i + 1)
}
fn selon<T>(cote: f64, gauche: T, droite: T) -> T {
    if cote < 0. { gauche } else { droite }
}
fn rail(x: f64, z: f64, cote: f64) -> V {
    let t = max(0., min(1., (z - 0.235) / 0.021));
    let ecart = profil(selon(cote, &BORD_G, &BORD_D), x) - 0.533;
    let y = profil(selon(cote, &ARCHE_G, &ARCHE_D), z) + ecart * t * t * (3. - 2. * t);
    [x, y, cote * z]
}
fn intervalle(x: f64) -> (usize, f64) {
    let mut i = 0;
    while i < SECTIONS.len() - 2 && x > SECTIONS[i + 1] {
        i += 1;
    }
    (i, (x - SECTIONS[i]) / (SECTIONS[i + 1] - SECTIONS[i]))
}
fn demi_largeur(x: f64) -> f64 {
    let (i, t) = intervalle(x);
    LARGEURS[i] + (LARGEURS[i + 1] - LARGEURS[i]) * t
}
fn point(x: f64, q: f64, cote: f64) -> V {
    let (i, t) = intervalle(x);
    let y = |j: usize| {
        if j == 0 {
            rail(0.64, q * 0.256, cote)[1]
        } else {
            let capot = profil(selon(cote, &CAPOT_G, &CAPOT_D), q * 0.256);
            HAUTEURS[j] + (capot - 0.633278330) * LARGEURS[j] / 0.256
        }
    };
    let (a, b) = (y(i), y(i + 1));
    [x, a + (b - a) * t, cote * q * demi_largeur(x)]
}
fn limite_blanche(x: f64) -> f64 {
    const A: [f64; 5] = [0.52, 0.75, 0.75, 0.73, 0.60];
    let (i, t) = intervalle(x);
    A[i] + (A[i + 1] - A[i]) * t
}
/// Point de la tôle au droit de (x, z) avant triangulation.
fn sur_capot(x: f64, z: f64) -> V {
    point(x, min(1., z.abs() / demi_largeur(x)), selon(z, -1., 1.))
}
/// Hauteur de la tôle peinte en (x, z) : le pied du saute-vent s’y assied.
pub(crate) fn dessus(x: f64, z: f64) -> f64 {
    sur_capot(x, z)[1]
}
fn normale_surface(f: impl Fn(f64, f64) -> V, x: f64, z: f64) -> V {
    let a = sous(f(x + 0.00001, z), f(x - 0.00001, z));
    let b = sous(f(x, z + 0.00001), f(x, z - 0.00001));
    let n = unite(croix(b, a));
    if n[1] < 0. { fois(n, -1.) } else { n }
}
/// Normale prise sur une corde de cinq centimètres, comme une tôle formée d’une seule pièce.
fn normale_tole([x, y, z]: V) -> Option<V> {
    const CORDE: f64 = 0.026;
    if !(0.6401..=1.8999).contains(&x) {
        return None;
    }
    let l = demi_largeur(x);
    if z.abs() > l - 0.004 || (sur_capot(x, z)[1] - y).abs() > 0.0002 {
        return None;
    }
    let h = min(CORDE, l - z.abs());
    let m = min(min(CORDE, x - 0.64), 1.9 - x) + 0.0005;
    let mut a = [0.; 3];
    for k in [0.34, 0.67, 1.] {
        let corde = sous(sur_capot(x, z + h * k), sur_capot(x, z - h * k));
        a = plus(a, fois(corde, 1. / k));
    }
    let n = unite(croix(a, sous(sur_capot(x + m, z), sur_capot(x - m, z))));
    Some(if n[1] < 0. { fois(n, -1.) } else { n })
}

type Cle = [i64; 3];
/// Bord libre d’une plaque : ses clés, ses deux bouts et son côté.
type Arete = ([Cle; 2], Sommet, Sommet, f64);
fn cle(p: V) -> Cle {
    cle_sommet(p, 1e9)
}
/// Sommet de la peau : place longitudinale, part de la demi-largeur, point.
#[derive(Clone, Copy)]
struct Sommet {
    x: f64,
    q: f64,
    p: V,
}
fn en_creux(v: Sommet, cote: f64) -> V {
    let n = normale_surface(|x, z| point(x, z / 0.256, cote), v.x, v.q * 0.256);
    sous(v.p, fois(n, 0.001))
}
/// Découpe d’un polygone ; les nouvelles arêtes sont communes aux deux parts.
fn decouper(poly: &[Sommet], distance: impl Fn(&Sommet) -> f64, garder: f64) -> Vec<Sommet> {
    let mut sortie = Vec::new();
    for (k, a) in poly.iter().enumerate() {
        let b = &poly[(k + 1) % poly.len()];
        let (da, db) = (distance(a) * garder, distance(b) * garder);
        if da >= -1e-12 {
            sortie.push(*a);
        }
        if (da < -1e-12 && db > 1e-12) || (da > 1e-12 && db < -1e-12) {
            let t = da / (da - db);
            sortie.push(Sommet {
                x: a.x + (b.x - a.x) * t,
                q: a.q + (b.q - a.q) * t,
                p: melange(a.p, b.p, t),
            });
        }
    }
    sortie
}

/// Rangs des pièces, dans leur ordre de création.
#[derive(Clone, Copy)]
struct Rangs {
    rouge: usize,
    blancs: [usize; 2],
    flancs: [usize; 2],
    interieur: usize,
    retour: usize,
    jonc: usize,
    plaque: usize,
    rivets: usize,
    vis: usize,
    fonds: usize,
    contacts: usize,
    joints: usize,
    patines: [[usize; 4]; 2],
}
struct Facette {
    piece: usize,
    v: Face,
    n: V,
    un: V,
    groupe: usize,
}
struct Atelier {
    r: Rangs,
    facettes: Vec<Facette>,
    noms: HashMap<String, usize>,
    /// Facettes voisines d’un sommet dans un groupe de lissage.
    voisins: HashMap<(usize, Cle), Vec<usize>>,
    /// Arêtes libres de la plaque, dans l’ordre d’apparition.
    bord_plaque: Vec<Option<Arete>>,
}
impl Atelier {
    fn face(&mut self, piece: usize, [a, mut b, mut c]: Face, normale: V, groupe: &str) {
        let mut n = croix(sous(b, a), sous(c, a));
        if longueur(n) <= 1e-14 {
            return;
        }
        if scal(n, normale) < 0. {
            (b, c) = (c, b);
            n = fois(n, -1.);
        }
        let suivant = self.noms.len();
        let groupe = *self.noms.entry(groupe.to_owned()).or_insert(suivant);
        let v = [a, b, c];
        for p in v {
            let rang = self.facettes.len();
            self.voisins.entry((groupe, cle(p))).or_default().push(rang);
        }
        self.facettes.push(Facette {
            piece,
            v,
            n,
            un: unite(n),
            groupe,
        });
    }
    fn quad(&mut self, piece: usize, [a, b, c, d]: [V; 4], n: V, groupe: &str) {
        self.face(piece, [a, b, c], n, groupe);
        self.face(piece, [a, c, d], n, groupe);
    }
    fn peindre(&mut self, poly: &[Sommet], cote: f64) {
        let limite = |v: &Sommet| v.q - limite_blanche(v.x);
        let fin = |v: &Sommet| v.q - 1.;
        let zones = [
            (false, decouper(poly, limite, -1.)),
            (true, decouper(&decouper(poly, limite, 1.), fin, -1.)),
            (false, decouper(poly, fin, 1.)),
        ];
        for (blanche, zone) in zones {
            for i in 1..zone.len().saturating_sub(1) {
                let (a, b, c) = (zone[0], zone[i], zone[i + 1]);
                let mut piece = self.r.rouge;
                if blanche {
                    let x = (a.x + b.x + c.x) / 3.;
                    let q = (a.q + b.q + c.q) / 3.;
                    let grain = 0.5 + 0.32 * sin(x * 63. + q * 21.) + 0.18 * sin(q * 47. - x * 19.);
                    piece = self.r.patines[selon(cote, 0, 1)][3.min((grain * 4.).floor() as usize)];
                }
                self.face(piece, [a.p, b.p, c.p], [0., 1., 0.], "peau");
            }
        }
    }
    /// Plaque galbée découpée dans la peau et abaissée d’un millimètre.
    fn panneau(&mut self, poly: &[Sommet], cote: f64) {
        let distances: [fn(&Sommet) -> f64; 3] = [
            |v| v.x - (0.82 + 0.035 * pow(v.q / 0.42, 4.)),
            |v| 0.90 - v.x,
            |v| 0.42 - v.q,
        ];
        let mut dedans = poly.to_vec();
        for distance in distances {
            self.peindre(&decouper(&dedans, distance, -1.), cote);
            dedans = decouper(&dedans, distance, 1.);
            if dedans.len() < 3 {
                return;
            }
        }
        for i in 1..dedans.len() - 1 {
            let f = [0, i, i + 1].map(|k| en_creux(dedans[k], cote));
            self.face(self.r.plaque, f, [0., 1., 0.], "plaque");
        }
        for (i, &a) in dedans.iter().enumerate() {
            let b = dedans[(i + 1) % dedans.len()];
            let mut k = [cle(a.p), cle(b.p)];
            k.sort();
            let deja = self
                .bord_plaque
                .iter_mut()
                .find(|e| e.is_some_and(|e| e.0 == k));
            match deja {
                Some(e) => *e = None,
                None => self.bord_plaque.push(Some((k, a, b, cote))),
            }
        }
    }
}

struct Fixation<'a> {
    centre: V,
    n: V,
    u: V,
    v: V,
    n_tour: usize,
    h0: f64,
    sol: &'a dyn Fn(V) -> V,
}
impl Fixation<'_> {
    fn plan(&self, r: f64, j: usize) -> V {
        let a = 2. * PI * j as f64 / self.n_tour as f64;
        plus(
            self.centre,
            plus(fois(self.u, r * cos(a)), fois(self.v, r * sin(a))),
        )
    }
    fn rigide(&self, r: f64, h: f64) -> Vec<V> {
        (0..self.n_tour)
            .map(|j| plus(self.plan(r, j), fois(self.n, self.h0 + h)))
            .collect()
    }
    fn posee(&self, r: f64) -> Vec<V> {
        (0..self.n_tour)
            .map(|j| sous((self.sol)(self.plan(r, j)), fois(self.n, 0.00025)))
            .collect()
    }
    /// Orientation attendue en m : part axiale, part radiale.
    fn vers(&self, axiale: f64, radiale: f64, m: V) -> V {
        if radiale == 0. {
            return fois(self.n, axiale);
        }
        let d = sous(m, self.centre);
        let travers = unite(sous(d, fois(self.n, scal(d, self.n))));
        plus(fois(self.n, axiale), fois(travers, radiale))
    }
}
/// Bande entre deux lignes ; `dir` donne le côté attendu au milieu de chaque facette.
fn ruban(
    at: &mut Atelier,
    piece: usize,
    (a, b): (&[V], &[V]),
    groupe: &str,
    ferme: bool,
    dir: impl Fn(V) -> V,
) {
    for i in 0..a.len() - usize::from(!ferme) {
        let k = (i + 1) % a.len();
        let milieu = fois(plus(plus(a[i], a[k]), plus(b[k], b[i])), 0.25);
        at.quad(piece, [a[i], a[k], b[k], b[i]], dir(milieu), groupe);
    }
}
/// Quart de tour dans sa coupelle, ou rivet ; le corps reste rigide, seul le joint épouse la tôle.
fn fixation(at: &mut Atelier, centre: V, n: V, sol: &dyn Fn(V) -> V, quart: bool, index: usize) {
    const R_QUART: f64 = 0.0070;
    const R_RIVET: f64 = 0.0038;
    let u = unite(sous([1., 0., 0.], fois(n, n[0])));
    let mut f = Fixation {
        centre,
        n,
        u,
        v: unite(croix(n, u)),
        n_tour: if quart { 20 } else { 14 },
        h0: 0.,
        sol,
    };
    let r = if quart { R_QUART } else { R_RIVET };
    for r in [r, r * 0.5] {
        for j in 0..f.n_tour {
            let p = f.plan(r, j);
            f.h0 = max(f.h0, scal(sous(sol(p), p), n));
        }
    }
    let nom = |suite: &str| format!("fixation-{index}{suite}");
    let Rangs {
        rivets,
        vis,
        fonds,
        contacts,
        ..
    } = at.r;
    let dir = |axiale: f64, radiale: f64| {
        let f = &f;
        move |m: V| f.vers(axiale, radiale, m)
    };
    if !quart {
        let bas = (f.posee(R_RIVET), f.rigide(0.0031, 0.00025));
        ruban(
            at,
            contacts,
            (&bas.0, &bas.1),
            &nom("-contact"),
            true,
            dir(1., 1.),
        );
        let flanc = f.rigide(0.0032, 0.);
        let arete = f.rigide(0.0032, 0.00030);
        let epaule = f.rigide(0.00275, 0.00080);
        let calotte = f.rigide(0.0015, 0.00130);
        ruban(
            at,
            rivets,
            (&flanc, &arete),
            &nom("-flanc"),
            true,
            dir(0., 1.),
        );
        ruban(
            at,
            rivets,
            (&arete, &epaule),
            &nom("-chanfrein"),
            true,
            dir(1., 1.),
        );
        ruban(
            at,
            rivets,
            (&epaule, &calotte),
            &nom("-dome"),
            true,
            dir(1., 0.3),
        );
        let sommet = plus(centre, fois(n, f.h0 + 0.00148));
        for j in 0..f.n_tour {
            let bord = [sommet, calotte[j], calotte[(j + 1) % f.n_tour]];
            at.face(rivets, bord, n, &nom("-dome"));
        }
        return;
    }
    let pose = f.posee(R_QUART);
    let joint = f.rigide(0.0065, 0.00030);
    ruban(
        at,
        contacts,
        (&pose, &joint),
        &nom("-contact"),
        true,
        dir(1., 1.),
    );
    ruban(
        at,
        contacts,
        (&joint, &f.rigide(0.0062, 0.00030)),
        &nom("-contact"),
        true,
        dir(1., 0.),
    );
    let coupelle = [
        [0.00635, 0.00010],
        [0.00635, 0.00100],
        [0.00585, 0.00150],
        [0.00535, 0.00150],
        [0.00415, 0.00075],
    ]
    .map(|[r, h]| f.rigide(r, h));
    for (k, (axiale, radiale)) in [(0., 1.), (1., 1.), (1., 0.), (1., -0.6)]
        .into_iter()
        .enumerate()
    {
        let lignes = (&coupelle[k][..], &coupelle[k + 1][..]);
        ruban(
            at,
            vis,
            lignes,
            &nom(&format!("-coupelle-{k}")),
            true,
            dir(axiale, radiale),
        );
    }
    ruban(
        at,
        contacts,
        (&coupelle[4], &f.rigide(0.0037, 0.00075)),
        &nom("-ombre"),
        true,
        dir(1., 0.),
    );
    // Tête fendue : deux demi-têtes séparées par la fente.
    const W: f64 = 0.00055;
    const FOND: f64 = 0.00045;
    const M: usize = 8;
    let angle = 0.14 * sin(index as f64 * 2.4);
    let us = plus(fois(f.u, cos(angle)), fois(f.v, sin(angle)));
    let vs = plus(fois(f.u, -sin(angle)), fois(f.v, cos(angle)));
    let tete = |s: f64, t: f64, h: f64| {
        plus(
            centre,
            plus(fois(n, f.h0 + h), plus(fois(us, s), fois(vs, t))),
        )
    };
    let arc = |r: f64, h: f64, sg: f64| -> Vec<V> {
        (0..=M)
            .map(|i| {
                let a0 = asin(W / r);
                let a = a0 + (PI - 2. * a0) * i as f64 / M as f64;
                tete(r * cos(a), sg * r * sin(a), h)
            })
            .collect()
    };
    let au_fond = |p: V| sous(p, fois(n, scal(sous(p, centre), n) - f.h0 - FOND));
    let mut pieds = Vec::new();
    let mut bords: Vec<Vec<V>> = Vec::new();
    for sg in [1., -1.] {
        let pied = arc(0.0038, 0.00022, sg);
        let arcs = [
            [0.0038, 0.00155],
            [0.00335, 0.00195],
            [0.0023, 0.00215],
            [0.0012, 0.00224],
        ]
        .map(|[r, h]| arc(r, h, sg));
        ruban(
            at,
            vis,
            (&pied, &arcs[0]),
            &nom("-tete-flanc"),
            false,
            dir(0., 1.),
        );
        ruban(
            at,
            vis,
            (&arcs[0], &arcs[1]),
            &nom("-tete-chanfrein"),
            false,
            dir(1., 1.),
        );
        ruban(
            at,
            vis,
            (&arcs[1], &arcs[2]),
            &nom("-tete-dome"),
            false,
            dir(1., 0.2),
        );
        ruban(
            at,
            vis,
            (&arcs[2], &arcs[3]),
            &nom("-tete-dome"),
            false,
            dir(1., 0.1),
        );
        let sommet = tete(0., sg * W, 0.00227);
        for a in arcs[3].windows(2) {
            at.face(vis, [sommet, a[0], a[1]], n, &nom("-tete-dome"));
        }
        // Paroi de fente : son arête haute suit le bombé de la tête.
        let mut haut: Vec<V> = arcs.iter().map(|a| a[0]).collect();
        haut.push(sommet);
        haut.extend(arcs.iter().rev().map(|a| a[M]));
        let bas: Vec<V> = haut.iter().map(|&p| au_fond(p)).collect();
        ruban(at, vis, (&haut, &bas), &nom("-fente"), false, |_| {
            fois(vs, -sg)
        });
        pieds.push(pied);
        bords.push(bas);
    }
    ruban(
        at,
        fonds,
        (&bords[0], &bords[1]),
        &nom("-fond-fente"),
        false,
        |_| n,
    );
    // Le flanc de tête descend jusqu’au fond de fente aux deux débouchés.
    for (e, sens) in [(0, 1.), (M, -1.)] {
        let k = if e != 0 { bords[0].len() - 1 } else { 0 };
        let coins = [pieds[0][e], pieds[1][e], bords[1][k], bords[0][k]];
        at.quad(vis, coins, fois(us, sens), &nom("-tete-flanc"));
    }
}

const XS: [f64; 18] = [
    0.64, 0.68, 0.72, 0.76, 0.80, 0.82, 0.84, 0.86, 0.89, 0.90, 0.98, 1.06, 1.18, 1.3, 1.45, 1.6,
    1.75, 1.9,
];
const BORD_ROND: f64 = 0.256;
/// Début du flanc : sous le bord intérieur de l’épaule.
const EPAULE: f64 = 0.235 / 0.256 - 1e-12;

fn descendre(p: V, h: f64) -> V {
    [p[0], p[1] - h, p[2]]
}
/// Peau du capot, chants et dessous d’un côté ; rend les divisions en travers.
fn capot(at: &mut Atelier, cote: f64) -> Vec<f64> {
    let r = at.r;
    let mut q0 = vec![0., 0.40, 0.42, 1.];
    q0.extend(selon(cote, &ARCHE_G, &ARCHE_D).iter().map(|p| p[0] / 0.256));
    q0.extend(selon(cote, &CAPOT_G, &CAPOT_D).iter().map(|p| p[0] / 0.256));
    q0.extend([0.235, 0.240, 0.246, 0.251, 0.256].map(|z| z / 0.256));
    q0.sort_by(f64::total_cmp);
    q0.dedup();
    let mut qs = Vec::new();
    for q in q0.windows(2) {
        qs.extend([q[0], (q[0] + q[1]) / 2.]);
    }
    qs.push(1.);
    let sommet = |x: f64, q: f64| Sommet {
        x,
        q,
        p: point(x, q, cote),
    };
    for x in XS.windows(2) {
        for q in qs.windows(2) {
            let [a, b, c, d] = [
                sommet(x[0], q[0]),
                sommet(x[0], q[1]),
                sommet(x[1], q[1]),
                sommet(x[1], q[0]),
            ];
            at.panneau(&[a, b, c], cote);
            at.panneau(&[a, c, d], cote);
            let dessous = [a, b, c, d].map(|v| descendre(v.p, 0.03));
            at.quad(r.interieur, dessous, [0., -1., 0.], "dessous");
        }
    }
    // Chants de l’arche et du nez : véritable épaisseur sous la peinture.
    for (x, sens) in [(0.64, -1.), (1.9, 1.)] {
        for q in qs.windows(2) {
            if x == 0.64 && q[0] >= EPAULE {
                continue;
            }
            let (a, b) = (point(x, q[0], cote), point(x, q[1], cote));
            let coins = [a, b, descendre(b, 0.03), descendre(a, 0.03)];
            at.quad(r.interieur, coins, [sens, 0., 0.], "chants");
        }
    }
    for x in XS.windows(2) {
        let (a, b) = (point(x[0], 1., cote), point(x[1], 1., cote));
        let coins = [a, b, descendre(b, 0.03), descendre(a, 0.03)];
        at.quad(r.rouge, coins, [0., 0., cote], "exterieur");
    }
    qs
}
/// Flanc du cockpit ouvert : fin oblique des bandes, avec un joint de tôle creusé.
fn flanc(at: &mut Atelier, cote: f64, qs: &[f64]) {
    let r = at.r;
    let (flanc, blanc) = (r.flancs[selon(cote, 0, 1)], r.blancs[selon(cote, 0, 1)]);
    let zs: Vec<f64> = qs
        .iter()
        .filter(|q| **q >= EPAULE)
        .map(|q| q * 0.256)
        .collect();
    let fin = |z: f64| 0.639 - selon(cote, 0.176, 0.211) * (z - 0.235) / 0.021;
    let rail = |x: f64, z: f64| rail(x, z, cote);
    // Le numéro du côté complète le nom des groupes de lissage du joint.
    let nom = |s: &str| format!("{s}{cote}");
    for z in zs.windows(2) {
        let [z0, z1] = [z[0], z[1]];
        for [a0, a1, b0, b1, p] in [
            [-0.20, -0.20, 0.15, 0.15, 0.],
            [0.15, 0.15, 0.30, 0.30, 0.],
            [0.30, 0.30, 0.42, 0.42, 0.],
            [0.42, 0.42, fin(z0) - 0.0006, fin(z1) - 0.0006, 0.],
            [fin(z0) + 0.0006, fin(z1) + 0.0006, 0.64, 0.64, 1.],
        ] {
            let coins = [rail(a0, z0), rail(a1, z1), rail(b1, z1), rail(b0, z0)];
            let piece = if p == 0. { flanc } else { blanc };
            at.quad(piece, coins, [0., 1., -cote], "peau");
            let dessous = coins.map(|v| descendre(v, 0.03));
            at.quad(r.interieur, dessous, [0., -1., cote], "dessous");
        }
        // Joint oblique : largeur 1,2 mm, profondeur normale 1 mm.
        let (a0, a1) = (rail(fin(z0) - 0.0006, z0), rail(fin(z1) - 0.0006, z1));
        let (b0, b1) = (rail(fin(z0) + 0.0006, z0), rail(fin(z1) + 0.0006, z1));
        let creux = |p: V| sous(p, fois(normale_surface(rail, p[0], p[2].abs()), 0.001));
        let [c0, c1, d0, d1] = [a0, a1, b0, b1].map(creux);
        at.quad(
            r.joints,
            [c0, c1, d1, d0],
            [0., 1., 0.],
            &nom("fond-joint-"),
        );
        at.quad(
            r.joints,
            [a0, a1, c1, c0],
            [1., 0., 0.],
            &nom("levre-joint-"),
        );
        at.quad(
            r.joints,
            [b1, b0, d0, d1],
            [-1., 0., 0.],
            &nom("levre-joint-opposee-"),
        );
        let (a, b) = (rail(-0.20, z0), rail(-0.20, z1));
        let coins = [a, b, descendre(b, 0.03), descendre(a, 0.03)];
        at.quad(r.interieur, coins, [-1., 0., 0.], "chants");
    }
    // Une seule face ferme chaque chant ; plus de tôle sous le joint de l’attache basse.
    for (z, dedans, h) in [(0.235, true, 0.034), (BORD_ROND, false, 0.030)] {
        let stations = [
            -0.20,
            0.15,
            0.30,
            0.42,
            fin(z) - 0.0006,
            fin(z) + 0.0006,
            0.64,
        ];
        for s in stations.windows(2) {
            let (a, b, x) = (rail(s[0], z), rail(s[1], z), (s[0] + s[1]) / 2.);
            let piece = if dedans {
                r.retour
            } else if (x - fin(z)).abs() < 0.0006 {
                r.joints
            } else if x > fin(z) {
                blanc
            } else {
                flanc
            };
            let coins = [a, b, descendre(b, h), descendre(a, h)];
            at.quad(
                piece,
                coins,
                [0., 0., if dedans { -cote } else { cote }],
                "chants",
            );
        }
    }
    // Bord roulé d’un millimètre sur toute la ligne droite.
    let raccord = fin(BORD_ROND);
    let mut rx = vec![
        -0.20,
        0.,
        0.15,
        0.30,
        0.42,
        raccord - 0.0006,
        raccord + 0.0006,
        0.463500161,
        0.50,
        0.555785667,
        0.64,
        0.641586773,
        0.741598780,
        0.76,
        0.89,
        0.90,
    ];
    rx.sort_by(f64::total_cmp);
    rx.dedup();
    let bord = |x: f64| {
        if x < 0.64 {
            rail(x, BORD_ROND)[1]
        } else {
            point(x, 1., cote)[1]
        }
    };
    let roule = |x: f64, k: usize| {
        let a = PI * k as f64 / 4.;
        [
            x,
            bord(x) + 0.001 * sin(a),
            cote * (BORD_ROND + 0.001 * cos(a)),
        ]
    };
    for s in rx.windows(2) {
        for j in 0..4 {
            let x = (s[0] + s[1]) / 2.;
            let piece = if (x - raccord).abs() < 0.0006 {
                r.joints
            } else if x > raccord {
                blanc
            } else {
                flanc
            };
            let coins = [
                roule(s[0], j),
                roule(s[0], j + 1),
                roule(s[1], j + 1),
                roule(s[1], j),
            ];
            at.quad(piece, coins, [0., 1., 0.], "roule");
        }
    }
    for (x, piece, sens) in [(-0.20, flanc, -1.), (0.90, blanc, 1.)] {
        for j in 0..4 {
            let f = [[x, bord(x), cote * BORD_ROND], roule(x, j), roule(x, j + 1)];
            at.face(piece, f, [sens, 0., 0.], "bouts-roule");
        }
    }
}
/// Jonc de trois millimètres, balayé dans le plan de l’ouverture.
fn jonc(at: &mut Atelier) {
    let mut chemin: Vec<V> = Vec::new();
    for cote in [-1., 1.] {
        let courbe = &selon(cote, &ARCHE_G, &ARCHE_D)[..9];
        let mut zp = Vec::new();
        for c in courbe.windows(2) {
            zp.extend((0..4).map(|j| c[0][0] + (c[1][0] - c[0][0]) * j as f64 / 4.));
        }
        zp.push(0.235);
        if cote < 0. {
            zp.remove(0);
            zp.reverse();
        }
        chemin.extend(zp.iter().map(|&z| rail(0.64, z, cote)));
    }
    let fin = chemin.len() - 1;
    let anneaux: Vec<[V; 10]> = (0..=fin)
        .map(|i| {
            let tangente = unite(sous(chemin[fin.min(i + 1)], chemin[i.saturating_sub(1)]));
            let v = unite(croix(tangente, [1., 0., 0.]));
            std::array::from_fn(|j| {
                let a = j as f64 * PI / 5.;
                plus(
                    chemin[i],
                    plus([0.0015 * cos(a), 0., 0.], fois(v, 0.0015 * sin(a))),
                )
            })
        })
        .collect();
    let piece = at.r.jonc;
    for i in 0..fin {
        for j in 0..10 {
            let k = (j + 1) % 10;
            let centre = melange(chemin[i], chemin[i + 1], 0.5);
            let [a, b, c, d] = [
                anneaux[i][j],
                anneaux[i][k],
                anneaux[i + 1][k],
                anneaux[i + 1][j],
            ];
            let milieu = fois(plus(plus(a, b), plus(c, d)), 0.25);
            at.quad(piece, [a, b, c, d], sous(milieu, centre), "jonc");
        }
    }
    for (i, sens) in [(0, -1.), (fin, 1.)] {
        for j in 0..10 {
            let f = [chemin[i], anneaux[i][j], anneaux[i][(j + 1) % 10]];
            at.face(piece, f, [0., 0., sens], "jonc-bouts");
        }
    }
}
fn fixer(at: &mut Atelier) {
    let mut compteur = 0..;
    let mut index = || compteur.next().unwrap_or(0);
    for cote in [-1., 1.] {
        let rail_ici = |x: f64, z: f64| rail(x, z, cote);
        let sol_rail = |p: V| rail(p[0], p[2].abs(), cote);
        let (x, z) = selon(cote, (0.491387161, 0.2509684), (0.473953853, 0.25187665));
        let n = normale_surface(rail_ici, x, z);
        fixation(at, rail_ici(x, z), n, &sol_rail, true, index());
        // La paroi intérieure descend sous la coupelle, de y = 0,51 à 0,476.
        let sol_paroi = |p: V| [p[0], p[1], cote * 0.235];
        let interieures = selon(
            cote,
            [[0.476302500, 0.496417381], [0.326569292, 0.500895400]],
            [[0.499712293, 0.484488520], [0.296733481, 0.500909745]],
        );
        for [vx, y] in interieures {
            fixation(
                at,
                [vx, y, cote * 0.235],
                [0., 0., -cote],
                &sol_paroi,
                true,
                index(),
            );
        }
        // Rivets du bord de coque, au pas de 165 mm, à l’écart du joint oblique.
        for vx in [-0.08, 0.08, 0.245, 0.41, 0.575] {
            let n = normale_surface(rail_ici, vx, 0.246);
            fixation(at, rail_ici(vx, 0.246), n, &sol_rail, false, index());
        }
    }
    // Attache de la plaque grise, posée sur son fond abaissé d’un millimètre.
    let sol_plaque = |p: V| {
        let (c, q) = (selon(p[2], -1., 1.), p[2].abs() / 0.256);
        let v = Sommet {
            x: p[0],
            q,
            p: point(p[0], q, c),
        };
        en_creux(v, c)
    };
    let n = normale_surface(|x, z| point(x, z / 0.256, -1.), 0.867, 0.0011);
    fixation(
        at,
        sol_plaque([0.867, 0., -0.0011]),
        n,
        &sol_plaque,
        true,
        index(),
    );
}

pub fn creer() -> Vec<Peau> {
    let mut pieces = Vec::new();
    let mut piece = |nom: &str, mat: f64, couleur: V| {
        ouvrir(&mut pieces, format!("coque-{nom}"), mat, couleur, "caisse")
    };
    let rouge = piece("capot-rouge", 16., ROUGE);
    let blancs = [
        piece("bande-gauche", 16., BLANC),
        piece("bande-droite", 16., BLANC),
    ];
    let flancs = [
        piece("flanc-gauche-rouge", 16., ROUGE),
        piece("flanc-droit-rouge", 16., ROUGE),
    ];
    let interieur = piece("interieur-mat", 7., NOIR);
    let retour = piece("retour-laque", 17.125, ROUGE);
    let r = Rangs {
        rouge,
        blancs,
        flancs,
        interieur,
        retour,
        jonc: piece("jonc-aluminium", 1.125, METAL),
        plaque: piece("plaque-grise", 17.125, [0.065, 0.061, 0.055]),
        rivets: piece("rivets", 1.25, [0.64, 0.61, 0.56]),
        vis: piece("vis-creuses", 1.125, [0.40, 0.38, 0.34]),
        fonds: piece("fonds-vis", 7., VERNIS),
        contacts: piece("joints-vis", 7., VERNIS),
        joints: piece("joints-toles", 7., [0.026, 0.024, 0.021]),
        patines: [("gauche", blancs[0]), ("droite", blancs[1])].map(|(nom, blanc)| {
            let mut patine =
                |i: usize, t: f64| piece(&format!("patine-{nom}-{i}"), 16., fois(BLANC, t));
            [blanc, patine(0, 0.975), patine(1, 0.95), patine(2, 0.925)]
        }),
    };
    let mut at = Atelier {
        r,
        facettes: Vec::new(),
        noms: HashMap::new(),
        voisins: HashMap::new(),
        bord_plaque: Vec::new(),
    };
    for cote in [-1., 1.] {
        let qs = capot(&mut at, cote);
        flanc(&mut at, cote, &qs);
    }
    for (_, a, b, cote) in std::mem::take(&mut at.bord_plaque).into_iter().flatten() {
        let vers_plaque = [0.86 - (a.x + b.x) / 2., 0., -cote * (a.q + b.q) / 2.];
        let coins = [a.p, b.p, en_creux(b, cote), en_creux(a, cote)];
        at.quad(r.joints, coins, vers_plaque, "chant-plaque");
    }
    jonc(&mut at);
    fixer(&mut at);

    // Même lissage avant séparation des peintures : aucune couture lumineuse aux frontières du décor.
    let seuil = cos(70. * PI / 180.);
    let peau = at.noms.get("peau").copied();
    for f in &at.facettes {
        let [na, nb, nc] = f.v.map(|v| {
            let tole = if Some(f.groupe) == peau && f.un[1] > 0.2 {
                normale_tole(v)
            } else {
                None
            };
            tole.unwrap_or_else(|| {
                let voisins = at.voisins.get(&(f.groupe, cle(v))).into_iter().flatten();
                unite(
                    voisins
                        .map(|&i| &at.facettes[i])
                        .fold([0.; 3], |somme, autre| {
                            if scal(f.un, autre.un) >= seuil {
                                plus(somme, autre.n)
                            } else {
                                somme
                            }
                        }),
                )
            })
        });
        pieces[f.piece]
            .triangles
            .push([f.v[0], f.v[1], f.v[2], na, nb, nc]);
    }
    pieces.retain(|p| !p.triangles.is_empty());
    pieces
}
