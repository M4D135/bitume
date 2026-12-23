//! Galeries, tunnels, colline rocheuse qui les couvre et portails.
use super::super::calcul::{Vecteur, inclinaison};
use super::super::{Cadre, Lot, Objet, Solide, angles, base, hauteur_route};
use super::lots::{Chantier, boite};
use super::mobilier::couverts_du;
use super::outils::{cadre_ouvrage, cap_rot, hache, point_plan};
use crate::circuit::{max, min};
use crate::couverts::{self, Couvert, Genre, Trace};

/// Longueur d'un tronçon, en échantillons.
const PAS: f64 = 3.;
const BETON: Vecteur = [0.50, 0.50, 0.48];
const VOUTE: Vecteur = [0.22, 0.22, 0.23];
const SOL: Vecteur = [0.20, 0.20, 0.205];
const LIGNE: Vecteur = [0.82, 0.82, 0.78];
const ROCHES: [Vecteur; 3] = [[0.43, 0.41, 0.38], [0.36, 0.35, 0.33], [0.48, 0.46, 0.42]];

/// Un tunnel, en indices d'échantillon qui peuvent être fractionnaires.
#[derive(Clone, Copy)]
struct Tunnel {
    debut: f64,
    fin: f64,
    /// Demi-largeur et hauteur intérieures.
    mur: f64,
    hauteur: f64,
    /// Ouvrage déclaré avec son type ; le tunnel historique garde sa géométrie.
    type_declare: bool,
}
impl Tunnel {
    /// Le revêtement monte de 4 cm sur six mètres après chaque portail.
    fn rehausse(&self, j: f64, pas: f64) -> f64 {
        let u = max(0., min(1., min(j - self.debut, self.fin - j) * pas / 6.));
        0.002 + 0.038 * u * u * (3. - 2. * u)
    }
}
/// Tronçon entre deux sections, avec les prolongements qui ferment les joints d'une courbe.
struct Troncon {
    i: f64,
    suivant: f64,
    f0: Cadre,
    f1: Cadre,
    y0: f64,
    y1: f64,
    axe: Vecteur,
    longueur: f64,
    joints: [f64; 2],
    ajouts: [f64; 2],
}
fn dedans(o: Objet) -> Objet {
    Objet {
        dehors: Some(false),
        ..o
    }
}
fn revetement(o: Objet) -> Objet {
    Objet {
        surface: Some("object"),
        ..dedans(o)
    }
}
fn piste(o: Objet) -> Objet {
    Objet {
        solide: Some(Solide {
            groupe: 1,
            surface: Some("piste"),
            ..Solide::obstacle("sol-tunnel")
        }),
        ..revetement(o)
    }
}

impl Chantier<'_, '_> {
    /// Rend les lampes des ouvrages, ou `None` sans aucun ouvrage.
    pub fn couverts(&mut self) -> Option<Vec<Vecteur>> {
        let c = self.c;
        let ouvrages = couverts_du(c);
        if ouvrages.is_empty() {
            return None;
        }
        let mut lampes = Vec::new();
        for (rang, t) in ouvrages.iter().enumerate() {
            if t.genre == Some(Genre::Galerie) {
                self.galerie(t, &mut lampes);
                continue;
            }
            let debut = t.debut / c.pas;
            let source = c.couverts.get(rang).or(c.tunnel.as_ref());
            let tunnel = Tunnel {
                debut,
                fin: (t.debut + couverts::longueur(c.longueur, t)) / c.pas,
                mur: t.mur,
                hauteur: t.hauteur,
                type_declare: source.is_some_and(|o| o.genre == "tunnel"),
            };
            let mut i = debut;
            while i < tunnel.fin {
                self.troncon(&tunnel, i, &mut lampes);
                i += PAS;
            }
            self.colline(&tunnel);
            self.portails(&tunnel);
        }
        Some(lampes)
    }
    fn galerie(&mut self, t: &Couvert, lampes: &mut Vec<Vecteur>) {
        let c = self.c;
        let trace = Trace {
            n: c.n,
            pas: c.pas,
            longueur: c.longueur,
            ouvert: c.ouvert,
            explicite: c.genre == crate::circuit::Genre::TraceExplicite,
            x: &c.x,
            y: &c.y,
            z: &c.z,
            cap: &c.cap,
            devers: &c.devers,
        };
        // L'original refuse un ouvrage invalide par une exception ; ici, il reste sans galerie.
        let Ok(galerie) = couverts::construire_galerie(&trace, t) else {
            return;
        };
        for lot in galerie.lots {
            let objets = lot.objets.iter().map(|b| Objet {
                emission: b.emission,
                dehors: Some(true),
                surface: Some("object"),
                solide: b.solide.map(|s| Solide {
                    genre: s.genre,
                    groupe: s.groupe,
                    surface: s.surface,
                    maillage: None,
                }),
                ..boite(b.p, b.s, b.r, b.matiere, b.couleur)
            });
            self.ajouter(Lot::repris(objets.collect(), usize::MAX, lot.x, lot.z));
        }
        lampes.extend(galerie.lampes);
    }

    /// Sol, murs, bandes, lampes et voûte d'un tronçon de trois échantillons.
    fn troncon(&mut self, t: &Tunnel, i: f64, lampes: &mut Vec<Vecteur>) {
        let (c, m, w) = (self.c, self.m, self.w);
        let suivant = min(i + PAS, t.fin);
        let (f0, f1) = (cadre_ouvrage(c, i), cadre_ouvrage(c, suivant));
        let (y0, y1) = (hauteur_route(m, &f0, 0., w), hauteur_route(m, &f1, 0., w));
        let (a0, a1) = (point_plan(&f0, 0., y0), point_plan(&f1, 0., y1));
        let axe = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]];
        let joint = |dx: f64, dz: f64| {
            let angle = (m.atan2(dx * axe[2] - dz * axe[0], dx * axe[0] + dz * axe[2])).abs();
            if angle < 1e-7 {
                0.
            } else {
                m.tan(min(angle / 2., 0.45))
            }
        };
        let joint0 = if i > t.debut {
            let avant = cadre_ouvrage(c, max(t.debut, i - PAS));
            joint(f0.x - avant.x, f0.z - avant.z)
        } else {
            0.
        };
        let joint1 = if suivant < t.fin {
            let apres = cadre_ouvrage(c, min(t.fin, suivant + PAS));
            joint(apres.x - f1.x, apres.z - f1.z)
        } else {
            0.
        };
        let q = Troncon {
            i,
            suivant,
            f0,
            f1,
            y0,
            y1,
            axe,
            longueur: m.hypot3(axe[0], axe[1], axe[2]),
            joints: [joint0, joint1],
            ajouts: [joint0, joint1].map(|j| (t.mur + 0.7) * j),
        };
        let mut lot = Lot {
            x: f0.x,
            z: f0.z,
            ..Lot::default()
        };
        if t.type_declare && self.dalles_fines(t, &q) {
            self.sol_fin(t, &q, &mut lot);
        } else {
            self.sol_simple(t, &q, &mut lot);
        }
        let [ajout0, ajout1] = q.ajouts;
        let long = q.longueur + 0.05 + ajout0 + ajout1;
        let translation = (ajout1 - ajout0) / (2. * q.longueur);
        for cote in [-1., 1.] {
            self.mur(t, &q, cote, long, &mut lot, lampes);
        }
        let c0 = point_plan(&f0, 0., y0 + t.hauteur + 0.35);
        let c1 = point_plan(&f1, 0., y1 + t.hauteur + 0.35);
        let dir = [c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]];
        let voute = boite(
            std::array::from_fn(|k| (c0[k] + c1[k]) / 2. + axe[k] * translation),
            [long, 0.7, 2. * t.mur + 1.4],
            inclinaison(m, dir),
            3.,
            VOUTE,
        );
        lot.poser(dedans(voute).solide("voute-tunnel"), true);
        self.ajouter(lot);
    }
    /// Près des portails, et dès que la courbe, le dévers ou la pente varient, une dalle de 6 m ferait une marche.
    fn dalles_fines(&self, t: &Tunnel, q: &Troncon) -> bool {
        let (c, m) = (self.c, self.m);
        let virage = q.f1.a - q.f0.a;
        // `c.pente?.[i] || 0`
        let pente = Some(c.pente.lire(q.f0.i))
            .filter(|p| !p.is_nan())
            .unwrap_or(0.);
        (t.fin - q.suivant) * c.pas < 18.
            || (q.i - t.debut) * c.pas < 18.
            || (q.f1.devers - q.f0.devers).abs() > 0.0015
            || (m.atan2(m.sin(virage), m.cos(virage))).abs() > 0.004
            || ((q.y1 - q.y0) / max(1e-6, q.longueur) - pente).abs() > 0.002
    }
    fn sol_fin(&self, t: &Tunnel, q: &Troncon, lot: &mut Lot) {
        let (c, m, w) = (self.c, self.m, self.w);
        let portail = (t.fin - q.suivant) * c.pas < 14. || (q.i - t.debut) * c.pas < 14.;
        let pas = if portail { 0.5 } else { 1. } / c.pas;
        let nombre = max(1., ((q.suivant - q.i) / pas).ceil()) as u32;
        let mat = if self.organique { 21. } else { 7. };
        for partie in 0..nombre {
            let station = |k: u32| q.i + (q.suivant - q.i) * f64::from(k) / f64::from(nombre);
            let (j0, j1) = (station(partie), station(partie + 1));
            let (q0, q1) = (cadre_ouvrage(c, j0), cadre_ouvrage(c, j1));
            let (h0, h1) = (t.rehausse(j0, c.pas), t.rehausse(j1, c.pas));
            let (y0, y1) = (hauteur_route(m, &q0, 0., w), hauteur_route(m, &q1, 0., w));
            let dir = [q1.x - q0.x, y1 + h1 - y0 - h0, q1.z - q0.z];
            let longueur = m.hypot3(dir[0], dir[1], dir[2]);
            let horizontale = m.hypot(dir[0], dir[2]);
            let devers = (q0.devers + q1.devers) / 2.;
            let normale = [
                -m.sin(devers) * dir[2] / horizontale,
                m.cos(devers),
                m.sin(devers) * dir[0] / horizontale,
            ];
            let axes = base(m, dir, normale);
            let rot = angles(m, axes);
            // Le bord de la section commune, projeté sur l'axe réel de la dalle.
            let debord = |q: &Cadre| {
                t.mur
                    * (q.r[0] * axes[0][0] - m.sin(q.devers) * axes[0][1] + q.r[2] * axes[0][2])
                        .abs()
            };
            let extension0 = if j0 > t.debut { debord(&q0) } else { 0. };
            let extension1 = if j1 < t.fin { debord(&q1) } else { 0. };
            let taille = longueur + 0.02 + extension0 + extension1;
            let decalage = (extension1 - extension0) / 2.;
            // Une dalle sur deux monte de 0,8 mm : leurs recouvrements ne scintillent pas.
            let leve = if partie % 2 == 1 { 0.0008 } else { 0. };
            let dessus = [
                (q0.x + q1.x) / 2.,
                (y0 + y1 + h0 + h1) / 2. + leve,
                (q0.z + q1.z) / 2.,
            ];
            let centre: Vecteur = std::array::from_fn(|k| dessus[k] + decalage * axes[0][k]);
            let sol = boite(
                std::array::from_fn(|k| centre[k] - 0.05 * axes[1][k]),
                [taille, 0.1, 2. * t.mur],
                rot,
                mat,
                SOL,
            );
            lot.poser(piste(sol), true);
            for cote in [-1., 1.] {
                let p = std::array::from_fn(|k| {
                    dessus[k] + cote * (w - 0.15) * axes[2][k] + 0.006 * axes[1][k]
                });
                let ligne = boite(p, [longueur + 0.04, 0.02, 0.26], rot, 7., LIGNE);
                lot.poser(revetement(ligne), false);
            }
        }
    }
    fn sol_simple(&self, t: &Tunnel, q: &Troncon, lot: &mut Lot) {
        let (c, m, w) = (self.c, self.m, self.w);
        let (f0, f1, axe) = (&q.f0, &q.f1, q.axe);
        let [ajout0, ajout1] = q.ajouts;
        let normale = [
            m.sin(f0.devers) * f0.r[0],
            m.cos(f0.devers),
            m.sin(f0.devers) * f0.r[2],
        ];
        let mat = if self.organique { 21. } else { 7. };
        let bandes = if t.type_declare {
            let (h0, h1) = (t.rehausse(q.i, c.pas), t.rehausse(q.suivant, c.pas));
            let axe_sol = [axe[0], axe[1] + h1 - h0, axe[2]];
            let norme = m.hypot3(axe_sol[0], axe_sol[1], axe_sol[2]);
            let axes = base(m, axe_sol, normale);
            let decalage = (ajout1 - ajout0) / (2. * norme);
            let (a0, a1) = (point_plan(f0, 0., q.y0), point_plan(f1, 0., q.y1));
            let milieu = [
                (a0[0] + a1[0]) / 2.,
                (q.y0 + q.y1 + h0 + h1) / 2.,
                (a0[2] + a1[2]) / 2.,
            ];
            let dessus: Vecteur = std::array::from_fn(|k| milieu[k] + axe_sol[k] * decalage);
            let sol = boite(
                std::array::from_fn(|k| dessus[k] - 0.05 * axes[1][k]),
                [norme + 0.05 + ajout0 + ajout1, 0.1, 2. * t.mur],
                angles(m, axes),
                mat,
                SOL,
            );
            let bandes = [-1., 1.].map(|cote| {
                std::array::from_fn(|k| {
                    dessus[k] + cote * (w - 0.15) * axes[2][k] + 0.005 * axes[1][k]
                })
            });
            lot.poser(piste(sol), true);
            bandes
        } else {
            let translation = (ajout1 - ajout0) / (2. * q.longueur);
            let milieu = |d: f64, h: f64| -> Vecteur {
                let p = point_plan(f0, d, (q.y0 + q.y1) / 2. + h);
                let r = point_plan(f1, d, 0.);
                [
                    (p[0] + r[0]) / 2. + axe[0] * translation,
                    p[1] + axe[1] * translation,
                    (p[2] + r[2]) / 2. + axe[2] * translation,
                ]
            };
            let sol = boite(
                milieu(0., -0.01),
                [q.longueur + 0.05 + ajout0 + ajout1, 0.1, 2. * t.mur],
                angles(m, base(m, axe, normale)),
                mat,
                SOL,
            );
            lot.poser(piste(sol), true);
            [-1., 1.].map(|cote| milieu(cote * (w - 0.15), 0.045))
        };
        let (long, rot) = lot
            .objets
            .last()
            .map_or((0., [0.; 3]), |sol| (sol.s[0], sol.r));
        for p in bandes {
            let ligne = boite(p, [long, 0.02, 0.26], rot, 7., LIGNE);
            lot.poser(revetement(ligne), false);
        }
    }
    fn mur(
        &self,
        t: &Tunnel,
        q: &Troncon,
        cote: f64,
        long: f64,
        lot: &mut Lot,
        lampes: &mut Vec<Vecteur>,
    ) {
        let m = self.m;
        let (r, h) = (q.f0.r, t.hauteur);
        let p0 = point_plan(&q.f0, cote * (t.mur + 0.3), q.y0);
        let p1 = point_plan(&q.f1, cote * (t.mur + 0.3), q.y1);
        let dir = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
        let rot = inclinaison(m, dir);
        let [joint0, joint1] = q.joints;
        let (long, translation) = if joint0 > 0. || joint1 > 0. {
            let longueur = m.hypot3(dir[0], dir[1], dir[2]);
            (
                longueur + 0.05 + 0.3 * (joint0 + joint1),
                0.3 * (joint1 - joint0) / (2. * longueur),
            )
        } else {
            (long, 0.)
        };
        let p: Vecteur = std::array::from_fn(|k| (p0[k] + p1[k]) / 2. + dir[k] * translation);
        let mur = boite(
            [p[0], p[1] + h / 2. - 0.2, p[2]],
            [long, h + 0.4, 0.6],
            rot,
            3.,
            BETON,
        );
        lot.poser(dedans(mur).solide("mur-tunnel"), true);
        let devant = |d: f64, h: f64| [p[0] - r[0] * cote * d, p[1] + h, p[2] - r[2] * cote * d];
        let bande = boite(
            devant(0.32, 0.9),
            [long, 0.14, 0.02],
            rot,
            16.,
            [0.85, 0.72, 0.2],
        );
        lot.poser(dedans(bande), false);
        // Une lampe tous les 12 m de chaque côté, en quinconce.
        let rang = crate::circuit::arrondi((q.i - t.debut) / PAS) as i64;
        if (rang + if cote > 0. { 0 } else { 2 }) % 4 == 0 {
            let lampe = boite(
                [
                    p[0] - r[0] * cote * 0.34,
                    p[1] + h - 0.6,
                    p[2] - r[2] * cote * 0.34,
                ],
                [1.1, 0.16, 0.08],
                rot,
                5.,
                [1., 0.86, 0.58],
            );
            lot.poser(dedans(lampe).emission(2.4), true);
            lampes.push([
                p[0] - r[0] * cote * 1.2,
                p[1] + h - 0.9,
                p[2] - r[2] * cote * 1.2,
            ]);
        }
    }

    /// Rocher du paysage, ou la forme historique.
    fn roche(&self, graine: u32, historique: &'static str) -> &'static str {
        if self.organique {
            self.lieux.rocher_pour(&self.c.theme, self.graine ^ graine)
        } else {
            historique
        }
    }
    /// Crête posée sur la voûte et flancs posés au sol contre les murs. Rien ne dépasse à l'intérieur.
    fn colline(&mut self, t: &Tunnel) {
        let (c, m, w) = (self.c, self.m, self.w);
        let mat = if self.organique { 23. } else { 9. };
        let couleur = |x: f64| ROCHES[(x.floor() as i64).rem_euclid(3) as usize];
        let sur_sol = |x: f64, z: f64, defaut: f64| {
            let y = self.terrain.sol(x, z);
            if y.is_finite() { y } else { defaut }
        };
        let mut lots = Vec::new();
        let mut i = t.debut - 10.;
        while i <= t.fin + 10. {
            let part = (i - t.debut) / (t.fin - t.debut);
            let interieur = i >= t.debut + 4. && i <= t.fin - 4.;
            let p = 1. - m.puissance(min(1., (2. * part - 1.).abs()), 4.);
            let sommet = 15. + 14. * p;
            let recul = if i < t.debut || i > t.fin {
                let dehors = if i < t.debut { t.debut - i } else { i - t.fin };
                min(dehors, 10.) / 10.
            } else {
                0.
            };
            let f = cadre_ouvrage(c, i);
            let y = hauteur_route(m, &f, 0., w);
            let h = |k: f64| hache(i, k, f64::from(self.graine) + 101.);
            // `i | 0` : l'indice tronqué.
            let entier = i as i64 as u32;
            let mut objets = Vec::new();
            if i >= t.debut + 3. && i <= t.fin - 3. {
                let haut = sommet - 0.5 + 3. * h(1.) - (t.hauteur + 0.7);
                let forme = self.roche(entier.wrapping_mul(73_856_093), "bevel");
                objets.push(Objet::neuf(
                    forme,
                    point_plan(&f, (h(2.) - 0.5) * 4., y + t.hauteur + 0.7 + haut / 2.),
                    [12. + 4. * h(3.), haut, 2. * t.mur + 8.],
                    inclinaison(m, f.t),
                    mat,
                    couleur(i),
                ));
                if h(4.) > 0.45 {
                    let forme = self.roche(entier.wrapping_mul(19_349_663), "octa");
                    let p = point_plan(&f, (h(5.) - 0.5) * 16., 0.);
                    let sol = sur_sol(p[0], p[2], f64::NEG_INFINITY);
                    let s = [9. + 6. * h(7.), 5. + 6. * h(8.), 8. + 6. * h(9.)];
                    let r = [h(11.) * 0.5, h(12.) * 6.3, h(13.) * 0.5];
                    // L'inclinaison fait plonger les coins : la base monte d'autant au-dessus de la voûte.
                    let chute = s[0] / 2. * m.sin(r[2]).abs() + s[2] / 2. * m.sin(r[0]).abs() + 0.3;
                    let base = max(sol - 1.2, y + t.hauteur + 0.7 + chute);
                    objets.push(Objet::neuf(
                        forme,
                        [p[0], base + s[1] / 2., p[2]],
                        s,
                        r,
                        mat,
                        couleur(i + 1.),
                    ));
                }
            }
            for cote in [-1., 1.] {
                let droite = u32::from(cote > 0.);
                let limite = self.limite(cote, f.i);
                let mut lateral = t.mur + if self.organique { 2.4 } else { 0.6 };
                for k in 0..4_u32 {
                    let rang = f64::from(k);
                    let large = 9. + 6. * h(10. + 2. * rang + f64::from(droite));
                    let centre = lateral + large / 2.;
                    lateral += large * 0.8;
                    // La première colonne ne tient que dedans ; dehors, les autres restent loin de la piste.
                    if !interieur && (k == 0 || centre - large / 2. - 3. < limite + 2.) {
                        continue;
                    }
                    let profil =
                        sommet * (1. - m.puissance(centre / 54., 2.)) + 4. * (h(20. + rang) - 0.5);
                    let haut = max(3., profil * (1. - 0.5 * recul));
                    let (lacet, penche) = if k > 0 {
                        ((h(30. + rang) - 0.5) * 0.7, (h(40. + rang) - 0.5) * 0.3)
                    } else {
                        (0., 0.)
                    };
                    let avant = [m.cos(f.a + lacet), 0., m.sin(f.a + lacet)];
                    let dessus = [f.r[0] * penche * cote, 1., f.r[2] * penche * cote];
                    let pointu = k >= 2 && h(60. + rang) > 0.5;
                    let graine = (entier.wrapping_mul(13))
                        .wrapping_add(k * 7 + droite)
                        .wrapping_mul(83_492_791);
                    let forme = self.roche(graine, if pointu { "octa" } else { "bevel" });
                    let p = point_plan(&f, cote * centre, 0.);
                    // La colonne contre le mur se cale à la chaussée, les autres au terrain.
                    let sol = if k > 0 || !interieur {
                        sur_sol(p[0], p[2], y)
                    } else {
                        y
                    };
                    let base_flanc = sol - 2.;
                    let leve = if pointu { haut * 0.2 } else { 0. };
                    let etire = |v: f64| if pointu { v } else { 1. };
                    objets.push(Objet::neuf(
                        forme,
                        point_plan(&f, cote * centre, base_flanc + (haut + 2.) / 2. + leve),
                        [
                            11. + 5. * h(50. + rang),
                            (haut + 2.) * etire(1.5),
                            large * etire(1.3),
                        ],
                        angles(m, base(m, avant, dessus)),
                        mat,
                        couleur(i + rang + f64::from(droite)),
                    ));
                }
            }
            if !objets.is_empty() {
                let objets = objets.into_iter().map(|o| o.solide("roche-tunnel"));
                lots.push(Lot::repris(objets.collect(), usize::MAX, f.x, f.z));
            }
            i += 5.;
        }
        for lot in lots {
            self.ajouter(lot);
        }
    }
    /// Façade de roche percée à la taille de la voûte, encadrée de béton, à chaque bout.
    fn portails(&mut self, t: &Tunnel) {
        let (c, m, w) = (self.c, self.m, self.w);
        let mat = if self.organique { 23. } else { 9. };
        let epais = if self.organique { 7.5 } else { 3. };
        for (i, sens) in [(t.debut, -1.), (t.fin, 1.)] {
            let f = cadre_ouvrage(c, i);
            let y = hauteur_route(m, &f, 0., w);
            let rot = cap_rot(f.a);
            let devant = |d: f64, h: f64| {
                let p = point_plan(&f, d, y + h);
                [
                    p[0] + f.t[0] * sens * 1.75,
                    p[1],
                    p[2] + f.t[2] * sens * 1.75,
                ]
            };
            let mut objets = Vec::new();
            for cote in [-1., 1.] {
                let graine = if sens > 0. { 17 } else { 31 } ^ if cote > 0. { 5 } else { 11 };
                objets.push(Objet::neuf(
                    self.roche(graine, "bevel"),
                    point_plan(&f, cote * (t.mur + 7.6), y + 7.5),
                    [epais, 15.5, 14.],
                    rot,
                    mat,
                    ROCHES[0],
                ));
                objets.push(boite(
                    devant(cote * (t.mur + 0.4), t.hauteur / 2. - 0.05),
                    [0.5, t.hauteur + 0.1, 0.8],
                    rot,
                    3.,
                    BETON,
                ));
            }
            objets.push(Objet::neuf(
                self.roche(if sens > 0. { 53 } else { 71 }, "bevel"),
                point_plan(&f, 0., y + t.hauteur + 4.5),
                [epais, 7., 2. * t.mur + 28.],
                rot,
                mat,
                ROCHES[1],
            ));
            objets.push(boite(
                devant(0., t.hauteur + 0.8),
                [0.5, 1.6, 2. * t.mur + 2.4],
                rot,
                3.,
                BETON,
            ));
            let objets = objets.into_iter().map(|o| o.solide("portail-tunnel"));
            self.ajouter(Lot::repris(objets.collect(), usize::MAX, f.x, f.z));
        }
    }
}
