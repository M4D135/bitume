//! Suspension avant du poste : mètres, x avant, y haut, z droite.
use super::Peau;
use crate::export::outils::*;
use std::collections::HashMap;

const TAU: f64 = 2. * PI;
const NOIR: V = [0.010, 0.011, 0.012];
const FONTE: V = [0.025, 0.027, 0.030];
const ACIER: V = [0.075, 0.080, 0.086];
const POLI: V = [0.18, 0.19, 0.20];
const LAQUE: f64 = 17.125;

fn moins(a: V, b: V) -> V {
    sous(a, b)
}
fn produit(a: V, b: V) -> f64 {
    scal(a, b)
}
fn entre(a: V, b: V, t: f64) -> V {
    plus(a, fois(moins(b, a), t))
}
fn face(tri: &mut Vec<Triangle>, a: V, b: V, c: V, na: V, nb: V, nc: V) {
    let n = croix(moins(b, a), moins(c, a));
    if produit(n, n) < 1e-24 {
        return;
    }
    if produit(n, plus(plus(na, nb), nc)) < 0. {
        tri.push([a, c, b, na, nc, nb]);
    } else {
        tri.push([a, b, c, na, nb, nc]);
    }
}
fn plan(tri: &mut Vec<Triangle>, a: V, b: V, c: V, n: V) {
    face(tri, a, b, c, n, n, n);
}
struct Repere {
    t: V,
    u: V,
    v: V,
    longueur: f64,
}
fn repere(a: V, b: V) -> Repere {
    let d = moins(b, a);
    let t = unite(d);
    let u = unite(croix(
        t,
        if t[1].abs() < 0.9 {
            [0., 1., 0.]
        } else {
            [1., 0., 0.]
        },
    ));
    Repere {
        t,
        u,
        v: croix(t, u),
        longueur: longueur(d),
    }
}
struct Anneau {
    p: V,
    n: V,
}
fn tour(
    a: V,
    b: V,
    profil: &[[f64; 2]],
    cotes: usize,
    aplati: f64,
    facettes: bool,
) -> Vec<Triangle> {
    let mut tri = Vec::new();
    let Repere { t, u, v, longueur } = repere(a, b);
    let anneaux: Vec<Vec<Anneau>> = profil
        .iter()
        .enumerate()
        .map(|(i, &[s, r])| {
            let prev = profil[i.saturating_sub(1)];
            let next = profil[(profil.len() - 1).min(i + 1)];
            let pente = (next[1] - prev[1]) / ((next[0] - prev[0]) * longueur);
            let centre = entre(a, b, s);
            (0..cotes)
                .map(|j| {
                    let q = TAU * j as f64 / cotes as f64;
                    let (co, si) = (cos(q), sin(q));
                    Anneau {
                        p: plus(centre, plus(fois(u, r * co), fois(v, r * aplati * si))),
                        n: unite(plus(
                            plus(fois(u, co), fois(v, si / aplati)),
                            fois(t, -pente),
                        )),
                    }
                })
                .collect()
        })
        .collect();
    for i in 0..anneaux.len() - 1 {
        for j in 0..cotes {
            let k = (j + 1) % cotes;
            let (a1, c1, d, e) = (
                &anneaux[i][j],
                &anneaux[i][k],
                &anneaux[i + 1][k],
                &anneaux[i + 1][j],
            );
            if facettes {
                let mut n = unite(croix(moins(c1.p, a1.p), moins(d.p, a1.p)));
                if produit(n, plus(a1.n, c1.n)) < 0. {
                    n = fois(n, -1.);
                }
                plan(&mut tri, a1.p, c1.p, d.p, n);
                plan(&mut tri, a1.p, d.p, e.p, n);
            } else {
                face(&mut tri, a1.p, c1.p, d.p, a1.n, c1.n, d.n);
                face(&mut tri, a1.p, d.p, e.p, a1.n, d.n, e.n);
            }
        }
    }
    for (i, sens) in [(0usize, -1.), (anneaux.len() - 1, 1.)] {
        let centre = entre(a, b, profil[i][0]);
        let n = fois(t, sens);
        for j in 0..cotes {
            plan(
                &mut tri,
                centre,
                anneaux[i][j].p,
                anneaux[i][(j + 1) % cotes].p,
                n,
            );
        }
    }
    tri
}
fn tube(a: V, b: V, r: f64, cotes: usize, aplati: f64) -> Vec<Triangle> {
    tour(a, b, &[[0., r], [1., r]], cotes, aplati, false)
}
fn boule(c: V, r: f64, cotes: usize, latitudes: usize) -> Vec<Triangle> {
    let mut tri = Vec::new();
    let point = |i: usize, j: usize| {
        let p = PI * i as f64 / latitudes as f64;
        let q = TAU * j as f64 / cotes as f64;
        let n = [sin(p) * cos(q), cos(p), sin(p) * sin(q)];
        Anneau {
            p: plus(c, fois(n, r)),
            n,
        }
    };
    for i in 0..latitudes {
        for j in 0..cotes {
            let (a, b, c1, d) = (
                point(i, j),
                point(i + 1, j),
                point(i + 1, j + 1),
                point(i, j + 1),
            );
            face(&mut tri, a.p, b.p, c1.p, a.n, b.n, c1.n);
            face(&mut tri, a.p, c1.p, d.p, a.n, c1.n, d.n);
        }
    }
    tri
}
#[allow(clippy::too_many_arguments)]
fn bague(
    c: V,
    axe: V,
    r0: f64,
    r1: f64,
    epaisseur: f64,
    cotes: usize,
    debut: f64,
    arc: f64,
) -> Vec<Triangle> {
    let mut tri = Vec::new();
    let Repere { t, u, v, .. } = repere(c, plus(c, axe));
    let radial = |q: f64| plus(fois(u, cos(q)), fois(v, sin(q)));
    let point = |q: f64, r: f64, h: f64| plus(c, plus(fois(radial(q), r), fois(t, h)));
    let h = epaisseur / 2.;
    for j in 0..cotes {
        let q = debut + arc * j as f64 / cotes as f64;
        let w = debut + arc * (j as f64 + 1.) / cotes as f64;
        for z in [-h, h] {
            let n = fois(t, signe(z));
            let (a, b, d, e) = (
                point(q, r0, z),
                point(w, r0, z),
                point(w, r1, z),
                point(q, r1, z),
            );
            plan(&mut tri, a, b, d, n);
            plan(&mut tri, a, d, e, n);
        }
        for r in [r0, r1] {
            let sens = if r == r0 { -1. } else { 1. };
            let (n, m) = (fois(radial(q), sens), fois(radial(w), sens));
            let (a, b, d, e) = (
                point(q, r, -h),
                point(w, r, -h),
                point(w, r, h),
                point(q, r, h),
            );
            face(&mut tri, a, b, d, n, m, m);
            face(&mut tri, a, d, e, n, m, n);
        }
    }
    if arc < TAU - 1e-8 {
        for (q, sens) in [(debut, -1.), (debut + arc, 1.)] {
            let n = fois(plus(fois(u, -sin(q)), fois(v, cos(q))), sens);
            let (a, b, d, e) = (
                point(q, r0, -h),
                point(q, r1, -h),
                point(q, r1, h),
                point(q, r0, h),
            );
            plan(&mut tri, a, b, d, n);
            plan(&mut tri, a, d, e, n);
        }
    }
    tri
}
struct AnneauRessort {
    centre: V,
    tangente: V,
    points: Vec<Anneau>,
}
fn ressort(a: V, b: V, de: f64, fin: f64) -> Vec<Triangle> {
    let mut tri = Vec::new();
    let Repere { t, u, v, longueur } = repere(a, b);
    let (spires, pas, cotes, rayon, fil) = (8., 56usize, 5usize, 0.023, 0.0025);
    let anneaux: Vec<AnneauRessort> = (0..=pas)
        .map(|i| {
            let s = i as f64 / pas as f64;
            let q = TAU * spires * s;
            let radial = plus(fois(u, cos(q)), fois(v, sin(q)));
            let tangente = unite(plus(
                fois(t, longueur * (fin - de)),
                fois(
                    plus(fois(u, -sin(q)), fois(v, cos(q))),
                    rayon * TAU * spires,
                ),
            ));
            let traverse = croix(tangente, radial);
            let centre = plus(entre(a, b, de + (fin - de) * s), fois(radial, rayon));
            AnneauRessort {
                centre,
                tangente,
                points: (0..cotes)
                    .map(|j| {
                        let p = TAU * j as f64 / cotes as f64;
                        let n = unite(plus(fois(radial, cos(p)), fois(traverse, sin(p))));
                        Anneau {
                            p: plus(centre, fois(n, fil)),
                            n,
                        }
                    })
                    .collect(),
            }
        })
        .collect();
    for i in 0..pas {
        for j in 0..cotes {
            let k = (j + 1) % cotes;
            let (a1, b1, c1, d) = (
                &anneaux[i].points[j],
                &anneaux[i].points[k],
                &anneaux[i + 1].points[k],
                &anneaux[i + 1].points[j],
            );
            face(&mut tri, a1.p, b1.p, c1.p, a1.n, b1.n, c1.n);
            face(&mut tri, a1.p, c1.p, d.p, a1.n, c1.n, d.n);
        }
    }
    for (i, sens) in [(0usize, -1.), (pas, 1.)] {
        let r = &anneaux[i];
        let n = fois(r.tangente, sens);
        for j in 0..cotes {
            plan(
                &mut tri,
                r.centre,
                r.points[j].p,
                r.points[(j + 1) % cotes].p,
                n,
            );
        }
    }
    tri
}
fn collier(c: V, axe: V) -> Vec<Triangle> {
    let mut tri = Vec::new();
    let Repere { t, u, v, .. } = repere(c, plus(c, axe));
    let point = |i: usize, j: usize| {
        let q = TAU * i as f64 / 16.;
        let p = TAU * j as f64 / 6.;
        let radial = plus(fois(u, cos(q)), fois(v, sin(q)));
        Anneau {
            p: plus(
                c,
                plus(
                    fois(radial, 0.015 + 0.006 * cos(p)),
                    fois(t, 0.010 * sin(p)),
                ),
            ),
            n: unite(plus(fois(radial, cos(p) / 0.006), fois(t, sin(p) / 0.010))),
        }
    };
    for i in 0..16 {
        for j in 0..6 {
            let (a, b, c1, d) = (
                point(i, j),
                point(i + 1, j),
                point(i + 1, j + 1),
                point(i, j + 1),
            );
            face(&mut tri, a.p, b.p, c1.p, a.n, b.n, c1.n);
            face(&mut tri, a.p, c1.p, d.p, a.n, c1.n, d.n);
        }
    }
    tri
}
struct AnneauProfile {
    centre: V,
    points: Vec<Anneau>,
}
fn profile(
    a: V,
    b: V,
    largeur: f64,
    hauteur: f64,
    dessous: f64,
    sections: &[[f64; 3]],
) -> Vec<Triangle> {
    let mut tri = Vec::new();
    let Repere { t, u, v, longueur } = repere(a, b);
    let cotes = 16;
    let anneaux: Vec<AnneauProfile> = sections
        .iter()
        .enumerate()
        .map(|(i, &[s, e, f])| {
            let prev = sections[i.saturating_sub(1)];
            let next = sections[(sections.len() - 1).min(i + 1)];
            let de = (next[1] - prev[1]) / (next[0] - prev[0]);
            let df = (next[2] - prev[2]) / (next[0] - prev[0]);
            let centre = plus(entre(a, b, s), fois(v, dessous * f));
            AnneauProfile {
                centre,
                points: (0..cotes)
                    .map(|j| {
                        let q = TAU * j as f64 / cotes as f64;
                        let (co, si) = (cos(q), sin(q));
                        let x = largeur * (co + 0.20 * (co * co - 1.));
                        let y = hauteur * si * (0.70 + 0.30 * co) / 0.754247233266;
                        let dx = -largeur * si * (1. + 0.40 * co);
                        let dy =
                            hauteur * (co * (0.70 + 0.30 * co) - 0.30 * si * si) / 0.754247233266;
                        let radial = plus(fois(u, x), fois(v, y));
                        let dq = plus(fois(u, dx * e), fois(v, dy * e));
                        let ds = plus(
                            fois(t, longueur),
                            plus(fois(radial, de), fois(v, dessous * df)),
                        );
                        let mut n = unite(croix(dq, ds));
                        if produit(n, radial) < 0. {
                            n = fois(n, -1.);
                        }
                        Anneau {
                            p: plus(centre, fois(radial, e)),
                            n,
                        }
                    })
                    .collect(),
            }
        })
        .collect();
    for i in 0..anneaux.len() - 1 {
        for j in 0..cotes {
            let k = (j + 1) % cotes;
            let (a1, b1, c1, d) = (
                &anneaux[i].points[j],
                &anneaux[i].points[k],
                &anneaux[i + 1].points[k],
                &anneaux[i + 1].points[j],
            );
            face(&mut tri, a1.p, b1.p, c1.p, a1.n, b1.n, c1.n);
            face(&mut tri, a1.p, c1.p, d.p, a1.n, c1.n, d.n);
        }
    }
    for (i, sens) in [(0usize, -1.), (anneaux.len() - 1, 1.)] {
        let r = &anneaux[i];
        let n = fois(t, sens);
        for j in 0..cotes {
            plan(
                &mut tri,
                r.centre,
                r.points[j].p,
                r.points[(j + 1) % cotes].p,
                n,
            );
        }
    }
    tri
}
fn platine(c: V, s: V) -> Vec<Triangle> {
    let p: Vec<V> = (0..8)
        .map(|i| {
            std::array::from_fn(|k| c[k] + (if (i >> k) & 1 == 1 { 1. } else { -1. }) * s[k] / 2.)
        })
        .collect();
    let mut tri = Vec::new();
    for (ids, n) in [
        ([0usize, 2, 6, 4], [-1., 0., 0.]),
        ([1, 5, 7, 3], [1., 0., 0.]),
        ([0, 4, 5, 1], [0., -1., 0.]),
        ([2, 3, 7, 6], [0., 1., 0.]),
        ([0, 1, 3, 2], [0., 0., -1.]),
        ([4, 6, 7, 5], [0., 0., 1.]),
    ] {
        plan(&mut tri, p[ids[0]], p[ids[1]], p[ids[2]], n);
        plan(&mut tri, p[ids[0]], p[ids[2]], p[ids[3]], n);
    }
    tri
}
struct AnneauDurite {
    centre: V,
    t: V,
    points: Vec<Anneau>,
}
fn durite(points: &[V; 4]) -> Vec<Triangle> {
    let mut tri = Vec::new();
    let (pas, cotes, rayon) = (20usize, 6usize, 0.0028);
    let anneaux: Vec<AnneauDurite> = (0..=pas)
        .map(|i| {
            let s = i as f64 / pas as f64;
            let r = 1. - s;
            let centre: V = std::array::from_fn(|k| {
                r * r * r * points[0][k]
                    + 3. * r * r * s * points[1][k]
                    + 3. * r * s * s * points[2][k]
                    + s * s * s * points[3][k]
            });
            let derivee: V = std::array::from_fn(|k| {
                3. * r * r * (points[1][k] - points[0][k])
                    + 6. * r * s * (points[2][k] - points[1][k])
                    + 3. * s * s * (points[3][k] - points[2][k])
            });
            let Repere { t, u, v, .. } = repere(centre, plus(centre, derivee));
            AnneauDurite {
                centre,
                t,
                points: (0..cotes)
                    .map(|j| {
                        let q = TAU * j as f64 / cotes as f64;
                        let n = plus(fois(u, cos(q)), fois(v, sin(q)));
                        Anneau {
                            p: plus(centre, fois(n, rayon)),
                            n,
                        }
                    })
                    .collect(),
            }
        })
        .collect();
    for i in 0..pas {
        for j in 0..cotes {
            let k = (j + 1) % cotes;
            let (a, b, c, d) = (
                &anneaux[i].points[j],
                &anneaux[i].points[k],
                &anneaux[i + 1].points[k],
                &anneaux[i + 1].points[j],
            );
            face(&mut tri, a.p, b.p, c.p, a.n, b.n, c.n);
            face(&mut tri, a.p, c.p, d.p, a.n, c.n, d.n);
        }
    }
    for (i, sens) in [(0usize, -1.), (pas, 1.)] {
        let r = &anneaux[i];
        let n = fois(r.t, sens);
        for j in 0..cotes {
            plan(
                &mut tri,
                r.centre,
                r.points[j].p,
                r.points[(j + 1) % cotes].p,
                n,
            );
        }
    }
    tri
}
struct Atelier {
    pieces: Vec<Peau>,
    profils_gauches: HashMap<String, Vec<Triangle>>,
}
impl Atelier {
    fn ajouter(&mut self, nom: &str, tri: Vec<Triangle>, mat: f64, couleur: V) {
        self.pieces.push(Peau {
            nom: format!("suspension-droite-{nom}"),
            triangles: tri,
            mat,
            couleur,
            groupe: "caisse".into(),
        });
    }
    fn defaut(&mut self, nom: &str, tri: Vec<Triangle>) {
        self.ajouter(nom, tri, LAQUE, NOIR);
    }
    fn ecrou(&mut self, nom: &str, p: V, axe: V, r: f64, ep: f64) {
        let n = unite(axe);
        let profil: &[[f64; 2]] = if r > 0.0085 {
            &[[0., r * 0.87], [0.18, r], [0.82, r], [1., r * 0.87]]
        } else {
            &[[0., r], [1., r]]
        };
        self.ajouter(
            nom,
            tour(
                plus(p, fois(n, -ep / 2.)),
                plus(p, fois(n, ep / 2.)),
                profil,
                6,
                1.,
                true,
            ),
            1.125,
            ACIER,
        );
    }
    fn chape(&mut self, nom: &str, p: V, axe: V, rayon: f64) {
        let n = unite(axe);
        let mut tri = platine(plus(p, [0., -0.011, -0.009]), [0.034, 0.022, 0.010]);
        for s in [-1., 1.] {
            tri.extend(bague(
                plus(p, fois(n, s * 0.009)),
                n,
                0.0045,
                rayon,
                0.004,
                6,
                0.,
                TAU,
            ));
        }
        self.ajouter(nom, tri, 1.125, FONTE);
        self.ajouter(
            &format!("{nom}-axe"),
            tube(
                plus(p, fois(n, -0.016)),
                plus(p, fois(n, 0.016)),
                0.004,
                8,
                1.,
            ),
            1.25,
            POLI,
        );
        self.ecrou(
            &format!("{nom}-ecrou"),
            plus(p, fois(n, 0.018)),
            n,
            0.007,
            0.004,
        );
    }
}
pub fn creer() -> Vec<Peau> {
    let mut at = Atelier {
        pieces: Vec::new(),
        profils_gauches: HashMap::new(),
    };
    struct Bras {
        nom: &'static str,
        a: V,
        b: V,
        largeur: f64,
        hauteur: f64,
        dessous: f64,
        dessous_gauche: Option<f64>,
    }
    const BRAS: [Bras; 3] = [
        Bras {
            nom: "bras-haut",
            a: [1.35, 0.400481246969, 0.653305927761],
            b: [1.55, 0.397703652613, 0.392857774648],
            largeur: 0.018,
            hauteur: 0.013,
            dessous: 0.0146,
            dessous_gauche: Some(0.008),
        },
        Bras {
            nom: "bras-bas",
            a: [1.29, 0.402040632204, 0.657697146262],
            b: [1.05, 0.418383433026, 0.385849593467],
            largeur: 0.019,
            hauteur: 0.0125,
            dessous: 0.0045,
            dessous_gauche: None,
        },
        Bras {
            nom: "troisieme-bras",
            a: [1.29, 0.357659935658, 0.599814490798],
            b: [1.04, 0.391981194683, 0.415843601389],
            largeur: 0.013,
            hauteur: 0.0063,
            dessous: 0.0012,
            dessous_gauche: None,
        },
    ];
    for bras in BRAS {
        let (nom, a, b, largeur, hauteur, dessous, dessous_gauche) = (
            bras.nom,
            bras.a,
            bras.b,
            bras.largeur,
            bras.hauteur,
            bras.dessous,
            bras.dessous_gauche,
        );
        let dedans = entre(a, b, (0.15 - a[2]) / (b[2] - a[2]));
        let dehors: &[[f64; 3]] = &[
            [0., 0.35, 0.],
            [0.07, 0.40, 0.],
            [0.19, 1., 1.],
            [1., 1., 1.],
        ];
        let interieur: &[[f64; 3]] = &[[0., 1., 1.], [1., 0.55, 0.]];
        at.defaut(nom, profile(a, b, largeur, hauteur, dessous, dehors));
        at.defaut(
            &format!("{nom}-prolongement"),
            profile(b, dedans, largeur, hauteur, dessous, interieur),
        );
        if let Some(dg) = dessous_gauche
            && dg != dessous
        {
            at.profils_gauches.insert(
                format!("suspension-droite-{nom}"),
                profile(a, b, largeur, hauteur, dg, dehors),
            );
            at.profils_gauches.insert(
                format!("suspension-droite-{nom}-prolongement"),
                profile(b, dedans, largeur, hauteur, dg, interieur),
            );
        }
        let direction = unite(moins(b, a));
        at.ajouter(
            &format!("{nom}-rotule"),
            boule(a, 0.0105, 10, 5),
            1.25,
            ACIER,
        );
        at.ecrou(
            &format!("{nom}-contre-ecrou"),
            plus(a, fois(direction, 0.027)),
            direction,
            0.0088,
            0.006,
        );
        at.chape(&format!("{nom}-ancrage"), dedans, [1., 0., 0.], 0.013);
    }
    let sommet = [1.29, 0.409203191121, 0.657753066486];
    let bas = [1.35, 0.205, 0.685];
    let moyeu = [1.35, 0.29, 0.685];
    let mut porte = tour(
        bas,
        sommet,
        &[
            [0., 0.013],
            [0.20, 0.018],
            [0.44, 0.020],
            [0.80, 0.014],
            [1., 0.012],
        ],
        12,
        0.78,
        false,
    );
    porte.extend(tube(sommet, BRAS[0].a, 0.011, 12, 1.));
    porte.extend(tube([1.316, 0.355, 0.675], BRAS[2].a, 0.011, 10, 1.));
    at.ajouter("porte-moyeu", porte, 1.125, FONTE);
    at.ajouter(
        "collier-porte-moyeu",
        collier(sommet, moins(BRAS[1].b, BRAS[1].a)),
        1.125,
        FONTE,
    );
    at.ajouter(
        "fusee",
        tour(
            moyeu,
            [1.35, 0.29, 0.85],
            &[
                [0., 0.026],
                [0.18, 0.026],
                [0.25, 0.020],
                [0.75, 0.020],
                [0.80, 0.014],
                [1., 0.014],
            ],
            12,
            1.,
            false,
        ),
        1.125,
        ACIER,
    );
    for (nom, p) in [
        ("avant", [1.63, 0.245, 0.15]),
        ("arriere", [0.91, 0.235, 0.15]),
    ] {
        at.defaut(
            &format!("triangle-inferieur-{nom}"),
            tube(bas, p, 0.0065, 10, 0.9),
        );
        at.chape(
            &format!("triangle-inferieur-{nom}-ancrage"),
            p,
            [1., 0., 0.],
            0.013,
        );
    }
    at.ajouter("rotule-inferieure", boule(bas, 0.012, 10, 5), 1.25, ACIER);
    let roue = [1.35, 0.29, 0.755];
    let z = [0., 0., 1.];
    let mut disque = Vec::new();
    for dz in [-0.0055, 0.0055] {
        disque.extend(bague(
            plus(roue, [0., 0., dz]),
            z,
            0.068,
            0.162,
            0.0035,
            24,
            0.,
            TAU,
        ));
    }
    for j in 0..16 {
        disque.extend(bague(
            roue,
            z,
            0.081,
            0.158,
            0.0075,
            1,
            j as f64 * TAU / 16.,
            0.034,
        ));
    }
    at.ajouter("disque", disque, 1.125, [0.27, 0.285, 0.30]);
    at.ajouter(
        "bol-disque",
        bague([1.35, 0.29, 0.738], z, 0.019, 0.070, 0.025, 16, 0., TAU),
        1.125,
        FONTE,
    );
    at.ajouter(
        "roulement",
        bague([1.35, 0.29, 0.784], z, 0.014, 0.039, 0.035, 12, 0., TAU),
        1.125,
        ACIER,
    );
    for j in 0..6 {
        let q = TAU * j as f64 / 6.;
        at.ecrou(
            &format!("vis-bol-{j}"),
            [1.35 + 0.055 * cos(q), 0.29 + 0.055 * sin(q), 0.724],
            z,
            0.006,
            0.004,
        );
    }
    let mut etrier = Vec::new();
    for dz in [-0.024, 0.024] {
        etrier.extend(bague(
            plus(roue, [0., 0., dz]),
            z,
            0.124,
            0.179,
            0.018,
            6,
            -0.39,
            0.78,
        ));
    }
    etrier.extend(bague(roue, z, 0.165, 0.183, 0.052, 6, -0.39, 0.78));
    at.ajouter("etrier", etrier, 1.125, [0.093, 0.099, 0.107]);
    let mut support = tube([1.22, 0.246, 0.719], [1.35, 0.25, 0.684], 0.010, 8, 1.);
    support.extend(tube(
        [1.22, 0.334, 0.719],
        [1.325, 0.335, 0.680],
        0.010,
        8,
        1.,
    ));
    at.ajouter("support-etrier", support, 1.125, FONTE);
    for dy in [-0.041, 0.041] {
        at.ajouter(
            &format!("piston-etrier-{}", if dy < 0. { "bas" } else { "haut" }),
            tour(
                [1.207, 0.29 + dy, 0.714],
                [1.207, 0.29 + dy, 0.729],
                &[[0., 0.014], [0.2, 0.016], [1., 0.016]],
                12,
                1.,
                false,
            ),
            1.125,
            FONTE,
        );
    }
    let pied = [1.34, 0.265, 0.630];
    let tete = [1.58, 0.480, 0.175];
    let axe = unite(moins(tete, pied));
    at.ajouter(
        "amortisseur-support-bas",
        tube(pied, [1.35, 0.265, 0.685], 0.0105, 12, 1.),
        1.125,
        FONTE,
    );
    at.ajouter(
        "amortisseur-support-haut",
        tube(tete, [1.58, 0.480, 0.15], 0.0105, 12, 1.),
        1.125,
        FONTE,
    );
    at.chape("amortisseur-oeil-bas", pied, [1., 0., 0.], 0.014);
    at.chape("amortisseur-oeil-haut", tete, [1., 0., 0.], 0.014);
    at.ajouter(
        "amortisseur-corps",
        tour(
            entre(pied, tete, 0.34),
            entre(pied, tete, 0.975),
            &[[0., 0.011], [0.035, 0.013], [0.94, 0.013], [1., 0.009]],
            12,
            1.,
            false,
        ),
        1.125,
        [0.39, 0.415, 0.44],
    );
    at.ajouter(
        "amortisseur-tige",
        tube(
            entre(pied, tete, 0.025),
            entre(pied, tete, 0.38),
            0.005,
            16,
            1.,
        ),
        1.25,
        POLI,
    );
    at.ajouter(
        "amortisseur-joint",
        bague(
            entre(pied, tete, 0.338),
            axe,
            0.0048,
            0.011,
            0.005,
            8,
            0.,
            TAU,
        ),
        7.25,
        [0.012, 0.012, 0.013],
    );
    for (nom, s) in [("basse", 0.38), ("haute", 0.86)] {
        at.ajouter(
            &format!("coupelle-{nom}"),
            bague(entre(pied, tete, s), axe, 0.005, 0.027, 0.005, 8, 0., TAU),
            1.125,
            FONTE,
        );
    }
    at.defaut("ressort", ressort(pied, tete, 0.38, 0.86));
    for j in 0..4 {
        at.ajouter(
            &format!("reglage-amortisseur-{j}"),
            bague(
                entre(pied, tete, 0.367 + j as f64 * 0.009),
                axe,
                0.0128,
                0.0145,
                0.0015,
                6,
                0.,
                TAU,
            ),
            1.125,
            ACIER,
        );
    }
    let cremaillere = [1.02, 0.315, 0.15];
    let direction = [1.205, 0.315, 0.663];
    at.defaut("direction", tube(cremaillere, direction, 0.0055, 12, 1.));
    at.ajouter(
        "levier-direction",
        tube(direction, [1.335, 0.315, 0.681], 0.010, 12, 1.),
        1.125,
        FONTE,
    );
    at.ajouter(
        "direction-rotule",
        boule(direction, 0.011, 10, 5),
        1.25,
        ACIER,
    );
    at.chape("direction-raccord", cremaillere, [0., 1., 0.], 0.011);
    at.ecrou(
        "direction-reglage",
        entre(cremaillere, direction, 0.88),
        moins(direction, cremaillere),
        0.008,
        0.008,
    );
    let frein: [V; 4] = [
        [1.58, 0.480, 0.15],
        [1.36, 0.445, 0.30],
        [1.10, 0.344, 0.59],
        [1.207, 0.331, 0.714],
    ];
    at.ajouter(
        "conduite-frein",
        durite(&frein),
        7.25,
        [0.007, 0.008, 0.009],
    );
    at.ecrou(
        "raccord-frein-coque",
        frein[0],
        moins(frein[1], frein[0]),
        0.0055,
        0.007,
    );
    at.ecrou(
        "raccord-frein-etrier",
        frein[3],
        moins(frein[3], frein[2]),
        0.0055,
        0.007,
    );
    let miroir = |p: V| [p[0], p[1], -p[2]];
    let droite = std::mem::take(&mut at.pieces);
    at.pieces.extend(droite.iter().cloned());
    for p in &droite {
        let source = at
            .profils_gauches
            .get(&p.nom)
            .cloned()
            .unwrap_or_else(|| p.triangles.clone());
        at.pieces.push(Peau {
            nom: p.nom.replacen("-droite-", "-gauche-", 1),
            triangles: source
                .into_iter()
                .map(|t| {
                    [
                        miroir(t[0]),
                        miroir(t[2]),
                        miroir(t[1]),
                        miroir(t[3]),
                        miroir(t[5]),
                        miroir(t[4]),
                    ]
                })
                .collect(),
            mat: p.mat,
            couleur: p.couleur,
            groupe: p.groupe.clone(),
        });
    }
    at.pieces
}
