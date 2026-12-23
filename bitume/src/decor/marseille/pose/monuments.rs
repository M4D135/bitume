//! Notre-Dame de la Garde, plages du Prado, arrivée, statue de David et cours Julien.
use super::*;

impl Chantier<'_> {
    pub(super) fn notre_dame(&mut self) {
        const LACET: f64 = 0.42;
        const OR: V = [1.0, 0.84, 0.20];
        const NEF: f64 = 15.8;
        const STATUE: f64 = NEF + 41. + 12.5;
        let [x, y, z] = NOTRE_DAME;
        let sol = self.sol(x, z, y);
        let (co, si) = (cos(LACET), sin(LACET));
        let place = [x, z];
        let point = |[lx, ly, lz]: V| [x + co * lx - si * lz, sol + ly, z + si * lx + co * lz];
        let bloc = |p: V, s: V, mat: f64, c: V| {
            Objet::nouveau("box", point(p), s, [0., -LACET, 0.], mat, c)
        };
        let piece = |forme: &'static str, p: V, s: V, r: V, mat: f64, c: V| {
            Objet::nouveau(forme, point(p), s, r, mat, c)
        };
        self.loin(
            bloc(
                [0., 2.0, 0.],
                [58., 22., 36.],
                PIERRE_DE_TAILLE,
                [0.84, 0.80, 0.72],
            ),
            place,
        );
        self.loin(
            bloc(
                [0., 14.2, 0.],
                [48., 3.2, 28.],
                DALLES_CALCAIRES,
                [0.88, 0.85, 0.78],
            ),
            place,
        );
        // Nef et clocher rayés de pierre claire et de pierre verte.
        for b in 0..5 {
            let teinte = if b % 2 == 0 {
                [0.92, 0.90, 0.85]
            } else {
                [0.32, 0.37, 0.35]
            };
            let ly = NEF + f64::from(b) * 2.8 + 1.4;
            let assise = bloc([3., ly, 0.], [34., 2.82, 16.], PIERRE_DE_TAILLE, teinte);
            self.loin(assise, place);
        }
        for lx in [-5., 5., 14.] {
            self.loin(
                piece(
                    "sphere",
                    [lx, NEF + 14.5, 0.],
                    [9.5, 7.2, 9.5],
                    [0.; 3],
                    23.,
                    [0.78, 0.76, 0.72],
                ),
                place,
            );
        }
        for b in 0..8 {
            let teinte = if b % 2 == 0 {
                [0.93, 0.91, 0.86]
            } else {
                [0.30, 0.35, 0.33]
            };
            let ly = NEF + f64::from(b) * 5.125 + 2.5625;
            let assise = bloc(
                [-13., ly, 0.],
                [10.4, 5.145, 10.4],
                PIERRE_DE_TAILLE,
                teinte,
            );
            self.loin(assise, place);
        }
        self.loin(
            piece(
                "cylinder",
                [-13., NEF + 41. + 6.25, 0.],
                [7.0, 12.5, 7.0],
                [0.; 3],
                PIERRE_DE_TAILLE,
                [0.90, 0.88, 0.82],
            ),
            place,
        );
        // La Bonne Mère, en cuivre doré : corps, épaules, tête, enfant et bouquet.
        let r = [0., LACET, 0.];
        for (forme, p, s, r, emission) in [
            ("cylinder", [-13., 3.9, 0.], [2.5, 7.8, 2.2], r, 1.05),
            ("bevel", [-13., 8.1, 0.], [2.3, 1.7, 1.7], r, 1.15),
            ("sphere", [-13., 9.9, 0.], [1.5, 1.7, 1.5], [0.; 3], 1.25),
            ("sphere", [-11.5, 6.6, 0.5], [0.9, 1.15, 0.9], [0.; 3], 1.15),
        ] {
            let p = [p[0], STATUE + p[1], p[2]];
            self.loin(piece(forme, p, s, r, 0., OR).lumineux(emission), place);
        }
        let bouquet = piece(
            "cylinder",
            [-14.5, STATUE + 7.0, -0.4],
            [0.28, 2.4, 0.28],
            [0.3, LACET, 0.],
            0.,
            OR,
        );
        self.pres(bouquet.lumineux(1.1), place);
    }

    /// Parasols, portique d'arrivée, damier et rond-point du David.
    pub(super) fn prado(&mut self) {
        if !self.leger {
            self.parasols();
        }
        let w = self.w;
        let p = self.position(self.c.arrivee);
        let lateral = w + 3.4;
        for q in [p.cote(lateral), p.cote_terre(lateral)] {
            self.loin(
                Objet::nouveau(
                    "box",
                    [q[0], p.y + 3.0, q[1]],
                    [0.85, 7.5, 0.85],
                    p.lacet(),
                    ALUMINIUM,
                    [0.22, 0.24, 0.28],
                ),
                q,
            );
        }
        self.loin(
            Objet::nouveau(
                "box",
                [p.x, p.y + 6.5 + 0.45, p.z],
                [1.05, 1.05, lateral * 2. + 1.4],
                p.lacet(),
                1.,
                [0.04, 0.54, 0.90],
            ),
            [p.x, p.z],
        );
        let case = (2. * w - 0.8) / 12.;
        for k in 0..12 {
            for rang in 0..2 {
                let d = -w + 0.4 + (f64::from(k) + 0.5) * (2. * w - 0.8) / 12.;
                let long = (f64::from(rang) - 0.5) * 1.1;
                self.pres(
                    Objet::nouveau(
                        "box",
                        [
                            p.x + p.rx * d + p.tx * long,
                            p.y + 0.015,
                            p.z + p.rz * d + p.tz * long,
                        ],
                        [1.1, 0.025, case],
                        p.lacet(),
                        14.,
                        if (k + rang) % 2 == 1 {
                            [0.06, 0.06, 0.07]
                        } else {
                            [0.94, 0.94, 0.92]
                        },
                    ),
                    [p.x, p.z],
                );
            }
        }
        self.rond_point();
    }
    fn parasols(&mut self) {
        const TOILES: [V; 4] = [
            [0.06, 0.58, 0.94],
            [0.96, 0.78, 0.14],
            [0.92, 0.22, 0.18],
            [0.96, 0.96, 0.94],
        ];
        for k in 0..18_i64 {
            let p = self.position((5060 + k * 34) as f64);
            let q = p.cote(24. + hache(k, 809) * 24.);
            if !self.degage(q, 12.) {
                continue;
            }
            let y = self.sol(q[0], q[1], 1.0);
            if y < 0.2 {
                continue;
            }
            self.pres(
                Objet::nouveau(
                    "cylinder",
                    [q[0], y + 1.3, q[1]],
                    [0.12, 2.6, 0.12],
                    [0.; 3],
                    ALUMINIUM,
                    [0.86, 0.86, 0.84],
                ),
                q,
            );
            self.pres(
                Objet::nouveau(
                    "bevel",
                    [q[0], y + 2.65, q[1]],
                    [3.2, 0.55, 3.2],
                    [0., hache(k, 811) * PI, 0.],
                    16.,
                    TOILES[k as usize % 4],
                ),
                q,
            );
        }
    }

    fn rond_point(&mut self) {
        const MARBRE: V = [0.95, 0.94, 0.91];
        const SOCLE: V = [0.89, 0.87, 0.82];
        const DEMI: f64 = 8.25;
        let p = self.david();
        let place = p.cote(20.5);
        if !self.degage(place, 9.) {
            return;
        }
        let [x, z] = place;
        // Au plus bas du carré qui borne l'esplanade.
        let mut y = self.sol_autour(x, z, DEMI);
        if let Some(coins) = self.assise(x, z, DEMI, DEMI) {
            y = min(y, coins);
        }
        let y = max(0.3, y);
        let cap = p.cap - 0.35;
        let lacet = -cap;
        for (forme, dy, s, r, mat, c) in [
            (
                "cylinder",
                0.25,
                [16.5, 1.8, 16.5],
                0.,
                DALLES_CALCAIRES,
                SOCLE,
            ),
            (
                "cylinder",
                1.18,
                [13.2, 0.24, 13.2],
                0.,
                12.,
                [0.06, 0.48, 0.66],
            ),
            ("box", 2.0, [3.6, 1.6, 3.6], lacet, PIERRE_DE_TAILLE, SOCLE),
            (
                "box",
                2.95,
                [4.1, 0.36, 4.1],
                lacet,
                PIERRE_DE_TAILLE,
                SOCLE,
            ),
        ] {
            self.loin(
                Objet::nouveau(forme, [x, y + dy, z], s, [0., r, 0.], mat, c),
                place,
            );
        }
        // La statue : jambes, bassin, torse, bras, cou et tête.
        let pied = y + 3.13;
        let (co, si) = (cos(cap), sin(cap));
        for (forme, [lx, ly, lz], s, r) in [
            (
                "cylinder",
                [0., 0.95, -0.24],
                [0.40, 1.90, 0.40],
                [0.04, lacet, 0.],
            ),
            (
                "cylinder",
                [0.10, 0.93, 0.29],
                [0.37, 1.86, 0.37],
                [-0.08, lacet, 0.12],
            ),
            ("bevel", [0., 2.04, 0.], [0.60, 0.66, 0.92], [0., lacet, 0.]),
            (
                "bevel",
                [0., 2.84, 0.],
                [0.64, 1.08, 1.08],
                [0., lacet, 0.04],
            ),
            (
                "cylinder",
                [-0.06, 2.60, -0.66],
                [0.25, 1.22, 0.25],
                [0.08, lacet, -0.05],
            ),
            (
                "cylinder",
                [0.13, 2.92, 0.64],
                [0.24, 0.80, 0.24],
                [-0.45, lacet, 0.35],
            ),
            (
                "cylinder",
                [0., 3.48, 0.],
                [0.29, 0.31, 0.29],
                [0., lacet, 0.],
            ),
            (
                "sphere",
                [0.04, 3.92, 0.04],
                [0.60, 0.70, 0.58],
                [0., lacet + 0.4, 0.],
            ),
        ] {
            let p = [x + co * lx - si * lz, pied + ly, z + si * lx + co * lz];
            self.loin(Objet::nouveau(forme, p, s, r, 23., MARBRE), place);
        }
        for l in 0..4 {
            let a = lacet + f64::from(l) * PI * 0.5 + 0.4;
            self.pres(
                Objet::nouveau(
                    "sphere",
                    [x + cos(a) * 4.4, y + 1.5, z + sin(a) * 4.4],
                    [0.42; 3],
                    [0.; 3],
                    5.,
                    [1.0, 0.92, 0.72],
                )
                .lumineux(1.85),
                place,
            );
        }
    }

    /// Place du cours Julien et ses immeubles en couronne.
    pub(super) fn cours_julien(&mut self) {
        const FACADES: [V; 6] = [
            [0.83, 0.66, 0.60],
            [0.78, 0.72, 0.55],
            [0.66, 0.74, 0.72],
            [0.85, 0.76, 0.52],
            [0.74, 0.62, 0.66],
            [0.70, 0.66, 0.58],
        ];
        const TOITS: [V; 2] = [[0.48, 0.22, 0.14], [0.42, 0.20, 0.13]];
        const PAVES: f64 = 21.25;
        let (x, z) = (804., 297.);
        self.pres(
            Objet::nouveau(
                "box",
                [x, self.sol(x, z, 16.), z],
                [34., 1.0, 34.],
                [0.; 3],
                PAVES,
                [0.76, 0.72, 0.66],
            ),
            [x, z],
        );
        let nombre = if self.leger { 5 } else { 7 };
        for k in 0..nombre {
            let a = k as f64 / nombre as f64 * PI * 2. + 0.35;
            let q = [
                x + cos(a) * (62. + hache(k, 901) * 26.),
                z + sin(a) * (62. + hache(k, 911) * 26.),
            ];
            let y = self.sol(q[0], q[1], 16.);
            let l = 22. + hache(k, 923) * 12.;
            let p = 14. + hache(k, 937) * 6.;
            let h = 14. + hache(k, 947) * 7.;
            let r = [0., -(a + PI), 0.];
            self.loin(
                Objet::nouveau(
                    "box",
                    [q[0], y + h * 0.5 - 1.5, q[1]],
                    [l, h + 3., p],
                    r,
                    ENDUIT,
                    FACADES[k as usize % 6],
                ),
                q,
            );
            self.loin(
                Objet::nouveau(
                    "bevel",
                    [q[0], y + h + 0.9, q[1]],
                    [l + 0.5, 2.0, p + 0.5],
                    r,
                    TUILES_CANAL,
                    TOITS[k as usize % 2],
                ),
                q,
            );
        }
    }
}
