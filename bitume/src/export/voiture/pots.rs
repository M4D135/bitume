//! Pots de la version Metal : tubes hauts écartés du capot, brides, lèvres et chambres.
use super::modele::AVANCE_ROBE;
use crate::export::outils::*;

/// Embouchure d’un pot : x, y, z et rayon.
pub type Sortie = [f64; 4];
/// Tubes hauts puis bas, gauche puis droite. Les buses d’origine à 215 mm traversaient le capot.
pub fn sorties() -> [Sortie; 4] {
    let haute = |z: f64| [-1.42 + AVANCE_ROBE, 0.575, z, 0.052];
    let basse = |z: f64| [-1.82 + AVANCE_ROBE, 0.16, z, 0.033];
    [haute(-0.295), haute(0.295), basse(-0.36), basse(0.36)]
}

/// Tourne un profil (x, rayon) autour de l’axe du pot.
fn revolution(y: f64, z: f64, profil: &[[f64; 2]]) -> Vec<Triangle> {
    const N: u32 = 32;
    let mut t = Vec::new();
    for w in profil.windows(2) {
        let ([xa, ra], [xb, rb]) = (w[0], w[1]);
        let d = hypot2(xb - xa, rb - ra);
        let anneau = |x: f64, r: f64, j: u32| {
            let a = 2. * PI * f64::from(j % N) / f64::from(N);
            let (c, s) = (cos(a), sin(a));
            let normale = [(rb - ra) / d, (xa - xb) * c / d, (xa - xb) * s / d];
            ([x, y + r * c, z + r * s], normale)
        };
        for j in 0..N {
            let (a, b) = (anneau(xa, ra, j), anneau(xb, rb, j));
            let (c, e) = (anneau(xb, rb, j + 1), anneau(xa, ra, j + 1));
            if rb != 0. {
                t.push([a.0, b.0, c.0, a.1, b.1, c.1]);
            }
            if ra != 0. {
                t.push([a.0, c.0, e.0, a.1, c.1, e.1]);
            }
        }
    }
    t
}

/// Remplace les pots de la carrosserie par ceux de la version Metal.
pub(super) fn monter(formes: &mut Formes, pieces: &mut Vec<Piece>) -> Result<(), String> {
    let rang = |pieces: &[Piece], nom: &str| {
        let forme = format!("bitume-{nom}");
        let rang = pieces.iter().position(|p| p.forme == forme);
        rang.ok_or_else(|| format!("Échappement absent {nom}"))
    };
    for nom in ["echappements-interieurs", "echappements-levres"] {
        let i = rang(pieces, nom)?;
        let mut f = formes.0[&pieces[i].forme].clone();
        let tous = f.triangles.len();
        f.triangles
            .retain(|t| t[0][1] * f.taille[1] + f.centre[1] < 0.40);
        if f.triangles.is_empty() || f.triangles.len() == tous {
            return Err(format!("Pots bas introuvables dans {nom}"));
        }
        pieces[i].forme += "-bas";
        formes.0.insert(pieces[i].forme.clone(), f);
    }
    let [x, y, z, r] = sorties()[1];
    let mut paire = |nom: &str, faces: Vec<Triangle>, source: &Piece| {
        let f = formes.enregistrer(&format!("{nom}-metal"), &deux_cotes(faces));
        Piece {
            forme: format!("bitume-{nom}-metal"),
            p: f.centre,
            s: f.taille,
            r: [0.; 3],
            ..source.clone()
        }
    };
    // Les coudes sortent du flanc du bloc ; le dernier tronçon est coaxial avec la bride.
    let coudes = [
        [-0.545, 0.383, 0.18],
        [-0.55, 0.431, z - 0.044],
        [-0.58, 0.454, z],
        [-0.635, 0.539, z],
        [-0.682, y, z],
        [-0.708, y, z],
        [-0.738, y, z],
    ];
    let options = Options {
        cotes: 16,
        pas: 3,
        bouts: false,
        ..NODE
    };
    let rayons = [0.028, 0.029, 0.031, 0.035, 0.041, 0.043, 0.046];
    let i = rang(pieces, "collecteurs")?;
    pieces[i] = paire(
        "collecteurs",
        tube_libre(&coudes, &rayons, options),
        &pieces[i],
    );
    let bride = [
        [-0.734, 0.040],
        [-0.734, 0.057],
        [-0.737, 0.060],
        [-0.749, 0.060],
        [-0.752, 0.057],
        [-0.752, r],
    ];
    let i = rang(pieces, "brides-turbos")?;
    pieces[i] = paire("brides-turbos", revolution(y, z, &bride), &pieces[i]);
    let i = rang(pieces, "echappements-hauts")?;
    let source = pieces[i].clone();
    let corps = revolution(y, z, &[[-0.752, r], [x + 0.003, r]]);
    pieces[i] = Piece {
        couleur: [0.39, 0.33, 0.28],
        ..paire("echappements-hauts", corps, &source)
    };
    let levre = [
        [x + 0.003, r],
        [x + 0.001, r + 0.001],
        [x, r],
        [x, r - 0.003],
        [x + 0.002, r - 0.004],
    ];
    pieces.push(paire("levres-hautes", revolution(y, z, &levre), &source));
    // Le conduit s’assombrit ; son fond en retrait occulte le collecteur.
    let chambre = [
        [x + 0.002, r - 0.004],
        [x + 0.084, r - 0.006],
        [x + 0.118, 0.027],
        [x + 0.136, 0.],
    ];
    pieces.push(Piece {
        mat: 7.,
        couleur: [0.008, 0.006, 0.005],
        ..paire("chambres-hautes", revolution(y, z, &chambre), &source)
    });
    Ok(())
}
