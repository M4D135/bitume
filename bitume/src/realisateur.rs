//! Caméras de démonstration.
//!
//! Démonstration de l'accueil, commune aux clients Mac et Windows : portage de Realisateur.hpp.
//! Rien ici n'agit sur la course. Le réalisateur lit un relevé, puis rend une voiture filmée et
//! une caméra. Même graine et même course, mêmes plans.
// Les bornes s'écrivent comme dans l'original, où un NaN ne sort pas de l'intervalle.
#![allow(clippy::manual_range_contains)]
pub mod ramure;
pub mod terrain;
pub mod tournee;

use crate::geometrie_piste::calcul::{Calcul, Natif, V3, borner, longueur, max, min};
use crate::geometrie_piste::{Piste, courbure};
pub use ramure::Ramure;
use std::f64::consts::PI;
use std::fmt;
pub use terrain::{Decor, Terrain};
pub use tournee::{ATTENTE, Attente, ROUTE_SANS_FIN, Tirage, Tournee};

/// Secondes pendant lesquelles le vainqueur reste à l'image.
pub const APRES_DRAPEAU: f64 = 9.;
/// La Route sans fin n'a pas d'arrivée.
pub const DUREE_ROUTE: f64 = 180.;
pub const TOURS: i32 = 3;
pub const DIFFICULTE: i32 = 2;
/// Les rivaux du championnat. La voiture 0 n'est celle de personne : elle porte le nom du pilote
/// de démonstration du jeu Web.
#[rustfmt::skip]
pub const PILOTES: [&str; 12] = [
    "N. Aubrac", "R. Castagnet", "E. Varenne", "P. Morvan", "L. Brasquet", "H. Delacour",
    "T. Okafor", "J. Vanmeer", "S. Ferrandi", "K. Lindgren", "M. Duvernet", "A. Kowalczyk",
];

#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Voiture {
    pub progression: f64,
    /// Négatif tant que la voiture court.
    pub temps_final: f64,
    pub s: f32,
    pub d: f32,
    pub vitesse: f32,
    pub sante: f32,
    pub rang: i32,
    pub tour: i32,
    pub abandon: bool,
    pub freine: bool,
    pub stands: bool,
}
impl Default for Voiture {
    fn default() -> Self {
        Self {
            progression: 0.,
            temps_final: -1.,
            s: 0.,
            d: 0.,
            vitesse: 0.,
            sante: 1.,
            rang: 1,
            tour: 1,
            abandon: false,
            freine: false,
            stands: false,
        }
    }
}
impl Voiture {
    pub fn en_piste(&self) -> bool {
        self.temps_final < 0. && !self.abandon
    }
}

#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Releve {
    voitures: [Voiture; 12],
    classement: [usize; 12],
    nombre: usize,
    tours: i32,
    pluie: f32,
    feux: bool,
    route: bool,
}
impl Releve {
    /// Sur la Route sans fin, seule la voiture 0 court, les autres rangs sont la circulation.
    /// Une place sans engagé garde l'état d'une voiture neuve, comme dans l'original.
    pub fn new(
        mut voitures: [Voiture; 12],
        participants: i32,
        tours: i32,
        feux_allumes: i32,
        route: bool,
        pluie: f32,
    ) -> Self {
        let nombre = if route {
            1
        } else {
            participants.clamp(1, 12) as usize
        };
        voitures[nombre..].fill(Voiture::default());
        let mut classement = [0; 12];
        for (i, c) in classement.iter_mut().enumerate().take(nombre) {
            *c = i;
        }
        classement[..nombre].sort_by_key(|&i| voitures[i].rang);
        Self {
            voitures,
            classement,
            nombre,
            tours,
            pluie,
            feux: feux_allumes >= 0,
            route,
        }
    }
    fn engages(&self) -> &[Voiture] {
        &self.voitures[..self.nombre]
    }
    fn ordre(&self) -> &[usize] {
        &self.classement[..self.nombre]
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Vue {
    Tele,
    Cockpit,
    Poursuite,
    Arceau,
    Arriere,
    Sol,
    Peloton,
}
const NOMBRE_VUES: usize = 7;
const DUREES: [f32; NOMBRE_VUES] = [7., 6., 5., 6., 5., 4., 5.];
const POIDS_VUES: [f32; NOMBRE_VUES] = [12., 12., 14., 11., 6., 12., 12.];
impl Vue {
    pub fn embarquee(self) -> bool {
        matches!(
            self,
            Self::Cockpit | Self::Poursuite | Self::Arceau | Self::Arriere
        )
    }
    pub fn posee(self) -> bool {
        matches!(self, Self::Tele | Self::Sol)
    }
    fn duree(self) -> f64 {
        f64::from(DUREES[self as usize])
    }
}
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Motif {
    Grille,
    Depart,
    Duel,
    Tete,
    Depassement,
    Action,
    Abandon,
    Freinage,
    Pluie,
    Sprint,
    Arrivee,
    Honneur,
    Route,
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Plan {
    pub vue: Vue,
    pub motif: Motif,
    pub sujet: usize,
    pub debut: f64,
    pub fin: f64,
    pub cote: f32,
    pub angle: f32,
    pub virage: &'static str,
}
impl Default for Plan {
    fn default() -> Self {
        Self {
            vue: Vue::Arceau,
            motif: Motif::Grille,
            sujet: 0,
            debut: 0.,
            fin: 0.,
            cote: 1.,
            angle: 0.,
            virage: "",
        }
    }
}
impl Plan {
    /// Numéro de la caméra du rendu. Les deux postes prennent la vue libre.
    pub fn camera(&self) -> i32 {
        [8, 0, 1, 4, 6, 8, 5][self.vue as usize]
    }
}
#[derive(Clone, Copy, Default, PartialEq, Eq, Debug)]
pub struct Annonce {
    pub titre: &'static str,
    pub pilote: Option<usize>,
}

/// Pose affichée d'une voiture, dans le repère de la piste.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Pose {
    pub s: f32,
    pub d: f32,
    pub lacet: f32,
    pub vitesse: f32,
    pub hauteur: f32,
    pub arrive: bool,
}
/// Caméra libre des postes de bord de piste. `angle` est la tangente du demi-champ horizontal,
/// `s` et `sol` situent le pied du poste sur la piste.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct PosteCamera {
    pub oeil: V3,
    pub cible: V3,
    pub angle: f32,
    pub s: f32,
    pub sol: f32,
}

const JUSQU_AU_BOUT: f64 = 1e9;
/// Le peloton s'élance avant la première coupe.
const APRES_VERT: f64 = 2.5;
const DUEL: f32 = 30.;
const ALLURE: f32 = 15.;
const ARRET: f32 = 6.;
const FINALE: f64 = 300.;
const PRES_TETE: f64 = 150.;
/// Tangentes de 4°, 14°, 27,5° et 35°. Le compilateur du client Windows les calcule d'avance ;
/// le client Mac appelle `tanf`, qui rend les mêmes valeurs.
const TAN_4: f32 = 0.069_926_81;
const TAN_14: f32 = 0.249_328;
const TAN_27_5: f32 = 0.520_567_06;
const TAN_35: f32 = 0.700_207_53;

#[derive(Clone, Copy, Default, Debug)]
struct Poste {
    s: f32,
    sol: f32,
    oeil: V3,
}
#[derive(Clone, Copy, Debug)]
struct Choc {
    id: usize,
    force: f32,
    t: f64,
    abandon: bool,
}

/// `C` choisit les arrondis du client Mac ou du client Windows.
#[derive(Clone, Debug)]
pub struct Realisateur<C: Calcul = Natif> {
    terrain: Terrain<C>,
    alea: Tirage,
    vu: Releve,
    plan: Plan,
    poste: Poste,
    choc: Option<Choc>,
    /// Numéro du dernier plan de chaque vue.
    vues: [i32; NOMBRE_VUES],
    ordre: [usize; 12],
    numero: i32,
    vainqueur: Option<usize>,
    sprint: bool,
    neige: bool,
    horloge: f64,
    vert: Option<f64>,
    drapeau: Option<f64>,
    dernier_tour: Option<f64>,
    freinage: f64,
    averse: f64,
    masque: Option<f64>,
    /// Compte les coupes, changements de poste compris : l'image précédente et les sons en
    /// attente n'ont plus rien à voir avec la suivante.
    pub coupes: u32,
}
impl<C: Calcul> Default for Realisateur<C> {
    fn default() -> Self {
        Self {
            terrain: Terrain::relever(&Piste::default()),
            alea: Tirage::default(),
            vu: Releve::default(),
            plan: Plan::default(),
            poste: Poste::default(),
            choc: None,
            vues: [0; NOMBRE_VUES],
            ordre: [0; 12],
            numero: 0,
            vainqueur: None,
            sprint: false,
            neige: false,
            horloge: 0.,
            vert: None,
            drapeau: None,
            dernier_tour: None,
            freinage: -1e9,
            averse: -1e9,
            masque: None,
            coupes: 0,
        }
    }
}

fn lisse<C: Calcul>(x: f32) -> f32 {
    let x = borner(x, 0., 1.);
    x * x * C::somme(-2., x, 3.)
}
fn cap<C: Calcul>(piste: &Piste, p: &Pose) -> V3 {
    let lieu = |s| piste.position::<C>(s).axe();
    let a = C::normaliser(lieu(p.s + 1.) - lieu(p.s - 1.));
    // L'original appelle sinf puis cosf. Sans cette barrière, LLVM les réunit en un `sincosf`,
    // une autre fonction de la bibliothèque du système.
    let (sinus, cosinus) = (p.lacet.sin(), std::hint::black_box(p.lacet).cos());
    C::plus(piste.position::<C>(p.s).droite() * sinus, a, cosinus)
}
/// Mètres au-delà du bord de la chaussée, négatifs dessus.
fn dehors<C: Calcul>(piste: &Piste, v: &Voiture) -> f32 {
    v.d.abs() - piste.position::<C>(v.s).demi_largeur
}
/// Une voiture arrêtée ou partie dans le décor ne porte pas un plan de course.
fn en_course<C: Calcul>(piste: &Piste, v: &Voiture) -> bool {
    v.vitesse > ALLURE && dehors::<C>(piste, v) < 1.5
}

// Choix des postes de bord de piste.
impl<C: Calcul> Realisateur<C> {
    fn cible(&self, decor: &Decor, i: usize) -> V3 {
        let v = &self.vu.voitures[i];
        decor.piste.lieu::<C>(v.s, v.d, 0.).monter(0.65)
    }
    /// Le premier poste dégagé convient. Sous les arbres, le moins voilé.
    fn choisir_poste(&mut self, decor: &Decor) -> Option<Poste> {
        let Decor { piste, abords } = decor;
        let v = self.vu.voitures[self.plan.sujet];
        let cible = self.cible(decor, self.plan.sujet);
        let ras = self.plan.vue == Vue::Sol;
        let u = self.alea.tirer() as f32;
        let avances = if ras {
            [C::somme(4., self.plan.angle, 55.), 38., 26., 68., 46.]
        } else {
            [(23., 74.), (12., 32.), (16., 68.), (8., 22.), (10., 50.)]
                .map(|(part, base)| C::somme(part, u, base))
        };
        let mut mieux = None;
        let mut voile = 0.3;
        for avance in avances {
            if piste.ouvert && v.s + avance > piste.longueur - 8. {
                continue;
            }
            let s = piste.ramener::<C>(v.s + avance);
            let i = piste.intervalle::<C>(s).a;
            if self.terrain.croise(i) || abords.couvert(s, 25.) {
                continue;
            }
            let e = piste.position::<C>(s);
            let courbe = courbure::<C>(
                &piste.position::<C>(s - 6.),
                &piste.position::<C>(s + 6.),
                12.,
            );
            // Le grand plan se tient dehors du virage, la caméra basse dedans.
            let mut cote = if courbe > 1e-4 {
                -1.
            } else if courbe < -1e-4 {
                1.
            } else if u < 0.5 {
                -1.
            } else {
                1.
            };
            if ras {
                cote = if courbe.abs() > 1e-4 {
                    -cote
                } else {
                    self.plan.cote
                };
            }
            for c in [cote, -cote] {
                let dernier = piste.points.len().saturating_sub(1);
                let large = [i, i.saturating_sub(1), dernier.min(i + 1)]
                    .into_iter()
                    .fold(255., |large, k| {
                        min(large, Terrain::<C>::libre(piste, k, c > 0.))
                    });
                let mini = if ras { 0.35 } else { 0.6 };
                if large < mini + 0.2 {
                    continue;
                }
                let plein = min(if ras { 1.1 } else { 3.2 }, max(mini, large - 0.45));
                let cadre = e.droite();
                let plat = C::normaliser(V3::new(cadre.x, 0., cadre.z));
                // Sous une branche, se rapprocher du bord et se baisser.
                for repli in [0., 0.6, 1.] {
                    let retrait = C::somme(mini - plein, repli, plein);
                    let bord = C::plus(e.axe(), cadre, c * e.demi_largeur);
                    let mut pied = C::plus(bord, plat, c * retrait);
                    let route = max(e.y, pied.y);
                    let sol = max(route, abords.altitude::<C>(pied.x, pied.z));
                    if sol > route + 2.5 {
                        continue;
                    }
                    pied.y = sol
                        + if ras {
                            0.62
                        } else if abords.stands(s, 0.) {
                            C::somme(0.9, u, 1.35)
                        } else {
                            (2.2 + u) * C::somme(-0.35, repli, 1.)
                        };
                    let recul = (cible.x - pied.x).hypot(cible.z - pied.z);
                    if recul < if ras { 3.5 } else { 4. }
                        || !self.terrain.degage(decor, pied, s, cible, v.s)
                    {
                        continue;
                    }
                    let part = Terrain::<C>::feuillage(decor, pied, s, &v, ras);
                    if part < voile {
                        voile = part;
                        mieux = Some(Poste {
                            s,
                            sol: route,
                            oeil: pied,
                        });
                    }
                    if voile < 0.08 {
                        return mieux;
                    }
                }
            }
        }
        mieux
    }
    fn poser(&mut self, decor: &Decor) -> bool {
        let Some(poste) = self.choisir_poste(decor) else {
            return false;
        };
        self.poste = poste;
        self.masque = None;
        true
    }
    /// Aucun poste ne voit la voiture : la poursuite prend la suite du plan.
    fn replier(&mut self, avant: Vue) {
        self.plan.vue = if avant == Vue::Poursuite {
            Vue::Arceau
        } else {
            Vue::Poursuite
        };
        self.vues[self.plan.vue as usize] = self.numero;
    }
    fn suivre_poste(&mut self, decor: &Decor) {
        if !self.plan.vue.posee() {
            return;
        }
        let v = self.vu.voitures[self.plan.sujet];
        let cible = self.cible(decor, self.plan.sujet);
        let Poste { s, oeil, .. } = self.poste;
        let passe = decor.piste.ecart(v.s - s);
        self.masque = if self.terrain.degage(decor, oeil, s, cible, v.s) {
            None
        } else {
            self.masque.or(Some(self.horloge))
        };
        let tele = self.plan.vue == Vue::Tele;
        let cache = self.masque.is_some_and(|t| self.horloge - t > 0.15);
        let loin = if tele {
            passe > 25. || passe < -200.
        } else {
            passe > 70.
        };
        let pres = tele && (cible.x - oeil.x).hypot(cible.z - oeil.z) < 3.2;
        if !cache && !loin && !pres {
            return;
        }
        // La caméra basse ne suit pas la voiture au loin : le plan s'achève, sauf derrière le
        // vainqueur, que l'on retrouve plus avant.
        if !tele && self.plan.motif != Motif::Honneur {
            self.plan.fin = min(self.plan.fin, max(self.horloge, self.plan.debut + 1.2));
            return;
        }
        self.coupes = self.coupes.wrapping_add(1);
        if !self.poser(decor) {
            self.replier(self.plan.vue);
        }
    }
}

type Choix = Vec<(usize, f32)>;

// Choix des plans.
impl<C: Calcul> Realisateur<C> {
    fn couper(&mut self, decor: &Decor, vue: Vue, sujet: usize, duree: f64, motif: Motif) {
        self.couper_virage(decor, vue, sujet, duree, motif, "");
    }
    fn couper_virage(
        &mut self,
        decor: &Decor,
        vue: Vue,
        sujet: usize,
        duree: f64,
        motif: Motif,
        virage: &'static str,
    ) {
        let avant = if self.numero != 0 {
            self.plan.vue
        } else {
            Vue::Peloton
        };
        self.numero += 1;
        self.coupes = self.coupes.wrapping_add(1);
        self.masque = None;
        let v = self.vu.voitures[sujet];
        self.plan = Plan {
            vue,
            motif,
            sujet,
            debut: self.horloge,
            fin: self.horloge + duree,
            cote: if v.d > 0. { -1. } else { 1. },
            angle: (self.alea.tirer() * 2. * PI) as f32,
            virage,
        };
        self.vues[vue as usize] = self.numero;
        if vue.posee() && !self.poser(decor) {
            self.replier(avant);
        }
        if self.plan.vue == Vue::Peloton && Terrain::<C>::voute(decor, &v) {
            self.replier(avant);
        }
    }
    fn tirer(&mut self, choix: &[(usize, f32)]) -> Option<usize> {
        let total = choix.iter().fold(0., |total, x| total + x.1);
        let mut u = self.alea.tirer() as f32 * total;
        choix
            .iter()
            .find(|x| {
                u -= x.1;
                u <= 0.
            })
            .or(choix.last())
            .map(|x| x.0)
    }
    /// Une caméra oubliée depuis longtemps pèse plus lourd : toutes servent.
    fn poids(&self, v: Vue) -> f32 {
        let oubli = (self.numero + 1 - self.vues[v as usize]).min(8);
        POIDS_VUES[v as usize] * C::somme(0.45, oubli as f32, 1.)
    }
    fn tirer_vue(&mut self, decor: &Decor, liste: &[Vue], sujet: usize, lente: bool) -> Vue {
        let choix: Choix = liste
            .iter()
            .enumerate()
            .filter(|&(_, &v)| {
                !((self.numero != 0 && v == self.plan.vue)
                    || (lente && v.embarquee())
                    || (v == Vue::Arriere && !self.chassee(sujet))
                    || (v == Vue::Peloton && Terrain::<C>::voute(decor, &self.vu.voitures[sujet])))
            })
            .map(|(i, &v)| (i, self.poids(v)))
            .collect();
        if choix.is_empty() {
            return Vue::Poursuite;
        }
        self.tirer(&choix).map_or(Vue::Poursuite, |i| liste[i])
    }
    fn duree(&mut self, v: Vue) -> f64 {
        f64::from(DUREES[v as usize] - 1.) + 2. * self.alea.tirer()
    }
    fn chassee(&self, id: usize) -> bool {
        let p = self.vu.voitures[id].progression;
        self.vu.engages().iter().enumerate().any(|(i, v)| {
            i != id && v.en_piste() && p > v.progression && p - v.progression < f64::from(DUEL)
        })
    }
    /// La vue du cockpit, sauf si elle est déjà à l'image.
    fn vue_du_pilote(&self) -> Vue {
        if self.numero != 0 && self.plan.vue == Vue::Cockpit {
            Vue::Poursuite
        } else {
            Vue::Cockpit
        }
    }
    /// Une voiture freine à l'entrée d'un virage, filmée depuis celle qui la suit.
    fn filmer_freinage(&mut self, decor: &Decor, en_piste: &[usize]) -> bool {
        let piste = &decor.piste;
        if self.horloge - self.freinage < 18. {
            return false;
        }
        for paire in en_piste.windows(2) {
            let (devant, suit) = (self.vu.voitures[paire[0]], self.vu.voitures[paire[1]]);
            let ecart = devant.progression - suit.progression;
            if !devant.freine
                || !en_course::<C>(piste, &devant)
                || !en_course::<C>(piste, &suit)
                || ecart < 5.
                || ecart > 32.
                || devant.stands
                || suit.stands
            {
                continue;
            }
            let virage = self.terrain.virages.iter().find(|virage| {
                let mut d = virage.sommet - devant.s;
                if !piste.ouvert && d < -8. {
                    d += piste.longueur;
                }
                !(d < -8. || d >= min(125., devant.vitesse * 2.5))
            });
            if let Some(nom) = virage.map(|v| v.nom) {
                self.freinage = self.horloge;
                let vue = self.vue_du_pilote();
                self.couper_virage(decor, vue, paire[1], 4.5, Motif::Freinage, nom);
                return true;
            }
        }
        false
    }
    /// Les mêmes choix sans le sujet en cours, sauf s'il est seul.
    fn autre(&self, liste: Choix) -> Choix {
        let mut l = liste.clone();
        l.retain(|x| !(self.numero != 0 && x.0 == self.plan.sujet));
        if l.is_empty() { liste } else { l }
    }
    fn suivant(&mut self, decor: &Decor) {
        let piste = &decor.piste;
        let voitures = self.vu.voitures;
        let mut en_piste = self.vu.ordre().to_vec();
        en_piste.retain(|&i| voitures[i].en_piste());
        let Some(&tete) = en_piste.first() else {
            let premier = self.vu.classement[0];
            self.couper(decor, Vue::Tele, premier, Vue::Tele.duree(), Motif::Tete);
            return;
        };
        if self.filmer_freinage(decor, &en_piste) {
            return;
        }
        // La voiture qui chasse, pour garder celle de devant à l'image. La tête de course et les
        // écarts courts pèsent plus lourd.
        let mut duels: Choix = vec![];
        for (r, paire) in en_piste.windows(2).enumerate() {
            let v = &voitures[paire[1]];
            let ecart = (voitures[paire[0]].progression - v.progression) as f32;
            if ecart < DUEL && en_course::<C>(piste, v) {
                let poids = (1. + (DUEL - ecart) / DUEL) / C::somme(r as f32, 0.35, 1.);
                duels.push((paire[1], poids));
            }
        }
        let mut tetes: Choix = en_piste
            .iter()
            .filter(|&&id| en_course::<C>(piste, &voitures[id]))
            .zip([4., 3., 2., 1.])
            .map(|(&id, poids)| (id, poids))
            .collect();
        if tetes.is_empty() {
            tetes.push((tete, 1.));
        }
        let mut motif = Motif::Tete;
        let sujet = if voitures[tete].tour >= self.vu.tours && self.alea.tirer() < 0.6 {
            // Dernier tour : on ne quitte guère la tête, ou qui la menace.
            let menace = en_piste.get(1).copied().filter(|&i| {
                voitures[tete].progression - voitures[i].progression < f64::from(DUEL)
            });
            match menace {
                Some(suivante) if self.alea.tirer() < 0.6 => suivante,
                _ => tete,
            }
        } else {
            let choix = if duels.is_empty() {
                tetes
            } else {
                motif = Motif::Duel;
                duels
            };
            let choix = self.autre(choix);
            self.tirer(&choix).unwrap_or(tete)
        };
        let lente = !en_course::<C>(piste, &voitures[sujet]);
        if !lente && self.vu.pluie >= 0.25 && self.horloge - self.averse >= 24. {
            self.averse = self.horloge;
            let vue = self.vue_du_pilote();
            self.couper(decor, vue, sujet, vue.duree(), Motif::Pluie);
            return;
        }
        let toutes = [
            Vue::Tele,
            Vue::Cockpit,
            Vue::Poursuite,
            Vue::Arceau,
            Vue::Arriere,
            Vue::Sol,
            Vue::Peloton,
        ];
        let vue = self.tirer_vue(decor, &toutes, sujet, lente);
        let duree = self.duree(vue);
        self.couper(decor, vue, sujet, duree, motif);
    }

    /// Les chocs se lisent dans la santé : 0,0175 par mètre par seconde. L'abandon près de la
    /// tête passe avant tout le reste.
    fn signaler(&mut self, r: &Releve) {
        if r.feux || r.route || self.drapeau.is_some() || self.sprint || r.nombre != self.vu.nombre
        {
            return;
        }
        let tete = r.voitures[r.classement[0]].progression;
        let mut meilleur = 0.;
        for (i, (a, b)) in self.vu.engages().iter().zip(r.engages()).enumerate() {
            let perdue = b.abandon && !a.abandon && tete - b.progression < PRES_TETE;
            let force = if perdue {
                40.
            } else {
                (a.sante - b.sante) / 0.0175
            };
            if force < 3. || (b.abandon && !perdue) || self.choc.is_some_and(|c| force <= c.force) {
                continue;
            }
            // À force égale, celle qui roule le plus vite des deux.
            let note = C::somme(0.02, b.vitesse, force);
            if note <= meilleur {
                continue;
            }
            meilleur = note;
            self.choc = Some(Choc {
                id: i,
                force,
                t: self.horloge,
                abandon: perdue,
            });
        }
    }
    fn filmer_route(&mut self, decor: &Decor) {
        let v = self.vu.voitures[0];
        if self.vu.feux {
            if self.numero == 0 {
                self.couper(decor, Vue::Arceau, 0, JUSQU_AU_BOUT, Motif::Grille);
            }
            return;
        }
        let vert = *self.vert.get_or_insert(self.horloge);
        let grille = self.plan.motif == Motif::Grille;
        if self.numero != 0 && grille && self.horloge - vert < APRES_VERT {
            return;
        }
        let lente = v.vitesse <= ALLURE;
        if self.numero != 0
            && !grille
            && self.horloge < self.plan.fin
            && !(self.plan.vue.embarquee() && lente && self.horloge - self.plan.debut > 1.5)
        {
            return;
        }
        let vues = [
            Vue::Tele,
            Vue::Sol,
            Vue::Poursuite,
            Vue::Arceau,
            Vue::Cockpit,
        ];
        let vue = self.tirer_vue(decor, &vues, 0, lente);
        let duree = self.duree(vue);
        self.couper(decor, vue, 0, duree, Motif::Route);
    }
    fn filmer_course(&mut self, decor: &Decor) {
        let piste = &decor.piste;
        if self.vu.feux {
            // Les feux et le départ, vus de la dernière ligne : toute la grille.
            if self.numero == 0 {
                let dernier = self.vu.ordre().last().copied().unwrap_or(0);
                self.couper(decor, Vue::Arceau, dernier, JUSQU_AU_BOUT, Motif::Grille);
            }
            return;
        }
        let vert = *self.vert.get_or_insert(self.horloge);
        let premier = self.vu.classement[0];
        let tete = self.vu.voitures[premier];
        if self.dernier_tour.is_none() && self.vu.tours > 1 && tete.tour >= self.vu.tours {
            self.dernier_tour = Some(self.horloge);
        }
        if self.drapeau.is_none() {
            for (i, v) in self.vu.engages().iter().enumerate() {
                if v.temps_final >= 0. {
                    self.drapeau = Some(self.horloge);
                    if self
                        .vainqueur
                        .is_none_or(|w| v.temps_final < self.vu.voitures[w].temps_final)
                    {
                        self.vainqueur = Some(i);
                    }
                }
            }
        }
        if let (Some(t), Some(vainqueur)) = (self.drapeau, self.vainqueur) {
            if t == self.horloge {
                self.couper(decor, Vue::Tele, vainqueur, 6., Motif::Arrivee);
            } else if self.horloge >= self.plan.fin {
                self.couper(decor, Vue::Sol, vainqueur, JUSQU_AU_BOUT, Motif::Honneur);
            }
            return;
        }
        if self.numero == 0 {
            self.ordre = self.vu.classement;
            self.suivant(decor);
            return;
        }
        // Les 300 derniers mètres de la tête se vivent avec elle, sans coupe.
        let ligne = if piste.ouvert {
            f64::from(piste.arrivee - piste.depart)
        } else {
            f64::from(self.vu.tours) * f64::from(piste.longueur)
        };
        if !self.sprint && ligne - tete.progression < FINALE {
            self.sprint = true;
            let vue = self.plan.vue;
            if self.plan.sujet != premier || (vue != Vue::Cockpit && vue != Vue::Poursuite) {
                let vue = if vue == Vue::Poursuite {
                    Vue::Cockpit
                } else {
                    Vue::Poursuite
                };
                self.couper(decor, vue, premier, JUSQU_AU_BOUT, Motif::Sprint);
                return;
            }
            self.plan.fin = JUSQU_AU_BOUT;
        }
        let age = self.horloge - self.plan.debut;
        if self.plan.motif == Motif::Grille {
            if self.horloge - vert >= APRES_VERT {
                self.couper(decor, Vue::Tele, premier, Vue::Tele.duree(), Motif::Depart);
            }
            return;
        }
        if !self.sprint {
            if self.filmer_choc(decor, age) || self.filmer_depassement(decor, age) {
                return;
            }
            self.ordre = self.vu.classement;
        }
        let s = self.vu.voitures[self.plan.sujet];
        // Un choc se filme de dehors. Sans poste libre, la poursuite le montre, puis s'en va.
        let perdue = self.plan.vue.embarquee()
            && age > 1.5
            && (s.vitesse < ARRET || (!self.sprint && !s.stands && dehors::<C>(piste, &s) > 2.5));
        if self.horloge >= self.plan.fin
            || perdue
            || (!s.en_piste() && self.plan.motif != Motif::Abandon)
        {
            self.suivant(decor);
        }
    }
    fn filmer_choc(&mut self, decor: &Decor, age: f64) -> bool {
        let Some(c) = self.choc.take() else {
            return false;
        };
        if self.horloge - c.t >= 1.2
            || matches!(self.plan.motif, Motif::Action | Motif::Abandon)
            || age <= 0.8
            || self.vu.voitures[c.id].temps_final >= 0.
        {
            return false;
        }
        if c.abandon {
            self.couper(decor, Vue::Tele, c.id, 4., Motif::Abandon);
            return true;
        }
        let vue = match self.plan.vue {
            Vue::Tele => Vue::Sol,
            Vue::Sol => Vue::Tele,
            _ if self.alea.tirer() < 0.5 => Vue::Sol,
            _ => Vue::Tele,
        };
        self.couper(decor, vue, c.id, 4.2, Motif::Action);
        true
    }
    /// Un dépassement parmi les huit premiers : on coupe sur qui vient de passer.
    fn filmer_depassement(&mut self, decor: &Decor, age: f64) -> bool {
        if matches!(self.plan.motif, Motif::Action | Motif::Depassement) || age <= 2.5 {
            return false;
        }
        let nombre = self.vu.nombre;
        for r in 0..nombre.min(8) {
            let id = self.vu.classement[r];
            let avant = self.ordre[..nombre].iter().position(|&i| i == id);
            let v = self.vu.voitures[id];
            if avant.unwrap_or(nombre) <= r
                || !v.en_piste()
                || !en_course::<C>(&decor.piste, &v)
                || self.alea.tirer() >= 0.7
            {
                continue;
            }
            self.ordre = self.vu.classement;
            let vues = [Vue::Poursuite, Vue::Arriere, Vue::Tele, Vue::Arceau];
            let vue = self.tirer_vue(decor, &vues, id, false);
            self.couper(decor, vue, id, vue.duree(), Motif::Depassement);
            return true;
        }
        false
    }
}

// Ce que l'hôte appelle.
impl<C: Calcul> Realisateur<C> {
    /// La graine vient de l'hôte, qui la tire au hasard.
    pub fn commencer(&mut self, decor: &Decor, graine: u32, neige: bool) {
        *self = Self {
            coupes: self.coupes.wrapping_add(1),
            terrain: Terrain::relever(&decor.piste),
            alea: Tirage {
                etat: graine.wrapping_add(0x51ED_270B),
            },
            neige,
            ..Self::default()
        };
    }
    /// Fenêtre suivante de la Route sans fin : mêmes lieux, autre origine.
    pub fn glisser(&mut self, decor: &Decor, metres: f32) {
        self.poste.s -= metres;
        self.terrain = Terrain::relever(&decor.piste);
    }
    /// Avance de `pas` cent-vingtièmes de seconde.
    pub fn tenir(&mut self, decor: &Decor, r: &Releve, pas: i32) -> &Plan {
        self.horloge += f64::from(pas) / 120.;
        self.signaler(r);
        self.vu = *r;
        if r.route {
            self.filmer_route(decor);
        } else {
            self.filmer_course(decor);
        }
        self.suivre_poste(decor);
        &self.plan
    }
    pub fn courant(&self) -> &Plan {
        &self.plan
    }
    pub fn terrain(&self) -> &Terrain<C> {
        &self.terrain
    }
    /// État du tirage, pour rejouer une démonstration.
    pub fn alea(&self) -> Tirage {
        self.alea
    }
    /// Œil du poste fixe en cours (écoute du son depuis la caméra).
    pub fn oeil_poste(&self) -> V3 {
        self.poste.oeil
    }
    pub fn s_poste(&self) -> f32 {
        self.poste.s
    }
    pub fn temps(&self) -> f64 {
        self.horloge
    }
    /// `poses` contient les seules voitures engagées. Celle que l'on filme occupe le premier
    /// rang.
    pub fn cadrer(&self, piste: &Piste, poses: &[Pose], aspect: f32) -> PosteCamera {
        let p = poses.first().copied().unwrap_or_default();
        let sujet = piste.lieu::<C>(p.s, p.d, p.hauteur);
        let avant = cap::<C>(piste, &p);
        let Poste { s, sol, oeil } = self.poste;
        if self.plan.vue == Vue::Sol {
            let cible = sujet.monter(0.45);
            let champ = borner(5. / max(0.1, longueur(cible - oeil)), TAN_14, TAN_35);
            return PosteCamera {
                oeil,
                cible,
                angle: aspect * champ,
                s,
                sol,
            };
        }
        // Les voisins élargissent le cadre et le déplacent, sans en sortir le sujet. Il garde de
        // l'air du côté où il va.
        let (dx, dz) = (sujet.x - oeil.x, sujet.z - oeil.z);
        let distance = max(1., dx.hypot(dz));
        let (ux, uz) = (dx / distance, dz / distance);
        let mut ecart = V3::default();
        let (mut masse, mut largeur) = (2., 0.);
        for v in poses.iter().skip(1).filter(|v| !v.arrive) {
            let delta = piste.lieu::<C>(v.s, v.d, v.hauteur) - sujet;
            let carre = C::somme(delta.x, delta.x, delta.z * delta.z);
            if carre >= 36. * 36. || delta.y.abs() > 5. {
                continue;
            }
            let profondeur = C::somme(delta.z, uz, C::somme(delta.x, ux, distance));
            let sens = cap::<C>(piste, v);
            let part = (1. - lisse::<C>((carre - 100.) / (36. * 36. - 100.)))
                * lisse::<C>((profondeur - 3.) / 12.)
                * lisse::<C>(C::somme(sens.x, avant.x, sens.z * avant.z));
            // Un NaN sort aussi.
            if part.partial_cmp(&0.) != Some(std::cmp::Ordering::Greater) {
                continue;
            }
            ecart = C::plus(ecart, delta, part);
            masse += part;
            let travers = C::somme(delta.x, uz, -(delta.z * ux)).abs();
            largeur = max(largeur, part * travers * distance / profondeur);
        }
        ecart = ecart / masse;
        let recul = ecart.x.hypot(ecart.z);
        if recul > 3.2 {
            ecart = ecart * (3.2 / recul);
        }
        let elan = min(2.3, 0.045 * max(0., p.vitesse));
        let demi = 5.1 + min(7.5, 0.77 * largeur);
        PosteCamera {
            oeil,
            cible: (C::plus(sujet, avant, elan) + ecart).monter(0.6),
            angle: aspect * borner(demi / (distance * max(1., aspect)), TAN_4, TAN_27_5),
            s,
            sol,
        }
    }
    /// `fini` : la course elle-même est finie.
    pub fn terminee(&self, fini: bool) -> bool {
        fini || self
            .drapeau
            .is_some_and(|t| self.horloge - t >= APRES_DRAPEAU)
            || (self.vu.route && self.horloge >= DUREE_ROUTE)
            || self.horloge >= 1800.
    }
    pub fn legende(&self) -> String {
        self.to_string()
    }
    pub fn annonce(&self) -> Annonce {
        let depuis = |t: Option<f64>, duree| t.is_some_and(|t| self.horloge - t < duree);
        let titre = if self.drapeau.is_some() {
            return Annonce {
                titre: "Drapeau à damier",
                pilote: self.vainqueur,
            };
        } else if depuis(self.vert, 1.8) {
            "Départ"
        } else if depuis(self.dernier_tour, 3.) {
            "Dernier tour"
        } else {
            ""
        };
        Annonce {
            titre,
            pilote: None,
        }
    }
}
/// Légende du plan en cours.
impl<C: Calcul> fmt::Display for Realisateur<C> {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        let pilote = PILOTES[self.plan.sujet];
        let debut = match (self.plan.motif, self.neige) {
            (Motif::Freinage, _) => return write!(f, "Freinage · {}", self.plan.virage),
            (Motif::Pluie, true) => "Sous la neige",
            (Motif::Pluie, false) => "Sous la pluie",
            _ => match self.plan.vue {
                Vue::Tele => "Bord de piste",
                Vue::Cockpit => "Caméra embarquée",
                Vue::Poursuite => "Poursuite",
                Vue::Arceau => "Au-dessus de l’arceau",
                Vue::Arriere => "Caméra arrière",
                Vue::Sol => "Au ras de la piste",
                Vue::Peloton => "Dans le peloton",
            },
        };
        write!(f, "{debut} · {pilote}")
    }
}
