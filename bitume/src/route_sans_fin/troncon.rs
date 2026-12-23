//! Un tronçon de la route, tiré de la graine et de son rang.
//!
//! L'ordre des tirages fait partie du résultat.
use super::calcul::{borner, puissance};
use super::{Biome, PAS};
use crate::circuit::{Maths, ReglagesSaut, VMAX, arrondi, bosse_saut, max, min, vitesses_troncon};

/// Générateur du jeu. Le produit par la graine dépasse 2^53 : son arrondi en f64 précède la réduction sur 32 bits.
pub(super) struct Alea(u32);
impl Alea {
    pub fn nouveau(graine: u32, facteur: f64, k: u32, pas: f64, suite: f64) -> Self {
        let g = (f64::from(graine) * facteur + f64::from(k) * pas + suite) as u64 as u32;
        Self(g ^ ((g >> 13) + 1).wrapping_mul(0x9E37_79B1))
    }
    pub fn tirer(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6D2B_79F5);
        let mut t = self.0;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        f64::from(t ^ (t >> 14)) / 4294967296.
    }
    /// Entre −1 et 1.
    fn ecart(&mut self) -> f64 {
        (self.tirer() - 0.5) * 2.
    }
}

/// Bornes du tracé d'un biome.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Regle {
    pub amplitude: f64,
    pub pente: f64,
    pub courbure: f64,
    pub virages: f64,
    pub cap_max: f64,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Profil {
    pub k: u32,
    pub biome: Biome,
    pub theme: &'static str,
    /// Longueur (m), entre 1 200 et 1 700.
    pub longueur: f64,
    pub largeur: f64,
    pub degagement: f64,
}
/// Point dans le repère du tronçon : origine au début, x vers l'avant, z vers la droite.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct PointLocal {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub cap: f64,
    pub s: f64,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SautLocal {
    pub debut: f64,
    pub sommet: f64,
    pub fin: f64,
    pub hauteur: f64,
    pub i_debut: usize,
    pub i_sommet: usize,
    pub i_fin: usize,
}
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Deplacement {
    pub dx: f64,
    pub dy: f64,
    pub dz: f64,
    pub dcap: f64,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Troncon {
    pub profil: Profil,
    pub points: Vec<PointLocal>,
    pub saut: Option<SautLocal>,
    pub deplacement: Deplacement,
}

/// État de bord à la sortie d'un tronçon ; l'entrée du suivant est la même.
#[derive(Clone, Copy, Default)]
struct Sortie {
    cap: f64,
    courbure: f64,
    pente: f64,
}
fn sortie(m: Maths, k: u32, graine: u32) -> Sortie {
    let mut r = Alea::nouveau(graine, 2654435761., k, 40503., 17.);
    let regle = Biome::pour(k).regle();
    let sens = if r.tirer() < 0.5 { -1. } else { 1. };
    let courbure = sens
        * puissance(m, r.tirer(), 1.6)
        * regle.courbure
        * 0.5
        * if k % 3 == 2 { 0.25 } else { 1. };
    let pente = r.ecart() * regle.pente * (0.3 + 0.7 * puissance(m, r.tirer(), 1.4));
    let cap = r.ecart() * min(0.78, regle.cap_max * 0.85);
    Sortie {
        cap,
        courbure,
        pente,
    }
}

struct Tirage {
    profil: Profil,
    virages: usize,
    reliefs: usize,
    r: Alea,
}
fn tirer(k: u32, graine: u32) -> Tirage {
    let mut r = Alea::nouveau(graine, 2246822519., k, 668265263., 7.);
    let biome = Biome::pour(k);
    let regle = biome.regle();
    let variantes = biome.variantes();
    let theme = variantes[(r.tirer() * variantes.len() as f64) as usize];
    let longueur = arrondi((1200. + 500. * r.tirer()) / PAS) * PAS;
    let virages = 3 + arrondi(regle.virages * (2. + 3. * r.tirer())) as usize;
    let reliefs = 2 + arrondi(regle.amplitude / 12.) as usize;
    let largeur = 6. + r.tirer() * 1.5;
    let degagement = 10. + r.tirer() * 6.;
    Tirage {
        profil: Profil {
            k,
            biome,
            theme,
            longueur,
            largeur,
            degagement,
        },
        virages,
        reliefs,
        r,
    }
}
/// Longueur, biome et largeurs, sans calculer le tracé.
pub fn profil(k: u32, graine: u32) -> Profil {
    tirer(k, graine).profil
}

/// Interpolation d'Hermite entre deux valeurs et leurs pentes, à la part `t` d'un intervalle `h`.
fn hermite(t: f64, h: f64, valeurs: &[f64], pentes: &[f64], j: usize) -> f64 {
    let t2 = t * t;
    let t3 = t2 * t;
    (2. * t3 - 3. * t2 + 1.) * valeurs[j]
        + (t3 - 2. * t2 + t) * h * pentes[j]
        + (-2. * t3 + 3. * t2) * valeurs[j + 1]
        + (t3 - t2) * h * pentes[j + 1]
}

pub fn calculer(m: Maths, k: u32, graine: u32) -> Troncon {
    let Tirage {
        profil,
        virages,
        reliefs: nr,
        mut r,
    } = tirer(k, graine);
    let regle = profil.biome.regle();
    let l = profil.longueur;
    let entree = match k.checked_sub(1) {
        Some(avant) => sortie(m, avant, graine),
        None => Sortie::default(),
    };
    let bout = sortie(m, k, graine);

    // Cap : nœuds réguliers, chacun à portée du précédent et de la sortie.
    let nc = virages.max(4);
    let h_cap = l / nc as f64;
    let limite = regle.cap_max;
    let ecart_max = regle.courbure * h_cap * 0.48;
    let mut caps = vec![0.; nc + 1];
    let mut kappas = vec![0.; nc + 1];
    (caps[0], kappas[0]) = (entree.cap, entree.courbure);
    (caps[nc], kappas[nc]) = (bout.cap, bout.courbure);
    let mut signe = if r.tirer() < 0.5 { 1. } else { -1. };
    for j in 1..nc {
        if r.tirer() < 0.68 {
            signe = -signe;
        }
        let cible = signe * (0.22 + 0.78 * puissance(m, r.tirer(), 1.15)) * limite;
        let reste = (nc - j) as f64;
        let bas = max(
            max(-limite, caps[j - 1] - ecart_max),
            bout.cap - ecart_max * reste,
        );
        let haut = min(
            min(limite, caps[j - 1] + ecart_max),
            bout.cap + ecart_max * reste,
        );
        caps[j] = borner(cible, min(bas, haut), max(bas, haut));
    }
    for j in 1..nc {
        let moyenne = (caps[j + 1] - caps[j - 1]) / (2. * h_cap);
        kappas[j] = borner(
            moyenne * 0.85,
            -regle.courbure * 0.55,
            regle.courbure * 0.55,
        );
    }
    let cap_local = |s: f64| {
        if s <= 0. {
            return 0.;
        }
        if s >= l {
            return bout.cap - entree.cap;
        }
        let j = ((s / h_cap) as usize).min(nc - 1);
        let t = (s - j as f64 * h_cap) / h_cap;
        borner(hermite(t, h_cap, &caps, &kappas, j), -1.16, 1.16) - entree.cap
    };

    // Altitude : la somme des tirages, bornée seulement ensuite.
    let n_reliefs = nr as f64;
    let mut cotes = vec![0.; nr + 1];
    let mut pentes = vec![entree.pente; nr + 1];
    for j in 1..=nr {
        cotes[j] = cotes[j - 1] + r.ecart() * regle.amplitude / n_reliefs * 2.;
        pentes[j] = if j < nr {
            r.ecart() * regle.pente * 0.8
        } else {
            bout.pente
        };
    }
    for cote in &mut cotes {
        *cote = borner(*cote, -regle.amplitude, regle.amplitude);
    }
    cotes[0] = 0.;
    let altitude = |s: f64| {
        if s <= 0. {
            return 0.;
        }
        if s >= l {
            return cotes[nr];
        }
        let mut j = 0;
        while j < nr - 1 && s > l * (j + 1) as f64 / n_reliefs {
            j += 1;
        }
        let h = l / n_reliefs;
        hermite((s - l * j as f64 / n_reliefs) / h, h, &cotes, &pentes, j)
    };

    // Intégration du plan au quart de pas.
    let h = PAS / 4.;
    let etapes = arrondi(l / PAS) as usize;
    let mut points = Vec::with_capacity(etapes + 1);
    points.push(PointLocal::default());
    let (mut x, mut z, mut cap) = (0., 0., 0.);
    for e in 0..etapes {
        for u in 0..4 {
            let s = e as f64 * PAS + f64::from(u) * h;
            let (c1, c2) = (cap_local(s), cap_local(s + h));
            let milieu = (c1 + c2) / 2.;
            x += m.cos(milieu) * h;
            z += m.sin(milieu) * h;
            cap = c2;
        }
        let s = (e + 1) as f64 * PAS;
        points.push(PointLocal {
            x,
            y: altitude(s),
            z,
            cap,
            s,
        });
    }
    let saut = poser_saut(m, &profil, &mut points, graine);
    Troncon {
        profil,
        points,
        saut,
        deplacement: Deplacement {
            dx: x,
            dy: cotes[nr],
            dz: z,
            dcap: bout.cap - entree.cap,
        },
    }
}

const SAUT_PROBA: f64 = 0.6;
const SAUT_RAYON: f64 = 500.;
/// Vitesse supposée aux deux bouts : le tronçon ignore ses voisins (m/s).
const SAUT_LENT: f64 = 15.;
/// Distances gardées avant la crête et après la réception, pour les stations (m).
const SAUT_DEBUT: f64 = 500.;
const SAUT_MARGE_FIN: f64 = 140.;
const SAUT_G_BOSSE: f64 = 0.4;
const SAUT_G_CREUX: f64 = 0.8;

/// Crête de saut occasionnelle sur une longue droite, tirée avec son propre générateur : les autres tirages ne bougent
/// pas.
fn poser_saut(
    m: Maths,
    profil: &Profil,
    points: &mut [PointLocal],
    graine: u32,
) -> Option<SautLocal> {
    if profil.biome == Biome::Plage {
        return None;
    }
    let mut r = Alea::nouveau(graine, 2869860233., profil.k, 597399067., 43.);
    if r.tirer() >= SAUT_PROBA {
        return None;
    }
    const S: ReglagesSaut = ReglagesSaut::JEU;
    let rangs = |metres: f64| arrondi(metres / PAS) as usize;
    let emprise = rangs(S.rampe + S.creux);
    let (avant, apres, lance) = (rangs(S.droit_avant), rangs(S.droit_apres), rangs(60.));
    let caps: Vec<f64> = points.iter().map(|p| p.cap).collect();
    let loi = vitesses_troncon(&caps, PAS, SAUT_LENT, SAUT_LENT);
    let kv_bosse = -SAUT_G_BOSSE * 9.81 / (VMAX * VMAX);
    let kv_creux = SAUT_G_CREUX * 9.81 / (VMAX * VMAX);
    let possible = |i: usize| {
        (i - avant + 1..=i + apres).all(|j| (caps[j] - caps[j - 1]).abs() / PAS < 1. / SAUT_RAYON)
            && (i - emprise..i + emprise)
                .all(|j| (points[j + 1].y - points[j].y).abs() / PAS <= S.pente_max)
            && (i - emprise + 1..i + emprise).all(|j| {
                let kv = (points[j - 1].y - 2. * points[j].y + points[j + 1].y) / (PAS * PAS);
                kv >= kv_bosse && kv <= kv_creux
            })
            && (i - lance..=i + apres).all(|j| loi.v[j] >= S.vitesse_min && loi.frein[j] >= VMAX)
    };
    let premier = (SAUT_DEBUT / PAS).ceil() as usize;
    let dernier = points.len() - 1 - emprise - (SAUT_MARGE_FIN / PAS).ceil() as usize;
    let possibles: Vec<usize> = (premier..=dernier).filter(|&i| possible(i)).collect();
    if possibles.is_empty() {
        return None;
    }
    let i0 = possibles[(r.tirer() * possibles.len() as f64) as usize];
    for (j, p) in points[i0 - emprise..=i0 + emprise].iter_mut().enumerate() {
        p.y += bosse_saut(m, (j as f64 - emprise as f64) * PAS, &S);
    }
    Some(SautLocal {
        debut: points[i0 - emprise].s,
        sommet: points[i0].s,
        fin: points[i0 + emprise].s,
        hauteur: bosse_saut(m, 0., &S),
        i_debut: i0 - emprise,
        i_sommet: i0,
        i_fin: i0 + emprise,
    })
}
