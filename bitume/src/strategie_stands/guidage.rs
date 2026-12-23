//! Guidage d'une voiture engagée : ligne visée, vitesse, file d'attente, trafic et recul court.
use super::{
    Arret, Course, Etat, INTERVALLE, MARGE_ARRET, Phase, RECUL_DISTANCE, RECUL_DUREE, RECUL_ESSAIS,
    Strategie, VITESSE_VOIE, Voiture, adherence, borner, maths, max, min, rampe,
};
use crate::PROFIL;
use crate::circuit::{Colonne, Maths};
use crate::conduite::essieux::volant_pour;

/// Demi-longueur et demi-largeur d'une voiture.
const LONG: f64 = 2.475;
const LARGE: f64 = 1.01;

/// Emprise d'une voiture tournée de `angle`, en travers puis le long de la piste.
fn emprise(m: Maths, angle: f64) -> [f64; 2] {
    let (sin, cos) = (m.sin(angle).abs(), m.cos(angle).abs());
    [LONG * sin + LARGE * cos, LONG * cos + LARGE * sin]
}

/// Ce que la voiture mesure à ce pas. Les abscisses `ici` et `vue` partent de la ligne et ne bouclent pas.
struct Vue {
    rang: usize,
    e: Etat,
    adhesion: f64,
    vitesse: f64,
    deceleration: f64,
    regard: f64,
    /// Depuis l'entrée de la voie.
    x: f64,
    ici: f64,
    vue: f64,
    /// Axe de la voie et ligne de course au point regardé.
    axe: f64,
    ligne: f64,
    lat: f64,
    long: f64,
    sur_bretelle: bool,
}
struct File {
    /// Voitures devant dans la file.
    devant: usize,
    humain_au_garage: bool,
    fusion_libre: bool,
}
struct Visee {
    d: f64,
    vitesse: f64,
}
/// Décalages permis, et distances libres devant et derrière dans le couloir de la voiture.
struct Couloir {
    min: f64,
    max: f64,
    avant: f64,
    arriere: f64,
}

impl Strategie<'_> {
    fn lire(&self, colonne: &Colonne, s: f64) -> f64 {
        let c = self.circuit;
        let dernier = c.n.saturating_sub(1);
        let f = if c.ouvert {
            borner(s / c.pas, 0., dernier as f64)
        } else {
            ferro::dynamics::ramener(s, c.longueur) / c.pas
        };
        let i = f.floor() as usize;
        let j = if c.ouvert {
            dernier.min(i + 1)
        } else {
            (i + 1) % c.n.max(1)
        };
        let a = colonne.lire(i % c.n.max(1));
        a + (colonne.lire(j) - a) * (f - i as f64)
    }

    fn observer(&self, course: &Course, rang: usize, v: &Voiture) -> Vue {
        let (c, stands, e) = (self.circuit, self.stands, v.etat);
        let adhesion = max(0.20, adherence(&e, self.surface(course, e.s)));
        let vitesse = max(0., e.v);
        let regard = if v.ia.plan.phase == Phase::Degager || v.ia.plan.contourne {
            4. + 0.25 * vitesse
        } else {
            8. + 0.45 * vitesse
        };
        let x = self.depuis_entree(e.s);
        let ici = stands.debut + x;
        let vue = ici + regard;
        let [lat, long] = emprise(c.maths, e.psi + e.beta);
        Vue {
            rang,
            e,
            adhesion,
            vitesse,
            deceleration: 4. * adhesion,
            regard,
            x,
            ici,
            vue,
            axe: if self.separe {
                c.axe_stands(vue)
            } else {
                stands.d
            },
            ligne: self.lire(&c.ligne, e.s + regard),
            lat,
            long,
            sur_bretelle: stands.detachee
                && (vue > stands.debut && ici < stands.mur0
                    || vue > stands.mur1 && ici < stands.fin),
        }
    }

    pub(super) fn guider(
        &self,
        course: &Course,
        voitures: &[Voiture],
        rang: usize,
        v: &mut Voiture,
    ) -> Option<Arret> {
        let stands = self.stands;
        let vue = self.observer(course, rang, v);
        let mut file = self.file(&vue, voitures, v);
        let p = &mut v.ia.plan;
        let bloqueur = p.bloqueur.and_then(|b| voitures.get(b)).map(|b| b.etat);
        let obstacle = bloqueur
            .filter(|b| b.v.abs() < 0.5)
            .map(|b| (b, self.circuit.ecart(vue.e.s, b.s)));
        // Une voiture garée dans la voie condamne aussi l'entrée du box.
        let [garage0, garage1] = self.garages();
        let voie_bloquee = self.separe
            && vue.x >= garage0 - 12.
            && vue.x <= garage1
            && obstacle.is_some_and(|(b, distance)| {
                distance > 0. && distance < 25. && (b.d - vue.axe).abs() < 2.8
            });
        p.admission = file.devant == 0 && !file.humain_au_garage && !voie_bloquee;
        if matches!(p.phase, Phase::Approche | Phase::Voie) && !p.admission && vue.x >= garage0 - 1.
        {
            p.phase = Phase::Degager;
        }
        // Entrée manquée : une voiture restée sur la piste ne traverse pas le muret.
        if self.separe
            && vue.ici >= stands.mur0
            && vue.ici <= stands.mur1
            && (vue.e.d - stands.d_mur) * self.cote < 0.
            && vue.e.stands.is_none()
        {
            v.finir(course.temps);
            return None;
        }
        let contourner = p.phase == Phase::Degager || p.contourne;
        let mut visee = if matches!(p.phase, Phase::Sortie | Phase::Degager) {
            let Some(visee) = self.quitter(&vue, &mut file, bloqueur, contourner, v) else {
                v.finir(course.temps);
                return None;
            };
            visee
        } else {
            self.rejoindre(&vue, &file)
        };
        let mut couloir = self.bords(&vue);
        if self.separe
            && contourner
            && let Some((b, distance)) = obstacle
            && distance > -7.
            && distance < 30.
        {
            // Box occupé, passer du côté de l'axe ; voie occupée, du côté du box. La dérive de l'obstacle est ignorée.
            let m = self.circuit.maths;
            let ecartement = vue.lat + LONG * m.sin(b.psi).abs() + LARGE * m.cos(b.psi).abs() + 1.;
            let direction = if (b.d - vue.axe) * self.cote > 2. {
                -self.cote
            } else {
                self.cote
            };
            visee.d = borner(b.d + direction * ecartement, couloir.min, couloir.max);
        }
        // Un recul se juge sur les bords fixes, pas sur le couloir réduit par les voitures.
        let fixes = [couloir.min, couloir.max];
        self.trafic(
            &vue,
            voitures,
            contourner && file.fusion_libre,
            &mut couloir,
            &mut visee,
        );
        visee.d = if couloir.min > couloir.max {
            vue.e.d
        } else {
            borner(visee.d, couloir.min, couloir.max)
        };
        let p = &mut v.ia.plan;
        // Une file serrée ne laisse pas la place de braquer en avançant : reculer un peu dans la voie la libère.
        if p.recul == 0
            && contourner
            && vue.e.v.abs() < 0.35
            && couloir.avant < 9.
            && file.fusion_libre
            && (visee.d - vue.e.d).abs() > 1.5
            && couloir.arriere > RECUL_DISTANCE + 2.
            && p.recul_essais < RECUL_ESSAIS
        {
            p.recul = 1;
            p.recul_s = vue.e.s;
            p.recul_d = vue.e.d;
            p.recul_debut = course.temps;
            p.recul_essais += 1;
        }
        let recul = self.reculer(&vue, course.temps, couloir.arriere, fixes, v);
        v.ia.degager();
        Some(recul.unwrap_or_else(|| self.piloter(&vue, visee, contourner)))
    }

    /// Rang dans la file, d'après l'ordre réel des voitures. Retient au passage celle qui barre la voie.
    fn file(&self, vue: &Vue, voitures: &[Voiture], v: &mut Voiture) -> File {
        let (stands, e) = (self.stands, &vue.e);
        let mut file = File {
            devant: 0,
            humain_au_garage: false,
            fusion_libre: true,
        };
        for (j, o) in voitures.iter().enumerate().filter(|(j, _)| *j != vue.rang) {
            let oe = &o.etat;
            let ox = self.depuis_entree(oe.s);
            let ds = self.circuit.ecart(e.s, oe.s);
            file.devant += usize::from(self.precede((j, o, ox), (vue.rang, vue.x)));
            file.humain_au_garage |= self.gene_garage(o) && self.au_garage(o, ox);
            let arretee = ds > 0. && (oe.d - e.d).abs() < 2.8 && oe.v.abs() < 0.5;
            if arretee && ds < 30. {
                v.ia.plan.bloqueur = Some(j);
            }
            // Même après un service, une sortie obstruée doit pouvoir rejoindre la piste avant le bout de la voie.
            if arretee && ds < 25. && v.ia.plan.phase == Phase::Sortie {
                v.ia.plan.contourne = true;
            }
            let sur_ligne = if stands.detachee {
                oe.d * self.cote < self.circuit.largeur / 2. + 1.5
            } else {
                (oe.d - stands.d) * self.cote < -1.8
            };
            if sur_ligne && ds > -max(14., (oe.v - vue.vitesse) * 3. + 10.) && ds < 12. {
                file.fusion_libre = false;
            }
        }
        file
    }

    /// Sortie de la voie. `None` quand la voiture a rejoint la course.
    fn quitter(
        &self,
        vue: &Vue,
        file: &mut File,
        bloqueur: Option<Etat>,
        contourner: bool,
        v: &Voiture,
    ) -> Option<Visee> {
        let (c, stands, e, p) = (self.circuit, self.stands, &vue.e, &v.ia.plan);
        // Passé la jonction, céder à une voiture derrière bloquerait les deux files sur la piste.
        if stands.detachee && vue.ici >= self.jonction {
            file.fusion_libre = true;
        }
        let libre = file.fusion_libre;
        let peut_rentrer = if self.separe {
            let marge = if c.ouvert && !stands.detachee {
                0.
            } else {
                vue.long
            };
            vue.ici > stands.fin + marge
        } else {
            contourner || vue.x > stands.fin - stands.debut - 25.
        };
        let mut d = vue.axe;
        if self.separe {
            let part = 1. - rampe(vue.vue, stands.s_box, stands.garage1 + 8.);
            if p.reussi && vue.ici < stands.garage1 + 8. {
                d = vue.axe + (stands.d_box - vue.axe) * part;
            }
            let debut = if stands.detachee {
                self.jonction
            } else {
                stands.fin
            };
            if peut_rentrer && libre {
                d += (vue.ligne - d) * rampe(vue.vue, debut, stands.fin + 8.);
            }
        } else if peut_rentrer && libre {
            d = if contourner {
                min(vue.ligne, 0.)
            } else {
                vue.ligne
            };
        }
        let rejoint = if !self.separe && contourner {
            (e.d - stands.d).abs() > stands.demi + 1.
        } else {
            (e.d - vue.ligne).abs() < 0.6
        };
        let degage = !contourner || !p.vu_stand || vue.x > self.garages()[1] + 12.;
        let passe = !contourner
            || bloqueur.is_none_or(|b| {
                let angle = b.psi + b.beta;
                let marge = vue.long
                    + LONG * c.maths.cos(angle).abs()
                    + LARGE * c.maths.sin(angle).abs()
                    + 2.;
                // Une voiture repartie assez loin n'est plus à dépasser.
                c.ecart(b.s, e.s) > marge
                    || b.v > 2. && c.ecart(e.s, b.s) > max(20., marge + max(0., e.v - b.v) * 3.)
            });
        if e.stands.is_none()
            && p.recul == 0
            && e.v >= 0.
            && peut_rentrer
            && libre
            && rejoint
            && degage
            && passe
            && e.psi.abs() < 0.12
        {
            return None;
        }
        let mut vitesse = if peut_rentrer && libre {
            min(18., self.lire(&c.vitesse, e.s) * vue.adhesion.sqrt() * 0.8)
        } else {
            VITESSE_VOIE
        };
        if self.separe && !libre && vue.ici < stands.fin {
            let arret = if stands.detachee {
                self.jonction - vue.long - 1.
            } else if c.ouvert {
                stands.fin + 5.
            } else {
                stands.mur1 + 5.
            };
            vitesse = min(
                vitesse,
                (2. * vue.deceleration * max(0., arret - vue.ici)).sqrt(),
            );
            if vue.ici >= stands.mur1 - 8. {
                d = if stands.detachee { vue.axe } else { stands.d };
            }
        }
        Some(Visee { d, vitesse })
    }

    /// Approche du box, ou de sa place dans la file.
    fn rejoindre(&self, vue: &Vue, file: &File) -> Visee {
        let (c, stands, e) = (self.circuit, self.stands, &vue.e);
        let attente = file.devant > 0 || file.humain_au_garage;
        let arret = if attente {
            stands.garage0 - INTERVALLE * file.devant.max(1) as f64
        } else {
            (stands.garage0 + stands.garage1) / 2.
        };
        let restant = c.ecart(e.s, arret);
        let mut d = vue.axe;
        let mut marge = MARGE_ARRET;
        if self.separe && !attente {
            d += (stands.d_box - vue.axe) * rampe(vue.vue, stands.s_box - 42., stands.s_box - 7.);
            marge = 0.45;
        }
        let mut vitesse = min(
            VITESSE_VOIE,
            (2. * vue.deceleration * max(0., restant - marge)).sqrt(),
        );
        // Freiner sur la vraie route ; le décalage se fait peu à peu dans la ligne droite.
        if vue.x < -20. {
            vitesse = min(
                self.lire(&c.vitesse, e.s) * vue.adhesion.sqrt() * 0.85,
                (VITESSE_VOIE * VITESSE_VOIE + 2. * (6. * vue.adhesion) * max(0., -vue.x - 25.))
                    .sqrt(),
            );
            let droite = c.ligne_droite.map_or(stands.debut - 230., |z| z.debut);
            let debut = max(droite - stands.debut + 20., -210.);
            let part = borner((vue.x - debut) / max(30., -25. - debut), 0., 1.);
            let bord = if self.separe {
                self.cote * (c.largeur / 2. - 1.6)
            } else {
                stands.d
            };
            d = vue.ligne + (bord - vue.ligne) * part;
        }
        Visee { d, vitesse }
    }

    /// Bords fixes : chaussée, ruban de la bretelle et muret.
    fn bords(&self, vue: &Vue) -> Couloir {
        let (c, stands, cote) = (self.circuit, self.stands, self.cote);
        let demi = c.largeur / 2.;
        let utile = max(0.5, demi - vue.lat - 0.25);
        let bord = if self.separe {
            c.bord_stands(vue.vue, cote)
        } else {
            demi
        };
        let portee = max(utile, bord - vue.lat - 0.20);
        let mut mini = if cote < 0. { -portee } else { -utile };
        let mut maxi = if cote > 0. { portee } else { utile };
        if vue.sur_bretelle && cote * vue.axe > demi + stands.demi + 0.8 {
            // Seul le ruban oblique est revêtu : ne pas viser la pelouse, même libre.
            let garde = min(vue.lat + 0.2, stands.demi + 0.75);
            mini = max(mini, vue.axe - stands.demi - 0.8 + garde);
            maxi = min(maxi, vue.axe + stands.demi + 0.8 - garde);
        }
        if self.separe
            && vue.ici >= stands.mur0 - vue.long
            && vue.ici <= stands.mur1 + vue.long
            && (vue.e.d - stands.d_mur) * cote > 0.
        {
            let butee = stands.d_mur + cote * (0.21 + vue.lat + 0.15);
            if cote > 0. {
                mini = butee;
            } else {
                maxi = butee;
            }
        }
        Couloir {
            min: mini,
            max: maxi,
            avant: f64::INFINITY,
            arriere: f64::INFINITY,
        }
    }

    /// Réduit le couloir et la vitesse selon les autres voitures.
    fn trafic(
        &self,
        vue: &Vue,
        voitures: &[Voiture],
        avancer: bool,
        couloir: &mut Couloir,
        visee: &mut Visee,
    ) {
        let e = &vue.e;
        for (_, o) in voitures.iter().enumerate().filter(|(j, _)| *j != vue.rang) {
            let oe = &o.etat;
            let ds = self.circuit.ecart(e.s, oe.s);
            let [lat, long] = emprise(self.circuit.maths, oe.psi + oe.beta);
            let largeur = vue.lat + lat + 0.4;
            if (oe.d - e.d).abs() < largeur + 0.5 {
                if ds > 0. && oe.v.abs() < 0.5 {
                    couloir.avant = min(couloir.avant, ds - vue.long - long);
                }
                // Une voiture qui arrive derrière interdit le recul avant d'être au contact.
                if ds <= 0. {
                    couloir.arriere =
                        min(couloir.arriere, -ds - vue.long - long - max(0., oe.v) * 2.);
                }
            }
            if ds.abs() < vue.long + long + 2. {
                if oe.d >= e.d {
                    couloir.max = min(couloir.max, oe.d - largeur);
                } else {
                    couloir.min = max(couloir.min, oe.d + largeur);
                }
            }
            let a_la_visee = (oe.d - visee.d).abs();
            if ds > 0. && ds < 160. && (a_la_visee < largeur || (oe.d - e.d).abs() < largeur) {
                let ecart = max(0., ds - vue.long - long - 3.);
                let ov = max(0., oe.v);
                let mut limite = min(
                    ov + ecart * 0.65,
                    (ov * ov + 2. * vue.deceleration * ecart).sqrt(),
                );
                // Couloir visé libre : garder une très faible avance, sans laquelle rien ne braque.
                if avancer && a_la_visee >= largeur {
                    let reel = max(0., ds - vue.long - long - 0.7);
                    limite = max(limite, min(1.5, reel * 0.8));
                }
                visee.vitesse = min(visee.vitesse, limite);
            }
        }
    }

    /// Conduit un recul engagé. `None` : la voiture avance.
    fn reculer(
        &self,
        vue: &Vue,
        temps: f64,
        arriere: f64,
        [mini, maxi]: [f64; 2],
        v: &mut Voiture,
    ) -> Option<Arret> {
        let (e, p) = (&vue.e, &mut v.ia.plan);
        if p.recul == 0 {
            return None;
        }
        let parcouru = max(0., -self.circuit.ecart(p.recul_s, e.s));
        let vitesse = max(0., -e.v);
        let freinage = vitesse * vitesse / 8.;
        let bord_libre = e.d > mini + 0.25 && e.d < maxi - 0.25;
        if p.recul == 1
            && (parcouru + freinage >= RECUL_DISTANCE
                || temps - p.recul_debut >= RECUL_DUREE
                || arriere < freinage + 2.
                || !bord_libre)
        {
            p.recul = 2;
        }
        if p.recul == 2 && e.v >= 0. && e.rapport != -1 {
            p.recul = 0;
            return None;
        }
        let volant = borner(2. * (e.psi + e.beta) - 0.3 * (e.d - p.recul_d), -0.6, 0.6);
        // Au-dessus de 1 m/s, retirer l'autorisation rend au frein son vrai rôle.
        let marche_arriere = p.recul == 1 && vitesse < 1.;
        let gaz = if p.recul == 2 { 0.5 } else { 0. };
        Some(Arret {
            marche_arriere,
            ..Arret::nouveau(gaz, if marche_arriere { 1. } else { 0. }, volant)
        })
    }

    fn piloter(&self, vue: &Vue, visee: Visee, contourner: bool) -> Arret {
        let (c, m, e, vitesse) = (self.circuit, self.circuit.maths, &vue.e, vue.vitesse);
        let mut cible = visee.vitesse;
        let mut ouverture = min(
            if contourner { 0.65 } else { 0.30 },
            maths::asin(m, min(1., 4. / max(vitesse, 1.))),
        );
        if vue.sur_bretelle {
            // La voie détachée s'écarte de la piste sous un angle que le plafond ordinaire ne permet pas de suivre.
            let angle = m.atan2(vue.axe - c.axe_stands(vue.ici), vue.regard);
            ouverture = max(ouverture, angle.abs() + 0.12);
            if angle.abs() > 0.01 {
                cible = min(cible, 4. / m.sin(angle).abs());
            }
        }
        let psi = borner(m.atan2(visee.d - e.d, vue.regard), -ouverture, ouverture);
        let courbure = self.lire(&c.courbure, e.s);
        let k = courbure / max(1. - courbure * e.d, 0.3)
            + 2.2 * (psi - e.psi) * max(vitesse, 5.) / (10. * max(vitesse, 3.));
        let mut volant = volant_pour(e.v, e.cap_av, k);
        // Au pas, le moteur lit le volant comme un angle mécanique : passer peu à peu au braquage géométrique.
        if (self.separe || contourner) && vitesse < 5. {
            let part = borner((5. - vitesse) / 3., 0., 1.);
            let mecanique = borner(
                maths::atan(m, PROFIL.empattement * k) / PROFIL.braquage_meca,
                -1.,
                1.,
            );
            volant += (mecanique - volant) * part;
        }
        if cible < 0.05 {
            Arret::nouveau(0., 1., volant)
        } else if vitesse > cible + 0.15 {
            Arret::nouveau(0., borner((vitesse - cible) * 0.45, 0., 1.), volant)
        } else {
            Arret::nouveau(
                borner((cible - vitesse + 0.15) * 0.35, 0., 0.75),
                0.,
                volant,
            )
        }
    }
}
