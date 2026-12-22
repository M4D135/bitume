//! Boîtes d'une galerie, communes au dessin et à la collision. Le tunnel historique reste construit par le décor.
use super::math::{asin, atan2, borner, cos, hypot3, min, ou_zero, sin, tan};
use super::{Cote, Couvert, Erreur, Genre, Trace, longueur, valider};

type V3 = [f64; 3];

/// Marque de collision d'une boîte.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Solide {
    pub genre: &'static str,
    pub groupe: u32,
    pub surface: Option<&'static str>,
}
/// Objet `box` du décor, toujours extérieur et de surface `object`.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Boite {
    pub p: V3,
    pub s: V3,
    pub r: V3,
    pub matiere: f64,
    pub couleur: V3,
    pub emission: Option<f64>,
    pub solide: Option<Solide>,
}
/// Objets d'un tronçon et centre du lot. La version lointaine contient les mêmes objets.
#[derive(Clone, Debug)]
pub struct Lot {
    pub objets: Vec<Boite>,
    pub x: f64,
    pub z: f64,
}
#[derive(Clone, Debug, Default)]
pub struct Galerie {
    pub lots: Vec<Lot>,
    pub lampes: Vec<V3>,
}

const BETON: V3 = [0.48, 0.49, 0.47];
const TOIT: V3 = [0.32, 0.34, 0.35];

fn norme(v: V3) -> f64 {
    hypot3(v[0], v[1], v[2])
}
fn orientation(avant: V3, haut: V3) -> V3 {
    let l = norme(avant);
    let x = avant.map(|v| v / l);
    let dot = haut[0] * x[0] + haut[1] * x[1] + haut[2] * x[2];
    let h: V3 = std::array::from_fn(|k| haut[k] - dot * x[k]);
    let n = norme(h);
    let y = h.map(|v| v / n);
    let z = [
        x[1] * y[2] - x[2] * y[1],
        x[2] * y[0] - x[0] * y[2],
        x[0] * y[1] - x[1] * y[0],
    ];
    [
        atan2(y[2], z[2]),
        -asin(borner(x[2], -1., 1.)),
        atan2(x[1], x[0]),
    ]
}
fn solide(p: V3, s: V3, r: V3, genre: &'static str, couleur: V3) -> Boite {
    Boite {
        p,
        s,
        r,
        matiere: 3.,
        couleur,
        emission: None,
        solide: Some(Solide {
            genre,
            groupe: 2,
            surface: None,
        }),
    }
}

pub fn construire_galerie(c: &Trace, t: &Couvert) -> Result<Galerie, Erreur> {
    valider(c.longueur, std::slice::from_ref(t))?;
    if t.genre != Some(Genre::Galerie) {
        return Err(Erreur::Galerie);
    }
    let mut galerie = Galerie::default();
    let debut = t.debut;
    let fin = debut + longueur(c.longueur, t);
    let ouvert = if t.ouvert == Some(Cote::Gauche) {
        -1.
    } else {
        1.
    };
    let ferme = -ouvert;
    let (m, h) = (t.mur, t.hauteur);
    // La surépaisseur de 4 cm se raccorde sur six mètres à chaque portail.
    let rehausse = |s: f64| {
        let u = borner(min(s - debut, fin - s) / 6., 0., 1.);
        0.002 + 0.038 * u * u * (3. - 2. * u)
    };
    let mut s = debut;
    let mut numero = 0;
    while s < fin {
        let suivant = min(fin, s + 6.);
        let a = c.echantillon(s);
        let b = c.echantillon(suivant);
        let q = c.echantillon((s + suivant) / 2.);
        let axe = [b.x - a.x, b.y - a.y, b.z - a.z];
        let r = orientation(axe, [0., 1., 0.]);
        let droit = [-sin(q.cap), 0., cos(q.cap)];
        let virage = atan2(sin(b.cap - a.cap), cos(b.cap - a.cap)).abs();
        let long = norme(axe) + 0.06 + 2. * (m + 0.7) * tan(min(virage / 2., 0.45));
        let milieu = [(a.x + b.x) / 2., (a.y + b.y) / 2., (a.z + b.z) / 2.];

        // Revêtement abrité, indépendant du terrain enneigé.
        let bank = ou_zero(q.devers);
        let normal = [sin(bank) * droit[0], cos(bank), sin(bank) * droit[2]];
        let (h0, h1) = (rehausse(s), rehausse(suivant));
        let axe_sol = [axe[0], axe[1] + h1 - h0, axe[2]];
        let norme_sol = norme(axe_sol);
        let tangent = axe_sol.map(|v| v / norme_sol);
        let produit = tangent.iter().zip(normal).fold(0., |s, (&v, n)| s + v * n);
        let n_sol: V3 = std::array::from_fn(|i| normal[i] - produit * tangent[i]);
        let n_longueur = norme(n_sol);
        let leve = [0., (h0 + h1) / 2., 0.];
        let centre: V3 =
            std::array::from_fn(|i| milieu[i] + leve[i] - 0.05 * n_sol[i] / n_longueur);
        let mut sol = solide(
            centre,
            [norme_sol + long - norme(axe), 0.1, 2. * m],
            orientation(axe_sol, normal),
            "sol-galerie",
            [0.20, 0.20, 0.205],
        );
        sol.matiere = 7.;
        sol.solide = Some(Solide {
            genre: "sol-galerie",
            groupe: 1,
            surface: Some("piste"),
        });

        let voute = solide(
            [milieu[0], milieu[1] + h + 0.35, milieu[2]],
            [long, 0.7, 2. * m + 1.4],
            r,
            "voute-galerie",
            TOIT,
        );
        let d = ferme * (m + 0.3);
        let y = milieu[1] - d * tan(ou_zero(q.devers));
        let mur = solide(
            [
                milieu[0] + droit[0] * d,
                y + h / 2.,
                milieu[2] + droit[2] * d,
            ],
            [long, h + 0.12, 0.6],
            r,
            "mur-galerie",
            BETON,
        );
        let mut objets = vec![sol, voute, mur];
        if numero % 2 == 0 {
            let p = [
                milieu[0] + droit[0] * ferme * (m - 0.12),
                y + h - 0.55,
                milieu[2] + droit[2] * ferme * (m - 0.12),
            ];
            objets.push(Boite {
                p,
                s: [1.1, 0.16, 0.08],
                r,
                matiere: 5.,
                couleur: [1., 0.88, 0.65],
                emission: Some(2.1),
                solide: None,
            });
            galerie.lampes.push([
                p[0] - droit[0] * ferme * 0.6,
                p[1] - 0.2,
                p[2] - droit[2] * ferme * 0.6,
            ]);
        }
        galerie.lots.push(Lot {
            objets,
            x: q.x,
            z: q.z,
        });
        s = min(fin, s + 6.);
        numero += 1;
    }
    let mut s = debut;
    loop {
        let q = c.echantillon(s);
        let d = ouvert * (m + 0.3);
        let x = q.x - sin(q.cap) * d;
        let z = q.z + cos(q.cap) * d;
        let y = q.y - d * tan(ou_zero(q.devers));
        let pilier = solide(
            [x, y + h / 2., z],
            [0.65, h + 0.12, 0.6],
            [0., -q.cap, 0.],
            "pilier-galerie",
            BETON,
        );
        galerie.lots.push(Lot {
            objets: vec![pilier],
            x: q.x,
            z: q.z,
        });
        if s == fin {
            break;
        }
        s = min(fin, s + 12.);
    }
    Ok(galerie)
}
