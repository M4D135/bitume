//! Archipel du Frioul et île d'If : nappes de calcaire et de garrigue, forts, murs et bâti.
//! Traduit de `src/marseille-frioul.js`.
use super::donnees::{Archipel, Edifice, Grille, archipel};
use super::maths::{Triangle, V, face, hypot2, hypot3, max, min, sin};
use super::objet::{FLOTTANTS, Forme, Groupe, Loin, Nappe, Objet, Origine, Surface};

/// Mailles par côté de nappe.
const TUILE: usize = 12;
const PIERRE: V = [0.80, 0.76, 0.66];
const FACADE: V = [0.86, 0.82, 0.74];
const TOIT: V = [0.64, 0.62, 0.58];

fn hache(x: f64, z: f64) -> f64 {
    let s = sin(x * 127.1 + z * 311.7) * 43758.5453;
    s - s.floor()
}
fn bruit(x: f64, z: f64) -> f64 {
    let (i, j) = (x.floor(), z.floor());
    let (u, v) = (x - i, z - j);
    let su = u * u * (3. - 2. * u);
    let sv = v * v * (3. - 2. * v);
    (hache(i, j) * (1. - su) + hache(i + 1., j) * su) * (1. - sv)
        + (hache(i, j + 1.) * (1. - su) + hache(i + 1., j + 1.) * su) * sv
}
fn lisse(a: f64, b: f64, x: f64) -> f64 {
    let t = min(1., max(0., (x - a) / (b - a)));
    t * t * (3. - 2. * t)
}
/// Calcaire presque blanc, garrigue rase sur les replats, rocher mouillé au ras de l'eau.
fn couleur(x: f64, z: f64, y: f64, ny: f64) -> V {
    let n1 = bruit(x * 0.012, z * 0.012);
    let n2 = bruit(x * 0.035 + 7.1, z * 0.035 - 3.3);
    let sec = [0.74 + n1 * 0.10, 0.72 + n1 * 0.09, 0.66 + n1 * 0.08];
    let garrigue = 0.55 * lisse(0.80, 0.95, ny) * lisse(3., 12., y) * lisse(0.35, 0.75, n2);
    let mouille = 1. - lisse(0.4, 2.4, y);
    const GARRIGUE: V = [0.42, 0.44, 0.31];
    const MOUILLE: V = [0.52, 0.50, 0.46];
    std::array::from_fn(|k| {
        let c = sec[k] + (GARRIGUE[k] - sec[k]) * garrigue;
        c + (MOUILLE[k] - c) * mouille * 0.6
    })
}
fn altitude(g: &Grille, x: f64, z: f64) -> Option<f64> {
    let (fi, fj) = ((x - g.x0) / g.pas, (z - g.z0) / g.pas);
    let (i, j) = (fi.floor(), fj.floor());
    let dedans = i >= 0. && j >= 0. && i < g.nx as f64 - 1. && j < g.nz as f64 - 1.;
    dedans.then(|| g.interpoler((i as usize, j as usize), fi - i, fj - j))
}

/// Matière d'un lot de formes.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Matiere {
    Pierre,
    Facades,
    Toits,
}
#[derive(Clone, Debug)]
pub struct Frioul {
    grilles: [Grille; 2],
    formes: Vec<(Matiere, Forme)>,
}
/// Triangles par île et par matière, dans l'ordre de leur première demande.
#[derive(Default)]
struct Lots(Vec<((bool, Matiere), Vec<Triangle>)>);
impl Lots {
    fn lot(&mut self, x: f64, matiere: Matiere) -> &mut Vec<Triangle> {
        // L'île d'If est à l'est, Ratonneau et Pomègues à l'ouest.
        let cle = (x > -4000., matiere);
        let place = (self.0.iter().position(|(k, _)| *k == cle)).unwrap_or_else(|| {
            self.0.push((cle, Vec::new()));
            self.0.len() - 1
        });
        &mut self.0[place].1
    }
    fn edifice(&mut self, f: &Edifice) {
        let Some(&[x, _]) = f.sommets.first() else {
            return;
        };
        let (murs, toit) = if f.pierre {
            (Matiere::Pierre, Matiere::Pierre)
        } else {
            (Matiere::Facades, Matiere::Toits)
        };
        let (bas, haut) = (f.sol - 2., f.sol + f.hauteur);
        let t = self.lot(x, murs);
        for (k, a) in f.sommets.iter().enumerate() {
            let b = f.sommets[(k + 1) % f.sommets.len()];
            let (pied_a, crete_a) = ([a[0], bas, a[1]], [a[0], haut, a[1]]);
            let (pied_b, crete_b) = ([b[0], bas, b[1]], [b[0], haut, b[1]]);
            face(t, pied_a, crete_a, crete_b);
            face(t, pied_a, crete_b, pied_b);
        }
        let t = self.lot(x, toit);
        for i in &f.triangles {
            let [a, b, c] = i.map(|i| [f.sommets[i][0], haut, f.sommets[i][1]]);
            face(t, a, c, b);
        }
    }
    /// Mur de 1,6 m d'épaisseur, du pied à la crête, avec son chaperon.
    fn mur(&mut self, points: &[[f64; 4]]) {
        let Some(&[x, ..]) = points.first() else {
            return;
        };
        let t = self.lot(x, Matiere::Pierre);
        for paire in points.windows(2) {
            let ([ax, az, ay, ya], [bx, bz, by, yb]) = (paire[0], paire[1]);
            let (dx, dz) = (bx - ax, bz - az);
            let l = hypot2(dx, dz);
            if l < 0.05 {
                continue;
            }
            let (ox, oz) = (-dz / l * 0.8, dx / l * 0.8);
            // x, z, pied, crête
            let q = [
                [ax + ox, az + oz, ya, ay],
                [bx + ox, bz + oz, yb, by],
                [bx - ox, bz - oz, yb, by],
                [ax - ox, az - oz, ya, ay],
            ];
            for e in 0..4 {
                let (a, b) = (q[e], q[(e + 1) % 4]);
                let (pied_a, crete_a) = ([a[0], a[2], a[1]], [a[0], a[3], a[1]]);
                let (pied_b, crete_b) = ([b[0], b[2], b[1]], [b[0], b[3], b[1]]);
                face(t, pied_a, pied_b, crete_b);
                face(t, pied_a, crete_b, crete_a);
            }
            let q = q.map(|p| [p[0], p[3], p[1]]);
            face(t, q[0], q[1], q[2]);
            face(t, q[0], q[2], q[3]);
        }
    }
}

impl Frioul {
    pub fn charger() -> Option<Self> {
        let Archipel {
            grilles,
            edifices,
            murs,
        } = archipel()?;
        let mut lots = Lots::default();
        edifices.iter().for_each(|f| lots.edifice(f));
        murs.iter().for_each(|m| lots.mur(m));
        let formes = (lots.0.iter())
            .filter_map(|((if_, matiere), triangles)| {
                let ile = if *if_ { "if" } else { "frioul" };
                let lot = match matiere {
                    Matiere::Pierre => "pierre",
                    Matiere::Facades => "facades",
                    Matiere::Toits => "toits",
                };
                let forme = Forme::nouvelle(format!("marseille-frioul-{ile}-{lot}"), triangles)?;
                Some((*matiere, forme))
            })
            .collect();
        Some(Self { grilles, formes })
    }
    /// Formes à enregistrer auprès du moteur, dans l'ordre d'origine.
    pub fn formes(&self) -> impl Iterator<Item = &Forme> {
        self.formes.iter().map(|(_, f)| f)
    }
    /// Altitude des îles, rien hors de leurs grilles.
    pub fn hauteur(&self, x: f64, z: f64) -> Option<f64> {
        self.grilles.iter().find_map(|g| altitude(g, x, z))
    }

    /// Nappes du relief : seules les mailles qui sortent de l'eau sont émises.
    pub fn nappes(&self, niveau_mer: f64) -> Vec<Nappe> {
        let mut liste = Vec::new();
        for g in &self.grilles {
            for tj in (0..g.nz.saturating_sub(1)).step_by(TUILE) {
                for ti in (0..g.nx.saturating_sub(1)).step_by(TUILE) {
                    liste.extend(nappe(g, ti, tj, niveau_mer));
                }
            }
        }
        liste
    }

    pub(super) fn poser(&self, groupes: &mut Vec<Groupe>) {
        for (matiere, f) in &self.formes {
            let (mat, couleur) = match matiere {
                Matiere::Pierre => (23.375, PIERRE),
                Matiere::Facades => (22.25, FACADE),
                Matiere::Toits => (22.375, TOIT),
            };
            groupes.push(Groupe {
                origine: Origine::Frioul,
                objets: vec![Objet::bati(
                    f.nom.clone(),
                    f.centre,
                    f.taille,
                    mat,
                    couleur,
                    "marseille-frioul",
                )],
                loin: Loin::Memes,
                x: f.centre[0],
                z: f.centre[2],
            });
        }
    }
}

fn nappe(g: &Grille, ti: usize, tj: usize, niveau_mer: f64) -> Option<Nappe> {
    let h = |i: usize, j: usize| f64::from(g.h[j * g.nx + i]);
    let nx = TUILE.min(g.nx - 1 - ti);
    let nz = TUILE.min(g.nz - 1 - tj);
    let colonnes = nx + 1;
    let mut indices = Vec::new();
    for j in 0..nz {
        for i in 0..nx {
            let (a, b) = (ti + i, tj + j);
            let haut = max(
                max(h(a, b), h(a + 1, b)),
                max(h(a, b + 1), h(a + 1, b + 1)),
            );
            if haut > niveau_mer + 0.05 {
                let v00 = (j * colonnes + i) as u32;
                let v10 = v00 + colonnes as u32;
                indices.extend([v00, v10, v00 + 1, v10, v10 + 1, v00 + 1]);
            }
        }
    }
    if indices.is_empty() {
        return None;
    }
    let mut sommets = Vec::with_capacity(colonnes * (nz + 1) * FLOTTANTS);
    let (mut bas, mut haut) = (f64::INFINITY, f64::NEG_INFINITY);
    for gj in tj..=tj + nz {
        for gi in ti..=ti + nx {
            let y = h(gi, gj);
            let ax = h(gi.saturating_sub(1), gj) - h((gi + 1).min(g.nx - 1), gj);
            let ay = 2. * g.pas;
            let az = h(gi, gj.saturating_sub(1)) - h(gi, (gj + 1).min(g.nz - 1));
            let l = hypot3(ax, ay, az);
            let [ax, ay, az] = [ax / l, ay / l, az / l];
            let x = g.x0 + gi as f64 * g.pas;
            let z = g.z0 + gj as f64 * g.pas;
            let [r, v, b] = couleur(x, z, y, ay);
            sommets.extend([x, y, z, ax, ay, az, 0., 0., 0., 25., r, v, b].map(|v| v as f32));
            bas = if y < bas { y } else { bas };
            haut = if y > haut { y } else { haut };
        }
    }
    let cx = g.x0 + (ti as f64 + nx as f64 / 2.) * g.pas;
    let cz = g.z0 + (tj as f64 + nz as f64 / 2.) * g.pas;
    Some(Nappe {
        sommets,
        indices,
        centre: [cx, (bas + haut) / 2., cz],
        rayon: hypot3(nx as f64 * g.pas, haut - bas, nz as f64 * g.pas) / 2.,
        herbe: Vec::new(),
        surface: Surface::Panorama,
    })
}
