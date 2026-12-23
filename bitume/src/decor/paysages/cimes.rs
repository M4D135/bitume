//! Gorge, pont, cascade et refuge de la Route-des-Cimes, traduits de `src/route-des-cimes-decor.js`.
use crate::circuit::{Echantillon, Ouvrage, Parcours, max, min};
use crate::decor::batiments;
use crate::decor::calcul::{Vecteur, inclinaison, lisse, maximum, minimum, moins};
use crate::decor::{Lointain, Lot, Objet, Outils, Proche, Solide};

const PONT: &str = "Pont de la Gorge";
const CASCADE: &str = "Cascade de la Gorge";
const LAC: &str = "Lac de l'Aiglière";
const REFUGE: &str = "Refuge de l’Aiglière";
const EAU_LAC: &str = "bitume-lieu-lac-organique";
const PIERRE: Vecteur = [0.49, 0.46, 0.40];
const VOUSSOIRS: usize = 44;
/// Le refuge est à gauche de la route, sur un socle qui déborde de 50 cm.
const RECUL_REFUGE: f64 = -43.;
const SOCLE_REFUGE: [f64; 2] = [16.5, 10.5];

/// Ce que la gorge et les corniches prennent du circuit.
#[derive(Clone, Copy, Debug)]
pub struct Plan<'a> {
    c: &'a Parcours,
    pont: &'a Ouvrage,
    centre: Echantillon,
}
/// Compte rendu de la pose.
#[derive(Clone, Debug, PartialEq)]
pub struct Pose {
    pub objets_pont: usize,
    /// Position du refuge, altitude de son sol et nombre d'objets.
    pub refuge: Option<(Vecteur, usize)>,
}

impl<'a> Plan<'a> {
    /// `None` hors de la Route-des-Cimes.
    pub fn nouveau(c: &'a Parcours) -> Option<Self> {
        if c.id != "route-des-cimes" {
            return None;
        }
        let pont = c.ponts.first()?;
        Some(Self {
            c,
            pont,
            centre: c.echantillon((pont.debut + pont.fin) / 2.),
        })
    }
    pub fn corniches(&self) -> impl Iterator<Item = &'a Ouvrage> {
        self.c.bords.iter().filter(|b| b.genre == "vide")
    }
    /// Altitude `h` du terrain creusée par la gorge, adoucie dans les Lacets et coupée le long des corniches.
    pub fn relief(&self, x: f64, z: f64, q: Proche, h: f64) -> f64 {
        let (c, f, m) = (self.c, &self.centre, self.c.maths);
        let (dx, dz) = (x - f.x, z - f.z);
        let (co, si) = (m.cos(f.cap), m.sin(f.cap));
        let along = dx * co + dz * si;
        let across = -dx * si + dz * co;
        let s = q.i.map_or(-1., |i| i as f64 * c.pas);
        // La gorge passe sous le tablier ; les autres branches gardent leur terrain.
        let voisin = s >= self.pont.debut - 50. && s <= self.pont.fin + 50.;
        let protection = if voisin || q.i.is_none() {
            1.
        } else {
            lisse(25., 65., q.d)
        };
        let lit = (along - 5. * m.sin(across / 73.)).abs();
        let poids =
            (1. - lisse(25., 88., lit)) * (1. - lisse(190., 420., across.abs())) * protection;
        let fond = f.y - 55. - across * 0.025;
        let mut h = h + (min(h, fond) - h) * poids;
        // Versant continu entre les branches empilées des Lacets.
        let lacets = x > 1130. && x < 1640. && z > -2390. && z < -2115.;
        if lacets && (q.i.is_none() || q.d > 13.) {
            let wx = lisse(1130., 1210., x) * (1. - lisse(1555., 1640., x));
            let wz = lisse(-2390., -2345., z) * (1. - lisse(-2155., -2115., z));
            let route = if q.i.is_none() {
                1.
            } else {
                lisse(13., 28., q.d)
            };
            let wl = wx * wz * route;
            if wl > 0. {
                const RACCORD: f64 = 8.;
                let recul = -(z + 2142.5);
                let t = max(0., min(1., (recul + RACCORD) / (2. * RACCORD)));
                let rampe = RACCORD * t * t + max(0., recul - RACCORD);
                let versant = 179.5
                    + rampe * 0.275
                    + (x - 1350.) * 0.012
                    + 1.9 * m.sin(x / 31.) * m.cos(z / 27.);
                h += (versant - h) * wl * 0.88;
            }
        }
        if let Some(i) = q.i {
            for v in self.corniches() {
                if s < v.debut || s > v.fin {
                    continue;
                }
                let a = c.cap.lire(i);
                let lateral = -(x - c.x.lire(i)) * m.sin(a) + (z - c.z.lire(i)) * m.cos(a);
                let dehors = lateral * if v.cote == "G" { -1. } else { 1. };
                let bord = lisse(0., 65., min(s - v.debut, v.fin - s));
                h -= 58. * lisse(10., 62., dehors) * bord;
            }
        }
        h
    }
    /// L'accotement s'interrompt sur le pont.
    pub fn couper_accotement(&self, s: f64, genre: &str) -> bool {
        matches!(genre, "herbe" | "jupe")
            && s > self.pont.debut + self.c.pas
            && s < self.pont.fin - self.c.pas
    }

    /// `procedurales` : le pont et le socle du refuge prennent la pierre patinée.
    pub fn poser(&self, outils: &mut Outils, procedurales: bool) -> Pose {
        let pierre = if procedurales { 23. } else { 9. };
        let objets_pont = self.poser_pont(outils, pierre);
        self.poser_cascade(outils);
        let refuge = (self.c.lieux.get(4))
            .map(|l| self.c.echantillon(l.debut + 120.))
            .map(|f| {
                let sols = self.sols_refuge(outils, &f);
                self.poser_lac(outils, &f);
                self.poser_refuge(outils, &f, pierre, sols)
            });
        Pose {
            objets_pont,
            refuge,
        }
    }

    fn poser_pont(&self, outils: &mut Outils, pierre: f64) -> usize {
        let (c, m) = (self.c, self.c.maths);
        let portee = self.pont.fin - self.pont.debut;
        let n = VOUSSOIRS as f64;
        let point = |s: f64, d: f64, dy: f64| {
            let f = c.echantillon(s);
            [
                f.x - m.sin(f.cap) * d,
                f.y - m.sin(f.devers) * d + dy,
                f.z + m.cos(f.cap) * d,
            ]
        };
        let arche = |t: f64| {
            let u = 2. * t - 1.;
            let dy = -45. + 40. * max(0., 1. - u * u).sqrt();
            point(self.pont.debut + t * portee, 0., dy)
        };
        let marquer = |o: Objet, genre: &'static str| Objet {
            lieu_cimes: Some(PONT),
            partie: Some(genre),
            ..o.solide(genre)
        };
        let poutre = |a: Vecteur, b: Vecteur, [epaisseur, largeur]: [f64; 2], genre, teinte| {
            let u = moins(b, a);
            let o = Objet::neuf(
                "bevel",
                std::array::from_fn(|k| (a[k] + b[k]) / 2.),
                [m.norme(u) + 0.035, epaisseur, largeur],
                inclinaison(m, u),
                pierre,
                teinte,
            );
            marquer(o, genre)
        };
        // Voussoirs réguliers, nuances à graine stable ; la voûte garde un vrai vide.
        let mut objets = Vec::new();
        for i in 0..VOUSSOIRS {
            let i = i as f64;
            let (a, b, t) = (arche(i / n), arche((i + 1.) / n), (i + 0.5) / n);
            let graine = f64::from(c.graine.unwrap_or(0));
            let nuance = 0.94 + 0.10 * m.sin(i * 2.137 + graine);
            let teinte = PIERRE.map(|v| v * nuance);
            objets.push(poutre(a, b, [3.6, 14.7], "arche-cimes", teinte));
            let f = c.echantillon(self.pont.debut + t * portee);
            let fond = (a[1] + b[1]) / 2. + 1.8;
            let haut = f.y - 0.4;
            let hauteur = haut - fond;
            if hauteur > 0.15 {
                let o = Objet::neuf(
                    "bevel",
                    [f.x, (haut + fond) / 2., f.z],
                    [portee / n + 0.03, hauteur, 14.55],
                    [0., -f.cap, 0.],
                    pierre,
                    PIERRE.map(|v| v * (nuance - 0.04)),
                );
                objets.push(marquer(o, "tympan-cimes"));
            }
            // Corniche fine au bord du tablier.
            for cote in [-1., 1.] {
                let bord = |i: f64| point(self.pont.debut + i / n * portee, cote * 7.25, -0.32);
                objets.push(poutre(
                    bord(i),
                    bord(i + 1.),
                    [0.54, 0.34],
                    "rive-pont-cimes",
                    [0.63, 0.60, 0.53],
                ));
            }
        }
        let nombre = objets.len();
        (outils.ajouter)(Lot::repris(
            objets,
            usize::MAX,
            self.centre.x,
            self.centre.z,
        ));
        nombre
    }

    fn poser_cascade(&self, outils: &mut Outils) {
        let (f, m) = (&self.centre, self.c.maths);
        let (co, si) = (m.cos(f.cap), m.sin(f.cap));
        let x = f.x - si * 42. + co * 22.;
        let z = f.z + co * 42. + si * 22.;
        let (haut, bas) = (f.y - 4., f.y - 54.);
        let bassin = |d: f64, h: f64| [x - si * d, bas + h, z + co * d];
        let objets = vec![
            Objet::neuf(
                "bitume-lieu-cascade",
                [x, (haut + bas) / 2., z],
                [6.8, haut - bas, 3.2],
                [0.14, -f.cap + 0.15, 0.],
                12.,
                [0.78, 0.90, 0.96],
            )
            .emission(0.22),
            Objet::neuf(
                EAU_LAC,
                bassin(3., 0.6),
                [25., 0.8, 19.],
                [0., -f.cap + 0.35, 0.],
                12.,
                [0.10, 0.34, 0.44],
            ),
            Objet::neuf(
                EAU_LAC,
                bassin(1.5, 1.),
                [9.5, 1.1, 7.2],
                [0., -f.cap - 0.4, 0.],
                3.,
                [0.90, 0.95, 0.98],
            )
            .emission(0.15),
        ];
        (outils.ajouter)(Lot::repris(situer(objets, CASCADE), 2, x, z));
    }

    /// Miroir d'eau bordé de dix blocs de calcaire.
    fn poser_lac(&self, outils: &mut Outils, f: &Echantillon) {
        let m = self.c.maths;
        let x = f.x - m.sin(f.cap) * -118.;
        let z = f.z + m.cos(f.cap) * -118.;
        let y = outils.terrain.sol(x, z) + 0.25;
        let mut objets = vec![Objet::neuf(
            EAU_LAC,
            [x, y, z],
            [78., 0.6, 56.],
            [0., -f.cap + 0.3, 0.],
            12.,
            [0.07, 0.24, 0.34],
        )];
        for rang in 0..10 {
            let k = f64::from(rang);
            let a = k * std::f64::consts::PI / 5. + m.sin(k * 2.9) * 0.28;
            let r = 0.84 + m.sin(k * 3.7) * 0.18;
            let (tiers, moitie) = (f64::from(rang % 3), f64::from(rang % 2));
            objets.push(Objet::neuf(
                "bitume-lieu-rocher-alpin",
                [x + m.cos(a) * 36. * r, y + 0.7, z + m.sin(a) * 25. * r],
                [4.2 + tiers * 1.4, 2.1 + moitie, 3.6 + tiers],
                [m.sin(k) * 0.12, a + k * 0.6, m.cos(k) * 0.09],
                23.25,
                [0.46, 0.45, 0.42],
            ));
        }
        (outils.ajouter)(Lot::repris(situer(objets, LAC), 1, x, z));
    }

    /// Altitude du sol aux quatre coins du socle du refuge.
    fn sols_refuge(&self, outils: &Outils, f: &Echantillon) -> [f64; 4] {
        let m = self.c.maths;
        let (co, si) = (m.cos(f.cap), m.sin(f.cap));
        let (x, z) = (f.x - si * RECUL_REFUGE, f.z + co * RECUL_REFUGE);
        let [long, large] = SOCLE_REFUGE;
        [(-1., -1.), (-1., 1.), (1., -1.), (1., 1.)].map(|(u, v)| {
            let (dx, dz) = (u * long / 2., v * large / 2.);
            (outils.terrain).sol(x + co * dx - si * dz, z + si * dx + co * dz)
        })
    }
    fn poser_refuge(
        &self,
        outils: &mut Outils,
        f: &Echantillon,
        pierre: f64,
        sols: [f64; 4],
    ) -> (Vecteur, usize) {
        const ENDUIT: Vecteur = [0.62, 0.59, 0.50];
        let m = self.c.maths;
        let (co, si) = (m.cos(f.cap), m.sin(f.cap));
        let (x, z) = (f.x - si * RECUL_REFUGE, f.z + co * RECUL_REFUGE);
        let (l, w, h) = (15.5, 9.5, 5.2);
        let [long, large] = SOCLE_REFUGE;
        let (sol, bas) = (maximum(&sols), minimum(&sols));
        let socle = 1.8 + (sol - bas);
        let plan = batiments::Maison {
            site: batiments::Site {
                x,
                z,
                sol,
                a: f.cap,
                graine: self.c.graine.unwrap_or(0),
            },
            l,
            w,
            h,
            theme: "montagne",
            bas: Some(bas - 1.4),
            enduit: Some(ENDUIT),
            cabane: false,
            baikal: None,
        };
        let options = batiments::Options {
            detail: !outils.leger,
            neige: outils.neige,
            patine: false,
        };
        let maison = batiments::maison(m, &plan, &options);
        let point =
            |dx: f64, dy: f64, dz: f64| [x + co * dx - si * dz, sol + dy, z + si * dx + co * dz];
        let droit = [0., -f.cap, 0.];
        let mur = |p, s| {
            (
                Objet::neuf("bevel", p, s, droit, 13.2, ENDUIT),
                "mur-refuge",
            )
        };
        let mut enveloppe = vec![(
            Objet::neuf(
                "bevel",
                point(0., 0.15 - socle / 2., 0.),
                [long, socle, large],
                droit,
                pierre,
                PIERRE,
            ),
            "socle-refuge",
        )];
        for cote in [-1., 1.] {
            enveloppe.push(mur(point(0., h / 2., cote * (w / 2. - 0.17)), [l, h, 0.34]));
            enveloppe.push(mur(point(cote * (l / 2. - 0.17), h / 2., 0.), [0.34, h, w]));
            let toiture = Objet::neuf(
                "box",
                point(0., h + w * 0.14, cote * w * 0.25),
                [l + 0.65, 0.22, w * 0.6],
                [cote * 0.5, -f.cap, 0.],
                1.,
                if outils.neige {
                    [0.87, 0.90, 0.93]
                } else {
                    [0.27, 0.22, 0.18]
                },
            );
            enveloppe.push((toiture, "toiture-refuge"));
        }
        // L'enveloppe passe devant la maison dans les deux listes.
        let devant = enveloppe.len();
        let mut objets: Vec<_> = enveloppe
            .into_iter()
            .map(|(o, partie)| Objet {
                partie: Some(partie),
                solide: Some(Solide::obstacle("refuge-cimes")),
                ..o
            })
            .collect();
        objets.extend(maison.objets);
        let decaler = |l| match l {
            Lointain::Meme(k) => Lointain::Meme(k + devant),
            propre => propre,
        };
        let loin = (0..devant)
            .map(Lointain::Meme)
            .chain(maison.loin.into_iter().map(decaler))
            .collect();
        let nombre = objets.len();
        (outils.ajouter)(Lot {
            objets: situer(objets, REFUGE),
            loin,
            x,
            z,
        });
        ([x, sol, z], nombre)
    }
}
fn situer(mut objets: Vec<Objet>, lieu: &'static str) -> Vec<Objet> {
    for o in &mut objets {
        o.lieu_cimes = Some(lieu);
    }
    objets
}
