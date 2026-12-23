//! Pierre sous les accotements qui flottent au-dessus du terrain.
use super::super::calcul::Vecteur;
use super::super::nappe::{Atelier, PAS, PlageSoutenement};
use super::super::{Nappe, marseille};
use super::axe::Index;
use super::outils::melange;
use super::route::Rive;
use super::terrain::{Mailles, Terrain};
use crate::circuit::{Parcours, max, min};

/// Abscisses, de 0 à 1, où l'arête `ab` croise les lignes et les diagonales de la grille : le pied suit chaque face.
fn decouper(g: &Mailles, a: Vecteur, b: Vecteur) -> Vec<f64> {
    let (u0, v0) = ((a[0] - g.x0) / g.pas, (a[2] - g.z0) / g.pas);
    let (du, dv) = ((b[0] - a[0]) / g.pas, (b[2] - a[2]) / g.pas);
    let mut ts = vec![0., 1.];
    for (origine, pente) in [(u0, du), (v0, dv)] {
        if pente.abs() > 1e-9 {
            let fin = origine + pente;
            let mut k = min(origine, fin).floor() + 1.;
            while k < max(origine, fin) {
                ts.push((k - origine) / pente);
                k += 1.;
            }
        }
    }
    ts.sort_by(f64::total_cmp);
    for k in 1..ts.len() {
        let (t0, t1) = (ts[k - 1], ts[k]);
        let t = (t0 + t1) / 2.;
        let (i, j) = ((u0 + du * t).floor(), (v0 + dv * t).floor());
        let impaire = (i as i64 + j as i64) & 1 != 0;
        let montante = (g.alterne && impaire) != g.inversees;
        let signe = if montante { 1. } else { -1. };
        let pente = du + signe * dv;
        if pente.abs() < 1e-9 {
            continue;
        }
        let cible = if montante { i + j + 1. } else { i - j };
        let coupe = (cible - (u0 + signe * v0)) / pente;
        if coupe > t0 + 1e-8 && coupe < t1 - 1e-8 {
            ts.push(coupe);
        }
    }
    ts.sort_by(f64::total_cmp);
    let mut precedent = f64::NEG_INFINITY;
    ts.retain(|&t| t - std::mem::replace(&mut precedent, t) > 1e-8);
    ts
}

/// Habille chaque jupe dont le pied reste au-dessus du sol dessiné. Ponts, couverts, sauts et autres branches exclus.
pub(super) fn poser(
    c: &Parcours,
    route: &[Nappe],
    rives: &[Vec<Rive>],
    terrain: &Terrain,
    index: &Index,
) -> Vec<Nappe> {
    if c.partition == "ovale-des-forges" {
        return Vec::new();
    }
    let mailles = terrain.mailles();
    let ouvrages: Vec<[f64; 2]> = (c.couverts.iter().chain(&c.ponts))
        .map(|o| [o.debut, o.fin])
        .chain(c.sauts.iter().map(|s| [s.debut, s.fin]))
        .chain((marseille::ouvrages(c).iter()).map(|(_, z)| [z.debut, z.fin]))
        .collect();
    (route.iter().zip(rives))
        .filter_map(|(n, rives)| habiller(c, n, rives, terrain, index, &mailles, &ouvrages))
        .collect()
}
fn habiller(
    c: &Parcours,
    source: &Nappe,
    rives: &[Rive],
    terrain: &Terrain,
    index: &Index,
    mailles: &Mailles,
    ouvrages: &[[f64; 2]],
) -> Option<Nappe> {
    let mut nap = Atelier::neuf();
    let mut plages = Vec::new();
    let point = |rang: u32| {
        let s = &source.sommets[PAS * rang as usize..];
        [0, 1, 2].map(|k| f64::from(s[k]))
    };
    for rive in rives {
        let ouvrage = |o: &[f64; 2]| rive.fin > o[0] - c.pas && rive.debut < o[1] + c.pas;
        if ouvrages.iter().any(ouvrage) {
            continue;
        }
        let (a, b) = (point(rive.a), point(rive.b));
        let [sonde_a, sonde_b] = [a, b].map(|p| terrain.sol_rendu(p[0], p[2]));
        if sonde_a.is_finite()
            && sonde_b.is_finite()
            && a[1] - sonde_a < 0.30
            && b[1] - sonde_b < 0.30
        {
            continue;
        }
        let (dx, dz) = (b[0] - a[0], b[2] - a[2]);
        let longueur = c.maths.hypot(dx, dz);
        if longueur < 1e-6 {
            continue;
        }
        // Une autre branche ne doit jamais être traversée par un habillage.
        if [a, melange(a, b, 0.5), b]
            .iter()
            .any(|p| index.interroger(p[0], p[2], 60.).d < c.largeur / 2. + 3.2)
        {
            continue;
        }
        let normale = [-rive.cote * dz / longueur, 0., rive.cote * dx / longueur];
        for t in decouper(mailles, a, b).windows(2) {
            let (haut_a, haut_b) = (melange(a, b, t[0]), melange(a, b, t[1]));
            let [sol_a, sol_b] = [haut_a, haut_b].map(|p| terrain.sol_rendu(p[0], p[2]));
            if !sol_a.is_finite()
                || !sol_b.is_finite()
                || (haut_a[1] <= sol_a && haut_b[1] <= sol_b)
            {
                continue;
            }
            let pied = |h: Vecteur, sol: f64| [h[0], min(h[1], sol - 0.06), h[2]];
            let (bas_a, bas_b) = (pied(haut_a, sol_a), pied(haut_b, sol_b));
            let ids = [haut_a, haut_b, bas_b, bas_a]
                .map(|p| nap.sommet(p, normale, 9., [0.38, 0.36, 0.32]));
            let mut triangle = |a: usize, b: usize, c: usize| {
                let (b, c) = if rive.cote < 0. { (b, c) } else { (c, b) };
                nap.indices.extend([ids[a], ids[b], ids[c]]);
            };
            if haut_b[1] - bas_b[1] > 1e-6 {
                triangle(0, 1, 2);
            }
            if haut_a[1] - bas_a[1] > 1e-6 {
                triangle(0, 2, 3);
            }
            plages.push(PlageSoutenement {
                debut: rive.debut + (rive.fin - rive.debut) * t[0],
                fin: rive.debut + (rive.fin - rive.debut) * t[1],
                cote: rive.cote,
            });
        }
    }
    if nap.indices.is_empty() {
        return None;
    }
    let mut nappe = nap.finir(c.maths, "soutenement", true);
    nappe.soutenements = plages;
    Some(nappe)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn decoupe_sur_les_lignes_et_la_diagonale() {
        let g = Mailles {
            x0: 0.,
            z0: 0.,
            pas: 10.,
            alterne: false,
            inversees: false,
        };
        assert_eq!(
            decouper(&g, [0., 0., 5.], [20., 0., 5.]),
            [0., 0.25, 0.5, 0.75, 1.]
        );
    }
}
