//! Vieux-Port : portique, quai, pontons, bateaux et façades du quai de Rive-Neuve.
use super::*;
use crate::decor::marseille::objet::Solide;

impl Chantier<'_> {
    pub(super) fn vieux_port(&mut self) {
        self.portique_de_depart();
        for k in 0..28 {
            let p = self.position(f64::from(20 + 24 * k));
            let q = p.cote(11.2);
            if self.degage(q, 2.2) {
                self.loin(
                    Objet::nouveau(
                        "box",
                        [q[0], 0.4, q[1]],
                        [24.5, 3.2, 4.4],
                        p.lacet(),
                        PIERRE_DE_TAILLE,
                        [0.82, 0.79, 0.72],
                    ),
                    q,
                );
            }
        }
        for k in 0..6 {
            self.ponton(70 + 110 * k);
        }
        let nombre = if self.leger { 10 } else { 28 };
        for b in 0..nombre {
            let rang = b as f64;
            let s = 35. + (rang / nombre as f64) * 640. + (hache(b, 91) - 0.5) * 14.;
            let p = self.position(s);
            let q = p.cote(20. + hache(b, 113) * 58.);
            if !self.degage(q, 10.) {
                continue;
            }
            let longueur = 7.5 + hache(b, 127) * 6.0;
            let travers = if b % 2 == 0 { PI * 0.5 } else { -PI * 0.5 };
            let lacet = -p.cap + travers + (hache(b, 149) - 0.5) * 0.22;
            let voilier = hache(b, 157) > 0.25;
            self.bateau(q, lacet, longueur, voilier, b * 19 + i64::from(self.graine));
        }
        if self.bati.is_none() {
            for s in (20..=740).step_by(if self.leger { 34 } else { 21 }) {
                let p = self.position(s as f64);
                let q = p.cote_terre(21. + hache(s, 31) * 5.);
                if !self.degage(q, 9.) {
                    continue;
                }
                let taille = [
                    14. + hache(s, 41) * 5.,
                    10. + hache(s, 53) * 6.,
                    10. + hache(s, 67) * 4.,
                ];
                self.immeuble(q, -p.cap, taille, s + i64::from(self.graine), true);
            }
        }
    }

    fn portique_de_depart(&mut self) {
        let p = self.position(118.);
        let lateral = self.w + 3.4;
        let haut = p.y + 6.4;
        let r = p.lacet();
        for pied in [p.cote(lateral), p.cote_terre(lateral)] {
            let bas = min(p.y, self.sol(pied[0], pied[1], p.y)) - 1.5;
            self.loin(
                Objet::nouveau(
                    "box",
                    [pied[0], (haut + bas) * 0.5, pied[1]],
                    [0.85, haut - bas, 0.85],
                    r,
                    BETON_BANCHE,
                    [0.92, 0.92, 0.90],
                )
                .solide(Solide::Pilier),
                pied,
            );
        }
        self.loin(
            Objet::nouveau(
                "box",
                [p.x, haut + 0.45, p.z],
                [1.05, 1.0, lateral * 2. + 1.4],
                r,
                1.,
                [0.05, 0.56, 0.92],
            ),
            [p.x, p.z],
        );
        self.loin(
            Objet::nouveau(
                "box",
                [p.x - p.tx * 0.55, haut + 0.45, p.z - p.tz * 0.55],
                [0.06, 0.46, lateral * 2. + 0.6],
                r,
                16.,
                [0.96, 0.98, 1.0],
            )
            .lumineux(0.45),
            [p.x, p.z],
        );
    }

    /// Huit travées de 5,50 m ; seule celle du quai montre ses lames et ses fixations.
    fn ponton(&mut self, s: u32) {
        let p = self.position(f64::from(s));
        let q = p.cote(36.);
        if !self.degage(q, 12.) {
            return;
        }
        let mut objets = Vec::new();
        for i in 0..8 {
            let [x, z] = p.cote(14. + (f64::from(i) + 0.5) * 5.5);
            let origine = [x, NIVEAU_MER + 0.525 - 0.62, z];
            let graine = self.graine.wrapping_add(8 * s + i);
            let lointaine = self.leger || i > 0;
            for mut o in ponton::travee(origine, [2.4, 0.62, 5.5], -p.cap, graine, lointaine) {
                // Patine plus chaude qu'en Atlantique sur le platelage.
                if o.mat == PLATELAGE && o.s[0] > 2. {
                    o.couleur[0] *= 1.09;
                    o.couleur[2] *= 0.86;
                }
                objets.push(o);
            }
        }
        self.groupes.push(Groupe {
            origine: Origine::Lieu,
            objets,
            loin: Loin::Rien,
            x: q[0],
            z: q[1],
        });
    }
}
