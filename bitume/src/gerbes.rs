//! Gerbes d'eau des voitures, portage de Gerbes.hpp.
//!
//! Calcul déterministe à 30 Hz, commun aux clients Mac et Windows. Trois familles : brume fine
//! étirée derrière les roues et le diffuseur, filets de gouttes orientés selon la vitesse relative,
//! éclaboussures autour des quatre pneus. Rien sur le sec, rien sous un tunnel ni sous un abri.
//! L'hôte garde le tampon graphique : il reçoit les instances de [`Gerbes::extraire`].
use crate::monde::calcul::{
    Calcul, Natif, V3, borner, distance, longueur, max, min, produit_scalaire,
};
use crate::monde::piste::{Cadre, Circuit, repere};
use crate::monde::{Abords, Hasard};
use ferro_rendu::V4;
use std::hint::black_box;
use std::marker::PhantomData;

/// Instance lue par Metal et Direct3D.
#[repr(C)]
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct GrainEau {
    /// Position et demi-largeur.
    pub p: V4,
    /// Axe et demi-longueur.
    pub axe: V4,
    /// Genre, âge normalisé, graine et roulis.
    pub forme: V4,
    /// Opacité, nuance de clarté, eau et neige.
    pub teinte: V4,
}
const _: () = assert!(size_of::<GrainEau>() == 64);

#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Budget {
    pub max_total: usize,
    pub max_brume: usize,
    pub max_gouttes: usize,
    pub portee: f32,
    pub debit: f32,
}
/// Léger, Moyen, Fin et Max.
const PALIERS: [Budget; 4] = {
    const fn palier(brume: usize, gouttes: usize, portee: f32, debit: f32) -> Budget {
        Budget {
            max_total: brume + gouttes,
            max_brume: brume,
            max_gouttes: gouttes,
            portee,
            debit,
        }
    }
    [
        palier(32, 64, 65., 0.30),
        palier(64, 128, 95., 0.55),
        palier(128, 224, 130., 0.80),
        palier(176, 336, 160., 1.),
    ]
};
pub fn budget(niveau: i32) -> Budget {
    PALIERS[niveau.clamp(0, 3) as usize]
}
/// Palier choisi par les réglages d'image.
pub fn niveau(pluie: i32, qualite: i32, detail: i32) -> i32 {
    match pluie {
        ..=0 => 0,
        1 => 1,
        _ if qualite >= 4 || detail >= 3 => 3,
        _ => 2,
    }
}

/// Ce que les gerbes lisent d'une voiture affichée.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Voiture {
    pub s: f32,
    pub d: f32,
    pub lacet: f32,
    pub vitesse: f32,
    pub braquage: f32,
    pub hauteur: f32,
    pub tangage: f32,
    pub roulis: f32,
    pub debattement: [f32; 4],
    pub arrive: bool,
    /// Compacte ou break de la Route sans fin, au lieu d'une monoplace.
    pub civil: bool,
}
/// Repère de la caisse, attitude comprise.
pub fn pose<C: Calcul>(c: &Circuit, p: &Voiture) -> Cadre {
    let tangente = c.position::<C>(p.s + 0.65).axe() - c.position::<C>(p.s - 0.65).axe();
    let mut r = repere::<C>(&c.position::<C>(p.s), tangente);
    r.p = C::plus(r.p, r.d, p.d);
    let (sinus, cosinus) = C::sinus_cosinus(p.lacet);
    r.a = C::plus(r.d * sinus, r.a, cosinus);
    r.d = C::croix(r.a, r.h);
    r.p.y += p.hauteur;
    let (sinus, cosinus) = C::sinus_cosinus(p.tangage);
    r.a = C::plus(r.h * sinus, r.a, cosinus);
    r.h = C::croix(r.d, r.a);
    let (sinus, cosinus) = C::sinus_cosinus(p.roulis);
    r.d = C::plus(-(r.h * sinus), r.d, cosinus);
    r.h = C::croix(r.d, r.a);
    r
}

const MAX_BRUME: usize = 176;
const MAX_GOUTTES: usize = 336;
/// Plafond de [`Gerbes::extraire`], tous réglages confondus.
pub const MAX_TOTAL: usize = MAX_BRUME + MAX_GOUTTES;
pub const PAS: f32 = 1. / 30.;
const SEUIL_EAU: f32 = 0.08;
const SEUIL_VITESSE: f32 = 4.;
const SEUIL_BRUME: f32 = 9.;
const GRAINE: u32 = 0x6b2a91d5;

#[derive(Clone, Copy, PartialEq, Eq, Default, Debug)]
#[repr(u8)]
pub enum Genre {
    #[default]
    Brume,
    Filet,
    Eclaboussure,
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Particule {
    pub p: V3,
    pub v: V3,
    /// Vitesse de la voiture à l'émission.
    pub vc: V3,
    pub axe: V3,
    pub sol: f32,
    pub age: f32,
    pub vie: f32,
    pub taille0: f32,
    pub taille1: f32,
    pub etire: f32,
    pub a0: f32,
    pub roulis: f32,
    pub graine: f32,
    pub eau: f32,
    pub clarte: f32,
    pub genre: Genre,
    pub voiture: u8,
    pub avant: bool,
    pub neige: bool,
    pub actif: bool,
}
impl Default for Particule {
    fn default() -> Self {
        let nul = V3::new(0., 0., 0.);
        Self {
            p: nul,
            v: nul,
            vc: nul,
            axe: nul,
            sol: 0.,
            age: 0.,
            vie: 1.,
            taille0: 0.,
            taille1: 0.,
            etire: 0.,
            a0: 0.,
            roulis: 0.,
            graine: 0.,
            eau: 0.,
            clarte: 0.,
            genre: Genre::Brume,
            voiture: 0,
            avant: false,
            neige: false,
            actif: false,
        }
    }
}
/// Particules d'une famille, réemployées à tour de rôle.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Reserve<const N: usize> {
    pub particules: [Particule; N],
    pub prochaine: usize,
}
impl<const N: usize> Default for Reserve<N> {
    fn default() -> Self {
        Self {
            particules: [Particule::default(); N],
            prochaine: 0,
        }
    }
}
impl<const N: usize> Reserve<N> {
    fn effacer(&mut self) {
        self.particules.iter_mut().for_each(|p| p.actif = false);
        self.prochaine = 0;
    }
    pub fn actives(&self) -> usize {
        self.particules.iter().filter(|p| p.actif).count()
    }
    fn borner(&mut self, cap: usize) {
        self.particules[cap..]
            .iter_mut()
            .for_each(|p| p.actif = false);
        if self.prochaine >= cap {
            self.prochaine = 0;
        }
    }
    /// Première place libre, sinon la particule la plus avancée dans sa vie. À âge égal, celle du
    /// joueur est gardée.
    fn allouer(&mut self, cap: usize) -> &mut Particule {
        let libre = (0..cap)
            .map(|k| (self.prochaine + k) % cap)
            .find(|&i| !self.particules[i].actif);
        let i = libre.unwrap_or_else(|| {
            let (mut pire, mut score) = (0, -1.);
            for (i, f) in self.particules[..cap].iter().enumerate() {
                let s = f.age / max(0.05, f.vie) + if f.voiture != 0 { 0.35 } else { 0. };
                if s > score {
                    (pire, score) = (i, s);
                }
            }
            pire
        });
        self.prochaine = (i + 1) % cap;
        &mut self.particules[i]
    }
}

fn lisse<C: Calcul>(bas: f32, haut: f32, x: f32) -> f32 {
    let t = borner((x - bas) / (haut - bas), 0., 1.);
    t * t * C::somme(-2., t, 3.)
}
/// `f.p + f.a * loc.x + f.h * loc.y + f.d * loc.z`.
fn placer<C: Calcul>(f: &Cadre, loc: V3) -> V3 {
    C::plus(C::plus(C::plus(f.p, f.a, loc.x), f.h, loc.y), f.d, loc.z)
}
/// `vel * garde + f.d * ecart + f.h * montee`.
fn projeter<C: Calcul>(f: &Cadre, vel: V3, garde: f32, ecart: f32, montee: f32) -> V3 {
    C::plus(C::plus(f.d * ecart, vel, garde), f.h, montee)
}

/// Voiture qui projette de l'eau pendant un pas.
struct Source<'a> {
    voiture: &'a Voiture,
    id: u8,
    budget: &'a Budget,
    /// Part du débit complet, réduite avec la distance.
    part: f32,
    neige: bool,
    eau: f32,
    cadre: Cadre,
    vel: V3,
    vit: f32,
}
/// Cotes d'un essieu : abscisse, demi-voie, rayon et largeur du pneu.
struct Essieu {
    x: f32,
    z: f32,
    rayon: f32,
    largeur: f32,
}
impl Source<'_> {
    fn essieu(&self, avant: bool) -> Essieu {
        let [x, z, rayon, largeur] = match (avant, self.voiture.civil) {
            (true, false) => [1.35, 0.85, 0.345, 0.17],
            (false, false) => [-1.02, 0.883, 0.369, 0.22],
            (true, true) => [1.35, 0.78, 0.32, 0.11],
            (false, true) => [-1.35, 0.78, 0.32, 0.11],
        };
        Essieu {
            x,
            z,
            rayon,
            largeur,
        }
    }
    fn poser<C: Calcul>(&self, m: &mut Particule, genre: Genre, avant: bool, loc: V3) {
        m.actif = true;
        m.genre = genre;
        m.voiture = self.id;
        m.avant = avant;
        m.neige = self.neige;
        m.age = 0.;
        m.p = placer::<C>(&self.cadre, loc);
        m.sol = self.cadre.p.y;
        m.vc = self.vel;
        m.eau = self.eau;
    }
}

/// `C` choisit les arrondis du client Mac ou du client Windows.
#[derive(Clone, PartialEq, Debug)]
pub struct Gerbes<C: Calcul = Natif> {
    pub brumes: Reserve<MAX_BRUME>,
    pub gouttes: Reserve<MAX_GOUTTES>,
    dernier: f32,
    alea: Hasard,
    calcul: PhantomData<C>,
}
impl<C: Calcul> Default for Gerbes<C> {
    fn default() -> Self {
        Self {
            brumes: Reserve::default(),
            gouttes: Reserve::default(),
            dernier: -1.,
            alea: Hasard(GRAINE),
            calcul: PhantomData,
        }
    }
}
impl<C: Calcul> Gerbes<C> {
    pub fn effacer(&mut self) {
        self.brumes.effacer();
        self.gouttes.effacer();
        self.dernier = -1.;
        self.alea = Hasard(GRAINE);
    }
    pub fn vide(&self) -> bool {
        self.brumes.actives() + self.gouttes.actives() == 0
    }
    /// Instant de course déjà calculé, négatif avant le premier relevé.
    pub fn temps(&self) -> f32 {
        self.dernier
    }
    /// État du tirage, pour comparer deux déroulements.
    pub fn tirage(&self) -> u32 {
        self.alea.0
    }

    fn borner(&mut self, b: &Budget) {
        self.brumes.borner(b.max_brume);
        self.gouttes.borner(b.max_gouttes);
    }
    /// Avance d'un pas toutes les particules, ou celles d'une seule voiture.
    fn vieillir(&mut self, voiture: Option<u8>) {
        // Le client Mac a ces quatre facteurs calculés d'avance, le client Windows appelle `expf`.
        let facteur = |k: f32| black_box(k * PAS).exp();
        let concernee = |p: &Particule| p.actif && voiture.is_none_or(|id| p.voiture == id);
        let (amorti, montee) = (facteur(-2.1), facteur(-1.9));
        for f in self.brumes.particules.iter_mut().filter(|p| concernee(p)) {
            f.age += PAS;
            if f.age >= f.vie {
                f.actif = false;
                continue;
            }
            f.p = C::plus(f.p, f.v, PAS);
            f.v.x *= amorti;
            f.v.z *= amorti;
            f.v.y = C::somme(f.v.y, montee, -(0.32 * PAS));
            if f.p.y < f.sol + 0.14 {
                f.p.y = f.sol + 0.14;
                f.v.y = max(0., f.v.y);
            }
        }
        let (filet, eclaboussure) = (facteur(-0.95), facteur(-2.4));
        for g in self.gouttes.particules.iter_mut().filter(|p| concernee(p)) {
            g.age += PAS;
            if g.age >= g.vie {
                g.actif = false;
                continue;
            }
            g.p = C::plus(g.p, g.v, PAS);
            let amorti = if g.genre == Genre::Eclaboussure {
                eclaboussure
            } else {
                filet
            };
            g.v.x *= amorti;
            g.v.z *= amorti;
            // Deux constantes : le client Mac arrondit leur produit à la compilation, sans fusion.
            g.v.y -= 9.81 * PAS;
            if g.p.y < g.sol {
                g.actif = false;
            }
        }
    }

    #[allow(clippy::too_many_arguments)]
    fn emettre_voiture(
        &mut self,
        c: &Circuit,
        abords: &Abords,
        p: &Voiture,
        id: usize,
        eau: f32,
        budget: &Budget,
        part: f32,
        neige: bool,
    ) {
        if p.arrive || p.hauteur > 0.04 || p.vitesse <= SEUIL_VITESSE {
            return;
        }
        let eau = eau_locale::<C>(c, abords, p.s, eau);
        if eau <= 0. {
            return;
        }
        let cadre = pose::<C>(c, p);
        let source = Source {
            voiture: p,
            id: id as u8,
            budget,
            part,
            neige,
            eau,
            vel: cadre.a * p.vitesse,
            cadre,
            vit: borner((p.vitesse - SEUIL_VITESSE) / 56., 0., 1.),
        };
        self.emettre_brume(&source);
        if p.vitesse > 6. {
            self.emettre_filets(&source);
        }
        self.emettre_eclaboussures(&source);
    }
    /// Brume fine étirée derrière les roues arrière, la crête du diffuseur et les roues avant.
    fn emettre_brume(&mut self, o: &Source) {
        let (f, w, vel) = (&o.cadre, o.eau, o.vel);
        let vit = borner((o.voiture.vitesse - SEUIL_BRUME) / 55., 0., 1.);
        // Comme `vitB>0.f` : une vitesse qui n'est pas un nombre ne tire rien.
        if vit <= 0. || vit.is_nan() {
            return;
        }
        let debit = C::somme(2.75 * w, vit, 0.45) * o.part;
        let nombre = (C::somme(debit, o.budget.debit, self.alea.tirer()) as i32).min(5);
        let (av, ar) = (o.essieu(true), o.essieu(false));
        for k in 0..nombre {
            let [r0, r1, r2, r3, r4, r5, r6, r7] = [(); 8].map(|()| self.alea.tirer());
            let avant = !o.voiture.civil && r0 < 0.16;
            let crete = !avant && r0 < 0.48;
            let cote = if (k + (r0 * 10.) as i32) & 1 != 0 {
                1.
            } else {
                -1.
            };
            let s = C::somme;
            let loc = if avant {
                V3::new(
                    s(-0.34, r1, av.x - 0.26),
                    s(0.26, r2, 0.18),
                    cote * s(0.18, r3, av.z - 0.04),
                )
            } else if crete {
                V3::new(
                    s(-0.38, r1, ar.x - 0.42),
                    s(0.28, r2, 0.34),
                    (r3 - 0.5) * 0.78,
                )
            } else {
                V3::new(
                    s(-0.40, r1, ar.x - 0.34),
                    s(0.28, r2, 0.20),
                    cote * s(0.36, r3, ar.z - 0.20),
                )
            };
            let m = self.brumes.allouer(o.budget.max_brume);
            o.poser::<C>(m, Genre::Brume, avant, loc);
            m.vie = if avant {
                s(0.11, r4, 0.14)
            } else if o.part > 0.7 {
                s(0.55, r4, 0.65)
            } else {
                s(0.42, r4, 0.50)
            };
            // Le sillage derrière l'aileron et les pneus entraîne la brume avant que l'air ne la
            // freine.
            let emporte = if avant {
                s(0.18, r5, 0.64)
            } else {
                s(0.22, r5, 0.56)
            };
            let ecart = if crete {
                (r6 - 0.5) * 1.35
            } else if avant {
                cote * s(0.85, r6, 0.45)
            } else {
                cote * s(1.65, r6, 0.25)
            };
            let vy = if avant {
                s(0.62, r7, 0.38)
            } else if crete {
                s(2.8, r7, 2.2)
            } else {
                s(2.30, r7, 1.25)
            };
            m.v = projeter::<C>(f, vel, emporte, ecart, vy * s(0.68, vit, 0.32));
            m.axe = C::normaliser(C::plus(
                C::plus(f.a, f.d, (r6 - 0.5) * 0.14),
                f.h,
                s(0.10, r7, 0.06),
            ));
            m.taille0 = if avant {
                s(0.10, r2, 0.16)
            } else {
                s(0.24, r2, 0.40)
            };
            let ample = if avant {
                0.48
            } else if crete {
                2.55
            } else {
                2.00
            };
            m.taille1 = ample * s(0.42, r1, 0.78) * s(0.60, vit, 0.40) * s(0.24, w, 0.76);
            m.etire = o.voiture.vitesse * if avant { 0.010 } else { s(0.018, r3, 0.026) };
            let opacite = if avant {
                s(0.15, w, 0.13)
            } else {
                s(0.34, w, 0.24)
            };
            m.a0 = opacite * s(0.78, vit, 0.22);
            // Un cran sous `TAU`.
            #[expect(clippy::approx_constant)]
            let tour = 6.283185;
            m.roulis = (self.alea.tirer() - 0.5) * tour;
            m.graine = self.alea.tirer();
            m.clarte = self.alea.tirer();
        }
    }
    /// Filets de gouttes derrière les roues arrière, orientés selon leur vitesse relative.
    fn emettre_filets(&mut self, o: &Source) {
        let (f, w, vit) = (&o.cadre, o.eau, o.vit);
        let s = C::somme;
        let debit = s(5.8 * w, vit, 0.30) * o.part;
        let nombre = (s(debit, o.budget.debit, self.alea.tirer()) as i32).min(9);
        let ar = o.essieu(false);
        for k in 0..nombre {
            let [r1, r2, r3, r4, r5, r6] = [(); 6].map(|()| self.alea.tirer());
            let cote = if k & 1 != 0 { 1. } else { -1. };
            let loc = V3::new(
                s(-0.28, r1, ar.x - 0.30),
                s(0.56, r2, 0.06),
                cote * s(0.42, r3, ar.z - 0.20),
            );
            let g = self.gouttes.allouer(o.budget.max_gouttes);
            o.poser::<C>(g, Genre::Filet, false, loc);
            g.vie = s(0.24, r4, 0.22);
            let garde = s(0.32, r5, 0.22);
            let ecart = cote * s(2.3, r6, 0.30);
            let montee = s(5.4, self.alea.tirer(), 2.6) * s(0.70, vit, 0.30);
            g.v = projeter::<C>(f, o.vel, garde, ecart, montee);
            g.axe = f.a;
            g.taille0 = s(0.008, r2, 0.009);
            g.taille1 = 0.;
            g.etire = 0.;
            g.a0 = s(0.40, w, 0.30) * s(0.72, vit, 0.28);
            g.roulis = 0.;
            g.graine = self.alea.tirer();
            g.clarte = self.alea.tirer();
        }
    }
    /// Éclaboussures et eau arrachée autour des quatre pneus.
    fn emettre_eclaboussures(&mut self, o: &Source) {
        let (f, w, vit, vel) = (&o.cadre, o.eau, o.vit, o.vel);
        let s = C::somme;
        let cadence = s(6.8 * w, vit, 0.60) * o.part * o.budget.debit;
        let nombre = ((cadence + self.alea.tirer()) as i32).min(10);
        for k in 0..nombre {
            let [r0, r1, r2, r3, r4, r5] = [(); 6].map(|()| self.alea.tirer());
            // Alterner gauche et droite pour équilibrer les deux pneus visibles du cockpit.
            let avant = if o.part > 0.7 && !o.voiture.civil {
                if k < 4 { k < 2 } else { r0 < 0.55 }
            } else {
                r0 < 0.45
            };
            let droite = k & 1 != 0;
            let cote = if droite { 1. } else { -1. };
            let e = o.essieu(avant);
            let debattement = if o.voiture.civil {
                0.
            } else {
                o.voiture.debattement[if avant { 0 } else { 2 } + usize::from(droite)]
            };
            let lance = s(0.68, vit, 0.32);
            // Bande de roulement, ou gerbe latérale au contact.
            let (loc, vitesse) = if r1 < if avant { 0.72 } else { 0.54 } {
                // Eau arrachée au sommet et à l'arrière du pneu en rotation.
                let angle = if avant {
                    s(1.70, r2, 0.40)
                } else {
                    s(1.55, r2, 0.20)
                };
                let rayon = e.rayon + 0.020;
                let (sa, ca) = C::sinus_cosinus(angle);
                let mut dx = -ca * rayon;
                let mut dz = cote * (r3 - 0.5) * e.largeur * 1.55;
                if avant && o.voiture.braquage != 0. {
                    let (sb, cb) = C::sinus_cosinus(-o.voiture.braquage);
                    (dx, dz) = (s(dx, cb, -(dz * sb)), s(dx, sb, dz * cb));
                }
                let loc = V3::new(
                    e.x + dx,
                    max(0.04, s(sa, rayon, e.rayon + debattement)),
                    s(cote, e.z, dz),
                );
                // L'eau arrachée au sommet du pneu garde une vitesse proche de la roue avant de
                // filer derrière.
                let garde = if avant {
                    s(0.18, r4, 0.72)
                } else {
                    s(0.32, r4, 0.36)
                };
                let chasse = s(2.5, r5, 1.3) * lance;
                let dehors =
                    cote * if avant {
                        s(1.05, r3, 0.35)
                    } else {
                        s(1.55, r3, 0.45)
                    } * s(0.65, vit, 0.35);
                let montee = s(chasse, s(0.60, ca, 0.38), 0.55 * sa);
                (loc, projeter::<C>(f, vel, garde, dehors, montee))
            } else {
                // Gerbe au contact du sol, chassée sur le côté et vers l'arrière.
                let loc = V3::new(
                    s(-0.28, r2, e.x - 0.05),
                    s(0.16, r3, 0.04),
                    cote * s(e.largeur, s(0.55, r4, 0.55), e.z),
                );
                let garde = if avant {
                    s(0.24, r4, 0.55)
                } else {
                    s(0.26, r4, 0.34)
                };
                let dehors = cote * s(2.7, r5, 1.4) * lance;
                let montee = s(2.2, r3, 1.1) * lance;
                (loc, projeter::<C>(f, vel, garde, dehors, montee))
            };
            let aiguille = r5 > 0.52;
            let genre = if aiguille {
                Genre::Filet
            } else {
                Genre::Eclaboussure
            };
            let g = self.gouttes.allouer(o.budget.max_gouttes);
            o.poser::<C>(g, genre, avant, loc);
            g.v = vitesse;
            g.axe = f.a;
            let eclat = s(0.70, vit, 0.30);
            if aiguille {
                g.vie = s(0.13, r4, 0.13);
                g.taille0 = s(0.007, r2, 0.007);
                g.taille1 = 0.;
                g.a0 = s(0.38, w, 0.32) * eclat;
            } else {
                g.vie = s(0.11, r4, 0.11);
                (g.taille0, g.taille1) = if avant {
                    (s(0.045, r2, 0.042), s(0.13, r3, 0.11))
                } else {
                    (s(0.060, r2, 0.060), s(0.16, r3, 0.15))
                };
                g.a0 = s(0.30, w, 0.28) * eclat;
            }
            g.etire = 0.;
            g.roulis = (self.alea.tirer() - 0.5) * 2.4;
            g.graine = self.alea.tirer();
            g.clarte = self.alea.tirer();
        }
    }

    /// Avance les gerbes jusqu'à l'instant `temps` de la course, au pas de 1/30 s. `voitures` ne
    /// contient que les voitures engagées, douze au plus.
    #[allow(clippy::too_many_arguments)]
    pub fn noter(
        &mut self,
        c: &Circuit,
        abords: &Abords,
        voitures: &[Voiture],
        temps: f64,
        eau: f32,
        niveau: i32,
        suivie: i32,
        neige: bool,
    ) {
        let b = budget(niveau);
        self.borner(&b);
        let t = temps as f32;
        if self.dernier < 0. {
            if t > 0. && t <= PAS * 1.5 {
                self.dernier = 0.;
            } else {
                self.dernier = t;
                return;
            }
        } else if t < self.dernier - 0.001 || t - self.dernier > 1.5 {
            self.effacer();
            self.dernier = t;
            return;
        }
        let dt = t - self.dernier;
        if dt < PAS * 0.995 {
            return;
        }
        // Limiter à quatre pas pour absorber un saut de cadence sans dérive.
        let pas = ((dt / PAS + 0.005) as i32).min(4);
        let voitures = &voitures[..voitures.len().min(12)];
        let reference = (suivie.max(0) as usize).min(voitures.len().saturating_sub(1));
        let s_ref = voitures.get(reference).map_or(0., |p| p.s);
        for _ in 0..pas {
            self.dernier += PAS;
            self.vieillir(None);
            if eau <= SEUIL_EAU {
                continue;
            }
            for (i, p) in voitures.iter().enumerate() {
                let ds = c.ecart(p.s - s_ref).abs();
                if i != reference && ds > b.portee {
                    continue;
                }
                let part = if i == reference {
                    1.
                } else if ds < 55. {
                    0.46
                } else {
                    0.22
                };
                self.emettre_voiture(c, abords, p, i, eau, &b, part, neige);
            }
        }
        if t - self.dernier > PAS {
            self.dernier = t;
        }
    }
    /// Met d'emblée en régime établi les gerbes d'une voiture, après une capture ou une reprise.
    #[allow(clippy::too_many_arguments)]
    pub fn amorcer_voiture(
        &mut self,
        c: &Circuit,
        abords: &Abords,
        voitures: &[Voiture],
        temps: f64,
        id: usize,
        eau: f32,
        niveau: i32,
        neige: bool,
    ) {
        let Some(cible) = voitures.get(id) else {
            return;
        };
        let b = budget(niveau);
        self.borner(&b);
        let numero = id as u8;
        let brumes = self.brumes.particules.iter_mut();
        for p in brumes.chain(&mut self.gouttes.particules) {
            p.actif &= p.voiture != numero;
        }
        self.dernier = temps as f32;
        if eau_locale::<C>(c, abords, cible.s, eau) <= 0.
            || cible.vitesse <= SEUIL_VITESSE
            || cible.hauteur > 0.04
            || cible.arrive
        {
            return;
        }
        const CHAUFFE: i32 = 42; // 1,4 s
        for k in (0..CHAUFFE).rev() {
            // Les particules des rivaux ne vieillissent pas ici.
            self.vieillir(Some(numero));
            let recul = cible.vitesse * cible.lacet.cos() * (k as f32 * PAS);
            let passe = Voiture {
                s: c.ramener::<C>(cible.s - recul),
                ..*cible
            };
            self.emettre_voiture(c, abords, &passe, id, eau, &b, 1., neige);
        }
    }

    /// Écrit dans `sortie` les instances visibles, brume d'abord, sans dépasser le plafond du
    /// palier. `visible` reçoit un centre, un rayon et une portée.
    #[allow(clippy::too_many_arguments)]
    pub fn extraire(
        &self,
        sortie: &mut Vec<GrainEau>,
        temps_course: f32,
        oeil: V3,
        voiture_vue: &Cadre,
        plan: i32,
        voiture_suivie: i32,
        niveau: i32,
        mut visible: impl FnMut(V3, f32, f32) -> bool,
    ) {
        sortie.clear();
        let b = budget(niveau);
        let h = if self.dernier >= 0. {
            borner(temps_course - self.dernier, 0., PAS * 1.5)
        } else {
            0.
        };
        let s = C::somme;
        let cockpit = plan == 0;
        let dans_habitacle = |p: V3| {
            let q = p - voiture_vue.p;
            let x = produit_scalaire(q, voiture_vue.a);
            let z = produit_scalaire(q, voiture_vue.d).abs();
            x > -1.2 && x < 1.15 && z < 0.56
        };
        // Depuis le cockpit, seule l'eau des roues avant de sa propre voiture passe dans la vue.
        let proche = |f: &Particule| cockpit && i32::from(f.voiture) == voiture_suivie;
        let masquee = |f: &Particule, p: V3| proche(f) && (!f.avant || dans_habitacle(p));
        let active = |f: &&Particule| f.actif;

        for f in self.brumes.particules[..b.max_brume].iter().filter(active) {
            let age = f.age + h;
            if age <= 0. || age >= f.vie {
                continue;
            }
            let t = age / f.vie;
            let demi = s(f.taille1 - f.taille0, s(-(1. - t), 1. - t, 1.), f.taille0);
            let demi_h = demi * 0.5;
            let demi_l = s(f.etire * s(-0.35, t, 1.), 0.5, demi_h);
            let mut p = C::plus(f.p, f.v, h);
            p.y = max(p.y, s(demi_h, 0.50, f.sol) + 0.04);
            if masquee(f, p) {
                continue;
            }
            let dist = distance(p, oeil);
            if dist > b.portee + demi_l || !visible(p, demi_l, b.portee) {
                continue;
            }
            let pres = lisse::<C>(0.85, if proche(f) { 1.5 } else { 2.6 }, dist);
            let loin = 1. - lisse::<C>(b.portee * 0.65, b.portee, dist);
            let vie = lisse::<C>(0., 0.025, age) * (1. - t).powf(1.35);
            let alpha = f.a0 * vie * pres * loin;
            if alpha <= 0.004 {
                continue;
            }
            sortie.push(f.grain(p.avec(demi_h), f.axe.avec(demi_l), t, alpha));
        }
        for g in self.gouttes.particules[..b.max_gouttes]
            .iter()
            .filter(active)
        {
            let age = g.age + h;
            if age <= 0. || age >= g.vie {
                continue;
            }
            let t = age / g.vie;
            let mut p = C::plus(g.p, g.v, h);
            p.y = s(-(4.905 * h), h, p.y);
            if p.y < g.sol || masquee(g, p) {
                continue;
            }
            let eclaboussure = g.genre == Genre::Eclaboussure;
            let portee = min(b.portee, if eclaboussure { 55. } else { 75. });
            let dist = distance(p, oeil);
            if dist > portee + 1. || !visible(p, 0.5, portee) {
                continue;
            }
            let relative = V3::new(g.v.x - g.vc.x, s(-9.81, h, g.v.y) - g.vc.y, g.v.z - g.vc.z);
            let allure = longueur(relative);
            let dir = if allure > 0.2 {
                relative / allure
            } else {
                g.axe
            };
            let (demi_w, demi_l) = if eclaboussure {
                let w = g.taille0 * s(0.70, t, 0.75);
                let l = s(g.taille1, s(0.55, t, 0.70), min(0.18, allure * 0.0038));
                (w, max(w * 1.35, l))
            } else {
                (g.taille0, borner(allure * 0.009, 0.055, 0.36))
            };
            let pres = if proche(g) {
                lisse::<C>(0.75, 1.25, dist)
            } else {
                lisse::<C>(0.85, 2.1, dist)
            };
            let loin = 1. - lisse::<C>(portee * 0.55, portee, dist);
            let vie = lisse::<C>(0., 0.018, age) * (1. - t);
            let alpha = g.a0 * vie * pres * loin;
            if alpha <= 0.004 {
                continue;
            }
            sortie.push(g.grain(p.avec(demi_w), dir.avec(demi_l), t, alpha));
        }
    }
}
impl Particule {
    fn grain(&self, p: V4, axe: V4, t: f32, alpha: f32) -> GrainEau {
        GrainEau {
            p,
            axe,
            forme: V4([f32::from(self.genre as u8), t, self.graine, self.roulis]),
            teinte: V4([
                alpha,
                self.clarte,
                self.eau,
                f32::from(u8::from(self.neige)),
            ]),
        }
    }
}
/// Eau sur la chaussée, nulle sous un abri et réduite à ses entrées.
fn eau_locale<C: Calcul>(c: &Circuit, abords: &Abords, s: f32, eau: f32) -> f32 {
    if eau <= SEUIL_EAU {
        return 0.;
    }
    let x = c.ramener::<C>(s);
    if abords.couvert(x, 0.) {
        return 0.;
    }
    let w = eau * abords.dehors(x, 6.);
    if w > SEUIL_EAU { w } else { 0. }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::monde::Abri;
    use crate::monde::calcul::{Mac, Windows};
    use crate::monde::piste::Point;

    fn droite() -> Circuit {
        Circuit {
            longueur: 1200.,
            points: (0..600)
                .map(|i| Point {
                    x: 2. * i as f32,
                    demi_largeur: 7.,
                    droit_z: 1.,
                    distance: 2. * i as f32,
                    ..Point::default()
                })
                .collect(),
            ..Circuit::default()
        }
    }
    fn peloton(n: usize, s: f32) -> Vec<Voiture> {
        (0..n)
            .map(|i| Voiture {
                s: s + 7. * i as f32,
                vitesse: 70.,
                ..Voiture::default()
            })
            .collect()
    }
    fn rouler<C: Calcul>(s: f32, eau: f32, niveau: i32) -> Gerbes<C> {
        let abords = Abords {
            abris: vec![Abri {
                debut: 200.,
                fin: 400.,
                demi_largeur: 7.,
                galerie: 0.,
            }],
            ..Abords::default()
        };
        let mut g = Gerbes::default();
        for k in 1..=60 {
            let t = f64::from(k) / 30.;
            g.noter(
                &droite(),
                &abords,
                &peloton(12, s),
                t,
                eau,
                niveau,
                0,
                false,
            );
        }
        g
    }
    #[test]
    fn sec_abri_et_plafonds() {
        assert!(rouler::<Mac>(800., 0., 3).vide());
        assert!(rouler::<Windows>(240., 1., 3).vide());
        for niveau in 0..4 {
            let (g, b) = (rouler::<Mac>(800., 1., niveau), budget(niveau));
            assert!(g.brumes.actives() > 0 && g.brumes.actives() <= b.max_brume);
            assert!(g.gouttes.actives() > 0 && g.gouttes.actives() <= b.max_gouttes);
            let mut grains = vec![];
            let vue = pose::<Mac>(&droite(), &peloton(1, 800.)[0]);
            let oeil = V3::new(794., 2.3, 0.);
            g.extraire(&mut grains, 2., oeil, &vue, 1, 0, niveau, |_, _, _| true);
            assert!(!grains.is_empty() && grains.len() <= b.max_total);
        }
    }
    /// Une vitesse qui n'est pas un nombre ne pose rien. Comme dans l'original, seul le tirage des
    /// éclaboussures avance : celui de la brume est gardé par `vitB>0.f`.
    fn tirage_sans_vitesse<C: Calcul>() -> u32 {
        let perdue = [Voiture {
            s: 800.,
            vitesse: f32::NAN,
            ..Voiture::default()
        }];
        let (c, a) = (droite(), Abords::default());
        let mut g = Gerbes::<C>::default();
        g.noter(&c, &a, &perdue, 1., 1., 3, 0, false);
        g.noter(&c, &a, &perdue, 1. + 1. / 30., 1., 3, 0, false);
        assert!(g.vide());
        g.tirage()
    }
    #[test]
    fn vitesse_illisible() {
        assert_eq!(tirage_sans_vitesse::<Mac>(), 0x1b15_86fd);
        assert_eq!(tirage_sans_vitesse::<Windows>(), 0x1b15_86fd);
    }
    #[test]
    fn entrees_vides() {
        let mut g = Gerbes::<Mac>::default();
        let (c, a) = (Circuit::default(), Abords::default());
        for k in 1..9 {
            g.noter(&c, &a, &[], f64::from(k) * 0.05, 1., 3, 7, true);
            g.noter(
                &c,
                &a,
                &peloton(1, 0.),
                f64::from(k) * 0.05 + 0.034,
                1.,
                -4,
                -7,
                true,
            );
        }
        g.amorcer_voiture(&c, &a, &[], 1., 0, 1., 3, false);
        g.noter(&c, &a, &peloton(20, 0.), f64::NAN, 1., 3, 0, false);
    }
}
