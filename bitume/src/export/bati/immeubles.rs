//! Bâti de Marseille pour Metal et Direct3D 11 (`natif/macos/bati.cjs`), à partir des emprises BD TOPO® du Web.
//!
//! Chaque immeuble reçoit des murs à coordonnées de façade, un toit à croupes, à deux pans ou plat à acrotère, et
//! le premier rang sur rue ses saillies. Format, disposition des travées et constantes : `natif/macos/DECOR.md`.
mod archive;
mod faces;
mod geometrie;
mod pans;
mod plans;
#[cfg(test)]
mod tests;
mod tirages;
mod volumes;

use super::formes::Formes;
use super::releve::{Fiche, Reference, Style};
use super::ville::Arbre;
use crate::circuit::{Parcours, max, min};
use crate::decor::Objet;
use crate::decor::marseille::{batiments, trianguler};
use crate::decor::noyau::Index;
use ferro::fmath::{
    hypot2,
    v8::{cos, sin},
};
use geometrie::{Cadre, surface};
use pans::Pan;
use std::collections::{HashMap, HashSet};
use tirages::{Suite, hacher};

type P2 = [f64; 2];
type P3 = [f64; 3];

/// Tuiles canal : 17° au plus, montée bornée à 22 % de la hauteur.
const PENTE: f64 = 0.30;
const MONTEE_MAX: f64 = 0.22;
/// Épaisseur de l'acrotère des toits plats.
const ACROTERE: f64 = 0.28;
/// Bande pleine sous l'égout, sans baie.
const COURONNEMENT: f64 = 0.45;
/// Trumeau d'angle avant la première travée, 22 % du mur s'il fait moins de 4,1 m.
const MARGE: f64 = 0.9;
/// Distance à l'axe sous laquelle un immeuble reçoit ses saillies.
const PREMIER_RANG: f64 = 45.;
/// Au-delà, la rive d'en face suit l'anneau à longue portée.
const LOINTAIN: f64 = 150.;
/// Retrait du haut d'un rempart, par mètre de haut et au plus.
const FRUIT: f64 = 0.10;
const FRUIT_MAX: f64 = 1.7;
/// Épaisseur du parapet, chemin de ronde sous sa crête.
const PARAPET: f64 = 0.8;
const CHEMIN: f64 = 1.15;

/// Appareil d'un ouvrage du Vieux-Port, à la place de ses baies.
mod appareil {
    pub const FORT: u32 = 0;
    pub const CLOCHER: u32 = 1;
    pub const RAYURES: u32 = 2;
    pub const RESILLE: u32 = 3;
    pub const LISSE: u32 = 4;
}

/// Ce que le script de décor confie au bâti.
pub struct Entree<'a> {
    pub c: &'a Parcours,
    /// Objets du décor que la coupe des lots ne laisse jamais voir.
    pub reperes: &'a [&'a Objet],
    pub formes: &'a Formes,
    pub arbres: &'a [Arbre],
    /// Ouvrages du tour du Vieux-Port.
    pub complement: &'a [Fiche],
    /// Terrain réellement dessiné sous un point.
    pub terrain: &'a dyn Fn(f64, f64) -> Option<f64>,
}
/// Portes et garages posés sur le sol devant eux.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct PortesPosees {
    pub portes: usize,
    pub garages: usize,
    pub sans: usize,
    pub decalees: usize,
    pub arriere: usize,
    pub vitrines_retirees: usize,
}
/// Comptes que le script de décor écrit au journal.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Stats {
    pub immeubles: usize,
    /// Emprises retirées de la réserve des stands.
    pub exclus: usize,
    pub sans_retrait: usize,
    pub mitoyennes: usize,
    pub meme_sens: usize,
    /// Toits à croupes, à deux pans et plats.
    pub toitures: [usize; 3],
    pub premier_rang: usize,
    /// Triangles des volumes, du détail et de l'anneau lointain.
    pub triangles: [usize; 3],
    pub pignons_perces: usize,
    pub entrees: PortesPosees,
    pub sommets: usize,
    pub lots: usize,
    pub arbres: usize,
    pub brut: usize,
}
impl Stats {
    pub fn journal(&self, id: &str, reperes: usize, octets: usize) -> String {
        let (e, t) = (&self.entrees, &self.triangles);
        format!(
            "{{\"id\":\"{id}.bati\",\"immeubles\":{},\"stands\":{},\"reperes\":{reperes},\"sommets\":{},\
             \"volumes\":{},\"detail\":{},\"lointain\":{},\"lots\":{},\"pignonsPerces\":{},\
             \"entrees\":{{\"portes\":{},\"garages\":{},\"sans\":{},\"decalees\":{},\"arriere\":{},\
             \"vitrinesRetirees\":{}}},\"arbres\":{},\"premierRang\":{},\
             \"toitures\":{{\"A\":{},\"B\":{},\"C\":{}}},\"mitoyennes\":{},\"emprisesEnDouble\":{},\
             \"toitsPlatsSansAcrotere\":{},\"brut\":{},\"octets\":{octets}}}",
            self.immeubles,
            self.exclus,
            self.sommets,
            t[0],
            t[1],
            t[2],
            self.lots,
            self.pignons_perces,
            e.portes,
            e.garages,
            e.sans,
            e.decalees,
            e.arriere,
            e.vitrines_retirees,
            self.arbres,
            self.premier_rang,
            self.toitures[0],
            self.toitures[1],
            self.toitures[2],
            self.mitoyennes,
            self.meme_sens,
            self.sans_retrait,
            self.brut
        )
    }
}
/// Contenu de l'archive avant compression, et ses comptes.
pub struct Bati {
    pub brut: Vec<u8>,
    pub stats: Stats,
}

/// Mur voisin qui recouvre une arête entre deux abscisses.
#[derive(Clone, Copy, Debug)]
struct Voisin {
    t0: f64,
    t1: f64,
    im: usize,
}
#[derive(Clone, Debug)]
struct Arete {
    a: P2,
    b: P2,
    l: f64,
    u: P2,
    /// Vers l'extérieur.
    n: P2,
    voisins: Vec<Voisin>,
    rue: bool,
    /// Bord d'un relevé, sans mur.
    vide: bool,
    libre: bool,
    couvert: f64,
    pans: Vec<Pan>,
    sans_porte: bool,
    /// Abscisse et code de vis-à-vis de chaque colonne dessinée.
    vis: Vec<(f64, u32)>,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Toiture {
    /// Tuiles, avant le choix entre croupes et deux pans.
    Tuiles,
    /// Croupes sur tout le pourtour.
    Croupes,
    /// Deux pans à pignons.
    DeuxPans,
    Plat,
}
struct Immeuble {
    f: Fiche,
    p: Vec<P2>,
    tri: Vec<[usize; 3]>,
    graine: u32,
    aire: f64,
    indice: usize,
    aretes: Vec<Arete>,
    premier: bool,
    ouvrage: bool,
    // Assise.
    lointain: bool,
    /// Volume porté, au-dessus du sol.
    porte: bool,
    base: f64,
    sol: f64,
    h: f64,
    denivele: f64,
    // Style.
    alea: Suite,
    mitoyen: f64,
    style: Style,
    secteur: u32,
    toiture: Toiture,
    moderne: bool,
    commerce: bool,
    balcons: bool,
    enduit: P3,
    tuile: P3,
    volet: P3,
    store: P3,
    mecanique: bool,
    etage0: f64,
    rdc0: f64,
    travee: f64,
    baie: u32,
    // Toiture. Une cote que l'original laisse indéfinie vaut NaN.
    rive: f64,
    crete: f64,
    egout: f64,
    montee: f64,
    dessus: f64,
    recul: f64,
    pente: f64,
    /// Crête rentrée d'un rempart ; sans fruit, l'emprise elle-même.
    fruit: Option<Vec<P2>>,
    tri_fruit: Option<Vec<[usize; 3]>>,
    /// Anneau intérieur : acrotère, parapet ou terrasson.
    q: Option<Vec<P2>>,
    tri_q: Vec<[usize; 3]>,
    cadre: Option<Cadre>,
    // Niveaux.
    niveaux: f64,
    rdc: f64,
    etage: f64,
    // Portes.
    entree: u32,
    garages: bool,
    arriere: bool,
    cx: f64,
    cz: f64,
}
/// Vérité d'un nombre : ni zéro ni NaN.
fn vrai(x: f64) -> bool {
    x != 0. && !x.is_nan()
}
impl Immeuble {
    /// Écart d'un point au faîtage d'un toit à deux pans.
    fn coupe(&self, r: &Cadre, p: P2) -> f64 {
        p[0] * r.travers[0] + p[1] * r.travers[1] - r.milieu
    }
    fn deux_pans(&self) -> Option<&Cadre> {
        self.cadre
            .as_ref()
            .filter(|_| self.toiture == Toiture::DeuxPans)
    }
    /// Hauteur du mur à la verticale d'un point du contour.
    fn haut(&self, p: P2) -> f64 {
        match self.deux_pans() {
            Some(r) => self.rive + self.pente * max(0., r.demi - self.coupe(r, p).abs()),
            None => self.rive,
        }
    }
    /// Part d'un segment où il passe sous le faîtage.
    fn pli(&self, a: P2, b: P2) -> Option<f64> {
        let r = self.deux_pans()?;
        let (ca, cb) = (self.coupe(r, a), self.coupe(r, b));
        (ca * cb < 0.).then(|| ca / (ca - cb))
    }
    fn plat(&self) -> bool {
        self.toiture == Toiture::Plat
    }
}

struct Chantier<'a> {
    e: &'a Entree<'a>,
    axe: Index,
    stats: Stats,
}
impl Chantier<'_> {
    fn terrain(&self, x: f64, z: f64) -> Option<f64> {
        (self.e.terrain)(x, z)
    }
    /// Réserve des stands : rien ne s'y bâtit.
    fn dans_reserve(&self, x: f64, z: f64, rayon: f64) -> bool {
        let c = self.e.c;
        let Some(s) = &c.stands else {
            return false;
        };
        let Some(i) = self.axe.interroger(x, z, s.d_fond.abs() + rayon + 40.).i else {
            return false;
        };
        let (dx, dz) = (x - c.x[i], z - c.z[i]);
        let (co, si) = (cos(c.cap[i]), sin(c.cap[i]));
        c.emprise_stands(
            i as f64 * c.pas + dx * co + dz * si,
            -dx * si + dz * co,
            rayon,
        )
    }
    /// Pied d'un immeuble. La BD TOPO donne la médiane du terrain sous l'emprise : sur une pente, la façade vue de
    /// la piste flotterait. Le rez-de-chaussée se cale sur le terrain dessiné à 50 cm devant les murs tournés vers
    /// la piste, sur rue d'abord. Le faîte garde l'altitude relevée.
    fn asseoir(&self, im: &mut Immeuble) {
        let (f, c) = (&im.f, self.e.c);
        let releve = f.sol.map(|x| x / 100.);
        let mut points: Vec<(f64, f64)> = Vec::new();
        let mut bas = releve[0];
        let axe = self.axe.interroger(f.x / 100., f.z / 100., 700.).i;
        let vers = axe.map_or([0., 0.], |i| [c.x[i] - f.x / 100., c.z[i] - f.z / 100.]);
        let l = hypot2(vers[0], vers[1]);
        let l = if vrai(l) { l } else { 1. };
        // Distance réelle : la piste est ouverte, et ce qui se trouve derrière le départ n'a qu'un petit écart
        // latéral à l'abscisse 0.
        im.lointain = f.genre.is_some() && (axe.is_none() || l > LOINTAIN);
        for e in &im.aretes {
            if e.l < 0.6 {
                continue;
            }
            let face = (e.n[0] * vers[0] + e.n[1] * vers[1]) / l;
            let poids = if e.rue {
                4.
            } else if !f.rue.is_empty() {
                0.
            } else {
                max(0., face - 0.25)
            };
            let n = max(2., (e.l / 1.5).ceil());
            let mut k = 0.;
            while k < n {
                let t = (k + 0.5) / n * e.l;
                k += 1.;
                let Some(y) = self.terrain(
                    e.a[0] + e.u[0] * t + 0.5 * e.n[0],
                    e.a[1] + e.u[1] * t + 0.5 * e.n[1],
                ) else {
                    continue;
                };
                bas = min(bas, y);
                if poids > 0. {
                    points.push((y, poids * e.l / n));
                }
            }
        }
        points.sort_by(|p, q| p.0.partial_cmp(&q.0).unwrap_or(std::cmp::Ordering::Equal));
        let total = points.iter().fold(0., |s, p| s + p.1);
        let quantile = |q: f64| {
            let mut s = 0.;
            for p in &points {
                s += p.1;
                if s >= q * total {
                    return p.0;
                }
            }
            releve[1]
        };
        let sommet = releve[1] + f.hauteur / 100.;
        if let Some(y1) = f.y1 {
            // Ouvrage : pied et crête en altitude. Un volume porté (tambour, porte-à-faux) part au-dessus du sol le
            // plus haut de son emprise.
            let y0 = f.y0.unwrap_or(f64::NAN);
            im.porte = y0 > f.sol[2];
            im.base = if im.porte {
                y0 / 100.
            } else {
                min(y0 / 100., bas - 0.6)
            };
            im.sol = if im.porte {
                im.base
            } else {
                let median = if total > 0. { quantile(0.5) } else { releve[1] };
                min(y1 / 100. - 1.6, max(releve[0], median))
            };
            im.h = y1 / 100. - im.sol;
            im.denivele = 0.;
            return;
        }
        im.sol = if total > 0. { quantile(0.5) } else { releve[1] };
        im.denivele = if total > 0. {
            quantile(0.95) - quantile(0.05)
        } else {
            0.
        };
        im.h = max(min(3., f.hauteur / 100.), sommet - im.sol);
        im.base = bas - 0.6;
    }
    /// Un immeuble par emprise bâtissable, assis sur son terrain.
    fn relever(&mut self) -> Result<Vec<Immeuble>, String> {
        let emprises = batiments().ok_or("Emprises du bâti de Marseille absentes")?;
        let complement = self.e.complement;
        let remplaces: HashSet<u32> = complement
            .iter()
            .filter_map(|f| f.remplace)
            .filter(|&r| r != 0)
            .collect();
        let fiches = emprises
            .iter()
            .map(Fiche::from)
            .chain(complement.iter().cloned());
        let mut immeubles: Vec<Immeuble> = Vec::new();
        for f in fiches {
            // La base tient deux corps du fort Ganteaume pour des bâtiments ordinaires.
            if matches!(f.reference, Reference::Numero(n) if remplaces.contains(&n)) {
                continue;
            }
            let p: Vec<P2> = (f.sommets.iter())
                .map(|s| [(f.x + s[0]) / 100., (f.z + s[1]) / 100.])
                .collect();
            // Réserve des stands : ne retirer que les emprises qui y entrent vraiment.
            let mut reserve = self.dans_reserve(f.x / 100., f.z / 100., 0.5);
            for i in 0..p.len() {
                if reserve {
                    break;
                }
                let (a, b) = (p[i], p[(i + 1) % p.len()]);
                let n = max(1., (hypot2(b[0] - a[0], b[1] - a[1]) / 2.).ceil());
                let mut k = 0.;
                while k < n && !reserve {
                    reserve = self.dans_reserve(
                        a[0] + (b[0] - a[0]) * k / n,
                        a[1] + (b[1] - a[1]) * k / n,
                        0.5,
                    );
                    k += 1.;
                }
            }
            if reserve {
                self.stats.exclus += 1;
                continue;
            }
            let Some(tri) = trianguler(&p) else {
                continue;
            };
            let aretes = (0..p.len())
                .map(|i| {
                    let (a, b) = (p[i], p[(i + 1) % p.len()]);
                    let l = hypot2(b[0] - a[0], b[1] - a[1]);
                    Arete {
                        a,
                        b,
                        l,
                        u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
                        n: [(b[1] - a[1]) / l, -(b[0] - a[0]) / l],
                        voisins: Vec::new(),
                        rue: f.rue.contains(&i),
                        vide: f.vide.as_ref().is_some_and(|v| v.contains(&i)),
                        libre: false,
                        couvert: 0.,
                        pans: Vec::new(),
                        sans_porte: false,
                        vis: Vec::new(),
                    }
                })
                .collect();
            let graine = hacher(&f.reference);
            let mut im = Immeuble {
                graine,
                aire: surface(&p),
                indice: immeubles.len(),
                aretes,
                premier: f.genre.is_none() && (!f.rue.is_empty() || f.d.abs() < PREMIER_RANG),
                ouvrage: f.genre == Some(Style::Rempart),
                lointain: false,
                porte: false,
                base: f64::NAN,
                sol: f64::NAN,
                h: f64::NAN,
                denivele: f64::NAN,
                alea: Suite::nouvelle(graine),
                mitoyen: f64::NAN,
                style: Style::Rapport,
                secteur: 0,
                toiture: Toiture::Tuiles,
                moderne: false,
                commerce: false,
                balcons: false,
                enduit: [0.; 3],
                tuile: [0.; 3],
                volet: [0.; 3],
                store: [0.; 3],
                mecanique: false,
                etage0: f64::NAN,
                rdc0: f64::NAN,
                travee: f64::NAN,
                baie: 0,
                rive: f64::NAN,
                crete: f64::NAN,
                egout: f64::NAN,
                montee: f64::NAN,
                dessus: f64::NAN,
                recul: f64::NAN,
                pente: f64::NAN,
                fruit: None,
                tri_fruit: None,
                q: None,
                tri_q: Vec::new(),
                cadre: None,
                niveaux: 0.,
                rdc: f64::NAN,
                etage: f64::NAN,
                entree: 0,
                garages: true,
                arriere: false,
                cx: f.x / 100.,
                cz: f.z / 100.,
                f,
                p,
                tri,
            };
            self.asseoir(&mut im);
            immeubles.push(im);
        }
        if immeubles.len() >= 65536 {
            return Err("Trop d’immeubles pour un indice de 16 bits".into());
        }
        Ok(immeubles)
    }
    /// Arêtes opposées à moins de 15 cm (30 sur l'autre rive) : leurs murs se recouvrent. Chacun ne garde que ce que
    /// le voisin ne cache pas, sans face commune ni trou.
    fn accoler(&mut self, immeubles: &mut [Immeuble]) {
        const PAS: f64 = 12.;
        let cases = |e: &Arete| {
            let case = |v: f64| (v / PAS).floor() as i64;
            let (x0, x1) = (
                case(min(e.a[0], e.b[0]) - 0.3),
                case(max(e.a[0], e.b[0]) + 0.3),
            );
            let (z0, z1) = (
                case(min(e.a[1], e.b[1]) - 0.3),
                case(max(e.a[1], e.b[1]) + 0.3),
            );
            (x0..=x1).flat_map(move |x| (z0..=z1).map(move |z| (x, z)))
        };
        let mut grille: HashMap<(i64, i64), Vec<(usize, usize)>> = HashMap::new();
        for (i, im) in immeubles.iter().enumerate() {
            for (j, e) in im.aretes.iter().enumerate() {
                for k in cases(e) {
                    grille.entry(k).or_default().push((i, j));
                }
            }
        }
        for i in 0..immeubles.len() {
            for j in 0..immeubles[i].aretes.len() {
                let (im, e) = (&immeubles[i], &immeubles[i].aretes[j]);
                let mut vus = HashSet::new();
                let mut voisins = Vec::new();
                for k in cases(e) {
                    for &(oi, oj) in &grille[&k] {
                        if oi == i || !vus.insert((oi, oj)) {
                            continue;
                        }
                        let (autre, o) = (&immeubles[oi], &immeubles[oi].aretes[oj]);
                        let sens = e.u[0] * o.u[0] + e.u[1] * o.u[1];
                        if sens.abs() < 0.99 {
                            continue;
                        }
                        let ta = (o.a[0] - e.a[0]) * e.u[0] + (o.a[1] - e.a[1]) * e.u[1];
                        let tb = (o.b[0] - e.a[0]) * e.u[0] + (o.b[1] - e.a[1]) * e.u[1];
                        let (t0, t1) = (max(0., min(ta, tb)), min(e.l, max(ta, tb)));
                        if t1 - t0 < 0.03 {
                            continue;
                        }
                        let ecart = |t: f64| {
                            let k = (t - ta) / (tb - ta);
                            let (x, z) = (
                                o.a[0] + (o.b[0] - o.a[0]) * k,
                                o.a[1] + (o.b[1] - o.a[1]) * k,
                            );
                            ((x - e.a[0]) * e.n[0] + (z - e.a[1]) * e.n[1]).abs()
                        };
                        // Les emprises de la rive d'en face sont simplifiées à 35 cm près.
                        let jeu = if im.f.genre.is_some() && autre.f.genre.is_some() {
                            0.30
                        } else {
                            0.15
                        };
                        if ecart(t0) > jeu || ecart(t1) > jeu {
                            continue;
                        }
                        // Deux emprises qui se chevauchent posent leurs murs dans le même plan et le même sens : le
                        // second venu ne dessine que ce que le premier ne montre pas.
                        if sens > 0. {
                            if autre.indice < im.indice && !o.vide {
                                voisins.push(Voisin { t0, t1, im: oi });
                                self.stats.meme_sens += 1;
                            }
                            continue;
                        }
                        voisins.push(Voisin { t0, t1, im: oi });
                        self.stats.mitoyennes += 1;
                    }
                }
                let e = &mut immeubles[i].aretes[j];
                e.libre = voisins.is_empty();
                e.couvert = voisins.iter().fold(0., |s, v| s + v.t1 - v.t0);
                e.voisins = voisins;
            }
        }
    }
}

/// Bâtit l'archive du bâti de Marseille le long du circuit.
pub fn construire(e: &Entree) -> Result<Bati, String> {
    let mut ch = Chantier {
        e,
        axe: Index::nouveau(e.c),
        stats: Stats::default(),
    };
    let mut immeubles = ch.relever()?;
    ch.accoler(&mut immeubles);
    for im in &mut immeubles {
        plans::styler(im);
    }
    for im in &mut immeubles {
        plans::couvrir(im, &mut ch.stats)?;
    }
    for im in &mut immeubles {
        plans::etager(im);
    }
    for i in 0..immeubles.len() {
        for j in 0..immeubles[i].aretes.len() {
            let pans = pans::decouper(&immeubles, i, j);
            immeubles[i].aretes[j].pans = pans;
        }
    }
    for im in &mut immeubles {
        pans::poser_portes(im, e.terrain, &mut ch.stats.entrees);
    }
    let mut faces = faces::Faces::default();
    volumes::elever(&mut immeubles, &mut faces, &mut ch.stats);
    let mut fiches: Vec<archive::Fiche> = immeubles.iter().map(archive::Fiche::immeuble).collect();
    volumes::reperer(e, &mut faces, &mut fiches)?;
    ch.stats.triangles = faces.triangles;
    let brut = archive::ecrire(&faces, &fiches, e.arbres, &mut ch.stats)?;
    Ok(Bati {
        brut,
        stats: ch.stats,
    })
}
