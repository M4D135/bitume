//! Viaduc du Vallon des Auffes et ponts maçonnés de la Corniche.
use super::immeubles::TOITS;
use super::*;
use crate::decor::marseille::objet::Solide;
use crate::decor::marseille::route::{PONT_MARGE, PONTS_MACONNES, Pont};

/// Bloc de maçonnerie.
fn bloc(p: V, s: V, r: V, couleur: V) -> Objet {
    Objet::nouveau("box", p, s, r, PIERRE_DE_TAILLE, couleur)
}

impl Chantier<'_> {
    /// Angles d'une pièce posée le long du tablier, pente comprise.
    fn le_long(&self, p: &Position) -> V {
        let pente = self.c.pente.lire(p.indice);
        let pente = if pente.is_nan() { 0. } else { pente };
        orienter([p.tx, pente, p.tz], [0., 1., 0.])
    }

    pub(super) fn viaduc(&mut self) {
        let Some(pont) = self.c.ponts.first() else {
            return;
        };
        let (debut, fin) = (pont.debut, pont.fin);
        let (w, largeur) = (self.w, self.c.largeur);
        let long = max(20., fin - debut);
        let nombre = max(4., (long / 10.).ceil());
        let pas = long / nombre;
        // Parapets de pierre et corniche sous le tablier.
        for k in 0..nombre as u32 {
            let p = self.position(debut + (f64::from(k) + 0.5) * pas);
            let r = self.le_long(&p);
            for cote in [-1., 1.] {
                let q = [
                    p.x + p.rx * (w + 0.58) * cote,
                    p.z + p.rz * (w + 0.58) * cote,
                ];
                self.loin(
                    bloc(
                        [q[0], p.y + 0.55, q[1]],
                        [pas + 0.2, 1.15, 0.42],
                        r,
                        [0.84, 0.80, 0.72],
                    )
                    .solide(Solide::Muret),
                    q,
                );
            }
            self.loin(
                bloc(
                    [p.x, p.y - 0.95, p.z],
                    [pas + 0.25, 0.95, largeur + 1.4],
                    r,
                    [0.80, 0.76, 0.68],
                ),
                [p.x, p.z],
            );
        }
        // Quatre piles plongées dans la crique et leurs retombées d'arches.
        for k in 0..4 {
            let p = self.position(debut + (f64::from(k) + 0.5) * (long / 4.));
            let haut = p.y - 1.1;
            let bas = -5.5;
            self.loin(
                bloc(
                    [p.x, (haut + bas) * 0.5, p.z],
                    [4.2, haut - bas, largeur + 1.8],
                    p.lacet(),
                    [0.78, 0.74, 0.65],
                ),
                [p.x, p.z],
            );
            if self.leger {
                continue;
            }
            for sens in [-1., 1.] {
                let q = [p.x + p.tx * sens * 4.5, p.z + p.tz * sens * 4.5];
                self.pres(
                    Objet::nouveau(
                        "bevel",
                        [q[0], haut - 2.6, q[1]],
                        [5.5, 4.4, largeur + 0.8],
                        p.lacet(),
                        PIERRE_DE_TAILLE,
                        [0.76, 0.72, 0.63],
                    ),
                    q,
                );
            }
        }
        // Pointus du port de pêche, seulement là où il y a de l'eau.
        let p = self.position((debut + fin) * 0.5);
        for b in 0..if self.leger { 3 } else { 7 } {
            let (cote, bord) = if b < 4 { (1., 16.) } else { (-1., 18.) };
            let ecart = bord + hache(b, 401) * 26.;
            let long = (hache(b, 419) - 0.5) * 44.;
            let q = [
                p.x + p.rx * ecart * cote + p.tx * long,
                p.z + p.rz * ecart * cote + p.tz * long,
            ];
            if self.outils.sol.is_some_and(|sol| sol(q[0], q[1]) > -0.8) {
                continue;
            }
            let lacet = -p.cap + hache(b, 431) * PI;
            self.bateau(q, lacet, 5.2 + hache(b, 439) * 2.4, false, b * 31 + 700);
        }
        if self.bati.is_none() {
            self.cabanons(debut, long);
        }
    }
    /// Cabanons du vallon, quand le bâti relevé manque.
    fn cabanons(&mut self, debut: f64, long: f64) {
        const TEINTES: [V; 4] = [
            [0.90, 0.55, 0.36],
            [0.94, 0.86, 0.62],
            [0.34, 0.68, 0.76],
            [0.92, 0.72, 0.68],
        ];
        for k in 0..if self.leger { 2 } else { 6 } {
            let p = self.position(debut + 18. + (k as f64 / 5.) * (long - 36.));
            let cote = if k & 1 == 1 { 1. } else { -1. };
            let ecart = 24. + hache(k, 509) * 14.;
            let q = [p.x + p.rx * ecart * cote, p.z + p.rz * ecart * cote];
            if !self.degage(q, 12.) {
                continue;
            }
            let y = 0.25;
            self.pres(
                Objet::nouveau(
                    "box",
                    [q[0], y + 1.8, q[1]],
                    [5.5, 4.6, 4.8],
                    p.lacet(),
                    ENDUIT,
                    TEINTES[k as usize % 4],
                ),
                q,
            );
            self.pres(
                Objet::nouveau(
                    "bevel",
                    [q[0], y + 4.5, q[1]],
                    [6.0, 1.4, 5.3],
                    p.lacet(),
                    TUILES_CANAL,
                    TOITS[k as usize % 3],
                ),
                q,
            );
        }
    }

    /// Repère interpolé entre deux échantillons.
    fn position_fine(&self, s: f64) -> Position {
        let c = self.c;
        let f = s / c.pas;
        let i = max(0., min(c.n as f64 - 2., f.floor()));
        let u = f - i;
        let i = i as usize;
        let mut da = c.cap[i + 1] - c.cap[i];
        da -= arrondi(da / (2. * PI)) * 2. * PI;
        let entre = |k: &[f64]| k[i] + (k[i + 1] - k[i]) * u;
        Position::nouvelle(
            [entre(&c.x), entre(&c.y), entre(&c.z)],
            c.cap[i] + da * u,
            i,
        )
    }

    pub(super) fn ponts_maconnes(&mut self) {
        for (rang, pont) in (0..).zip(&PONTS_MACONNES) {
            let teinte = move |k: i64, f: f64| {
                let v = 0.95 + hache(k, 811 + rang * 7) * 0.08;
                pont.pierre.map(|c| c * v * f)
            };
            self.arches(pont, teinte);
            if !self.leger {
                self.archivoltes(pont, teinte);
            }
            self.tablier(pont, teinte);
        }
    }
    /// Demi-largeur de la maçonnerie, trottoirs compris.
    fn demi_pont(&self) -> f64 {
        self.w + 2.8
    }
    /// Arches tranchées tous les 50 cm, maçonnerie pleine de 4 m au plus entre elles.
    fn arches(&mut self, pont: &Pont, teinte: impl Fn(i64, f64) -> V) {
        let naissance = NIVEAU_MER + pont.naissance;
        let fond = NIVEAU_MER - 3.2;
        let mut tranches = Vec::new();
        let pleine = |tranches: &mut Vec<[f64; 3]>, debut: f64, fin: f64| {
            let mut a = debut;
            while a < fin - 1e-6 {
                tranches.push([a, min(a + 4., fin), fond]);
                a += 4.;
            }
        };
        let mut debut = pont.debut - PONT_MARGE;
        for &[centre, portee] in pont.arches {
            let r = portee / 2.;
            pleine(&mut tranches, debut, centre - r);
            for k in 0..arrondi(portee / 0.5) as u32 {
                let a = centre - r + f64::from(k) * 0.5;
                let u = a + 0.25 - centre;
                tranches.push([a, a + 0.5, naissance + max(0., r * r - u * u).sqrt()]);
            }
            debut = centre + r;
        }
        pleine(&mut tranches, debut, pont.fin + PONT_MARGE);
        let large = 2. * self.demi_pont();
        for (k, [a, b, bas]) in (0..).zip(tranches) {
            let p = self.position_fine((a + b) / 2.);
            let haut = p.y - 0.475;
            self.loin(
                bloc(
                    [p.x, (bas + haut) / 2., p.z],
                    [b - a + 0.03, haut - bas, large],
                    p.lacet(),
                    teinte(k, 1.),
                ),
                [p.x, p.z],
            );
        }
    }
    /// Bandeaux en saillie autour des arches, sur les deux faces.
    fn archivoltes(&mut self, pont: &Pont, teinte: impl Fn(i64, f64) -> V) {
        const SEGMENTS: i64 = 12;
        let naissance = NIVEAU_MER + pont.naissance;
        let demi = self.demi_pont();
        for &[centre, portee] in pont.arches {
            let r = portee / 2. + 0.35;
            let p = self.position_fine(centre);
            for k in 0..SEGMENTS {
                let a = PI * (k as f64 + 0.5) / SEGMENTS as f64;
                let (co, si) = (cos(a), sin(a));
                let angles = orienter(
                    [p.tx * si, co, p.tz * si],
                    [-p.tx * co, si, -p.tz * co],
                );
                for cote in [-1., 1.] {
                    let ecart = cote * (demi + 0.06);
                    let long = -r * co;
                    let q = [
                        p.x + p.rx * ecart + p.tx * long,
                        p.z + p.rz * ecart + p.tz * long,
                    ];
                    self.pres(
                        bloc(
                            [q[0], naissance + r * si, q[1]],
                            [r * PI / SEGMENTS as f64 + 0.06, 0.7, 0.24],
                            angles,
                            teinte(k + 50, 1.06),
                        ),
                        q,
                    );
                }
            }
        }
    }
    /// Trottoirs, corniches de rive et parapets, par segments de 4 m.
    fn tablier(&mut self, pont: &Pont, teinte: impl Fn(i64, f64) -> V) {
        let (w, demi) = (self.w, self.demi_pont());
        let (debut, fin) = (pont.debut - PONT_MARGE, pont.fin + PONT_MARGE);
        let nombre = ((fin - debut) / 4.).ceil();
        let pas = (fin - debut) / nombre;
        for k in 0..nombre as i64 {
            let p = self.position_fine(debut + (k as f64 + 0.5) * pas);
            let r = self.le_long(&p);
            for cote in [-1., 1.] {
                let q = p.cote(cote * (w + 1.15 + (demi - w - 1.15) / 2.));
                self.pres(
                    Objet::nouveau(
                        "box",
                        [q[0], p.y - 0.2, q[1]],
                        [pas + 0.05, 0.6, demi - w - 1.15],
                        r,
                        DALLES_CALCAIRES,
                        [0.66, 0.65, 0.62],
                    ),
                    q,
                );
                let q = p.cote(cote * (demi + 0.12));
                self.loin(
                    bloc(
                        [q[0], p.y - 0.62, q[1]],
                        [pas + 0.05, 0.42, 0.34],
                        r,
                        teinte(k + 90, 1.04),
                    ),
                    q,
                );
                let q = p.cote(cote * (demi - 0.22));
                self.loin(
                    bloc(
                        [q[0], p.y + 0.6, q[1]],
                        [pas + 0.05, 1.1, 0.44],
                        r,
                        teinte(k + 130, 1.08),
                    )
                    .solide(Solide::Muret),
                    q,
                );
                self.pres(
                    bloc(
                        [q[0], p.y + 1.22, q[1]],
                        [pas + 0.06, 0.14, 0.6],
                        r,
                        teinte(k + 170, 1.12),
                    ),
                    q,
                );
            }
        }
    }
}
