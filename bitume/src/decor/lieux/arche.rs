//! Arches au-dessus de la route et appui des pierres sur les faces du sol.
use super::formes::{self, ARCHE_NATURELLE, GALETS};
use super::{Lieux, bas_de};
use crate::circuit::{max, min};
use crate::decor::calcul::{Vecteur, minimum, moins};
use crate::decor::nappe::PAS;
use crate::decor::{Cadre, Limites, Nappe, Objet, Solide, Terrain};
use std::sync::Arc;

/// Triangle du sol : emprise, premier sommet, côtés en plan et pentes.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Face {
    pub x0: f64,
    pub x1: f64,
    pub z0: f64,
    pub z1: f64,
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub ux: f64,
    pub uz: f64,
    pub vx: f64,
    pub vz: f64,
    pub det: f64,
    pub dx: f64,
    pub dz: f64,
}
impl Face {
    fn contient(&self, x: f64, z: f64) -> bool {
        let u = ((x - self.x) * self.vz - (z - self.z) * self.vx) / self.det;
        let v = (self.ux * (z - self.z) - self.uz * (x - self.x)) / self.det;
        x >= self.x0
            && x <= self.x1
            && z >= self.z0
            && z <= self.z1
            && u >= -1e-7
            && v >= -1e-7
            && u + v <= 1.0000001
    }
    fn altitude(&self, x: f64, z: f64) -> f64 {
        self.y + (x - self.x) * self.dx + (z - self.z) * self.dz
    }
}

/// Triangles du sol et de l'accotement autour de l'arche. Le relief bilinéaire du paysage peut passer au-dessus ou
/// au-dessous de ces faces.
fn sol_sous_arche(terrain: &dyn Terrain, cx: f64, cz: f64, rayon: f64) -> Vec<Face> {
    let mut faces = Vec::new();
    let nappes = terrain.nappes().unwrap_or_default();
    for n in nappes.iter().chain(terrain.nappes_route()) {
        if !matches!(n.genre, "terrain" | "accotement")
            || (n.centre[0] - cx).abs() > n.rayon + rayon
            || (n.centre[2] - cz).abs() > n.rayon + rayon
        {
            continue;
        }
        faces.extend(
            n.indices
                .chunks_exact(3)
                .filter_map(|t| face(n, t, cx, cz, rayon)),
        );
    }
    faces
}
fn face(n: &Nappe, coins: &[u32], cx: f64, cz: f64, rayon: f64) -> Option<Face> {
    let sommet = |k: usize| {
        let debut = PAS * coins[k] as usize;
        n.sommets.get(debut..debut + PAS)
    };
    let (a, b, c) = (sommet(0)?, sommet(1)?, sommet(2)?);
    let point = |s: &[f32]| -> Vecteur { std::array::from_fn(|k| f64::from(s[k])) };
    let (p, q, r) = (point(a), point(b), point(c));
    let ([ux, uy, uz], [vx, vy, vz]) = (moins(q, p), moins(r, p));
    let bornes = |k: usize| (min(min(p[k], q[k]), r[k]), max(max(p[k], q[k]), r[k]));
    let ((x0, x1), (z0, z1)) = (bornes(0), bornes(2));
    if x1 < cx - rayon || x0 > cx + rayon || z1 < cz - rayon || z0 > cz + rayon {
        return None;
    }
    let det = ux * vz - uz * vx;
    // La matière 12 est l'eau.
    if det.abs() < 1e-8 || [a, b, c].iter().all(|s| s[9] == 12.) {
        return None;
    }
    Some(Face {
        x0,
        x1,
        z0,
        z1,
        x: p[0],
        y: p[1],
        z: p[2],
        ux,
        uz,
        vx,
        vz,
        det,
        dx: (uy * vz - vy * uz) / det,
        dz: (ux * vy - vx * uy) / det,
    })
}
fn altitude_site(faces: &[Face], x: f64, z: f64) -> f64 {
    let mut h = f64::NEG_INFINITY;
    for f in faces {
        if f.contient(x, z) {
            h = max(h, f.altitude(x, z));
        }
    }
    h
}

/// Appui d'un convexe sur l'arête `axe` d'un triangle. `points` : coordonnées barycentriques et hauteur. La coupe du
/// convexe est l'enveloppe des intersections de ses cordes ; son maximum est un sommet ou une extrémité de l'arête.
fn appui_arete(points: &[[f64; 4]], axe: usize, mut appui: f64) -> f64 {
    let suivant = (axe + 1) % 3;
    let (mut gauche, mut droite, mut coupe) = (Vec::new(), Vec::new(), Vec::new());
    for p in points {
        if p[axe] < 0. {
            gauche.push(p);
        } else if p[axe] > 0. {
            droite.push(p);
        } else {
            coupe.push([p[suivant], p[3]]);
        }
    }
    for a in &gauche {
        for b in &droite {
            let t = a[axe] / (a[axe] - b[axe]);
            coupe.push([
                a[suivant] + t * (b[suivant] - a[suivant]),
                a[3] + t * (b[3] - a[3]),
            ]);
        }
    }
    coupe.sort_by(|a, b| {
        if a[0] == b[0] {
            (b[1] + 0.).total_cmp(&(a[1] + 0.))
        } else {
            a[0].total_cmp(&b[0])
        }
    });
    let mut enveloppe: Vec<[f64; 2]> = Vec::new();
    for p in coupe {
        if enveloppe.last().is_some_and(|b| b[0] == p[0]) {
            continue;
        }
        while let [.., a, b] = enveloppe[..] {
            if (b[0] - a[0]) * (p[1] - b[1]) < (b[1] - a[1]) * (p[0] - b[0]) {
                break;
            }
            enveloppe.pop();
        }
        enveloppe.push(p);
    }
    for (i, b) in enveloppe.iter().enumerate() {
        if b[0] >= 0. && b[0] <= 1. {
            appui = max(appui, b[1]);
        }
        let Some(a) = i.checked_sub(1).map(|i| enveloppe[i]) else {
            continue;
        };
        for t in [0., 1.] {
            if a[0] < t && b[0] > t {
                appui = max(appui, a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]));
            }
        }
    }
    appui
}
/// Hauteur à laquelle un convexe centré en (x, z) touche le triangle, si elle dépasse `appui`.
fn appui_sur_face(f: &Face, x: f64, z: f64, sommets: &[Vecteur], mut appui: f64) -> f64 {
    let mut points = Vec::with_capacity(sommets.len());
    let mut maxi = [f64::NEG_INFINITY; 3];
    let mut mini = [f64::INFINITY; 3];
    let mut borne = f64::NEG_INFINITY;
    for p in sommets {
        let (xx, zz) = (x + p[0] - f.x, z + p[2] - f.z);
        let h = f.y + f.dx * xx + f.dz * zz - p[1];
        let u = (xx * f.vz - zz * f.vx) / f.det;
        let v = (f.ux * zz - f.uz * xx) / f.det;
        let b = [u, v, 1. - u - v, h];
        points.push(b);
        borne = max(borne, h);
        if minimum(&b[..3]) >= -1e-8 {
            appui = max(appui, h);
        }
        for k in 0..3 {
            mini[k] = min(mini[k], b[k]);
            maxi[k] = max(maxi[k], b[k]);
        }
    }
    if borne <= appui + 1e-7 || minimum(&maxi) < 0. {
        return appui;
    }
    for k in 0..3 {
        if mini[k] < 0. && maxi[k] >= 0. {
            appui = appui_arete(&points, k, appui);
        }
    }
    appui
}

/// Matière et couleur des piliers.
pub(super) type Piliers = Option<(f64, Vecteur)>;
/// Aspect d'une arche : forme, hauteur, épaisseur, matière et couleur.
#[derive(Clone, Copy, Debug)]
pub struct Modele {
    pub forme: &'static str,
    pub haut: f64,
    pub epais: f64,
    pub mat: f64,
    pub couleur: Vecteur,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Arche {
    /// Vide quand aucun appui complet n'a été trouvé.
    pub objets: Vec<Objet>,
    pub cx: f64,
    pub cz: f64,
    pub portee: f64,
    pub hauteur: f64,
    pub sommet: f64,
    /// Sol dessiné autour d'une arche naturelle.
    pub sol: Option<Vec<Face>>,
}

impl Lieux {
    pub fn arche_route(
        &self,
        f: &Cadre,
        lim: &Limites,
        terrain: &dyn Terrain,
        modele: &Modele,
        piliers: Piliers,
    ) -> Arche {
        let &Modele {
            haut, epais, mat, ..
        } = modele;
        let lim_g = lim.gauche(f.i, 13.) + 3.2;
        let lim_d = lim.droite(f.i, 13.) + 3.2;
        let dec = (lim_d - lim_g) * 0.5;
        let mut portee = lim_g + lim_d + 6.5;
        let (cx, cz) = (f.x + f.r[0] * dec, f.z + f.r[2] * dec);
        let rot = [0., -f.a, 0.];
        let y_sol = min(
            min(f.y, terrain.sol(f.x - f.r[0] * lim_g, f.z - f.r[2] * lim_g)),
            terrain.sol(f.x + f.r[0] * lim_d, f.z + f.r[2] * lim_d),
        );
        let mut hauteur = max(haut, (f.y - y_sol) + 12.5);
        let mut sommet = y_sol + hauteur - 1.2;
        let mut arche = Objet::neuf(
            modele.forme,
            [cx, y_sol + hauteur * 0.5 - 0.6, cz],
            [epais, hauteur, portee],
            rot,
            mat,
            modele.couleur,
        );
        let mut sol = None;
        if modele.forme == ARCHE_NATURELLE {
            let faces = sol_sous_arche(terrain, cx, cz, portee / 2. + 65.);
            // Le faîte garde sa cote de dégagement ; les deux pieds descendent dans la roche mère.
            sommet = max(f.y + haut, sommet + 0.6);
            let limite = portee + 64.;
            while portee <= limite {
                if let Some(h) = self.hauteur_appuyee(
                    f,
                    terrain,
                    &faces,
                    [cx, cz, epais, portee],
                    hauteur,
                    sommet,
                ) {
                    hauteur = h;
                    break;
                }
                portee += 4.;
            }
            sol = Some(faces);
            if portee > limite {
                return Arche {
                    objets: Vec::new(),
                    cx,
                    cz,
                    portee,
                    hauteur,
                    sommet,
                    sol,
                };
            }
            arche.s[1] = hauteur;
            arche.s[2] = portee;
            arche.p[1] = sommet - hauteur * 0.5;
            arche.solide = Some(Solide {
                maillage: Some(Arc::clone(&self.arche)),
                ..Solide::obstacle("arche-rocheuse")
            });
        }
        let mut objets = vec![arche];
        if let Some((mat, couleur)) = piliers {
            for (sens, limite) in [(-1., lim_g), (1., lim_d)] {
                let point = |d: f64| {
                    [
                        f.x + f.r[0] * sens * (limite + d),
                        f.z + f.r[2] * sens * (limite + d),
                    ]
                };
                let [px, pz] = point(2.2);
                let py = bas_de(f, terrain, px, pz) - 2.;
                let ph = (sommet + 0.4) - py;
                objets.push(
                    Objet::neuf(
                        "box",
                        [px, py + ph * 0.5, pz],
                        [epais * 1.25, ph, 5.2],
                        rot,
                        mat,
                        couleur,
                    )
                    .solide("pilier-lieu"),
                );
                // Culée ancrée dans le terrain.
                let [ax, az] = point(8.);
                let ay = bas_de(f, terrain, ax, az) - 2.5;
                let ah = max(4., (sommet - 2.2) - ay);
                objets.push(
                    Objet::neuf(
                        GALETS[0],
                        [ax, ay + ah * 0.5, az],
                        [epais * 2.2, ah, 11.5],
                        rot,
                        9.,
                        couleur,
                    )
                    .solide("culée-lieu"),
                );
            }
        }
        Arche {
            objets,
            cx,
            cz,
            portee,
            hauteur,
            sommet,
            sol,
        }
    }

    /// Hauteur qui enfonce tous les points des pieds dans le sol ; `None` si l'un d'eux tombe hors du sol dessiné.
    fn hauteur_appuyee(
        &self,
        f: &Cadre,
        terrain: &dyn Terrain,
        faces: &[Face],
        [cx, cz, epais, portee]: [f64; 4],
        mut hauteur: f64,
        sommet: f64,
    ) -> Option<f64> {
        let (ca, sa) = (self.maths.cos(f.a), self.maths.sin(f.a));
        let maillage = terrain.nappes().is_some();
        for pied in &self.pieds {
            let (dx, dz) = (pied[0] * epais, pied[2] * portee);
            let (x, z) = (cx + ca * dx - sa * dz, cz + sa * dx + ca * dz);
            let sol = if maillage {
                altitude_site(faces, x, z)
            } else {
                terrain.sol(x, z)
            };
            if !sol.is_finite() {
                return None;
            }
            hauteur = max(hauteur, (sommet - sol + 0.85) / (0.5 - pied[1]));
        }
        Some(hauteur)
    }

    /// Pose une pierre sur le sol dessiné, en l'écartant de la route mètre par mètre jusqu'à trouver un appui.
    pub fn appuyer_eboulis(
        &self,
        faces: &[Face],
        pierre: &mut Objet,
        axe: Vecteur,
        cote: f64,
    ) -> bool {
        let m = self.maths;
        let Some(forme) = self.forme(&pierre.forme) else {
            return false;
        };
        let (co, si) = (pierre.r.map(|a| m.cos(a)), pierre.r.map(|a| m.sin(a)));
        let sommets: Vec<Vecteur> = formes::points(forme)
            .0
            .into_iter()
            .map(|p| {
                let [x, y, z] = std::array::from_fn(|k| p[k] * pierre.s[k]);
                let (y1, z1) = (co[0] * y - si[0] * z, si[0] * y + co[0] * z);
                let x2 = co[1] * x + si[1] * z1;
                [
                    co[2] * x2 - si[2] * y1,
                    si[2] * x2 + co[2] * y1,
                    -si[1] * x + co[1] * z1,
                ]
            })
            .collect();
        let rayon = m.norme(pierre.s) / 2.;
        for recul in 0..=16 {
            let d = cote * f64::from(recul);
            let (x, z) = (pierre.p[0] + d * axe[0], pierre.p[2] + d * axe[2]);
            let mut appui = f64::NEG_INFINITY;
            for f in faces {
                if f.x1 < x - rayon || f.x0 > x + rayon || f.z1 < z - rayon || f.z0 > z + rayon {
                    continue;
                }
                appui = appui_sur_face(f, x, z, &sommets, appui);
            }
            if appui.is_finite() {
                pierre.p = [x, appui + 0.006, z];
                return true;
            }
        }
        false
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    /// Triangle horizontal à 2 m, d'un mètre de côté.
    fn plat() -> Face {
        Face {
            x0: 0.,
            x1: 1.,
            z0: 0.,
            z1: 1.,
            x: 0.,
            y: 2.,
            z: 0.,
            ux: 1.,
            uz: 0.,
            vx: 0.,
            vz: 1.,
            det: 1.,
            dx: 0.,
            dz: 0.,
        }
    }
    #[test]
    fn appui_au_sommet_et_sur_l_arete() {
        // Pointe au-dessus du triangle, puis corde qui le traverse sans qu'aucun sommet y tombe.
        let pointe = [[0., -0.5, 0.]];
        let h = appui_sur_face(&plat(), 0.2, 0.2, &pointe, f64::NEG_INFINITY);
        assert_eq!(h, 2.5);
        let corde = [[-2., -0.5, 0.], [2., -0.5, 0.], [0., 1., 0.]];
        let h = appui_sur_face(&plat(), 0.2, 0.2, &corde, f64::NEG_INFINITY);
        assert!((h - 2.5).abs() < 1e-12);
    }
    #[test]
    fn un_nombre_infini_ne_bloque_pas_le_tri() {
        let points = [
            [-1., f64::NAN, 1., 0.],
            [1., f64::INFINITY, 0., 1.],
            [0., 0.5, 0.5, 2.],
        ];
        appui_arete(&points, 0, 0.);
    }
}
