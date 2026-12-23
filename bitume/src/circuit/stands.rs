//! Voie des stands : préparation, emprise et halte en ligne.
use super::maths::{max, min};
use super::{Ouvrage, Parcours};

/// Voie des stands. Les nombres encore indéfinis valent NaN ; `d_box` défini marque une voie préparée.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Stands {
    /// −1 à gauche, 1 à droite.
    pub cote: f64,
    pub detachee: bool,
    pub retrait: f64,
    pub raccord: f64,
    pub debut: f64,
    pub fin: f64,
    pub garage0: f64,
    pub garage1: f64,
    /// Vitesse limite (m/s).
    pub vitesse: f64,
    pub d: f64,
    pub demi: f64,
    pub d_mur: f64,
    pub mur0: f64,
    pub mur1: f64,
    pub s_box: f64,
    pub d_box: f64,
    pub demi_box: f64,
    pub d_fond: f64,
}
impl Stands {
    pub(crate) fn neufs(cote: f64, debut: f64, fin: f64, garages: [f64; 2]) -> Self {
        const N: f64 = f64::NAN;
        Self {
            cote,
            detachee: false,
            retrait: N,
            raccord: N,
            debut,
            fin,
            garage0: garages[0],
            garage1: garages[1],
            vitesse: 11.,
            d: N,
            demi: N,
            d_mur: N,
            mur0: N,
            mur1: N,
            s_box: N,
            d_box: N,
            demi_box: N,
            d_fond: N,
        }
    }
    fn signe(&self) -> f64 {
        if self.cote < 0. { -1. } else { 1. }
    }
    fn acces(&self, s: f64) -> f64 {
        transition(min(
            (s - self.debut) / (self.mur0 - self.debut),
            (self.fin - s) / (self.fin - self.mur1),
        ))
    }
}
/// Fenêtre de la voie sur la ligne droite du départ : elle commence après la ligne, la grille est derrière.
pub(super) fn fenetre(debut_droite: f64, fin_droite: f64) -> Option<Stands> {
    let av = max(-300., debut_droite + 40.);
    let ap = min(260., fin_droite - 60.);
    let s0 = max(av + 30., 30.);
    let g0 = s0 + 40.;
    let g1 = g0 + 48.;
    let s1 = ap - 20.;
    (s1 - s0 > 140. && g1 + 20. < s1).then(|| Stands::neufs(1., s0, s1, [g0, g1]))
}
fn transition(t: f64) -> f64 {
    let t = max(0., min(1., t));
    t * t * (3. - 2. * t)
}
fn ou(x: f64, defaut: f64) -> f64 {
    if x.is_nan() { defaut } else { x }
}

impl Parcours {
    /// Décalage de l'axe de la voie des stands à l'abscisse `s`.
    pub fn axe_stands(&self, s: f64) -> f64 {
        let w = self.largeur / 2.;
        let Some(v) = &self.stands else {
            return w - 1.6;
        };
        let bord = v.signe() * (w - if v.detachee { v.demi + 0.8 } else { 1.6 });
        bord + (v.d - bord) * v.acces(s)
    }
    /// Intervalle carrossable [min, max] en décalage signé. Une voie détachée laisse un terre-plein.
    pub fn bande_stands(&self, s: f64) -> [f64; 2] {
        let w = self.largeur / 2.;
        let (mut proche, mut loin) = (w, w);
        let mut cote = 1.;
        if let Some(v) = &self.stands {
            cote = v.signe();
            if s > v.debut && s < v.fin {
                let acces = v.acces(s);
                let demi = v.demi + 0.8;
                let centre = cote * v.d;
                let fond = cote * v.d_fond;
                let aire = transition(min(
                    (s - v.garage0 + 18.) / 18.,
                    (v.garage1 + 18. - s) / 18.,
                ));
                if v.detachee {
                    let axe = w - demi + (centre - w + demi) * acces;
                    proche = max(w, axe - demi);
                    loin = max(w, axe + demi + aire * (fond - centre - demi));
                } else {
                    loin = w + acces
                        * (centre + v.demi + 0.8 - w + aire * (fond - centre - v.demi - 0.8));
                }
            }
        }
        if cote < 0. {
            [-loin, -proche]
        } else {
            [proche, loin]
        }
    }
    /// Portée carrossable, positive, du côté demandé.
    pub fn bord_stands(&self, s: f64, cote: f64) -> f64 {
        match &self.stands {
            Some(v) if (v.cote < 0.) == (cote < 0.) => {
                let [min, max] = self.bande_stands(s);
                if cote < 0. { -min } else { max }
            }
            _ => self.largeur / 2.,
        }
    }
    pub fn sur_voie_stands(&self, s: f64, d: f64, marge: f64) -> bool {
        let Some(v) = &self.stands else {
            return false;
        };
        if !(s > v.debut && s < v.fin) || (if v.cote < 0. { -d } else { d }) <= self.largeur / 2. {
            return false;
        }
        let [min, max] = self.bande_stands(s);
        max > min && d >= min - marge && d <= max + marge
    }
    /// Réservation des plantations et des objets autour de la voie.
    pub fn emprise_stands(&self, s: f64, d: f64, marge: f64) -> bool {
        let Some(v) = &self.stands else {
            return false;
        };
        if s < v.debut - marge || s > v.fin + marge {
            return false;
        }
        let cote = v.signe();
        let [min, max] = self.bande_stands(s);
        let (proche, loin) = if cote < 0. { (-max, -min) } else { (min, max) };
        let exterieur = if s >= v.garage0 - 4. - marge && s <= v.garage1 + 4. + marge {
            cote * v.d_box + 11.
        } else {
            loin
        };
        cote * d >= proche - 0.2 - marge && cote * d <= exterieur + marge
    }

    /// Halte de course sur un plateau dégagé, à l'écart des ouvrages et des lieux.
    fn halte_en_ligne(&self) -> Option<Stands> {
        let fin = if self.arrivee.is_nan() || self.arrivee == 0. {
            self.longueur
        } else {
            self.arrivee
        };
        let long = 208.;
        let gene = |o: &Ouvrage, debut: f64, bout: f64| o.fin + 90. > debut && o.debut - 90. < bout;
        let mut candidat = None;
        let mut score = f64::INFINITY;
        let premier = (fin * 0.20 / 16.).ceil() * 16.;
        for debut in (0..)
            .map(|k| premier + 32. * f64::from(k))
            .take_while(|debut| debut + long < fin * 0.83)
        {
            let bout = debut + long;
            if (self.couverts.iter().chain(&self.ponts)).any(|o| gene(o, debut, bout))
                || self.lieux.iter().any(|o| {
                    let marge = if o.categorie == "village" { 550. } else { 180. };
                    o.s > debut - marge && o.s < bout + marge
                })
            {
                continue;
            }
            let (mut courbe, mut pente) = (0., 0.);
            for i in (debut / self.pas).floor() as usize..=(bout / self.pas).ceil() as usize {
                courbe = max(courbe, self.courbure.lire(i).abs());
                pente = max(pente, self.pente.lire(i).abs());
            }
            let cout = courbe * 100. + pente + ((debut + long / 2.) / fin - 0.55).abs() * 0.025;
            if courbe > 1. / 100. || pente > 0.10 || cout >= score {
                continue;
            }
            let i = super::arrondi((debut + long / 2.) / self.pas) as usize;
            let (x, z) = (self.x.lire(i), self.z.lire(i));
            let saut = max(1., (12. / self.pas).floor()) as usize;
            let encombre = (0..self.n).step_by(saut).any(|j| {
                j.abs_diff(i) as f64 * self.pas > long / 2. + 65.
                    && self.maths.hypot(self.x[j] - x, self.z[j] - z) < long / 2. + 45.
            });
            if !encombre {
                score = cout;
                candidat = Some(Stands::neufs(
                    f64::NAN,
                    debut,
                    bout,
                    [debut + 74., debut + 126.],
                ));
            }
        }
        candidat
    }

    /// Place la voie, ses murs et ses garages, puis écarte la limite de piste. Sans effet sur une voie préparée.
    pub fn preparer_stands(&mut self) {
        if self.stands.is_none()
            && (self.ouvert && self.id == "marseille" || !self.ouvert && self.sans_stands)
        {
            self.stands = self.halte_en_ligne();
        }
        let w = self.largeur / 2.;
        let Some(v) = &mut self.stands else {
            return;
        };
        if !v.d_box.is_nan() {
            return;
        }
        let cote = v.signe();
        let centre = ou(v.retrait, w + 3.8);
        let raccord = ou(v.raccord, min(35., (v.fin - v.debut) * 0.2));
        v.cote = cote;
        v.d = cote * centre;
        v.demi = 2.45;
        v.d_mur = cote * if v.detachee { centre - 3.25 } else { w + 0.45 };
        v.mur0 = v.debut + raccord;
        v.mur1 = v.fin - raccord;
        v.s_box = (v.garage0 + v.garage1) / 2.;
        v.d_box = cote * if v.detachee { centre + 6.4 } else { w + 10.2 };
        v.demi_box = 2.65;
        v.d_fond = cote * if v.detachee { centre + 12.2 } else { w + 16. };
        // Les glissières longent l'extérieur de l'aire et ses raccordements.
        let i0 = max(0., (v.debut / self.pas).floor() - 6.) as usize;
        let i1 = min(self.n as f64, (v.fin / self.pas).ceil() + 7.) as usize;
        for i in i0..i1 {
            let bord = self.bord_stands(i as f64 * self.pas, cote) + 1.5;
            let limites = if cote < 0. {
                &mut self.limite_g
            } else {
                &mut self.limite_d
            };
            if limites.is_empty() {
                return;
            }
            let v = max(limites[i], bord);
            limites.ecrire(i, v);
        }
    }
}
