//! Découpe exacte des peaux : une face qui traverse un plan est coupée, jamais choisie par son centre.
use crate::export::outils::*;

/// Coupe une peau selon le signe de `f` : côté négatif, côté positif, bord franc et normales interpolées.
pub(super) fn couper(triangles: &[Triangle], f: impl Fn(V) -> f64) -> [Vec<Triangle>; 2] {
    let mut cotes = [Vec::new(), Vec::new()];
    for t in triangles {
        let sommets = [0, 1, 2].map(|i| (t[i], t[3 + i], f(t[i])));
        for (cote, signe) in cotes.iter_mut().zip([-1., 1.]) {
            let mut poly = Vec::with_capacity(4);
            for i in 0..3 {
                let (a, b) = (sommets[i], sommets[(i + 1) % 3]);
                if a.2 * signe >= 0. {
                    poly.push(a);
                }
                if a.2 * b.2 < 0. {
                    let k = a.2 / (a.2 - b.2);
                    poly.push((melange(a.0, b.0, k), norme(melange(a.1, b.1, k)), 0.));
                }
            }
            if poly.len() < 3 || poly.iter().all(|q| q.2 == 0.) {
                continue;
            }
            for i in 1..poly.len() - 1 {
                let (a, b, c) = (poly[0], poly[i], poly[i + 1]);
                cote.push([a.0, b.0, c.0, a.1, b.1, c.1]);
            }
        }
    }
    cotes
}

#[cfg(test)]
mod tests {
    use super::*;
    const N: V = [0., 0., 1.];
    const T: Triangle = [[0.; 3], [2., 0., 0.], [0., 2., 0.], N, N, N];
    fn aire(t: &[Triangle]) -> f64 {
        t.iter()
            .map(|t| longueur(croix(sous(t[1], t[0]), sous(t[2], t[0]))) / 2.)
            .sum()
    }
    #[test]
    fn coupe_franche() {
        let [gauche, droite] = couper(&[T], |p| p[0] - 1.);
        assert_eq!((aire(&gauche), aire(&droite)), (1.5, 0.5));
    }
    #[test]
    fn cavite_retiree() {
        let reste = creuser(&[T], &[(0, 1., 1.), (1, -1., 1.)]);
        assert_eq!(aire(&reste), 1.5);
        let carre = [[1., -1.], [3., -1.], [3., 3.], [1., 3.]];
        assert_eq!(aire(&creuser_prisme(&[T], &carre, [0, 1], [-1., 1.])), 1.5);
    }
}
