//! Rétroviseurs du poste : coque en goutte, jonc, glace et pied ; le jeu projette l’arrière sur la glace.
use super::Peau;
use crate::export::outils::*;

const FORME: f64 = 3.2;
const ROUGE: V = [0.62, 0.035, 0.018];
const CHROME: V = [0.72, 0.73, 0.75];

/// Repère d’une surface : largeur, hauteur, normale.
#[derive(Clone, Copy)]
struct Repere {
    centre: V,
    h: V,
    v: V,
    n: V,
}
impl Repere {
    fn glace(k: f64) -> Self {
        let (c, s, cp, sp) = (cos(0.179), sin(0.179), cos(0.12), sin(0.12));
        Self {
            centre: if k > 0. {
                [0.295, 0.557, 0.3377]
            } else {
                [0.295, 0.5605, -0.335]
            },
            h: [-k * s, 0., c],
            v: [c * sp, cp, k * s * sp],
            n: [-c * cp, sp, -k * s * cp],
        }
    }
    fn point(&self, h: f64, v: f64, d: f64) -> V {
        let travers = plus(fois(self.h, h), plus(fois(self.v, v), fois(self.n, d)));
        plus(self.centre, travers)
    }
}
fn puissance(a: f64, e: f64) -> f64 {
    if a.abs() < 1e-12 {
        0.
    } else {
        signe(a) * pow(a.abs(), e)
    }
}
fn ovale(a: f64, b: f64, t: f64) -> [f64; 2] {
    [
        a * puissance(cos(t), 2. / FORME),
        b * puissance(sin(t), 2. / FORME),
    ]
}
fn glace(r: &Repere) -> Vec<Triangle> {
    let contour: [V; 32] = std::array::from_fn(|i| {
        let [h, v] = ovale(0.0465, 0.028, 2. * PI * i as f64 / 32.);
        r.point(h, v, 0.)
    });
    (0..32)
        .map(|i| [r.centre, contour[i], contour[(i + 1) % 32], r.n, r.n, r.n])
        .collect()
}

/// Sommets partagés : une seule normale lissée par sommet, pondérée par l’aire.
#[derive(Default)]
struct Maillage {
    sommets: Vec<V>,
    faces: Vec<[usize; 3]>,
}
impl Maillage {
    fn quad(&mut self, a: usize, b: usize, c: usize, d: usize) {
        self.faces.extend([[a, b, c], [a, c, d]]);
    }
    /// Bouchon plan aux sommets propres, pour garder l’arête.
    fn boucher(&mut self, anneau: usize, cotes: usize, centre: V, devant: bool) {
        let debut = self.sommets.len();
        self.sommets
            .extend_from_within(anneau * cotes..(anneau + 1) * cotes);
        let pole = self.sommets.len();
        self.sommets.push(centre);
        for j in 0..cotes {
            let (a, b) = (debut + j, debut + (j + 1) % cotes);
            self.faces
                .push(if devant { [pole, a, b] } else { [pole, b, a] });
        }
    }
    fn triangles(&self) -> Vec<Triangle> {
        let s = &self.sommets;
        let mut normales = vec![[0.; 3]; s.len()];
        for f in &self.faces {
            let n = croix(sous(s[f[1]], s[f[0]]), sous(s[f[2]], s[f[0]]));
            for &i in f {
                normales[i] = plus(normales[i], n);
            }
        }
        let ns: Vec<V> = normales.into_iter().map(unite).collect();
        self.faces
            .iter()
            .map(|&[a, b, c]| [s[a], s[b], s[c], ns[a], ns[b], ns[c]])
            .collect()
    }
}

// Contours relevés, en mètres, dans le plan de l’épaulement à 16 mm derrière la glace.
const PROFIL_G: [[f64; 2]; 27] = [
    [-0.04893686, 0.02168914],
    [-0.05064823, 0.01500780],
    [-0.05137792, 0.00830469],
    [-0.05100590, -0.00178312],
    [-0.04966036, -0.01188463],
    [-0.04681630, -0.01869409],
    [-0.04240938, -0.02390364],
    [-0.03250790, -0.02804224],
    [-0.01606864, -0.03116857],
    [0.00042172, -0.03296847],
    [0.01698261, -0.03376822],
    [0.03028891, -0.03373594],
    [0.04023843, -0.03049407],
    [0.04683203, -0.02538033],
    [0.05288692, -0.00965047],
    [0.05341609, -0.00283586],
    [0.05191383, 0.00407744],
    [0.04800047, 0.01281376],
    [0.04244598, 0.01921444],
    [0.03557472, 0.02428699],
    [0.02536108, 0.02878846],
    [0.01185914, 0.03202440],
    [-0.00154554, 0.03387574],
    [-0.01486702, 0.03503468],
    [-0.02805645, 0.03414182],
    [-0.03457784, 0.03233563],
    [-0.04105516, 0.02985568],
];
const PROFIL_D: [[f64; 2]; 25] = [
    [-0.03826514, 0.02286670],
    [-0.04690029, 0.01462965],
    [-0.05111596, 0.00759645],
    [-0.05337298, -0.00277262],
    [-0.05284684, -0.00958281],
    [-0.04284127, -0.02816246],
    [-0.03622823, -0.03156603],
    [-0.02626114, -0.03310694],
    [-0.01300117, -0.03380527],
    [0.00354529, -0.03232462],
    [0.02001471, -0.03018346],
    [0.03315430, -0.02754400],
    [0.04308643, -0.02240047],
    [0.04855373, -0.01480563],
    [0.05041352, -0.00837333],
    [0.05176367, 0.00173131],
    [0.05181498, 0.01180893],
    [0.04989620, 0.02150343],
    [0.04493844, 0.02875044],
    [0.03852622, 0.03257967],
    [0.02542601, 0.03413876],
    [0.01223090, 0.03502277],
    [-0.00109626, 0.03385512],
    [-0.01450660, 0.03199510],
    [-0.02803175, 0.02806286],
];
/// Courbe périodique C1 passant par les points relevés.
fn profil(p: &[[f64; 2]], t: f64) -> [f64; 2] {
    let n = p.len();
    let q = t * n as f64;
    let i = q.floor() as usize;
    let u = q - i as f64;
    let (a, b, c, d) = (p[(i + n - 1) % n], p[i % n], p[(i + 1) % n], p[(i + 2) % n]);
    [0, 1].map(|j| {
        0.5 * ((2. * b[j])
            + (-a[j] + c[j]) * u
            + (2. * a[j] - 5. * b[j] + 4. * c[j] - d[j]) * u * u
            + (-a[j] + 3. * b[j] - 3. * c[j] + d[j]) * u * u * u)
    })
}
/// Coque en goutte : ouverture, épaulement galbé puis dos fermé.
fn coque(r: &Repere, k: f64) -> Vec<Triangle> {
    const NB: usize = 96;
    const SECTIONS: [[f64; 2]; 10] = [
        [0., 0.0006],
        [0.60, 0.004],
        [0.98, 0.010],
        [1., 0.016],
        [0.985, 0.026],
        [0.94, 0.038],
        [0.82, 0.051],
        [0.61, 0.061],
        [0.33, 0.066],
        [0.11, 0.068],
    ];
    let releve: &[[f64; 2]] = if k < 0. { &PROFIL_G } else { &PROFIL_D };
    let rayon = sous(r.centre, [-0.61, 0.779, 0.]);
    let distance = -scal(r.n, rayon);
    let recule = |profondeur: f64| Repere {
        centre: plus(r.centre, fois(rayon, profondeur / distance)),
        ..*r
    };
    let mut m = Maillage::default();
    for (i, [e, profondeur]) in SECTIONS.into_iter().enumerate() {
        let rr = recule(profondeur);
        for j in 0..NB {
            let [h, v] = profil(releve, j as f64 / NB as f64);
            let t = atan2(
                puissance(v / 0.033, FORME / 2.),
                puissance(h / 0.053, FORME / 2.),
            );
            let bord = ovale(0.04715, 0.02865, t);
            let perspective = (1. + profondeur / distance) / (1. + 0.016 / distance);
            let arriere = max(0., (profondeur - 0.016) / 0.053);
            let [x, y] = if i < 2 {
                [
                    bord[0] * (1. - e) + h * perspective * e,
                    bord[1] * (1. - e) + v * perspective * e,
                ]
            } else {
                [h * perspective * e, v * perspective * e]
            };
            m.sommets.push(rr.point(
                x + k * 0.002 * arriere * arriere,
                y - 0.0015 * arriere * arriere,
                0.,
            ));
        }
    }
    for i in 0..SECTIONS.len() - 1 {
        for j in 0..NB {
            let (a, b) = (i * NB + j, i * NB + (j + 1) % NB);
            m.quad(a, a + NB, b + NB, b);
        }
    }
    let pole = m.sommets.len();
    m.sommets.push(recule(0.0685).point(k * 0.002, -0.0015, 0.));
    let dernier = (SECTIONS.len() - 1) * NB;
    for j in 0..NB {
        m.faces.push([dernier + j, pole, dernier + (j + 1) % NB]);
    }
    m.triangles()
}
/// Jonc fermé, de section elliptique, balayé sur la superellipse.
fn jonc(r: &Repere, [a, b]: [f64; 2], [rayon, relief, d]: V, section: usize) -> Vec<Triangle> {
    const COTES: usize = 64;
    let mut m = Maillage::default();
    for i in 0..COTES {
        let [h, v] = ovale(a, b, 2. * PI * i as f64 / COTES as f64);
        let grad = unite([
            puissance(h / a, FORME - 1.) / a,
            puissance(v / b, FORME - 1.) / b,
            0.,
        ]);
        for j in 0..section {
            let t = 2. * PI * j as f64 / section as f64;
            let e = rayon * cos(t);
            m.sommets
                .push(r.point(h + grad[0] * e, v + grad[1] * e, d + relief * sin(t)));
        }
    }
    for i in 0..COTES {
        for j in 0..section {
            let (ni, nj) = ((i + 1) % COTES, (j + 1) % section);
            m.quad(
                i * section + j,
                ni * section + j,
                ni * section + nj,
                i * section + nj,
            );
        }
    }
    m.triangles()
}
#[derive(Clone, Copy, PartialEq)]
enum Pastille {
    Pleine,
    Col,
    Vis,
}
/// Petit volume de révolution aplati, pour les embases et les têtes de vis.
fn pastille(
    r: &Repere,
    [a, b]: [f64; 2],
    epaisseur: f64,
    cotes: usize,
    forme: Pastille,
) -> Vec<Triangle> {
    let mut profil = if forme == Pastille::Col {
        vec![
            [1., 0.],
            [0.98, epaisseur * 0.2],
            [0.78, epaisseur * 0.72],
            [0.60, epaisseur],
        ]
    } else {
        vec![
            [0.82, 0.],
            [1., epaisseur * 0.25],
            [1., epaisseur * 0.65],
            [0.84, epaisseur],
        ]
    };
    if forme == Pastille::Vis {
        profil.extend([[0.36, epaisseur], [0.36, epaisseur * 0.45]]);
    }
    let mut m = Maillage::default();
    for (i, &[e, d]) in profil.iter().enumerate() {
        for j in 0..cotes {
            let t = 2. * PI * j as f64 / cotes as f64;
            // Empreinte hexagonale creusée dans la tête.
            let hex = if forme == Pastille::Vis && i >= 4 {
                cos(PI / 6.) / cos((t + PI / 6.) % (PI / 3.) - PI / 6.)
            } else {
                1.
            };
            m.sommets
                .push(r.point(a * e * hex * cos(t), b * e * hex * sin(t), d));
        }
    }
    for i in 0..profil.len() - 1 {
        for j in 0..cotes {
            let (a0, a1) = (i * cotes + j, i * cotes + (j + 1) % cotes);
            m.quad(a0, a1, a1 + cotes, a0 + cotes);
        }
    }
    let dernier = profil.len() - 1;
    m.boucher(0, cotes, r.point(0., 0., 0.), false);
    m.boucher(dernier, cotes, r.point(0., 0., profil[dernier][1]), true);
    m.triangles()
}
/// Pied en goutte : corde allongée et flanc arrière aminci.
fn pied(points: &[V], rayons: &[f64]) -> Vec<Triangle> {
    const COTES: usize = 24;
    let fin = points.len() - 1;
    let mut m = Maillage::default();
    for (i, &p) in points.iter().enumerate() {
        let axe = unite(sous(points[fin.min(i + 1)], points[i.saturating_sub(1)]));
        let u = unite(croix([0., 1., 0.], axe));
        let v = croix(axe, u);
        for j in 0..COTES {
            let t = 2. * PI * j as f64 / COTES as f64;
            let (a, b) = (1.28, 0.93 * (1. + 0.18 * cos(t)));
            let bord = plus(
                fois(u, a * rayons[i] * cos(t)),
                fois(v, b * rayons[i] * sin(t)),
            );
            m.sommets.push(plus(p, bord));
        }
    }
    for i in 0..fin {
        for j in 0..COTES {
            let (a, b) = (i * COTES + j, i * COTES + (j + 1) % COTES);
            m.quad(a, b, b + COTES, a + COTES);
        }
    }
    m.boucher(0, COTES, points[0], false);
    m.boucher(fin, COTES, points[fin], true);
    m.triangles()
}

pub fn creer() -> Vec<Peau> {
    let mut peaux = Vec::new();
    for (cote, k) in [("g", -1.), ("d", 1.)] {
        let r = Repere::glace(k);
        let mut ajouter =
            |nom: &str, triangles: Vec<Triangle>, mat: f64, couleur: V, groupe: String| {
                peaux.push(Peau {
                    nom: format!("retroviseur-{nom}"),
                    triangles,
                    mat,
                    couleur,
                    groupe,
                });
            };
        let caisse = || "caisse".to_owned();
        ajouter(&format!("coque-{cote}"), coque(&r, k), 16., ROUGE, caisse());
        // Bord roulé assez large pour que sa face convexe accroche la lumière.
        let bord = jonc(&r, [0.0478, 0.0293], [0.00135, 0.00125, 0.00125], 6);
        ajouter(&format!("jonc-{cote}"), bord, 1.25, CHROME, caisse());
        let gorge = jonc(&r, [0.04665, 0.02815], [0.00035, 0.0004, -0.00015], 4);
        ajouter(
            &format!("gorge-{cote}"),
            gorge,
            7.25,
            [0.009, 0.008, 0.007],
            caisse(),
        );
        ajouter(
            &format!("glace-{cote}"),
            glace(&r),
            1.25,
            [0.51, 0.55, 0.57],
            format!("glace-{cote}"),
        );

        let racine = 0.75_f64.sqrt();
        let embase = Repere {
            centre: [0.275, 0.533, k * 0.2565],
            h: [1., 0., 0.],
            v: [0., k * 0.5, -racine],
            n: [0., racine, k * 0.5],
        };
        let sur = |r: &Repere, h: f64, d: f64| Repere {
            centre: r.point(h, 0., d),
            ..embase
        };
        let joint = pastille(&embase, [0.0110, 0.0080], 0.0012, 24, Pastille::Pleine);
        ajouter(
            &format!("joint-embase-{cote}"),
            joint,
            7.25,
            [0.012, 0.011, 0.010],
            caisse(),
        );
        let metal = sur(&embase, 0., 0.00085);
        let platine = pastille(&metal, [0.0105, 0.0075], 0.0031, 24, Pastille::Pleine);
        ajouter(
            &format!("embase-{cote}"),
            platine,
            1.125,
            [0.49, 0.50, 0.51],
            caisse(),
        );

        let debut = embase.point(0.001, 0., 0.0025);
        let fin = r.point(-k * 0.0505, -0.0195, -0.016);
        let axe = sous(fin, debut);
        let p1 = plus(debut, fois(axe, 1. / 3.));
        let p2 = plus(debut, fois(axe, 2. / 3.));
        let (mut points, mut rayons) = (Vec::new(), Vec::new());
        for j in 0..=8 {
            let t = f64::from(j) / 8.;
            let u = 1. - t;
            points.push([0, 1, 2].map(|i| {
                u * u * u * debut[i]
                    + 3. * u * u * t * p1[i]
                    + 3. * u * t * t * p2[i]
                    + t * t * t * fin[i]
            }));
            rayons.push(0.0046 + 0.0007 * t + 0.0004 * t * t);
        }
        ajouter(
            &format!("pied-{cote}"),
            pied(&points, &rayons),
            16.,
            ROUGE,
            caisse(),
        );
        // Le col part dans le plan de la platine ; aucun anneau suspendu sous elle.
        let col = pastille(
            &sur(&embase, 0.001, 0.00335),
            [0.0062, 0.0048],
            0.0032,
            24,
            Pastille::Col,
        );
        ajouter(&format!("collier-{cote}"), col, 1.25, CHROME, caisse());
        for (sens, bout) in [(-1., "av"), (1., "ar")] {
            let place = sur(&metal, sens * 0.0070, 0.0028);
            let vis = pastille(&place, [0.00145; 2], 0.0008, 12, Pastille::Vis);
            ajouter(
                &format!("vis-{cote}-{bout}"),
                vis,
                1.25,
                [0.42, 0.43, 0.44],
                caisse(),
            );
        }
    }
    peaux
}
