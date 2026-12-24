//! Style, toiture et niveaux d'un immeuble, tirés de sa graine et de ce que la BD TOPO en dit.
use super::geometrie::{cadre, retrait};
use super::{
    ACROTERE, CHEMIN, COURONNEMENT, FRUIT, FRUIT_MAX, Immeuble, MONTEE_MAX, P3, PARAPET, PENTE,
    Stats, Toiture, appareil, vrai,
};
use crate::circuit::{arrondi, max, min};
use crate::decor::marseille::trianguler;
use crate::export::bati::releve::Style;
use std::f64::consts::PI;

// Albédos linéaires bornés comme sur le Web et saturés à dessein : à l'ombre, sous le seul ciel bleu, l'ocre et la
// crème tournent au gris.
const ENDUITS: [&[P3]; 10] = [
    &[
        [0.62, 0.48, 0.24],
        [0.60, 0.40, 0.28],
        [0.63, 0.55, 0.33],
        [0.56, 0.34, 0.18],
        [0.62, 0.56, 0.40],
        [0.58, 0.50, 0.36],
        [0.57, 0.44, 0.34],
        [0.61, 0.45, 0.20],
    ],
    &[
        [0.62, 0.56, 0.40],
        [0.61, 0.50, 0.30],
        [0.60, 0.45, 0.36],
        [0.58, 0.54, 0.46],
        [0.63, 0.57, 0.36],
        [0.58, 0.50, 0.36],
    ],
    &[
        [0.63, 0.60, 0.50],
        [0.60, 0.44, 0.32],
        [0.63, 0.54, 0.30],
        [0.58, 0.51, 0.38],
        [0.61, 0.42, 0.30],
    ],
    &[
        [0.63, 0.61, 0.54],
        [0.40, 0.52, 0.60],
        [0.64, 0.52, 0.18],
        [0.60, 0.36, 0.33],
        [0.58, 0.40, 0.18],
        [0.38, 0.56, 0.52],
    ],
    &[
        [0.62, 0.56, 0.40],
        [0.60, 0.48, 0.28],
        [0.59, 0.43, 0.34],
        [0.61, 0.54, 0.38],
        [0.56, 0.50, 0.40],
    ],
    &[
        [0.63, 0.59, 0.48],
        [0.62, 0.52, 0.36],
        [0.60, 0.48, 0.32],
        [0.58, 0.45, 0.34],
        [0.61, 0.55, 0.40],
    ],
    &[[0.58, 0.54, 0.45], [0.60, 0.52, 0.38], [0.62, 0.58, 0.48]],
    &[[0.62, 0.53, 0.36], [0.60, 0.50, 0.34]],
    &[[0.50, 0.50, 0.48], [0.57, 0.53, 0.45]],
    &[[0.56, 0.42, 0.31]],
];
/// Pierre blonde du quai du Port, vue de loin et souvent à contre-jour : plus rouge, sinon le ciel la verdit.
const RIVE: [P3; 4] = [
    [0.71, 0.53, 0.35],
    [0.67, 0.50, 0.33],
    [0.73, 0.56, 0.39],
    [0.69, 0.55, 0.40],
];
/// Terre cuite et gravillons restent sombres : en plein soleil, un toit plus clair sature le film.
const TUILES: [P3; 4] = [
    [0.44, 0.215, 0.14],
    [0.40, 0.19, 0.125],
    [0.47, 0.26, 0.17],
    [0.39, 0.24, 0.175],
];
const VOLETS: [P3; 7] = [
    [0.42, 0.50, 0.46],
    [0.36, 0.44, 0.52],
    [0.70, 0.70, 0.66],
    [0.16, 0.28, 0.20],
    [0.36, 0.17, 0.13],
    [0.40, 0.45, 0.60],
    [0.78, 0.77, 0.72],
];
const STORES: [P3; 6] = [
    [0.42, 0.08, 0.09],
    [0.10, 0.30, 0.18],
    [0.72, 0.66, 0.52],
    [0.12, 0.25, 0.48],
    [0.75, 0.58, 0.14],
    [0.62, 0.20, 0.10],
];
/// Étage, rez-de-chaussée, travée (m), part d'immeubles à balcons, toit plat d'office.
const GABARITS: [(f64, f64, f64, f64, bool); 10] = [
    (3.35, 4.2, 2.5, 0.62, false),
    (3.15, 3.5, 2.35, 0.25, false),
    (3.2, 3.4, 2.9, 0.45, false),
    (2.7, 2.7, 2.4, 0., false),
    (2.9, 3.0, 2.6, 0.10, false),
    (2.9, 3.2, 3.4, 1., true),
    (2.85, 3.3, 3.3, 0.5, true),
    (3.3, 4.6, 3.0, 0.3, false),
    (4.5, 4.5, 5., 0., true),
    (3.2, 3.4, 3.6, 0., false),
];

/// Tirage dans une palette. Un tirage qui déborderait n'aurait pas de teinte dans l'original.
fn tirer(im: &mut Immeuble, palette: &[P3]) -> P3 {
    let rang = (im.alea.tirer() * palette.len() as f64).floor();
    palette.get(rang as usize).copied().unwrap_or([f64::NAN; 3])
}
pub(super) fn styler(im: &mut Immeuble) {
    let (h, aire, s) = (im.h, im.aire, im.f.s);
    let secteur = [720., 1100., 1450., 2172., 2260., 2900., 5000.]
        .iter()
        .position(|&borne| s < borne)
        .unwrap_or(7) as u32;
    let plat = im.f.plat;
    let perimetre = im.aretes.iter().fold(0., |t, e| t + e.l);
    im.mitoyen = im.aretes.iter().fold(0., |t, e| t + e.couvert) / perimetre;
    let mut style = if im.f.usage == 'I' && aire > 900. && h < 9. {
        Style::Hangar
    } else {
        match secteur {
            0 if plat && h > 24. => Style::Residence,
            0 if im.f.d > 120. => Style::Pierre,
            0 => Style::Rapport,
            1 if plat && h > 12. => {
                if im.alea.tirer() < 0.5 {
                    Style::Residence
                } else {
                    Style::Filants
                }
            }
            1 if h < 9. => Style::Villa,
            1 => Style::Rapport,
            2 if plat || h > 15. => Style::Filants,
            2 if h >= 8. => Style::Trois,
            2 => Style::Village,
            3 if plat && h > 14. => Style::Filants,
            3 if h >= 7.5 => Style::Trois,
            3 if aire > 110. => Style::Villa,
            3 => Style::Village,
            4 if h < 8. => Style::Cabanon,
            4 => Style::Village,
            5 if plat && h > 14. => Style::Filants,
            5 if h < 6. && aire < 70. => Style::Cabanon,
            5 => Style::Village,
            6 if plat && h > 14. => Style::Residence,
            6 if aire > 120. && h < 14. => Style::Villa,
            6 => Style::Village,
            _ if plat && h > 24. => Style::Residence,
            _ if plat && h > 10. => Style::Filants,
            _ => Style::Villa,
        }
    };
    if let Some(genre) = im.f.genre {
        style = genre;
    }
    (im.style, im.secteur) = (style, secteur);
    let (etage, rdc, travee, balcons, terrasse) = GABARITS[style as usize];
    // Les îlots anciens des quais, fusionnés par la BD TOPO, sont couverts de tuiles.
    let ancien_quai = im.f.genre.is_none() && secteur == 0 && style == Style::Rapport;
    im.toiture = if terrasse || (plat && !ancien_quai) {
        Toiture::Plat
    } else {
        Toiture::Tuiles
    };
    im.moderne = matches!(style, Style::Filants | Style::Residence);
    im.commerce = style != Style::Hangar
        && (im.f.usage == 'C'
            || (secteur == 0 && style != Style::Residence)
            || (matches!(style, Style::Filants | Style::Village | Style::Trois)
                && im.alea.tirer() < 0.18));
    // Une rue trop en pente enterrerait une vitrine sur deux.
    if im.denivele > 1.8 {
        im.commerce = false;
    }
    if im.f.genre.is_some() {
        im.commerce = !im.f.monument
            && !im.f.rue.is_empty()
            && matches!(style, Style::Rapport | Style::Pierre);
    }
    im.balcons = im.alea.tirer() < balcons;
    im.enduit = if im.f.genre == Some(Style::Pierre) {
        tirer(im, &RIVE)
    } else {
        tirer(im, ENDUITS[style as usize])
    };
    if let Some(enduit) = im.f.enduit {
        im.enduit = enduit;
    }
    im.tuile = tirer(im, &TUILES);
    im.volet = tirer(im, &VOLETS);
    im.store = tirer(im, &STORES);
    // Tuiles de Marseille, 1900-1930.
    im.mecanique = !im.moderne && style != Style::Rapport && im.alea.tirer() < 0.3;
    im.etage0 = etage * (0.96 + 0.08 * im.alea.tirer());
    im.rdc0 = rdc * (0.95 + 0.1 * im.alea.tirer());
    im.travee = travee * (0.94 + 0.12 * im.alea.tirer());
    im.baie = (im.alea.tirer() * 8.).floor() as u32;
    if im.ouvrage {
        im.baie = if im.f.baies {
            appareil::CLOCHER
        } else if im.f.raye {
            appareil::RAYURES
        } else if im.f.resille {
            appareil::RESILLE
        } else if im.enduit[2] / im.enduit[0] > 0.9 {
            appareil::LISSE
        } else {
            appareil::FORT
        };
        im.moderne = false;
    }
    if im.f.ardoise {
        im.tuile = [0.17, 0.18, 0.205];
        im.mecanique = true;
    }
}

/// Choisit le toit et ses cotes : la hauteur du mur à la verticale d'un point du contour en dépend.
pub(super) fn couvrir(im: &mut Immeuble, stats: &mut Stats) -> Result<(), String> {
    let (h, sol) = (im.h, im.sol);
    let sommet = sol + h;
    if im.ouvrage && im.plat() {
        // Fruit : la crête d'un rempart rentre, sauf contre un voisin.
        if im.f.fruit && !im.porte && !vrai(im.mitoyen) {
            let d = min(FRUIT_MAX, FRUIT * (sommet - im.base));
            for k in [1., 0.6, 0.35] {
                if im.fruit.is_none() {
                    im.fruit = retrait(&im.p, d * k);
                }
            }
        }
        im.tri_fruit = im.fruit.as_ref().and_then(|f| trianguler(f));
        if im.tri_fruit.is_none() {
            im.fruit = None;
        }
        (im.rive, im.crete, im.egout) = (sommet, sommet, h);
        let coiffe = im.f.coiffe.filter(|&c| vrai(c));
        if coiffe.is_some() || im.f.dome {
            // Flèche de pierre ou coupole : le mur s'arrête à sa naissance.
            let rayon = (im.aire / PI).sqrt();
            im.montee = if im.f.dome {
                1.05 * rayon
            } else {
                coiffe.unwrap_or(f64::NAN)
            };
            if im.f.dome {
                im.rive = sommet - im.montee;
                im.crete = im.rive;
            }
            im.egout = im.rive - sol;
        } else {
            let fort = im.baie == appareil::FORT;
            let contour = im.fruit.as_deref().unwrap_or(&im.p);
            let q = retrait(contour, if fort { PARAPET } else { ACROTERE })
                .or_else(|| retrait(contour, ACROTERE));
            poser_anneau(im, q);
            im.dessus = if im.q.is_some() {
                sommet - if fort { CHEMIN } else { 0.5 }
            } else {
                sommet
            };
        }
        stats.toitures[2] += 1;
        return Ok(());
    }
    if im.plat() {
        im.dessus = sommet;
        let q = retrait(&im.p, ACROTERE);
        poser_anneau(im, q);
        im.crete = match im.q {
            Some(_) if im.moderne => sommet + (0.9 + 0.25 * im.alea.tirer()),
            Some(_) => sommet + (0.4 + 0.5 * im.alea.tirer()),
            None => {
                stats.sans_retrait += 1;
                sommet
            }
        };
        (im.rive, im.egout) = (im.crete, h);
        stats.toitures[2] += 1;
        return Ok(());
    }
    // Croupes sur tout le pourtour pour un immeuble isolé ou un grand îlot, deux pans à pignons mitoyens pour une
    // maison de rang.
    let libre = cadre(&im.p, None).ok_or("Emprise sans arête")?;
    let rang = im.mitoyen >= 0.18 && im.aire < 420.;
    if !rang {
        let d0 = min(7., 0.45 * libre.petit);
        for k in [1., 0.7, 0.45, 0.28] {
            let d = d0 * k;
            if d < 0.8 {
                break;
            }
            let Some(q) = retrait(&im.p, d) else {
                continue;
            };
            let Some(tri) = trianguler(&q) else {
                continue;
            };
            let montee = min(h * MONTEE_MAX, d * PENTE);
            im.toiture = Toiture::Croupes;
            (im.q, im.tri_q) = (Some(q), tri);
            (im.recul, im.montee) = (d, montee);
            (im.rive, im.egout) = (sommet - montee, h - montee);
            break;
        }
    }
    if im.toiture == Toiture::Croupes {
        stats.toitures[0] += 1;
        return Ok(());
    }
    // Faîtage parallèle à la façade sur rue, sinon à la plus longue arête libre.
    let plus_longue = |garder: &dyn Fn(&super::Arete) -> bool| {
        let mut guide: Option<&super::Arete> = None;
        for e in im.aretes.iter().filter(|e| garder(e)) {
            if guide.is_none_or(|g| e.l > g.l) {
                guide = Some(e);
            }
        }
        guide.map(|g| g.u)
    };
    let guide = plus_longue(&|e| e.rue).or_else(|| plus_longue(&|e| e.libre));
    let r = match guide {
        Some(u) => cadre(&im.p, Some(u)).ok_or("Emprise sans arête")?,
        None => libre,
    };
    let montee = min(h * MONTEE_MAX, r.demi * PENTE);
    im.toiture = Toiture::DeuxPans;
    (im.montee, im.pente) = (montee, montee / r.demi);
    (im.rive, im.egout) = (sommet - montee, h - montee);
    im.cadre = Some(r);
    stats.toitures[1] += 1;
    Ok(())
}
/// Garde l'anneau intérieur s'il se découpe en triangles.
fn poser_anneau(im: &mut Immeuble, q: Option<Vec<[f64; 2]>>) {
    match q.and_then(|q| Some((trianguler(&q)?, q))) {
        Some((tri, q)) => (im.q, im.tri_q) = (Some(q), tri),
        None => im.q = None,
    }
}

/// Niveaux : le rez-de-chaussée puis des étages égaux, de 2,5 à 5 m, jusqu'au couronnement. Une maison basse n'a
/// que son rez-de-chaussée.
pub(super) fn etager(im: &mut Immeuble) {
    let utile = im.egout - COURONNEMENT;
    let rdc = min(im.rdc0, utile);
    let reste = utile - rdc;
    let mut n = arrondi(reste / im.etage0);
    if n > 0. && reste / n < 2.5 {
        n = (reste / 2.5).floor();
    }
    if n > 0. && reste / n > 4.3 && reste / (reste / 4.3).ceil() >= 2.5 {
        n = (reste / 4.3).ceil();
    }
    n = if im.ouvrage { 0. } else { min(n, 15.) };
    im.niveaux = n;
    im.rdc = if vrai(n) {
        rdc
    } else {
        max(1.4, min(utile, 6.))
    };
    im.etage = if vrai(n) { reste / n } else { im.etage0 };
}
