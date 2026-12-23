//! Ancienne conduite en repère curviligne, au pas fixe de 1/120 s : portage de Pilotage.hpp.
//!
//! La coupe s'en sert encore pour finir les tours des rivaux après l'arrivée du joueur, quand le
//! moteur physique n'a pas fourni ses propres résultats.
use super::arrondis::Client;
use crate::geometrie_piste::calcul::{borner, max, min};
use crate::geometrie_piste::{Intervalle, Piste, courbure};

const G: f32 = 9.81;
const EMPATTEMENT: f32 = 2.85;
/// `tan(0,38) / 2,85`.
const COURBURE_MAX: f32 = 0.14015;
/// Vitesse de pointe de chaque rapport, en m/s.
const POINTES: [f32; 6] = [27., 40., 52., 63., 75., 86.];
/// Distances de freinage regardées par les rivaux, en mètres.
const REGARDS: [f32; 10] = [0., 10., 20., 35., 55., 80., 110., 145., 185., 235.];

/// Circuit et consignes de l'IA, décalage de la ligne et vitesse en chaque point de l'axe.
#[derive(Clone, Copy, Default, Debug)]
pub struct Trace<'a> {
    pub piste: Piste<'a>,
    pub consignes: &'a [[f32; 2]],
}
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Commandes {
    pub gaz: f32,
    pub frein: f32,
    /// De -1 à gauche à 1 à droite.
    pub direction: f32,
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Pilote {
    pub s: f32,
    pub d: f32,
    pub lacet: f32,
    pub vitesse: f32,
    pub volant: f32,
    pub regime: f32,
    pub rotation: f32,
    pub braquage: f32,
    pub tour: i32,
    pub rapport: i32,
    pub coupure: f32,
    pub hauteur: f32,
    pub vertical: f32,
    pub tangage: f32,
    pub roulis: f32,
    pub arrive: bool,
}
impl Default for Pilote {
    fn default() -> Self {
        Self {
            s: 0.,
            d: 0.,
            lacet: 0.,
            vitesse: 0.,
            volant: 0.,
            regime: 0.,
            rotation: 0.,
            braquage: 0.,
            tour: 1,
            rapport: 1,
            coupure: 0.,
            hauteur: 0.,
            vertical: 0.,
            tangage: 0.,
            roulis: 0.,
            arrive: false,
        }
    }
}
/// Course affichée. La première voiture est celle du joueur.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Course {
    pub pilotes: [Pilote; 12],
    pub participants: i32,
    pub position: i32,
    pub tours: i32,
    pub temps: f64,
    pub temps_tour: f64,
    pub meilleur: f64,
    pub fini: bool,
}
impl Default for Course {
    fn default() -> Self {
        Self {
            pilotes: [Pilote::default(); 12],
            participants: 12,
            position: 12,
            tours: 3,
            temps: 0.,
            temps_tour: 0.,
            meilleur: 0.,
            fini: false,
        }
    }
}

fn limite(v: f32) -> f32 {
    borner(v, 0., 1.)
}
fn interieur<C: Client>(a: f32, b: f32, t: f32) -> f32 {
    C::somme(b - a, t, a)
}
/// Gravité et appui aérodynamique, en m/s².
fn charge<C: Client>(v: f32) -> f32 {
    C::somme(0.0022 * v, v, G)
}
fn sec<C: Client>(pluie: f32) -> f32 {
    C::somme(-0.34, limite(pluie), 1.)
}
fn butee<C: Client>(v: f32, pluie: f32) -> f32 {
    let adherence = 1.72 * sec::<C>(pluie) * charge::<C>(v);
    min(COURBURE_MAX, adherence / max(1., v * v))
}
fn couple<C: Client>(rpm: f32) -> f32 {
    if rpm < 7000. {
        interieur::<C>(0.62, 0.86, (rpm - 4000.) / 3000.)
    } else if rpm < 10500. {
        interieur::<C>(0.86, 1., (rpm - 7000.) / 3500.)
    } else {
        interieur::<C>(1., 0.88, limite((rpm - 10500.) / 2300.))
    }
}
fn moteur<C: Client>(p: &mut Pilote, gaz: f32, dt: f32) -> f32 {
    let pointe = |rapport: i32| POINTES[rapport.clamp(1, 6) as usize - 1];
    let vitesse = p.vitesse;
    let tours = |rapport| 4000. + 8800. * vitesse / pointe(rapport);
    p.coupure = max(0., p.coupure - dt);
    if p.coupure == 0. {
        let ancien = p.rapport;
        if p.rapport < 6 && tours(p.rapport) >= 12300. {
            p.rapport += 1;
        } else if p.rapport > 1 && tours(p.rapport - 1) < 11000. {
            p.rapport -= 1;
        }
        if p.rapport != ancien {
            p.coupure = 0.08;
        }
    }
    let lie = tours(p.rapport);
    let lancement = if p.rapport == 1 {
        C::somme(6300., gaz, 4000.)
    } else {
        0.
    };
    let cible = borner(max(lie, lancement), 4000., 13000.);
    let tau = if lancement > lie { 0.09 } else { 0.05 };
    p.regime = C::somme(cible - p.regime, 1. - (-dt / tau).exp(), p.regime);
    if p.coupure > 0. || lie >= 12800. {
        return 0.;
    }
    gaz * 13. * (27. / pointe(p.rapport)).powf(0.8) * couple::<C>(p.regime)
}

impl Course {
    /// Grille de départ. Une spéciale ne se court que sur un tour.
    pub fn depart(ouvert: bool, participants: i32, tours: i32) -> Self {
        let participants = participants.clamp(1, 12);
        let mut course = Self {
            participants,
            position: participants,
            tours: match tours {
                _ if ouvert => 1,
                1 | 2 | 5 => tours,
                _ => 3,
            },
            ..Self::default()
        };
        for (i, p) in course.engages_mut().iter_mut().enumerate() {
            p.s = i as f32 * 4.5;
            p.d = match (participants, i & 1) {
                (1, _) => 0.,
                (_, 1) => -2.15,
                _ => 2.15,
            };
            p.regime = 4000.;
        }
        course
    }
    fn nombre(&self) -> usize {
        self.participants.clamp(0, 12) as usize
    }
    fn engages(&self) -> &[Pilote] {
        &self.pilotes[..self.nombre()]
    }
    fn engages_mut(&mut self) -> &mut [Pilote] {
        let n = self.nombre();
        &mut self.pilotes[..n]
    }
    /// Conduite automatique de la voiture `i`. La vitesse et la ligne sont celles du jeu aux
    /// mêmes abscisses, avec une marge de freinage par anticipation.
    pub fn ia<C: Client>(&self, trace: &Trace, i: usize, pluie: f32) -> Commandes {
        let Some(p) = self.pilotes.get(i) else {
            return Commandes::default();
        };
        let piste = &trace.piste;
        let consigne = |k: usize| trace.consignes.get(k).copied().unwrap_or_default();
        let altitude = |k: usize| piste.points.get(k).map_or(0., |q| q.y);
        let v = p.vitesse;
        let vise = C::somme(0.29, v, 9.);
        let Intervalle { a, b, t } = piste.intervalle::<C>(p.s + vise);
        let pref = if i & 1 == 1 { -1. } else { 1. };
        let mut cible = C::somme(
            0.56,
            interieur::<C>(consigne(a)[0], consigne(b)[0], t),
            pref * C::somme(0.09, (i % 4) as f32, 0.38),
        );
        let rythme = if i == 0 {
            0.97
        } else {
            C::somme(0.009, ((7 * i) % 12) as f32, 0.86)
        };
        let mut vitesse = 86.;
        let sec = C::somme(-0.23, pluie, 1.);
        for avance in REGARDS {
            let Intervalle { a, b, t } = piste.intervalle::<C>(p.s + avance);
            let mut cible_v = interieur::<C>(consigne(a)[1], consigne(b)[1], t) * rythme * sec;
            // Une rampe qui dépasse 18 % impose de viser la zone de réception au-delà du
            // croisement et de garder une réserve pour le virage suivant.
            if altitude(b) - altitude(a) > 0.18 * piste.longueur / piste.points.len() as f32 {
                cible_v = min(cible_v, 26.5);
            }
            let freinage = 2. * C::somme(-3., pluie, 10.2) * avance;
            vitesse = min(vitesse, C::somme(cible_v, cible_v, freinage).sqrt());
        }
        let mut prochain = 22.;
        for (j, q) in self.engages().iter().enumerate() {
            if i == j || q.arrive {
                continue;
            }
            let ds = piste.ecart(q.s - p.s);
            let lat = p.d - q.d;
            if ds < -4.5 || ds > prochain {
                continue;
            }
            if lat.abs() > 2.6 && (cible - q.d).abs() > 2.6 {
                continue;
            }
            prochain = max(ds, 5.);
            let cote = if lat.abs() > 0.16 {
                1_f32.copysign(lat)
            } else {
                pref
            };
            let eviter = C::somme(2.85, cote, q.d);
            if cote * (cible - q.d) < 2.85 {
                cible = interieur::<C>(cible, eviter, limite((22. - ds) / 14.));
            }
            if ds > 0. && lat.abs() < 2.2 {
                vitesse = min(vitesse, max(0., C::somme(ds - 6.5, 1.5, q.vitesse)));
            }
        }
        let route = piste.position::<C>(p.s);
        cible = borner(cible, 2.4 - route.demi_largeur, route.demi_largeur - 2.4);
        let k = courbure::<C>(&route, &piste.position::<C>(p.s + vise), vise);
        let corr = 2. * C::somme(-vise, p.lacet, cible - p.d) / (vise * vise);
        let rayon =
            k / max(0.55, C::somme(-k, p.d, 1.)) + corr + G * route.droit_y / max(90., v * v);
        Commandes {
            gaz: limite(C::somme(vitesse - v, 0.68, 0.16)),
            frein: limite((v - vitesse) * 0.26),
            direction: borner(rayon / butee::<C>(v, pluie), -1., 1.),
        }
    }
    /// Un pas de la course entière. La voiture du joueur suit `cmd`, les rivaux leur ligne.
    pub fn avancer<C: Client>(&mut self, trace: &Trace, cmd: Commandes, dt: f32, pluie: f32) {
        // Un pas invalide, NaN compris, ne change rien.
        if self.fini || dt <= 0. || dt.is_nan() {
            return;
        }
        let nombre = self.nombre();
        let mut ordres = [cmd; 12];
        for (i, ordre) in ordres.iter_mut().enumerate().take(nombre).skip(1) {
            if !self.pilotes[i].arrive {
                *ordre = self.ia::<C>(trace, i, pluie);
            }
        }
        self.temps += f64::from(dt);
        self.temps_tour += f64::from(dt);
        let (tours, mut temps_tour, mut meilleur) = (self.tours, self.temps_tour, self.meilleur);
        let mut fini = false;
        let tous = self.engages_mut();
        for (p, ordre) in tous.iter_mut().zip(ordres) {
            if !p.arrive {
                p.integrer::<C>(&trace.piste, ordre, dt, pluie);
            }
        }
        for i in 0..tous.len() {
            let (avant, apres) = tous.split_at_mut(i + 1);
            for q in apres {
                if !avant[i].arrive && !q.arrive {
                    contact::<C>(&mut avant[i], q, &trace.piste);
                }
            }
        }
        let fin = if trace.piste.ouvert {
            trace.piste.longueur - 240.
        } else {
            trace.piste.longueur
        };
        for (i, p) in tous.iter_mut().enumerate() {
            if p.arrive {
                continue;
            }
            p.rail::<C>(&trace.piste);
            if p.s < fin {
                continue;
            }
            if i == 0 {
                if meilleur == 0. || temps_tour < meilleur {
                    meilleur = temps_tour;
                }
                temps_tour = 0.;
            }
            if p.tour >= tours {
                p.arrive = true;
                fini |= i == 0;
            } else {
                p.s -= fin;
                p.tour += 1;
            }
        }
        (self.temps_tour, self.meilleur) = (temps_tour, meilleur);
        self.fini |= fini;
        let joueur = self.pilotes[0];
        let devant = |p: &&Pilote| {
            p.arrive || p.tour > joueur.tour || (p.tour == joueur.tour && p.s > joueur.s)
        };
        self.position = 1 + self.engages().iter().skip(1).filter(devant).count() as i32;
    }
}

impl Pilote {
    fn integrer<C: Client>(&mut self, piste: &Piste, cmd: Commandes, dt: f32, pluie: f32) {
        let ici = piste.position::<C>(self.s);
        let puis = piste.position::<C>(self.s + 2.);
        let k = courbure::<C>(&ici, &puis, 2.);
        let pente = (puis.y - ici.y) * 0.5;
        let v = self.vitesse;
        let (gaz, frein) = (limite(cmd.gaz), limite(cmd.frein));
        let en_vol = self.hauteur > 0.;
        let retour = self.volant * cmd.direction < 0. || cmd.direction.abs() < self.volant.abs();
        let tau = if retour {
            0.026
        } else {
            C::somme(0.0002, v, 0.03)
        };
        let direction = borner(cmd.direction, -1., 1.);
        self.volant = C::somme(direction - self.volant, 1. - (-dt / tau).exp(), self.volant);
        // Centres de contact des quatre roues. Le vibreur occupe les 75 premiers centimètres
        // dans les courbes.
        let (sn, cs) = C::sinus_cosinus(self.lacet);
        let (mut mu, mut herbe, mut motrices) = (0., 0., 0.);
        for cote in [-1., 1.] {
            for (avant, long, large) in [(true, 1.35, 0.85), (false, -1.02, 0.883)] {
                let d: f32 = C::somme(cs * cote, large, C::somme(sn, long, self.d));
                let hors = d.abs() - ici.demi_largeur;
                if hors <= 0. {
                    mu += 1.72;
                } else if hors <= 0.75 && k.abs() > 0.0022 {
                    mu += 1.58;
                } else {
                    mu += 0.94;
                    herbe += 0.25;
                    if !avant {
                        motrices += 0.5;
                    }
                }
            }
        }
        let inclinaison = pente / C::somme(pente, pente, 1.).sqrt();
        let plan = C::somme(
            -inclinaison,
            inclinaison,
            C::somme(-ici.droit_y, ici.droit_y, 1.),
        );
        let normale = max(0., plan).sqrt();
        let grip = 0.25 * mu * sec::<C>(pluie) * C::somme(G, normale, 0.0022 * v * v);
        let poussee = moteur::<C>(self, gaz, dt) * C::somme(-0.35, motrices, 1.);
        let traction = min(poussee, grip * 0.77);
        let frein_moteur = if v > 0.5 { 1.6 * (1. - gaz) } else { 0. };
        let freinage = C::somme(frein * 0.92, grip, frein_moteur);
        let roulement = C::somme(
            herbe,
            C::somme(0.05, v, 2.5),
            C::somme(0.00059 * v, v, 0.25),
        );
        // Gravité sur les axes de la voiture. La décroissance sous 1 m/s évite une dérive
        // latérale à l'arrêt sur la grille.
        let pente_g = G * C::somme(inclinaison, cs, ici.droit_y * sn) * limite(v + gaz);
        let devers_g = G * C::somme(inclinaison, sn, -(ici.droit_y * cs)) * limite(v);
        let acceleration = if en_vol {
            -0.0011 * v * v
        } else {
            traction - freinage - roulement - pente_g
        };
        self.vitesse = max(0., C::somme(acceleration, dt, v));
        let vitesse = 0.5 * (v + self.vitesse);
        let carre = vitesse * vitesse;
        let utilisation = (traction - freinage) / grip;
        let lateral = grip * max(0.12, C::somme(-utilisation, utilisation, 1.)).sqrt();
        let rotation = if en_vol {
            0.
        } else {
            let courbe = C::somme(
                self.volant,
                min(COURBURE_MAX, lateral / max(1., carre)),
                devers_g / max(90., carre),
            );
            borner(courbe, -COURBURE_MAX, COURBURE_MAX)
        };
        self.braquage = borner(
            C::somme(
                0.105 * self.volant,
                limite((v - 2.) / 4.),
                (EMPATTEMENT * rotation).atan(),
            ),
            -0.38,
            0.38,
        );
        let pas = vitesse * dt;
        let avance = pas * cs / max(0.48, C::somme(-k, self.d, 1.));
        let angle = C::somme(pas, rotation, -(avance * k));
        let y = C::somme(self.d, ici.droit_y, ici.y);
        self.d = C::somme(pas, C::somme(angle, 0.5, self.lacet).sin(), self.d);
        self.s += avance;
        self.lacet = borner(self.lacet + angle, -1.24, 1.24);
        // En crête, l'appui et le poids ne suffisent plus à plaquer les roues quand
        // l'accélération du profil dépasse leur somme. La vitesse verticale d'appel suit la
        // pente entrante, sans connaître la position des bosses.
        let vs = avance / dt;
        let avant = piste.position::<C>(ici.distance - 2.);
        let courbe_y = 0.25 * (C::somme(2., ici.y, -avant.y) - puis.y);
        let decollage = courbe_y * vs * vs > charge::<C>(v);
        if !en_vol {
            self.vertical = C::somme(0.5 * (ici.y - avant.y), vs, sn * v * ici.droit_y);
        }
        if en_vol || decollage {
            let sol = piste.position::<C>(self.s);
            let chute = G + 0.0022 * v * v / C::somme(20., self.hauteur, 1.);
            let marche = C::somme(-self.d, sol.droit_y, y - sol.y);
            let montee = C::somme(-(0.5 * chute), dt, self.vertical);
            self.hauteur = max(0., C::somme(dt, montee, self.hauteur + marche));
            self.vertical = C::somme(-chute, dt, self.vertical);
        }
        let tangage = if self.hauteur > 0. {
            let trajectoire = self.vertical.atan2(max(1., v)) - pente.atan();
            borner(trajectoire, -0.18, 0.18)
        } else {
            borner(0.0035 * acceleration, -0.05, 0.05)
        };
        let roulis = borner(-0.0025 * rotation * v * v, -0.04, 0.04);
        let filtre = 1. - (-dt / 0.1).exp();
        self.tangage = C::somme(filtre, tangage - self.tangage, self.tangage);
        self.roulis = C::somme(filtre, roulis - self.roulis, self.roulis);
        // 345/369 = 115/123 : période commune aux roues des deux essieux.
        self.rotation = (self.rotation + pas / 0.345) % (123. * 6.283_185_5);
    }
    /// Demi-encombrement en travers et en long, avec le lacet instantané.
    fn emprise<C: Client>(&self) -> (f32, f32) {
        let (sinus, cosinus) = C::sinus_cosinus(self.lacet);
        let (sinus, cosinus) = (sinus.abs(), cosinus.abs());
        (
            C::somme(1.105, cosinus, 2.21 * sinus),
            C::somme(2.21, cosinus, 1.105 * sinus),
        )
    }
    /// Rail de sécurité, à 3,21 m du bord de la chaussée.
    fn rail<C: Client>(&mut self, piste: &Piste) {
        let limite = piste.position::<C>(self.s).demi_largeur + 3.21 - self.emprise::<C>().0;
        if self.d.abs() <= limite {
            return;
        }
        if self.lacet * self.d > 0. {
            let (sinus, tangent) = C::sinus_cosinus(self.lacet);
            let normal = -0.05 * sinus;
            self.vitesse *= tangent.hypot(normal);
            self.lacet = normal.atan2(tangent);
        }
        self.d = limite.copysign(self.d);
    }
}
/// Contact entre deux voitures, `a` avant `b` dans la liste des engagés.
fn contact<C: Client>(a: &mut Pilote, b: &mut Pilote, piste: &Piste) {
    let ds = piste.ecart(b.s - a.s);
    let dd = b.d - a.d;
    if ds.abs() > 5. || dd.abs() > 5. || (a.hauteur - b.hauteur).abs() > 1.09 {
        return;
    }
    let ((large_a, long_a), (large_b, long_b)) = (a.emprise::<C>(), b.emprise::<C>());
    let longi = long_a + long_b - ds.abs();
    let lat = large_a + large_b - dd.abs();
    if longi <= 0. || lat <= 0. {
        return;
    }
    if longi <= lat {
        let (derriere, devant) = if ds >= 0. { (a, b) } else { (b, a) };
        let impulsion = 0.56 * max(0., derriere.vitesse - devant.vitesse);
        derriere.vitesse -= impulsion;
        devant.vitesse += impulsion;
        // Pas de franchissement compté en repoussant la voiture vers l'arrière.
        let recul = min(0.5 * longi, derriere.s);
        derriere.s -= recul;
        devant.s += longi - recul;
    } else {
        let pousse = (0.5 * lat).copysign(dd);
        a.d -= pousse;
        b.d += pousse;
        let correction = 0.04_f32.copysign(dd);
        if (a.lacet - b.lacet) * dd > 0. {
            a.lacet -= correction;
            b.lacet += correction;
        }
    }
}
