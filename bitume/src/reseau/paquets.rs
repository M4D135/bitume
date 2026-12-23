//! Paquet d'état des voitures, envoyé à chaque image.
//!
//! `[u8 type = 1][f64 t][u8 n]` puis n fois `[u8 id][15 × f32]`, en petit-boutiste. Queue facultative :
//! `[u8 0x50][u8 version = 1][u8 m]` puis m fois `[u8 rang][11 × f32]`. L'ancien lecteur ignore cette queue ; sans
//! châssis, le paquet reste le sien octet pour octet.
use super::course::{Axe, CHAMPS, Cinematique, Etat, Mouvement, PHYSX, Piste};
use crate::couverts::math::{asin, atan2, cos, hypot3, max, min, sin};

pub const TAILLE_VOITURE: usize = 1 + 4 * CHAMPS;
const TAILLE_CHASSIS: usize = 1 + 4 * PHYSX;
const QUEUE: u8 = 0x50;
/// Course des roues en m. Les bornes valent leur écriture en simple précision sur le fil.
const APPUI_MIN: f64 = -0.18_f32 as f64;
const APPUI_MAX: f64 = 0.14_f32 as f64;

/// Mouvement plausible : au plus 500 m/s, 100 rad/s et quatre roues au sol.
pub fn mouvement_valide(p: &Mouvement) -> bool {
    p.iter().enumerate().all(|(i, x)| match i {
        0..3 => x.abs() <= 500.,
        3..6 => x.abs() <= 100.,
        6..10 => (APPUI_MIN..=APPUI_MAX).contains(x),
        _ => x.fract() == 0. && (0.0..=4.).contains(x),
    })
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct VoitureRecue {
    pub id: u8,
    pub cinematique: Cinematique,
    pub mouvement: Option<Mouvement>,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Paquet {
    /// Heure de l'état, en ms à l'horloge commune.
    pub t: f64,
    pub voitures: Vec<VoitureRecue>,
}

fn ecrire_f32(sortie: &mut Vec<u8>, valeurs: &[f64]) {
    sortie.extend(valeurs.iter().flat_map(|x| (*x as f32).to_le_bytes()));
}
/// Paquet des voitures `(identifiant, état)` à l'heure `t`.
pub fn emballer<'a>(t: f64, voitures: impl Iterator<Item = (usize, &'a Etat)> + Clone) -> Vec<u8> {
    let nombre = voitures.clone().count();
    let mut sortie = Vec::with_capacity(13 + nombre * (TAILLE_VOITURE + TAILLE_CHASSIS));
    sortie.push(1);
    sortie.extend(t.to_le_bytes());
    sortie.push(nombre as u8);
    let mut chassis = Vec::new();
    for (rang, (id, etat)) in voitures.enumerate() {
        sortie.push(id as u8);
        let valeurs = etat.cinematique.valeurs();
        ecrire_f32(
            &mut sortie,
            &valeurs.map(|x| if x.is_finite() { x } else { 0. }),
        );
        chassis.extend(
            etat.chassis
                .filter(|c| mouvement_valide(&c.mouvement))
                .map(|c| (rang as u8, c.mouvement)),
        );
    }
    if !chassis.is_empty() {
        sortie.extend([QUEUE, 1, chassis.len() as u8]);
        for (rang, mouvement) in chassis {
            sortie.push(rang);
            ecrire_f32(&mut sortie, &mouvement);
        }
    }
    sortie
}
fn lire_f32<const N: usize>(octets: &[u8]) -> [f64; N] {
    let mut valeurs = [0.; N];
    for (x, o) in valeurs.iter_mut().zip(octets.as_chunks().0) {
        *x = f64::from(f32::from_le_bytes(*o));
    }
    valeurs
}
/// Lit un paquet. Une voiture tronquée est ignorée ; une queue douteuse aussi, sans perdre les voitures.
pub fn deballer(octets: &[u8]) -> Option<Paquet> {
    let (entete, corps) = octets.split_at_checked(10)?;
    if entete[0] != 1 {
        return None;
    }
    let t = f64::from_le_bytes(entete[1..9].try_into().ok()?);
    let nombre = usize::from(entete[9]);
    let mut voitures: Vec<_> = corps
        .chunks_exact(TAILLE_VOITURE)
        .take(nombre)
        .map(|v| VoitureRecue {
            id: v[0],
            cinematique: lire_f32(&v[1..]).into(),
            mouvement: None,
        })
        .collect();
    let queue = corps.get(nombre * TAILLE_VOITURE..).unwrap_or(&[]);
    if voitures.len() == nombre
        && let [QUEUE, 1, m, lignes @ ..] = queue
        && usize::from(*m) <= nombre
        && lignes.len() == usize::from(*m) * TAILLE_CHASSIS
    {
        let lignes = lignes.chunks_exact(TAILLE_CHASSIS);
        let mut vus = vec![false; nombre];
        // Rang inconnu ou répété : la queue entière est ambiguë.
        let claire = lignes.clone().all(|l| {
            vus.get_mut(usize::from(l[0]))
                .is_some_and(|vu| !std::mem::replace(vu, true))
        });
        for l in lignes.filter(|_| claire) {
            let mouvement = lire_f32(&l[1..]);
            if mouvement_valide(&mouvement) {
                voitures[usize::from(l[0])].mouvement = Some(mouvement);
            }
        }
    }
    Some(Paquet { t, voitures })
}

/// Prolonge le châssis : chute libre roues en l'air, et rotation du repère entier.
fn prolonger_mouvement(
    e: &Cinematique,
    p: &Mouvement,
    dt: f64,
    piste: &dyn Piste,
    r: &mut Cinematique,
) -> Mouvement {
    let mut p = *p;
    let gravite = if p[10] == 0. { 9.81 } else { 0. };
    r.y = e.y + p[1] * dt - 0.5 * gravite * dt * dt;
    p[1] -= gravite * dt;
    let vitesse = hypot3(p[3], p[4], p[5]);
    if dt == 0. || vitesse == 0. {
        return p;
    }
    let cap = piste.axe(e.s).cap + e.psi + e.beta;
    let (ca, sa) = (cos(cap), sin(cap));
    let (ct, st) = (cos(e.tangage), sin(e.tangage));
    let (cr, sr) = (cos(e.roulis), sin(e.roulis));
    let (wx, wy, wz) = (p[3] / vitesse, p[4] / vitesse, p[5] / vitesse);
    let (co, si) = (cos(vitesse * dt), sin(vitesse * dt));
    let un = 1. - co;
    // Hauteur des trois axes du véhicule après la rotation (Rodrigues). Sans division par cos(tangage), un
    // véhicule presque vertical reste fini.
    let (x, y, z) = (
        si * wz + un * wy * wx,
        co + un * wy * wy,
        -si * wx + un * wy * wz,
    );
    let avant = x * ca * ct + y * st + z * sa * ct;
    let droite = x * (ca * st * sr - sa * cr) - y * ct * sr + z * (sa * st * sr + ca * cr);
    let haut = x * (-ca * st * cr - sa * sr) + y * ct * cr + z * (-sa * st * cr + ca * sr);
    r.tangage = asin(max(-1., min(1., avant)));
    r.roulis = atan2(-droite, haut);
    p
}
/// Prolonge un état de `dt` secondes à vitesse et lacet constants, comme la conduite. Un état en avance sur le pas
/// est ramené en arrière. Au plus 0,35 s en avant et 0,1 s en arrière.
pub fn prolonger(
    e: &Cinematique,
    mouvement: Option<&Mouvement>,
    dt: f64,
    piste: &dyn Piste,
) -> (Cinematique, Option<Mouvement>) {
    const PAS: f64 = 1. / 120.;
    let mut r = *e;
    let (l, sens) = (piste.longueur(), if dt < 0. { -1. } else { 1. });
    let duree = if dt.is_nan() { 0. } else { dt.abs() };
    let mut reste = min(if sens > 0. { 0.35 } else { 0.1 }, duree);
    let horizon = sens * reste;
    while reste > 1e-9 {
        let h = sens * min(PAS, reste);
        let Axe { courbure: k, .. } = piste.axe(r.s);
        let den = max(1. - k * r.d, 0.1);
        let ds = r.v * cos(r.psi) / den;
        r.s = ((r.s + ds * h) % l + l) % l;
        r.d += r.v * sin(r.psi) * h;
        r.psi += (r.omega - k * ds) * h;
        reste -= h.abs();
    }
    let mouvement = mouvement
        .filter(|p| mouvement_valide(p))
        .map(|p| prolonger_mouvement(e, p, horizon, piste, &mut r));
    (r, mouvement)
}
