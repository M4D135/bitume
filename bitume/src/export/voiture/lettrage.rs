//! « BITUME » moulé deux fois sur chaque flanc de pneu, avec ses témoins près de l’épaule.
use crate::export::outils::*;

type Point = [f64; 2];
/// Sommet et numéro de l’arête d’origine qui en part ; aucun sur une coupe.
type Marque = (Point, Option<usize>);

const RELIEF: f64 = 0.0012;
const RELIEF_TEMOIN: f64 = 0.001;
const FRUIT: f64 = 0.0005;
const ANCRAGE: f64 = 0.00015;
const BUDGET: usize = 1800;
const T: f64 = 0.16;
const CH: f64 = 0.10;
const ESPACE: f64 = 0.22;

const fn rect(u0: f64, v0: f64, u1: f64, v1: f64) -> [Point; 4] {
    [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]
}
struct Lettre {
    largeur: f64,
    traits: &'static [&'static [Point]],
}
const I: Lettre = Lettre {
    largeur: T,
    traits: &[&rect(0., 0., T, 1.)],
};
const MOT: [Lettre; 6] = [
    Lettre {
        largeur: 0.62,
        traits: &[
            &rect(0., 0., T, 1.),
            &rect(T, 0., 0.46, T),
            &rect(T, 0.42, 0.46, 0.58),
            &rect(T, 1. - T, 0.46, 1.),
            &[
                [0.46, 0.5],
                [0.54, 0.5],
                [0.62, 0.58],
                [0.62, 1. - CH],
                [0.62 - CH, 1.],
                [0.46, 1.],
            ],
            &[
                [0.46, 0.],
                [0.62 - CH, 0.],
                [0.62, CH],
                [0.62, 0.42],
                [0.54, 0.5],
                [0.46, 0.5],
            ],
        ],
    },
    I,
    Lettre {
        largeur: 0.62,
        traits: &[&rect(0.23, 0., 0.39, 1. - T), &rect(0., 1. - T, 0.62, 1.)],
    },
    Lettre {
        largeur: 0.62,
        traits: &[
            &rect(0., T, T, 1.),
            &rect(0.46, T, 0.62, 1.),
            &[
                [CH, 0.],
                [0.62 - CH, 0.],
                [0.62, CH],
                [0.62, T],
                [0., T],
                [0., CH],
            ],
        ],
    },
    Lettre {
        largeur: 0.80,
        traits: &[
            &rect(0., 0., T, 1.),
            &rect(0.64, 0., 0.80, 1.),
            &[[T, 0.74], [0.40, 0.33], [0.40, 0.59], [T, 1.]],
            &[[0.40, 0.33], [0.64, 0.74], [0.64, 1.], [0.40, 0.59]],
        ],
    },
    Lettre {
        largeur: 0.56,
        traits: &[
            &rect(0., 0., T, 1.),
            &rect(T, 1. - T, 0.56, 1.),
            &rect(T, 0.42, 0.48, 0.58),
            &rect(T, 0., 0.56, T),
        ],
    },
];

fn decaler(p: &[Point], normales: &[Point], haut: f64) -> Vec<Point> {
    p.iter()
        .enumerate()
        .map(|(i, s)| {
            let a = normales[i.saturating_sub(1)];
            let b = normales[i.min(normales.len() - 1)];
            let k = haut / (1. + a[0] * b[0] + a[1] * b[1]);
            [s[0] + (a[0] + b[0]) * k, s[1] + (a[1] + b[1]) * k]
        })
        .collect()
}
fn aire(s: impl ExactSizeIterator<Item = Point> + Clone) -> f64 {
    let suivants = s.clone().cycle().skip(1);
    s.zip(suivants)
        .fold(0., |a, (u, v)| a + (u[0] * v[1] - v[0] * u[1]))
        / 2.
}
/// Coupe par la droite `axe` = c, côté de `garde`.
fn couper(s: &[Marque], axe: usize, c: f64, garde: f64) -> Vec<Marque> {
    let mut r = Vec::new();
    for (i, &(a, arete)) in s.iter().enumerate() {
        let (b, _) = s[(i + 1) % s.len()];
        let ia = (a[axe] - c) * garde >= 0.;
        let ib = (b[axe] - c) * garde >= 0.;
        if ia {
            r.push((a, arete));
        }
        if ia != ib {
            let t = (c - a[axe]) / (b[axe] - a[axe]);
            let mut m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
            m[axe] = c;
            r.push((m, if ia { None } else { arete }));
        }
    }
    r
}
fn nettoyer(s: &[Marque]) -> Vec<Marque> {
    (0..s.len())
        .filter(|&k| {
            let (v, w) = (s[k].0, s[(k + 1) % s.len()].0);
            (v[0] - w[0]).abs() > 1e-12 || (v[1] - w[1]).abs() > 1e-12
        })
        .map(|k| s[k])
        .collect()
}

struct Flanc {
    /// Profil du flanc (y, rayon), rayons croissants.
    p: Vec<Point>,
    normales: Vec<Point>,
    bas: Vec<Point>,
    rayon_moyen: f64,
    cote: f64,
    pas: f64,
}
impl Flanc {
    /// Point de la peau décalée, dans la même facette plane que le pneu entre deux méridiens.
    fn point(&self, x: f64, v: f64, peau: &[Point]) -> V {
        let p = &self.p;
        let mut i = 0;
        while i < p.len() - 2 && v >= p[i + 1][1] {
            i += 1;
        }
        let t = (v - p[i][1]) / (p[i + 1][1] - p[i][1]);
        let (a, d) = (peau[i], peau[i + 1]);
        let y = a[0] * (1. - t) + d[0] * t;
        let q = a[1] * (1. - t) + d[1] * t;
        let angle = x / self.rayon_moyen;
        let milieu = ((angle / self.pas).floor() + 0.5) * self.pas;
        let k = cos(self.pas / 2.) / cos(angle - milieu);
        [q * k * cos(angle), self.cote * y, q * k * sin(angle)]
    }
    /// Morceau de trait dans une facette : son dessus, puis ses parois en fruit.
    fn morceau(
        &self,
        tris: &mut Vec<Triangle>,
        m: &[Marque],
        bande: usize,
        (poly, pied, haut): (&[Point], &[Point], &[Point]),
    ) {
        let [ny, nr] = self.normales[bande];
        let n = m.len();
        let dessus: Vec<V> = m
            .iter()
            .map(|(v, _)| self.point(v[0], v[1], haut))
            .collect();
        let nd: Vec<V> = m
            .iter()
            .map(|(v, _)| {
                let a = v[0] / self.rayon_moyen;
                [nr * cos(a), self.cote * ny, nr * sin(a)]
            })
            .collect();
        for k in 1..n - 1 {
            triangle(
                tris,
                [dessus[0], dessus[k], dessus[k + 1]],
                nd[0],
                Some([nd[0], nd[k], nd[k + 1]]),
            );
        }
        let (mut cx, mut cv) = (0., 0.);
        for (v, _) in m {
            cx += v[0] / n as f64;
            cv += v[1] / n as f64;
        }
        let coeur = self.point(cx, cv, &self.bas);
        for k in 0..n {
            let Some(f) = m[k].1 else { continue };
            let (j, g) = ((k + 1) % n, (f + 1) % poly.len());
            let (a, a2, f, f2) = (poly[f], poly[g], pied[f], pied[g]);
            let (dx, dv) = (a2[0] - a[0], a2[1] - a[1]);
            let dd = dx * dx + dv * dv;
            let au_pied = |v: Point| {
                let t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dv) / dd;
                self.point(
                    f[0] * (1. - t) + f2[0] * t,
                    f[1] * (1. - t) + f2[1] * t,
                    &self.bas,
                )
            };
            let (p, q) = (dessus[k], dessus[j]);
            let (pp, qp) = (au_pied(m[k].0), au_pied(m[j].0));
            let dehors = [0, 1, 2].map(|c| (p[c] + q[c] + pp[c] + qp[c]) / 4. - coeur[c]);
            triangle(tris, [p, q, qp], dehors, None);
            triangle(tris, [p, qp, pp], dehors, None);
        }
    }
    /// Prisme d’un polygone convexe, découpé aux cassures du profil et aux méridiens du pneu.
    fn extruder(&self, tris: &mut Vec<Triangle>, poly: &[Point], haut: &[Point], cellule: f64) {
        let mut poly = poly.to_vec();
        if aire(poly.iter().copied()) < 0. {
            poly.reverse();
        }
        let m = poly.len();
        let pied: Vec<Point> = (0..m)
            .map(|i| {
                let (a, b, c) = (poly[(i + m - 1) % m], poly[i], poly[(i + 1) % m]);
                let l1 = hypot2(b[0] - a[0], b[1] - a[1]);
                let l2 = hypot2(c[0] - b[0], c[1] - b[1]);
                let n1 = [(b[1] - a[1]) / l1, -(b[0] - a[0]) / l1];
                let n2 = [(c[1] - b[1]) / l2, -(c[0] - b[0]) / l2];
                let k = FRUIT / (1. + n1[0] * n2[0] + n1[1] * n2[1]);
                [b[0] + (n1[0] + n2[0]) * k, b[1] + (n1[1] + n2[1]) * k]
            })
            .collect();
        // Un dixième de millimètre de retrait évite les arêtes communes à quatre faces.
        for (q, pied) in poly.iter_mut().zip(&pied) {
            *q = [
                q[0] + 0.20 * (q[0] - pied[0]),
                q[1] + 0.20 * (q[1] - pied[1]),
            ];
        }
        let sommets: Vec<Marque> = poly
            .iter()
            .enumerate()
            .map(|(i, &q)| (q, Some(i)))
            .collect();
        let etendue = |s: &[Marque], axe: usize| {
            s.iter()
                .fold([f64::INFINITY, f64::NEG_INFINITY], |[lo, hi], (q, _)| {
                    [min(lo, q[axe]), max(hi, q[axe])]
                })
        };
        let [v_min, v_max] = etendue(&sommets, 1);
        let (p, n) = (&self.p, self.p.len());
        for i in 0..n - 1 {
            if (i > 0 && v_max <= p[i][1]) || (i < n - 2 && v_min >= p[i + 1][1]) {
                continue;
            }
            let mut bande = sommets.clone();
            if i > 0 {
                bande = couper(&bande, 1, p[i][1], 1.);
            }
            if i < n - 2 {
                bande = couper(&bande, 1, p[i + 1][1], -1.);
            }
            if bande.len() < 3 {
                continue;
            }
            let [x_min, x_max] = etendue(&bande, 0);
            let (j0, j1) = ((x_min / cellule).floor(), (x_max / cellule).floor());
            for j in j0 as i64..=j1 as i64 {
                let j = j as f64;
                let piece = couper(&bande, 0, j * cellule, 1.);
                let piece = nettoyer(&couper(&piece, 0, (j + 1.) * cellule, -1.));
                if piece.len() < 3 || aire(piece.iter().map(|q| q.0)).abs() <= 1e-16 {
                    continue;
                }
                self.morceau(tris, &piece, i, (&poly, &pied, haut));
            }
        }
    }
}
fn triangle(tris: &mut Vec<Triangle>, [a, mut b, mut c]: Face, dehors: V, n: Option<Face>) {
    let mut plate = croix(sous(b, a), sous(c, a));
    let l = longueur(plate);
    if l <= 1e-16 {
        return;
    }
    let retourne = scal(plate, dehors) < 0.;
    if retourne {
        (b, c) = (c, b);
        plate = plate.map(|v| -v);
    }
    let plate = plate.map(|v| v / l);
    let [na, nb, nc] = match n {
        Some([na, nb, nc]) if retourne => [na, nc, nb],
        Some(n) => n,
        None => [plate; 3],
    };
    tris.push([a, b, c, na, nb, nc]);
}

pub(super) fn creer(r: f64, w: f64, cote: f64, segments: usize, jante: f64) -> Vec<Triangle> {
    let (h, q0) = (w / 2., jante + 0.009);
    let dq = r - 0.074 - q0;
    let p = vec![
        [h - 0.030, q0],
        [h - 0.027, q0 + 0.006],
        [h - 0.028, q0 + 0.009],
        [h - 0.013, q0 + dq * 0.38],
        [h - 0.0145, q0 + dq * 0.44],
        [h - 0.004, q0 + dq * 0.56],
        [h, q0 + dq * 0.70],
        [h - 0.003, q0 + dq * 0.78],
        [h - 0.001, q0 + dq * 0.87],
        [h - 0.006, r - 0.074],
        [h - 0.012, r - 0.046],
        [h - 0.024, r - 0.020],
    ];
    let normales: Vec<Point> = p
        .windows(2)
        .map(|s| {
            let (dy, dq) = (s[1][0] - s[0][0], s[1][1] - s[0][1]);
            let l = hypot2(dy, dq);
            [dq / l, -dy / l]
        })
        .collect();
    let haut_lettres = decaler(&p, &normales, RELIEF);
    let haut_temoins = decaler(&p, &normales, RELIEF_TEMOIN);
    let (haut, v_bas) = (0.41 * dq, q0 + 0.45 * dq);
    let rayon_moyen = q0 + 0.655 * dq;
    let mut formes: Vec<(&[Point], Vec<Point>)> = Vec::new();
    let mut large = -ESPACE;
    for c in &MOT {
        large += c.largeur + ESPACE;
    }
    // Vu de dehors, le texte se lit dans le même sens des deux côtés.
    for centre in [PI / 2., 3. * PI / 2.] {
        let mut u0 = -large / 2.;
        for c in &MOT {
            for poly in c.traits {
                let poly = poly
                    .iter()
                    .map(|[u, v]| {
                        [
                            centre * rayon_moyen + cote * (u0 + u) * haut,
                            v_bas + v * haut,
                        ]
                    })
                    .collect();
                formes.push((&haut_lettres, poly));
            }
            u0 += c.largeur + ESPACE;
        }
    }
    for a in [0., PI] {
        let (x, d) = (a * rayon_moyen, 0.045 * dq);
        let poly = vec![
            [x - d, q0 + 0.89 * dq],
            [x + d, q0 + 0.89 * dq],
            [x, q0 + 0.97 * dq],
        ];
        formes.push((&haut_temoins, poly));
    }
    for a in [1., 5., 7., 11.] {
        let (x, d) = (a * PI / 6. * rayon_moyen, 0.025 * dq);
        let pave = rect(x - d, q0 + 0.90 * dq, x + d, q0 + 0.96 * dq);
        formes.push((&haut_temoins, pave.to_vec()));
    }
    let flanc = Flanc {
        bas: decaler(&p, &normales, -ANCRAGE),
        p,
        normales,
        rayon_moyen,
        cote,
        pas: 2. * PI / segments as f64,
    };
    // Découpe au pas des facettes du pneu ; au-delà du budget, un méridien sur deux, puis sur quatre, sur huit.
    let mut tris = Vec::new();
    for grille in [1., 2., 4., 8.] {
        tris.clear();
        for (haut, poly) in &formes {
            flanc.extruder(&mut tris, poly, haut, grille * flanc.pas * rayon_moyen);
        }
        if tris.len() <= BUDGET {
            break;
        }
    }
    tris
}
