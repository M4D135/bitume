//! Bords de route : publicités et portions dangereuses, traduits de `src/bords.js` (planification et limites).
//!
//! Tout vient d'un générateur propre au circuit, jamais du hasard du décor ni de celui de la course. L'original garde
//! le plan sur le circuit ; ici, l'appelant le conserve. La pose des objets appartient au décor.
use crate::couverts::{
    Couvert,
    math::{borner, max, min},
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Marque {
    pub nom: &'static str,
    pub produit: &'static str,
}
/// Marques imaginaires, dans l'ordre d'origine : le tirage en dépend.
pub const MARQUES: [Marque; 24] = {
    const fn m(nom: &'static str, produit: &'static str) -> Marque {
        Marque { nom, produit }
    }
    [
        m("BRAVELIN", "pneus"),
        m("CARBOLÈNE", "huiles"),
        m("VIRAGEX", "bougies"),
        m("MARMOTTE", "eau de source"),
        m("OCRANE", "carburant"),
        m("GRIFFAL", "freins"),
        m("LUMENOR", "phares"),
        m("PIVOLINE", "lubrifiants"),
        m("ZÉNOBE", "montres"),
        m("FLAMMÈCHE", "allumage"),
        m("NORDALE", "batteries"),
        m("ASTRAN", "autoradios"),
        m("VELUDOR", "sièges"),
        m("KÉRIAN", "jantes"),
        m("FULGOR", "essence"),
        m("PAMPILLE", "confiserie"),
        m("SIROCCAN", "climatisation"),
        m("BOURRASQUE", "pneus pluie"),
        m("ÉCLISSE", "cycles"),
        m("MÉRIDALE", "cartes routières"),
        m("TRAMONTE", "amortisseurs"),
        m("CALISTRE", "peintures"),
        m("OPALINE", "pare-brise"),
        m("GRANVAL", "assurances"),
    ]
};
const TEINTES: [[f64; 3]; 8] = [
    [0.86, 0.12, 0.08],
    [0.98, 0.78, 0.10],
    [0.10, 0.28, 0.70],
    [0.06, 0.52, 0.30],
    [0.95, 0.95, 0.92],
    [0.08, 0.08, 0.09],
    [0.92, 0.40, 0.06],
    [0.40, 0.14, 0.55],
];
const EMBLEMES: [&str; 5] = ["disque", "losange", "chevron", "bandes", "soleil"];

/// Identité visuelle d'une marque, tirée de son nom.
#[derive(Clone, Debug, PartialEq)]
pub struct Identite {
    pub fond: [f64; 3],
    pub accent: [f64; 3],
    pub texte: [f64; 3],
    pub embleme: &'static str,
    /// Largeurs des six premières lettres au plus.
    pub lettres: Vec<f64>,
}
// Les unités UTF-16 sont celles de charCodeAt.
fn hacher(s: &str) -> u32 {
    s.encode_utf16()
        .fold(2166136261, |h, c| (h ^ u32::from(c)).wrapping_mul(16777619))
}
pub fn identite(nom: &str) -> Identite {
    let h = hacher(nom) as usize;
    let rang = h % 8;
    let fond = TEINTES[rang];
    let mut accent = (h >> 3) % 8;
    if accent == rang {
        accent = (rang + 3) % 8;
    }
    let clair = fond[0] * 0.3 + fond[1] * 0.59 + fond[2] * 0.11 > 0.5;
    Identite {
        fond,
        accent: TEINTES[accent],
        texte: if clair {
            [0.07, 0.07, 0.08]
        } else {
            [0.96, 0.96, 0.94]
        },
        embleme: EMBLEMES[(h >> 7) % 5],
        lettres: nom
            .encode_utf16()
            .take(6)
            .map(|c| 0.16 + f64::from(c % 5) * 0.05)
            .collect(),
    }
}

struct Alea(u32);
impl Alea {
    fn tirer(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6D2B79F5);
        let mut t = self.0;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        f64::from(t ^ (t >> 14)) / 4294967296.
    }
    /// Entier de 0 à `n` − 1.
    fn rang(&mut self, n: usize) -> usize {
        (self.tirer() * n as f64) as usize
    }
    fn cote(&mut self) -> f64 {
        if self.tirer() < 0.5 { -1. } else { 1. }
    }
}
/// Graine propre aux bords. Le produit passe par un double arrondi, comme en JavaScript.
pub fn graine_bords(graine: u32) -> u32 {
    ((f64::from(graine) * 2246822519.) as u64 as u32) ^ 0x5b0e2d1f
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TypeDanger {
    Arbres,
    Fosse,
    Vide,
    Muret,
    Rochers,
}
use TypeDanger::*;
impl TypeDanger {
    pub fn nom(self) -> &'static str {
        match self {
            Arbres => "arbres",
            Fosse => "fosse",
            Vide => "vide",
            Muret => "muret",
            Rochers => "rochers",
        }
    }
    /// Distance entre le bord de la chaussée et la limite imposée (m), si ce bord en impose une.
    pub fn limite(self) -> Option<f64> {
        match self {
            Vide => Some(LIMITE_VIDE),
            Muret => Some(1.),
            Fosse => Some(2.5),
            Arbres | Rochers => None,
        }
    }
}
const LIMITE_VIDE: f64 = 1.4;

/// Densité des publicités et dangers essayés, dans l'ordre, selon le caractère du lieu.
fn caractere(theme: &str) -> (f64, [TypeDanger; 3]) {
    match theme {
        "cote" => (1.5, [Vide, Muret, Fosse]),
        "montagne" => (0.8, [Vide, Rochers, Muret]),
        "islande" => (0.45, [Rochers, Vide, Fosse]),
        "desert" => (0.8, [Rochers, Fosse, Rochers]),
        "asie" => (1., [Muret, Vide, Arbres]),
        "pacifique" => (0.8, [Vide, Arbres, Muret]),
        "baikal" => (0.7, [Rochers, Arbres, Fosse]),
        _ => (1., [Arbres, Fosse, Arbres]),
    }
}

/// Plage d'abscisses, en mètres.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Zone {
    pub debut: f64,
    pub fin: f64,
}
/// Portion dangereuse. `cote` vaut −1 à gauche et 1 à droite.
#[derive(Clone, Debug, PartialEq)]
pub struct Danger {
    pub genre: TypeDanger,
    pub cote: f64,
    pub debut: f64,
    pub fin: f64,
    pub nom: String,
}
/// Voie des stands, telle que `preparerStands` la laisse.
#[derive(Clone, Copy, Debug)]
pub struct Stands {
    pub cote: f64,
    pub detachee: bool,
    pub debut: f64,
    pub fin: f64,
    pub mur0: f64,
    pub mur1: f64,
    pub garage0: f64,
    pub garage1: f64,
    pub d: f64,
    pub demi: f64,
    pub d_fond: f64,
}
/// Ce que les bords lisent d'un circuit. `courbure` et `pente` ont une valeur par station.
#[derive(Clone, Copy, Debug)]
pub struct Circuit<'a> {
    pub graine: u32,
    /// Partition `ovale-des-forges`, qui n'a aucun bord.
    pub ovale_des_forges: bool,
    pub theme: &'a str,
    pub n: usize,
    pub pas: f64,
    pub longueur: f64,
    pub largeur: f64,
    pub courbure: &'a [f64],
    pub pente: &'a [f64],
    pub ligne_droite: Option<Zone>,
    pub stands: Option<Stands>,
    pub couverts: &'a [Couvert],
    pub ponts: &'a [Zone],
    pub sauts: &'a [Zone],
    /// Dangers déclarés par le tracé ; s'il y en a, aucun n'est tiré.
    pub bords: &'a [Danger],
}

/// Panneau d'une série, sur la glissière de la station `i`.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Bandeau {
    pub i: usize,
    pub cote: f64,
    pub marque: &'static str,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Affiche {
    pub s: f64,
    pub cote: f64,
    pub marque: &'static str,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Passerelle {
    pub s: f64,
    pub marque: &'static str,
}
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Plan {
    pub graine: u32,
    pub marques: Vec<&'static str>,
    pub dangers: Vec<Danger>,
    pub bandeaux: Vec<Bandeau>,
    pub affiches: Vec<Affiche>,
    pub passerelles: Vec<Passerelle>,
}

struct Candidat {
    debut: f64,
    fin: f64,
    cote: f64,
    courbe: bool,
}

impl Circuit<'_> {
    fn ramener(&self, s: f64) -> f64 {
        ((s % self.longueur) + self.longueur) % self.longueur
    }
    fn courbure(&self, i: usize) -> f64 {
        self.courbure.get(i).copied().unwrap_or(f64::NAN)
    }
    /// Ligne des stands, passages couverts, ponts et sauts : ni publicité ni danger. Un ouvrage qui traverse la ligne
    /// de départ ne bloque rien, comme dans l'original.
    pub(crate) fn interdit(&self, s: f64, marge: f64) -> bool {
        let ld = self.ligne_droite.unwrap_or(Zone {
            debut: -150.,
            fin: 150.,
        });
        let x = self.ramener(s);
        let dans = |debut: f64, fin: f64, marge: f64| x > debut - marge && x < fin + marge;
        x <= ld.fin + marge
            || x >= self.longueur + ld.debut - marge
            || self.couverts.iter().any(|t| dans(t.debut, t.fin, marge))
            || self.ponts.iter().any(|p| dans(p.debut, p.fin, 20.))
            || self.sauts.iter().any(|z| dans(z.debut, z.fin, marge))
    }
    fn dans_danger(&self, dangers: &[Danger], s: f64, cote: f64) -> bool {
        dangers
            .iter()
            .any(|d| d.cote == cote && self.ramener(s - d.debut + 40.) < d.fin - d.debut + 80.)
    }
    /// Droites d'au moins 260 m (leurs 200 m du milieu) et extérieurs des courbes de 100 à 600 m de rayon.
    fn candidats(&self, r: &mut Alea) -> Vec<Candidat> {
        const DROITE: f64 = 1. / 600.;
        const SERRE: f64 = 1. / 100.;
        let libre = |debut: f64, fin: f64| {
            !self.interdit(debut, 80.)
                && !self.interdit(fin, 80.)
                && !self.interdit((debut + fin) / 2., 80.)
        };
        let mut candidats = Vec::new();
        let mut i = 0;
        while i < self.n {
            let k = self.courbure(i);
            let mut j = i;
            if k.abs() < DROITE {
                while j < self.n && self.courbure(j).abs() < DROITE {
                    j += 1;
                }
                let milieu = (i + j) as f64 / 2. * self.pas;
                let cote = r.cote();
                if (j - i) as f64 * self.pas >= 260. && libre(milieu - 100., milieu + 100.) {
                    candidats.push(Candidat {
                        debut: milieu - 100.,
                        fin: milieu + 100.,
                        cote,
                        courbe: false,
                    });
                }
                i = j;
                continue;
            }
            // Les virages serrés gardent leurs murs de pneus devant la glissière.
            if k.is_nan() || k.abs() > SERRE {
                i += 1;
                continue;
            }
            while j < self.n
                && (DROITE..=SERRE).contains(&self.courbure(j).abs())
                && (self.courbure(j) > 0.) == (k > 0.)
            {
                j += 1;
            }
            let debut = i as f64 * self.pas - 50.;
            let fin = (j as f64 * self.pas + 30.).min(debut + 260.);
            if fin - debut >= 120. && libre(debut, fin) {
                candidats.push(Candidat {
                    debut,
                    fin,
                    cote: if k > 0. { -1. } else { 1. },
                    courbe: true,
                });
            }
            i = j;
        }
        candidats
    }
    /// Deux à quatre portions, à 500 m au moins l'une de l'autre.
    fn tirer_dangers(&self, r: &mut Alea) -> Vec<Danger> {
        let mut candidats = self.candidats(r);
        let voulus = 2 + r.rang(3);
        let types = caractere(self.theme).1;
        let demi = self.longueur / 2.;
        let mut dangers: Vec<Danger> = Vec::new();
        for _ in 0..8 {
            if dangers.len() >= voulus {
                break;
            }
            let loin = |k: &Candidat| {
                !dangers
                    .iter()
                    .any(|d| (self.ramener(d.debut - k.debut + demi) - demi).abs() < 500.)
            };
            let mut genre = types[dangers.len() % 3];
            // Le vide reste à l'extérieur d'une courbe ; à défaut, un muret.
            if genre == Vide && !candidats.iter().any(|k| k.courbe && loin(k)) {
                genre = Muret;
            }
            // Au Baïkal, les arbres proches ne bordent qu'une droite peu pentue.
            let coniferes = self.theme == "baikal" && genre == Arbres;
            let possibles: Vec<usize> = (0..candidats.len())
                .filter(|&i| {
                    let k = &candidats[i];
                    loin(k)
                        && (genre != Vide || k.courbe)
                        && (!coniferes || !k.courbe && self.peu_pentu(k))
                })
                .collect();
            if possibles.is_empty() {
                break;
            }
            let k = candidats.remove(possibles[r.rang(possibles.len())]);
            dangers.push(Danger {
                genre,
                cote: k.cote,
                debut: k.debut,
                fin: k.fin,
                nom: genre.nom().into(),
            });
        }
        dangers.sort_by(|a, b| a.debut.total_cmp(&b.debut));
        dangers
    }
    fn peu_pentu(&self, k: &Candidat) -> bool {
        let mut s = k.debut;
        while s <= k.fin {
            let i = (self.ramener(s) / self.pas) as usize;
            if self.pente.get(i).is_some_and(|p| p.abs() > 0.025) {
                return false;
            }
            s += self.pas;
        }
        true
    }
    /// Séries de 3 à 6 panneaux d'une même marque, calées sur les segments de glissière de quatre stations.
    fn bandeaux(&self, r: &mut Alea, dangers: &[Danger], marques: &[&'static str]) -> Vec<Bandeau> {
        const RAPIDE: f64 = 1. / 300.;
        // Le décor y pose déjà son panneau isolé.
        let isole = |i: usize| (i / 4) % 9 == 4;
        let exclu = |i: usize, cote: f64| {
            let s = i as f64 * self.pas;
            self.courbure(i).abs() > RAPIDE
                || self.interdit(s, 40.)
                || self.dans_danger(dangers, s, cote)
        };
        let chance = 0.07 * caractere(self.theme).0;
        let mut bandeaux = Vec::new();
        for cote in [-1., 1.] {
            let mut attente = 0;
            for i in (0..self.n.saturating_sub(4)).step_by(4) {
                if attente > 0 {
                    attente -= 1;
                    continue;
                }
                if isole(i) || exclu(i, cote) || r.tirer() > chance {
                    continue;
                }
                let marque = marques[r.rang(marques.len())];
                let nombre = 3 + r.rang(4);
                let mut pose = Vec::with_capacity(nombre);
                let mut j = i;
                while pose.len() < nombre && j + 4 < self.n {
                    if !isole(j) {
                        if exclu(j, cote) {
                            break;
                        }
                        pose.push(Bandeau { i: j, cote, marque });
                    }
                    j += 4;
                }
                if pose.len() < 3 {
                    continue;
                }
                bandeaux.append(&mut pose);
                attente = 10 + r.rang(15);
            }
        }
        bandeaux
    }
    /// Grands panneaux sur pieds des longues droites, un tous les 220 à 300 m, d'un côté puis de l'autre.
    fn affiches(&self, r: &mut Alea, dangers: &[Danger], marques: &[&'static str]) -> Vec<Affiche> {
        const DROITE: f64 = 1. / 800.;
        let mut affiches = Vec::new();
        let mut cote = r.cote();
        let mut prochain = 0.;
        let mut i = 0;
        while i < self.n {
            let s = i as f64 * self.pas;
            if s < prochain || self.courbure(i).abs() > DROITE || self.interdit(s, 60.) {
                i += 1;
                continue;
            }
            let mut j = i;
            while j < self.n && self.courbure(j).abs() <= DROITE {
                j += 1;
            }
            if ((j - i) as f64) * self.pas < 300. {
                i = j + 1;
                continue;
            }
            if self.dans_danger(dangers, s + 80., cote) {
                cote = -cote;
            }
            affiches.push(Affiche {
                s: s + 80.,
                cote,
                marque: marques[r.rang(marques.len())],
            });
            prochain = s + 80. + 220. + r.tirer() * 80.;
            cote = -cote;
            i += 1;
        }
        affiches
    }

    pub fn planifier(&self) -> Plan {
        let graine = graine_bords(self.graine);
        if self.ovale_des_forges {
            return Plan {
                graine,
                ..Plan::default()
            };
        }
        let mut r = Alea(graine);
        let dangers = if self.bords.is_empty() {
            self.tirer_dangers(&mut r)
        } else {
            self.bords.to_vec()
        };
        // 8 à 12 marques, tirées une fois pour le circuit.
        let mut ordre = MARQUES.map(|m| (r.tirer(), m.nom));
        ordre.sort_by(|a, b| a.0.total_cmp(&b.0));
        let nombre = 8 + r.rang(5);
        let marques: Vec<_> = ordre[..nombre].iter().map(|m| m.1).collect();
        let bandeaux = self.bandeaux(&mut r, &dangers, &marques);
        let affiches = self.affiches(&mut r, &dangers, &marques);
        // Une passerelle au bout de la ligne des stands.
        let passerelles = self
            .ligne_droite
            .filter(|ld| ld.fin - 120. > 160.)
            .map(|ld| Passerelle {
                s: ld.fin - 120.,
                marque: marques[0],
            })
            .into_iter()
            .collect();
        Plan {
            graine,
            marques,
            dangers,
            bandeaux,
            affiches,
            passerelles,
        }
    }

    /// Resserre les limites le long des vides, murets et fossés, avec un entonnoir de pente 0,35 à chaque bout. Les
    /// colonnes gardent leur précision d'origine. Rend le nombre de stations touchées.
    pub fn limites<T: Limite>(&self, plan: &Plan, gauche: &mut [T], droite: &mut [T]) -> usize {
        let mut touches = 0;
        for d in &plan.dangers {
            let Some(marge) = d.genre.limite() else {
                continue;
            };
            let colonne = if d.cote < 0. {
                &mut *gauche
            } else {
                &mut *droite
            };
            let cible = self.largeur / 2. + marge;
            let [i0, i1] = bornes(self.pas, d).map(|i| i as i64);
            let i1 = i1 + 4;
            let entonnoir = ((LIMITE_VIDE + 20.) / 0.35 / self.pas).ceil() as i64;
            for i in i0 - entonnoir..=i1 + entonnoir {
                let k = i.rem_euclid(self.n.max(1) as i64) as usize;
                let Some(limite) = colonne.get_mut(k) else {
                    continue;
                };
                let dehors = (i0 - i).max(i - i1).max(0) as f64 * self.pas;
                let s = k as f64 * self.pas;
                let route = match &self.stands {
                    Some(stands) if d.cote > 0. && s >= stands.debut && s <= stands.fin => {
                        self.bord_stands_droit(stands, s) + 1.5
                    }
                    _ => 0.,
                };
                let actuelle = limite.lire();
                // Un NaN traverse Math.min et Math.max : la station reste alors intacte.
                let v = max(route, min(actuelle, cible + dehors * 0.35));
                if v < actuelle {
                    limite.ecrire(v);
                    touches += 1;
                }
            }
        }
        touches
    }
    /// `circuit.bordStands` du côté droit.
    fn bord_stands_droit(&self, stands: &Stands, s: f64) -> f64 {
        let w = self.largeur / 2.;
        if stands.cote < 0. || s <= stands.debut || s >= stands.fin {
            return w;
        }
        let transition = |t: f64| {
            let t = borner(t, 0., 1.);
            t * t * (3. - 2. * t)
        };
        let acces = transition(min(
            (s - stands.debut) / (stands.mur0 - stands.debut),
            (stands.fin - s) / (stands.fin - stands.mur1),
        ));
        let aire = transition(min(
            (s - stands.garage0 + 18.) / 18.,
            (stands.garage1 + 18. - s) / 18.,
        ));
        let demi = stands.demi + 0.8;
        let (centre, fond) = (stands.d, stands.d_fond);
        if stands.detachee {
            let axe = w - demi + (centre - w + demi) * acces;
            max(w, axe + demi + aire * (fond - centre - demi))
        } else {
            w + acces
                * (centre + stands.demi + 0.8 - w + aire * (fond - centre - stands.demi - 0.8))
        }
    }
}

/// Valeur d'une colonne de limites : f32 pour les circuits générés, f64 pour les tracés explicites.
pub trait Limite: Copy {
    fn lire(self) -> f64;
    fn ecrire(&mut self, v: f64);
}
impl Limite for f32 {
    fn lire(self) -> f64 {
        f64::from(self)
    }
    fn ecrire(&mut self, v: f64) {
        *self = v as f32;
    }
}
impl Limite for f64 {
    fn lire(self) -> f64 {
        self
    }
    fn ecrire(&mut self, v: f64) {
        *self = v;
    }
}

/// Première et dernière station d'une portion, calées sur les segments de glissière (multiples de 4). Ce sont des
/// entiers portés par des doubles : l'original rend −0 pour une portion qui commence juste avant la ligne.
pub fn bornes(pas: f64, d: &Danger) -> [f64; 2] {
    [d.debut, d.fin].map(|s| {
        // Math.round : la demie monte et le signe reste.
        let x = s / pas / 4.;
        let bas = x.floor();
        let station = if x - bas >= 0.5 { bas + 1. } else { bas };
        station.copysign(x) * 4.
    })
}
/// Le parapet, le muret ou les balises du fossé remplacent la glissière à la station `i` (prise modulo `n`).
pub fn sans_glissiere(plan: &Plan, n: usize, pas: f64, i: i64, cote: f64) -> bool {
    let k = i.rem_euclid(n.max(1) as i64) as f64;
    plan.dangers.iter().any(|d| {
        let [i0, i1] = bornes(pas, d);
        d.cote == cote && d.genre.limite().is_some() && (i0..=i1).contains(&k)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn circuit<'a>(courbure: &'a [f64], pente: &'a [f64]) -> Circuit<'a> {
        Circuit {
            graine: 42,
            ovale_des_forges: false,
            theme: "montagne",
            n: courbure.len(),
            pas: 2.,
            longueur: 2. * courbure.len() as f64,
            largeur: 12.,
            courbure,
            pente,
            ligne_droite: None,
            stands: None,
            couverts: &[],
            ponts: &[],
            sauts: &[],
            bords: &[],
        }
    }
    /// Alternance de droites de 400 m et de courbes de 200 m de rayon.
    fn courbes() -> Vec<f64> {
        (0..2400)
            .map(|i| if i % 300 < 200 { 0. } else { 0.005 })
            .collect()
    }

    #[test]
    fn plan_reproductible_et_regles_du_jeu() {
        let (courbure, pente) = (courbes(), vec![0.; 2400]);
        let c = circuit(&courbure, &pente);
        let plan = c.planifier();
        assert_eq!(plan, c.planifier());
        assert!((2..=4).contains(&plan.dangers.len()));
        assert!((8..=12).contains(&plan.marques.len()));
        assert!(!plan.bandeaux.is_empty() && !plan.affiches.is_empty());
        for b in &plan.bandeaux {
            assert!(b.i % 4 == 0 && (b.i / 4) % 9 != 4);
            assert!(!c.interdit(b.i as f64 * 2., 40.));
        }
    }
    #[test]
    fn entonnoir_et_glissiere() {
        let (courbure, pente) = (vec![0.; 400], vec![0.; 400]);
        let c = circuit(&courbure, &pente);
        let plan = Plan {
            dangers: vec![Danger {
                genre: Muret,
                cote: -1.,
                debut: 200.,
                fin: 280.,
                nom: "muret".into(),
            }],
            ..Plan::default()
        };
        let (mut g, mut d) = (vec![20f32; 400], vec![20f32; 400]);
        assert!(c.limites(&plan, &mut g, &mut d) > 0);
        assert_eq!((g[100], g[144], g[99], g[200]), (7., 7., 7.7, 20.));
        assert!(d.iter().all(|&v| v == 20.));
        assert!(sans_glissiere(&plan, 400, 2., 100, -1.));
        assert!(!sans_glissiere(&plan, 400, 2., 100, 1.));
        assert!(!sans_glissiere(&plan, 400, 2., 141, -1.));
    }
    #[test]
    fn circuit_vide_sans_panique() {
        let c = circuit(&[], &[]);
        let plan = c.planifier();
        assert!(plan.dangers.is_empty() && plan.bandeaux.is_empty());
        assert_eq!(c.limites::<f64>(&plan, &mut [], &mut []), 0);
    }
}
