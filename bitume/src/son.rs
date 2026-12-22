//! BITUME son.js — calculs purs et synthèse hors ligne du son.
//! Les tampons sont des Float32Array de JavaScript, arrondis à chaque écriture.
use ferro::fmath::{self, v8};
use std::f64::consts::PI;

pub const MAX_RIVAUX: usize = 3;
pub const KLAXONS: [&str; 3] = ["classique", "ancien", "mariage"];
pub const DUREES_KLAXON: [(&str, f64); 3] =
    [("classique", 0.42), ("ancien", 0.56), ("mariage", 0.96)];
pub const KLAXON_VOIX: usize = 5;
pub const NIVEAU_KLAXON: f64 = 0.32;
pub const NIVEAU_ECH_DETONATION: f64 = 0.42;
pub const NIVEAU_ECH_CREPITEMENT: f64 = 0.24;
pub const NIVEAU_ECH_RATE: f64 = 0.3;
pub const ECH_VOIX: usize = 6;
pub const ECH_PAR_IMAGE: usize = 6;
pub const ECH_LATENCE: f64 = 0.035;

fn clamp(x: f64, a: f64, b: f64) -> f64 {
    if x < a {
        a
    } else if x > b {
        b
    } else {
        x
    }
}

fn max_js(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a == 0. && b == 0. {
        if a.is_sign_positive() { a } else { b }
    } else if a > b {
        a
    } else {
        b
    }
}

fn min_js(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a == 0. && b == 0. {
        if a.is_sign_negative() { a } else { b }
    } else if a < b {
        a
    } else {
        b
    }
}

fn round_js(x: f64) -> f64 {
    if !x.is_finite() || x == 0. {
        return x;
    }
    let bas = x.floor();
    let reste = x - bas;
    if reste < 0.5 {
        bas
    } else if bas + 1.0 == 0. && x < 0. {
        -0.0
    } else {
        bas + 1.0
    }
}

fn verite(x: f64) -> bool {
    x != 0. && !x.is_nan()
}

pub fn frequence_allumage(regime: f64) -> f64 {
    regime / 60.0 * 4.0
}

pub fn frequence_cycle(regime: f64) -> f64 {
    max_js(0.0, regime) / 120.0
}

pub fn spectre_moteur(n: usize, cylindres: i32) -> Vec<f32> {
    let mut a = vec![0.0f32; n + 1];
    for (k, case) in a.iter_mut().enumerate().skip(1) {
        let kf = k as f64;
        if cylindres == 4 {
            let v = if k % 4 == 0 {
                0.85 / v8::pow(kf / 4.0, 0.75)
            } else if k % 2 == 0 {
                0.30 / v8::pow(kf / 2.0, 0.55)
            } else {
                0.15 / v8::pow(kf, 0.3)
            };
            *case = (v * (1.0 + 0.3 * v8::sin(kf * 1.7))) as f32;
        } else {
            let v = if k % 12 == 0 {
                0.6 / v8::pow(kf / 12.0, 0.9)
            } else if k % 6 == 0 {
                0.8 / v8::pow(kf / 6.0, 0.85)
            } else if k % 4 == 0 {
                0.42 / v8::pow(kf / 4.0, 0.6)
            } else if k % 2 == 0 {
                0.36 / v8::pow(kf / 2.0, 0.5)
            } else {
                0.09 / v8::pow(kf, 0.35)
            };
            *case = (v * (1.0 + 0.22 * v8::sin(kf * 2.3))) as f32;
        }
    }
    a
}

pub fn coupure(gaz: f64, regime: f64) -> f64 {
    clamp(700.0 + 2600.0 * gaz + 0.22 * regime, 600.0, 6500.0)
}

pub fn gain_distance(d: f64) -> f64 {
    clamp(1.0 / v8::pow(1.0 + max_js(0.0, d) / 14.0, 2.0), 0.0, 1.0)
}

pub fn doppler(v_rel: f64) -> f64 {
    343.0 / (343.0 - clamp(v_rel, -120.0, 120.0))
}

pub fn panoramique(angle: f64) -> f64 {
    clamp(v8::sin(angle), -1.0, 1.0)
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rival {
    pub id: f64,
    pub distance: f64,
}

pub fn selectionner_rivaux<'a>(
    rivaux: &[Rival],
    sortie: &'a mut Vec<Rival>,
    joueur: f64,
    joueur2: f64,
) -> &'a [Rival] {
    sortie.clear();
    for r in rivaux {
        if r.id == joueur
            || r.id == joueur2
            || !r.id.is_finite()
            || r.id < 0.0
            || !r.distance.is_finite()
            || r.distance < 0.0
        {
            continue;
        }
        if sortie.iter().any(|s| s.id == r.id) {
            continue;
        }
        let mut place = 0usize;
        while place < sortie.len()
            && (sortie[place].distance < r.distance
                || (sortie[place].distance == r.distance && sortie[place].id < r.id))
        {
            place += 1;
        }
        if place >= MAX_RIVAUX {
            continue;
        }
        sortie.insert(place, *r);
        if sortie.len() > MAX_RIVAUX {
            sortie.truncate(MAX_RIVAUX);
        }
    }
    sortie
}

#[derive(Clone, Copy, Debug)]
pub enum TypeKlaxon<'a> {
    Nom(&'a str),
    Indice(f64),
    Autre,
}

pub fn normaliser_klaxon(type_: TypeKlaxon<'_>) -> &'static str {
    match type_ {
        TypeKlaxon::Nom(nom) if KLAXONS.contains(&nom) => match nom {
            "ancien" => "ancien",
            "mariage" => "mariage",
            _ => "classique",
        },
        TypeKlaxon::Indice(indice)
            if indice.is_finite()
                && indice.fract() == 0.0
                && (0.0..KLAXONS.len() as f64).contains(&indice) =>
        {
            KLAXONS[indice as usize]
        }
        _ => "classique",
    }
}

#[derive(Clone, Debug)]
pub struct Raclement {
    pub ecoute: i32,
    pub acteur: Option<u64>,
    pub debut: f64,
    pub dernier: f64,
    pub duree: f64,
    pub matiere: &'static str,
    pub paroi: &'static str,
    pub nx: f64,
    pub nz: f64,
    pub vitesse: f64,
    pub coup_joue: bool,
}

pub fn creer_raclement(ecoute: i32) -> Raclement {
    Raclement {
        ecoute,
        acteur: None,
        debut: 0.0,
        dernier: f64::NEG_INFINITY,
        duree: 0.0,
        matiere: "",
        paroi: "",
        nx: 0.0,
        nz: 0.0,
        vitesse: 0.0,
        coup_joue: false,
    }
}

pub fn matiere_raclement(genre: Option<&str>) -> &'static str {
    match genre {
        Some("glissiere" | "poteau-glissiere") => "metal",
        Some("muret" | "parapet" | "mur-tunnel" | "mur-galerie") => "mur",
        _ => "",
    }
}

#[derive(Clone, Copy, Debug)]
pub struct ContactRaclement {
    pub a: f64,
    pub b: f64,
    pub ny: f64,
    pub separation: f64,
    pub ix: f64,
    pub iy: f64,
    pub iz: f64,
    pub nx: f64,
    pub nz: f64,
}

#[derive(Clone, Copy, Debug)]
pub struct VueRaclement<'a> {
    pub id: f64,
    pub distant: bool,
    pub fini: bool,
    pub abandon: bool,
    pub recuperation: bool,
    pub obstacle_memo: bool,
    pub velocity: [f64; 2],
    pub solides: &'a [(f64, &'a str)],
    pub contacts: &'a [ContactRaclement],
}

fn reinitialiser_episode(r: &mut Raclement) {
    r.dernier = f64::NEG_INFINITY;
    r.paroi = "";
    r.debut = 0.0;
}

pub fn suivre_raclement(
    r: &mut Raclement,
    acteur: Option<u64>,
    ph: Option<&VueRaclement<'_>>,
    temps: f64,
) {
    r.matiere = "";
    r.vitesse = 0.0;
    r.duree = 0.0;
    if r.acteur != acteur {
        r.acteur = acteur;
        reinitialiser_episode(r);
    }
    let Some(ph) = ph else {
        reinitialiser_episode(r);
        return;
    };
    if ph.distant || ph.fini || ph.abandon || ph.recuperation || !ph.obstacle_memo {
        reinitialiser_episode(r);
        return;
    }
    let mut nx = 0.0;
    let mut nz = 0.0;
    for c in ph.contacts {
        let autre = if c.a == ph.id {
            c.b
        } else if c.b == ph.id {
            c.a
        } else {
            0.0
        };
        if !verite(autre) || c.ny.abs() > 0.65 {
            continue;
        }
        if c.separation > 0.002 && !verite(c.ix) && !verite(c.iy) && !verite(c.iz) {
            continue;
        }
        let genre = ph
            .solides
            .iter()
            .rev()
            .find(|(id, _)| *id == autre)
            .map(|(_, genre)| *genre);
        let matiere = matiere_raclement(genre);
        if matiere.is_empty() {
            continue;
        }
        let norme = fmath::hypot2(c.nx, c.nz);
        let vitesse = (ph.velocity[0] * c.nz - ph.velocity[1] * c.nx).abs() / norme;
        if r.matiere.is_empty() || vitesse > r.vitesse {
            r.matiere = matiere;
            r.vitesse = vitesse;
            nx = c.nx / norme;
            nz = c.nz / norme;
        }
    }
    if r.matiere.is_empty() {
        reinitialiser_episode(r);
        return;
    }
    if temps - r.dernier > 0.05
        || temps < r.dernier
        || r.paroi != r.matiere
        || (nx * r.nx + nz * r.nz).abs() < 0.75
    {
        r.debut = temps;
        r.coup_joue = false;
    }
    r.paroi = r.matiere;
    r.nx = nx;
    r.nz = nz;
    r.dernier = temps;
    r.duree = temps - r.debut;
}

struct Bruit {
    x: u32,
}

impl Bruit {
    fn nouveau() -> Self {
        Self { x: 0x2F6B_1D35 }
    }
    fn suivant(&mut self) -> f64 {
        self.x ^= self.x << 13;
        self.x ^= self.x >> 17;
        self.x ^= self.x << 5;
        self.x as f64 / 2147483648.0 - 1.0
    }
}

#[derive(Clone, Copy)]
enum TypeFiltre {
    Pb,
    Ph,
    Pbd,
}

struct Biquad {
    b0: f64,
    b1: f64,
    b2: f64,
    a0: f64,
    a1: f64,
    a2: f64,
    x1: f64,
    x2: f64,
    y1: f64,
    y2: f64,
}

impl Biquad {
    fn nouveau(type_: TypeFiltre, f: f64, q: f64, sr: f64) -> Self {
        let w = 2.0 * PI * min_js(f, sr * 0.45) / sr;
        let cw = v8::cos(w);
        let al = v8::sin(w) / (2.0 * q);
        let (b0, b1, b2) = match type_ {
            TypeFiltre::Pb => ((1.0 - cw) / 2.0, 1.0 - cw, (1.0 - cw) / 2.0),
            TypeFiltre::Ph => ((1.0 + cw) / 2.0, -(1.0 + cw), (1.0 + cw) / 2.0),
            TypeFiltre::Pbd => (al, 0.0, -al),
        };
        let a0 = 1.0 + al;
        let a1 = -2.0 * cw;
        let a2 = 1.0 - al;
        Self {
            b0,
            b1,
            b2,
            a0,
            a1,
            a2,
            x1: 0.0,
            x2: 0.0,
            y1: 0.0,
            y2: 0.0,
        }
    }
    fn filtrer(&mut self, v: f64) -> f64 {
        let y = (((self.b0 * v + self.b1 * self.x1) + self.b2 * self.x2)
            - self.a1 * self.y1
            - self.a2 * self.y2)
            / self.a0;
        self.x2 = self.x1;
        self.x1 = v;
        self.y2 = self.y1;
        self.y1 = y;
        y
    }
}

fn crete(d: &mut [f32], c: f64) {
    let mut m = 0.0f64;
    for &v in d.iter() {
        m = max_js(m, (v as f64).abs());
    }
    if m > 0.0 {
        let gain = c / m;
        for v in d.iter_mut() {
            *v = (*v as f64 * gain) as f32;
        }
    }
}

fn composante(
    n: usize,
    filtres: &mut [Biquad],
    env: impl Fn(f64) -> f64,
    bruit: &mut Bruit,
    sr: f64,
) -> Vec<f32> {
    let mut d = vec![0.0f32; n];
    for (i, case) in d.iter_mut().enumerate() {
        let mut v = bruit.suivant();
        for f in filtres.iter_mut() {
            v = f.filtrer(v);
        }
        *case = (v * env(i as f64 / sr)) as f32;
    }
    crete(&mut d, 1.0);
    d
}

fn melanger(n: usize, parties: &[(&[f32], f64)], c: f64) -> Vec<f32> {
    let mut d = vec![0.0f32; n];
    for &(p, g) in parties {
        for i in 0..n {
            d[i] = (d[i] as f64 + g * (p[i] as f64)) as f32;
        }
    }
    crete(&mut d, c);
    d
}

fn coup(t: f64, a: f64, b: f64) -> f64 {
    if t < 0.0 {
        0.0
    } else {
        (1.0 - v8::exp(-t / a)) * v8::exp(-t / b)
    }
}

fn detonation(v: u32, sr: f64, bruit: &mut Bruit) -> Vec<f32> {
    let n = round_js(0.17 * sr) as usize;
    let double = v % 2 == 1;
    let t2 = 0.016 + 0.006 * v as f64;
    let vf = v as f64;
    let env = |a: f64, b: f64, t: f64| -> f64 {
        coup(t, a, b)
            + if double {
                0.55 * coup(t - t2, a, b * 0.8)
            } else {
                0.0
            }
    };
    let mut f_corps = [Biquad::nouveau(TypeFiltre::Pb, 85.0 + 22.0 * vf, 2.2, sr)];
    let corps = composante(n, &mut f_corps, |t| env(0.0015, 0.045, t), bruit, sr);
    let mut f_tube = [Biquad::nouveau(
        TypeFiltre::Pbd,
        380.0 + 70.0 * ((v * 3) % 4) as f64,
        3.0,
        sr,
    )];
    let tube = composante(n, &mut f_tube, |t| env(0.001, 0.022, t), bruit, sr);
    let mut f_sec = [
        Biquad::nouveau(TypeFiltre::Ph, 900.0, 0.7, sr),
        Biquad::nouveau(TypeFiltre::Pb, 5200.0, 0.7, sr),
    ];
    let sec = composante(
        n,
        &mut f_sec,
        |t| {
            v8::exp(-t / 0.005)
                + if double && t > t2 {
                    0.6 * v8::exp(-(t - t2) / 0.004)
                } else {
                    0.0
                }
        },
        bruit,
        sr,
    );
    melanger(n, &[(&corps, 0.75), (&tube, 0.3), (&sec, 0.4)], 0.95)
}

fn crepitement(v: u32, sr: f64, bruit: &mut Bruit) -> Vec<f32> {
    let n = round_js(0.07 * sr) as usize;
    let k = 2 + (v % 3) as usize;
    let mut instants = vec![0.0f64; k];
    for j in 1..k {
        let tirage = bruit.suivant();
        instants[j] = instants[j - 1] + 0.004 + 0.012 * (tirage * 0.5 + 0.5);
    }
    let vf = v as f64;
    let puissances: Vec<f64> = (0..k).map(|j| v8::pow(0.7, j as f64)).collect();
    let mut f_clics = [Biquad::nouveau(
        TypeFiltre::Pbd,
        1600.0 + 450.0 * vf,
        1.2,
        sr,
    )];
    let clics = composante(
        n,
        &mut f_clics,
        |t| {
            let mut e = 0.0;
            for j in 0..k {
                e += puissances[j]
                    * if t >= instants[j] {
                        v8::exp(-(t - instants[j]) / 0.0012)
                    } else {
                        0.0
                    };
            }
            e
        },
        bruit,
        sr,
    );
    let mut f_pop = [Biquad::nouveau(TypeFiltre::Pb, 230.0 + 40.0 * vf, 1.5, sr)];
    let pop = composante(n, &mut f_pop, |t| coup(t, 0.001, 0.012), bruit, sr);
    melanger(n, &[(&clics, 0.6), (&pop, 0.5)], 0.9)
}

fn rate(v: u32, sr: f64, bruit: &mut Bruit) -> Vec<f32> {
    let n = round_js(0.13 * sr) as usize;
    let vf = v as f64;
    let mut f_sourd = [Biquad::nouveau(TypeFiltre::Pb, 160.0 + 40.0 * vf, 1.8, sr)];
    let sourd = composante(n, &mut f_sourd, |t| coup(t, 0.004, 0.05), bruit, sr);
    let mut f_souffle = [Biquad::nouveau(
        TypeFiltre::Pbd,
        700.0 + 150.0 * vf,
        0.8,
        sr,
    )];
    let souffle = composante(n, &mut f_souffle, |t| coup(t, 0.002, 0.02), bruit, sr);
    melanger(n, &[(&sourd, 0.85), (&souffle, 0.2)], 0.9)
}

#[derive(Clone, Debug)]
pub struct Echappement {
    pub detonation: Vec<Vec<f32>>,
    pub crepitement: Vec<Vec<f32>>,
    pub rate: Vec<Vec<f32>>,
}

pub fn synth_echappement(sr: f64) -> Echappement {
    let mut bruit = Bruit::nouveau();
    let detonation: Vec<Vec<f32>> = (0..4).map(|v| detonation(v, sr, &mut bruit)).collect();
    let crepitement: Vec<Vec<f32>> = (0..6).map(|v| crepitement(v, sr, &mut bruit)).collect();
    let rate: Vec<Vec<f32>> = (0..3).map(|v| rate(v, sr, &mut bruit)).collect();
    Echappement {
        detonation,
        crepitement,
        rate,
    }
}

const TROMPE: [f64; 12] = [
    0.62, 0.95, 0.72, 0.44, 0.28, 0.18, 0.12, 0.075, 0.05, 0.03, 0.018, 0.01,
];
const MECANIQUE: [f64; 12] = [
    1.0, 0.82, 0.76, 0.54, 0.39, 0.28, 0.20, 0.14, 0.09, 0.055, 0.03, 0.018,
];
const MARIAGE: [[f64; 3]; 4] = [
    [0.0, 0.115, 392.0],
    [0.16, 0.115, 493.88],
    [0.32, 0.19, 587.33],
    [0.56, 0.36, 783.99],
];

fn enveloppe_klaxon(t: f64, d: f64, attaque: f64, fin: f64) -> f64 {
    if t <= 0.0 || t >= d {
        return 0.0;
    }
    let x = min_js(1.0, min_js(t / attaque, (d - t) / fin));
    0.5 - 0.5 * v8::cos(PI * x)
}

#[allow(clippy::too_many_arguments)]
fn ajouter_pavillon(
    d: &mut [f32],
    debut: f64,
    longueur: f64,
    frequence: f64,
    niveau: f64,
    graine: u32,
    ancien: bool,
    sr: f64,
) {
    let spectre: &[f64; 12] = if ancien { &MECANIQUE } else { &TROMPE };
    let f_max = if ancien { 340.0 } else { frequence * 1.002 };
    let partiels = min_js(spectre.len() as f64, (sr * 0.45 / f_max).floor()) as usize;
    let tau = PI * 2.0;
    let a = 1.0 - v8::exp(-tau * min_js(4200.0, sr * 0.3) / sr);
    let b = 1.0 - v8::exp(-tau * 650.0 / sr);
    let mut phase = 0.0;
    let mut souffle = 0.0;
    let mut grave = 0.0;
    let mut hasard = graine;
    let premier = (debut * sr).ceil() as usize;
    let dernier = min_js(d.len() as f64, ((debut + longueur) * sr).ceil()) as usize;
    let fin = dernier.min(d.len());
    for (i, case) in d.iter_mut().enumerate().take(fin).skip(premier) {
        let t = i as f64 / sr - debut;
        hasard = ((hasard as i32)
            .wrapping_mul(1664525)
            .wrapping_add(1013904223)) as u32;
        souffle += a * (hasard as f64 / 2147483648.0 - 1.0 - souffle);
        grave += b * (souffle - grave);
        let f = if ancien {
            225.0 + 110.0 * (1.0 - v8::exp(-t / 0.025)) * v8::exp(-t / 0.3)
        } else {
            frequence * (1.0 - 0.012 * v8::exp(-t / 0.008))
        };
        phase += tau * f * (1.0 + 0.001 * grave) / sr;
        if phase >= tau {
            phase -= tau;
        }
        let s = v8::sin(phase);
        let c = v8::cos(phase);
        let mut sn = s;
        let mut cn = c;
        let mut onde = 0.0;
        for &coefficient in spectre.iter().take(partiels) {
            onde += coefficient * sn;
            let suivant = sn * c + cn * s;
            let cn_suivant = cn * c - sn * s;
            sn = suivant;
            cn = cn_suivant;
        }
        let contact = (0.025 + 0.14 * v8::exp(-t / 0.008)) * (souffle - grave);
        let pression = 1.0 + 0.018 * grave;
        let enveloppe = enveloppe_klaxon(
            t,
            longueur,
            if ancien { 0.018 } else { 0.006 },
            if ancien { 0.055 } else { 0.022 },
        );
        let ajout = niveau * (onde * pression + contact) * enveloppe;
        *case = (*case as f64 + ajout) as f32;
    }
}

#[derive(Clone, Debug)]
pub struct Klaxons {
    pub classique: Vec<f32>,
    pub ancien: Vec<f32>,
    pub mariage: Vec<f32>,
}

pub fn synth_klaxons(sr: f64) -> Option<Klaxons> {
    if !(sr.is_finite() && sr.fract() == 0.0 && (8000.0..=192000.0).contains(&sr)) {
        return None;
    }
    let mut classique = Vec::new();
    let mut ancien_vec = Vec::new();
    let mut mariage_vec = Vec::new();
    for (type_, duree) in DUREES_KLAXON {
        let mut d = vec![0.0f32; (duree * sr).ceil() as usize];
        if type_ == "classique" {
            ajouter_pavillon(&mut d, 0.0, duree, 400.0, 0.55, 0x40c11, false, sr);
            ajouter_pavillon(
                &mut d,
                0.006,
                duree - 0.006,
                500.0,
                0.45,
                0x50c11,
                false,
                sr,
            );
        } else if type_ == "ancien" {
            ajouter_pavillon(&mut d, 0.0, duree, 0.0, 1.0, 0xa009a, true, sr);
        } else {
            for (k, [debut, longueur, frequence]) in MARIAGE.iter().enumerate() {
                ajouter_pavillon(
                    &mut d,
                    *debut,
                    *longueur,
                    *frequence,
                    1.0,
                    0x6a71a9e + k as u32,
                    false,
                    sr,
                );
            }
        }
        let mut pic = 0.0f64;
        for &v in &d {
            pic = max_js(pic, (v as f64).abs());
        }
        if pic > 0.0 {
            let gain = 0.85 / pic;
            for v in d.iter_mut() {
                *v = (*v as f64 * gain) as f32;
            }
        }
        if let Some(premier) = d.first_mut() {
            *premier = 0.0;
        }
        if let Some(dernier) = d.last_mut() {
            *dernier = 0.0;
        }
        match type_ {
            "classique" => classique = d,
            "ancien" => ancien_vec = d,
            _ => mariage_vec = d,
        }
    }
    Some(Klaxons {
        classique,
        ancien: ancien_vec,
        mariage: mariage_vec,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fonctions_pures_de_base() {
        assert_eq!(frequence_allumage(3000.0), 200.0);
        assert_eq!(frequence_cycle(-10.0), 0.0);
        assert_eq!(frequence_cycle(6000.0), 50.0);
        assert_eq!(coupure(0.0, 0.0), 700.0);
        assert_eq!(gain_distance(0.0), 1.0);
        assert_eq!(doppler(0.0), 1.0);
        assert_eq!(normaliser_klaxon(TypeKlaxon::Nom("ancien")), "ancien");
        assert_eq!(normaliser_klaxon(TypeKlaxon::Indice(2.0)), "mariage");
        assert_eq!(normaliser_klaxon(TypeKlaxon::Indice(3.0)), "classique");
        assert_eq!(matiere_raclement(Some("muret")), "mur");
        assert_eq!(matiere_raclement(Some("glissiere")), "metal");
        assert_eq!(matiere_raclement(None), "");
    }

    #[test]
    fn rivaux_tries_et_filtres() {
        let rivaux = [
            Rival {
                id: 3.0,
                distance: 20.0,
            },
            Rival {
                id: 1.0,
                distance: 10.0,
            },
            Rival {
                id: 2.0,
                distance: 10.0,
            },
            Rival {
                id: 4.0,
                distance: 5.0,
            },
            Rival {
                id: 1.0,
                distance: 1.0,
            },
            Rival {
                id: -1.0,
                distance: 0.0,
            },
        ];
        let mut sortie = Vec::new();
        selectionner_rivaux(&rivaux, &mut sortie, 0.0, -1.0);
        let ids: Vec<_> = sortie.iter().map(|r| r.id).collect();
        assert_eq!(ids, [4.0, 1.0, 2.0]);
    }

    #[test]
    fn tampons_deterministes() {
        let a = synth_echappement(8000.0);
        let b = synth_echappement(8000.0);
        assert_eq!(a.detonation, b.detonation);
        assert_eq!(a.detonation.len(), 4);
        assert_eq!(a.detonation[0].len(), 1360);
        assert_eq!(a.crepitement.len(), 6);
        assert_eq!(a.rate.len(), 3);
        assert!(synth_klaxons(7999.0).is_none());
        let k = synth_klaxons(8000.0).unwrap();
        assert_eq!(k.classique.len(), 3360);
        assert_eq!(k.classique[0], 0.0);
        assert_eq!(*k.classique.last().unwrap(), 0.0);
    }

    #[test]
    fn raclement_episode_et_reinitialisation() {
        let mut r = creer_raclement(0);
        let contacts = [ContactRaclement {
            a: 5.0,
            b: 9.0,
            ny: 0.1,
            separation: 0.0,
            ix: 1.0,
            iy: 0.0,
            iz: 0.0,
            nx: 1.0,
            nz: 0.0,
        }];
        let solides = [(9.0, "muret")];
        let ph = VueRaclement {
            id: 5.0,
            distant: false,
            fini: false,
            abandon: false,
            recuperation: false,
            obstacle_memo: true,
            velocity: [10.0, 3.0],
            solides: &solides,
            contacts: &contacts,
        };
        suivre_raclement(&mut r, Some(7), Some(&ph), 1.0);
        assert_eq!(r.matiere, "mur");
        assert_eq!(r.paroi, "mur");
        assert_eq!(r.vitesse, 3.0);
        assert_eq!(r.debut, 1.0);
        assert_eq!(r.duree, 0.0);
        assert_eq!(r.acteur, Some(7));
        suivre_raclement(&mut r, Some(7), None, 1.1);
        assert_eq!(r.matiere, "");
        assert_eq!(r.dernier, f64::NEG_INFINITY);
        assert_eq!(r.debut, 0.0);
    }
}
