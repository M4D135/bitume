//! Radio.hpp : partitions, instruments et écho de l'autoradio. Le séquenceur
//! compte les échantillons.
use super::{FREQUENCE, HZ, Plateforme, TOUR, maxi, serrer};

pub const TITRE: i32 = -1;
pub fn selection(accueil: bool, station: i32) -> i32 {
    if accueil {
        TITRE
    } else if (1..=3).contains(&station) {
        station
    } else {
        0
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub enum Onde {
    #[default]
    Sinus,
    Triangle,
    Scie,
    Carre,
    Souffle,
    Caisse,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Frappe {
    Grosse,
    Claire,
    Ouvert,
    Ferme,
}
/// Une note de la partition. Durées en secondes, coupure en hertz.
#[derive(Clone, Copy, Debug)]
pub struct Note {
    pub onde: Onde,
    pub midi: i32,
    pub duree: f32,
    pub niveau: f32,
    pub coupure: f32,
    pub attaque: f32,
    pub echo: bool,
    pub cents: f32,
}
fn note(onde: Onde, midi: i32, duree: f32, niveau: f32, coupure: f32) -> Note {
    Note {
        onde,
        midi,
        duree,
        niveau,
        coupure,
        attaque: 0.008,
        echo: false,
        cents: 0.,
    }
}
pub trait Instrument {
    fn frappe(&mut self, sorte: Frappe);
    fn note(&mut self, note: Note);
}

struct Piste {
    nom: &'static str,
    tempo: u32,
    timbre: Onde,
    racines: [i32; 4],
    basse: [i32; 8],
    grosse: [i32; 4],
    motif: [i32; 8],
}
// Dans le motif, -1 est un silence. Un intervalle de zéro joue la tonique.
const PISTES: [Piste; 3] = [
    Piste {
        nom: "Traversée de nuit",
        tempo: 108,
        timbre: Onde::Triangle,
        racines: [38, 34, 41, 36],
        basse: [0, 0, 7, 12, 0, 7, 12, 7],
        grosse: [0, 7, 10, -1],
        motif: [0, -1, 3, 7, -1, 10, 7, 3],
    },
    Piste {
        nom: "Ligne de crête",
        tempo: 126,
        timbre: Onde::Scie,
        racines: [33, 36, 38, 31],
        basse: [0, 12, 0, 7, 0, 12, 7, 10],
        grosse: [0, 4, 8, 12],
        motif: [7, 12, -1, 10, 7, 3, -1, 5],
    },
    Piste {
        nom: "Les feux du port",
        tempo: 96,
        timbre: Onde::Sinus,
        racines: [40, 38, 36, 35],
        basse: [0, 7, 12, 7, 0, 3, 5, 7],
        grosse: [0, 6, 9, -1],
        motif: [12, -1, 7, -1, 3, 5, 7, -1],
    },
];
const ACCORDS: [[i32; 4]; 4] = [[33, 0, 3, 7], [29, 0, 4, 7], [36, 0, 4, 7], [31, 0, 4, 7]];
const BASSE: [i32; 8] = [0, 0, 12, 0, 0, 12, 7, 12];
const ARPEGE: [usize; 8] = [0, 1, 2, 3, 2, 1, 2, 3];
// Hauteur MIDI, zéro pour un silence, et durée en doubles croches.
#[rustfmt::skip]
const MELODIE: [(i32, i32); 34] = [
    (76,4),(74,2),(72,2),(74,4),(76,4),(69,8),(0,4),(72,2),(74,2),(77,4),(76,2),(74,2),(72,4),(69,4),
    (72,6),(74,2),(72,4),(0,4),(79,4),(76,2),(74,2),(76,4),(79,4),(76,8),(0,4),(74,2),(76,2),
    (74,4),(71,2),(67,2),(71,4),(74,4),(76,12),(0,4),
];

fn jouer_titre(jeu: &mut impl Instrument, mesure: usize, k: usize) {
    const DOUBLE_CROCHE: f32 = 15. / 126.;
    let accord = ACCORDS[mesure / 2 % 4];
    let racine = accord[0];
    if matches!(k, 0 | 6 | 8) || (k == 14 && mesure % 2 == 1) {
        jeu.frappe(Frappe::Grosse);
    }
    if k == 4 || k == 12 {
        jeu.frappe(Frappe::Claire);
    }
    if k.is_multiple_of(2) {
        jeu.frappe(if k == 14 {
            Frappe::Ouvert
        } else {
            Frappe::Ferme
        });
        let midi = racine + BASSE[k / 2];
        jeu.note(note(Onde::Scie, midi, DOUBLE_CROCHE * 1.7, 0.30, 650.));
    }
    let d = ARPEGE[k % 8];
    let midi = racine + 24 + if d == 3 { 12 } else { accord[d + 1] };
    jeu.note(Note {
        attaque: 0.005,
        echo: true,
        ..note(Onde::Carre, midi, DOUBLE_CROCHE * 0.9, 0.05, 2600.)
    });
    if k == 0 && mesure.is_multiple_of(2) {
        for degre in &accord[1..] {
            let midi = racine + 12 + degre;
            jeu.note(Note {
                attaque: 0.35,
                cents: if *degre != 0 { 6. } else { -6. },
                ..note(Onde::Scie, midi, DOUBLE_CROCHE * 31., 0.03, 1100.)
            });
        }
    }
    if mesure < 8 {
        return;
    }
    let mut position = ((mesure - 8) * 16 + k) as i32;
    for (midi, duree) in MELODIE {
        if position == 0 && midi != 0 {
            let duree = DOUBLE_CROCHE * duree as f32 * 0.95;
            jeu.note(Note {
                attaque: 0.012,
                echo: true,
                ..note(Onde::Triangle, midi, duree, 0.16, 3200.)
            });
        }
        position -= duree;
        if position < 0 {
            break;
        }
    }
}
fn jouer_radio(jeu: &mut impl Instrument, p: &Piste, mesure: usize, k: usize) {
    let double_croche = 15. / p.tempo as f32;
    let racine = p.racines[mesure / 2 % 4];
    for i in p.grosse {
        if i == k as i32 {
            jeu.frappe(Frappe::Grosse);
        }
    }
    if k == 4 || k == 12 {
        jeu.frappe(Frappe::Claire);
    }
    if k % 4 == 2 {
        jeu.frappe(Frappe::Ferme);
    }
    if k % 2 == 1 {
        return;
    }
    let midi = racine + p.basse[k / 2];
    jeu.note(note(Onde::Triangle, midi, double_croche * 1.5, 0.27, 780.));
    let motif = p.motif[(k / 2 + (mesure % 2) * 2) % 8];
    if motif >= 0 {
        jeu.note(Note {
            attaque: 0.012,
            echo: true,
            ..note(
                p.timbre,
                racine + 24 + motif,
                double_croche * 1.6,
                0.10,
                2400.,
            )
        });
    }
}
fn piste(station: i32) -> Option<&'static Piste> {
    PISTES.get(usize::try_from(station).ok()?.checked_sub(1)?)
}
/// Seizième de mesure i d'une boucle de seize mesures.
pub fn partition(jeu: &mut impl Instrument, canal: i32, i: u32) {
    let (mesure, k) = ((i / 16 % 16) as usize, (i % 16) as usize);
    if canal == TITRE {
        jouer_titre(jeu, mesure, k);
    } else if let Some(p) = piste(canal) {
        jouer_radio(jeu, p, mesure, k);
    }
}
pub fn nom(station: i32) -> &'static str {
    piste(station).map_or("Éteinte", |p| p.nom)
}

/// Biquad de Web Audio, forme transposée, facteur de qualité en décibels.
#[derive(Clone, Copy)]
struct Filtre {
    b0: f32,
    b1: f32,
    b2: f32,
    a1: f32,
    a2: f32,
    z1: f32,
    z2: f32,
}
impl Default for Filtre {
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
impl Filtre {
    fn new<P: Plateforme>(coupure: f32, q: f32, haut: bool) -> Self {
        let (s, c) = P::sin_cos(TOUR * coupure / HZ);
        let alpha = s * 0.5 * 10f32.powf(-q / 20.);
        let inv = 1. / (1. + alpha);
        let b0 = 0.5 * if haut { 1. + c } else { 1. - c } * inv;
        Self {
            b0,
            b1: if haut { -2. } else { 2. } * b0,
            b2: b0,
            a1: -2. * c * inv,
            a2: (1. - alpha) * inv,
            z1: 0.,
            z2: 0.,
        }
    }
    #[inline(always)]
    fn traiter<P: Plateforme>(&mut self, x: f32) -> f32 {
        let y = P::fma(self.b0, x, self.z1);
        self.z1 = P::fma(self.b1, x, -(self.a1 * y)) + self.z2;
        self.z2 = P::fma(self.b2, x, -(self.a2 * y));
        y
    }
}

#[derive(Clone, Copy, Default)]
struct Voix {
    forme: Onde,
    filtre: Filtre,
    age: u32,
    attaque: u32,
    duree: u32,
    phase: f32,
    pas: f32,
    amplitude: f32,
    maximum: f32,
    montee: f32,
    descente: f32,
    echo: bool,
}
impl Voix {
    /// Compensation polynomiale des sauts de la dent de scie et du carré.
    fn bord(&self, x: f32) -> f32 {
        if x < self.pas {
            let x = x / self.pas - 1.;
            -x * x
        } else if x > 1. - self.pas {
            let x = (x - 1.) / self.pas + 1.;
            x * x
        } else {
            0.
        }
    }
    fn lire<P: Plateforme>(&mut self, graine: &mut u32) -> f32 {
        let phase = self.phase;
        let oppose = if phase < 0.5 {
            phase + 0.5
        } else {
            phase - 0.5
        };
        let y = match self.forme {
            Onde::Souffle => super::souffle(graine),
            Onde::Caisse | Onde::Sinus => (TOUR * phase).sin(),
            Onde::Triangle => {
                let ecart = if phase < 0.75 {
                    phase - 0.25
                } else {
                    phase - 1.25
                };
                P::fma(-4., ecart.abs(), 1.)
            }
            Onde::Scie => P::fma(2., oppose, -1.) - self.bord(oppose),
            Onde::Carre => {
                (if phase < 0.5 { 1. } else { -1. }) + self.bord(phase) - self.bord(oppose)
            }
        };
        self.phase += self.pas;
        if self.phase >= 1. {
            self.phase -= 1.;
        }
        let x = self.filtre.traiter::<P>(y) * self.amplitude;
        if self.forme == Onde::Caisse && self.age < 5760 {
            self.pas *= 0.999_791; // 150 → 45 Hz en 120 ms
        }
        self.age += 1;
        if self.age == self.attaque {
            self.amplitude = self.maximum;
        } else {
            self.amplitude *= if self.age < self.attaque {
                self.montee
            } else {
                self.descente
            };
        }
        x
    }
}

#[derive(Default)]
struct Rampe {
    valeur: f32,
    cible: f32,
    pas: f32,
    reste: u32,
}
impl Rampe {
    fn vers(&mut self, fin: f32, duree: u32) {
        self.cible = fin;
        self.reste = duree;
        self.pas = (fin - self.valeur) / duree as f32;
    }
    fn lire(&mut self) -> f32 {
        if self.reste > 0 {
            self.reste -= 1;
            self.valeur = if self.reste > 0 {
                self.valeur + self.pas
            } else {
                self.cible
            };
        }
        self.valeur
    }
}

struct Orchestre<P> {
    voix: [Voix; 16],
    nombre: usize,
    plateforme: std::marker::PhantomData<P>,
}
impl<P: Plateforme> Instrument for Orchestre<P> {
    fn note(&mut self, n: Note) {
        let Some(v) = self.voix.get_mut(self.nombre) else {
            return;
        };
        self.nombre += 1;
        let demi_tons = P::fma(n.cents, 0.01, (n.midi - 69) as f32);
        let attaque = (HZ * n.attaque).round() as u32;
        let duree = (HZ * n.duree).round() as u32;
        *v = Voix {
            forme: n.onde,
            pas: (440. / HZ) * (demi_tons / 12.).exp2(),
            attaque,
            duree,
            amplitude: 0.0001,
            maximum: n.niveau,
            montee: (n.niveau / 0.0001).powf(1. / attaque as f32),
            descente: (0.0001 / n.niveau).powf(1. / duree.wrapping_sub(attaque) as f32),
            filtre: Filtre::new::<P>(n.coupure, 0.8, false),
            echo: n.echo,
            ..Voix::default()
        };
    }
    fn frappe(&mut self, sorte: Frappe) {
        let Some(v) = self.voix.get_mut(self.nombre) else {
            return;
        };
        self.nombre += 1;
        *v = match sorte {
            Frappe::Grosse => Voix {
                forme: Onde::Caisse,
                pas: 150. / HZ,
                duree: 14400,
                amplitude: 0.8,
                ..Voix::default()
            },
            _ => {
                let (coupure, duree, amplitude) = match sorte {
                    Frappe::Claire => (1200., 7680, 0.4),
                    Frappe::Ouvert => (7000., 9600, 0.11),
                    _ => (7000., 2160, 0.08),
                };
                Voix {
                    forme: Onde::Souffle,
                    filtre: Filtre::new::<P>(coupure, 0.7, true),
                    duree,
                    amplitude,
                    ..Voix::default()
                }
            }
        };
        v.descente = (0.001 / v.amplitude).powf(1. / v.duree as f32);
    }
}

const PULSATION: u32 = 15 * FREQUENCE;
// Trois doubles croches au tempo le plus lent.
const LIGNE: usize = FREQUENCE as usize * 45 / 96 + 2;
const GRAINE: u32 = 0x6a07_9135;

pub struct Radio<P> {
    orchestre: Orchestre<P>,
    graine: u32,
    ligne: [f32; LIGNE],
    curseur: usize,
    valides: usize,
    retard: usize,
    fraction: f32,
    retour: Filtre,
    bus: Rampe,
    maitre: Rampe,
    station: i32,
    demande: i32,
    pas: u32,
    attente: u32,
    tempo: u32,
    horloge: u32,
    limiteur: f32,
}
impl<P: Plateforme> Default for Radio<P> {
    fn default() -> Self {
        Self {
            orchestre: Orchestre {
                voix: [Voix::default(); 16],
                nombre: 0,
                plateforme: std::marker::PhantomData,
            },
            graine: GRAINE,
            ligne: [0.; LIGNE],
            curseur: 0,
            valides: 0,
            retard: 0,
            fraction: 0.,
            retour: Filtre::default(),
            bus: Rampe::default(),
            maitre: Rampe::default(),
            station: 0,
            demande: 0,
            pas: 0,
            attente: 0,
            tempo: 0,
            horloge: 0,
            limiteur: 1.,
        }
    }
}
impl<P: Plateforme> Radio<P> {
    pub fn prochain_pas(&self) -> u32 {
        self.pas
    }
    fn commencer(&mut self) {
        self.station = self.demande;
        self.pas = 0;
        self.orchestre.nombre = 0;
        self.horloge = PULSATION;
        self.attente = FREQUENCE * 6 / 100;
        self.tempo = piste(self.station).map_or(126, |p| p.tempo);
        let delai = 45. * HZ / self.tempo as f32;
        self.retard = delai as usize;
        self.fraction = delai - self.retard as f32;
        self.curseur = 0;
        self.valides = 0;
        self.retour = Filtre::new::<P>(2400., 0.7, false);
        self.graine = GRAINE;
        self.limiteur = 1.;
        if self.station == TITRE {
            self.bus.vers(0.9, 28800);
        } else {
            self.bus.vers(0.30, 14400);
        }
    }
    fn lire(&mut self) -> f32 {
        if self.station == self.demande && self.bus.cible > 0. {
            if self.attente > 0 {
                self.attente -= 1;
            } else {
                if self.horloge >= PULSATION {
                    self.horloge -= PULSATION;
                    partition(&mut self.orchestre, self.station, self.pas);
                    self.pas = (self.pas + 1) % 256;
                }
                self.horloge += self.tempo;
            }
        }
        let (mut sec, mut envoi) = (0f32, 0f32);
        let mut j = 0;
        while j < self.orchestre.nombre {
            let v = &mut self.orchestre.voix[j];
            let x = v.lire::<P>(&mut self.graine);
            sec += x;
            if v.echo {
                envoi += x;
            }
            if v.age >= v.duree {
                self.orchestre.nombre -= 1;
                self.orchestre.voix[j] = self.orchestre.voix[self.orchestre.nombre];
            } else {
                j += 1;
            }
        }
        let a = (self.curseur + LIGNE - self.retard) % LIGNE;
        let b = if a > 0 { a - 1 } else { LIGNE - 1 };
        let mut echo = if self.valides >= self.retard {
            self.ligne[a] * (1. - self.fraction)
        } else {
            0.
        };
        if self.valides > self.retard {
            echo = P::fma(self.ligne[b], self.fraction, echo);
        }
        self.ligne[self.curseur] = P::fma(0.32, self.retour.traiter::<P>(echo), envoi);
        self.curseur += 1;
        if self.curseur == LIGNE {
            self.curseur = 0;
        }
        if self.valides <= self.retard {
            self.valides += 1;
        }
        P::fma(0.5, echo, sec) * self.bus.lire() * self.maitre.lire() * 0.8
    }
    pub fn melanger(&mut self, stereo: &mut [f32], choix: i32, volume: f32) {
        let choix = if (TITRE..=3).contains(&choix) {
            choix
        } else {
            0
        };
        if choix != self.demande {
            self.demande = choix;
            // Une reprise pendant le fondu d'arrêt repart elle aussi au
            // premier temps. Changer de poste ne prolonge pas son ancien écho.
            if self.station != 0 {
                self.bus.vers(0., if choix != 0 { 960 } else { 24000 });
            }
        }
        if self.station == 0 && self.demande == 0 {
            return;
        }
        let volume = serrer(volume, 0., 1.);
        if volume != self.maitre.cible {
            self.maitre.vers(volume, FREQUENCE / 20);
        }
        for s in stereo.chunks_exact_mut(2) {
            if self.station == 0 {
                if self.demande == 0 {
                    return;
                }
                self.commencer();
            }
            let m = self.lire();
            let (g, d) = (s[0] + m, s[1] + m);
            let pic = maxi(g.abs(), d.abs());
            let gain = if pic > 0.501187 { 0.501187 / pic } else { 1. };
            let pas = if gain < self.limiteur {
                0.010363
            } else {
                0.0001736
            };
            self.limiteur = P::fma(gain - self.limiteur, pas, self.limiteur);
            s[0] = g * self.limiteur;
            s[1] = d * self.limiteur;
            if self.bus.reste == 0 && self.bus.valeur == 0. {
                self.station = 0;
                self.orchestre.nombre = 0;
            }
        }
    }
}
