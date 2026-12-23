//! Lecture de la piste et de ses abords : virages, croisements, vues dégagées et feuillages.
use super::Voiture;
use super::ramure::Ramure;
use crate::geometrie_piste::calcul::{Calcul, V3, borner, longueur, max, min};
use crate::geometrie_piste::{Abords, Piste, courbure};
use std::collections::HashMap;
use std::marker::PhantomData;

/// Piste et abords, prêtés à chaque appel : la Route sans fin change de fenêtre en chemin.
#[derive(Clone, Copy, Default, Debug)]
pub struct Decor<'a> {
    pub piste: Piste<'a>,
    pub abords: Abords<'a>,
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Virage {
    pub sommet: f32,
    pub nom: &'static str,
}
#[derive(Clone, Default, Debug)]
pub struct Terrain<C> {
    pub virages: Vec<Virage>,
    /// Sommets de l'axe d'où un autre tronçon est trop proche.
    pub croisements: Vec<bool>,
    calcul: PhantomData<C>,
}

/// Suite de courbure de même sens.
struct Lobe {
    debut: usize,
    fin: usize,
    sens: f32,
    angle: f32,
    pic: f32,
    sommet: usize,
}
fn nommer(rayon: f32, angle: f32, droite: bool) -> &'static str {
    let noms = if rayon <= 45. && angle >= 2. {
        ["Épingle à gauche", "Épingle à droite"]
    } else if rayon <= 85. {
        ["Gauche serrée", "Droite serrée"]
    } else {
        ["Gauche marquée", "Droite marquée"]
    };
    noms[usize::from(droite)]
}

impl<C: Calcul> Terrain<C> {
    pub fn relever(piste: &Piste) -> Self {
        let mut croisements = vec![false; piste.points.len()];
        let mut virages = vec![];
        if !piste.rails.is_empty() {
            croiser(piste, &mut croisements);
            virages = Self::virages(piste);
        }
        Self {
            virages,
            croisements,
            calcul: PhantomData,
        }
    }
    /// Même sens, rayon de 350 m au plus, deux lobes à moins de 36 m réunis. Un virage garde
    /// 180 m de rayon, 17° et 14 m au moins.
    fn virages(piste: &Piste) -> Vec<Virage> {
        let points = piste.points;
        let n = points.len();
        let pas = piste.pas();
        let mut lobes: Vec<Lobe> = vec![];
        for i in 0..n {
            let a = match i {
                0 if piste.ouvert => 0,
                0 => n - 1,
                _ => i - 1,
            };
            let b = match i + 1 < n {
                true => i + 1,
                false if piste.ouvert => i,
                false => 0,
            };
            let k = if a == b {
                0.
            } else {
                let mailles = if a == i || b == i { 1. } else { 2. };
                courbure::<C>(&points[a], &points[b], pas * mailles)
            };
            if k.abs() < 1. / 350. {
                continue;
            }
            let sens = if k > 0. { 1. } else { -1. };
            let suite = lobes
                .last_mut()
                .filter(|l| !(l.sens != sens || (i - l.fin) as f32 * pas > 36.));
            let l = match suite {
                Some(l) => l,
                None => lobes.push_mut(Lobe {
                    debut: i,
                    fin: i,
                    sens,
                    angle: 0.,
                    pic: 0.,
                    sommet: i,
                }),
            };
            l.fin = i + 1;
            l.angle = C::somme(k.abs(), pas, l.angle);
            if k.abs() > l.pic {
                l.pic = k.abs();
                l.sommet = i;
            }
        }
        lobes
            .iter()
            .filter(|l| {
                !(l.pic < 1. / 180. || l.angle < 0.3 || (l.fin - l.debut) as f32 * pas < 14.)
            })
            .map(|l| Virage {
                sommet: points[l.sommet].distance,
                nom: nommer(1. / l.pic, l.angle, l.sens > 0.),
            })
            .collect()
    }
    pub fn croise(&self, i: usize) -> bool {
        self.croisements.get(i).copied().unwrap_or(false)
    }
    /// Mètres libres au-delà du bord, à gauche ou à droite.
    pub fn libre(piste: &Piste, i: usize, a_droite: bool) -> f32 {
        if !piste.rails.is_empty() {
            let bords = piste.rails.get(i).copied().unwrap_or_default();
            return f32::from(bords[usize::from(a_droite)]) * 0.1;
        }
        // Route sans fin : rail à 3,21 m, pieds des portes à 1,80 m. Une station et ses
        // bretelles prennent tout leur côté.
        let (Some(p), Some(premier)) = (piste.points.get(i), piste.points.first()) else {
            return 0.;
        };
        let s = p.distance - premier.distance;
        let prise = piste
            .stations
            .iter()
            .any(|st| (st.cote > 0.) == a_droite && s > st.debut - 10. && s < st.fin + 10.);
        if prise {
            0.
        } else if ecart_porte(p.distance) < 6. {
            1.2
        } else {
            3.
        }
    }
    /// La corde entre la caméra et la voiture reste dans le couloir libre, au-dessus de la
    /// chaussée et du talus, hors des tunnels et des croisements.
    pub fn degage(&self, decor: &Decor, oeil: V3, depuis: f32, cible: V3, vers: f32) -> bool {
        let Decor { piste, abords } = decor;
        let n = piste.points.len() as i64;
        let pas = piste.pas();
        let ecart = piste.ecart(depuis - vers);
        let origine = piste.intervalle::<C>(vers).a as i64;
        let a = i64::from(((min(0., ecart) - 8.) / pas).floor() as i32);
        let b = i64::from(((max(0., ecart) + 8.) / pas).ceil() as i32);
        let corde = oeil - cible;
        let portee = longueur(corde);
        if portee > 240. {
            return false;
        }
        let mut t = 2.5;
        while t < portee - 0.8 {
            let x = C::plus(cible, corde, t / portee);
            let mut proche = None;
            let mut mini = 1e12;
            for k in a..=b {
                let mut i = origine + k;
                if !piste.ouvert && n > 0 {
                    i = i.rem_euclid(n);
                }
                let Some(p) = usize::try_from(i).ok().and_then(|i| piste.points.get(i)) else {
                    continue;
                };
                let (dx, dz) = (x.x - p.x, x.z - p.z);
                let carre = C::somme(dx, dx, dz * dz);
                if carre < mini {
                    mini = carre;
                    proche = Some((i as usize, p));
                }
            }
            let Some((i, p)) = proche else {
                return false;
            };
            if self.croise(i) || abords.couvert(p.distance, 4.) {
                return false;
            }
            let plat = p.droit_x.hypot(p.droit_z);
            let d = C::somme(x.x - p.x, p.droit_x, (x.z - p.z) * p.droit_z) / plat;
            let demi = p.demi_largeur * plat;
            if d.abs() > demi + min(5., Self::libre(piste, i, d > 0.) - 0.3) {
                return false;
            }
            if x.y < p.y + borner(d, -demi, demi) * p.droit_y / plat + 0.12 {
                return false;
            }
            if d.abs() > demi && x.y < abords.altitude::<C>(x.x, x.z) + 0.15 {
                return false;
            }
            t += 2.;
        }
        true
    }
    /// Part du cadre prise par les branches proches au fil du passage, ou 1 dès qu'elles
    /// cachent la voiture.
    pub fn feuillage(decor: &Decor, oeil: V3, s: f32, v: &Voiture, ras: bool) -> f32 {
        let Decor { piste, abords } = decor;
        let toutes: Vec<_> = abords
            .arbres
            .iter()
            .filter(|t| (t.p[0] - oeil.x).abs() < 45. && (t.p[2] - oeil.z).abs() < 45.)
            .map(|t| Ramure::<C>::new(t, oeil))
            .collect();
        let proches: Vec<_> = toutes
            .iter()
            .filter(|r| r.distance < 16.)
            .copied()
            .collect();
        let course = piste.ecart(s - v.s);
        let mut pire = 0.;
        for part in [1., 0.72, 0.48, 0.28, 0.13, -0.15] {
            let ici = piste.ramener::<C>(C::somme(-part, course, s));
            let vers = piste.lieu::<C>(ici, v.d, 0.).monter(0.65) - oeil;
            let distance = longueur(vers);
            if distance < 3.5 {
                continue;
            }
            let cote = C::normaliser(V3::new(-vers.z, 0., vers.x));
            let haut = C::croix(cote, vers / distance);
            for u in [-0.9, 0., 0.9] {
                let rayon = C::plus(vers, cote, u);
                let cache = |r: &Ramure<C>| {
                    let t = r.traversee(rayon);
                    t > 0. && t < 1.
                };
                if toutes.iter().any(cache) {
                    return 1.;
                }
            }
            // Le champ de `cadrer`, pour une image en 16/9.
            let champ = if ras {
                1.78 * borner(5. / distance, 0.25, 0.7)
            } else {
                borner(5.1 / distance, 0.125, 0.925)
            };
            let mut prises = 0u8;
            for i in 0..8u8 {
                for k in 0..5u8 {
                    let travers = champ * (f32::from(i) - 3.5) * 0.263;
                    let montee = champ * (f32::from(k) - 1.5) * 0.25;
                    let rayon = C::plus(C::plus(vers / distance, cote, travers), haut, montee);
                    prises += u8::from(proches.iter().any(|r| r.traversee(rayon) > 0.));
                }
            }
            pire = max(pire, f32::from(prises) / 40.);
        }
        pire
    }
    /// La vue haute ne passe pas sous une voûte.
    pub fn voute(decor: &Decor, v: &Voiture) -> bool {
        let mut d = -15.;
        while d < C::somme(v.vitesse, 6., 15.) {
            let s = decor.piste.ramener::<C>(v.s + d);
            if decor.abords.couvert(s, 8.) {
                return true;
            }
            d += 15.;
        }
        false
    }
}
/// Distance à la porte la plus proche, une tous les 1 500 m : `|remainder(s, 1500)|`, exact.
fn ecart_porte(s: f32) -> f32 {
    let r = (s % 1500.).abs();
    if r > 750. { 1500. - r } else { r }
}
/// Deux tronçons voisins, un pont ou un lacet serré : la vue y passerait dans les rails, les
/// remblais ou le tablier de l'autre route.
fn croiser(piste: &Piste, croisements: &mut [bool]) {
    let cle = |x: f32, z: f32| ((x / 24.).floor() as i32, (z / 24.).floor() as i32);
    let mut cases: HashMap<_, Vec<usize>> = HashMap::new();
    for (i, p) in piste.points.iter().enumerate() {
        cases.entry(cle(p.x, p.z)).or_default().push(i);
    }
    let voisines = [-24., 0., 24.];
    for (p, croise) in piste.points.iter().zip(croisements) {
        *croise = voisines
            .iter()
            .flat_map(|a| voisines.iter().map(move |b| (a, b)))
            .filter_map(|(a, b)| cases.get(&cle(p.x + a, p.z + b)))
            .flatten()
            .filter_map(|&j| piste.points.get(j))
            .any(|q| {
                (q.x - p.x).hypot(q.z - p.z) < p.demi_largeur + q.demi_largeur + 8.
                    && piste.ecart(q.distance - p.distance).abs() > 120.
            });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn portes_de_la_route() {
        for (s, attendu) in [
            (0., 0.),
            (1494.5, 5.5),
            (-3., 3.),
            (750., 750.),
            (3007., 7.),
        ] {
            assert_eq!(ecart_porte(s), attendu);
        }
    }
    #[test]
    fn noms_des_virages() {
        assert_eq!(nommer(45., 2., true), "Épingle à droite");
        assert_eq!(nommer(45., 1.9, false), "Gauche serrée");
        assert_eq!(nommer(85.1, 3., true), "Droite marquée");
    }
}
