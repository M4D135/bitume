//! Profil p65. Modèle à deux essieux en repère de Frenet, pas de 1/120 s.
use crate::{
    Circuit, PROFIL as P,
    chocs::{Localisation, Zone},
    degats::{CHOC_ROUE, Degats, Evenement},
};
use ferro::{dynamics::*, fmath::v8::tanh};
const M: f64 = 600.;
const L: f64 = 2.85;
const A: f64 = L * (1. - 0.44);
const B: f64 = L * 0.44;
const G: f64 = 9.81;
pub mod essieux;
pub mod manoeuvres;
mod moteur;
pub use moteur::{Filtres, Resultat, Transmission, adherence_voiture, conseil};
pub const DT: f64 = 1. / 120.;
const VP: [f64; 6] = [27., 40., 52., 63., 75., 86.];
#[derive(Clone, Copy, Default)]
pub struct Commande {
    pub gaz: f64,
    pub frein: f64,
    pub volant: f64,
    pub aide: f64,
    pub guidage: f64,
    pub derive: bool,
    pub manuelle: bool,
    pub haut: bool,
    pub bas: bool,
}
#[derive(Clone, Copy, Default)]
pub struct Derive {
    pub actif: bool,
    pub sens: f64,
    pub duree: f64,
    pub charge: f64,
    pub niveau: usize,
    pub qualite: f64,
    pub palier: usize,
    pub fenetre: f64,
    pub contre: f64,
    pub perte: f64,
    pub grace: f64,
    pub amorce: f64,
    pub melange: f64,
    pub tirage: f64,
    pub verrou: bool,
    pub arme: f64,
    pub relache: f64,
}
#[derive(Clone, Copy, Default)]
pub struct Turbo {
    pub reste: f64,
    pub niveau: usize,
    pub parfait: bool,
    pub duree: f64,
    pub poussee: f64,
    pub ecoule: f64,
}
#[derive(Clone, Copy, Default)]
pub struct Etat {
    pub s: f64,
    pub d: f64,
    pub psi: f64,
    pub beta: f64,
    pub v: f64,
    pub omega: f64,
    pub rapport: usize,
    pub regime: f64,
    pub volant: f64,
    pub braquage: f64,
    pub charge_x: f64,
    pub charge_y: f64,
    pub roues: [f64; 4],
    pub cap_av: f64,
    pub cap_ar: f64,
    pub alat: f64,
    pub along: f64,
    pub distance: f64,
    pub derive: Derive,
    pub turbo: Turbo,
    pub choc: f64,
    pub gaz: f64,
    pub frein: f64,
    pub degats: Option<Degats>,
    pub immunite: f64,
    pub recuperation: Option<f64>,
    pub repositionnements: u32,
    pub y: f64,
    pub tangage: f64,
    pub roulis: f64,
    pub aspiration: f64,
    pub herbe: bool,
    pub patinage: f64,
    pub glisse: f64,
    pub bond_t: f64,
    pub rupteur_t: f64,
    pub coupure: f64,
    pub rail: bool,
    depot: f64,
}
#[derive(Clone, Copy, Default)]
pub struct Surface {
    pub eau: f64,
    pub neige: f64,
    pub grele: f64,
    pub gomme: f64,
}
#[derive(Clone, Copy, Default, PartialEq, Eq, Debug)]
pub enum Pneus {
    #[default]
    Slicks,
    Inter,
    Pluie,
    Neige,
}
impl Pneus {
    pub fn adherence(self, s: Surface, usure: f64) -> f64 {
        let base = self.catalogue().adherence;
        let (sec, humide) = (base.sec, base.variation_eau);
        let (froid, usure_max, pg) = self.conditions();
        let e = borne01(s.eau);
        let n = borne01(s.neige);
        let u = borne01(usure);
        let neuf = (sec + humide * e) * (1. - n) + froid * n;
        let perte = usure_max.sec + usure_max.eau * e * (1. - n) + usure_max.neige * n;
        let t = (borne01(s.gomme) - 0.15).max(0.) / 0.85;
        let blend = t * t * (3. - 2. * t);
        let piste = 1. + (0.04 * blend * blend - 0.03 * (4. * t * (1. - t))) * (1. - n);
        neuf * (1. - perte * u * (0.5 + 0.5 * u)) * (1. - pg * borne01(s.grele) * (1. - n)) * piste
    }
}
/// Force longitudinale passée au sol par un essieu. Elle suit la demande,
/// puis sature vers 97 % de l'adhérence.
pub fn transmis(fx: f64, cap: f64) -> f64 {
    if cap <= 0. {
        return 0.;
    }
    let a = fx.abs() / cap;
    let t = if a <= 0.85 {
        a
    } else {
        0.85 + 0.12 * tanh((a - 0.85) / 0.12)
    };
    if fx < 0. { -t * cap } else { t * cap }
}
fn smooth(v: f64) -> f64 {
    let v = borne01(v);
    v * v * (3. - 2. * v)
}
impl Etat {
    pub fn new(s: f64, d: f64) -> Self {
        Self {
            s,
            d,
            regime: P.ralenti,
            rapport: 1,
            derive: Derive {
                relache: 0.25,
                ..Default::default()
            },
            ..Default::default()
        }
    }
    pub fn annuler_derive(&mut self) -> Option<Evenement> {
        let turbo = self.turbo.reste > 0.;
        self.turbo = Turbo::default();
        if self.derive.actif {
            self.derive.eteindre(true);
            self.derive.verrou = true;
            Some(Evenement::DeriveAnnulee)
        } else {
            turbo.then_some(Evenement::TurboCoupe)
        }
    }
    fn immobiliser(&mut self, ev: &mut Vec<Evenement>) {
        self.v = 0.;
        self.gaz = 0.;
        self.frein = 1.;
        self.regime = P.ralenti;
        self.psi = angle(self.psi + self.beta);
        self.omega = 0.;
        self.beta = 0.;
        self.glisse = 0.;
        self.immunite = 0.;
        self.depot = 0.;
        self.recuperation.get_or_insert(0.);
        ev.extend(self.annuler_derive());
    }
    pub fn subir_choc(&mut self, force: f64, impact: Option<Localisation>) -> Vec<Evenement> {
        if self.immunite > 0. || self.recuperation.is_some() {
            return Vec::new();
        }
        let Some(d) = self.degats.as_mut() else {
            return Vec::new();
        };
        let mut ev = d.choc(force, impact);
        if d.casse || d.une_roue_perdue() {
            self.immobiliser(&mut ev);
        }
        ev
    }
    pub fn replacer(&mut self, c: &Circuit) -> Evenement {
        if let Some(d) = &mut self.degats {
            d.reparer_urgence();
        }
        let q = c.echantillon(self.s);
        *self = Self {
            distance: self.distance,
            degats: self.degats,
            repositionnements: self.repositionnements + 1,
            immunite: 1.,
            y: q.y,
            tangage: ferro::fmath::atan(q.pente),
            roulis: q.devers,
            ..Self::new(self.s, 0.)
        };
        Evenement::Retour
    }
    /// Appliqué avant la lecture des pédales, y compris si une roue a été
    /// perdue entre deux pas de conduite, dans le solveur des contacts.
    pub fn recuperer(&mut self, c: &Circuit, dt: f64, ev: &mut Vec<Evenement>) -> bool {
        if self.recuperation.is_none()
            && self
                .degats
                .as_ref()
                .is_some_and(|d| d.casse || d.une_roue_perdue())
        {
            self.immobiliser(ev);
        }
        let Some(t) = &mut self.recuperation else {
            return false;
        };
        *t += dt;
        if *t >= 0.65 {
            ev.push(self.replacer(c));
        }
        true
    }
    fn rail(&mut self, c: &Circuit, ev: &mut Vec<Evenement>) {
        use ferro::fmath::{atan2, cos, hypot2, sin};
        let side = if self.d < 0. { -1. } else { 1. };
        let body = self.psi + self.beta;
        let extent = 1.01 * cos(body).abs() + 2.475 * sin(body).abs();
        let limit = (c.limite(self.s, side) - extent).max(0.2);
        if self.d.abs() > limit {
            let v = self.v;
            let normal = (side * v * sin(self.psi)).max(0.);
            let premier = !self.rail && self.choc <= 0.;
            self.d = side * limit;
            if normal > 0.1 {
                if premier || normal >= CHOC_ROUE {
                    let long = side * sin(body);
                    let lat = side * cos(body);
                    let zone = if long.abs() >= lat.abs() {
                        if long >= 0. {
                            Zone::Avant
                        } else {
                            Zone::Arriere
                        }
                    } else if lat >= 0. {
                        Zone::Droite
                    } else {
                        Zone::Gauche
                    };
                    ev.extend(self.subir_choc(
                        normal,
                        Some(Localisation {
                            zone,
                            front: long >= 0.,
                            cote: sign(lat),
                            oblique: lat,
                            roue: None,
                        }),
                    ));
                }
                if self.recuperation.is_none() {
                    let x = v * cos(self.psi);
                    let y = v * sin(self.psi) - side * normal * 1.05;
                    let sg = if v < 0. { -1. } else { 1. };
                    self.v = sg * hypot2(x, y);
                    if self.v.abs() > 0.001 {
                        self.psi =
                            angle(atan2(y, x) - if sg < 0. { std::f64::consts::PI } else { 0. });
                        self.beta = angle(body - self.psi)
                    }
                    self.omega *= 0.65;
                }
                if premier && normal >= 2. {
                    ev.push(Evenement::Choc(normal));
                    self.choc = 0.4;
                }
                ev.extend(self.annuler_derive());
            } else if self.v.abs() < 2. {
                self.d = side * (self.d.abs() - 0.6 * DT).max(0.)
            }
            self.rail = true
        } else {
            self.rail = false
        }
        if self.choc > 0. {
            self.choc -= DT
        }
    }
    pub fn pas(&mut self, cmd: Commande, c: &Circuit, grip: f64) {
        self.pas_evenements(cmd, c, grip, &mut Vec::new());
    }
    pub fn pas_evenements(
        &mut self,
        cmd: Commande,
        c: &Circuit,
        grip: f64,
        ev: &mut Vec<Evenement>,
    ) {
        if self.recuperer(c, DT, ev) {
            return;
        }
        if self.immunite > 0. {
            self.immunite = (self.immunite - DT).max(0.);
        }
        let gaz = if cmd.gaz <= 0.06 {
            0.
        } else {
            borne01(cmd.gaz)
        };
        let brake = if cmd.frein <= 0.06 {
            0.
        } else {
            borne01(cmd.frein)
        };
        self.gaz = gaz;
        self.frein = brake;
        let target = cmd.volant.clamp(-1., 1.);
        let tau = if target * self.volant < 0. || target.abs() < self.volant.abs() {
            0.026
        } else {
            0.03 + 0.0002 * self.v
        };
        self.volant += (target - self.volant) * exp_tau(tau, DT);
        if self.volant.abs() < 1e-6 {
            self.volant = 0.
        }
        let p = c.echantillon(self.s);
        let k = p.courbure;
        let v = self.v;
        let outside = self.d.abs() - c.largeur * 0.5;
        let curb = outside > 0. && outside <= 1.2 && c.vibreur(self.s, self.d);
        self.herbe = outside > 0. && !curb;
        let mu = if self.herbe {
            0.94
        } else if curb {
            1.58
        } else {
            P.mu_piste
        };
        let mu = mu * self.degats.map_or(1., |d| d.adher);
        let Resultat {
            moteur: motor,
            melange: bd,
            tirage: bt,
            sens,
            enveloppe: env,
            ..
        } = self.moteur(Transmission {
            commande: Commande {
                frein: brake,
                gaz,
                ..cmd
            },
            courbure: k,
            en_piste: outside <= 1.2,
            dt: DT,
            filtres: Filtres::calculer(DT),
            ..Default::default()
        });
        let boost = self.turbo.poussee;
        let (mut u, mut w, mut r) = (v * self.beta.cos(), -v * self.beta.sin(), self.omega);
        let charges = essieux::charges(M, v, [self.charge_x, self.charge_y], None);
        let down = charges.appui;
        self.roues = charges.roues;
        let cap = |i: usize, mu: f64| P.adherence(mu * grip, self.roues[i]);
        let cf = cap(0, mu) + cap(1, mu);
        let cr = cap(2, mu * 1.08) + cap(3, mu * 1.08);
        self.cap_av = cf;
        self.cap_ar = cr;
        let drag_motor = if u > 0.5 { M * 1.6 * (1. - gaz) } else { 0. };
        let fb = if u > 0.05 {
            brake * 0.92 * P.mu_piste * (M * G + down)
        } else {
            0.
        };
        let ua = u.abs().max(1.);
        let alpha_r = -(w - B * r).atan2(ua);
        let xr = alpha_r / 0.095;
        let cr = cr * (1. - (1. - retombee(xr, 0.3, 2.)) * (1. - bd));
        let fr = (1. - bd) * forme(xr) + bd * tanh(alpha_r / 0.12);
        let exponent = 1.3 + (2. - 1.3) * bd.max(env);
        let additional = (M * boost).min((cr * (1. - fr * fr) - (M * motor).max(0.)).max(0.));
        let demand = M * motor + additional - drag_motor - fb * (1. - 0.58);
        let dr_front = -fb * 0.58;
        let fxr = transmis(demand, cr);
        let fxf = transmis(dr_front, cf);
        self.patinage = rampe(demand / cr.max(1.), 0.85, 1.15);
        let latf = (cf * cf - fxf * fxf).max(0.).sqrt();
        let latr = if fxr > 0. && exponent < 2. {
            cr * (1. - (fxr / cr.max(1.)).min(1.).powf(exponent))
                .max(0.)
                .powf(1. / exponent)
        } else {
            (cr * cr - fxr * fxr).max(0.).sqrt()
        };
        let mut rho = self.volant;
        let aim = (M * v.max(1.).powi(2) * (k / (1. - k * self.d).max(0.3)) * (B / L) / cf.max(1.))
            .clamp(-1., 1.);
        rho = (rho + cmd.guidage * (1. - rho.abs()) * aim).clamp(-1., 1.);
        let excess = rampe(self.beta.abs(), 0.062, 0.062 + 0.118) * cmd.aide * (1. - 2. * bd);
        let yaw = r - self.alat / ua;
        if excess > 0. {
            let sb = sign(self.beta);
            let correction = 0.6 * r + if yaw * sb > 0. { yaw } else { 0. };
            if rho * sb > 0. {
                rho *= 1. - (2.15 * excess).min(1.)
            }
            rho -= sb * excess * 2.15 * 0.5 + 0.28 * cmd.aide * correction * (1. - 2. * bd)
        }
        rho = (rho + bt * sens * 1.4).clamp(-2.4, 2.4);
        let amax = cf * L / (M * B);
        let loose = rampe(xr.abs(), 3., 3.5) * (1. - bd.max(env));
        rho -= P.suivi(v) * 0.5 * (1. - loose) * (1. - 0.75 * bd) * yaw * v.max(1.) / amax.max(1.);
        let delta = (P.suivi(v) * w.atan2(ua) + P.braquer(rho, v, amax)).clamp(-0.38, 0.38);
        self.braquage = delta;
        let alpha_f = delta * (if u >= 0. { 1. } else { -1. }) - (w + A * r).atan2(ua);
        let fyf = latf * P.pneu(alpha_f / P.alpha_av);
        let fyr = latr * fr;
        let (sd, cd) = delta.sin_cos();
        let caisse = essieux::Caisse {
            masse: M,
            aspiration: self.aspiration,
            herbe: self.herbe,
            trainee: self.degats.map_or(1., |d| d.trainee),
            roue_perdue: self.degats.is_some_and(|d| d.une_roue_perdue()),
        };
        let forces = caisse.efforts([fxf, fyf], [fxr, fyr], [u, w], [cd, sd, u.hypot(w)]);
        let [mut fx, mut fy] = forces.total;
        let torque = forces.moment;
        [self.along, self.alat] = forces.acceleration;
        let body = self.psi + self.beta;
        let (st, ct) = body.sin_cos();
        let gt = -G * p.pente / (1. + p.pente * p.pente).sqrt();
        let gn = G * p.devers.sin();
        fx += M * (gt * ct + gn * st);
        fy += M * (-gt * st + gn * ct);
        let u0 = u;
        u += (fx / M + w * r) * DT;
        w += (fy / M - u0 * r) * DT;
        r += torque / (M * 1.3 * 1.3) * DT;
        if u0 >= 0. && u < 0. && demand <= 0. {
            u = 0.
        }
        let lk = rampe(u.hypot(w), 1., 4.);
        if lk < 1. {
            let kin = u * delta.tan() / L;
            r = lk * r + (1. - lk) * kin;
            w = lk * w + (1. - lk) * (B * kin)
        }
        if u.hypot(w) < 0.02 && demand <= 0. {
            u = 0.;
            w = 0.;
            r = 0.
        }
        self.v = u.hypot(w);
        self.beta = if self.v > 0.05 { -w.atan2(u) } else { 0. };
        self.omega = r;
        let filter = exp_tau(0.062, DT);
        self.charge_x += (self.along - self.charge_x) * filter;
        self.charge_y += (self.alat - self.charge_y) * filter;
        let den = (1. - k * self.d).max(0.1);
        let ds = self.v * angle(body - self.beta).cos() / den;
        self.psi = angle(angle(body + (r - k * ds) * DT) - self.beta);
        let step = self.v * self.psi.cos() / den * DT;
        self.s = if c.ouvert {
            (self.s + step).clamp(0., c.longueur)
        } else {
            ramener(self.s + step, c.longueur)
        };
        self.d += self.v * self.psi.sin() * DT;
        self.distance += step.abs();
        self.rail(c, ev);
        let lock = rampe(-(dr_front / cf.max(1.)).min(demand / cr.max(1.)), 0.9, 1.2);
        let t = charges.traces([alpha_f, alpha_r], self.patinage, lock, self.v, DT, 0.);
        self.glisse = t.glisse;
        self.depot = t.depot;
    }
}

/// Carte de gomme par séance. Les douze voitures alimentent les mêmes cellules.
#[derive(Default)]
pub struct Piste {
    map: std::collections::HashMap<(i32, i32), f64>,
    order: std::collections::VecDeque<(i32, i32)>,
    pub surface: Surface,
    pub pneus: Pneus,
}
impl Piste {
    fn position(e: &Etat, c: &Circuit) -> (f64, f64) {
        let p = c.echantillon(e.s);
        (
            (p.x - p.cap.sin() * e.d) / 3.,
            (p.z + p.cap.cos() * e.d) / 3.,
        )
    }
    pub fn couverture(&self, e: &Etat, c: &Circuit) -> f64 {
        let (x, z) = Self::position(e, c);
        let (i, j) = (x.floor() as i32, z.floor() as i32);
        let (u, v) = (x - x.floor(), z - z.floor());
        let mut total = 0.;
        let mut poids = 0.;
        for (b, y) in [(0, 1. - v), (1, v)] {
            for (a, x) in [(0, 1. - u), (1, u)] {
                if let Some(q) = self.map.get(&(i + a, j + b)) {
                    total += x * y * q;
                    poids += x * y
                }
            }
        }
        if poids == 0. {
            0.
        } else {
            (total / poids).min(1.)
        }
    }
    pub fn pas(&mut self, e: &mut Etat, commande: Commande, c: &Circuit) {
        self.surface.gomme = self.couverture(e, c);
        e.pas(commande, c, self.pneus.adherence(self.surface, 0.));
        if !e.herbe && e.depot > 0. {
            let (x, z) = Self::position(e, c);
            let key = (x.floor() as i32, z.floor() as i32);
            if !self.map.contains_key(&key) {
                if self.map.len() >= 32768
                    && let Some(old) = self.order.pop_front()
                {
                    self.map.remove(&old);
                }
                self.order.push_back(key)
            }
            let v = self.map.entry(key).or_default();
            *v = (*v + e.depot).min(3.)
        }
    }
}
