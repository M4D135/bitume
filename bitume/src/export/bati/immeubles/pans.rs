//! Pans de mur : ce qu'une arête montre au-dessus des voisins qu'elle touche, puis les portes de plain-pied.
use super::tirages::{Entrees, devantures, entrees, travees};
use super::{Immeuble, P2, PortesPosees, Voisin, vrai};
use crate::circuit::{max, min};

/// Écart admis entre le seuil d'une porte ou d'un garage et le sol devant lui ; une vitrine, dont l'allège monte à
/// 42 cm, en supporte un peu plus. Au-delà de `SEUIL_PIRE`, ou d'un tiers de vitrines mal posées, la rue est trop
/// en pente pour un commerce.
const SEUIL: f64 = 0.40;
const SEUIL_VITRINE: f64 = 0.60;
const SEUIL_PIRE: f64 = 1.2;

/// Tranche d'un mur entre deux coupes : pied et haut à ses deux bords.
#[derive(Clone, Copy, Debug)]
pub(super) struct Colonne {
    pub ta: f64,
    pub tb: f64,
    pub la: f64,
    pub lb: f64,
    pub ua: f64,
    pub ub: f64,
}
/// Colonnes contiguës devant les mêmes voisins. Chaque pan a son abscisse et sa longueur, donc ses propres travées :
/// aucune baie n'est tranchée à la limite d'un toit.
#[derive(Clone, Debug)]
pub(super) struct Pan {
    /// Voisins du pan, par rang croissant.
    cle: Vec<usize>,
    pub contre: Vec<Voisin>,
    pub t0: f64,
    pub t1: f64,
    pub colonnes: Vec<Colonne>,
}

/// Balayage d'une arête par colonnes, entre le pied (ou le voisin) et le haut.
pub(super) fn decouper(immeubles: &[Immeuble], i: usize, j: usize) -> Vec<Pan> {
    let (im, e) = (&immeubles[i], &immeubles[i].aretes[j]);
    let pt = |t: f64| -> P2 { [e.a[0] + e.u[0] * t, e.a[1] + e.u[1] * t] };
    // Les coupes forment un ensemble : zéro n'y a pas de signe, et tous les NaN n'en font qu'un.
    let mut coupes: Vec<f64> = Vec::new();
    let mut couper = |t: f64| {
        let t = if t.is_nan() { f64::NAN } else { t + 0. };
        if !coupes.iter().any(|c| c.to_bits() == t.to_bits()) {
            coupes.push(t);
        }
    };
    couper(0.);
    couper(e.l);
    if let Some(pli) = im.pli(e.a, e.b) {
        couper(pli * e.l);
    }
    for v in &e.voisins {
        couper(v.t0);
        couper(v.t1);
        if let Some(k) = immeubles[v.im].pli(pt(v.t0), pt(v.t1)) {
            couper(v.t0 + k * (v.t1 - v.t0));
        }
    }
    coupes.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    // Pas de colonne de moins de 3 cm : la coupe la plus proche l'absorbe.
    let mut ts: Vec<f64> = Vec::new();
    for t in coupes {
        let n = ts.len();
        if n == 0 || t - ts[n - 1] >= 0.03 {
            ts.push(t);
        } else if t == e.l && n > 1 {
            ts[n - 1] = t;
        }
    }
    if ts.last() != Some(&e.l) {
        ts.push(e.l);
    }
    // Un voisin porté ne cache que sa hauteur : sous lui, le mur forme un second rang de pans.
    let mut rangs: Vec<Vec<Pan>> = Vec::new();
    for bornes in ts.windows(2) {
        let (ta, tb) = (bornes[0], bornes[1]);
        if tb - ta < 0.002 {
            continue;
        }
        let milieu = (ta + tb) / 2.;
        let contre: Vec<Voisin> = (e.voisins.iter())
            .filter(|v| v.t0 <= milieu && v.t1 >= milieu)
            .copied()
            .collect();
        let bas = |t: f64| {
            contre.iter().fold(im.base, |y, v| {
                let o = &immeubles[v.im];
                if o.porte { y } else { max(y, o.haut(pt(t))) }
            })
        };
        let mut morceaux = vec![Colonne {
            ta,
            tb,
            la: bas(ta),
            lb: bas(tb),
            ua: im.haut(pt(ta)),
            ub: im.haut(pt(tb)),
        }];
        for o in contre.iter().map(|v| &immeubles[v.im]).filter(|o| o.porte) {
            let doubles = morceaux.iter().flat_map(|m| {
                [
                    Colonne {
                        la: max(m.la, o.haut(pt(ta))),
                        lb: max(m.lb, o.haut(pt(tb))),
                        ..*m
                    },
                    Colonne {
                        ua: min(m.ua, o.base),
                        ub: min(m.ub, o.base),
                        ..*m
                    },
                ]
            });
            morceaux = (doubles.enumerate())
                .filter(|(k, m)| *k == 0 || m.ua - m.la > 0.02 || m.ub - m.lb > 0.02)
                .map(|(_, m)| m)
                .collect();
        }
        let mut cle: Vec<usize> = contre.iter().map(|v| immeubles[v.im].indice).collect();
        cle.sort_unstable();
        for (k, m) in morceaux.into_iter().enumerate() {
            if rangs.len() <= k {
                rangs.push(Vec::new());
            }
            let pans = &mut rangs[k];
            let suite = pans
                .last()
                .is_some_and(|p| p.cle == cle && !(ta - p.t1 > 0.01));
            if !suite {
                pans.push(Pan {
                    cle: cle.clone(),
                    contre: contre.clone(),
                    t0: ta,
                    t1: tb,
                    colonnes: Vec::new(),
                });
            }
            if let Some(pan) = pans.last_mut() {
                pan.t1 = tb;
                pan.colonnes.push(m);
            }
        }
    }
    rangs.into_iter().flatten().collect()
}

/// Mur ou pan dégagé devant lequel chercher le sol.
#[derive(Clone, Copy)]
struct Seuil {
    a: P2,
    u: P2,
    n: P2,
    l: f64,
}
/// Le rez-de-chaussée est à la médiane du sol devant l'immeuble : dans une rue en pente, une porte tirée au hasard
/// flottait ou s'enterrait. L'entrée glisse d'une travée à l'autre jusqu'à trouver son sol ; un mur qui n'en a aucun
/// garde ses seules fenêtres.
pub(super) fn poser_portes(
    im: &mut Immeuble,
    terrain: &dyn Fn(f64, f64) -> Option<f64>,
    stats: &mut PortesPosees,
) {
    let sol = im.sol;
    let ecart_au = |e: &Seuil, t: f64, demi: f64| {
        let mut pire = 0.;
        for k in [-0.9, 0., 0.9] {
            let x = e.a[0] + e.u[0] * (t + k * demi) + 0.5 * e.n[0];
            let z = e.a[1] + e.u[1] * (t + k * demi) + 0.5 * e.n[1];
            if let Some(y) = terrain(x, z) {
                pire = max(pire, (y - sol).abs());
            }
        }
        pire
    };
    let rues: Vec<usize> = (0..im.aretes.len())
        .filter(|&i| im.aretes[i].rue && im.aretes[i].libre)
        .collect();
    let seuil = |i: usize| {
        let e = &im.aretes[i];
        Seuil {
            a: e.a,
            u: e.u,
            n: e.n,
            l: e.l,
        }
    };
    // Pans dégagés des autres murs : même droite, abscisse propre.
    let autres: Vec<Seuil> = (im.aretes.iter())
        .filter(|e| !e.rue || !e.libre)
        .flat_map(|e| {
            (e.pans.iter().filter(|q| q.contre.is_empty())).map(|q| Seuil {
                a: [e.a[0] + e.u[0] * q.t0, e.a[1] + e.u[1] * q.t0],
                u: e.u,
                n: e.n,
                l: q.t1 - q.t0,
            })
        })
        .collect();
    let milieu = |v: &Entrees, k: f64| v.v.marge + (k + 0.5) * v.v.pas;
    let bonne_porte = |e: &Seuil, v: &Entrees| {
        v.possible && ecart_au(e, milieu(v, v.porte), min(0.65, 0.5 * (v.v.pas - 0.5))) <= SEUIL
    };
    let bon_garage = |e: &Seuil, v: &Entrees| {
        ecart_au(e, milieu(v, v.garage), min(1.25, 0.5 * (v.v.pas - 0.4))) <= SEUIL
    };
    let mut commerce = im.commerce;
    let vitrines = |commerce: bool| commerce && vrai(im.niveaux) && im.rdc >= 2.9;
    if vitrines(commerce) {
        let mut pieds = Vec::new();
        for &i in &rues {
            let (e, v) = (seuil(i), travees(im, im.aretes[i].l));
            let n = if v.utile >= 1.1 {
                devantures(v.nombre)
            } else {
                0.
            };
            let pas = v.utile / n;
            let mut k = 0.;
            while k < n {
                pieds.push(ecart_au(&e, v.marge + (k + 0.5) * pas, 0.5 * pas - 0.28));
                k += 1.;
            }
        }
        let mauvaises = pieds.iter().filter(|&&y| y > SEUIL_VITRINE).count();
        if pieds.iter().any(|&y| y > SEUIL_PIRE) || mauvaises as f64 > pieds.len() as f64 / 3. {
            commerce = false;
            stats.vitrines_retirees += pieds.len();
        }
    }
    let boutiques = vitrines(commerce);
    let mut meilleur: Option<(u32, u32)> = None;
    for d in 0..8 {
        if boutiques {
            break;
        }
        let mut note = 0;
        for &i in &rues {
            let (e, v) = (seuil(i), entrees(im, im.aretes[i].l, d));
            if bonne_porte(&e, &v) {
                note += 2;
            }
            if v.garage >= 0. && bon_garage(&e, &v) {
                note += 1;
            }
        }
        if meilleur.is_none_or(|m| note > m.1) {
            meilleur = Some((d, note));
        }
    }
    let entree = meilleur.map_or(0, |m| m.0);
    if entree != 0 {
        stats.decalees += 1;
    }
    // Le garage vaut pour tout l'immeuble, la porte pour chaque mur sur rue.
    let mut garages = true;
    let mut sans_porte = vec![false; im.aretes.len()];
    for &i in &rues {
        let (e, v) = (seuil(i), entrees(im, im.aretes[i].l, entree));
        sans_porte[i] = !boutiques && !bonne_porte(&e, &v);
        if boutiques {
            continue;
        }
        if sans_porte[i] {
            stats.sans += 1;
        } else {
            stats.portes += 1;
        }
        if !sans_porte[i] && v.garage >= 0. && !bon_garage(&e, &v) {
            garages = false;
        }
    }
    for &i in &rues {
        let v = entrees(im, im.aretes[i].l, entree);
        if !boutiques && !sans_porte[i] && garages && v.garage >= 0. {
            stats.garages += 1;
        }
    }
    // Murs hors rue : une porte de service sur quatre, si toutes ont leur sol.
    let arriere = autres.iter().all(|e| {
        let v = entrees(im, e.l, entree);
        !v.arriere || !v.possible || bonne_porte(e, &v)
    });
    if arriere {
        let portes = autres.iter().filter(|e| {
            let v = entrees(im, e.l, entree);
            v.arriere && v.possible
        });
        stats.arriere += portes.count();
    }
    (im.commerce, im.entree, im.garages, im.arriere) = (commerce, entree, garages, arriere);
    for (e, sans) in im.aretes.iter_mut().zip(sans_porte) {
        e.sans_porte = sans;
    }
}
