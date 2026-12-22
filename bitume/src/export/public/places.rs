//! Places des tribunes et appuis derrière les glissières, puis choix des spectateurs.
use super::tenues::Tenue;
use super::{Place, Posture, Solide, Spectateur, Terrain, V3, borner};
use crate::circuit::{Parcours, arrondi, max, min};
use crate::export::animaux::hasard::Alea;
use ferro::fmath::{
    hypot2,
    v8::{atan2, cos, sin},
};
use std::f64::consts::PI;

/// Mètres de ligne droite par section du public.
const LONG_SECTION: f64 = 16.;
const SECTIONS: f64 = 48.;
/// L'indice d'un spectateur tient sur seize bits.
const MAX_SPECTATEURS: usize = 8192;
/// Pluie poussée par le vent : mètres vers l'intérieur par mètre de chute.
const PENTE_PLUIE: f64 = 0.45;
/// Palier du jeu en qualité haute : spectateurs voulus, et part debout derrière les glissières.
const CIBLE: f64 = 4500.;
const GLISSIERES: f64 = 0.09;

/// Hachage entier du public.
fn hache(x: u32) -> u32 {
    let x = (x ^ x >> 16).wrapping_mul(0x7feb_352d);
    let x = (x ^ x >> 15).wrapping_mul(0x846c_a68b);
    x ^ x >> 16
}
/// Station bornée ou ramenée sur le tour, point de l'axe, tangente et côté droit.
struct Cadre {
    i: usize,
    x: f64,
    z: f64,
    t: [f64; 2],
    r: [f64; 2],
}
fn cadre(c: &Parcours, s: f64) -> Cadre {
    let (i, n) = (arrondi(s / c.pas) as i64, c.n as i64);
    let i = if c.ouvert {
        i.min(n - 1).max(0)
    } else {
        i.rem_euclid(n)
    } as usize;
    let a = c.cap[i];
    Cadre {
        i,
        x: c.x[i],
        z: c.z[i],
        t: [cos(a), sin(a)],
        r: [-sin(a), cos(a)],
    }
}
/// Solide du décor autour de la ligne droite.
struct Gene {
    x: f64,
    z: f64,
    y: [f64; 2],
    angle: f64,
    hx: f64,
    hz: f64,
    rond: bool,
}
impl Gene {
    fn nouvelle(o: &Solide) -> Self {
        Self {
            x: o.p[0],
            z: o.p[2],
            y: [o.p[1] - o.s[1] / 2., o.p[1] + o.s[1] / 2.],
            angle: -o.cap,
            hx: o.s[0] / 2.,
            hz: o.s[2] / 2.,
            rond: o.rond,
        }
    }
    /// Point dans le repère du solide.
    fn local(&self, x: f64, z: f64) -> [f64; 2] {
        let (dx, dz) = (x - self.x, z - self.z);
        let (ca, sa) = (cos(self.angle), sin(self.angle));
        [dx * ca + dz * sa, -dx * sa + dz * ca]
    }
    fn touche(&self, x: f64, z: f64, rayon: f64, y0: f64, y1: f64) -> bool {
        if self.y[1] < y0 || self.y[0] > y1 {
            return false;
        }
        if self.rond {
            return hypot2(x - self.x, z - self.z) < self.hx + rayon;
        }
        let [lx, lz] = self.local(x, z);
        lx.abs() < self.hx + rayon && lz.abs() < self.hz + rayon
    }
    /// Une tête sous ce toit est au sec, assez loin de ses bords pour la pluie que pousse le vent.
    fn abrite(&self, x: f64, tete: f64, z: f64) -> bool {
        if self.y[0] < tete + 0.3 {
            return false;
        }
        let marge = (self.y[0] - tete) * PENTE_PLUIE;
        let [lx, lz] = self.local(x, z);
        let (limite_x, limite_z) = (self.hx - marge, self.hz - marge);
        if limite_x < 0. || limite_z < 0. {
            return false;
        }
        let tolerance = 0.001;
        lx.abs() <= limite_x + tolerance && lz.abs() <= limite_z + tolerance
    }
}
/// Facteur tel que l'espérance du nombre retenu, Σ min(1, q·poids), vaille `voulu`.
fn proportion(places: &[Place], voulu: f64) -> f64 {
    let total = places.iter().filter(|p| p.poids > 0.).count();
    if voulu >= total as f64 {
        return f64::INFINITY;
    }
    let (mut a, mut b) = (0., 64.);
    for _ in 0..40 {
        let m = (a + b) / 2.;
        let e = places.iter().fold(0., |e, p| e + min(1., m * p.poids));
        if e < voulu {
            a = m;
        } else {
            b = m;
        }
    }
    (a + b) / 2.
}

/// Au bord de chaque marche, en grappes : on vient à plusieurs.
fn tribunes(t: &Terrain, graine: u32, objets: &[(Gene, Solide)], toits: &[&Gene]) -> Vec<Place> {
    let abrite = |x, y, z| toits.iter().any(|o| o.abrite(x, y, z));
    let mut places = Vec::new();
    for (rang, g) in t.tribunes.iter().enumerate() {
        let sel = 0xA511_E9B3_u32.wrapping_add((rang as u32).wrapping_mul(0x632B_E5AB));
        let mut r = Alea(hache(graine ^ sel));
        let (tx, tz) = (cos(g.a), sin(g.a));
        let (rx, rz) = (-sin(g.a), cos(g.a));
        let portee = hypot2(
            g.longueur / 2.,
            g.recul.abs() + g.marches * g.profondeur + 1.,
        ) + 2.;
        let solides: Vec<_> = objets
            .iter()
            .filter(|(o, s)| {
                s.collision == super::Collision::Autre
                    && hypot2(o.x - g.x, o.z - g.z) < portee + hypot2(o.hx, o.hz)
            })
            .map(|(o, _)| o)
            .collect();
        let gene = |x, z, y0, y1| solides.iter().any(|o| o.touche(x, z, 0.2, y0, y1));
        let cap = atan2(-g.cote * rx, -g.cote * rz);
        let affluence = 1.25 - 0.5 * min(1., g.s.abs() / 250.);
        // Si le sol devant dépasse le pied de la tribune, personne ne s'assoit au premier rang.
        let recul = g.recul - g.cote * 0.35;
        let devant = (t.sol)(g.x + rx * recul, g.z + rz * recul);
        let premier = if devant <= g.y + 0.04 { 0 } else { 1 };
        let (phase1, phase2) = (r.tirer() * 40., r.tirer() * 40.);
        for marche in premier..g.marches.ceil() as u32 {
            let m = f64::from(marche);
            let bord = g.recul + g.cote * m * g.profondeur;
            let haut = (m + 1.) * g.haut;
            let milieu = 0.8 + 0.4 * sin(PI * (m + 0.5) / g.marches);
            let mut k = -g.longueur / 2. + 0.32 + r.tirer() * 0.2;
            while k < g.longueur / 2. - 0.3 {
                let grappe = max(
                    0.,
                    1. + 1.15 * sin(k * 0.55 + phase1 + m * 1.7) * sin(k * 0.21 + phase2 - m * 0.9),
                );
                let r1 = r.tirer();
                let enfant = r.tirer() < 0.055;
                let debout = m == g.marches - 1. && r.tirer() < 0.35;
                let pas = if enfant { 0.44 } else { 0.50 } + r.tirer() * 0.12;
                let kk = k + (r.tirer() - 0.5) * 0.06;
                let d = if debout {
                    bord + g.cote * (0.55 + r.tirer() * 0.3)
                } else {
                    bord + g.cote * (0.13 + r.tirer() * 0.04)
                };
                let (dc, stature, carrure) = (r.tirer(), r.tirer(), r.tirer());
                // Au premier rang, les genoux passeraient dans les piliers du toit, posés tous les 12 m.
                let u = ((kk + g.longueur / 2.) % 12. + 12.) % 12.;
                let pilier = g.couvert && m == 0. && min(u, 12. - u) < 0.42;
                let x = g.x + rx * d + tx * kk;
                let z = g.z + rz * d + tz * kk;
                let y = if debout {
                    g.y + haut
                } else {
                    g.y + haut + 0.10
                };
                let cp = cap + (dc - 0.5) * 0.22;
                let genou = 0.44 * if enfant { 0.78 } else { 1. } * 0.9;
                let taille = if debout { 1.8 } else { 0.9 };
                let libre = !pilier
                    && !gene(x, z, y + 0.05, y + taille)
                    && (debout
                        || !gene(x + sin(cp) * genou, z + cos(cp) * genou, y - 0.5, y + 0.15));
                if libre {
                    places.push(Place {
                        poids: grappe * milieu * affluence,
                        tirage: r1,
                        enfant,
                        debout,
                        p: [x, y, z],
                        chute: g.haut + 0.10,
                        cap: cp,
                        s: g.s + kk,
                        stature,
                        carrure,
                        abrite: abrite(x, y + if debout { 1.6 } else { 0.85 }, z),
                    });
                }
                k += pas;
            }
        }
    }
    places
}
/// Debout derrière les glissières, hors des tribunes et des stands, loin des objets du décor.
fn glissieres(
    c: &Parcours,
    t: &Terrain,
    graine: u32,
    [debut, fin]: [f64; 2],
    objets: &[(Gene, Solide)],
    toits: &[&Gene],
) -> Vec<Place> {
    let mut r = Alea(hache(graine ^ 0x6C1A_55E7));
    let pris = |s: f64, cote: f64| {
        if c.partition == "ovale-des-forges" {
            cote < 0. || (t.tribunes.iter()).any(|t| c.ecart(s, t.s).abs() < t.longueur / 2. + 1.5)
        } else if cote < 0. {
            (t.tribunes.iter()).any(|t| (s - t.s).abs() < t.longueur / 2. + 1.5)
        } else {
            (t.stands.iter()).any(|&[rang, longueur]| (s - rang).abs() < longueur / 2. + 2.)
        }
    };
    let mut rails = Vec::new();
    for cote in [-1., 1.] {
        let phase = r.tirer() * 50.;
        let mut s = debut + r.tirer() * 2.;
        while s < fin {
            let grappe = max(
                0.,
                sin(s * 0.12 + phase) * 1.3 + sin(s * 0.047 + phase * 2.) * 0.6,
            );
            let rangs = if r.tirer() < 0.4 { 2 } else { 1 };
            for k in 0..rangs {
                let [r1, dl, dt, dc] = std::array::from_fn(|_| r.tirer());
                let enfant = r.tirer() < 0.06;
                let (stature, carrure) = (r.tirer(), r.tirer());
                if grappe <= 0. || pris(s, cote) {
                    continue;
                }
                let f = cadre(c, s);
                let limite = if cote < 0. {
                    c.limite_g[f.i]
                } else {
                    c.limite_d[f.i]
                };
                let d = cote * (limite + 0.75 + f64::from(k) * 0.62 + dl * 0.2);
                let avance = (dt - 0.5) * 0.2;
                if c.emprise_stands(s, d, 1.) {
                    continue;
                }
                let x = f.x + f.r[0] * d + f.t[0] * avance;
                let z = f.z + f.r[1] * d + f.t[1] * avance;
                let y = (t.sol)(x, z);
                if (objets.iter()).any(|(o, _)| o.touche(x, z, 0.32, y + 0.1, y + 1.9)) {
                    continue;
                }
                rails.push(Place {
                    poids: grappe * if k == 1 { 0.6 } else { 1. },
                    tirage: r1,
                    enfant,
                    debout: true,
                    p: [x, y, z],
                    chute: 0.,
                    cap: atan2(-cote * f.r[0], -cote * f.r[1]) + (dc - 0.5) * 0.5,
                    s,
                    stature,
                    carrure,
                    abrite: toits.iter().any(|o| o.abrite(x, y + 1.6, z)),
                });
            }
            s += 0.52 + r.tirer() * 0.3;
        }
    }
    rails
}

/// Spectateurs d'un circuit, dans l'ordre des tribunes puis des glissières.
pub(super) fn choisir(c: &Parcours, t: &Terrain) -> Vec<Spectateur> {
    let graine = (c.graine.unwrap_or(0).wrapping_add(1)).wrapping_mul(0x9E37_79B1) ^ 0x5EC7_A7E5;
    let [debut, fin] = t.enceinte.unwrap_or([-200., 200.]);
    let sections = borner(((fin - debut) / LONG_SECTION).ceil(), 1., SECTIONS);
    let mut cote = [f64::INFINITY, f64::INFINITY, -f64::INFINITY, -f64::INFINITY];
    let mut s = debut;
    while s <= fin {
        let f = cadre(c, s);
        cote = [
            min(cote[0], f.x),
            min(cote[1], f.z),
            max(cote[2], f.x),
            max(cote[3], f.z),
        ];
        s += 8.;
    }
    let [x0, z0, x1, z1] = [cote[0] - 40., cote[1] - 40., cote[2] + 40., cote[3] + 40.];
    let objets: Vec<_> = (t.solides.iter())
        .filter(|o| {
            let ([x, _, z], rayon) = (o.p, hypot2(o.s[0], o.s[2]) / 2.);
            !(x + rayon < x0 || x - rayon > x1 || z + rayon < z0 || z - rayon > z1)
        })
        .map(|o| (Gene::nouvelle(o), *o))
        .collect();
    let toits: Vec<_> = objets
        .iter()
        .filter(|(o, s)| s.collision == super::Collision::Toit && !o.rond)
        .map(|(o, _)| o)
        .collect();
    let places = tribunes(t, graine, &objets, &toits);
    let rails = glissieres(c, t, graine, [debut, fin], &objets, &toits);

    let voulus_rails = min(rails.len() as f64, arrondi(CIBLE * GLISSIERES));
    let voulues_places = max(0., CIBLE - voulus_rails);
    let retenir = |l: Vec<Place>, voulu: f64| {
        let q = proportion(&l, voulu);
        l.into_iter()
            .filter(move |p| p.poids > 0. && p.tirage < min(1., q * p.poids))
    };
    let assises = retenir(places, voulues_places).map(|p| {
        let posture = if p.debout {
            Posture::Debout
        } else {
            Posture::Assis
        };
        (p, posture)
    });
    let appuis = retenir(rails, voulus_rails).map(|p| (p, Posture::Glissiere));
    assises
        .chain(appuis)
        .take(MAX_SPECTATEURS)
        .enumerate()
        .map(|(i, (p, posture))| {
            let g = hache(graine ^ (i as u32 + 1).wrapping_mul(0x27D4_EB2F));
            let tenue = Tenue::tirer(&mut Alea(g ^ 0x3C6E_F372), posture, &p);
            let taille = |a: f64, b: f64, c: f64, d: f64, t: f64| {
                if p.enfant { a + t * b } else { c + t * d }
            };
            let section = borner(((p.s - debut) / LONG_SECTION).floor(), 0., sections - 1.);
            let assis = posture == Posture::Assis;
            let [x, y, z]: V3 = p.p;
            let flottants = [
                x,
                y,
                z,
                p.cap,
                if assis {
                    0.44 * if p.enfant { 0.78 } else { 1. }
                } else {
                    0.
                },
                if assis { p.chute } else { 0. },
                taille(0.62, 0.14, 0.93, 0.14, p.stature),
                taille(0.74, 0.1, 0.9, 0.24, p.carrure),
            ];
            Spectateur {
                flottants: flottants.map(|v| v as f32),
                entiers: [
                    g,
                    tenue.masque,
                    tenue.traits,
                    section as u32 | tenue.second << 8,
                    tenue.haut,
                    tenue.bas,
                    tenue.coiffe,
                    tenue.accessoire,
                ],
            }
        })
        .collect()
}
