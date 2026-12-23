//! Fuite des troupeaux devant les voitures, puis retour au pâturage.
use super::{Faune, Position, TROUPEAU, reste};
use crate::monde::Abords;
use crate::monde::calcul::{Calcul, V3, borner, longueur, produit_scalaire};
use std::f32::consts::{PI, TAU};

/// Voiture bruyante : sa position, son axe à plat et l'atténuation de la distance au carré.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Danger {
    pub p: V3,
    pub axe: V3,
    pub attenuation: f32,
}
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Reaction {
    pub alerte: f32,
    /// Clé du cycle où l'animal se fige, tête levée.
    pub cle_alerte: f32,
    pub cap: f32,
    /// Part du chemin vers le refuge.
    pub progression: f32,
    /// Instant du retour, nul au pâturage.
    pub retour: f32,
    pub foulee: f32,
    pub allure: f32,
    pub hauteur: f32,
    pub refuge: V3,
}
impl Reaction {
    /// Place l'animal sur son chemin de fuite et le tourne.
    pub(super) fn deplacer<C: Calcul>(&self, p: &mut Position) {
        let ecart = self.refuge * self.progression;
        p.p.x += ecart.x;
        p.p.y += self.hauteur;
        p.p.z += ecart.z;
        if self.cap != p.cap {
            let (s, c) = C::sinus_cosinus(self.cap - p.cap);
            let pente = C::somme(p.pente, c, -(p.roulis * s));
            p.roulis = C::somme(p.pente, s, p.roulis * c);
            p.pente = pente;
            p.cap = self.cap;
        }
    }
}
#[derive(Clone, Debug)]
pub(super) struct Troupeau {
    dangers: Vec<Danger>,
    pub(super) en_course: bool,
    reactions: Vec<Reaction>,
    instant: f32,
    saison: Option<usize>,
}
impl Default for Troupeau {
    fn default() -> Self {
        Self {
            dangers: vec![],
            en_course: false,
            reactions: vec![],
            instant: -1.,
            saison: None,
        }
    }
}
fn retenir(x: &mut f32, ajout: f32) {
    *x = borner(ajout, 0., 1.);
}

/// Trajet court depuis l'appui validé, perpendiculaire au ruban, sous la marge de 4 m du semis Web.
/// Nul devant un versant trop raide, le fond de l'eau ou un maillage sans appui.
pub fn abriter<C: Calcul>(sol: &Abords, origine: V3, danger: &Danger, graine: f32) -> V3 {
    let nul = V3::default();
    let mut cote = V3::new(-danger.axe.z, 0., danger.axe.x);
    let lateral = produit_scalaire(origine - danger.p, cote);
    if lateral.abs() < 5. {
        return nul;
    }
    if lateral < 0. {
        cote = -cote;
    }
    let base = sol.altitude::<C>(origine.x, origine.z);
    if (base - origine.y).abs() > 0.48 {
        return nul;
    }
    let distance = C::somme(0.85, graine, 2.15);
    let mut cible = cote * distance;
    cible.y = sol.altitude::<C>(origine.x + cible.x, origine.z + cible.z) - base;
    if cible.y.abs() > distance * 0.25 {
        return nul;
    }
    for j in 1..6 {
        let p = C::plus(origine, cible, j as f32 / 6.);
        if (sol.altitude::<C>(p.x, p.z) - base - (p.y - origine.y)).abs() > 0.095 {
            return nul;
        }
    }
    cible
}

impl<C: Calcul> Faune<C> {
    /// Relève les voitures engagées. `voiture` rend la position et la vitesse, `direction` l'axe.
    /// Aucune voiture : la course n'est pas affichée.
    pub fn peloton(
        &mut self,
        nombre: usize,
        voiture: impl Fn(usize) -> (V3, f32),
        direction: impl Fn(usize) -> V3,
    ) {
        let t = &mut self.reactions;
        t.en_course = nombre > 0;
        t.dangers.clear();
        for i in 0..nombre.min(12) {
            let (p, vitesse) = voiture(i);
            let v = vitesse.abs();
            // Une voiture arrêtée aux stands ne déclenche pas la fuite.
            if v < 3. {
                continue;
            }
            // Loi de bruit de animaux.js : la portée plafonne à ×1,6 vers 230 km/h.
            let bruit = 1. + borner((v - 20.) / 70., 0., 0.6);
            let mut axe = direction(i);
            axe.y = 0.;
            if produit_scalaire(axe, axe) < 0.001 {
                continue;
            }
            t.dangers.push(Danger {
                p,
                axe: C::normaliser(axe),
                attenuation: 1. / (bruit * bruit),
            });
        }
    }
    pub fn dangers(&self) -> &[Danger] {
        &self.reactions.dangers
    }
    pub fn en_course(&self) -> bool {
        self.reactions.en_course
    }
    /// Réactions du troupeau de la saison en cours, son instant et cette saison.
    pub fn reactions(&self) -> (&[Reaction], f32, Option<usize>) {
        let t = &self.reactions;
        (&t.reactions, t.instant, t.saison)
    }
    pub fn reaction(&self, i: u32) -> Option<&Reaction> {
        let premier = self.saisons[self.reactions.saison?];
        self.reactions
            .reactions
            .get(i.checked_sub(premier)? as usize)
    }

    /// Avance le troupeau jusqu'à l'instant `t`. Les ombres, les reflets, les glaces et toutes les
    /// caméras d'un même instant partagent une seule avancée.
    pub fn reagir(&mut self, sol: &Abords, t: f32, saison: i32) {
        let Some(saison) = usize::try_from(saison).ok().filter(|&s| s < 4) else {
            return;
        };
        if !t.is_finite() {
            return;
        }
        let etat = &mut self.reactions;
        if !etat.en_course {
            if etat.instant >= 0. {
                etat.reactions.clear();
                etat.instant = -1.;
            }
            return;
        }
        let animaux =
            &self.animaux[self.saisons[saison] as usize..self.saisons[saison + 1] as usize];
        let positions = &self.positions;
        let troupeau = animaux
            .iter()
            .take_while(|a| a.genre == TROUPEAU)
            .map(|a| (a, positions[a.position as usize]));
        if etat.saison != Some(saison)
            || t < etat.instant
            || t - etat.instant > 1.
            || etat.instant < 0.
        {
            etat.saison = Some(saison);
            etat.instant = t;
            etat.reactions.clear();
            etat.reactions.extend(troupeau.map(|(_, p)| Reaction {
                cap: p.cap,
                ..Reaction::default()
            }));
            return;
        }
        if t == etat.instant {
            return;
        }
        let dt = t - etat.instant;
        etat.instant = t;
        for (r, (a, p)) in etat.reactions.iter_mut().zip(troupeau) {
            let origine = p.p;
            let mut danger = None;
            let mut d2 = 1e10;
            for v in &etat.dangers {
                let ecart = origine - v.p;
                let d = produit_scalaire(ecart, ecart) * v.attenuation;
                if d < d2 {
                    d2 = d;
                    danger = Some(v);
                }
            }
            let seuil = borner(C::somme(16., a.hauteur, 43.), 48., 85.);
            let alerte = d2 < 3.6 * seuil * seuil;
            if (alerte && r.alerte == 0.) || (!alerte && r.alerte == 1.) {
                r.cle_alerte = C::somme(t, a.frequence, a.phase).round();
            }
            let pas = C::somme(dt, if alerte { 3. } else { -0.75 }, r.alerte);
            retenir(&mut r.alerte, pas);
            if let Some(danger) = danger.filter(|_| d2 < seuil * seuil) {
                if r.retour == 0. {
                    r.refuge = abriter::<C>(sol, origine, danger, a.phase);
                }
                r.retour = C::somme(16., a.phase, t + 16.);
            }
            if r.retour == 0. {
                continue;
            }
            r.courir::<C>(sol, origine, p.cap, a.hauteur, dt, t >= r.retour);
        }
    }
}
impl Reaction {
    /// Pivote puis avance vers le refuge, ou en revient.
    fn courir<C: Calcul>(
        &mut self,
        sol: &Abords,
        origine: V3,
        cap: f32,
        taille: f32,
        dt: f32,
        rentrer: bool,
    ) {
        let chemin = longueur(self.refuge);
        let cible = if chemin < 0.1 || (rentrer && self.progression <= 0.) {
            cap
        } else {
            self.refuge.z.atan2(self.refuge.x) + if rentrer { PI } else { 0. }
        };
        let angle = reste(cible - self.cap, TAU);
        let rotation = borner(angle, -5.5 * dt, 5.5 * dt);
        self.cap += rotation;
        let mut avance = rotation.abs() * 0.23;
        if angle.abs() < 0.4 && chemin > 0.1 {
            let vitesse = if rentrer { -1.4 } else { 3.85 };
            let fraction = borner(self.progression + dt * vitesse / chemin, 0., 1.);
            avance = C::somme((fraction - self.progression).abs(), chemin, avance);
            if fraction != self.progression {
                let appui = C::plus(origine, self.refuge, fraction);
                let hauteur = sol.altitude::<C>(appui.x, appui.z);
                self.hauteur = if fraction == 0. {
                    0.
                } else if (hauteur - appui.y).abs() < 0.12 {
                    hauteur - origine.y
                } else {
                    self.refuge.y * fraction
                };
            }
            self.progression = fraction;
        }
        self.foulee += avance / borner(taille * 1.35, 0.48, 2.4);
        // Après un tour complet, l'écart de cap peut osciller autour de 2π. Une fraction de
        // millimètre ne relance pas le pas.
        let pas = C::somme(dt, if avance > 0.0001 { 7. } else { -6. }, self.allure);
        retenir(&mut self.allure, pas);
        if rentrer
            && self.progression <= 0.
            && reste(cap - self.cap, TAU).abs() < 0.01
            && self.allure == 0.
        {
            self.retour = 0.;
        }
    }
}
