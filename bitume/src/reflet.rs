//! Etalement.hpp et MasqueReflet.hpp. Découper le reflet sous le capot,
//! la cuve et les pneus avant, en gardant la marge lue par le film d'eau.
use ferro::fmath::v8::log2;
use ferro_rendu::V4;
type Place = [f32; 2];
const CAPOT: [Place; 12] = [
    [-0.592, -0.55],
    [0.592, -0.55],
    [0.592, -0.54],
    [0.246, -0.22],
    [0.186, -0.17],
    [0.120, -0.13],
    [0.045, -0.09],
    [-0.045, -0.09],
    [-0.120, -0.13],
    [-0.186, -0.17],
    [-0.246, -0.22],
    [-0.592, -0.54],
];
const CUVE: [Place; 6] = [
    [-0.30, -1.2],
    [0.30, -1.2],
    [0.39, -0.86],
    [0.39, -0.36],
    [-0.39, -0.36],
    [-0.39, -0.86],
];

#[unsafe(no_mangle)]
pub extern "C" fn bitume_filtre_reflet(image: f32) -> f32 {
    let texels = (0.8 * (0.056 + 0.056) / 8. * image).max(1.);
    // texels vaut au moins 1. exp2 d'un entier est exact : poser l'exposant.
    let niveau = (log2(f64::from(texels)) as f32).ceil() as u32;
    let puissance = if niveau > 127 {
        f32::INFINITY
    } else {
        f32::from_bits((niveau + 127) << 23)
    };
    1.5 * puissance + 4.
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_marge_reflet(pic: f32, horizon: f32, hauteur: f32, image: f32) -> f32 {
    let monte = (0.5 * (horizon - pic)).clamp(0., 0.056) + 0.003;
    somme(monte + 0.0107, hauteur, bitume_filtre_reflet(image))
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_colonnes_reflet(largeur: f32, image: f32) -> f32 {
    somme(0.0068, largeur, bitume_filtre_reflet(image))
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_lignes_reflet(hauteur: f32, image: f32) -> f32 {
    somme(0.059 + 0.0107, hauteur, bitume_filtre_reflet(image))
}

#[inline]
pub(crate) fn somme(a: f32, b: f32, c: f32) -> f32 {
    #[cfg(target_os = "macos")]
    {
        a.mul_add(b, c)
    }
    #[cfg(not(target_os = "macos"))]
    {
        a * b + c
    }
}

#[derive(Clone, Copy)]
struct Contour {
    points: [Place; 80],
    n: usize,
}
impl Contour {
    fn vide() -> Self {
        Self {
            points: [[0.; 2]; 80],
            n: 0,
        }
    }
    fn ajouter(&mut self, p: Place) {
        if self.n < self.points.len() {
            self.points[self.n] = p;
            self.n += 1;
        }
    }
    fn enveloppe(mut p: [Place; 24]) -> Self {
        p.sort_unstable_by(|a, b| {
            a[0].partial_cmp(&b[0])
                .unwrap_or(std::cmp::Ordering::Equal)
                .then_with(|| a[1].partial_cmp(&b[1]).unwrap_or(std::cmp::Ordering::Equal))
        });
        let mut c = Self::vide();
        for sens in 0..2 {
            let debut = c.n;
            for i in 0..p.len() {
                let q = p[if sens == 0 { i } else { p.len() - 1 - i }];
                while c.n >= debut + 2 {
                    let [x, y] = c.points[c.n - 2];
                    let [u, v] = c.points[c.n - 1];
                    if somme(u - x, q[1] - y, -((v - y) * (q[0] - x))) > 0. {
                        break;
                    }
                    c.n -= 1;
                }
                c.ajouter(q);
            }
            c.n -= 1;
        }
        c
    }
    fn poser(&self, marge: Place, sommets: &mut [V4; 240], nombre: &mut usize) {
        let mut reste = *self;
        for i in 0..self.n {
            let a = self.points[i];
            let b = self.points[(i + 1) % self.n];
            let (x, y) = (a[1] - b[1], b[0] - a[0]);
            let produit = |p: Place| somme(x, p[0], y * p[1]);
            let seuil = somme(y.abs(), marge[1], somme(x.abs(), marge[0], produit(a)));
            let mut coupe = Self::vide();
            for k in 0..reste.n {
                let p = reste.points[k];
                let q = reste.points[(k + 1) % reste.n];
                let (dp, dq) = (produit(p) - seuil, produit(q) - seuil);
                if dp >= 0. {
                    coupe.ajouter(p);
                }
                if (dp >= 0.) != (dq >= 0.) {
                    let t = dp / (dp - dq);
                    coupe.ajouter([somme(q[0] - p[0], t, p[0]), somme(q[1] - p[1], t, p[1])]);
                }
            }
            reste = coupe;
        }
        for k in 2..reste.n {
            if *nombre + 3 > sommets.len() {
                break;
            }
            for i in [0, k - 1, k] {
                let [x, y] = reste.points[i];
                sommets[*nombre] = V4([x, y, 1., 1.]);
                *nombre += 1;
            }
        }
    }
}

/// Les vecteurs sont dans l'ordre de Vue, puis d'Objet dans Rendu.hpp.
#[unsafe(no_mangle)]
pub extern "C" fn bitume_masque_reflet(
    entree: &[V4; 11],
    mx: f32,
    my: f32,
    sommets: &mut [V4; 240],
) -> usize {
    let [
        oeil,
        axe,
        droit,
        haut,
        decalage,
        p,
        a,
        d,
        h,
        pilote,
        debattement,
    ] = entree.map(|v| v.0);
    let marge = [mx, my];
    let ecran = |[x, y]: Place| {
        [
            somme(x, droit[3], decalage[0]),
            somme(y, haut[3], decalage[1]),
        ]
    };
    let mut nombre = 0;
    for coque in [&CAPOT[..], &CUVE[..]] {
        let mut contour = Contour::vide();
        for &q in coque {
            contour.ajouter(ecran(q));
        }
        contour.poser(marge, sommets, &mut nombre);
    }
    if pilote[1].abs() > 0.2 {
        return nombre;
    }
    let (s, c) = pilote[1].sin_cos();
    for (roue, &course) in debattement.iter().take(2).enumerate() {
        let mut devant = true;
        let points = std::array::from_fn(|i| {
            let tour = std::f32::consts::PI * (i / 2) as f32 / 11.;
            let (sin, cos) = tour.sin_cos();
            let (x, y, z) = (
                0.335 * cos,
                0.335 * sin,
                if i % 2 == 1 { 0.13 } else { -0.13 },
            );
            let avant = somme(-z, s, somme(x, c, 1.35));
            let cote = somme(x, s, somme(z, c, if roue == 1 { 0.85 } else { -0.85 }));
            let vertical = 0.345 + y + course;
            let position: [f32; 3] = std::array::from_fn(|j| {
                somme(cote, d[j], somme(vertical, h[j], somme(avant, a[j], p[j]))) - oeil[j]
            });
            let scalaire =
                |v: [f32; 4]| (position[0] * v[0] + position[1] * v[1]) + position[2] * v[2];
            let w = scalaire(axe);
            devant &= w > 0.2;
            ecran([scalaire(droit) / w, scalaire(haut) / w])
        });
        if devant {
            Contour::enveloppe(points).poser(marge, sommets, &mut nombre);
        }
    }
    nombre
}
