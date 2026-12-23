//! Route-des-Cimes : partition de droites et de courbes, refermée puis habillée. Traduit de `src/route-des-cimes.js`.
mod partition;

use super::maths::{Maths, PI, angle, arrondi, borner, max, min, moyenne_circulaire, signe};
use super::trace::limites;
use super::{
    Colonne, Erreur, Genre, LARGEUR, LIMITE, Lieu, Ouvrage, PAS, Parcours, Zone, erreur, stands,
};
use partition::{LIEUX, RACCORDS_PENTE, partition};

const G: f64 = 9.81;
const RAD: f64 = PI / 180.;
const DEMI: f64 = LARGEUR / 2.;
/// Longueur du plan final historique, dont le tracé exact n'a pas été retrouvé.
const LONGUEUR_PLAN_FINAL: f64 = 9698.;

/// Pente d'une séquence, en pour cent.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Pente {
    Fixe(f64),
    /// Solde qui ramène le tour à son altitude de départ.
    Auto,
}
/// Droite ou courbe de la partition, du début à la fin de la chaussée qu'elle décrit.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Sequence {
    /// Longueur d'une droite, rayon et angle signé (degrés) d'une courbe ; NaN pour l'autre type.
    pub droite: f64,
    pub rayon: f64,
    pub angle: f64,
    pub pente: Pente,
    /// Droite qu'on allonge pour fermer le plan, ou courbe dont l'angle ferme le cap.
    pub ajuste: bool,
    pub stands: bool,
    /// Dévers imposé (degrés).
    pub devers: Option<f64>,
    /// Numéro du lieu traversé, 0 sinon.
    pub lieu: u8,
    pub vibreurs: bool,
    /// Limite droite imposée (m).
    pub limite_d: Option<f64>,
    /// Type, nom et côté.
    pub bord: Option<[&'static str; 3]>,
    pub couvert: Option<[&'static str; 3]>,
    pub pont: Option<[&'static str; 3]>,
    pub longueur: f64,
    pub courbure: f64,
    pub debut: f64,
    pub fin: f64,
}
impl Sequence {
    fn est_droite(&self) -> bool {
        self.angle.is_nan()
    }
    fn mesurer(&mut self) {
        (self.longueur, self.courbure) = if self.est_droite() {
            (self.droite, 0.)
        } else {
            (
                self.rayon * self.angle.abs() * RAD,
                signe(self.angle) / self.rayon,
            )
        };
    }
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Mesures {
    pub longueur: f64,
    pub denivele: f64,
    pub pente_min: f64,
    pub pente_max: f64,
    pub rayon_min: f64,
    pub longueur_au_20: f64,
    pub longueur_couverte: f64,
    pub ecart_au_plan_final: f64,
}
/// Corrections que la fermeture a demandées, et ce qui en reste.
#[derive(Clone, Debug, PartialEq)]
pub struct Fermeture {
    pub angle_ajuste: f64,
    pub allongements: Vec<f64>,
    pub residu_plan: f64,
    pub residu_cap: f64,
    pub residu_vertical: f64,
}
/// Ce que seule la Route-des-Cimes conserve.
#[derive(Clone, Debug, PartialEq)]
pub struct Cimes {
    pub sequences: Vec<Sequence>,
    /// Séquence de chaque échantillon.
    pub sequence_de: Vec<u16>,
    /// Courbure verticale.
    pub kv: Vec<f64>,
    pub fermeture: Fermeture,
    pub mesures: Mesures,
}

/// Longueurs des raccords de courbure, chacun centré sur le début de sa séquence.
fn raccords_plan(seq: &[Sequence]) -> Vec<f64> {
    let n = seq.len();
    (0..n)
        .map(|m| {
            let (a, b) = (&seq[(m + n - 1) % n], &seq[m]);
            let dk = (b.courbure - a.courbure).abs();
            if dk < 1e-9 {
                0.
            } else {
                min(
                    borner(26. + 520. * dk, 24., 48.),
                    0.9 * min(a.longueur, b.longueur),
                )
            }
        })
        .collect()
}
fn bornes(seq: &[Sequence]) -> Vec<f64> {
    let mut b = vec![0.];
    let mut s = 0.;
    for q in seq {
        s += q.longueur;
        b.push(s);
    }
    b
}
/// Valeurs par séquence, reliées par des rampes linéaires centrées. Les lectures vont dans le sens de la marche.
struct Raccordee<'a> {
    bornes: Vec<f64>,
    valeurs: Vec<f64>,
    raccords: &'a [f64],
    m: usize,
}
impl<'a> Raccordee<'a> {
    fn nouvelle(seq: &[Sequence], valeurs: Vec<f64>, raccords: &'a [f64]) -> Self {
        Self {
            bornes: bornes(seq),
            valeurs,
            raccords,
            m: 0,
        }
    }
    fn lire(&mut self, s: f64) -> f64 {
        let n = self.valeurs.len();
        if s < self.bornes[self.m] {
            self.m = 0;
        }
        while self.m < n - 1 && s >= self.bornes[self.m + 1] {
            self.m += 1;
        }
        let m = self.m;
        let (debut, fin) = (self.bornes[m], self.bornes[m + 1]);
        let (ta, tb) = (self.raccords[m] / 2., self.raccords[(m + 1) % n] / 2.);
        let ici = self.valeurs[m];
        if ta > 0. && s < debut + ta {
            let avant = self.valeurs[(m + n - 1) % n];
            return avant + (ici - avant) * (s - (debut - ta)) / (2. * ta);
        }
        if tb > 0. && s > fin - tb {
            let suivante = self.valeurs[(m + 1) % n];
            return ici + (suivante - ici) * min(1., (s - (fin - tb)) / (2. * tb));
        }
        ici
    }
}

/// Plan intégré tous les 50 cm environ.
struct Plan {
    x: Vec<f64>,
    z: Vec<f64>,
    cap: Vec<f64>,
    courbure: Vec<f64>,
    nf: usize,
    h: f64,
    longueur: f64,
}
fn integrer_plan(m: Maths, seq: &[Sequence]) -> Plan {
    let raccords = raccords_plan(seq);
    let longueur = seq.iter().fold(0., |a, q| a + q.longueur);
    let nf = (longueur / 0.5).ceil() as usize;
    let h = longueur / nf as f64;
    let mut k = Raccordee::nouvelle(seq, seq.iter().map(|q| q.courbure).collect(), &raccords);
    let (mut x, mut z, mut a, mut k0) = (0., 0., 0., k.lire(0.));
    let mut p = Plan {
        x: vec![x],
        z: vec![z],
        cap: vec![a],
        courbure: vec![k0],
        nf,
        h,
        longueur,
    };
    for j in 0..nf {
        let s = j as f64 * h;
        let (k1, k2) = (k.lire(s + h / 2.), k.lire(s + h));
        let am = a + h / 2. * (k0 + k1) / 2.;
        let a2 = a + h * (k0 + 4. * k1 + k2) / 6.;
        x += h * (m.cos(a) + 4. * m.cos(am) + m.cos(a2)) / 6.;
        z += h * (m.sin(a) + 4. * m.sin(am) + m.sin(a2)) / 6.;
        (a, k0) = (a2, k2);
        p.x.push(x);
        p.z.push(z);
        p.cap.push(a);
        p.courbure.push(k0);
    }
    p
}

struct Choix {
    droites: [(usize, f64); 2],
    cout: f64,
}
/// Ferme le cap par la courbe désignée, puis la position par deux des droites ajustables. Allonger une droite décale
/// tout ce qui suit : le système est linéaire. L'original sait aussi grouper des droites ; la partition ne le fait pas.
fn fermer(m: Maths, partition: &[Sequence]) -> Result<(Vec<Sequence>, Plan, f64), Erreur> {
    let mut seq = partition.to_vec();
    let total = (seq.iter().filter(|q| !q.est_droite())).fold(0., |a, q| a + q.angle);
    let vise = 360. * signe(total);
    let Some(ic) = seq.iter().position(|q| !q.est_droite() && q.ajuste) else {
        return erreur("route-des-cimes : aucune courbe ajusteCap");
    };
    seq[ic].angle += vise - total;
    if signe(seq[ic].angle) != signe(partition[ic].angle) {
        return erreur("route-des-cimes : la courbe ajusteCap change de sens");
    }
    let ajustables: Vec<usize> = (0..seq.len())
        .filter(|&i| seq[i].est_droite() && seq[i].ajuste)
        .collect();
    for _ in 0..8 {
        seq.iter_mut().for_each(Sequence::mesurer);
        let p = integrer_plan(m, &seq);
        let (rx, rz) = (p.x[p.nf], p.z[p.nf]);
        if m.hypot(rx, rz) < 1e-6 {
            break;
        }
        let b = bornes(&seq);
        let direction = |i: usize| {
            let cap = p.cap[arrondi((b[i] + seq[i].longueur / 2.) / p.h) as usize];
            (m.cos(cap), m.sin(cap))
        };
        let tient = |i: usize, d: f64| {
            let l = partition[i].droite;
            seq[i].droite + d * l / l >= 40.
        };
        let mut choix: Option<Choix> = None;
        for (rang, &u) in ajustables.iter().enumerate() {
            for &v in &ajustables[rang + 1..] {
                let ((ux, uz), (vx, vz)) = (direction(u), direction(v));
                let det = ux * vz - uz * vx;
                if det.abs() < 0.35 {
                    continue;
                }
                let da = (-rx * vz + rz * vx) / det;
                let db = (rx * uz - rz * ux) / det;
                if !tient(u, da) || !tient(v, db) {
                    continue;
                }
                let cout = max(
                    da.abs() / partition[u].droite,
                    db.abs() / partition[v].droite,
                );
                if choix.as_ref().is_none_or(|c| cout < c.cout) {
                    choix = Some(Choix {
                        droites: [(u, da), (v, db)],
                        cout,
                    });
                }
            }
        }
        let Some(choix) = choix else {
            return erreur(format!(
                "route-des-cimes : fermeture impossible avec les droites ajustables (résidu {:.1} m)",
                m.hypot(rx, rz)
            ));
        };
        for (i, d) in choix.droites {
            let l = partition[i].droite;
            seq[i].droite += d * l / l;
        }
    }
    seq.iter_mut().for_each(Sequence::mesurer);
    let plan = integrer_plan(m, &seq);
    let angle_ajuste = seq[ic].angle - partition[ic].angle;
    Ok((seq, plan, angle_ajuste))
}

/// Entonnoir : la limite ne varie pas de plus de 0,35 m par mètre, pour qu'aucune glissière ne saute.
fn entonnoir(l: &mut Colonne, ds: f64, passes: usize) {
    let n = l.len();
    for _ in 0..passes {
        for j in 1..=2 * n {
            let i = j % n;
            let v = min(l[i], l[(i + n - 1) % n] + 0.35 * ds);
            l.ecrire(i, v);
        }
        for j in (0..2 * n).rev() {
            let i = j % n;
            let v = min(l[i], l[(i + 1) % n] + 0.35 * ds);
            l.ecrire(i, v);
        }
    }
    for i in 0..n {
        let v = max(l[i], DEMI + 0.9);
        l.ecrire(i, v);
    }
}

/// `etude` rend le tracé témoin de 9 618 m au lieu de la reconstruction que le jeu emploie.
pub fn creer(etude: bool, m: Maths) -> Result<Parcours, Erreur> {
    let reference = partition(etude);
    let (mut seq, p, angle_ajuste) = fermer(m, &reference)?;
    let longueur = p.longueur;
    let n = arrondi(longueur / PAS) as usize;
    let ds = longueur / n as f64;
    let bornes = bornes(&seq);
    for (q, b) in seq.iter_mut().zip(bornes.windows(2)) {
        (q.debut, q.fin) = (b[0], b[1]);
    }
    let nombre = seq.len();
    // Rééchantillonnage au pas du jeu ; le résidu de fermeture se répartit le long du tour.
    let (ex, ez) = (p.x[p.nf] - p.x[0], p.z[p.nf] - p.z[0]);
    let tour = p.cap[p.nf] - p.cap[0];
    let ea = tour - 2. * PI * signe(tour);
    let mut colonnes: [Vec<f64>; 4] = std::array::from_fn(|_| Vec::with_capacity(n));
    let mut sequence_de = Vec::with_capacity(n);
    let mut k = 0;
    for i in 0..n {
        let s = i as f64 * ds;
        let f = s / p.h;
        let j = (f.floor() as usize).min(p.nf - 1);
        let t = f - j as f64;
        let u = s / longueur;
        let lire = |v: &[f64]| v[j] + (v[j + 1] - v[j]) * t;
        colonnes[0].push(lire(&p.x) - ex * u);
        colonnes[1].push(lire(&p.z) - ez * u);
        colonnes[2].push(angle(lire(&p.cap) - ea * u));
        colonnes[3].push(lire(&p.courbure));
        while k < nombre - 1 && s >= bornes[k + 1] {
            k += 1;
        }
        sequence_de.push(k as u16);
    }
    let [x, z, cap, courbure] = colonnes;
    let seq_de = |i: usize| &seq[usize::from(sequence_de[i])];

    // Pentes des séquences ; la pente automatique solde le tour.
    let fixe = |q: &Sequence| match q.pente {
        Pente::Fixe(p) => p / 100.,
        Pente::Auto => 0.,
    };
    let auto = |q: &Sequence| q.pente == Pente::Auto;
    let somme_fixe = (seq.iter()).fold(0., |a, q| {
        a + if auto(q) { 0. } else { fixe(q) * q.longueur }
    });
    let longueur_auto = (seq.iter()).fold(0., |a, q| a + if auto(q) { q.longueur } else { 0. });
    let paliers = (seq.iter())
        .map(|q| {
            if auto(q) {
                -somme_fixe / longueur_auto
            } else {
                fixe(q)
            }
        })
        .collect();
    let mut profil = Raccordee::nouvelle(&seq, paliers, &RACCORDS_PENTE);
    let mut pente: Vec<f64> = (0..n).map(|i| profil.lire(i as f64 * ds)).collect();
    let mut y = vec![0.; n];
    for i in 1..n {
        y[i] = y[i - 1] + (pente[i - 1] + pente[i]) / 2. * ds;
    }
    let ey = y[n - 1] + (pente[n - 1] + pente[0]) / 2. * ds;
    for i in 0..n {
        y[i] -= ey * i as f64 / n as f64;
        pente[i] -= ey / longueur;
    }
    let kv: Vec<f64> = (0..n)
        .map(|i| {
            (pente[(i + 1) % n] - pente[(i + n - 1) % n])
                / (2. * ds * m.puissance_3_2(1. + pente[i] * pente[i]))
        })
        .collect();
    let brut: Vec<f64> = (0..n)
        .map(|i| {
            let q = seq_de(i);
            match q.devers {
                Some(d) => d * RAD,
                None if q.stands || q.couvert.is_some() => 0.,
                None => borner(courbure[i] * 1.6, -0.045, 0.045),
            }
        })
        .collect();
    let devers = moyenne_circulaire(&brut, 10);

    // Limites : celles du jeu, puis celles que chaque séquence impose.
    const MUR: f64 = DEMI + 1.6;
    let (mut limite_g, mut limite_d) = limites(&courbure, LARGEUR);
    for i in 0..n {
        let q = seq_de(i);
        let mut impose = [f64::INFINITY, q.limite_d.unwrap_or(f64::INFINITY)];
        if q.couvert.is_some() {
            impose = impose.map(|v| min(v, MUR));
        }
        if q.pont.is_some() {
            impose = impose.map(|v| min(v, DEMI + 1.5));
        }
        if let Some([genre, _, cote]) = q.bord {
            let v = match genre {
                "vide" => DEMI + 1.4,
                "muret" => DEMI + 1.,
                _ => f64::INFINITY,
            };
            let k = usize::from(cote != "G");
            impose[k] = min(impose[k], v);
        }
        for (l, v) in [&mut limite_g, &mut limite_d].into_iter().zip(impose) {
            if f64::from(v as f32) < l[i] {
                l.ecrire(i, v);
            }
        }
    }
    entonnoir(&mut limite_g, ds, 2);
    entonnoir(&mut limite_d, ds, 2);

    const V: usize = 8;
    let mut vibreur = vec![0; n];
    for i in (0..n).filter(|&i| courbure[i].abs() > 1. / 140.) {
        for j in 0..=2 * V {
            let k = (i + j + n - V) % n;
            let q = seq_de(k);
            if q.vibreurs && q.couvert.is_none() && q.pont.is_none() {
                vibreur[k] = 3;
            }
        }
    }

    // Éléments nommés : les séquences voisines de même nom ne font qu'une plage.
    let plages = |lire: fn(&Sequence) -> Option<[&'static str; 3]>| {
        let mut sortie: Vec<Ouvrage> = Vec::new();
        for q in &seq {
            let Some([genre, nom, cote]) = lire(q) else {
                continue;
            };
            match sortie.last_mut() {
                Some(der) if der.nom == nom && (der.fin - q.debut).abs() < 1e-6 => der.fin = q.fin,
                _ => sortie.push(Ouvrage {
                    genre,
                    cote,
                    ..Ouvrage::nouveau(nom, q.debut, q.fin)
                }),
            }
        }
        sortie
    };
    let mut couverts = plages(|q| q.couvert);
    for (i, t) in couverts.iter_mut().enumerate() {
        t.id = format!("cimes-couvert-{i}");
        t.mur = MUR;
        t.hauteur = 6.4;
    }
    let lieux = (LIEUX.iter().zip(1..))
        .map(|(&(nom, court), numero)| {
            let dedans = || seq.iter().filter(|q| q.lieu == numero);
            Lieu {
                nom,
                court,
                categorie: "",
                debut: dedans().next().map_or(0., |q| q.debut),
                fin: dedans().next_back().map_or(0., |q| q.fin),
                s: f64::NAN,
                x: f64::NAN,
                z: f64::NAN,
            }
        })
        .collect();
    let droite = Zone {
        debut: -arrondi(seq[nombre - 1].longueur / PAS) * PAS,
        fin: arrondi(seq[0].longueur / PAS) * PAS,
    };
    let voie = stands::fenetre(droite.debut, droite.fin).map(|v| super::Stands {
        d: LARGEUR / 2. - 1.6,
        demi: 1.6,
        ..v
    });
    let mut c = Parcours {
        id: "route-des-cimes".into(),
        partition: "route-des-cimes",
        nom: "Route-des-Cimes".into(),
        graine: Some(181),
        theme: "montagne".into(),
        genre: Genre::TraceDirige,
        generation: 4,
        essais: 1,
        longueur,
        pas: ds,
        n,
        largeur: LARGEUR,
        limite: LIMITE,
        x: x.into(),
        y: y.into(),
        z: z.into(),
        cap: cap.into(),
        courbure: courbure.into(),
        pente: pente.into(),
        devers: devers.into(),
        limite_g,
        limite_d,
        vibreur,
        ligne_droite: Some(droite),
        secteurs: Some([
            arrondi(n as f64 / 3.) * ds,
            arrondi(2. * n as f64 / 3.) * ds,
        ]),
        sans_stands: voie.is_none(),
        stands: voie,
        tunnel: couverts.iter().find(|t| t.genre == "tunnel").cloned(),
        couverts,
        ponts: plages(|q| q.pont),
        bords: plages(|q| q.bord),
        lieux,
        ..Parcours::vide(m)
    };
    c.preparer_parcours();
    // La voie des stands a élargi la limite droite après l'entonnoir : on le rejoue.
    entonnoir(&mut c.limite_g, ds, 6);
    entonnoir(&mut c.limite_d, ds, 6);
    // Crêtes sans appui aérodynamique, puis freinage corrigé de la gravité.
    let racine = |p: f64| (1. + p * p).sqrt();
    for (i, &kv) in kv.iter().enumerate() {
        if kv < -1e-7 {
            let v = min(c.vitesse[i], (0.45 * G / racine(c.pente[i]) / -kv).sqrt());
            c.vitesse.ecrire(i, v);
        }
    }
    for j in (0..2 * n).rev() {
        let i = j % n;
        let sinus = c.pente[i] / racine(c.pente[i]);
        let dec = max(3., 10. + G * sinus);
        let suivante = c.vitesse[(i + 1) % n];
        let v = min(c.vitesse[i], (suivante * suivante + 2. * dec * ds).sqrt());
        c.vitesse.ecrire(i, v);
    }
    let allongements = (seq.iter().zip(&reference))
        .map(|(q, r)| {
            if q.est_droite() {
                q.droite - r.droite
            } else {
                0.
            }
        })
        .collect();
    c.cimes = Some(Box::new(Cimes {
        mesures: mesurer(&c),
        sequences: seq,
        sequence_de,
        kv,
        fermeture: Fermeture {
            angle_ajuste,
            allongements,
            residu_plan: m.hypot(ex, ez),
            residu_cap: ea,
            residu_vertical: ey,
        },
    }));
    Ok(c)
}

fn mesurer(c: &Parcours) -> Mesures {
    let bornes = |k: &Colonne| {
        (k.iter()).fold((f64::INFINITY, f64::NEG_INFINITY), |(a, b), &v| {
            (min(a, v), max(b, v))
        })
    };
    let (bas, haut) = bornes(&c.y);
    let (pente_min, pente_max) = bornes(&c.pente);
    let kmax = c.courbure.iter().fold(0., |m, v| max(m, v.abs()));
    let raides = c.pente.iter().filter(|&&p| p >= 0.2);
    Mesures {
        longueur: c.longueur,
        denivele: haut - bas,
        pente_min,
        pente_max,
        rayon_min: 1. / kmax,
        longueur_au_20: raides.fold(0., |s, _| s + c.pas),
        longueur_couverte: (c.couverts.iter()).fold(0., |s, t| s + t.fin - t.debut),
        ecart_au_plan_final: c.longueur - LONGUEUR_PLAN_FINAL,
    }
}

pub(super) fn valider(c: &Parcours) -> Vec<String> {
    let n = c.n;
    if n < 8 || c.pas.is_nan() || c.pas <= 0. || !c.longueur.is_finite() {
        return vec!["grille métrique invalide".into()];
    }
    let mut problemes = Vec::new();
    if (c.longueur - n as f64 * c.pas).abs() > 1e-7 {
        problemes.push("longueur incohérente".into());
    }
    let champs = [
        &c.x,
        &c.y,
        &c.z,
        &c.cap,
        &c.courbure,
        &c.pente,
        &c.devers,
        &c.ligne,
        &c.vitesse,
        &c.limite_g,
        &c.limite_d,
    ];
    if !champs
        .iter()
        .all(|k| k.len() == n && k.iter().all(|v| v.is_finite()))
    {
        problemes.push("données non finies".into());
        return problemes;
    }
    let s = (c.maths).hypot(c.x[0] - c.x[n - 1], c.z[0] - c.z[n - 1]);
    if (s - c.pas).abs() > 0.01
        || angle(c.cap[0] - c.cap[n - 1]).abs() > 0.001
        || (c.y[0] - c.y[n - 1]).abs() > 0.01
    {
        problemes.push("boucle mal refermée".into());
    }
    let m = mesurer(c);
    if m.rayon_min < 31.99 || m.pente_max > 0.30001 || m.pente_min < -0.10001 {
        problemes.push("géométrie hors enveloppe".into());
    }
    let bord = c.largeur / 2. + 0.89;
    if (0..n).any(|i| c.limite_g[i] < bord || c.limite_d[i] < bord || c.vitesse[i] < 1.) {
        problemes.push("corridor ou consigne invalide".into());
    }
    if c.couverts.len() != 3 || c.ponts.len() != 1 || c.lieux.len() != 7 || c.stands.is_none() {
        problemes.push("ouvrages ou lieux incomplets".into());
    }
    problemes
}
