//! Immeubles génériques et bateaux.
use super::*;
use crate::decor::marseille::objet::Solide;

const VITRE: V = [0.10, 0.14, 0.18];
const FACADES: [V; 6] = [
    [0.72, 0.61, 0.45],
    [0.68, 0.50, 0.34],
    [0.76, 0.68, 0.56],
    [0.64, 0.43, 0.31],
    [0.70, 0.56, 0.40],
    [0.66, 0.59, 0.50],
];
pub(super) const TOITS: [V; 3] = [[0.50, 0.21, 0.13], [0.44, 0.19, 0.12], [0.54, 0.26, 0.15]];
const VOLETS: [V; 3] = [[0.14, 0.34, 0.52], [0.13, 0.29, 0.18], [0.30, 0.42, 0.48]];

/// Teintes d'une rangée d'immeubles relevés.
#[derive(Clone, Copy)]
pub(super) enum Palette {
    Quai,
    Panier,
}
impl Palette {
    fn facade(self, tirage: f64) -> V {
        const QUAI: [V; 5] = [
            [0.72, 0.61, 0.45],
            [0.76, 0.68, 0.56],
            [0.70, 0.56, 0.40],
            [0.68, 0.50, 0.34],
            [0.74, 0.64, 0.50],
        ];
        const PANIER: [V; 6] = [
            [0.76, 0.60, 0.42],
            [0.72, 0.50, 0.38],
            [0.80, 0.66, 0.50],
            [0.66, 0.46, 0.36],
            [0.78, 0.58, 0.44],
            [0.70, 0.62, 0.52],
        ];
        match self {
            Self::Quai => tirer(&QUAI, tirage),
            Self::Panier => tirer(&PANIER, tirage),
        }
    }
    fn toit(self, tirage: f64) -> V {
        match self {
            Self::Quai => tirer(&TOITS, tirage),
            Self::Panier => tirer(&[[0.50, 0.21, 0.13], [0.46, 0.20, 0.12]], tirage),
        }
    }
}

/// Corps enfoncé de 2,6 m et toit débordant de 25 cm.
fn volumes([x, z]: [f64; 2], sol: f64, [l, h, p]: V, lacet: f64, teintes: [V; 2]) -> [Objet; 2] {
    let fond = sol - 2.6;
    let total = h + 2.6;
    let r = [0., lacet, 0.];
    let corps = [x, fond + total * 0.5, z];
    let toit = [x, sol + h + 1.0, z];
    [
        Objet::nouveau("box", corps, [l, total, p], r, ENDUIT, teintes[0]),
        Objet::nouveau(
            "bevel",
            toit,
            [l + 0.5, 2.1, p + 0.5],
            r,
            TUILES_CANAL,
            teintes[1],
        ),
    ]
}

impl Chantier<'_> {
    /// Immeuble au toit de tuiles, fenêtres et volets sur la route quand `detail` le demande.
    pub(super) fn immeuble(
        &mut self,
        [x, z]: [f64; 2],
        lacet: f64,
        [l, h, p]: V,
        graine: i64,
        detail: bool,
    ) {
        let (co, si) = (cos(-lacet), sin(-lacet));
        let (dl, dp) = (l * 0.5, p * 0.5);
        let coin = |lx: f64, lz: f64| [x + co * lx - si * lz, z + si * lx + co * lz];
        let sol = self
            .sol_bas([coin(-dl, -dp), coin(-dl, dp), coin(dl, -dp), coin(dl, dp)])
            .unwrap_or(2.);
        let teintes = [
            tirer(&FACADES, hache(graine, 11)),
            tirer(&TOITS, hache(graine, 23)),
        ];
        let volet = tirer(&VOLETS, hache(graine, 37));
        let [corps, toit] = volumes([x, z], sol, [l, h, p], lacet, teintes);
        self.loin(corps.solide(Solide::Batiment), [x, z]);
        self.loin(toit, [x, z]);
        if !detail || self.leger {
            return;
        }
        let etages = max(1., min(4., (h / 3.1).floor()));
        let colonnes = max(2., min(4., (l / 3.2).floor()));
        for e in 0..etages as u32 {
            let y = sol + 2.1 + f64::from(e) * 2.9;
            for k in 0..colonnes as u32 {
                let lx = ((f64::from(k) + 0.5) / colonnes - 0.5) * (l - 1.6);
                let lz = p * 0.5 + 0.08;
                let wx = x + co * lx + si * lz;
                let wz = z - si * lx + co * lz;
                self.fenetre(
                    [wx, y, wz],
                    [1.05, 1.45],
                    [1.55, 1.48],
                    lacet,
                    volet,
                    [x, z],
                );
            }
        }
    }
    fn fenetre(
        &mut self,
        [x, y, z]: V,
        vitre: [f64; 2],
        volets: [f64; 2],
        lacet: f64,
        teinte: V,
        place: [f64; 2],
    ) {
        let r = [0., lacet, 0.];
        let s = [vitre[0], vitre[1], 0.14];
        self.pres(Objet::nouveau("box", [x, y, z], s, r, 7., VITRE), place);
        let s = [volets[0], volets[1], 0.08];
        self.pres(
            Objet::nouveau("box", [x, y, z + 0.02], s, r, 16., teinte),
            place,
        );
    }

    /// Immeuble aux dimensions relevées, percé au sud quand `detail` le demande. Aucun solide.
    pub(super) fn immeuble_releve(
        &mut self,
        [x, z]: [f64; 2],
        [l, h, p]: V,
        graine: i64,
        palette: Palette,
        detail: bool,
    ) {
        let (dl, dp) = (l * 0.5, p * 0.5);
        let sol = self
            .sol_bas([
                [x - dl, z - dp],
                [x - dl, z + dp],
                [x + dl, z - dp],
                [x + dl, z + dp],
            ])
            .unwrap_or(2.);
        let teintes = [
            palette.facade(hache(graine, 11)),
            palette.toit(hache(graine, 23)),
        ];
        for volume in volumes([x, z], sol, [l, h, p], 0., teintes) {
            self.loin(volume, [x, z]);
        }
        if !detail || self.leger {
            return;
        }
        let volet = tirer(&VOLETS, hache(graine, 37));
        let etages = max(1., min(3., (h / 3.6).floor()));
        for e in 0..etages as u32 {
            let y = sol + 2.2 + f64::from(e) * 3.2;
            for k in [0., 1.] {
                let lx = ((k + 0.5) / 2. - 0.5) * (l - 2.4);
                let vitre = [x + lx, y, z + p * 0.5 + 0.08];
                self.fenetre(vitre, [1.15, 1.5], [1.6, 1.55], 0., volet, [x, z]);
            }
        }
    }

    pub(super) fn bateau(
        &mut self,
        [x, z]: [f64; 2],
        lacet: f64,
        longueur: f64,
        voilier: bool,
        graine: i64,
    ) {
        const BANDES: [V; 4] = [
            [0.06, 0.42, 0.82],
            [0.84, 0.16, 0.14],
            [0.12, 0.56, 0.42],
            [0.94, 0.68, 0.12],
        ];
        let eau = NIVEAU_MER + 0.14;
        let coque = if voilier {
            [0.95, 0.96, 0.98]
        } else if hache(graine, 5) > 0.5 {
            [0.92, 0.94, 0.96]
        } else {
            [0.12, 0.36, 0.68]
        };
        let bande = tirer(&BANDES, hache(graine, 17));
        let large = longueur * 0.30;
        let r = [0., lacet, 0.];
        let place = [x, z];
        let boite = |p: V, s: V, mat: f64, c: V| Objet::nouveau("box", p, s, r, mat, c);
        self.loin(
            Objet::nouveau(
                "bevel",
                [x, eau + 0.42, z],
                [longueur, 0.95, large],
                r,
                1.,
                coque,
            ),
            place,
        );
        let s = [longueur * 0.86, 0.18, large + 0.06];
        self.pres(boite([x, eau + 0.72, z], s, 16., bande), place);
        let cabine = [
            x - cos(lacet) * longueur * 0.08,
            eau + 1.12,
            z + sin(lacet) * longueur * 0.08,
        ];
        let s = [longueur * 0.44, 0.68, large * 0.72];
        self.pres(boite(cabine, s, 1., [0.96, 0.96, 0.94]), place);
        if !voilier {
            return;
        }
        let mat = 8.5 + hache(graine, 29) * 5.5;
        self.loin(
            Objet::nouveau(
                "cylinder",
                [x, eau + 0.9 + mat * 0.5, z],
                [0.14, mat, 0.14],
                [0.; 3],
                ALUMINIUM,
                [0.86, 0.88, 0.90],
            ),
            place,
        );
        // Bôme et voile ferlée.
        let bome = [x - cos(lacet) * 1.4, eau + 2.4, z + sin(lacet) * 1.4];
        self.pres(
            boite(bome, [3.2, 0.26, 0.24], ENDUIT, [0.96, 0.95, 0.90]),
            place,
        );
    }
}
