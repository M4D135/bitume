//! Banc du son en direct : rejoue les ordres de son-direct-entrees.py et
//! écrit le même flux que controles/son-direct-ref.cpp.
//! Usage : son_direct mac|windows ENTREES [zero] > SORTIE
//! « zero » met les nombres dénormalisés à zéro, comme le fil audio de Windows.
use bitume::son_direct::claquements::{Claquement, Claquements, Echappement, ecouter_echappement};
use bitume::son_direct::ecoute::{Contact, Ecoute, Voiture, ecouter};
use bitume::son_direct::klaxons::Klaxons;
use bitume::son_direct::moteur::{Biquad, Equilibre, Genre, Synthese};
use bitume::son_direct::pupitre::{Pupitre, transmission};
use bitume::son_direct::radio::{self, Frappe, Instrument, Note, Onde, Radio};
use bitume::son_direct::{Consigne, Mac, Plateforme, Windows};
use std::alloc::{GlobalAlloc, Layout, System};
use std::io::{BufWriter, StdoutLock, Write};
use std::mem::{align_of, offset_of, size_of};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant};

/// Compte les allocations, interdites pendant le rendu.
struct Compteur;
static ALLOCATIONS: AtomicU64 = AtomicU64::new(0);
unsafe impl GlobalAlloc for Compteur {
    unsafe fn alloc(&self, l: Layout) -> *mut u8 {
        ALLOCATIONS.fetch_add(1, Ordering::Relaxed);
        unsafe { System.alloc(l) }
    }
    unsafe fn dealloc(&self, p: *mut u8, l: Layout) {
        ALLOCATIONS.fetch_add(1, Ordering::Relaxed);
        unsafe { System.dealloc(p, l) }
    }
}
#[global_allocator]
static COMPTEUR: Compteur = Compteur;

struct Entree {
    octets: Vec<u8>,
    curseur: usize,
}
impl Entree {
    fn prendre<const N: usize>(&mut self) -> [u8; N] {
        let debut = self.curseur;
        self.curseur += N;
        self.octets[debut..self.curseur].try_into().unwrap()
    }
    fn f(&mut self) -> f32 {
        f32::from_le_bytes(self.prendre())
    }
    fn d(&mut self) -> f64 {
        f64::from_le_bytes(self.prendre())
    }
    fn i(&mut self) -> i32 {
        i32::from_le_bytes(self.prendre())
    }
    fn u(&mut self) -> u32 {
        u32::from_le_bytes(self.prendre())
    }
    fn q(&mut self) -> u64 {
        u64::from_le_bytes(self.prendre())
    }
    fn octet(&mut self) -> u8 {
        self.prendre::<1>()[0]
    }
    fn oui(&mut self) -> bool {
        self.octet() != 0
    }
    fn claquement(&mut self) -> Claquement {
        Claquement {
            numero: self.q(),
            timbre: self.u(),
            niveau: self.f(),
            pan: self.f(),
            coupe: self.f(),
            hauteur: self.f(),
        }
    }
    fn consigne(&mut self) -> Consigne {
        let mut c = Consigne::default();
        for x in [
            &mut c.regime,
            &mut c.charge,
            &mut c.vitesse,
            &mut c.crissement,
            &mut c.pluie,
            &mut c.gain,
            &mut c.moteurs,
            &mut c.effets,
            &mut c.frequence_gomme,
            &mut c.roulement,
            &mut c.vibreur_g,
            &mut c.vibreur_d,
            &mut c.choc,
        ] {
            *x = self.f();
        }
        c.numero = self.q();
        for r in &mut c.rivaux {
            r.regime = self.f();
            r.gauche = self.f();
            r.droite = self.f();
            r.gaz = self.f();
            r.tours = self.f();
        }
        c.station = self.i();
        c.general = self.f();
        for e in &mut c.echappements {
            *e = self.claquement();
        }
        c.changement = self.oui();
        c.rupteur = self.q();
        c.oreille = self.u();
        c.finesse_gomme = self.f();
        c.dedans = self.oui();
        for x in [
            &mut c.longitudinal,
            &mut c.frequence_longitudinale,
            &mut c.aigus,
            &mut c.pose,
            &mut c.propre,
            &mut c.propre_g,
            &mut c.propre_d,
            &mut c.echo,
            &mut c.echo_delai,
        ] {
            *x = self.f();
        }
        c
    }
    fn scene(&mut self) -> Scene {
        let voitures = std::array::from_fn(|_| Voiture {
            s: self.f(),
            d: self.f(),
            lacet: self.f(),
            vitesse: self.f(),
            volant: self.f(),
            regime: self.f(),
            coupure: self.f(),
            civil: self.i(),
            feu_stop: self.oui(),
            echappement: Echappement {
                numero: self.q(),
                genre: self.i(),
                force: self.f(),
                variante: self.i(),
                hauteur: self.f(),
            },
        });
        let participants = self.i();
        let contact = self.oui();
        let sol = Contact {
            gaz: self.f(),
            derive: self.f(),
            patinage: self.f(),
            blocage: self.f(),
            roulement: self.f(),
            vibreur_g: self.f(),
            vibreur_d: self.f(),
            choc: self.f(),
            numero: self.q(),
        };
        let ecoute = Ecoute {
            pluie: self.f(),
            actif: self.oui(),
            volume: self.f(),
            longueur: self.f(),
            dedans: self.oui(),
            pose: self.oui(),
            avant: self.f(),
            cote: self.f(),
            echo: self.f(),
            echo_delai: self.f(),
        };
        Scene {
            voitures,
            participants,
            sol: contact.then_some(sol),
            ecoute,
        }
    }
}
struct Scene {
    voitures: [Voiture; 12],
    participants: i32,
    sol: Option<Contact>,
    ecoute: Ecoute,
}

struct Sortie {
    flux: BufWriter<StdoutLock<'static>>,
    valeurs: u64,
}
impl Sortie {
    fn brut(&mut self, o: &[u8]) {
        self.flux.write_all(o).unwrap();
    }
    fn f(&mut self, x: f32) {
        let x = if x.is_nan() { f32::NAN } else { x };
        self.brut(&x.to_le_bytes());
        self.valeurs += 1;
    }
    fn d(&mut self, x: f64) {
        let x = if x.is_nan() { f64::NAN } else { x };
        self.brut(&x.to_le_bytes());
        self.valeurs += 1;
    }
    fn u(&mut self, x: u32) {
        self.brut(&x.to_le_bytes());
        self.valeurs += 1;
    }
    fn q(&mut self, x: u64) {
        self.brut(&x.to_le_bytes());
        self.valeurs += 1;
    }
    fn suite(&mut self, s: &[f32]) {
        for x in s {
            self.f(*x);
        }
    }
    fn claquement(&mut self, c: &Claquement) {
        self.q(c.numero);
        self.u(c.timbre);
        self.suite(&[c.niveau, c.pan, c.coupe, c.hauteur]);
    }
    #[rustfmt::skip]
    fn consigne(&mut self, c: &Consigne) {
        self.suite(&[
            c.regime, c.charge, c.vitesse, c.crissement, c.pluie, c.gain, c.moteurs, c.effets,
            c.frequence_gomme, c.roulement, c.vibreur_g, c.vibreur_d, c.choc,
        ]);
        self.q(c.numero);
        for r in &c.rivaux {
            self.suite(&[r.regime, r.gauche, r.droite, r.gaz, r.tours]);
        }
        self.u(c.station as u32);
        self.f(c.general);
        for e in &c.echappements {
            self.claquement(e);
        }
        self.u(c.changement.into());
        self.q(c.rupteur);
        self.u(c.oreille);
        self.f(c.finesse_gomme);
        self.u(c.dedans.into());
        self.suite(&[
            c.longitudinal, c.frequence_longitudinale, c.aigus, c.pose, c.propre, c.propre_g,
            c.propre_d, c.echo, c.echo_delai,
        ]);
    }
}

struct Releve<'a> {
    pas: u32,
    sortie: &'a mut Sortie,
}
impl Instrument for Releve<'_> {
    fn frappe(&mut self, sorte: Frappe) {
        let sorte = match sorte {
            Frappe::Grosse => b'g',
            Frappe::Claire => b'c',
            Frappe::Ouvert => b'o',
            Frappe::Ferme => b'h',
        };
        for x in [2, self.pas, sorte.into()] {
            self.sortie.u(x);
        }
    }
    fn note(&mut self, n: Note) {
        let onde = match n.onde {
            Onde::Sinus => 0,
            Onde::Triangle => 1,
            Onde::Scie => 2,
            Onde::Carre => 3,
            Onde::Souffle => 4,
            Onde::Caisse => 5,
        };
        for x in [1, self.pas, onde, n.midi as u32] {
            self.sortie.u(x);
        }
        self.sortie
            .suite(&[n.duree, n.niveau, n.coupure, n.attaque]);
        self.sortie.u(n.echo.into());
        self.sortie.f(n.cents);
    }
}

fn bruit(g: &mut u32) -> f32 {
    *g ^= *g << 13;
    *g ^= *g >> 17;
    *g ^= *g << 5;
    (*g >> 8) as f32 * (1. / 8388608.) - 1.
}
struct Fond {
    graine: u32,
    tampon: Vec<f32>,
}
impl Fond {
    fn remplir(&mut self, trames: u32, niveau: f32) -> &mut [f32] {
        self.tampon.resize(2 * trames as usize, 0.);
        for x in &mut self.tampon {
            *x = niveau * bruit(&mut self.graine);
        }
        &mut self.tampon
    }
}

/// Même réglage que `_mm_setcsr(_mm_getcsr() | 0x8040)` du client Windows,
/// posé sur le fil audio seulement.
#[cfg(target_arch = "x86_64")]
fn denormalises_a_zero(oui: bool) {
    let mut etat = 0u32;
    unsafe {
        std::arch::asm!("stmxcsr [{}]", in(reg) &mut etat, options(nostack));
        etat = etat & !0x8040 | if oui { 0x8040 } else { 0 };
        std::arch::asm!("ldmxcsr [{}]", in(reg) &etat, options(nostack));
    }
}
#[cfg(not(target_arch = "x86_64"))]
fn denormalises_a_zero(_: bool) {
    panic!("réglage propre à x86-64");
}

fn jouer<P: Plateforme>(mut e: Entree, zero: bool) {
    let mut o = Sortie {
        flux: BufWriter::with_capacity(1 << 20, std::io::stdout().lock()),
        valeurs: 0,
    };
    for x in [
        size_of::<Consigne>(),
        align_of::<Consigne>(),
        offset_of!(Consigne, numero),
        offset_of!(Consigne, rivaux),
        offset_of!(Consigne, station),
        offset_of!(Consigne, echappements),
        offset_of!(Consigne, changement),
        offset_of!(Consigne, rupteur),
        offset_of!(Consigne, oreille),
        offset_of!(Consigne, dedans),
        offset_of!(Consigne, longitudinal),
        offset_of!(Consigne, echo_delai),
        size_of::<Contact>(),
        size_of::<Claquement>(),
    ] {
        o.q(x as u64);
    }
    let banques = P::banques();
    let mut s = Box::new(Synthese::<P>::default());
    let mut autoradio = Box::new(Radio::<P>::default());
    let klaxons = Klaxons::default();
    let mut claquements = Claquements::default();
    let mut equilibre = Equilibre::default();
    let mut derniere = Consigne::default();
    let mut fond = Fond {
        graine: 0x1234567,
        tampon: Vec::new(),
    };
    let mut duree = Duration::ZERO;
    loop {
        let ordre = e.octet();
        if zero {
            denormalises_a_zero(b"SRLDMA".contains(&ordre));
        }
        match ordre {
            b'T' => {
                for d in banques.pavillons.sons.iter().chain(&banques.timbres.sons) {
                    o.q(d.len() as u64);
                    o.suite(d);
                }
                o.suite(&banques.onde.spectre);
                o.suite(&banques.onde.cycle);
                o.suite(&banques.onde.saturation);
                o.f(banques.onde.efficace);
            }
            b'B' => {
                let genre = e.octet();
                let (f, q, gain, ici, n) = (e.d(), e.d(), e.d(), e.d(), e.u());
                let genre = match genre {
                    0 => Genre::PasseBas(q),
                    1 => Genre::PasseHaut(q),
                    2 => Genre::PasseBande(q),
                    3 => Genre::Crete(q, gain),
                    _ => Genre::PlateauAigu(gain),
                };
                let mut x = Biquad::default();
                x.regler::<P>(genre, f);
                o.suite(&[x.b0, x.b1, x.b2, x.a1, x.a2]);
                o.d(x.reponse::<P>(ici));
                for _ in 0..n {
                    o.f(x.filtrer::<P>(bruit(&mut fond.graine)));
                }
            }
            b'P' => {
                let canal = e.i();
                for pas in 0..300 {
                    let mut releve = Releve {
                        pas,
                        sortie: &mut o,
                    };
                    radio::partition(&mut releve, canal, pas);
                }
                let nom = radio::nom(canal);
                o.u(nom.len() as u32);
                o.brut(nom.as_bytes());
            }
            b'Q' => {
                let (accueil, canal) = (e.oui(), e.i());
                o.u(radio::selection(accueil, canal) as u32);
            }
            b'E' => {
                let (numero, genre, variante) = (e.q(), e.i(), e.i());
                let coup = Echappement {
                    numero,
                    genre,
                    variante,
                    force: e.f(),
                    hauteur: e.f(),
                };
                let (dedans, distance, pan) = (e.oui(), e.f(), e.f());
                o.claquement(&ecouter_echappement(&coup, dedans, distance, pan));
            }
            b'C' => {
                let x = e.scene();
                derniere = ecouter::<P>(&x.voitures, x.participants, x.sol.as_ref(), &x.ecoute);
                o.consigne(&derniere);
            }
            b'G' => {
                let (mut emetteur, mut recepteur) = transmission();
                let sonneries = Klaxons::default();
                let mut p = Pupitre::default();
                p.moteurs = e.f();
                p.effets = e.f();
                p.aigus = e.f();
                p.oreille = e.u();
                let (titre, canal, suite) = (e.oui(), e.i(), e.octet());
                let (ouvert, timbre, niveau, pan) = (e.oui(), e.i(), e.f(), e.f());
                let x = e.scene();
                p.musique(titre, canal);
                o.consigne(&recepteur.lire());
                o.u(p
                    .klaxon::<P>(&sonneries, ouvert, timbre, niveau, pan)
                    .into());
                emetteur.publier(&p.emettre::<P>(
                    &x.voitures,
                    x.participants,
                    x.sol.as_ref(),
                    &x.ecoute,
                ));
                if suite != 1 {
                    o.consigne(&recepteur.lire());
                }
                if suite != 0 {
                    emetteur.publier(&p.taire());
                }
                o.u(p
                    .klaxon::<P>(&sonneries, ouvert, timbre, niveau, pan)
                    .into());
                o.consigne(&recepteur.lire());
                o.consigne(&recepteur.lire());
                let mut t = [0f32; 256];
                sonneries.melanger::<P>(&mut t, true, &banques.pavillons);
                o.suite(&t);
            }
            b'K' => {
                let (timbre, niveau, pan) = (e.i(), e.f(), e.f());
                o.u(klaxons.jouer::<P>(timbre, niveau, pan).into());
            }
            b'L' => {
                let (n, actif) = (e.u(), e.oui());
                let b = fond.remplir(n, 0.1);
                klaxons.melanger::<P>(b, actif, &banques.pavillons);
                o.suite(b);
            }
            b'V' => claquements = Claquements::default(),
            b'D' => {
                let (n, suivre, volume) = (e.u(), e.oui(), e.f());
                let sources = std::array::from_fn(|_| e.claquement());
                if suivre {
                    claquements.suivre(&sources);
                }
                let b = fond.remplir(n, 0.1);
                claquements.melanger::<P>(b, &sources, volume, &banques.timbres);
                o.suite(b);
            }
            b'W' => *autoradio = Radio::default(),
            b'M' => {
                let (n, canal, volume, niveau) = (e.u(), e.i(), e.f(), e.f());
                let b = fond.remplir(n, niveau);
                autoradio.melanger(b, canal, volume);
                o.suite(b);
                o.u(autoradio.prochain_pas());
            }
            b'Y' => equilibre = Equilibre::default(),
            b'A' => {
                let (n, aigus, portable) = (e.u(), e.f(), e.oui());
                let b = fond.remplir(n, 0.8);
                equilibre.appliquer::<P>(b, aigus, portable);
                o.suite(b);
            }
            b'N' => *s = Synthese::default(),
            b'J' => {
                let (timbre, niveau, pan) = (e.i(), e.f(), e.f());
                o.u(s.klaxons.jouer::<P>(timbre, niveau, pan).into());
            }
            b'S' | b'R' => {
                let n = e.u();
                s.portable = e.oui();
                if ordre == b'S' {
                    derniere = e.consigne();
                }
                let b = fond.remplir(n, 1.);
                let (debut, avant) = (Instant::now(), ALLOCATIONS.load(Ordering::Relaxed));
                s.rendre(b, &derniere);
                let apres = ALLOCATIONS.load(Ordering::Relaxed);
                duree += debut.elapsed();
                assert_eq!(avant, apres, "allocation pendant le rendu");
                o.suite(b);
                o.u(s.radio.prochain_pas());
            }
            b'F' => break,
            _ => panic!("ordre {ordre} inconnu à l'octet {}", e.curseur),
        }
    }
    o.flux.flush().unwrap();
    let secondes = duree.as_secs_f64();
    eprintln!("{} valeurs, synthèse en {secondes:.2} s", o.valeurs);
}

fn main() {
    let arguments: Vec<String> = std::env::args().collect();
    let (variante, chemin, zero) = match arguments.as_slice() {
        [_, variante, chemin] => (variante, chemin, false),
        [_, variante, chemin, zero] if zero == "zero" => (variante, chemin, true),
        _ => panic!("son_direct mac|windows ENTREES [zero]"),
    };
    let entree = Entree {
        octets: std::fs::read(chemin).unwrap(),
        curseur: 0,
    };
    match variante.as_str() {
        "mac" => jouer::<Mac>(entree, zero),
        "windows" => jouer::<Windows>(entree, zero),
        _ => panic!("variante {variante}"),
    }
}
