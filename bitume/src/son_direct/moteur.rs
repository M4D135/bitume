//! Son.hpp : filtres, onde du douze-cylindres, voix des rivaux, bruits de
//! roulage, météo, écho du lieu et mixage final.
use super::claquements::Claquements;
use super::klaxons::Klaxons;
use super::radio::Radio;
use super::{
    Banques, Consigne, FREQUENCE, HZ, HZ64, Passage, Plateforme, TOUR, borner, glisser, interpoler,
    maxi, mini, serrer, souffle,
};
use std::f64::consts::{PI, SQRT_2};
use std::sync::Arc;

const NIVEAU_RIVAL: f32 = 1.35;
const NIVEAU_GOMME: f32 = 1.409;
const NIVEAU_PLUIE: f32 = 0.335;
const NIVEAU_EAU: f32 = 0.31;
const NIVEAU_VENT: f32 = 0.70;

/// Nœud BiquadFilter de Web Audio, coefficients normalisés par a0, forme
/// directe II transposée.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Biquad {
    pub b0: f32,
    pub b1: f32,
    pub b2: f32,
    pub a1: f32,
    pub a2: f32,
    pub z1: f32,
    pub z2: f32,
}
impl Default for Biquad {
    fn default() -> Self {
        Self {
            b0: 1.,
            b1: 0.,
            b2: 0.,
            a1: 0.,
            a2: 0.,
            z1: 0.,
            z2: 0.,
        }
    }
}
/// Facteur de qualité en décibels pour les passe-bas et passe-haut, gain en
/// décibels pour la crête et le plateau.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Genre {
    PasseBas(f64),
    PasseHaut(f64),
    PasseBande(f64),
    Crete(f64, f64),
    /// Pente unitaire.
    PlateauAigu(f64),
}
impl Biquad {
    fn new<P: Plateforme>(genre: Genre, f: f64) -> Self {
        let mut b = Self::default();
        b.regler::<P>(genre, f);
        b
    }
    /// Change les coefficients et garde les deux mémoires.
    pub fn regler<P: Plateforme>(&mut self, genre: Genre, f: f64) {
        let haut = 0.49 * HZ64;
        let f = if f < 10. {
            10.
        } else if haut < f {
            haut
        } else {
            f
        };
        let (s, c) = P::sin_cos64(2. * PI * f / HZ64);
        let resonance = |q: f64| s / (2. * P::dix(q / 20.));
        let mut a1 = -2. * c;
        let (b0, b1, b2, a0, a2);
        match genre {
            Genre::PasseBas(q) => {
                let (alpha, k) = (resonance(q), 1. - c);
                (b0, b1, b2) = (k / 2., k, k / 2.);
                (a0, a2) = (1. + alpha, 1. - alpha);
            }
            Genre::PasseHaut(q) => {
                let (alpha, k) = (resonance(q), 1. + c);
                (b0, b1, b2) = (k / 2., -k, k / 2.);
                (a0, a2) = (1. + alpha, 1. - alpha);
            }
            Genre::PasseBande(q) => {
                let alpha = s / (2. * q);
                (b0, b1, b2) = (alpha, 0., -alpha);
                (a0, a2) = (1. + alpha, 1. - alpha);
            }
            Genre::Crete(q, gain) => {
                let (alpha, a) = (s / (2. * q), P::dix(gain / 40.));
                (b0, b1, b2) = (P::fma64(alpha, a, 1.), -2. * c, P::fma64(-alpha, a, 1.));
                (a0, a2) = (1. + alpha / a, 1. - alpha / a);
            }
            Genre::PlateauAigu(gain) => {
                let a = P::dix(gain / 40.);
                let beta = SQRT_2 * s * a.sqrt();
                let plus = P::fma64(a - 1., c, a + 1.);
                let moins = P::fma64(-(a - 1.), c, a + 1.);
                b0 = a * (plus + beta);
                b1 = -2. * a * P::fma64(a + 1., c, a - 1.);
                b2 = a * (plus - beta);
                a0 = moins + beta;
                a1 = 2. * P::fma64(-(a + 1.), c, a - 1.);
                a2 = moins - beta;
            }
        }
        self.b0 = (b0 / a0) as f32;
        self.b1 = (b1 / a0) as f32;
        self.b2 = (b2 / a0) as f32;
        self.a1 = (a1 / a0) as f32;
        self.a2 = (a2 / a0) as f32;
    }
    fn copier(&mut self, o: &Self) {
        *self = Self {
            z1: self.z1,
            z2: self.z2,
            ..*o
        };
    }
    fn vider(&mut self) {
        self.z1 = 0.;
        self.z2 = 0.;
    }
    #[inline(always)]
    pub fn filtrer<P: Plateforme>(&mut self, x: f32) -> f32 {
        let y = P::fma(self.b0, x, self.z1);
        self.z1 = P::fma(self.b1, x, -(self.a1 * y)) + self.z2;
        self.z2 = P::fma(self.b2, x, -(self.a2 * y));
        y
    }
    /// Module de la réponse à la fréquence f, pour les contrôles hors ligne.
    pub fn reponse<P: Plateforme>(&self, f: f64) -> f64 {
        let w = 2. * PI * f / HZ64;
        let ((s1, c1), (s2, c2)) = (P::sin_cos64(w), P::sin_cos64(2. * w));
        let [b0, b1, b2, a1, a2] = [self.b0, self.b1, self.b2, self.a1, self.a2].map(f64::from);
        let haut = P::fma64(b2, c2, P::fma64(b1, c1, b0)).hypot(P::fma64(b1, s1, b2 * s2));
        let bas = P::fma64(a2, c2, P::fma64(a1, c1, 1.)).hypot(P::fma64(a1, s1, a2 * s2));
        haut / bas
    }
}

/// Équilibre de la sortie, musique comprise : réglage « Aigus » du joueur et
/// adoucissement pour les haut-parleurs d'un portable.
#[derive(Default)]
pub struct Equilibre {
    aigu: [Biquad; 2],
    medium: [Biquad; 2],
    // Gains en place, en décibels.
    recul: f32,
    appui: f32,
    reste: u32,
}
impl Equilibre {
    pub fn appliquer<P: Plateforme>(&mut self, stereo: &mut [f32], aigus: f32, portable: bool) {
        let (compensation, gain) = if portable { (5., 3.) } else { (0., 0.) };
        let retrait = P::fma(15., 1. - aigus, compensation);
        if self.recul == 0. && self.appui == 0. && retrait == 0. && gain == 0. {
            return;
        }
        for s in stereo.chunks_exact_mut(2) {
            // Réglage changé : crans d'un cinquième de décibel toutes les 1,3 ms.
            if self.reste == 0 {
                self.reste = 63;
                if self.recul != retrait || self.appui != gain {
                    self.recul += serrer(retrait - self.recul, -0.2, 0.2);
                    self.appui += serrer(gain - self.appui, -0.2, 0.2);
                    let (recul, appui) = (f64::from(-self.recul), f64::from(self.appui));
                    self.aigu[0].regler::<P>(Genre::PlateauAigu(recul), 2000.);
                    self.medium[0].regler::<P>(Genre::Crete(0.8, appui), 380.);
                    let (aigu, medium) = (self.aigu[0], self.medium[0]);
                    self.aigu[1].copier(&aigu);
                    self.medium[1].copier(&medium);
                }
            } else {
                self.reste -= 1;
            }
            for (k, x) in s.iter_mut().enumerate() {
                *x = self.medium[k].filtrer::<P>(self.aigu[k].filtrer::<P>(*x));
            }
        }
    }
}

const POINTS: usize = 4096;
const HARMONIQUES: usize = 64;
const COURBE: usize = 2048;

/// Un cycle du douze-cylindres, deux tours de vilebrequin, et la courbe de
/// saturation de son.js.
pub struct OndeMoteur {
    pub spectre: [f32; HARMONIQUES + 1],
    pub cycle: [f32; POINTS + 1],
    pub saturation: [f32; COURBE],
    pub efficace: f32,
}
impl OndeMoteur {
    pub(super) fn construire<P: Plateforme>() -> Self {
        let mut o = Self {
            spectre: [0.; HARMONIQUES + 1],
            cycle: [0.; POINTS + 1],
            saturation: [0.; COURBE],
            efficace: 0.,
        };
        let (mut re, mut im) = ([0f64; HARMONIQUES + 1], [0f64; HARMONIQUES + 1]);
        let mut x = 0x2545_F491u32;
        for k in 1..=HARMONIQUES {
            let rang = k as f64;
            let v = if k % 12 == 0 {
                0.6 / (rang / 12.).powf(0.9)
            } else if k % 6 == 0 {
                0.8 / (rang / 6.).powf(0.85)
            } else if k % 4 == 0 {
                0.42 / (rang / 4.).powf(0.6)
            } else if k % 2 == 0 {
                0.36 / (rang / 2.).powf(0.5)
            } else {
                0.09 / rang.powf(0.35)
            };
            o.spectre[k] = (v * P::fma64(0.22, (rang * 2.3).sin(), 1.)) as f32;
            x = (x ^ (x >> 15)).wrapping_mul(0x2C1B_3C6D);
            let (s, c) = P::sin_cos64(f64::from(x) / 4_294_967_296. * 2. * PI);
            let force = f64::from(o.spectre[k]);
            re[k] = f64::from((force * c) as f32);
            im[k] = f64::from((force * s) as f32);
        }
        let mut onde = [0f64; POINTS];
        let mut pic = 0f64;
        for (i, y) in onde.iter_mut().enumerate() {
            let t = 2. * PI * i as f64 / POINTS as f64;
            for k in 1..=HARMONIQUES {
                let (s, c) = P::sin_cos64(k as f64 * t);
                *y += P::fma64(re[k], c, im[k] * s);
            }
            if pic < y.abs() {
                pic = y.abs();
            }
        }
        let mut energie = 0f64;
        for (c, y) in o.cycle.iter_mut().zip(onde) {
            *c = (y / pic) as f32;
            energie = P::fma64(f64::from(*c), f64::from(*c), energie);
        }
        o.cycle[POINTS] = o.cycle[0];
        o.efficace = (energie / POINTS as f64).sqrt() as f32;
        const RAIDEUR: f64 = 2.2;
        let plafond = RAIDEUR.tanh();
        for (i, y) in o.saturation.iter_mut().enumerate() {
            let x = P::fma64(i as f64 / (COURBE as f64 - 1.), 2., -1.);
            *y = ((x * RAIDEUR).tanh() / plafond) as f32;
        }
        o
    }
    /// Phase en cycles, de 0 inclus à 1 exclu.
    #[inline(always)]
    fn lire<P: Plateforme>(&self, phase: f64) -> f32 {
        let p = phase as f32 * POINTS as f32;
        let i = (p as usize).min(POINTS - 1);
        let a = self.cycle[i];
        P::fma(self.cycle[i + 1] - a, p - i as f32, a)
    }
    /// WaveShaper : entrée bornée à ±1, interpolation linéaire de la courbe.
    #[inline(always)]
    fn saturer<P: Plateforme>(&self, x: f32) -> f32 {
        const DERNIER: usize = COURBE - 1;
        let v = DERNIER as f32 * 0.5 * (x + 1.);
        let positif = v > 0.;
        if !positif {
            return self.saturation[0];
        }
        if v >= DERNIER as f32 {
            return self.saturation[DERNIER];
        }
        let i = (v as usize).min(DERNIER - 1);
        let a = self.saturation[i];
        P::fma(self.saturation[i + 1] - a, v - i as f32, a)
    }
}

/// Période de recalcul des filtres asservis, comptée depuis le départ de
/// chaque source : le rendu ne dépend pas de la taille des blocs.
const CADENCE_FILTRES: u64 = 32;

/// voixRival de son.js : même onde de cycle, corps à 170 Hz et passe-bas
/// plus fermé que celui du joueur.
#[derive(Clone, Copy)]
struct Voix {
    phase: f64,
    regime: f32,
    tours: f32,
    gauche: f32,
    droite: f32,
    gaz: f32,
    coupe: f32,
    horloge: u32,
    corps: Biquad,
    pb: Biquad,
}
impl Voix {
    fn new(patron: &Biquad) -> Self {
        Self {
            phase: 0.,
            regime: 0.,
            tours: 0.,
            gauche: 0.,
            droite: 0.,
            gaz: 0.5,
            coupe: 0.,
            horloge: 0,
            corps: *patron,
            pb: Biquad::default(),
        }
    }
    fn melanger<P: Plateforme>(
        &mut self,
        stereo: &mut [f32],
        r: &Passage,
        onde: &OndeMoteur,
        volume: f32,
    ) {
        let reel = if r.tours > 0. { r.tours } else { r.regime };
        let present = r.regime > 0.;
        if self.regime == 0. && present {
            self.regime = r.regime;
            self.tours = reel;
            self.gaz = r.gaz;
        }
        let (cible, moteur, ouverture) = if present {
            (r.regime, reel, r.gaz)
        } else {
            (self.regime, self.tours, self.gaz)
        };
        for s in stereo.chunks_exact_mut(2) {
            // Voix éteinte : tout repart de zéro à cet échantillon, sauf la
            // phase et les coefficients du passe-bas, comme dans l'original.
            if r.regime <= 0. && self.gauche + self.droite < 1e-5 {
                self.regime = 0.;
                self.tours = 0.;
                self.gauche = 0.;
                self.droite = 0.;
                self.coupe = 0.;
                self.gaz = 0.5;
                self.horloge = 0;
                self.corps.vider();
                self.pb.vider();
                return;
            }
            self.regime = P::fma(cible - self.regime, 0.002, self.regime);
            self.tours = P::fma(moteur - self.tours, 0.002, self.tours);
            glisser::<P>(&mut self.gaz, ouverture, 0.002);
            glisser::<P>(&mut self.gauche, r.gauche, 0.0015);
            glisser::<P>(&mut self.droite, r.droite, 0.0015);
            if u64::from(self.horloge).is_multiple_of(CADENCE_FILTRES) {
                // Le Doppler déplace la hauteur, pas la coupure du moteur.
                let f = P::fma(0.22, self.tours, P::fma(2600., self.gaz, 700.));
                let f = 0.75 * serrer(f, 600., 6500.);
                if f != self.coupe {
                    self.coupe = f;
                    self.pb.regler::<P>(Genre::PasseBas(0.8), f64::from(f));
                }
            }
            self.horloge = self.horloge.wrapping_add(1);
            // Fondamentale du cycle moteur : régime / 120.
            self.phase += f64::from(self.regime) / (120. * HZ64);
            if self.phase >= 1. {
                self.phase -= 1.;
            }
            let corps = self.corps.filtrer::<P>(0.9 * onde.lire::<P>(self.phase));
            let x = volume * NIVEAU_RIVAL * self.pb.filtrer::<P>(corps);
            s[0] = P::fma(x, self.gauche, s[0]);
            s[1] = P::fma(x, self.droite, s[1]);
        }
    }
}

/// moteur() de son.js : deux bancs désaccordés, sous-grave du vilebrequin,
/// saturation suréchantillonnée deux fois, résonances et râpe de bruit.
struct V12 {
    phase_a: f64,
    phase_b: f64,
    phase_sub: f64,
    phase_hachoir: f64,
    accord_a: f32,
    accord_b: f32,
    sub_avant: f32,
    coupe: f32,
    poste: f32,
    ligne: [f32; 16],
    curseur: usize,
    grave: Biquad,
    echappement: Biquad,
    corps: Biquad,
    admission: Biquad,
    doux: Biquad,
    pb: Biquad,
    rape: Biquad,
}
impl V12 {
    /// Demi-bande à quinze prises.
    const PRISES: [f32; 4] = [0.304_920_82, -0.071_334_64, 0.019_733_378, -0.003_390_347_7];
    fn new<P: Plateforme>() -> Self {
        Self {
            phase_a: 0.,
            phase_b: 0.,
            phase_sub: 0.,
            phase_hachoir: 0.,
            accord_a: 1.,
            accord_b: 1.,
            sub_avant: 0.,
            coupe: 0.,
            poste: -1.,
            ligne: [0.; 16],
            curseur: 0,
            grave: Biquad::new::<P>(Genre::PasseHaut(0.7), 32.),
            echappement: Biquad::default(),
            corps: Biquad::new::<P>(Genre::Crete(1.2, 3.), 520.),
            admission: Biquad::default(),
            doux: Biquad::new::<P>(Genre::PlateauAigu(-4.), 4200.),
            pb: Biquad::default(),
            rape: Biquad::new::<P>(Genre::PasseBande(0.9), 2600.),
        }
    }
    /// Instant en échantillons depuis le départ, intérieur de 0 (dehors) à 1.
    fn regler<P: Plateforme>(&mut self, instant: u64, regime: f32, gaz: f32, interieur: f32) {
        let t = instant as f64 / HZ64;
        let lent = 7. * (2. * PI * 0.83 * t).sin();
        let cents = P::fma64(5., (2. * PI * 5.7 * t).sin(), lent);
        self.accord_a = (cents / 1200.).exp2() as f32;
        self.accord_b = ((cents + 9.) / 1200.).exp2() as f32;
        let f = P::fma(0.3, regime, P::fma(3400., gaz, 1300.));
        let f = serrer(f, 900., 8500.) * P::fma(-0.08, interieur, 1.);
        if f != self.coupe {
            self.coupe = f;
            self.pb.regler::<P>(Genre::PasseBas(0.7), f64::from(f));
        }
        if interieur != self.poste {
            self.poste = interieur;
            let interieur = f64::from(interieur);
            let sortie = Genre::Crete(0.9, P::fma64(-2.5, interieur, 9.));
            self.echappement.regler::<P>(sortie, 210.);
            let entree = Genre::Crete(2., P::fma64(2.5, interieur, 1.));
            self.admission.regler::<P>(entree, 1400.);
        }
    }
    #[inline(always)]
    fn produire<P: Plateforme>(
        &mut self,
        onde: &OndeMoteur,
        regime: f32,
        gaz: f32,
        interieur: f32,
        bruit: f32,
    ) -> f32 {
        let r = borner(regime / 13000.);
        let cycle = regime / 120.;
        let attaque = P::fma(1.9, gaz, 1.) * P::fma(0.4, r, 0.8);
        self.phase_sub += f64::from(2. * cycle) / HZ64;
        if self.phase_sub >= 1. {
            self.phase_sub -= 1.;
        }
        let sub = P::fma(0.26, 1. - r, 0.07) * (TOUR * self.phase_sub as f32).sin();
        let pas_a = f64::from(cycle) * f64::from(self.accord_a) / (2. * HZ64);
        let pas_b = f64::from(cycle) * f64::from(self.accord_b) / (2. * HZ64);
        for grondement in [0.5 * (sub + self.sub_avant), sub] {
            self.phase_a += pas_a;
            if self.phase_a >= 1. {
                self.phase_a -= 1.;
            }
            self.phase_b += pas_b;
            if self.phase_b >= 1. {
                self.phase_b -= 1.;
            }
            let bancs = P::fma(
                0.55,
                onde.lire::<P>(self.phase_a),
                0.45 * onde.lire::<P>(self.phase_b),
            );
            self.ligne[self.curseur & 15] = onde.saturer::<P>(attaque * (bancs + grondement));
            self.curseur = self.curseur.wrapping_add(1);
        }
        self.sub_avant = sub;
        let lu = |recul: usize| self.ligne[self.curseur.wrapping_sub(1 + recul) & 15];
        let p = Self::PRISES;
        let mut x = P::fma(0.5, lu(7), p[0] * (lu(6) + lu(8)));
        x = P::fma(p[1], lu(4) + lu(10), x);
        x = P::fma(p[2], lu(2) + lu(12), x);
        x = P::fma(p[3], lu(0) + lu(14), x);
        x = self.grave.filtrer::<P>(x);
        x = self.echappement.filtrer::<P>(x);
        x = self.corps.filtrer::<P>(x);
        x = self.admission.filtrer::<P>(x);
        x = self.doux.filtrer::<P>(x);
        // Porte ouverte et fermée à chaque allumage, douze par cycle.
        self.phase_hachoir += f64::from(12. * cycle) / HZ64;
        if self.phase_hachoir >= 1. {
            self.phase_hachoir -= 1.;
        }
        let ouverture = P::fma(0.12, gaz, 0.02) * P::fma(0.65, r, 0.35);
        let hache = if self.phase_hachoir < 0.5 { 0.5 } else { -0.5 };
        let porte = P::fma(ouverture, P::fma(0.45, interieur, 0.8), hache);
        let rape = self.rape.filtrer::<P>(bruit);
        x = self.pb.filtrer::<P>(P::fma(porte, rape, x));
        // Le gain de sortie est réduit car la saturation remonte le niveau.
        P::fma(0.4, gaz, 0.5) * 0.34 * x
    }
}

const ECHO: usize = 8192;
const DELAI_MAX: usize = ECHO / 2 - 2;

pub struct Synthese<P: Plateforme> {
    /// Partagés avec le fil du jeu, qui déclenche les sonneries.
    pub klaxons: Arc<Klaxons>,
    /// Sortie sur les haut-parleurs d'un portable, dite par le fil audio.
    pub portable: bool,
    pub radio: Radio<P>,
    banques: &'static Banques,
    claquements: Claquements,
    v12: V12,
    equilibre: Equilibre,
    patron_rival: Biquad,
    rivaux: [Voix; 11],
    coupure: u32,
    en_passage: bool,
    dernier_rate: u64,
    oreille: u32,
    allumage: f32,
    regime: f32,
    charge: f32,
    vitesse: f32,
    crissement: f32,
    pluie: f32,
    gain: f32,
    contact: f32,
    interieur: f32,
    pose: f32,
    gomme: f32,
    finesse: f32,
    roulement: f32,
    vibreur_g: f32,
    vibreur_d: f32,
    phase_bord: f32,
    longitudinal: f32,
    gomme_longue: f32,
    impact: f32,
    phase_choc: f32,
    numero: u64,
    horloge: u64,
    graine: u32,
    // Écho court du lieu : deux retards mélangés, retour assourdi.
    ligne_echo: [[f32; 2]; ECHO / 2],
    index_echo: usize,
    niveau_echo: f32,
    delai_echo: f32,
    sourd_echo: [Biquad; 2],
    // Une paire de filtres par oreille, sauf la gomme.
    bande_gomme: Biquad,
    bande_longue: Biquad,
    pluie_aigue: [Biquad; 2],
    pluie_medium: [Biquad; 2],
    pluie_grave: [Biquad; 2],
    eau: [Biquad; 2],
    air_haut: [Biquad; 2],
    air_bas: [Biquad; 2],
    air_grave: [Biquad; 2],
    reglage_gomme: f32,
    reglage_finesse: f32,
    reglage_longue: f32,
    reglage_eau: f32,
    reglage_air: f32,
    reglage_pluie: f32,
    crepitement: f32,
    averse: f32,
    grondement: f32,
}

impl<P: Plateforme> Default for Synthese<P> {
    /// À construire sur le fil du jeu, avant l'ouverture de la sortie.
    fn default() -> Self {
        let paire = |genre, f| [Biquad::new::<P>(genre, f); 2];
        let patron_rival = Biquad::new::<P>(Genre::Crete(1.1, 5.), 170.);
        Self {
            klaxons: Arc::default(),
            portable: false,
            radio: Radio::default(),
            banques: P::banques(),
            claquements: Claquements::default(),
            v12: V12::new::<P>(),
            equilibre: Equilibre::default(),
            patron_rival,
            rivaux: [Voix::new(&patron_rival); 11],
            coupure: 0,
            en_passage: false,
            dernier_rate: 0,
            oreille: 0,
            allumage: 1.,
            regime: 4000.,
            charge: 0.,
            vitesse: 0.,
            crissement: 0.,
            pluie: 0.,
            gain: 0.,
            contact: 0.,
            interieur: 1.,
            pose: 0.,
            gomme: 880.,
            finesse: 2.4,
            roulement: 0.,
            vibreur_g: 0.,
            vibreur_d: 0.,
            phase_bord: 0.,
            longitudinal: 0.,
            gomme_longue: 760.,
            impact: 0.,
            phase_choc: 0.,
            numero: 0,
            horloge: 0,
            graine: 495_217,
            ligne_echo: [[0.; 2]; ECHO / 2],
            index_echo: 0,
            niveau_echo: 0.,
            delai_echo: 0.06,
            sourd_echo: paire(Genre::PasseBas(0.7), 2600.),
            bande_gomme: Biquad::default(),
            bande_longue: Biquad::default(),
            // Pas de passe-haut sur le crépitement : c'est la signature des souffles.
            pluie_aigue: paire(Genre::PasseBande(0.35), 4600.),
            pluie_medium: paire(Genre::PasseBande(0.45), 1300.),
            pluie_grave: paire(Genre::PasseBas(0.7), 420.),
            eau: Default::default(),
            air_haut: paire(Genre::PasseHaut(0.7), 110.),
            air_bas: Default::default(),
            air_grave: paire(Genre::PasseBas(0.7), 420.),
            reglage_gomme: 0.,
            reglage_finesse: 0.,
            reglage_longue: 0.,
            reglage_eau: 0.,
            reglage_air: 0.,
            reglage_pluie: -1.,
            crepitement: 0.,
            averse: 0.,
            grondement: 0.,
        }
    }
}

impl<P: Plateforme> Synthese<P> {
    /// Filtres asservis aux grandeurs lissées, recalculés seulement quand
    /// elles ont bougé.
    fn regler(&mut self) {
        self.v12
            .regler::<P>(self.horloge, self.regime, self.charge, self.interieur);
        if self.gomme != self.reglage_gomme || self.finesse != self.reglage_finesse {
            self.reglage_gomme = self.gomme;
            self.reglage_finesse = self.finesse;
            let genre = Genre::PasseBande(f64::from(serrer(self.finesse, 0.5, 8.)));
            let f = f64::from(serrer(self.gomme, 120., 6000.));
            self.bande_gomme.regler::<P>(genre, f);
        }
        if self.gomme_longue != self.reglage_longue {
            self.reglage_longue = self.gomme_longue;
            let f = f64::from(serrer(self.gomme_longue, 120., 6000.));
            self.bande_longue.regler::<P>(Genre::PasseBande(4.), f);
        }
        // La bande de l'eau chassée monte avec la vitesse, plus sourde
        // depuis le poste.
        let allure = borner(P::fma(85., self.vitesse, -0.5) / 58.);
        let f = P::fma(
            P::fma(2900., allure, 1300.),
            1. - self.interieur,
            P::fma(1800., allure, 850.) * self.interieur,
        );
        if f != self.reglage_eau {
            self.reglage_eau = f;
            self.eau[0].regler::<P>(Genre::PasseBande(0.62), f64::from(f));
            let eau = self.eau[0];
            self.eau[1].copier(&eau);
        }
        let allure = borner(P::fma(85., self.vitesse, -8.) / 80.);
        let air = P::fma(2000., allure, 2500.);
        if air != self.reglage_air {
            self.reglage_air = air;
            self.air_bas[0].regler::<P>(Genre::PasseBas(0.7), f64::from(air));
            let bas = self.air_bas[0];
            self.air_bas[1].copier(&bas);
        }
        // Crépitement, souffle et grondement dosés par la force de la pluie.
        let pluie = self.pluie;
        if pluie != self.reglage_pluie {
            self.reglage_pluie = pluie;
            let depart = mini(1., pluie / 0.03);
            let maitre = NIVEAU_PLUIE * P::fma(0.1, depart, 0.3 * pluie.powf(0.8));
            self.crepitement = maitre * P::fma(0.22, pluie, 0.32);
            self.averse = maitre * P::fma(0.3 * pluie, pluie, 0.1);
            self.grondement = maitre * P::fma(0.3 * pluie, pluie, 0.04);
        }
    }

    /// Remplit le tampon stéréo entrelacé. Le résultat ne dépend pas de la
    /// taille des blocs.
    pub fn rendre(&mut self, stereo: &mut [f32], cible: &Consigne) {
        let banques = self.banques;
        let trames = stereo.len() / 2;
        let stereo = &mut stereo[..2 * trames];
        // Autre voiture écoutée : ses compteurs deviennent la référence.
        if self.oreille != cible.oreille {
            self.oreille = cible.oreille;
            self.numero = cible.numero;
            self.dernier_rate = self.dernier_rate.max(cible.rupteur);
            self.claquements.suivre(&cible.echappements);
        }
        if cible.numero != 0 && self.numero != cible.numero {
            self.numero = cible.numero;
            if cible.gain > 0. && cible.choc > 0. {
                self.impact = cible.choc;
                self.phase_choc = 0.;
            }
        }
        // Le V12 seul se tait au passage du rapport, 40 ms.
        let rupteur = cible.rupteur > self.dernier_rate;
        if rupteur {
            self.dernier_rate = cible.rupteur;
        }
        if ((cible.changement && !self.en_passage) || rupteur) && cible.gain > 0. {
            self.coupure = FREQUENCE * 40 / 1000;
        }
        self.en_passage = cible.changement;
        // La rampe du gain fixe l'instant du silence : les phases, les
        // filtres et le hasard s'arrêtent à cet échantillon.
        let mut audibles = trames;
        if cible.gain <= 0. {
            self.coupure = 0;
            self.allumage = 1.;
            self.klaxons
                .melanger::<P>(stereo, false, &banques.pavillons);
            self.claquements
                .melanger::<P>(stereo, &cible.echappements, 0., &banques.timbres);
            let mut g = self.gain;
            for i in 0..trames {
                g = P::fma(cible.gain - g, 0.002, g);
                if g < 1e-6 {
                    audibles = i;
                    break;
                }
            }
        }
        let (audible, silence) = stereo.split_at_mut(2 * audibles);
        self.sources(audible, cible);
        if cible.gain > 0. {
            self.klaxons
                .melanger::<P>(audible, true, &banques.pavillons);
            // Remonter les transitoires avant la limite tanh du mixeur.
            self.claquements.melanger::<P>(
                audible,
                &cible.echappements,
                3.8 * cible.moteurs,
                &banques.timbres,
            );
        }
        for (voix, r) in self.rivaux.iter_mut().zip(&cible.rivaux) {
            voix.melanger::<P>(audible, r, &banques.onde, cible.moteurs);
        }
        self.sortie(audible, cible);
        if !silence.is_empty() {
            // Rien ne rejoue à la reprise, ni choc ni voix de rival.
            self.impact = 0.;
            self.gain = 0.;
            self.vibreur_g = 0.;
            self.vibreur_d = 0.;
            self.crissement = 0.;
            self.longitudinal = 0.;
            self.roulement = 0.;
            self.rivaux = [Voix::new(&self.patron_rival); 11];
            silence.fill(0.);
        }
        self.radio.melanger(stereo, cible.station, cible.general);
        self.equilibre
            .appliquer::<P>(stereo, cible.aigus, self.portable);
    }

    /// Moteur, gomme, choc, vibreurs, vent, pluie et eau de la voiture écoutée.
    fn sources(&mut self, stereo: &mut [f32], cible: &Consigne) {
        let onde = &self.banques.onde;
        let poste = if cible.dedans { 1. } else { 0. };
        for sortie in stereo.chunks_exact_mut(2) {
            self.regime = P::fma(cible.regime - self.regime, 0.0014, self.regime);
            glisser::<P>(&mut self.charge, cible.charge, 0.002);
            glisser::<P>(&mut self.vitesse, cible.vitesse, 0.0008);
            glisser::<P>(&mut self.crissement, cible.crissement, 0.001);
            glisser::<P>(&mut self.longitudinal, cible.longitudinal, 0.001);
            // Une bande qui s'éteint garde son centre pendant son fondu.
            if cible.crissement > 0. {
                self.gomme = P::fma(cible.frequence_gomme - self.gomme, 0.001, self.gomme);
                self.finesse = P::fma(cible.finesse_gomme - self.finesse, 0.001, self.finesse);
            }
            if cible.longitudinal > 0. {
                let ecart = cible.frequence_longitudinale - self.gomme_longue;
                self.gomme_longue = P::fma(ecart, 0.001, self.gomme_longue);
            }
            glisser::<P>(&mut self.pluie, cible.pluie, 0.0005);
            glisser::<P>(&mut self.roulement, cible.roulement, 0.001);
            glisser::<P>(&mut self.vibreur_g, cible.vibreur_g, 0.002);
            glisser::<P>(&mut self.vibreur_d, cible.vibreur_d, 0.002);
            glisser::<P>(&mut self.interieur, poste, 0.0002);
            glisser::<P>(&mut self.pose, cible.pose, 0.002);
            self.horloge = self.horloge.wrapping_add(1);
            if self.horloge.wrapping_sub(1).is_multiple_of(CADENCE_FILTRES) {
                self.regler();
            }
            // Douze tirages par échantillon, quel que soit l'état : les
            // sources ne se répondent pas entre elles.
            let mut tirages = [0f32; 12];
            for x in &mut tirages {
                *x = souffle(&mut self.graine);
            }
            let [
                g,
                d,
                eau_g,
                eau_d,
                air_g,
                air_d,
                grain,
                combustion,
                averse_g,
                averse_d,
                fond_g,
                fond_d,
            ] = tirages;
            let frottement = P::fma(0.5, g + d, -self.contact);
            self.contact = P::fma(0.19, frottement, self.contact);
            if self.coupure > 0 {
                self.coupure -= 1;
                self.allumage = maxi(0., self.allumage - 1. / (HZ * 0.004));
            } else {
                self.allumage = mini(1., self.allumage + 1. / (HZ * 0.024));
            }
            let v12 =
                self.v12
                    .produire::<P>(onde, self.regime, self.charge, self.interieur, combustion);
            let moteur = self.allumage * v12;
            let propre = interpoler::<P>(1., cible.propre, self.pose);
            let propre_g = interpoler::<P>(1., cible.propre_g, self.pose) * propre;
            let propre_d = interpoler::<P>(1., cible.propre_d, self.pose) * propre;
            // Gomme : le même bruit dans les deux bandes, sans note.
            let laterale = self.bande_gomme.filtrer::<P>(grain);
            let longue = self.longitudinal * self.bande_longue.filtrer::<P>(grain);
            let mut commun = NIVEAU_GOMME * P::fma(self.crissement, laterale, longue);
            if self.impact > 1e-5 {
                // Attaque brève de la carrosserie, puis résonance assourdie.
                self.phase_choc += P::fma(93., self.impact, 68.) * TOUR / HZ;
                let coup = P::fma(0.55, self.phase_choc.sin(), 1.55 * self.contact);
                let coup = P::fma(0.4 * self.impact, g + d, coup);
                commun = P::fma(self.impact, coup, commun);
                self.impact *= 0.99958;
            }
            // Longueur d'onde du vibreur, sur le côté en appui.
            self.phase_bord += self.vitesse * 85. / (2.4 * HZ);
            if self.phase_bord >= 1. {
                self.phase_bord -= 1.;
            }
            let bord =
                P::fma(-4., (self.phase_bord - 0.5).abs(), 1.) * P::fma(0.28, self.contact, 0.16);
            let vent = NIVEAU_VENT * self.vitesse * self.vitesse;
            let chassee = NIVEAU_EAU * self.roulement * P::fma(-0.22, self.interieur, 1.);
            let souffle = vent * (1. - self.pose);
            let mut oreille = |k: usize, propre: f32, air, aigu, medium, grave, eau, appui: f32| {
                let haut = self.air_haut[k].filtrer::<P>(air);
                let sourd = 0.04 * self.air_grave[k].filtrer::<P>(haut);
                let air = P::fma(0.20, self.air_bas[k].filtrer::<P>(haut), sourd);
                let mut x = P::fma(commun, propre, souffle * air);
                x = P::fma(self.crepitement, self.pluie_aigue[k].filtrer::<P>(aigu), x);
                x = P::fma(self.averse, self.pluie_medium[k].filtrer::<P>(medium), x);
                x = P::fma(self.grondement, self.pluie_grave[k].filtrer::<P>(grave), x);
                x = P::fma(chassee * propre, self.eau[k].filtrer::<P>(eau), x);
                x = P::fma(bord * propre, appui, x);
                P::fma(moteur * propre, cible.moteurs, cible.effets * x)
            };
            let appui_g = P::fma(0.25, self.vibreur_d, self.vibreur_g);
            let appui_d = P::fma(0.25, self.vibreur_g, self.vibreur_d);
            sortie[0] = oreille(0, propre_g, air_g, g, averse_g, fond_g, eau_g, appui_g);
            sortie[1] = oreille(1, propre_d, air_d, d, averse_d, fond_d, eau_d, appui_d);
        }
    }

    /// Limiteur, rampe du gain et écho du lieu.
    fn sortie(&mut self, stereo: &mut [f32], cible: &Consigne) {
        for s in stereo.chunks_exact_mut(2) {
            self.gain = P::fma(cible.gain - self.gain, 0.002, self.gain);
            glisser::<P>(&mut self.niveau_echo, cible.echo, 0.0008);
            let ecart = cible.echo_delai - self.delai_echo;
            self.delai_echo = P::fma(ecart, 0.0005, self.delai_echo);
            let mut x = [self.gain * s[0].tanh(), self.gain * s[1].tanh()];
            let mut retour = [0f32; 2];
            if self.niveau_echo > 1e-4 {
                let recul = |delai: f32| {
                    let trames = (delai as usize).clamp(220, DELAI_MAX);
                    (self.index_echo + ECHO / 2 - trames) % (ECHO / 2)
                };
                let court = self.ligne_echo[recul(self.delai_echo * HZ)];
                let long = self.ligne_echo[recul(self.delai_echo * 1.65 * HZ)];
                let reprise = self.niveau_echo * 0.32;
                for k in 0..2 {
                    let e = P::fma(0.72, court[k], 0.38 * long[k]);
                    let e = self.sourd_echo[k].filtrer::<P>(e);
                    x[k] = P::fma(self.niveau_echo, e, x[k]);
                    retour[k] = serrer(P::fma(x[k], 0.18, e * reprise), -1.2, 1.2);
                }
            }
            self.ligne_echo[self.index_echo] = retour;
            self.index_echo = (self.index_echo + 1) % (ECHO / 2);
            s[0] = x[0].tanh();
            s[1] = x[1].tanh();
        }
    }
}
