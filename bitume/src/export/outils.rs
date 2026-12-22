//! Géométrie commune aux exports : vecteurs, pièces nommées, arithmétique de Node.
//!
//! Le script d’origine tourne sous Node 24. Les fonctions `Math` viennent donc de V8, quel que soit le poste.
pub(super) use crate::circuit::{arrondi, max, min, signe};
pub(super) use ferro::carene::{
    Face, Options, Section, Triangle, V, miroir, point_section_node as point_section, profil,
};
pub(super) use ferro::fmath::{
    hypot2, hypot3,
    v8::{acos, asin, atan, atan2, cos, exp, pow, sin, tan},
};
use std::collections::HashMap;
pub(super) use std::f64::consts::PI;

pub(super) fn sous(a: V, b: V) -> V {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
pub(super) fn plus(a: V, b: V) -> V {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
pub(super) fn fois(a: V, f: f64) -> V {
    [a[0] * f, a[1] * f, a[2] * f]
}
pub(super) fn scal(a: V, b: V) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
pub(super) fn croix(a: V, b: V) -> V {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
pub(super) fn longueur(a: V) -> f64 {
    hypot3(a[0], a[1], a[2])
}
/// Vecteur unitaire ; le vecteur nul reste nul.
pub(super) fn norme(a: V) -> V {
    let l = longueur(a);
    let l = if l == 0. { 1. } else { l };
    [a[0] / l, a[1] / l, a[2] / l]
}
pub(super) fn melange(a: V, b: V, t: f64) -> V {
    [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
    ]
}
/// Colonnes : images de x, y et z par Rz·Ry·Rx.
pub(super) fn euler(rx: f64, ry: f64, rz: f64) -> [V; 3] {
    let (cx, sx, cy, sy, cz, sz) = (cos(rx), sin(rx), cos(ry), sin(ry), cos(rz), sin(rz));
    [
        [cz * cy, sz * cy, -sy],
        [cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx],
        [cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx],
    ]
}
pub(super) fn mul(m: &[V; 3], v: V) -> V {
    [
        m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2],
        m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2],
        m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2],
    ]
}
/// `Math.round(v * pas)`, clé de soudure des sommets.
pub(super) fn cle_sommet(p: V, pas: f64) -> [i64; 3] {
    p.map(|v| arrondi(v * pas) as i64)
}

pub(super) const NODE: Options = Options {
    cotes: 0,
    pas: 0,
    ferme: false,
    bouts: true,
    vif: None,
    ouverture: None,
    interieur: 0,
    node: true,
};
pub(super) fn carene(sections: &[Section], options: Options) -> Vec<Triangle> {
    ferro::carene::carene(sections, options)
}
pub(super) fn tube(points: &[V], rayon: f64, cotes: usize, pas: usize) -> Vec<Triangle> {
    tube_libre(points, &[rayon], Options { cotes, pas, ..NODE })
}
pub(super) fn tube_libre(points: &[V], rayons: &[f64], options: Options) -> Vec<Triangle> {
    ferro::carene::tube(points, rayons, options)
}
pub(super) fn lisser(faces: &[Face], vif: f64) -> Vec<Triangle> {
    ferro::carene::lisser(faces, vif)
}
pub(super) fn deux_cotes(mut t: Vec<Triangle>) -> Vec<Triangle> {
    t.extend(miroir(&t));
    t
}
/// Les mêmes triangles vus de l’autre côté.
pub(super) fn retourner(t: &Triangle) -> Triangle {
    let n = |v: V| v.map(|x| -x);
    [t[0], t[2], t[1], n(t[3]), n(t[5]), n(t[4])]
}
/// Les faces, puis les mêmes vues de l’autre côté.
pub(super) fn deux_faces(mut f: Vec<Face>) -> Vec<Face> {
    let envers: Vec<Face> = f.iter().map(|q| [q[0], q[2], q[1]]).collect();
    f.extend(envers);
    f
}
/// Texte d’un point comme clé : −0 et 0 s’écrivent pareil.
pub(super) fn cle_exacte(p: V) -> [u64; 3] {
    p.map(|v| (v + 0.).to_bits())
}
/// Échange x et y : une carène balayée à l’horizontale devient verticale.
pub(super) fn redresser(triangles: Vec<Triangle>) -> Vec<Triangle> {
    let t = |p: V| [p[1], p[0], p[2]];
    triangles
        .into_iter()
        .map(|[a, b, c, na, nb, nc]| [t(a), t(c), t(b), t(na), t(nc), t(nb)])
        .collect()
}

/// Forme ramenée au cube unité, avec sa place et sa taille.
#[derive(Clone, Debug)]
pub struct Forme {
    pub centre: V,
    pub taille: V,
    pub triangles: Vec<Triangle>,
}
impl Forme {
    pub(super) fn nouvelle(triangles: &[Triangle], bornes: Option<[V; 2]>) -> Self {
        let (triangles, centre, taille) = ferro::carene::normaliser(triangles, bornes);
        Self {
            centre,
            taille,
            triangles,
        }
    }
}

/// Registre des formes par nom.
#[derive(Default)]
pub struct Formes(pub HashMap<String, Forme>);
impl Formes {
    pub(super) fn poser(&mut self, nom: &str, triangles: &[Triangle]) {
        self.enregistrer(nom, triangles);
    }
    pub(super) fn enregistrer(&mut self, nom: &str, triangles: &[Triangle]) -> &Forme {
        self.0
            .entry(format!("bitume-{nom}"))
            .insert_entry(Forme::nouvelle(triangles, None))
            .into_mut()
    }
    /// Garde le cadre donné au lieu de celui des triangles.
    pub(super) fn poser_dans(&mut self, nom: &str, triangles: &[Triangle], bornes: [V; 2]) {
        let forme = Forme::nouvelle(triangles, Some(bornes));
        self.0.insert(format!("bitume-{nom}"), forme);
    }
}

/// Exemplaire d’une forme : ce que le jeu transmet à son moteur de rendu.
#[derive(Clone, Debug)]
pub struct Piece {
    pub forme: String,
    pub p: V,
    pub s: V,
    pub r: V,
    pub mat: f64,
    pub couleur: V,
    pub alpha: Option<f64>,
    /// Groupe animé du poste ; vide ailleurs.
    pub groupe: String,
}
/// Range un triangle dans le sens direct, contrôlé contre ses normales ; les faces nulles disparaissent.
pub(super) fn ranger(t: &mut Vec<Triangle>, [a, b, c]: Face, [na, nb, nc]: Face) {
    let f = croix(sous(b, a), sous(c, a));
    if longueur(f) < 1e-14 {
        return;
    }
    t.push(if scal(f, plus(plus(na, nb), nc)) < 0. {
        [a, c, b, na, nc, nb]
    } else {
        [a, b, c, na, nb, nc]
    });
}
/// Quadrilatère en deux triangles, par `ranger`.
pub(super) fn ranger4(t: &mut Vec<Triangle>, [a, b, c, d]: [V; 4], [na, nb, nc, nd]: [V; 4]) {
    ranger(t, [a, b, c], [na, nb, nc]);
    ranger(t, [a, c, d], [na, nc, nd]);
}
/// Vecteur unitaire par l’inverse de la longueur : l’arrondi diffère d’une division.
pub(super) fn unite(a: V) -> V {
    fois(a, 1. / longueur(a))
}
/// Produit scalaire accumulé depuis zéro : jamais −0.
pub(super) fn cumul(a: V, b: V) -> f64 {
    0. + a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
/// `Number.prototype.toFixed` : une égalité exacte monte.
pub(super) fn fixe(v: f64, chiffres: usize) -> String {
    let double = v * (1_u64 << (chiffres + 1)) as f64;
    let egalite = double.fract() == 0. && double % 2. != 0.;
    let v = if egalite {
        signe(v) * v.abs().next_up()
    } else {
        v + 0.
    };
    format!("{v:.chiffres$}")
}

/// Composante sRVB rendue linéaire.
pub(super) fn lineaire(v: f64) -> f64 {
    if v <= 0.04045 {
        v / 12.92
    } else {
        pow((v + 0.055) / 1.055, 2.4)
    }
}
/// Angles rx, ry, rz d’une matrice tenue en colonnes.
pub(super) fn angles(m: &[V; 3]) -> V {
    let s = max(-1., min(1., m[0][2]));
    let ry = -asin(s);
    if s.abs() > 1. - 1e-12 {
        [atan2(-s * m[1][0], m[1][1]), ry, 0.]
    } else {
        [atan2(m[1][2], m[2][2]), ry, atan2(m[0][1], m[0][0])]
    }
}
pub(super) fn produit(a: &[V; 3], b: &[V; 3]) -> [V; 3] {
    b.map(|c| mul(a, c))
}
/// Range des nombres en simple précision ; un nombre non fini arrête l’export.
pub(super) fn ecrire<const N: usize>(flux: &mut Vec<u8>, v: [f64; N]) -> Result<(), String> {
    for v in v {
        flux.extend(simple(v)?.to_le_bytes());
    }
    Ok(())
}
pub(super) fn simple(v: f64) -> Result<f32, String> {
    let v = v as f32;
    if v.is_finite() {
        Ok(v)
    } else {
        Err("Composante invalide".into())
    }
}
