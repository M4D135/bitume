//! ecouter() de Son.hpp : la consigne audio déduite de l'état de la course.
use super::claquements::{Echappement, ecouter_echappement};
use super::{Consigne, Passage, Plateforme, borner, interpoler, maxi, mini, serrer};

/// Efforts des roues du joueur, fournis par la simulation.
#[repr(C)]
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Contact {
    pub gaz: f32,
    pub derive: f32,
    pub patinage: f32,
    pub blocage: f32,
    pub roulement: f32,
    pub vibreur_g: f32,
    pub vibreur_d: f32,
    pub choc: f32,
    pub numero: u64,
}
/// Champs d'un Pilote que le son consulte.
#[repr(C)]
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Voiture {
    /// Distance sur le tracé et décalage à droite, en mètres.
    pub s: f32,
    pub d: f32,
    pub lacet: f32,
    pub vitesse: f32,
    pub volant: f32,
    pub regime: f32,
    pub coupure: f32,
    /// Zéro pour une monoplace.
    pub civil: i32,
    pub feu_stop: bool,
    pub echappement: Echappement,
}
/// Place de l'auditeur et réglages de l'appel.
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Ecoute {
    pub pluie: f32,
    pub actif: bool,
    pub volume: f32,
    /// Longueur du tour, zéro sur une piste ouverte.
    pub longueur: f32,
    pub dedans: bool,
    /// Caméra fixe, à cette distance de la voiture filmée.
    pub pose: bool,
    pub avant: f32,
    pub cote: f32,
    pub echo: f32,
    pub echo_delai: f32,
}
impl Default for Ecoute {
    fn default() -> Self {
        Self {
            pluie: 0.,
            actif: true,
            volume: 1.,
            longueur: 0.,
            dedans: true,
            pose: false,
            avant: 0.,
            cote: 0.,
            echo: 0.,
            echo_delai: 0.06,
        }
    }
}

#[derive(Clone, Copy)]
struct Source {
    rang: usize,
    distance: f32,
    avant: f32,
    cote: f32,
}

fn norme<P: Plateforme>(a: f32, b: f32) -> f32 {
    P::fma(a, a, b * b).sqrt()
}

/// reglerPneus de son.js : frottement puis sifflement sur la bande latérale,
/// râpe des roues motrices ou crissement des roues bloquées sur l'autre.
fn pneus<P: Plateforme>(c: &mut Consigne, sol: &Contact, allure: f32, v: f32) {
    const PLEINE: f32 = 0.085 + 0.43;
    let appui = borner((allure - 1.) / 8.);
    let limite = borner((sol.derive - 0.65) / 0.35);
    let derive = borner((sol.derive - 1.) / 0.65);
    let blocage = appui * borner(sol.blocage);
    let patinage = borner(sol.patinage);
    c.crissement = appui * P::fma(0.085, limite, 0.43 * derive) / PLEINE;
    c.frequence_gomme = P::fma(1190., derive, P::fma(110., limite, 330.));
    c.finesse_gomme = P::fma(3.4, derive, 1.4);
    c.longitudinal = maxi(0.41 * patinage, 0.39 * blocage) / PLEINE;
    if c.longitudinal > 0. {
        c.frequence_longitudinale = interpoler::<P>(
            P::fma(200., patinage, 650.),
            P::fma(500., blocage, 2700.),
            blocage / (blocage + patinage),
        );
    }
    c.vibreur_g = appui * sol.vibreur_g;
    c.vibreur_d = appui * sol.vibreur_d;
    c.roulement = v * borner(sol.roulement);
    c.choc = borner(sol.choc);
    c.numero = sol.numero;
}

/// La première voiture est celle qu'on écoute. Sans contact, l'effort des
/// pneus vient du volant (route sans fin).
pub fn ecouter<P: Plateforme>(
    voitures: &[Voiture; 12],
    participants: i32,
    sol: Option<&Contact>,
    e: &Ecoute,
) -> Consigne {
    let p = &voitures[0];
    let allure = p.vitesse.abs();
    let v = borner(allure / 85.);
    let pluie = borner(e.pluie);
    let mut c = Consigne {
        regime: serrer(p.regime, 3000., 13000.),
        vitesse: v,
        pluie,
        gain: if e.actif { 0.15 * borner(e.volume) } else { 0. },
        changement: p.coupure > 0.,
        dedans: e.dedans,
        echo: borner(e.echo),
        echo_delai: serrer(e.echo_delai, 0.02, 0.18),
        frequence_gomme: P::fma(530., v, 880.),
        roulement: v * pluie,
        ..Consigne::default()
    };
    if p.echappement.genre == 3 {
        c.rupteur = p.echappement.numero;
    }
    c.charge = if p.coupure > 0. {
        0.
    } else {
        borner(sol.map_or((p.regime - 3400.) / 8500., |s| s.gaz))
    };
    if let Some(sol) = sol {
        pneus::<P>(&mut c, sol, allure, v);
    } else {
        c.crissement = borner((p.volant.abs() - 0.68) * 3.125) * mini(1., 2. * v);
    }
    let (sa, ca) = P::sin_cos(p.lacet);
    if e.pose {
        c.pose = 1.;
        let (avant, cote) = (-e.avant, -e.cote);
        let distance = norme::<P>(avant, cote);
        let pan = if distance > 1e-3 {
            serrer(P::fma(cote, ca, -(avant * sa)) / distance, -0.95, 0.95)
        } else {
            0.
        };
        c.propre = maxi(0., (1. - distance / 140.) / P::fma(0.045, distance, 1.));
        c.propre_g = std::f32::consts::SQRT_2 * P::fma(-0.5, pan, 0.5).sqrt();
        c.propre_d = std::f32::consts::SQRT_2 * P::fma(0.5, pan, 0.5).sqrt();
    }
    // Transmettre les compteurs même en pause : un changement de caméra, de
    // volume ou de distance ne doit jamais rejouer un ancien coup.
    for (lu, voiture) in c.echappements.iter_mut().zip(voitures) {
        lu.numero = voiture.echappement.numero;
    }
    if !e.actif {
        return c;
    }
    if p.civil == 0 {
        c.echappements[0] = ecouter_echappement(&p.echappement, e.dedans, 0., 0.);
    }
    if participants <= 1 {
        return c;
    }
    // Cinq sources proches, jusqu'à 140 m.
    let mut proches = [Source {
        rang: 0,
        distance: 140.,
        avant: 0.,
        cote: 0.,
    }; 5];
    let engages = usize::try_from(participants).unwrap_or(0).min(12);
    for (i, r) in voitures.iter().enumerate().take(engages).skip(1) {
        let mut ds = r.s - p.s;
        if e.longueur > 0. {
            if ds > e.longueur * 0.5 {
                ds -= e.longueur;
            } else if ds < -e.longueur * 0.5 {
                ds += e.longueur;
            }
        }
        let d = r.d - p.d;
        if r.civil == 0 && r.echappement.numero != 0 {
            let distance = norme::<P>(ds, d);
            let pan = P::fma(d, ca, -(ds * sa)) / maxi(0.001, distance);
            c.echappements[i] = ecouter_echappement(&r.echappement, false, distance, pan);
        }
        let (avant, cote) = (ds - e.avant, d - e.cote);
        let distance = norme::<P>(avant, cote);
        if r.regime <= 0. || distance >= proches[4].distance {
            continue;
        }
        let mut s = Source {
            rang: i,
            distance,
            avant,
            cote,
        };
        for q in &mut proches {
            if s.distance < q.distance {
                std::mem::swap(&mut s, q);
            }
        }
    }
    for q in proches {
        if q.rang == 0 {
            break;
        }
        let r = &voitures[q.rang];
        let rayon = maxi(0.001, q.distance);
        let pan = serrer(P::fma(q.cote, ca, -(q.avant * sa)) / rayon, -0.95, 0.95);
        let (sr, cr) = P::sin_cos(r.lacet);
        let (longue, laterale) = if e.pose {
            (r.vitesse * cr, r.vitesse * sr)
        } else {
            (
                P::fma(r.vitesse, cr, -(p.vitesse * ca)),
                P::fma(r.vitesse, sr, -(p.vitesse * sa)),
            )
        };
        let radial = P::fma(longue, q.avant, laterale * q.cote) / rayon;
        let doppler = 343. / (343. + serrer(radial, -115., 115.));
        let niveau = if r.coupure > 0. { 0.20 } else { 0.42 } * maxi(0., 1. - q.distance / 140.)
            / P::fma(0.045, q.distance, 1.);
        // La course ne publie pas les gaz des rivaux : fermés sous le feu
        // stop et pendant le passage du rapport, ouverts sinon.
        let tours = serrer(r.regime, 1400., 13000.);
        c.rivaux[q.rang - 1] = Passage {
            regime: tours * doppler,
            gauche: niveau * P::fma(-0.5, pan, 0.5).sqrt(),
            droite: niveau * P::fma(0.5, pan, 0.5).sqrt(),
            gaz: if r.coupure > 0. || r.feu_stop { 0. } else { 1. },
            tours,
        };
    }
    c
}
