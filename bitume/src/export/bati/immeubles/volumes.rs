//! Murs, toits et saillies de chaque immeuble, puis repères lointains.
use super::archive::Fiche;
use super::faces::{Case, Faces, Porteur, anneau, partie, saillie};
use super::geometrie::{decaler, dedans};
use super::tirages::{Suite, devantures, store_pose, travees};
use super::{ACROTERE, Arete, Entree, Immeuble, P2, P3, Stats, Toiture, vrai};
use crate::circuit::{max, min};
use crate::export::bati::releve::Style;
use ferro::fmath::{
    hypot2,
    v8::{cos, log, sin},
};
use std::collections::HashMap;
use std::f64::consts::PI;

/// Nature d'un mur, sur les deux premiers bits : ordinaire, sur rue (rien entre la façade et la piste), aveugle
/// (mitoyen dépassant du voisin), ou sur rue sans sol pour une porte. Puis l'égout : haut de mur horizontal.
mod drapeau {
    pub const RUE: u32 = 1;
    pub const AVEUGLE: u32 = 2;
    pub const SANS_PORTE: u32 = 3;
    pub const NATURE: u32 = 3;
    pub const EGOUT: u32 = 4;
}
/// Immeuble d'en face : distance (m) et hauteur rapportée à l'égout du mur. Le fragment en tire l'ombre du mur
/// au-delà de la carte d'ombres. Même table dans `Piste.metal`.
const VISAVIS: [[f64; 2]; 8] = [
    [0., 0.],
    [5., 0.6],
    [5., 1.1],
    [11., 0.6],
    [11., 1.1],
    [22., 0.7],
    [22., 1.3],
    [5., 1.8],
];
/// Panneaux de ferronnerie : leur genre vaut `GARDE_CORPS` + vis-à-vis du mur, huit de plus sans porte. Barreaux
/// aux multiples de `BARREAU` : chaque angle a le sien.
const GARDE_CORPS: u32 = 40;
const BARREAU: f64 = 0.12;
const MAILLE: f64 = 16.;

/// Emprises et faîtes de tout le quartier, par cases de 16 m.
struct Quartier {
    cases: HashMap<i64, Vec<usize>>,
    emprises: Vec<(Vec<P2>, f64)>,
}
impl Quartier {
    fn nouveau(immeubles: &[Immeuble]) -> Self {
        let mut cases: HashMap<i64, Vec<usize>> = HashMap::new();
        for (i, im) in immeubles.iter().enumerate() {
            let borne = |k: usize, f: fn(f64, f64) -> f64, depart: f64| {
                (im.p.iter().fold(depart, |m, p| f(m, p[k])) / MAILLE).floor()
            };
            let (x0, x1) = (
                borne(0, min, f64::INFINITY),
                borne(0, max, f64::NEG_INFINITY),
            );
            let (z0, z1) = (
                borne(1, min, f64::INFINITY),
                borne(1, max, f64::NEG_INFINITY),
            );
            if !(x0 <= x1 && z0 <= z1) {
                continue;
            }
            for x in x0 as i64..=x1 as i64 {
                for z in z0 as i64..=z1 as i64 {
                    cases.entry(x * 65536 + z).or_default().push(i);
                }
            }
        }
        Self {
            cases,
            emprises: immeubles
                .iter()
                .map(|im| (im.p.clone(), im.sol + im.h))
                .collect(),
        }
    }
    /// Code du vis-à-vis d'un mur, vu du point d'abscisse `t` à la hauteur `y` : le toit qui lui cache le plus de
    /// ciel à moins de 36 m, ou 0.
    fn visavis(&self, im: &Immeuble, e: &Arete, t: f64, y: f64) -> u32 {
        let (x0, z0) = (e.a[0] + e.u[0] * t, e.a[1] + e.u[1] * t);
        let mut masque = 0.10;
        let mut vu = None;
        let mut d = 0.8;
        while d <= 36. {
            let (x, z) = (x0 + e.n[0] * d, z0 + e.n[1] * d);
            let cle = (x / MAILLE).floor() as i64 * 65536 + (z / MAILLE).floor() as i64;
            for &o in self.cases.get(&cle).into_iter().flatten() {
                let (emprise, haut) = &self.emprises[o];
                if (haut - y) / d <= masque || !dedans(emprise, x, z) {
                    continue;
                }
                masque = (haut - y) / d;
                vu = Some([d, (haut - im.sol) / im.egout]);
            }
            d += if d < 9. { 1. } else { 2. };
        }
        let Some(vu) = vu else {
            return 0;
        };
        let ecart = |k: usize| {
            (log(vu[0] / VISAVIS[k][0])).abs() + 1.5 * (min(1.8, vu[1]) - VISAVIS[k][1]).abs()
        };
        let mut code = 1;
        for k in 2..8 {
            if ecart(k) < ecart(code) {
                code = k;
            }
        }
        code as u32
    }
}

fn s3(p: P2, y: f64) -> P3 {
    [p[0], y, p[1]]
}
/// Centre de gravité des sommets d'un anneau.
fn centre(p: &[P2]) -> P2 {
    let n = p.len() as f64;
    p.iter()
        .fold([0., 0.], |s, q| [s[0] + q[0] / n, s[1] + q[1] / n])
}

/// Point d'un mur : à l'aplomb de l'emprise, ou rentré du fruit du rempart.
fn sur_mur(im: &Immeuble, i: usize, t: f64, y: f64) -> P3 {
    let e = &im.aretes[i];
    let (x, z) = (e.a[0] + e.u[0] * t, e.a[1] + e.u[1] * t);
    let Some(f) = &im.fruit else {
        return [x, y, z];
    };
    let (a, b) = (f[i], f[(i + 1) % f.len()]);
    let (k, v) = ((y - im.base) / (im.rive - im.base), t / e.l);
    [
        x + (a[0] + (b[0] - a[0]) * v - x) * k,
        y,
        z + (a[1] + (b[1] - a[1]) * v - z) * k,
    ]
}

/// Dresse tous les immeubles, dans l'ordre des emprises.
pub(super) fn elever(immeubles: &mut [Immeuble], faces: &mut Faces, stats: &mut Stats) {
    let quartier = Quartier::nouveau(immeubles);
    for im in immeubles {
        stats.immeubles += 1;
        if im.premier {
            stats.premier_rang += 1;
        }
        let mut alea = im.alea.clone();
        let mut ouvrier = Ouvrier {
            im,
            porteur: Porteur::from(&*im),
            faces: &mut *faces,
            vis: Vec::new(),
        };
        ouvrier.murs(&quartier, stats);
        ouvrier.toit(&mut alea);
        if im.premier {
            ouvrier.saillies();
            ouvrier.souches(&mut alea);
        }
        let vis = ouvrier.vis;
        im.alea = alea;
        for (e, v) in im.aretes.iter_mut().zip(vis) {
            e.vis = v;
        }
    }
}

struct Ouvrier<'a> {
    im: &'a Immeuble,
    porteur: Porteur,
    faces: &'a mut Faces,
    /// Abscisse et code de vis-à-vis des colonnes dessinées, arête par arête.
    vis: Vec<Vec<(f64, u32)>>,
}
impl Ouvrier<'_> {
    fn saillie(&mut self, points: Vec<P3>, genre: u32, l: f64, uv: Vec<P2>, anneau: usize) {
        self.faces
            .saillie(self.porteur, points, genre, l, uv, anneau);
    }
    fn murs(&mut self, quartier: &Quartier, stats: &mut Stats) {
        let im = self.im;
        let sol = im.sol;
        for (i, e) in im.aretes.iter().enumerate() {
            self.vis.push(Vec::new());
            if e.vide {
                continue;
            }
            // Un pignon monte en pointe : ni génoise ni ombre d'égout à dessiner dessus.
            let egout = im.toiture != Toiture::DeuxPans
                || (im.pli(e.a, e.b).is_none() && (im.haut(e.a) - im.haut(e.b)).abs() < 0.03);
            for pan in &e.pans {
                let (t0, t1) = (pan.t0, pan.t1);
                // Au moins un huitième de mètre, le pas de la longueur dans l'archive.
                let l = max(0.125, t1 - t0);
                // Pignon dégagé : au-dessus du premier plancher qui passe le toit du voisin, le mur reprend des
                // baies. Il reste aveugle en dessous, et entièrement s'il ne dépasse que d'un étage et demi.
                let mut coupe = None;
                let montre = (pan.colonnes.iter())
                    .fold(f64::INFINITY, |m, k| min(m, min(k.ua - k.la, k.ub - k.lb)));
                if !pan.contre.is_empty() && vrai(im.niveaux) && montre > 1.6 * im.etage {
                    let toit = (pan.colonnes.iter())
                        .fold(f64::NEG_INFINITY, |m, k| max(max(m, k.la), k.lb));
                    let cime =
                        (pan.colonnes.iter()).fold(f64::INFINITY, |m, k| min(min(m, k.ua), k.ub));
                    let k = max(0., ((toit + 0.4 - sol - im.rdc) / im.etage).ceil());
                    let y = sol + im.rdc + k * im.etage;
                    if k < im.niveaux && cime - y > 0.8 * im.etage {
                        coupe = Some(y);
                    }
                }
                if coupe.is_some() {
                    stats.pignons_perces += 1;
                }
                for k in &pan.colonnes {
                    let (ta, tb, la, lb, ua, ub) = (k.ta, k.tb, k.la, k.lb, k.ua, k.ub);
                    // Le voisin et l'immeuble peuvent se croiser dans la colonne.
                    let (da, db) = (ua - la, ub - lb);
                    if da <= 0.02 && db <= 0.02 {
                        continue;
                    }
                    let en_face = quartier.visavis(im, e, (ta + tb) / 2., (la + lb + ua + ub) / 4.);
                    self.vis[i].push((ta, en_face));
                    let nature = if !pan.contre.is_empty() || im.ouvrage {
                        drapeau::AVEUGLE
                    } else if e.rue && e.libre {
                        if e.sans_porte {
                            drapeau::SANS_PORTE
                        } else {
                            drapeau::RUE
                        }
                    } else {
                        0
                    };
                    let drapeaux = nature | if egout { drapeau::EGOUT } else { 0 } | en_face << 3;
                    let mut mur = |points: &[P2], drapeaux: u32| {
                        let sommets = points.iter().map(|&[t, y]| sur_mur(im, i, t, y)).collect();
                        let uv = points.iter().map(|&[t, y]| [t - t0, y - sol]).collect();
                        (self.faces).poser(
                            anneau::VOLUMES,
                            self.porteur,
                            sommets,
                            partie::MUR,
                            drapeaux,
                            l,
                            uv,
                            None,
                        );
                    };
                    if da > 0.02 && db > 0.02 {
                        match coupe {
                            Some(c) => {
                                mur(
                                    &[[ta, la], [ta, c], [tb, c], [tb, lb]],
                                    drapeaux & !drapeau::EGOUT,
                                );
                                mur(
                                    &[[ta, c], [ta, ua], [tb, ub], [tb, c]],
                                    drapeaux & !drapeau::NATURE,
                                );
                            }
                            None => mur(&[[ta, la], [ta, ua], [tb, ub], [tb, lb]], drapeaux),
                        }
                    } else {
                        // Le mur naît ou s'éteint dans la colonne : au croisement, sinon au bord.
                        let part = if (da < 0.) != (db < 0.) {
                            da / (da - db)
                        } else if da > 0.02 {
                            1.
                        } else {
                            0.
                        };
                        let (tc, yc) = (ta + (tb - ta) * part, la + (lb - la) * part);
                        if da > 0.02 {
                            mur(&[[ta, la], [ta, ua], [tc, yc]], drapeaux);
                        } else {
                            mur(&[[tc, yc], [tb, ub], [tb, lb]], drapeaux);
                        }
                    }
                }
            }
        }
    }
    fn toit(&mut self, alea: &mut Suite) {
        let im = self.im;
        let (p, base, n) = (&im.p, im.base, im.p.len());
        let relatif = |q: P2| [q[0] - im.cx, q[1] - im.cz];
        // Dessous d'un volume porté : plat, ou culot d'une échauguette.
        let culot = im.f.culot.filter(|&c| vrai(c));
        if let (true, Some(culot)) = (im.porte, culot) {
            let g = centre(p);
            for i in 0..n {
                let l = im.aretes[i].l;
                self.saillie(
                    vec![
                        s3(p[i], base),
                        s3(p[(i + 1) % n], base),
                        s3(g, base - culot),
                    ],
                    saillie::COIFFE,
                    l,
                    vec![[0., 0.], [l, 0.], [0., -culot]],
                    anneau::VOLUMES,
                );
            }
        } else if im.porte {
            for t in &im.tri {
                let coins = t.map(|k| p[k]);
                self.saillie(
                    coins.map(|q| s3(q, base)).to_vec(),
                    saillie::DALLE,
                    0.,
                    coins.map(relatif).to_vec(),
                    anneau::VOLUMES,
                );
            }
        }
        match im.toiture {
            Toiture::Plat if im.ouvrage && vrai(im.montee) => self.coupole(),
            Toiture::Plat => self.terrasse(alea),
            Toiture::Croupes => self.croupes(),
            _ => self.deux_pans(),
        }
    }
    /// Coupole en quatre assises, ou flèche d'un seul jet.
    fn coupole(&mut self) {
        let im = self.im;
        let (p, sol, np) = (&im.p, im.sol, im.p.len());
        let g = centre(p);
        let n = if im.f.dome { 4 } else { 1 };
        let assise = |k: u32| -> Vec<P3> {
            let part = f64::from(k) / f64::from(n);
            let w = part * PI / 2.;
            let r = if im.f.dome { cos(w) } else { 1. - part };
            let y = im.rive + im.montee * if im.f.dome { sin(w) } else { part };
            p.iter()
                .map(|q| [g[0] + (q[0] - g[0]) * r, y, g[1] + (q[1] - g[1]) * r])
                .collect()
        };
        for k in 0..n {
            let (bas, haut) = (assise(k), assise(k + 1));
            for i in 0..np {
                let (j, l) = ((i + 1) % np, im.aretes[i].l);
                let q = [bas[i], haut[i], haut[j], bas[j]];
                let uv: [P2; 4] =
                    std::array::from_fn(|m| [if m < 2 { 0. } else { l }, q[m][1] - sol]);
                if k == n - 1 {
                    let (points, uv) = (vec![bas[i], haut[i], bas[j]], vec![uv[0], uv[1], uv[3]]);
                    self.saillie(points, saillie::COIFFE, l, uv, anneau::VOLUMES);
                } else {
                    self.saillie(q.to_vec(), saillie::COIFFE, l, uv.to_vec(), anneau::VOLUMES);
                }
            }
        }
    }
    /// Toit plat, couvertine et face intérieure de l'acrotère, édicules d'escalier et d'ascenseur.
    fn terrasse(&mut self, alea: &mut Suite) {
        let im = self.im;
        let np = im.p.len();
        let f: &[P2] = im.fruit.as_deref().unwrap_or(&im.p);
        let q: &[P2] = im.q.as_deref().unwrap_or(f);
        let tri: &[[usize; 3]] = match (&im.q, &im.tri_fruit) {
            (Some(_), _) => &im.tri_q,
            (None, Some(t)) => t,
            (None, None) => &im.tri,
        };
        let relatif = |s: P2| [s[0] - im.cx, s[1] - im.cz];
        for t in tri {
            let coins = [q[t[0]], q[t[2]], q[t[1]]];
            let sommets = coins.map(|s| s3(s, im.dessus)).to_vec();
            let uv = coins.map(relatif).to_vec();
            (self.faces).poser(
                anneau::VOLUMES,
                self.porteur,
                sommets,
                partie::PLAT,
                0,
                0.,
                uv,
                None,
            );
        }
        if im.q.is_none() {
            return;
        }
        let genre = if im.ouvrage {
            saillie::COIFFE
        } else {
            saillie::ACROTERE
        };
        for i in 0..np {
            let (j, e) = ((i + 1) % np, &im.aretes[i]);
            if e.vide {
                continue;
            }
            // Couvertine, puis face intérieure de l'acrotère, en retrait de 28 cm.
            self.saillie(
                vec![
                    s3(f[i], im.crete),
                    s3(q[i], im.crete),
                    s3(q[j], im.crete),
                    s3(f[j], im.crete),
                ],
                genre,
                e.l,
                vec![[0., 0.], [0., ACROTERE], [e.l, ACROTERE], [e.l, 0.]],
                anneau::VOLUMES,
            );
            let haut = im.crete - im.dessus;
            self.saillie(
                vec![
                    s3(q[i], im.dessus),
                    s3(q[j], im.dessus),
                    s3(q[j], im.crete),
                    s3(q[i], im.crete),
                ],
                genre,
                e.l,
                vec![[0., 0.], [e.l, 0.], [e.l, haut], [0., haut]],
                anneau::VOLUMES,
            );
        }
        if !(im.aire > 180.) || im.ouvrage || tri.is_empty() {
            return;
        }
        let Some(long) = im
            .aretes
            .iter()
            .reduce(|a, e| if e.l > a.l { e } else { a })
        else {
            return;
        };
        let (mut k, mut poses) = (0, 0);
        while k < 8 && poses < if im.aire > 700. { 2 } else { 1 } {
            k += 1;
            let rang = (alea.tirer() * tri.len() as f64).floor() as usize;
            let w = [alea.tirer(), alea.tirer(), alea.tirer()];
            let somme = w[0] + w[1] + w[2];
            let (du, dv) = (1.5 + alea.tirer(), 1.2 + 0.8 * alea.tirer());
            let Some(t) = tri.get(rang) else {
                continue;
            };
            let milieu: P2 = std::array::from_fn(|j| {
                (q[t[0]][j] * w[0] + q[t[1]][j] * w[1] + q[t[2]][j] * w[2]) / somme
            });
            let v = [-long.u[1], long.u[0]];
            let dans = [[-1., -1.], [-1., 1.], [1., 1.], [1., -1.]]
                .iter()
                .all(|[a, b]| {
                    let x = milieu[0] + (long.u[0] * a * du + v[0] * b * dv) * 1.3;
                    let z = milieu[1] + (long.u[1] * a * du + v[1] * b * dv) * 1.3;
                    dedans(q, x, z)
                });
            if !dans {
                continue;
            }
            let haut = im.dessus + 2.3 + 0.8 * alea.tirer();
            (self.faces).boite(
                self.porteur,
                milieu,
                long.u,
                [du, dv],
                [im.dessus, haut],
                saillie::EDICULE,
                anneau::VOLUMES,
            );
            poses += 1;
        }
    }
    fn croupes(&mut self) {
        let im = self.im;
        let (p, np) = (&im.p, im.p.len());
        let Some(q) = &im.q else {
            return;
        };
        let (rive, haut) = (im.rive, im.rive + im.montee);
        let rampant = hypot2(im.recul, im.montee);
        for i in 0..np {
            let (j, e) = ((i + 1) % np, &im.aretes[i]);
            // L'abscisse des tuiles suit l'arête, leur rang monte de l'égout au terrasson.
            let le_long = |s: P2| (s[0] - e.a[0]) * e.u[0] + (s[1] - e.a[1]) * e.u[1];
            // « L » d'un pan de toit : longueur du rampant, pour le faîtage du fragment.
            (self.faces).poser(
                anneau::VOLUMES,
                self.porteur,
                vec![
                    s3(p[i], rive),
                    s3(q[i], haut),
                    s3(q[j], haut),
                    s3(p[j], rive),
                ],
                partie::TUILES,
                0,
                rampant,
                vec![
                    [0., 0.],
                    [le_long(q[i]), rampant],
                    [le_long(q[j]), rampant],
                    [e.l, 0.],
                ],
                None,
            );
        }
        for t in &im.tri_q {
            let coins = [q[t[0]], q[t[2]], q[t[1]]];
            let sommets = coins.map(|s| s3(s, haut)).to_vec();
            let uv = coins.map(|s| [s[0] - im.cx, s[1] - im.cz]).to_vec();
            (self.faces).poser(
                anneau::VOLUMES,
                self.porteur,
                sommets,
                partie::TUILES,
                0,
                0.,
                uv,
                None,
            );
        }
    }
    fn deux_pans(&mut self) {
        let im = self.im;
        let Some(r) = &im.cadre else {
            return;
        };
        let biais = hypot2(1., im.pente);
        let coupe = |s: P2| im.coupe(r, s);
        let interp = |a: P2, b: P2| {
            let k = coupe(a) / (coupe(a) - coupe(b));
            [a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1])]
        };
        for t in &im.tri {
            for cote in [-1., 1.] {
                let mut decoupe: Vec<P2> = Vec::new();
                for i in 0..3 {
                    let (a, b) = (im.p[t[i]], im.p[t[(i + 1) % 3]]);
                    let (da, db) = (coupe(a) * cote, coupe(b) * cote);
                    if da >= 0. {
                        decoupe.push(a);
                    }
                    if da * db < 0. {
                        decoupe.push(interp(a, b));
                    }
                }
                let q: Vec<P3> = decoupe.iter().map(|&s| s3(s, im.haut(s))).collect();
                let uv: Vec<P2> = (decoupe.iter())
                    .map(|&s| {
                        [
                            s[0] * r.faitage[0] + s[1] * r.faitage[1] - r.a0,
                            (r.demi - coupe(s).abs()) * biais,
                        ]
                    })
                    .collect();
                for i in 2..q.len() {
                    (self.faces).poser(
                        anneau::VOLUMES,
                        self.porteur,
                        vec![q[0], q[i], q[i - 1]],
                        partie::TUILES,
                        0,
                        r.demi * biais,
                        vec![uv[0], uv[i], uv[i - 1]],
                        None,
                    );
                }
            }
        }
    }
    /// Saillies du premier rang : débords, corniches, bandeau, balcons et stores.
    fn saillies(&mut self) {
        let im = self.im;
        let (p, sol, np) = (&im.p, im.sol, im.p.len());
        let tuiles = !im.plat();
        let dehors = decaler(p, if tuiles { -0.40 } else { -0.16 });
        const D: usize = anneau::DETAIL;
        for i in 0..np {
            let (j, e) = ((i + 1) % np, &im.aretes[i]);
            if !e.libre || e.l < 0.8 {
                continue;
            }
            let pt = |t: f64, y: f64, avance: f64| {
                [
                    e.a[0] + e.u[0] * t + e.n[0] * avance,
                    y,
                    e.a[1] + e.u[1] * t + e.n[1] * avance,
                ]
            };
            // Débord de tuiles et génoise, ou corniche sous la couvertine.
            let deux_pans = im.toiture == Toiture::DeuxPans;
            let egout = if deux_pans { im.haut(e.a) } else { im.rive };
            let horizontal = !deux_pans
                || ((im.haut(e.a) - im.haut(e.b)).abs() < 0.03 && im.pli(e.a, e.b).is_none());
            if let (Some(dehors), true) = (&dehors, horizontal) {
                // Onglet seulement entre deux arêtes libres : contre un mitoyen, l'about reste d'équerre et ne mord
                // pas sur le débord du voisin.
                let sortie = if tuiles { 0.40 } else { 0.16 };
                let (avant, apres) = (&im.aretes[(i + np - 1) % np], &im.aretes[j]);
                let a2 = if avant.libre {
                    dehors[i]
                } else {
                    [e.a[0] + e.n[0] * sortie, e.a[1] + e.n[1] * sortie]
                };
                let z2 = if apres.libre {
                    dehors[j]
                } else {
                    [e.b[0] + e.n[0] * sortie, e.b[1] + e.n[1] * sortie]
                };
                if tuiles {
                    let pente = if im.toiture == Toiture::Croupes {
                        im.montee / im.recul
                    } else {
                        im.pente
                    };
                    let bord = egout - 0.40 * pente;
                    let (a, b) = (s3(a2, bord), s3(z2, bord));
                    // Le débord prolonge les colonnes de tuiles du pan qu'il borde.
                    let uv = match im.deux_pans() {
                        Some(r) => [p[i], p[j], z2, a2]
                            .map(|q| {
                                [
                                    q[0] * r.faitage[0] + q[1] * r.faitage[1] - r.a0,
                                    (r.demi - im.coupe(r, q).abs()) * hypot2(1., pente),
                                ]
                            })
                            .to_vec(),
                        None => vec![[0., 0.], [e.l, 0.], [e.l, -0.42], [0., -0.42]],
                    };
                    let sommets = vec![s3(p[i], egout), s3(p[j], egout), b, a];
                    (self.faces).poser(D, self.porteur, sommets, partie::TUILES, 0, 0., uv, None);
                    let y = egout - 0.34;
                    self.saillie(
                        vec![pt(0., y, 0.), a, b, pt(e.l, y, 0.)],
                        saillie::GENOISE,
                        e.l,
                        vec![
                            [0., y - sol],
                            [0., bord - sol],
                            [e.l, bord - sol],
                            [e.l, y - sol],
                        ],
                        D,
                    );
                } else if im.q.is_some() {
                    let (haut, bas) = (im.crete - 0.08, im.crete - 0.34);
                    let (a, b, a0, b0) = (s3(a2, haut), s3(z2, haut), s3(a2, bas), s3(z2, bas));
                    self.saillie(
                        vec![pt(0., haut, 0.), pt(e.l, haut, 0.), b, a],
                        saillie::CORNICHE,
                        e.l,
                        vec![[0., 0.], [e.l, 0.], [e.l, 0.16], [0., 0.16]],
                        D,
                    );
                    self.saillie(
                        vec![a0, a, b, b0],
                        saillie::CORNICHE,
                        e.l,
                        vec![
                            [0., bas - sol],
                            [0., haut - sol],
                            [e.l, haut - sol],
                            [e.l, bas - sol],
                        ],
                        D,
                    );
                    self.saillie(
                        vec![pt(0., bas, 0.), a0, b0, pt(e.l, bas, 0.)],
                        saillie::CORNICHE,
                        e.l,
                        vec![[0., 0.], [0., 0.16], [e.l, 0.16], [e.l, 0.]],
                        D,
                    );
                }
            }
            if !e.rue || e.l < 3. || im.style == Style::Hangar {
                continue;
            }
            // Bandeau du premier étage : sa seule face, 7 cm devant le mur. Le fragment peint son ombre, et le
            // soubassement, qui en relief passait devant les portes, les garages et les vitrines.
            if vrai(im.niveaux) && !im.moderne {
                let (y0, y1) = (sol + im.rdc - 0.11, sol + im.rdc + 0.11);
                self.saillie(
                    vec![
                        pt(0., y0, 0.07),
                        pt(0., y1, 0.07),
                        pt(e.l, y1, 0.07),
                        pt(e.l, y0, 0.07),
                    ],
                    saillie::BANDEAU,
                    e.l,
                    vec![
                        [0., y0 - sol],
                        [0., y1 - sol],
                        [e.l, y1 - sol],
                        [e.l, y0 - sol],
                    ],
                    D,
                );
            }
            // Travées : même disposition que le fragment de façade.
            let v = travees(im, e.l);
            // À l'angle de deux façades sur rue, une saillie s'arrête avant celle de l'autre.
            let (angle0, angle1) = (im.aretes[(i + np - 1) % np].rue, im.aretes[j].rue);
            let bornes = |marge: f64, avance: f64| {
                let a = if angle0 {
                    max(marge, avance + 0.2)
                } else {
                    marge
                };
                let b = if angle1 {
                    max(marge, avance + 0.2)
                } else {
                    marge
                };
                [a, e.l - b]
            };
            if im.balcons && vrai(im.niveaux) {
                if im.moderne {
                    // Balcons filants à tous les étages.
                    let [t0, t1] = bornes(v.marge * 0.5, 1.15);
                    if t1 - t0 > 1.5 {
                        let mut n = 1.;
                        while n <= im.niveaux {
                            self.balcon(
                                i,
                                [t0, t1],
                                sol + im.rdc + (n - 1.) * im.etage,
                                1.15,
                                true,
                            );
                            n += 1.;
                        }
                    }
                } else {
                    // Étage noble, parfois le deuxième : filant un immeuble sur quatre.
                    let deux = im.niveaux >= 4. && im.graine & 8 != 0;
                    let filant = im.graine & 3 == 0 && im.style == Style::Rapport;
                    for n in 1..=if deux { 2 } else { 1 } {
                        let y = sol + im.rdc + f64::from(n - 1) * im.etage;
                        if filant && n == 1 {
                            self.balcon(i, bornes(v.marge * 0.6, 0.64), y, 0.64, false);
                            continue;
                        }
                        let mut k = 0.;
                        while k < v.nombre {
                            let seul = im.style != Style::Rapport
                                && v.nombre > 2.
                                && k != (v.nombre / 2.).floor();
                            if !seul {
                                let milieu = v.marge + (k + 0.5) * v.pas;
                                let demi = min(v.pas - 0.5, 1.7) / 2.;
                                self.balcon(i, [milieu - demi, milieu + demi], y, 0.52, false);
                            }
                            k += 1.;
                        }
                    }
                }
            }
            // Stores bannes des commerces. Le fragment peint leur ombre sur la vitrine : il tire la même pose, sur
            // la même devanture.
            if im.commerce && vrai(im.niveaux) && im.rdc >= 2.9 {
                let larges = devantures(v.nombre);
                let largeur = v.utile / larges;
                let haut = sol + min(im.rdc - 0.55, 3.1);
                let mut k = 0_u32;
                while f64::from(k) < larges {
                    let rang = f64::from(k);
                    k += 1;
                    if !store_pose(im, k - 1, v.mur) {
                        continue;
                    }
                    let a = 1.35;
                    let [debut, fin] = bornes(v.marge, a);
                    let t0 = max(debut, v.marge + rang * largeur + 0.25);
                    let t1 = min(fin, v.marge + (rang + 1.) * largeur - 0.25);
                    if t1 - t0 < 1.2 {
                        continue;
                    }
                    self.saillie(
                        vec![
                            pt(t0, haut, 0.06),
                            pt(t1, haut, 0.06),
                            pt(t1, haut - 0.48, a),
                            pt(t0, haut - 0.48, a),
                        ],
                        saillie::STORE,
                        e.l,
                        vec![[t0, 0.], [t1, 0.], [t1, 1.38], [t0, 1.38]],
                        D,
                    );
                    self.saillie(
                        vec![
                            pt(t0, haut - 0.72, a),
                            pt(t0, haut - 0.48, a),
                            pt(t1, haut - 0.48, a),
                            pt(t1, haut - 0.72, a),
                        ],
                        saillie::STORE,
                        e.l,
                        vec![[t0, 1.62], [t0, 1.38], [t1, 1.38], [t1, 1.62]],
                        D,
                    );
                }
            }
        }
    }
    /// Dalle, puis garde-corps sur trois côtés, un barreau à chaque angle.
    fn balcon(&mut self, i: usize, [mut t0, mut t1]: [f64; 2], y: f64, avance: f64, plein: bool) {
        let im = self.im;
        let (e, sol) = (&im.aretes[i], im.sol);
        const D: usize = anneau::DETAIL;
        if !plein {
            t0 = ((t0 + 0.03) / BARREAU).ceil() * BARREAU - 0.03;
            t1 = ((t1 - 0.03) / BARREAU).floor() * BARREAU + 0.03;
        }
        let pt = |t: f64, y: f64, avance: f64| {
            [
                e.a[0] + e.u[0] * t + e.n[0] * avance,
                y,
                e.a[1] + e.u[1] * t + e.n[1] * avance,
            ]
        };
        let d = [
            pt(t0, y - 0.14, 0.),
            pt(t1, y - 0.14, 0.),
            pt(t1, y - 0.14, avance),
            pt(t0, y - 0.14, avance),
        ];
        let h = d.map(|p| [p[0], y, p[2]]);
        let (bas, haut) = (y - 0.14 - sol, y - sol);
        let dalle = saillie::DALLE;
        self.saillie(
            vec![d[0], d[3], d[2], d[1]],
            dalle,
            e.l,
            vec![[t0, 0.], [t0, avance], [t1, avance], [t1, 0.]],
            D,
        );
        self.saillie(
            vec![h[0], h[1], h[2], h[3]],
            dalle,
            e.l,
            vec![[t0, 0.], [t1, 0.], [t1, avance], [t0, avance]],
            D,
        );
        self.saillie(
            vec![d[3], h[3], h[2], d[2]],
            dalle,
            e.l,
            vec![[t0, bas], [t0, haut], [t1, haut], [t1, bas]],
            D,
        );
        self.saillie(
            vec![d[0], h[0], h[3], d[3]],
            dalle,
            e.l,
            vec![[0., bas], [0., haut], [avance, haut], [avance, bas]],
            D,
        );
        self.saillie(
            vec![d[1], d[2], h[2], h[1]],
            dalle,
            e.l,
            vec![[0., bas], [avance, bas], [avance, haut], [0., haut]],
            D,
        );
        let (g, r, a, b) = (avance - 0.04, y + 1., t0 + 0.03, t1 - 0.03);
        let k = [pt(a, y, 0.), pt(a, y, g), pt(b, y, g), pt(b, y, 0.)];
        let m = k.map(|p| [p[0], r, p[2]]);
        // Le fragment peint entre les barreaux le mur que le regard trouve derrière : ses coordonnées sont
        // l'abscisse de ce mur et la distance qui l'en sépare, sa normale est celle du mur.
        let vis =
            (self.vis[i].iter()).fold(0, |v, &(t, code)| if t <= (a + b) / 2. { code } else { v });
        let genre = if plein {
            saillie::ALLEGE
        } else {
            GARDE_CORPS + if e.sans_porte { 8 } else { 0 } + vis
        };
        let mut panneau = |points: [P3; 4], allege: [P2; 4], devant: [P2; 4]| {
            let uv = if plein { allege } else { devant };
            let face =
                self.faces
                    .saillie(self.porteur, points.to_vec(), genre, e.l, uv.to_vec(), D);
            if let (Some(face), false) = (face, plein) {
                face.n = [e.n[0], 0., e.n[1]];
            }
        };
        panneau(
            [k[1], m[1], m[2], k[2]],
            [[a, 0.], [a, 1.], [b, 1.], [b, 0.]],
            [[a, g], [a, g], [b, g], [b, g]],
        );
        panneau(
            [k[0], m[0], m[1], k[1]],
            [[0., 0.], [0., 1.], [g, 1.], [g, 0.]],
            [[a, 0.], [a, 0.], [a, g], [a, g]],
        );
        panneau(
            [k[2], m[2], m[3], k[3]],
            [[g, 0.], [g, 1.], [0., 1.], [0., 0.]],
            [[b, g], [b, g], [b, 0.], [b, 0.]],
        );
    }
    /// Souches de cheminée des toits de tuiles.
    fn souches(&mut self, alea: &mut Suite) {
        let im = self.im;
        if im.plat() || im.style == Style::Hangar {
            return;
        }
        let voulu = match im.style {
            Style::Rapport => 2. + (alea.tirer() * 3.).floor(),
            Style::Cabanon => (alea.tirer() * 2.).floor(),
            _ => 1. + (alea.tirer() * 2.).floor(),
        };
        let mut posees: Vec<P2> = Vec::new();
        let (mut k, mut poses) = (0., 0.);
        while k < voulu * 3. && poses < voulu {
            k += 1.;
            let (milieu, y, u): (P2, f64, P2);
            let contour: &[P2];
            match (&im.q, &im.cadre) {
                (Some(q), _) if im.toiture == Toiture::Croupes => {
                    let rang = (alea.tirer() * q.len() as f64).floor() as usize;
                    let (Some(&s), Some(e)) = (q.get(rang), im.aretes.get(rang)) else {
                        return;
                    };
                    let g = centre(q);
                    let l = hypot2(g[0] - s[0], g[1] - s[1]);
                    let l = if vrai(l) { l } else { 1. };
                    let retraite = min(0.9, l * 0.4);
                    milieu = [
                        s[0] + (g[0] - s[0]) / l * retraite,
                        s[1] + (g[1] - s[1]) / l * retraite,
                    ];
                    (y, u, contour) = (im.rive + im.montee, e.u, q);
                    if !dedans(q, milieu[0], milieu[1]) {
                        continue;
                    }
                }
                (_, Some(r)) => {
                    let a = r.a0 + 1. + (r.a1 - r.a0 - 2.) * alea.tirer();
                    let c0 = (alea.tirer() - 0.5) * 0.6;
                    milieu = [
                        r.faitage[0] * a + r.travers[0] * (r.milieu + c0),
                        r.faitage[1] * a + r.travers[1] * (r.milieu + c0),
                    ];
                    if r.a1 - r.a0 < 2.4 || !dedans(&im.p, milieu[0], milieu[1]) {
                        continue;
                    }
                    (y, u, contour) = (im.haut(milieu), r.faitage, &im.p);
                }
                _ => return,
            }
            let large = if im.style == Style::Rapport {
                0.8 + 0.7 * alea.tirer()
            } else {
                0.45 + 0.3 * alea.tirer()
            };
            // Deux souches ne se touchent pas, et aucune ne déborde du toit : leurs flancs partageraient un plan
            // entre elles ou avec un mur.
            if posees
                .iter()
                .any(|s| hypot2(s[0] - milieu[0], s[1] - milieu[1]) < 3.2)
            {
                continue;
            }
            let w = [-u[1], u[0]];
            let tient = [[-1., -1.], [1., -1.], [1., 1.], [-1., 1.]]
                .iter()
                .all(|[a, b]| {
                    let x = milieu[0] + u[0] * a * (large + 0.1) + w[0] * b * 0.38;
                    let z = milieu[1] + u[1] * a * (large + 0.1) + w[1] * b * 0.38;
                    dedans(contour, x, z)
                });
            if !tient {
                continue;
            }
            posees.push(milieu);
            let haut = y + 1. + 0.5 * alea.tirer();
            (self.faces).boite(
                self.porteur,
                milieu,
                u,
                [large, 0.28],
                [y - 0.45, haut],
                saillie::SOUCHE,
                anneau::DETAIL,
            );
            poses += 1.;
        }
    }
}

/// Objets que la coupe de 622 m ne laisse jamais voir : triangles en coordonnées monde, une fiche par objet.
pub(super) fn reperer(
    e: &Entree,
    faces: &mut Faces,
    fiches: &mut Vec<Fiche>,
) -> Result<(), String> {
    for o in e.reperes {
        let triangles = e
            .formes
            .lire(&o.forme)
            .ok_or_else(|| format!("Forme de repère absente {}", o.forme))?;
        let porteur = Porteur {
            indice: fiches.len(),
            lointain: false,
            cx: 0.,
            cz: 0.,
        };
        if porteur.indice >= 65536 {
            return Err("Trop de fiches pour un indice de 16 bits".into());
        }
        let [rx, ry, rz] = o.r;
        let (cx, sx, cy, sy, cz, sz) = (cos(rx), sin(rx), cos(ry), sin(ry), cos(rz), sin(rz));
        let axes = [
            [cz * cy, sz * cy, -sy],
            [cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx],
            [cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx],
        ];
        // Le sommet du moteur, en simple précision, reste en simple précision une fois mis à l'échelle.
        let monde = |s: P3| -> P3 {
            let q: P3 =
                std::array::from_fn(|j| f64::from((f64::from(s[j] as f32) * o.s[j]) as f32));
            std::array::from_fn(|j| {
                o.p[j] + axes[0][j] * q[0] + axes[1][j] * q[1] + axes[2][j] * q[2]
            })
        };
        let genre = if o.emission.is_some_and(vrai) {
            saillie::EMISSIF
        } else {
            saillie::REPERE
        };
        for t in triangles {
            let coins = [monde(t[0]), monde(t[1]), monde(t[2])];
            let uv = coins
                .map(|q| [0., max(-500., min(500., q[1] - o.p[1]))])
                .to_vec();
            let case = Case::Repere(
                ((coins[0][0] + coins[1][0] + coins[2][0]) / 1200.).floor() as i64,
                ((coins[0][2] + coins[1][2] + coins[2][2]) / 1200.).floor() as i64,
            );
            faces.poser(
                anneau::REPERES,
                porteur,
                coins.to_vec(),
                partie::SAILLIE,
                genre,
                0.,
                uv,
                Some(case),
            );
        }
        fiches.push(Fiche::repere(o, fiches.len()));
    }
    Ok(())
}
