//! Rive du Baïkal : lac, promontoire, bois et hameau, traduits de `src/baikal.js`. La piste garde son tracé.
use crate::circuit::{Maths, Parcours, max, min};
use crate::decor::calcul::{PI, Vecteur, entier32, fraction, lisse, maximum, minimum};
use crate::decor::{Interroger, Objet, Terrain};

/// Place du lac autour d'un circuit. `axe` pointe vers le large.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Plan {
    pub centre: [f64; 2],
    pub axe: [f64; 2],
    pub tangente: [f64; 2],
    pub depart: f64,
    pub niveau_eau: f64,
    pub graine: u32,
    pub cap: f64,
    pub baie: f64,
    maths: Maths,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Maison {
    pub x: f64,
    pub z: f64,
    pub a: f64,
    pub l: f64,
    pub w: f64,
    pub bas: f64,
    pub sol: f64,
    pub s: f64,
    pub variante: usize,
}

fn cloche(m: Maths, x: f64, centre: f64, rayon: f64) -> f64 {
    m.exp(-m.puissance((x - centre) / rayon, 2.))
}
fn hache(x: f64, z: f64, graine: u32) -> f64 {
    let case = |v: f64| entier32((v * 8.).floor());
    let h = case(x).wrapping_mul(374_761_393) ^ case(z).wrapping_mul(668_265_263) ^ graine;
    let h = (h ^ (h >> 13)).wrapping_mul(1_274_126_177);
    fraction(h ^ (h >> 16))
}

impl Plan {
    pub fn nouveau(c: &Parcours, niveau_eau: f64) -> Self {
        let m = c.maths;
        let points = || c.x.iter().zip(c.z.iter()).take(c.n);
        let (mut x0, mut x1) = (f64::INFINITY, f64::NEG_INFINITY);
        let (mut z0, mut z1) = (f64::INFINITY, f64::NEG_INFINITY);
        for (&x, &z) in points() {
            (x0, x1) = (min(x0, x), max(x1, x));
            (z0, z1) = (min(z0, z), max(z1, z));
        }
        let centre = [(x0 + x1) * 0.5, (z0 + z1) * 0.5];
        // La rive regarde un secteur exposé et bas du tour ; projeter tous les échantillons empêche une baie de couper
        // une épingle.
        let mut meilleur: Option<([f64; 2], f64, f64)> = None;
        for a in 0..32 {
            let angle = f64::from(a) * PI / 16.;
            let axe = [m.cos(angle), m.sin(angle)];
            let projeter =
                |(x, z): (&f64, &f64)| (x - centre[0]) * axe[0] + (z - centre[1]) * axe[1];
            let bord = points().map(projeter).fold(f64::NEG_INFINITY, max);
            let (mut compte, mut hauteur) = (0., 0.);
            for (i, p) in points().map(projeter).enumerate().step_by(4) {
                if bord - p < 125. {
                    compte += 1.;
                    hauteur += c.y.lire(i);
                }
            }
            let moyenne = if compte > 0. { hauteur / compte } else { 0. };
            let score = compte - moyenne * 0.7;
            if meilleur.is_none_or(|b| score > b.2) {
                meilleur = Some((axe, bord, score));
            }
        }
        let ([ux, uz], bord, _) = meilleur.unwrap_or_default();
        Self {
            centre,
            axe: [ux, uz],
            tangente: [-uz, ux],
            depart: bord + 90.,
            niveau_eau,
            graine: c.graine.unwrap_or(0) ^ 0x61b4_2a9d,
            cap: -260.,
            baie: 350.,
            maths: m,
        }
    }
    /// Distance vers le large et position le long de la rive.
    pub fn local(&self, x: f64, z: f64) -> [f64; 2] {
        let (dx, dz) = (x - self.centre[0], z - self.centre[1]);
        [self.axe, self.tangente].map(|a| dx * a[0] + dz * a[1])
    }
    pub fn monde(&self, u: f64, v: f64) -> [f64; 2] {
        std::array::from_fn(|k| self.centre[k] + u * self.axe[k] + v * self.tangente[k])
    }
    pub fn rivage(&self, t: f64) -> f64 {
        let m = self.maths;
        self.depart + 70. + 205. * cloche(m, t, self.cap, 210.) + 105. * cloche(m, t, 880., 150.)
            - 48. * cloche(m, t, self.baie, 185.)
            + 19. * m.sin(t / 111.)
            + 9. * m.sin(t / 47.)
    }
    pub fn relief(&self, x: f64, z: f64, distance_route: f64, base: f64) -> f64 {
        if distance_route <= 72. {
            return base;
        }
        let m = self.maths;
        let [u, t] = self.local(x, z);
        let rive = self.rivage(t);
        let garde = lisse(72., 175., distance_route);
        // Le promontoire et la petite crête sont des hauteurs de la nappe.
        let promontoire = 66. * cloche(m, t, self.cap, 230.) * cloche(m, u, rive - 120., 150.);
        let crete = 95.
            * cloche(m, u, self.depart - 970., 350.)
            * (0.44 + 0.56 * cloche(m, t, -520., 730.));
        let h = base + (promontoire + crete) * garde;
        let fond = self.niveau_eau - 16. - 4. * (0.5 + 0.5 * m.sin(t / 180.));
        h + (fond - h) * lisse(rive - 45., rive + 100., u) * garde
    }
    pub fn rive_rocheuse(&self, x: f64, z: f64) -> f64 {
        let [u, t] = self.local(x, z);
        1. - lisse(25., 140., (u - self.rivage(t)).abs())
    }
    pub fn coins_eau(&self) -> [[f64; 2]; 4] {
        let (pres, loin) = (self.depart - 64., self.depart + 2800.);
        [[pres, -2600.], [loin, -2600.], [loin, 2600.], [pres, 2600.]]
            .map(|[u, v]| self.monde(u, v))
    }
    /// Petits bois de feuillus clairs au milieu des conifères.
    pub fn essence(&self, x: f64, z: f64) -> &'static str {
        let poche = hache((x / 56.).floor(), (z / 56.).floor(), self.graine);
        if hache(x, z, self.graine ^ 0x31ef_92a5) < 0.18 + 0.46 * poche {
            "feuillu"
        } else {
            "conifere"
        }
    }

    /// Trois hameaux de deux maisons, sur un sol presque plat à l'écart de la piste.
    pub fn habitations(
        &self,
        c: &Parcours,
        terrain: &dyn Terrain,
        interroger: &Interroger,
    ) -> Vec<Maison> {
        let m = self.maths;
        let mut sites = Vec::new();
        for portion in [0.24, 0.53, 0.76] {
            let place =
                (0..64).find_map(|essai| self.hameau(c, terrain, interroger, portion, essai));
            let Some([px, pz, pa, s]) = place else {
                continue;
            };
            for j in 0..2 {
                let rang = f64::from(j);
                let x = px + m.cos(pa) * rang * 25.;
                let z = pz + m.sin(pa) * rang * 25.;
                let q = interroger(x, z, 220.);
                let a = pa + if j == 1 { 0.12 } else { -0.08 };
                let (l, w) = (9. + rang, 6.2);
                let coins = [(-1., -1.), (-1., 1.), (1., -1.), (1., 1.)].map(|(u, v)| {
                    let (dx, dz) = (u * l / 2., v * w / 2.);
                    terrain.sol(
                        x + m.cos(a) * dx - m.sin(a) * dz,
                        z + m.sin(a) * dx + m.cos(a) * dz,
                    )
                });
                let (bas, haut) = (minimum(&coins), maximum(&coins));
                if q.i.is_none() || q.d < 85. || bas < self.niveau_eau + 6. || haut - bas > 2.5 {
                    continue;
                }
                sites.push(Maison {
                    x,
                    z,
                    a,
                    l,
                    w,
                    bas: bas - 0.55,
                    sol: haut,
                    s,
                    variante: sites.len() % 3,
                });
            }
        }
        sites
    }
    /// Place d'un hameau à cet essai : position, cap et abscisse.
    fn hameau(
        &self,
        c: &Parcours,
        terrain: &dyn Terrain,
        interroger: &Interroger,
        portion: f64,
        essai: usize,
    ) -> Option<[f64; 4]> {
        let m = self.maths;
        let i = ((c.n as f64 * portion).floor() as usize + essai / 2 * 13) % c.n.max(1);
        let a = c.cap.lire(i);
        let cote = if essai % 2 == 1 { -1. } else { 1. };
        let recul = 110. + (essai / 8 % 4) as f64 * 24.;
        let x = c.x.lire(i) - m.sin(a) * recul * cote;
        let z = c.z.lire(i) + m.cos(a) * recul * cote;
        let q = interroger(x, z, 220.);
        if q.d < 90. || c.ecart(0., q.i? as f64 * c.pas).abs() < 380. {
            return None;
        }
        let y = terrain.sol(x, z);
        let hx = terrain.sol(x + 12., z) - terrain.sol(x - 12., z);
        let hz = terrain.sol(x, z + 12.) - terrain.sol(x, z - 12.);
        if y < self.niveau_eau + 8. || m.hypot(hx, hz) > 3.8 {
            return None;
        }
        Some([x, z, a, i as f64 * c.pas])
    }
}

impl Maison {
    pub fn objets(&self, m: Maths, neige: bool) -> Vec<Objet> {
        let &Self {
            x,
            z,
            a,
            l,
            w,
            sol,
            bas,
            ..
        } = self;
        let au_choix = |t: [Vecteur; 3]| t[self.variante % 3];
        let bois = au_choix([[0.36, 0.24, 0.15], [0.46, 0.31, 0.18], [0.32, 0.30, 0.23]]);
        let cadre = au_choix([[0.56, 0.73, 0.78], [0.72, 0.76, 0.65], [0.64, 0.30, 0.18]]);
        let toit = if neige {
            [0.86, 0.90, 0.93]
        } else {
            au_choix([[0.24, 0.32, 0.31], [0.42, 0.20, 0.14], [0.25, 0.30, 0.35]])
        };
        let (cos, sin) = (m.cos(a), m.sin(a));
        let mut objets = Vec::new();
        let mut boite = |[dx, y, dz]: Vecteur,
                         s: Vecteur,
                         couleur: Vecteur,
                         mat: f64,
                         collision: Option<&'static str>,
                         inclinaison: f64| {
            let p = [x + cos * dx - sin * dz, y, z + sin * dx + cos * dz];
            objets.push(Objet {
                collision,
                lieu: Some("hameau-baikal"),
                ..Objet::neuf("box", p, s, [inclinaison, -a, 0.], mat, couleur)
            });
        };
        let mur = Some("batiment");
        boite(
            [0., (sol + bas) / 2., 0.],
            [l + 0.25, sol - bas, w + 0.25],
            [0.39, 0.40, 0.39],
            9.,
            mur,
            0.,
        );
        boite([0., sol + 1.6, 0.], [l, 3.2, w], bois, 10., mur, 0.);
        // Deux pans réels, gardés au loin.
        const PENTE: f64 = 0.53;
        let demi = (w / 2. + 0.55) / 2.;
        let pan = (w / 2. + 0.55) / m.cos(PENTE);
        for cote in [-1., 1.] {
            boite(
                [0., sol + 3.22 + demi * m.tan(PENTE), cote * demi],
                [l + 1.1, 0.24, pan],
                toit,
                0.,
                Some("toit"),
                cote * PENTE,
            );
        }
        // Le conduit traverse la couverture et dépasse le toit.
        boite(
            [-l * 0.22, sol + 4.8, 0.],
            [0.65, 3.2, 0.7],
            [0.33, 0.28, 0.24],
            3.,
            mur,
            0.,
        );
        for cote in [-1., 1.] {
            for dx in [-l * 0.29, l * 0.27] {
                for (recul, s, couleur, mat) in [
                    (0.035, [1.55, 1.45, 0.14], cadre, 0.),
                    (0.12, [1.13, 1.03, 0.045], [0.11, 0.18, 0.20], 7.),
                    (0.16, [0.075, 1.06, 0.06], cadre, 0.),
                ] {
                    let p = [dx, sol + 1.9, cote * (w / 2. + recul)];
                    boite(p, s, couleur, mat, None, 0.);
                }
            }
        }
        boite(
            [l / 2. + 0.04, sol + 1.14, 0.],
            [0.15, 2.28, 1.25],
            [0.22, 0.17, 0.12],
            10.,
            None,
            0.,
        );
        objets
    }
}
