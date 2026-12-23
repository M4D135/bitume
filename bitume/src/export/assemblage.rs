//! Sommets de la voiture et du cockpit : groupes animés, posture du pilote, patine et abri.
use super::{
    abri::{Sommet, abriter},
    outils::*,
    primitives,
    prise::ombrer,
    voiture::{Modele, ROUES},
};
use std::{borrow::Cow, collections::HashMap};

/// Abaisse le casque à la hauteur de l’œil du cockpit.
const DESCENTE: f64 = 0.876 - 0.779;
/// Hauteur des demi-arbres arrière.
const ARBRE: f64 = 0.410;

/// Groupe animé d’une pièce dans le nuanceur.
fn groupe(p: &Piece) -> f64 {
    let nom = p.forme.strip_prefix("bitume-").unwrap_or(&p.forme);
    match nom {
        "pilote-visiere" => return 13.,
        "pilote-casque" => return 14.,
        _ => {}
    }
    match &*p.groupe {
        "volant" => return 5.,
        g if g.starts_with("main-") => return 5.,
        "aiguille-tours" => return 6.,
        _ => {}
    }
    if nom == "feu-stop-lentille" {
        return 7.;
    }
    match &*p.groupe {
        "glace-g" => return 11.,
        "glace-d" => return 12.,
        g if g.starts_with("avant-bras-") => return 10.,
        _ => {}
    }
    let roue = [
        "pneu-",
        "jante-",
        "rayons-",
        "moyeu-roue-",
        "bague-pneu-",
        "valve-roue",
    ];
    if roue.iter().any(|r| nom.starts_with(r)) {
        return if p.p[0] > 0. { 1. } else { 3. } + f64::from(u8::from(p.p[2] > 0.));
    }
    // Panneaux aux deux couleurs de la livrée.
    let [r, v, b] = p.couleur;
    if (16. ..18.).contains(&p.mat) && r > 0.25 {
        if v < 0.1 && b < 0.1 {
            return 8.;
        }
        if v > 0.40 && b > 0.35 {
            return 9.;
        }
    }
    0.
}

/// Repose un point du pilote ou de la garniture sous le casque abaissé ; la normale suit.
fn posture(nom: &str, p: &mut V, n: &mut V) {
    match nom {
        "pilote-casque" | "pilote-bande" | "pilote-joint" | "pilote-attaches" | "pilote-visage"
        | "pilote-visiere" => {
            p[0] += 0.010;
            p[1] -= DESCENTE;
        }
        "pilote-cou-robe" | "pilote-corps-robe" => {
            // La nuque et le col se raccourcissent ; épaules et coudes restent en place.
            let (bas, haut) = if nom == "pilote-cou-robe" {
                (0.560, 0.730)
            } else {
                (0.565, 0.710)
            };
            if p[1] <= bas {
                return;
            }
            if p[1] < haut {
                n[1] *= (haut - bas) / (haut - bas - DESCENTE);
            }
            p[1] -= DESCENTE * min(1., (p[1] - bas) / (haut - bas));
        }
        "robe-garniture" => {
            // Le liseré de cuir s’encastre dans la partie bombée du coussin.
            p[0] = 0.345 + 0.20 * (p[0] + 0.30 * (p[1] - 0.704) - 0.621);
            p[2] = 0.0945 + 0.47 * (p[2] - 0.288);
            n[1] -= 0.30 * n[0];
            n[0] /= 0.20;
            n[2] /= 0.47;
        }
        "robe-poste" | "ferroview-accueil-goutte-dedans" | "robe-jonc" => {
            // La lèvre arrière se creuse sous le casque.
            let (x, z) = (p[0], p[2].abs());
            if x > 0.49 || x <= 0.350 || z >= 0.240 {
                return;
            }
            let u = if nom == "robe-jonc" {
                1.
            } else {
                min(1., (x - 0.350) / 0.070)
            };
            let t = min(1., (0.240 - z) / 0.162);
            let v = t * t * (3. - 2. * t);
            p[0] -= 0.056 * u * v;
            if u < 1. {
                n[0] /= 1. - 0.056 * v / 0.070;
            }
            n[2] -= n[0] * signe(p[2]) * 0.056 * u * 6. * t * (1. - t) / 0.162;
        }
        _ => {}
    }
}

/// Part du débattement de la roue suivie par un point d’une liaison au sol, `z` pris du côté droit.
fn liaison(nom: &str, [x, y, z]: V) -> Result<Option<f64>, String> {
    let bras = || {
        if (0.31..=0.47).contains(&z) {
            Err(format!("Nouvel ancrage à qualifier {nom}"))
        } else {
            Ok(Some(if z > 0.47 { 1. } else { 0. }))
        }
    };
    let arbre = (z - 0.225) / (0.640 - 0.225);
    match nom {
        "robe-bras" | "robe-rotules" | "suspension-arriere" => bras(),
        "robe-fonds" | "etriers-freins" => Ok(Some(1.)),
        "cardans-arriere" => Ok(Some(arbre)),
        "freins-arriere" => {
            // Les colliers de soufflet, dans le même lot, suivent le demi-arbre.
            let r = hypot2(x - ROUES[2].x, y - ARBRE);
            if (r - 0.0155).abs() < 1e-6 || (r - 0.019).abs() < 1e-6 {
                Ok(Some(arbre))
            } else {
                bras()
            }
        }
        "amortisseurs-arriere" | "ressorts-arriere" => {
            let (dx, dy, dz) = (-0.19, ROUES[2].r - 0.135 - 0.36, 0.20);
            let t = (x + 1.22 - 0.33) * dx + (y - 0.36) * dy + (z - 0.30) * dz;
            Ok(Some(t / (dx * dx + dy * dy + dz * dz)))
        }
        _ => Ok(None),
    }
}

/// Assombrit les plis de la combinaison et des gants selon leur courbure.
fn patiner(sommets: &mut [Sommet], triangles: &[usize]) {
    let lire = |s: &Sommet, i: usize| f64::from(s[i]);
    let cle = |s: &Sommet| {
        let p = [0, 1, 2].map(|a| arrondi(lire(s, a) * 1e5) as i64);
        (s[11].to_bits(), p)
    };
    let mut peau: HashMap<_, (f64, u32)> = HashMap::new();
    for &t in triangles {
        for i in 0..3 {
            let (a, b) = (&sommets[t + i], &sommets[t + (i + 1) % 3]);
            let (mut carre, mut pente) = (0., 0.);
            for k in 0..3 {
                let d = lire(b, k) - lire(a, k);
                carre += d * d;
                pente += d * (lire(b, k + 3) - lire(a, k + 3));
            }
            // Écarter les points de fil submillimétriques et les grandes calottes.
            if !(1e-6..=144e-6).contains(&carre) {
                continue;
            }
            let courbure = max(-190., min(190., pente / carre));
            for s in [a, b] {
                let q = peau.entry(cle(s)).or_insert((0., 0));
                q.0 += courbure;
                q.1 += 1;
            }
        }
    }
    for &t in triangles {
        for s in &mut sommets[t..t + 3] {
            let Some(&(somme, n)) = peau.get(&cle(s)) else {
                continue;
            };
            let h = somme / f64::from(n);
            let gain = 1. + (if h < 0. { 0.43 } else { 0.19 }) * h / (65. + h.abs());
            for v in &mut s[6..9] {
                *v = (f64::from(*v) * gain) as f32;
            }
        }
    }
}

/// Marque du doigt droit le plus proche, à 5 µm près.
fn doigt(doigts: &HashMap<[i64; 3], f64>, p: V) -> Option<f64> {
    let [x, y, z] = cle_sommet(p, 2e5);
    for a in -1..=1 {
        for b in -1..=1 {
            for c in -1..=1 {
                if let Some(&m) = doigts.get(&[x + a, y + b, z + c]) {
                    return Some(m);
                }
            }
        }
    }
    None
}
/// Pièce des mains : premier sommet, fin et côté.
struct Main {
    debut: usize,
    fin: usize,
    droite: bool,
}
/// Marque la main droite : 5,5 quitte la jante au passage de rapport, 5,625 se desserre, 5,6875 garde sa forme.
fn marquer(
    sommets: &mut [Sommet],
    mains: &[Main],
    doigts: &HashMap<[i64; 3], f64>,
) -> Result<(), String> {
    let mut compte = [0; 2];
    let (mut touches, mut index) = (0, 0);
    for m in mains {
        compte[usize::from(m.droite)] += m.fin - m.debut;
        for s in &mut sommets[m.debut..m.fin] {
            if s[11] != 5. {
                return Err("Main hors du groupe 5".into());
            }
            let p = [s[0], s[1], s[2]].map(f64::from);
            if if m.droite {
                p[2] <= 0.05
            } else {
                p[2] >= -0.05
            } {
                return Err("Main du mauvais côté".into());
            }
            if m.droite {
                let marque = doigt(doigts, p);
                touches += usize::from(marque.is_some());
                index += usize::from(marque == Some(5.6875));
                s[11] = marque.unwrap_or(5.5) as f32;
            }
        }
    }
    if compte[0] == 0 || compte[0] != compte[1] {
        return Err("Gants dissymétriques".into());
    }
    if index == 0 || index % 3 != 0 || touches <= index || touches % 3 != 0 {
        return Err("Doigts de la main droite introuvables".into());
    }
    Ok(())
}
/// Le premier sommet de chaque triangle d’une glace est le pivot du miroir.
fn verifier_glaces(sommets: &[Sommet]) -> Result<(), String> {
    for t in sommets.as_chunks::<3>().0 {
        let pivot = match t[0][11] {
            11. => [0.295, 0.5605, -0.335],
            12. => [0.295, 0.557, 0.3377],
            _ => continue,
        };
        let ecart = (0..3).any(|a| (f64::from(t[0][a]) - pivot[a]).abs() >= 1e-6);
        if ecart || t.iter().any(|s| pivot[2] * f64::from(s[2]) <= 0.) {
            return Err("Glace mal placée".into());
        }
    }
    Ok(())
}

/// Les pièces mobiles n’abritent ni ne reçoivent rien de la caisse ; une roue s’abrite elle-même.
pub fn abriter_voiture(sommets: &mut [Sommet]) -> Result<(), String> {
    let roue = |g: f64| (1. ..5.).contains(&g);
    let mobile = |g: f64| [5., 6., 10., 11., 12.].contains(&g.floor());
    abriter(sommets, |g| !roue(g) && !mobile(g), |g| !mobile(g), 0.55)?;
    for id in [1., 2., 3., 4.] {
        abriter(sommets, |g| g.floor() == id, |g| g.floor() == id, 0.3)?;
    }
    Ok(())
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Vue {
    Voiture,
    Cockpit,
}
/// Sommets d’une vue, sans leur abri.
pub fn assembler(m: &Modele, vue: Vue) -> Result<Vec<Sommet>, String> {
    let pieces = match vue {
        Vue::Voiture => &m.joueur,
        Vue::Cockpit => &m.cockpit,
    };
    let mut sommets: Vec<Sommet> = Vec::new();
    let (mut pilote, mut mains) = (Vec::new(), Vec::new());
    let mut totaux = [0_usize; 19];
    for p in pieces {
        let nom = p.forme.strip_prefix("bitume-").unwrap_or(&p.forme);
        let triangles: Cow<[Triangle]> = match nom {
            "box" => primitives::boite().into(),
            "bevel" => primitives::biseau().into(),
            "cylinder" => primitives::cylindre().into(),
            "sphere" => primitives::sphere().into(),
            _ => match m.formes.0.get(&p.forme) {
                Some(f) => (&f.triangles[..]).into(),
                None => return Err(format!("Forme absente {nom}")),
            },
        };
        let debut = sommets.len();
        let id = groupe(p);
        let repere = euler(p.r[0], p.r[1], p.r[2]);
        let (mut fixe, mut mobile, mut lie) = (false, false, false);
        for t in triangles.iter() {
            for i in 0..3 {
                // Le moteur range les formes en simple précision.
                let [v, n] = [t[i], t[i + 3]].map(|v| v.map(|x| f64::from(x as f32)));
                let mut pos = mul(&repere, [0, 1, 2].map(|a| v[a] * p.s[a]));
                let mut normale = mul(&repere, [0, 1, 2].map(|a| n[a] / p.s[a]));
                pos = plus(pos, p.p);
                if vue == Vue::Voiture {
                    posture(nom, &mut pos, &mut normale);
                }
                let l = longueur(normale);
                if l <= 0. {
                    return Err(format!("Normale nulle {nom}"));
                }
                let mut g = id;
                if let Some(poids) = liaison(nom, [pos[0], pos[1], pos[2].abs()])? {
                    let t = max(0., min(1., poids));
                    lie = true;
                    fixe |= t < 1e-5;
                    mobile |= t > 1. - 1e-5;
                    g = if pos[0] > 0. { 15. } else { 17. }
                        + f64::from(u8::from(pos[2] > 0.))
                        + 0.5 * t;
                }
                let mut s = [0.; 12];
                for a in 0..3 {
                    s[a] = simple(pos[a])?;
                    s[a + 3] = simple(normale[a] / l)?;
                    s[a + 6] = simple(p.couleur[a])?;
                }
                s[9] = simple(p.alpha.unwrap_or(1.))?;
                s[10] = simple(p.mat)?;
                s[11] = simple(g)?;
                sommets.push(s);
                if i == 0 {
                    totaux[g as usize] += 1;
                }
            }
        }
        let fin = sommets.len();
        if lie {
            let solidaire = matches!(nom, "robe-fonds" | "etriers-freins");
            if !mobile || fixe == solidaire {
                return Err(format!("Ancrages incomplets {nom}"));
            }
        }
        let main = p.groupe.starts_with("main-");
        if id == 10. || main {
            pilote.extend((debut..fin).step_by(3));
        }
        if main {
            mains.push(Main {
                debut,
                fin,
                droite: p.groupe == "main-d",
            });
        }
    }
    let attendus: &[usize] = match vue {
        Vue::Cockpit => &[1, 2, 5, 6, 10, 15, 16],
        Vue::Voiture => &[1, 2, 3, 4, 8, 9, 15, 16, 17, 18],
    };
    if let Some(id) = attendus.iter().find(|&&id| totaux[id] == 0) {
        return Err(format!("Groupe {id} vide"));
    }
    match vue {
        Vue::Cockpit => {
            patiner(&mut sommets, &pilote);
            ombrer(&mut sommets, &pilote);
            // Après l’ombrage, qui lit le groupe 5 exact.
            marquer(&mut sommets, &mains, &m.doigts)?;
            if totaux[11] != 32 || totaux[12] != 32 {
                return Err("Glaces incomplètes".into());
            }
            verifier_glaces(&sommets)?;
        }
        Vue::Voiture if totaux[7] != 15 * 8 * 3 => {
            return Err("Cabochons du feu stop incomplets".into());
        }
        Vue::Voiture => {}
    }
    Ok(sommets)
}
/// Octets d’un fichier de sommets.
pub fn octets(sommets: &[Sommet]) -> Vec<u8> {
    let v = sommets.iter().flatten();
    v.flat_map(|v| v.to_le_bytes()).collect()
}
