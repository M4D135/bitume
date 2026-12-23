//! Volant : repère local droite, haut du volant, vers le pilote ; les trous sont de la géométrie.
use super::Peau;
use crate::export::outils::*;

const TAU: f64 = 2. * PI;
const C: V = [0.308, 0.513, 0.];

/// Colonnes haut et face du volant dans la voiture.
fn axes() -> [V; 2] {
    let l = hypot2(-0.9605, 0.2783);
    let n = [-0.9605 / l, 0.2783 / l, 0.];
    [[n[1], -n[0], 0.], n]
}
struct Atelier {
    peaux: Vec<Peau>,
    haut: V,
    face: V,
}
impl Atelier {
    fn direction(&self, p: V) -> V {
        let (u, n) = (self.haut, self.face);
        [u[0] * p[1] + n[0] * p[2], u[1] * p[1] + n[1] * p[2], p[0]]
    }
    fn poser(&mut self, nom: &str, triangles: &[Triangle], mat: f64, couleur: V) {
        let triangles = triangles
            .iter()
            .map(|t| {
                let [a, b, c, na, nb, nc] = t.map(|v| self.direction(v));
                [plus(C, a), plus(C, b), plus(C, c), na, nb, nc]
            })
            .collect();
        self.peaux.push(Peau {
            nom: format!("poste-volant-{nom}"),
            triangles,
            mat,
            couleur,
            groupe: "volant".into(),
        });
    }
}
fn bande(t: &mut Vec<Triangle>, a: &[V], b: &[V], na: &[V], nb: &[V]) {
    for i in 0..a.len() {
        let j = (i + 1) % a.len();
        ranger4(t, [a[i], a[j], b[j], b[i]], [na[i], na[j], nb[j], nb[i]]);
    }
}
/// Surface tournée, du dos à la face puis à l’axe ; `facettes` garde chaque sillon plat.
fn tourner(profil: &[[f64; 2]], segments: usize, cy: f64, facettes: bool) -> Vec<Triangle> {
    let mut t = Vec::new();
    let tour = |f: &dyn Fn(f64) -> V| -> Vec<V> {
        (0..segments)
            .map(|i| f(i as f64 * TAU / segments as f64))
            .collect()
    };
    let mut precedent: Option<(Vec<V>, Vec<V>)> = None;
    for (k, &p) in profil.iter().enumerate() {
        let (avant, apres) = (
            profil[k.saturating_sub(1)],
            profil[(profil.len() - 1).min(k + 1)],
        );
        let (dr, dw) = (apres[0] - avant[0], apres[1] - avant[1]);
        let anneau = tour(&|a| [0. + p[0] * cos(a), cy + p[0] * sin(a), p[1]]);
        let normales = tour(&|a| {
            if p[0] == 0. {
                [0., 0., if k == 0 { -1. } else { 1. }]
            } else {
                unite([dw * cos(a), dw * sin(a), -dr])
            }
        });
        if let Some((de, normales_de)) = &precedent {
            let q = profil[k - 1];
            if facettes {
                let d = p[1] - q[1];
                let ns = tour(&|a| unite([d * cos(a), d * sin(a), q[0] - p[0]]));
                bande(&mut t, de, &anneau, &ns, &ns);
            } else {
                bande(&mut t, de, &anneau, normales_de, &normales);
            }
        }
        precedent = Some((anneau, normales));
    }
    t
}
fn ovale(t: &[Triangle], sx: f64, sy: f64, dy: f64) -> Vec<Triangle> {
    let p = |p: V| [p[0] * sx, p[1] * sy + dy, p[2]];
    let n = |n: V| unite([n[0] / sx, n[1] / sy, n[2]]);
    t.iter()
        .map(|t| [p(t[0]), p(t[1]), p(t[2]), n(t[3]), n(t[4]), n(t[5])])
        .collect()
}
/// Petite fibre fermée, à quatre côtés.
fn fil(t: &mut Vec<Triangle>, a: V, b: V, rayon: f64) {
    let axe = unite(sous(b, a));
    let aide = if axe[2].abs() < 0.9 {
        [0., 0., 1.]
    } else {
        [0., 1., 0.]
    };
    let i = unite(croix(axe, aide));
    let j = croix(axe, i);
    let normales: [V; 4] = std::array::from_fn(|k| {
        let q = TAU * k as f64 / 4.;
        plus(fois(i, cos(q)), fois(j, sin(q)))
    });
    let ra = normales.map(|n| plus(a, fois(n, rayon)));
    let rb = normales.map(|n| plus(b, fois(n, rayon)));
    bande(t, &ra, &rb, &normales, &normales);
    for k in 1..3 {
        ranger(t, [ra[0], ra[k], ra[k + 1]], [fois(axe, -1.); 3]);
        ranger(t, [rb[0], rb[k], rb[k + 1]], [axe; 3]);
    }
}
/// Petits rayons d’usinage aux coins du contour.
fn arrondir(contour: &[[f64; 2]]) -> Vec<[f64; 2]> {
    let n = contour.len();
    (0..n)
        .flat_map(|i| {
            let (a, p, b) = (contour[(i + n - 1) % n], contour[i], contour[(i + 1) % n]);
            let la = hypot2(a[0] - p[0], a[1] - p[1]);
            let lb = hypot2(b[0] - p[0], b[1] - p[1]);
            let coupe = min(min(0.0008, la * 0.2), lb * 0.2);
            let vers = |q: [f64; 2], l: f64| [0, 1].map(|k| p[k] + (q[k] - p[k]) * coupe / l);
            let (avant, apres) = (vers(a, la), vers(b, lb));
            [
                avant,
                [0, 1].map(|k| (avant[k] + 2. * p[k] + apres[k]) / 4.),
                apres,
            ]
        })
        .collect()
}
/// Plaque biseautée au trou traversant ; la projection depuis le trou garde les coins du contour.
fn branche(
    contour: &[[f64; 2]],
    trou: [f64; 2],
    poli: &mut Vec<Triangle>,
    creux: &mut Vec<Triangle>,
) -> Vec<Triangle> {
    let contour = arrondir(contour);
    let mut angles: Vec<f64> = (0..24).map(|i| i as f64 * TAU / 24.).collect();
    angles.extend(
        contour
            .iter()
            .map(|p| (atan2(p[1] - trou[1], p[0] - trou[0]) + TAU) % TAU),
    );
    angles.sort_by(f64::total_cmp);
    let aa: Vec<f64> = (0..angles.len())
        .filter(|&i| i == 0 || angles[i] - angles[i - 1] > 1e-8)
        .map(|i| angles[i])
        .collect();
    let croix2 = |a: [f64; 2], b: [f64; 2]| a[0] * b[1] - a[1] * b[0];
    let exterieur: Vec<[f64; 2]> = aa
        .iter()
        .map(|&a| {
            let d = [cos(a), sin(a)];
            let mut distance = f64::INFINITY;
            for (i, p) in contour.iter().enumerate() {
                let q = contour[(i + 1) % contour.len()];
                let e = [q[0] - p[0], q[1] - p[1]];
                let h = [p[0] - trou[0], p[1] - trou[1]];
                let den = croix2(d, e);
                if den.abs() < 1e-12 {
                    continue;
                }
                let (t, s) = (croix2(h, e) / den, croix2(h, d) / den);
                if t > 0. && (-1e-8..=1. + 1e-8).contains(&s) {
                    distance = min(distance, t);
                }
            }
            [trou[0] + d[0] * distance, trou[1] + d[1] * distance]
        })
        .collect();
    let n = exterieur.len();
    let normales: Vec<V> = (0..n)
        .map(|i| {
            let (a, p, b) = (
                exterieur[(i + n - 1) % n],
                exterieur[i],
                exterieur[(i + 1) % n],
            );
            let avant = unite([p[1] - a[1], a[0] - p[0], 0.]);
            let apres = unite([b[1] - p[1], p[0] - b[0], 0.]);
            unite(plus(avant, apres))
        })
        .collect();
    let fixe = |z: f64| vec![[0., 0., z]; n];
    let cercle = |r: f64, w: f64| -> Vec<V> {
        aa.iter()
            .map(|&a| [trou[0] + r * cos(a), trou[1] + r * sin(a), w])
            .collect()
    };
    let bord = |retrait: f64, w: f64| -> Vec<V> {
        (0..n)
            .map(|i| {
                let (p, q) = (exterieur[i], exterieur[(i + 1) % n]);
                let face = unite([q[1] - p[1], p[0] - q[0], 0.]);
                let d = retrait / scal(normales[i], face);
                [p[0] - d * normales[i][0], p[1] - d * normales[i][1], w]
            })
            .collect()
    };
    let dedans: Vec<V> = aa.iter().map(|&a| [-cos(a), -sin(a), 0.]).collect();
    let pente =
        |ns: &[V], z: f64| -> Vec<V> { ns.iter().map(|n| unite([n[0], n[1], z])).collect() };
    let mut t = Vec::new();
    let (face, dos) = (bord(0.00055, 0.), bord(0.00055, -0.0035));
    let (haut_trou, bas_trou) = (cercle(0.00718, 0.), cercle(0.00675, -0.0035));
    // Le rayon de raccordement prend le ciel sur le tiers supérieur du chant.
    let rayon = bord(0.0017, 0.);
    bande(&mut t, &haut_trou, &rayon, &fixe(1.), &fixe(1.));
    bande(poli, &rayon, &face, &fixe(1.), &pente(&normales, 1.65));
    bande(&mut t, &bas_trou, &dos, &fixe(-1.), &fixe(-1.));
    let (b1, b2) = (bord(0., -0.00055), bord(0., -0.00295));
    bande(
        &mut t,
        &face,
        &b1,
        &pente(&normales, 1.),
        &pente(&normales, 1.),
    );
    bande(&mut t, &b1, &b2, &normales, &normales);
    bande(
        &mut t,
        &b2,
        &dos,
        &pente(&normales, -1.),
        &pente(&normales, -1.),
    );
    let (t1, t2) = (cercle(0.00625, -0.00085), cercle(0.00625, -0.0030));
    bande(
        poli,
        &haut_trou,
        &t1,
        &pente(&dedans, 4.),
        &pente(&dedans, 0.66),
    );
    bande(creux, &t1, &t2, &dedans, &dedans);
    bande(
        &mut t,
        &t2,
        &bas_trou,
        &pente(&dedans, -1.),
        &pente(&dedans, -1.),
    );
    t
}
/// Vis à six pans ouverte jusqu’au fond.
fn vis(cx: f64, cy: f64, orientation: f64, poli: &mut Vec<Triangle>) -> Vec<Triangle> {
    const N: usize = 12;
    let anneau = |r: f64, w: f64, six_pans: bool| -> [V; N] {
        std::array::from_fn(|i| {
            let a = i as f64 * TAU / N as f64 + orientation;
            let r = if six_pans && i % 2 != 0 {
                r * cos(PI / 6.)
            } else {
                r
            };
            [cx + r * cos(a), cy + r * sin(a), w]
        })
    };
    let pente = |v: f64| -> [V; N] {
        std::array::from_fn(|i| {
            let a = i as f64 * TAU / N as f64 + orientation;
            unite([v * cos(a), v * sin(a), 1.])
        })
    };
    let (portee, bord) = (
        anneau(0.00246, 0.00195, false),
        anneau(0.00231, 0.00232, false),
    );
    let (tete, plat) = (
        anneau(0.00212, 0.00248, false),
        anneau(0.00182, 0.00324, false),
    );
    let ouverture = anneau(0.00132, 0.00324, true);
    let interieur = anneau(0.00108, 0.00292, true);
    let fond = anneau(0.00108, 0.00205, true);
    let mut t = Vec::new();
    bande(&mut t, &portee, &bord, &pente(1.7), &pente(0.35));
    bande(&mut t, &bord, &tete, &pente(0.35), &pente(0.35));
    bande(poli, &tete, &plat, &pente(1.75), &pente(0.28));
    bande(poli, &plat, &ouverture, &pente(0.28), &pente(-0.15));
    bande(&mut t, &ouverture, &interieur, &pente(-0.15), &pente(-1.5));
    for i in 0..N {
        let j = (i + 1) % N;
        let a = (2 * (i / 2) + 1) as f64 * TAU / N as f64 + orientation;
        let d = [-cos(a), -sin(a), 0.];
        ranger4(
            &mut t,
            [interieur[i], interieur[j], fond[j], fond[i]],
            [d; 4],
        );
        ranger(
            &mut t,
            [[cx, cy, 0.00205], fond[i], fond[j]],
            [[0., 0., 1.]; 3],
        );
    }
    t
}

/// Tore du boudin, usé aux prises et un peu plus plein à l’épaule gauche.
fn surface(a: f64, b: f64) -> V {
    let prise = pow(cos(a).abs(), 8.);
    let face = max(0., sin(b));
    let r = 0.0149 - 0.00024 * prise * pow(face, 4.);
    let (ca, sa) = (cos(a), max(0., sin(a)));
    let epaule =
        sa * sa * (0.0005381 - 0.0005150 * ca + 0.0062392 * ca * ca - 0.0037746 * ca * ca * ca);
    let rayon = 0.126 + epaule + (r + epaule) * cos(b);
    let w = r * sin(b) - 0.00065 * prise * pow(face, 8.);
    [rayon * cos(a), rayon * sin(a), w]
}
fn normale(a: f64, b: f64) -> V {
    const E: f64 = 0.00001;
    unite(croix(
        sous(surface(a + E, b), surface(a - E, b)),
        sous(surface(a, b + E), surface(a, b - E)),
    ))
}
fn jante(at: &mut Atelier) {
    const TOURS: usize = 160;
    const COTES: usize = 16;
    let mut lots = [const { Vec::new() }; 3];
    for i in 0..TOURS {
        for j in 0..COTES {
            let (a, b) = (i as f64 * TAU / TOURS as f64, j as f64 * TAU / COTES as f64);
            let aa = (i + 1) as f64 * TAU / TOURS as f64;
            let bb = (j + 1) as f64 * TAU / COTES as f64;
            let lustre =
                pow(max(0., sin((a + aa) / 2.)), 2.) * pow(max(0., cos((b + bb) / 2. - 0.45)), 4.);
            let teinte = if lustre > 0.55 {
                2
            } else if lustre > 0.14 {
                1
            } else {
                0
            };
            let coins = [(a, b), (aa, b), (aa, bb), (a, bb)];
            let (p, n) = (
                coins.map(|(a, b)| surface(a, b)),
                coins.map(|(a, b)| normale(a, b)),
            );
            ranger4(&mut lots[teinte], p, n);
        }
    }
    let noms = [
        ("jante", [0.055, 0.048, 0.042]),
        ("jante-patine", [0.059, 0.0515, 0.045]),
        ("jante-lustree", [0.064, 0.056, 0.049]),
    ];
    for (lot, (nom, couleur)) in lots.iter().zip(noms) {
        if !lot.is_empty() {
            at.poser(nom, lot, 28., couleur);
        }
    }
    let mut couture = Vec::new();
    let point = |a: f64, b: f64| plus(surface(a, b), fois(normale(a, b), 0.00010));
    for i in 0..96 {
        let a = (i as f64 + 0.5) * TAU / 96.;
        let sens = if i % 2 != 0 { -1. } else { 1. };
        let (de, vers) = (
            point(a - 0.010, 2.51 - sens * 0.09),
            point(a + 0.010, 2.51 + sens * 0.09),
        );
        fil(&mut couture, de, vers, 0.00011);
    }
    at.poser("couture", &couture, 18.25, [0.066, 0.057, 0.048]);
}

pub fn creer() -> Vec<Peau> {
    const METAL: V = [0.30, 0.295, 0.28];
    const OMBRE: V = [0.105, 0.083, 0.068];
    let [haut, face] = axes();
    let mut at = Atelier {
        peaux: Vec::new(),
        haut,
        face,
    };
    jante(&mut at);
    let (mut poli, mut creux) = (Vec::new(), Vec::new());
    let droite = [
        [0.016, -0.024],
        [0.031, -0.019],
        [0.111, -0.001],
        [0.126, 0.002],
        [0.126, 0.015],
        [0.111, 0.0215],
        [0.044, 0.0195],
        [0.018, 0.024],
    ];
    // Faces relevées vers les prises, braquage toujours nul.
    let relever = |haut: f64, bas: f64| -> [[f64; 2]; 8] {
        std::array::from_fn(|i| [droite[i][0], droite[i][1] + if i < 4 { bas } else { haut }])
    };
    let t = branche(
        &relever(0.0028, 0.0097),
        [0.044, 0.006],
        &mut poli,
        &mut creux,
    );
    at.poser("branche-droite", &t, 1.125, METAL);
    let mut gauche = relever(0.0042, 0.0103).map(|p| [-p[0], p[1]]);
    gauche.reverse();
    let t = branche(&gauche, [-0.044, 0.006], &mut poli, &mut creux);
    at.poser("branche-gauche", &t, 1.125, METAL);
    let bas = [
        [-0.022, -0.019],
        [-0.009, -0.111],
        [-0.006, -0.126],
        [0.006, -0.126],
        [0.009, -0.111],
        [0.022, -0.019],
    ];
    let t = branche(&bas, [0., -0.038], &mut poli, &mut creux);
    at.poser("branche-bas", &t, 1.125, METAL);

    let flasque = |profil: &[[f64; 2]]| ovale(&tourner(profil, 64, 0., false), 1.034, 0.97, 0.0005);
    let mut corps = flasque(&[
        [0., -0.007],
        [0.0304, -0.007],
        [0.0312, -0.0062],
        [0.0312, 0.0008],
    ]);
    poli.extend(flasque(&[
        [0.0312, 0.0008],
        [0.03069, 0.00160],
        [0.02996, 0.002],
    ]));
    corps.extend(flasque(&[[0.02996, 0.002], [0., 0.002]]));
    at.poser("flasque", &corps, 1.125, [0.25, 0.245, 0.23]);

    // Gorge sous le cache, épaulement poli, puis face tournée en un seul plan.
    let cache = |profil: &[[f64; 2]]| tourner(profil, 48, -0.0005, true);
    creux.extend(cache(&[
        [0.02255, 0.00195],
        [0.02215, 0.00218],
        [0.0217, 0.00290],
    ]));
    poli.extend(cache(&[
        [0.0217, 0.00290],
        [0.0211, 0.00381],
        [0.0201, 0.00424],
    ]));
    let mut bouchon = vec![[0.0201, 0.00424]];
    for i in 1..=30 {
        let i = f64::from(i);
        let part = (i + 0.054 * sin(i * 2.45) * sin(PI * i / 30.)) / 30.;
        let strie = 0.00000020 * cos(2.17 * i) * sin(PI * part);
        bouchon.push([
            0.0201 * (1. - part),
            0.0047 - 0.00046 * pow(1. - part, 1.62) + strie,
        ]);
    }
    at.poser("bouchon", &cache(&bouchon), 1.125, [0.30, 0.28, 0.25]);
    for i in 0..6 {
        let a = PI / 2. + f64::from(i) * TAU / 6.;
        let (cx, cy) = (0.0263 * cos(a) * 1.034, 0.0263 * sin(a) * 0.97 + 0.0005);
        let t = vis(cx, cy, f64::from(i) * 0.29, &mut poli);
        at.poser(&format!("vis-{}", i + 1), &t, 1.125, OMBRE);
    }
    at.poser("portees", &creux, 1.125, OMBRE);
    at.poser("chanfreins", &poli, 1.25, [0.334, 0.316, 0.31]);
    let moyeu = [
        [0., -0.056],
        [0.020, -0.056],
        [0.026, -0.045],
        [0.027, -0.007],
        [0., -0.007],
    ];
    at.poser("moyeu", &tourner(&moyeu, 32, 0., false), 7.375, [0.012; 3]);
    let colonne = [[0., -0.153], [0.012, -0.153], [0.012, -0.052], [0., -0.052]];
    at.poser(
        "colonne",
        &tourner(&colonne, 24, 0., false),
        1.125,
        [0.13; 3],
    );
    at.peaux
}
