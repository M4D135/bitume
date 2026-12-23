//! Portes de contrôle de la Route sans fin, tous les 1 500 m d'abscisse absolue.
//! Portage de route/Portiques.hpp.
use super::calcul::{Calcul, HAUT, V3, max};
use super::piste::{Circuit, repere};
use super::stations::{self, Ouvrage};
use super::{Lot, Monde};

const AMBRE: V3 = V3::new(0.98, 0.74, 0.14);
const ANTHRACITE: V3 = V3::new(0.10, 0.12, 0.15);

/// Pose les portes puis les stations de la fenêtre.
pub fn installer<C: Calcul>(monde: &mut Monde, c: &Circuit) {
    let Some(origine) = c.points.first().map(|p| p.distance) else {
        return;
    };
    let numero = (((origine + 10.) / 1500.).ceil() as i32).max(1);
    let mut s = C::somme(1500., numero as f32, -origine);
    while s < c.longueur - 8. {
        porte::<C>(monde, c, s);
        if s + 1500. == s {
            break;
        }
        s += 1500.;
    }
    stations::installer::<C>(monde, c);
}

fn porte<C: Calcul>(monde: &mut Monde, c: &Circuit, s: f32) {
    let point = c.position::<C>(s);
    let cadre = repere::<C>(
        &point,
        c.position::<C>(s + 1.).axe() - c.position::<C>(s - 1.).axe(),
    );
    let droit = C::normaliser(V3 { y: 0., ..cadre.d });
    let avant = C::croix(HAUT, droit);
    let mut porte = Ouvrage::<C>::nouveau(monde, cadre.p, [avant, HAUT, droit]);
    let largeur = point.demi_largeur;
    let (mut gauche, mut droite) = (largeur + 1.8, largeur + 1.8);
    // Une porte peut chevaucher une bretelle : garder la traverse au-dessus des deux voies
    // et le poteau hors de l'atelier.
    for st in c.stations.iter().filter(|st| s >= st.debut && s <= st.fin) {
        let pied = if st.cote < 0. {
            &mut gauche
        } else {
            &mut droite
        };
        *pied = st.bord::<C>(s, largeur) + 1.8;
        if (s - st.s_box).abs() < 12. {
            *pied = max(*pied, st.d_box.abs() + 11.);
        }
    }
    let v = V3::new;
    for pied in [-gauche, droite] {
        let sol = C::somme(cadre.d.y, pied, -0.4);
        porte.bloc(
            v(0., (6.8 + sol) * 0.5, pied),
            v(0.55, 6.8 - sol, 0.55),
            v(0.16, 0.19, 0.23),
            0.,
        );
        porte.bloc(v(0., 2.6, pied), v(0.66, 0.42, 0.66), AMBRE, 0.4);
    }
    let centre = (droite - gauche) * 0.5;
    let longueur = gauche + droite;
    porte.bloc(
        v(0., 6.9, centre),
        v(0.78, 1.05, longueur + 0.7),
        v(0.11, 0.14, 0.18),
        0.,
    );
    let bandeau = v(0.06, 0.62, longueur + 0.2);
    porte.bloc(v(-0.42, 6.9, centre), bandeau, AMBRE, 1.4);
    porte.bloc(v(0.42, 6.9, centre), bandeau, v(0.24, 0.92, 0.56), 1.);
    porte.fin_solides();
    // Le damier suit le dévers de la chaussée.
    porte.axes = [cadre.a, cadre.h, cadre.d];
    let pas = C::somme(2., largeur, -0.8) / 10.;
    for k in 0..10 {
        let d = C::somme(k as f32 + 0.5, pas, 0.4 - largeur);
        let teinte = if k % 2 != 0 { AMBRE } else { ANTHRACITE };
        porte.bloc(v(0., 0.016, d), v(0.85, 0.024, pas), teinte, 0.);
    }
    let (debut, solides) = (porte.debut, porte.solides);
    monde.lots.push(Lot {
        centre: cadre.p,
        rayon: max(18., max(gauche, droite) + 6.),
        debut,
        nb: monde.sol.len() - debut,
        arbres: monde.arbres.len(),
        prairie: monde.prairie.len(),
        solides,
        ..Lot::default()
    });
}
