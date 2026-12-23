//! Corniche Kennedy : banc-parapet, lampadaires, villas et rochers.
use super::*;
use crate::decor::marseille::route::sur_pont_maconne;

const FONTE: V = [0.16, 0.19, 0.22];

impl Chantier<'_> {
    /// L'abscisse est-elle sur le viaduc, à `marge` mètres près ?
    fn sur_viaduc(&self, s: f64, marge: f64) -> bool {
        (self.c.ponts.first()).is_some_and(|p| s >= p.debut - marge && s <= p.fin + marge)
    }

    pub(super) fn corniche(&mut self) {
        let w = self.w;
        for s in (1520..4880).step_by(12) {
            let s = f64::from(s);
            if self.sur_viaduc(s, 6.) || sur_pont_maconne(s - 6.) || sur_pont_maconne(s + 6.) {
                continue;
            }
            let p = self.position(s);
            let q = p.cote(w + 1.95);
            if !self.degage(q, 1.3) {
                continue;
            }
            self.pres(
                Objet::nouveau(
                    "box",
                    [q[0], p.y + 0.42, q[1]],
                    [12.1, 0.84, 0.56],
                    p.lacet(),
                    BETON_BANCHE,
                    [0.90, 0.89, 0.86],
                ),
                q,
            );
        }
        let pas = if self.leger { 88. } else { 48. };
        let mut s = 60.;
        while s < self.c.arrivee + 80. {
            self.lampadaire(s);
            s += pas;
        }
        if self.bati.is_none() {
            self.villas();
        }
        if !self.leger {
            self.rochers();
        }
    }
    fn lampadaire(&mut self, s: f64) {
        if self.sur_viaduc(s, 4.) {
            return;
        }
        let p = self.position(s);
        let q = p.cote(self.w + 2.45);
        if !self.degage(q, 1.8) {
            return;
        }
        self.pres(
            Objet::nouveau(
                "cylinder",
                [q[0], p.y + 3.1, q[1]],
                [0.14, 6.2, 0.14],
                [0.; 3],
                ACIER_GALVANISE,
                FONTE,
            ),
            q,
        );
        self.pres(
            Objet::nouveau(
                "box",
                [q[0] - p.rx * 0.35, p.y + 6.1, q[1] - p.rz * 0.35],
                [0.10, 0.10, 0.9],
                p.lacet(),
                ACIER_GALVANISE,
                FONTE,
            ),
            q,
        );
        self.pres(
            Objet::nouveau(
                "sphere",
                [q[0] - p.rx * 0.75, p.y + 6.0, q[1] - p.rz * 0.75],
                [0.46; 3],
                [0.; 3],
                5.,
                [1.0, 0.88, 0.62],
            )
            .lumineux(1.55),
            q,
        );
    }
    /// Villas des collines, quand le bâti relevé manque.
    fn villas(&mut self) {
        let (pas, rangs) = if self.leger { (130, 1) } else { (62, 2) };
        for s in (1480..4850).step_by(pas) {
            let p = self.position(s as f64);
            for m in 0..rangs {
                let ecart = 24. + m as f64 * 36. + hache(s + m * 71, 613) * 24.;
                let q = p.cote_terre(ecart);
                if !self.degage(q, 11.) {
                    continue;
                }
                let taille = [
                    10. + hache(s + m * 17, 631) * 7.,
                    6.5 + hache(s + m * 29, 641) * 5.5,
                    8. + hache(s + m * 43, 653) * 4.,
                ];
                let lacet = -p.cap + (hache(s + m, 661) - 0.5) * 0.35;
                let graine = s * 3 + m * 47 + i64::from(self.graine);
                self.immeuble(q, lacet, taille, graine, m == 0);
            }
        }
    }
    /// Rochers calcaires au pied des falaises, jamais sous l'eau.
    fn rochers(&mut self) {
        for r in 0..68_i64 {
            let p = self.position(900. + hache(r, 701) * 4050.);
            let q = p.cote(19. + hache(r, 709) * 34.);
            if !self.degage(q, 8.) {
                continue;
            }
            let sol = self.sol_autour(q[0], q[1], 3.5);
            if sol < NIVEAU_MER - 1.2 {
                continue;
            }
            let t = 2.0 + hache(r, 719) * 4.5;
            let s = [
                t * (0.85 + hache(r, 727) * 0.65),
                t * (0.45 + hache(r, 733) * 0.45),
                t * (0.80 + hache(r, 739) * 0.60),
            ];
            let forme = self.rocher(self.graine ^ (r as u32 + 7).wrapping_mul(1597334677));
            self.loin(
                Objet::nouveau(
                    forme,
                    [q[0], sol + s[1] * 0.14 - 0.45, q[1]],
                    s,
                    [
                        (hache(r, 743) - 0.5) * 0.3,
                        hache(r, 751) * PI * 2.,
                        (hache(r, 757) - 0.5) * 0.3,
                    ],
                    CALCAIRE,
                    [
                        0.80 + hache(r, 761) * 0.08,
                        0.77 + hache(r, 769) * 0.08,
                        0.70 + hache(r, 773) * 0.07,
                    ],
                ),
                q,
            );
        }
    }
    /// `rocherPour('calanques', graine)` de `src/lieux.js`.
    fn rocher(&self, graine: u32) -> &'static str {
        let h = (graine ^ 0x45d9f3b).wrapping_mul(0x27d4eb2d);
        self.outils.rochers[h as usize % 3]
    }
}
