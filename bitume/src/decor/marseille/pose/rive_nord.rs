//! Rive nord du Vieux-Port : quai, hôtel de ville, Panier, Joliette, ombrière, MuCEM, forts et palais du Pharo.
use super::immeubles::Palette;
use super::*;
use crate::decor::marseille::releves::{Emprise, PANIER, QUAI_NORD};

fn taille(x: f64, z: f64, s: V, y: f64, couleur: V) -> (Objet, [f64; 2]) {
    let objet = Objet::nouveau("box", [x, y, z], s, [0.; 3], PIERRE_DE_TAILLE, couleur);
    (objet, [x, z])
}

impl Chantier<'_> {
    pub(super) fn rive_nord(&mut self) {
        for k in 0..6 {
            let x = -1000. + f64::from(k) * 180. + 90.;
            let (quai, place) = taille(x, 40., [182., 3.4, 2.8], 0.7, [0.82, 0.79, 0.72]);
            self.loin(quai, place);
        }
        self.rangee(&QUAI_NORD, 11, [7, 15, 6], Palette::Quai);
        self.hotel_de_ville();
        self.rangee(&PANIER, 29, [13, 10, 7], Palette::Panier);
        self.accoules();
        self.joliette();
        self.ombriere();
        self.mucem();
        self.fort_saint_jean();
        self.fort_saint_nicolas();
        self.pharo();
    }

    /// Rangée relevée ; une hauteur inconnue se tire dans `[plancher, plancher + marge]`. Seul le quai est percé.
    fn rangee(
        &mut self,
        emprises: &[Emprise],
        graine: i64,
        [sel, plancher, marge]: [i32; 3],
        palette: Palette,
    ) {
        for (i, &[x, z, l, p, h]) in (0..).zip(emprises).step_by(if self.leger { 2 } else { 1 }) {
            let h = if h > 0. {
                h
            } else {
                let tirage = hache(arrondi(x) as i64, arrondi(z) as i64 + i64::from(sel));
                f64::from(plancher) + tirage * f64::from(marge)
            };
            if self.degage([x, z], 8.) {
                let perce = matches!(palette, Palette::Quai) && h >= 12.;
                self.immeuble_releve([x, z], [l, h, p], i + graine, palette, perce);
            }
        }
    }

    fn hotel_de_ville(&mut self) {
        let (x, z) = (-276., -90.);
        let y = self.assise(x, z, 28., 11.).map_or(4., |y| y - 2.6);
        self.loin(
            Objet::nouveau(
                "box",
                [x, y + 10., z],
                [56., 20., 22.],
                [0.; 3],
                ENDUIT,
                [0.85, 0.80, 0.70],
            ),
            [x, z],
        );
        for cote in [-1., 1.] {
            let aile = x + cote * 24.;
            self.loin(
                Objet::nouveau(
                    "bevel",
                    [aile, y + 21.5, z],
                    [16., 3.4, 23.],
                    [0.; 3],
                    ENDUIT,
                    [0.87, 0.82, 0.72],
                ),
                [aile, z],
            );
        }
        let (balcon, _) = taille(x, z + 11.6, [18., 1.2, 1.6], y + 13.5, [0.80, 0.75, 0.66]);
        self.pres(balcon, [x, z]);
        self.loin(
            Objet::nouveau(
                "bevel",
                [x, y + 21.2, z],
                [57., 2.4, 23.],
                [0.; 3],
                ZINC,
                [0.42, 0.44, 0.46],
            ),
            [x, z],
        );
    }

    /// Clocher des Accoules, puis l'église du XIXe siècle.
    fn accoules(&mut self) {
        let (x, z) = (-387., -162.);
        let y = self.assise(x, z, 4.25, 4.25).map_or(20., |y| y - 2.6);
        let (tour, place) = taille(x, z, [8.5, 18., 8.5], y + 9., [0.84, 0.79, 0.68]);
        self.loin(tour, place);
        let (etage, _) = taille(x, z, [9.6, 2.6, 9.6], y + 19.2, [0.80, 0.74, 0.62]);
        self.loin(etage, place);
        self.loin(
            Objet::nouveau(
                "bevel",
                [x, y + 21.4, z],
                [8.0, 2.2, 8.0],
                [0., PI * 0.25, 0.],
                PIERRE_DE_TAILLE,
                [0.55, 0.50, 0.44],
            ),
            place,
        );
        let (x, z) = (-357., -183.);
        let y = self.assise(x, z, 10., 6.5).map_or(20., |y| y - 2.6);
        self.loin(
            Objet::nouveau(
                "box",
                [x, y + 5.5, z],
                [20., 11., 13.],
                [0.; 3],
                ENDUIT,
                [0.86, 0.82, 0.74],
            ),
            [x, z],
        );
        self.loin(
            Objet::nouveau(
                "sphere",
                [x - 6., y + 12.5, z],
                [7., 5.5, 7.],
                [0.; 3],
                23.,
                [0.62, 0.60, 0.56],
            ),
            [x, z],
        );
    }

    fn joliette(&mut self) {
        const TOURS: [[f64; 5]; 6] = [
            [-420., -480., 30., 42., 18.],
            [-300., -520., 36., 34., 16.],
            [-160., -460., 28., 38., 15.],
            [-20., -540., 32., 48., 17.],
            [90., -470., 26., 30., 14.],
            [-350., -420., 24., 26., 13.],
        ];
        const FACADES: [V; 4] = [
            [0.82, 0.83, 0.84],
            [0.70, 0.72, 0.74],
            [0.62, 0.64, 0.66],
            [0.86, 0.86, 0.85],
        ];
        const TOITS: [V; 2] = [[0.55, 0.56, 0.57], [0.48, 0.50, 0.52]];
        for (j, [x, z, w, h, p]) in TOURS.into_iter().enumerate() {
            let (dx, dz) = (w * 0.5, p * 0.5);
            // Le relief creuse parfois entre deux coins : milieux des côtés compris.
            let y = self
                .sol_bas([
                    [x - dx, z - dz],
                    [x - dx, z + dz],
                    [x + dx, z - dz],
                    [x + dx, z + dz],
                    [x - dx, z],
                    [x + dx, z],
                    [x, z - dz],
                    [x, z + dz],
                    [x, z],
                ])
                .unwrap_or(4.);
            self.loin(
                Objet::nouveau(
                    "box",
                    [x, y + h * 0.5 - 1.5, z],
                    [w, h + 3., p],
                    [0.; 3],
                    ENDUIT,
                    FACADES[j % 4],
                ),
                [x, z],
            );
            self.loin(
                Objet::nouveau(
                    "bevel",
                    [x, y + h + 0.8, z],
                    [w + 0.6, 2.0, p + 0.6],
                    [0.; 3],
                    ZINC,
                    TOITS[j % 2],
                ),
                [x, z],
            );
            self.pres(
                Objet::nouveau(
                    "box",
                    [x, y + h * 0.55, z + p * 0.5 + 0.1],
                    [w - 2., h * 0.5, 0.3],
                    [0.; 3],
                    7.,
                    [0.16, 0.22, 0.28],
                ),
                [x, z],
            );
        }
    }

    /// Plafond d'inox à 6 m sur huit pilotis, chacun descendu à son propre pied.
    fn ombriere(&mut self) {
        let (x, z) = (60., 173.);
        let y = self.sol(x, z, 2.6);
        self.loin(
            Objet::nouveau(
                "bevel",
                [x, y + 6.0, z],
                [48., 0.5, 22.],
                [0.; 3],
                1.,
                [0.90, 0.92, 0.95],
            ),
            [x, z],
        );
        for k in 0..8 {
            let a = f64::from(k) * PI * 0.25 + 0.2;
            let (px, pz) = (x + cos(a) * 17., z + sin(a) * 7.5);
            let (haut, bas) = (y + 6.0, self.sol(px, pz, y) - 0.6);
            self.pres(
                Objet::nouveau(
                    "cylinder",
                    [px, (haut + bas) * 0.5, pz],
                    [0.30, haut - bas, 0.30],
                    [0.; 3],
                    ALUMINIUM,
                    [0.80, 0.82, 0.85],
                ),
                [x, z],
            );
        }
    }

    /// Cube de 72 m ceint d'une résille, rampes et passerelle vers le fort.
    fn mucem(&mut self) {
        const RESILLE: V = [0.88, 0.87, 0.83];
        let (x, z) = (-1004., -59.);
        let y = self.sol(x, z, 2.6);
        let place = [x, z];
        let piece = |p: V, s: V, mat: f64, c: V| Objet::nouveau("box", p, s, [0.; 3], mat, c);
        self.loin(
            piece([x, y + 9., z], [72., 18., 72.], ENDUIT, [0.15, 0.18, 0.21]),
            place,
        );
        for face in 0..4 {
            let long = face < 2;
            let signe = if face % 2 == 0 { -1. } else { 1. };
            for k in 0..=9 {
                let t = -36. + f64::from(k) * 8.;
                let (px, pz) = if long {
                    (x + t, z + signe * 36.5)
                } else {
                    (x + signe * 36.5, z + t)
                };
                let montant = piece([px, y + 9., pz], [0.6, 18.4, 0.6], 22., RESILLE);
                self.pres(montant, place);
            }
            for hy in [4.5, 9.5, 14.5] {
                let (px, pz, s) = if long {
                    (x, z + signe * 36.5, [73., 0.5, 0.5])
                } else {
                    (x + signe * 36.5, z, [0.5, 0.5, 73.])
                };
                self.pres(piece([px, y + hy, pz], s, 22., RESILLE), place);
            }
        }
        for cote in [-1., 1.] {
            for r in 0..5 {
                let r = f64::from(r);
                let p = [x + cote * 39., y + 2.6 + r * 3.4, z - 28. + r * 14.];
                self.pres(piece(p, [1.4, 0.5, 16.], BETON_BANCHE, RESILLE), place);
            }
        }
        self.loin(
            Objet::nouveau(
                "box",
                [-970., 19.6, 8.5],
                [76., 0.5, 3.5],
                [0., -1.078, 0.],
                BETON_BANCHE,
                [0.85, 0.85, 0.83],
            ),
            [-970., 8.5],
        );
    }

    /// Fort Saint-Jean et tour du Roi René, sur leur rocher.
    fn fort_saint_jean(&mut self) {
        const LACET: f64 = 0.3;
        let (x, z) = (-940., 70.);
        let (co, si) = (cos(LACET), sin(LACET));
        let y = self
            .sol_bas(
                [
                    [-24., -19.],
                    [-24., 19.],
                    [24., -19.],
                    [24., 19.],
                    [-24., 0.],
                    [24., 0.],
                    [0., -19.],
                    [0., 19.],
                    [0., 0.],
                ]
                .map(|[lx, lz]| [x + co * lx - si * lz, z + si * lx + co * lz]),
            )
            .unwrap_or(7.5);
        self.loin(
            Objet::nouveau(
                "box",
                [x, y + 5., z],
                [48., 10., 38.],
                [0., LACET, 0.],
                PIERRE_DE_TAILLE,
                [0.80, 0.68, 0.57],
            ),
            [x, z],
        );
        for [bx, bz] in [[-24., -19.], [24., -19.], [-24., 19.], [24., 19.]] {
            let (bx, bz) = (x + bx, z + bz);
            self.loin(
                Objet::nouveau(
                    "box",
                    [bx, y + 4., bz],
                    [14., 8., 14.],
                    [0., LACET + PI * 0.25, 0.],
                    PIERRE_DE_TAILLE,
                    [0.78, 0.66, 0.55],
                ),
                [bx, bz],
            );
        }
        let (tx, tz) = (x + 18., z - 14.);
        let (tour, place) = taille(tx, tz, [11., 22., 11.], y + 11., [0.82, 0.70, 0.58]);
        self.loin(tour, place);
        self.loin(
            Objet::nouveau(
                "bevel",
                [tx, y + 23., tz],
                [12.5, 2.4, 12.5],
                [0.; 3],
                PIERRE_DE_TAILLE,
                [0.76, 0.64, 0.53],
            ),
            place,
        );
    }

    /// Fort Saint-Nicolas : losange à quatre bastions, bas fort, queue d'hirondelle et chapelle.
    fn fort_saint_nicolas(&mut self) {
        let (x, z) = (-898., 567.);
        let y = self.sol(x, z, 20.);
        let losange = |bx: f64, by: f64, bz: f64, s: V, c: V| {
            let r = [0., PI * 0.25, 0.];
            Objet::nouveau("box", [bx, by, bz], s, r, PIERRE_DE_TAILLE, c)
        };
        self.loin(
            losange(x, y + 6., z, [46., 12., 46.], [0.80, 0.68, 0.57]),
            [x, z],
        );
        for [bx, bz] in [[32., 0.], [-32., 0.], [0., 32.], [0., -32.]] {
            let (bx, bz) = (x + bx, z + bz);
            self.loin(
                losange(bx, y + 4.5, bz, [15., 9., 15.], [0.78, 0.66, 0.55]),
                [bx, bz],
            );
        }
        for (dx, dz, s, dy, c) in [
            (0., -38., [28., 8., 18.], 4., [0.77, 0.65, 0.54]),
            (0., -58., [4., 6., 30.], 3., [0.75, 0.63, 0.52]),
            (20., 18., [10., 9., 12.], 4.5, [0.82, 0.72, 0.60]),
        ] {
            let (corps, place) = taille(x + dx, z + dz, s, y + dy, c);
            self.loin(corps, place);
        }
        let place = [x + 20., z + 18.];
        self.loin(
            Objet::nouveau(
                "sphere",
                [place[0], y + 10., place[1]],
                [5., 4., 5.],
                [0.; 3],
                23.,
                [0.60, 0.56, 0.50],
            ),
            place,
        );
    }

    fn pharo(&mut self) {
        const MANSARDE: V = [0.30, 0.32, 0.36];
        let (x, z) = (-1222., 226.);
        let y = self.assise(x, z, 22., 9.).map_or(18., |y| y - 2.6);
        for (forme, dx, dy, dz, s, mat, c) in [
            (
                "box",
                0.,
                8.,
                0.,
                [44., 16., 18.],
                ENDUIT,
                [0.87, 0.83, 0.74],
            ),
            ("bevel", 0., 17., 0., [45., 2.6, 19.], ARDOISE, MANSARDE),
            (
                "box",
                -34.,
                6.5,
                3.,
                [24., 13., 15.],
                ENDUIT,
                [0.85, 0.81, 0.72],
            ),
            ("bevel", -34., 14., 3., [25., 2.2, 16.], ARDOISE, MANSARDE),
            (
                "box",
                34.,
                6.5,
                3.,
                [24., 13., 15.],
                ENDUIT,
                [0.85, 0.81, 0.72],
            ),
            ("bevel", 34., 14., 3., [25., 2.2, 16.], ARDOISE, MANSARDE),
            (
                "box",
                0.,
                9.5,
                -8.,
                [14., 19., 8.],
                ENDUIT,
                [0.89, 0.85, 0.76],
            ),
            ("bevel", 0., 20., -8., [15., 2.6, 9.], ARDOISE, MANSARDE),
            (
                "box",
                32.,
                0.8,
                -14.,
                [40., 1.6, 10.],
                DALLES_CALCAIRES,
                [0.84, 0.80, 0.72],
            ),
        ] {
            let place = [x + dx, z + dz];
            let p = [place[0], y + dy, place[1]];
            self.loin(Objet::nouveau(forme, p, s, [0.; 3], mat, c), place);
        }
    }
}
