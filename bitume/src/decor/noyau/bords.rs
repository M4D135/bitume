//! Bords de route : publicités, passerelles, dangers et leur signalisation, traduits de `poser` dans `src/bords.js`.
//! Le plan vient de [`crate::bords`], tiré avec sa propre graine.
use super::super::calcul::{PI, Vecteur, croix};
use super::super::paysages::secteurs::Secteurs;
use super::super::{Cadre, Lointain, Lot, Objet, Solide, angles, base, cadre, hauteur_route};
use super::arbres::Foret;
use super::lots::{Chantier, boite, cylindre};
use super::mobilier::couverts_du;
use super::outils::{Alea, point_plan};
use super::themes::{CALCAIRE, GALVANISE, Theme};
use crate::bords::{self, Danger, Plan, TypeDanger, bornes, graine_bords, identite};
use crate::circuit::{Ouvrage, Parcours, arrondi, min};

const HAUT: Vecteur = [0., 1., 0.];
const ROUGE: Vecteur = [0.86, 0.12, 0.08];
/// Aluminium brossé du catalogue FERRO.
const ALUMINIUM: f64 = 0.375;

/// Prête à [`crate::bords`] sa vue d'un parcours.
fn vue<R>(c: &Parcours, lire: impl FnOnce(&bords::Circuit) -> R) -> R {
    let zones = |t: &[Ouvrage]| -> Vec<bords::Zone> {
        let zone = |o: &Ouvrage| bords::Zone {
            debut: o.debut,
            fin: o.fin,
        };
        t.iter().map(zone).collect()
    };
    let dangers: Vec<_> = (c.bords.iter())
        .map(|o| Danger {
            genre: match o.genre {
                "fosse" => TypeDanger::Fosse,
                "vide" => TypeDanger::Vide,
                "muret" => TypeDanger::Muret,
                "rochers" => TypeDanger::Rochers,
                _ => TypeDanger::Arbres,
            },
            cote: if o.cote == "G" { -1. } else { 1. },
            debut: o.debut,
            fin: o.fin,
            nom: o.nom.into(),
        })
        .collect();
    let sauts: Vec<_> = (c.sauts.iter())
        .map(|z| bords::Zone {
            debut: z.debut,
            fin: z.fin,
        })
        .collect();
    lire(&bords::Circuit {
        graine: c.graine.unwrap_or(0),
        ovale_des_forges: c.partition == "ovale-des-forges",
        theme: &c.theme,
        n: c.n,
        pas: c.pas,
        longueur: c.longueur,
        largeur: c.largeur,
        courbure: &c.courbure,
        pente: &c.pente,
        ligne_droite: c.ligne_droite.map(|z| bords::Zone {
            debut: z.debut,
            fin: z.fin,
        }),
        stands: c.stands.as_ref().map(|v| bords::Stands {
            cote: v.cote,
            detachee: v.detachee,
            debut: v.debut,
            fin: v.fin,
            mur0: v.mur0,
            mur1: v.mur1,
            garage0: v.garage0,
            garage1: v.garage1,
            d: v.d,
            demi: v.demi,
            d_fond: v.d_fond,
        }),
        couverts: &couverts_du(c),
        ponts: &zones(&c.ponts),
        sauts: &sauts,
        bords: &dangers,
    })
}
/// Publicités et dangers d'un parcours.
pub fn planifier(c: &Parcours) -> Plan {
    vue(c, |v| v.planifier())
}
/// Resserre les limites le long des bords dangereux, dernière étape de la fabrication d'un circuit fermé.
pub fn limiter(c: &mut Parcours) {
    let plan = planifier(c);
    if c.limite_g.est_simple() {
        let simple = |k: &[f64]| k.iter().map(|&v| v as f32).collect::<Vec<_>>();
        let (mut g, mut d) = (simple(&c.limite_g), simple(&c.limite_d));
        vue(c, |v| v.limites(&plan, &mut g, &mut d));
        for (i, (&g, &d)) in g.iter().zip(&d).enumerate() {
            c.limite_g.ecrire(i, g.into());
            c.limite_d.ecrire(i, d.into());
        }
    } else {
        let (mut g, mut d) = (c.limite_g.to_vec(), c.limite_d.to_vec());
        vue(c, |v| v.limites(&plan, &mut g, &mut d));
        (c.limite_g, c.limite_d) = (g.into(), d.into());
    }
}

/// Réglages d'une pose.
struct Peinture {
    /// Tôle des bornes, chevrons et panneaux de danger, écaillée en mode organique.
    tole: f64,
    blanc: Vecteur,
    /// Ni emblème, ni lettres, ni balises de parapet.
    legere: bool,
}
/// Repère d'un panneau : le long, vers le haut, vers la droite de la piste.
type Axes = [Vecteur; 3];

/// Marque peinte sur un panneau : fond, filet, emblème et mot en blocs.
#[allow(clippy::too_many_arguments)]
fn face(
    ch: &Chantier,
    lot: &mut Lot,
    marque: &str,
    centre: Vecteur,
    axes: Axes,
    [long, haut]: [f64; 2],
    cote: f64,
    legere: bool,
) {
    let m = ch.m;
    let identite = identite(marque);
    let [ax, ay, az] = axes;
    let vers = |u: f64, v: f64, e: f64| -> Vecteur {
        std::array::from_fn(|k| centre[k] + ax[k] * u + ay[k] * v - az[k] * cote * e)
    };
    let rot = angles(m, axes);
    let fond = boite(centre, [long, haut, 0.06], rot, 16., identite.fond);
    lot.poser(fond.solide("publicite"), true);
    let filet = boite(
        vers(0., -haut * 0.38, 0.035),
        [long, haut * 0.16, 0.02],
        rot,
        16.,
        identite.accent,
    );
    lot.poser(filet, false);
    if legere {
        return;
    }
    let e = haut * 0.52;
    let x0 = -long / 2. + haut * 0.55;
    let haut_embleme = haut * 0.05;
    // Repère tourné dans le plan du panneau.
    let tourne = |ca: f64, sa: f64| {
        let xr = std::array::from_fn(|k| ca * ax[k] + sa * ay[k]);
        let yr = std::array::from_fn(|k| -sa * ax[k] + ca * ay[k]);
        angles(m, [xr, yr, az])
    };
    let mut embleme = |forme: &'static str, u: f64, s: Vecteur, r: Vecteur| {
        let o = Objet::neuf(
            forme,
            vers(u, haut_embleme, 0.05),
            s,
            r,
            16.,
            identite.accent,
        );
        lot.poser(o, false);
    };
    match identite.embleme {
        nom @ ("disque" | "soleil") => {
            let yy = m.unite(croix(az, ax));
            let forme = if nom == "disque" { "cylinder" } else { "octa" };
            embleme(forme, x0, [e, 0.04, e], angles(m, [ax, az, yy.map(|v| -v)]));
        }
        "losange" => {
            let c45 = std::f64::consts::FRAC_1_SQRT_2;
            embleme("box", x0, [e * 0.7, e * 0.7, 0.03], tourne(c45, c45));
        }
        "chevron" => {
            for sg in [-1., 1.] {
                let r = tourne(m.cos(0.7), m.sin(0.7) * sg);
                embleme("box", x0 + sg * e * 0.18, [e * 0.62, e * 0.2, 0.03], r);
            }
        }
        _ => {
            for b in [-1., 0., 1.] {
                embleme("box", x0 + b * e * 0.3, [e * 0.16, e, 0.03], rot);
            }
        }
    }
    let mut u = x0 + e * 0.75;
    for lettre in identite.lettres.iter().take(5) {
        let largeur = lettre * haut * 1.25;
        if u + largeur > long / 2. - haut * 0.2 {
            break;
        }
        let bloc = boite(
            vers(u + largeur / 2., haut * 0.06, 0.045),
            [largeur, haut * 0.4, 0.02],
            rot,
            16.,
            identite.texte,
        );
        lot.poser(bloc, false);
        u += largeur + haut * 0.09;
    }
}
fn lot_en(p: Vecteur) -> Lot {
    Lot {
        x: p[0],
        z: p[2],
        ..Lot::default()
    }
}
fn ecart(a: Vecteur, b: Vecteur) -> Vecteur {
    std::array::from_fn(|k| b[k] - a[k])
}
fn milieu(a: Vecteur, b: Vecteur) -> Vecteur {
    std::array::from_fn(|k| (a[k] + b[k]) / 2.)
}

impl Chantier<'_, '_> {
    pub fn bords(&mut self, plan: &Plan, foret: &mut Foret, secteurs: Option<&Secteurs>) {
        let peinture = Peinture {
            tole: if self.organique { 24.125 } else { 16. },
            blanc: if self.organique {
                [0.78, 0.77, 0.71]
            } else {
                [0.95, 0.95, 0.92]
            },
            legere: self.leger,
        };
        self.publicites(plan, &peinture);
        let graine = graine_bords(self.c.graine.unwrap_or(0));
        let mut r = Alea::neuf(graine ^ 0x7f4a_7c15);
        for d in &plan.dangers {
            let [i0, i1] = bornes(self.c.pas, d).map(|i| i as i64);
            self.panneau_danger(d, i0, &peinture);
            // k compte les pas de 8 m depuis le début de la portion.
            for (k, i) in (i0..=i1).step_by(4).enumerate() {
                let lot = match d.genre {
                    TypeDanger::Vide | TypeDanger::Muret => Some(self.parapet(d, i, k, &peinture)),
                    TypeDanger::Arbres if k % 2 == 0 => {
                        Some(self.allee(d, i, &peinture, &mut r, foret, secteurs))
                    }
                    TypeDanger::Rochers => self.bloc(d, i, &mut r),
                    TypeDanger::Fosse => Some(self.fosse(d, i, &peinture)),
                    TypeDanger::Arbres => None,
                };
                if let Some(lot) = lot {
                    self.ajouter_bord(lot);
                }
            }
            if matches!(d.genre, TypeDanger::Vide | TypeDanger::Muret) {
                for k in 0..3 {
                    self.chevron(d, i0 + k * 6, &peinture);
                }
            }
        }
    }
    fn place(&self, s: f64) -> Cadre {
        cadre(self.c, arrondi(s / self.c.pas) as i64)
    }
    fn publicites(&mut self, plan: &Plan, peinture: &Peinture) {
        let (c, m, w) = (self.c, self.m, self.w);
        // Bandeaux de 8 m sur les glissières.
        for b in &plan.bandeaux {
            let [p0, p1] = [b.i as i64, b.i as i64 + 4].map(|i| {
                let f = cadre(c, i);
                let l = self.limite(b.cote, f.i);
                let y = hauteur_route(m, &f, b.cote * w, w) - 0.02 * (l - w - 1.2);
                point_plan(&f, b.cote * l, y)
            });
            let dir = ecart(p0, p1);
            let axes = base(m, dir, HAUT);
            let long = m.hypot3(dir[0], dir[1], dir[2]);
            let az = axes[2];
            let centre = [
                (p0[0] + p1[0]) / 2. - az[0] * b.cote * 0.18,
                (p0[1] + p1[1]) / 2. + 1.25,
                (p0[2] + p1[2]) / 2. - az[2] * b.cote * 0.18,
            ];
            let mut lot = lot_en(centre);
            let taille = [long * 0.94, 0.9];
            face(
                self,
                &mut lot,
                b.marque,
                centre,
                axes,
                taille,
                b.cote,
                peinture.legere,
            );
            self.ajouter_bord(lot);
        }
        // Grands panneaux sur deux pieds, derrière la glissière.
        for a in &plan.affiches {
            let f = self.place(a.s);
            let l = self.limite(a.cote, f.i) + 3.5;
            let y = hauteur_route(m, &f, a.cote * w, w) - 0.02 * (l - w - 1.2);
            let p = point_plan(&f, a.cote * l, y);
            let axes = [f.t, HAUT, f.r];
            let rot = angles(m, axes);
            let centre = [p[0], y + 2.2 + 1.4, p[2]];
            let mut lot = lot_en(centre);
            for sg in [-1., 1.] {
                let pied = boite(
                    [p[0] + f.t[0] * sg * 2.6, y + 1.8, p[2] + f.t[2] * sg * 2.6],
                    [0.22, 3.6, 0.22],
                    rot,
                    ALUMINIUM,
                    [0.45, 0.46, 0.47],
                );
                lot.poser(pied.solide("support-publicite"), false);
            }
            let chassis = boite(
                [
                    centre[0] + f.r[0] * a.cote * 0.08,
                    centre[1],
                    centre[2] + f.r[2] * a.cote * 0.08,
                ],
                [7.3, 3.1, 0.08],
                rot,
                ALUMINIUM,
                [0.32, 0.33, 0.34],
            );
            lot.poser(chassis.solide("support-publicite"), false);
            face(
                self,
                &mut lot,
                a.marque,
                centre,
                axes,
                [7., 2.8],
                a.cote,
                peinture.legere,
            );
            lot.loin.push(Lointain::Meme(2));
            self.ajouter_bord(lot);
        }
        for p in &plan.passerelles {
            self.passerelle_publicitaire(self.place(p.s), p.marque, peinture);
        }
    }
    /// Deux pylônes hors des limites et une poutre à 7,4 m, la marque sur ses deux faces.
    fn passerelle_publicitaire(&mut self, f: Cadre, marque: &str, peinture: &Peinture) {
        let (m, w) = (self.m, self.w);
        let y = hauteur_route(m, &f, 0., w);
        let gauche = self.limite(-1., f.i) + 1.2;
        let droite = self.limite(1., f.i) + 1.2;
        let (ax, az) = (f.r, [-f.t[0], 0., -f.t[2]]);
        let rot = angles(m, [ax, HAUT, az]);
        let centre = point_plan(&f, (droite - gauche) / 2., y + 8.2);
        let long = gauche + droite;
        let mut lot = lot_en(centre);
        for d in [-gauche, droite] {
            let p = point_plan(&f, d, y);
            let pylone = boite(
                [p[0], y + 4.4, p[2]],
                [0.6, 8.8, 0.6],
                rot,
                GALVANISE,
                [0.40, 0.41, 0.43],
            );
            lot.poser(pylone.solide("passerelle-publicite"), false);
        }
        let poutre = boite(centre, [long, 1.8, 0.5], rot, GALVANISE, [0.30, 0.31, 0.33]);
        lot.poser(poutre.solide("passerelle-publicite"), false);
        for sens in [-1., 1.] {
            let (axe, normale) = (ax.map(|v| v * sens), az.map(|v| v * sens));
            let devant = [
                centre[0] - normale[0] * 0.3,
                centre[1],
                centre[2] - normale[2] * 0.3,
            ];
            let taille = [min(long - 2., 30.), 1.6];
            let axes = [axe, HAUT, normale];
            face(
                self,
                &mut lot,
                marque,
                devant,
                axes,
                taille,
                1.,
                peinture.legere,
            );
        }
        lot.loin.push(Lointain::Meme(2));
        self.ajouter_bord(lot);
    }

    /// Triangle rouge et blanc 120 m avant le danger : deux coins dos à dos, face aux voitures.
    fn panneau_danger(&mut self, d: &Danger, i0: i64, peinture: &Peinture) {
        let (c, m, w) = (self.c, self.m, self.w);
        let f = cadre(c, i0 - arrondi(120. / c.pas) as i64);
        let l = self.limite(d.cote, f.i) + 1.4;
        let y = hauteur_route(m, &f, d.cote * w, w) - 0.02 * (l - w - 1.2);
        let p = point_plan(&f, d.cote * l, y);
        let mut lot = lot_en(p);
        let pied = cylindre(
            [p[0], y + 1.1, p[2]],
            [0.08, 2.2, 0.08],
            ALUMINIUM,
            [0.55, 0.56, 0.57],
        );
        lot.poser(pied.solide("panneau-danger"), false);
        for (haut, demi, couleur, avance) in
            [(1., 0.58, ROUGE, 0.), (0.62, 0.36, peinture.blanc, 0.03)]
        {
            for sg in [-1., 1.] {
                let x = f.r.map(|v| v * sg);
                let cy = y + 2.35 + (1. - haut) * 0.25;
                let mut coin = Objet::neuf(
                    "wedge",
                    [
                        p[0] + x[0] * demi / 2. - f.t[0] * avance,
                        cy + haut / 2. - 0.5 + 0.5 * (1. - haut),
                        p[2] + x[2] * demi / 2. - f.t[2] * avance,
                    ],
                    [demi, haut, 0.05],
                    angles(m, [x, HAUT, croix(x, HAUT)]),
                    peinture.tole,
                    couleur,
                );
                let bord = haut == 1.;
                if bord {
                    coin = coin.solide("panneau-danger");
                }
                lot.poser(coin, bord);
            }
        }
        self.ajouter_bord(lot);
    }
    /// Parapet de pierre d'un vide, ou muret blanc, à la place de la glissière.
    fn parapet(&self, d: &Danger, i: i64, k: usize, peinture: &Peinture) -> Lot {
        let (c, m, w) = (self.c, self.m, self.w);
        let [p0, p1] = [i, i + 4].map(|i| {
            let f = cadre(c, i);
            let y = hauteur_route(m, &f, d.cote * w, w);
            point_plan(&f, d.cote * (self.limite(d.cote, f.i) + 0.25), y)
        });
        let dir = ecart(p0, p1);
        let rot = angles(m, base(m, dir, HAUT));
        let long = m.hypot3(dir[0], dir[1], dir[2]) + 0.05;
        let (h, mat, couleur, genre) = if d.genre == TypeDanger::Vide {
            (0.75, 23.125, [0.56, 0.54, 0.5], "parapet")
        } else {
            (0.9, 22.375, [0.9, 0.9, 0.88], "muret")
        };
        let centre = [
            (p0[0] + p1[0]) / 2.,
            (p0[1] + p1[1]) / 2. + h / 2.,
            (p0[2] + p1[2]) / 2.,
        ];
        let mut lot = lot_en(centre);
        let mur = boite(centre, [long, h, 0.5], rot, mat, couleur);
        lot.poser(mur.solide(genre), true);
        if !peinture.legere {
            let balise = boite(
                [centre[0], centre[1] + h / 2. + 0.25, centre[2]],
                [0.12, 0.5, 0.12],
                rot,
                peinture.tole,
                if k % 2 == 1 { ROUGE } else { peinture.blanc },
            );
            lot.poser(balise, false);
        }
        lot
    }
    /// Un tronc de l'allée, à portée d'une voiture qui élargit.
    fn allee(
        &self,
        d: &Danger,
        i: i64,
        peinture: &Peinture,
        r: &mut Alea,
        foret: &mut Foret,
        secteurs: Option<&Secteurs>,
    ) -> Lot {
        let (c, m, w) = (self.c, self.m, self.w);
        let resineux =
            |theme: &str| matches!(theme, "montagne" | "pacifique" | "islande" | "baikal");
        let f = cadre(c, i);
        let dd = d.cote * (w + 2.6 + r.tirer() * 3.4);
        // La taille garde le paysage principal, l'essence suit le paysage local.
        let h = if resineux(&c.theme) { 17. } else { 14. } + r.tirer() * 8.;
        let theme = secteurs.map_or(&c.theme, |s| &s.plage(f.i).theme);
        let p = point_plan(&f, dd, hauteur_route(m, &f, dd, w) - 0.3);
        let mut lot = lot_en(p);
        let tronc = Objet {
            detail: Some(1.),
            ..cylindre(
                [p[0], p[1] + h * 0.42, p[2]],
                [h * 0.045, h * 0.84, h * 0.045],
                10.,
                [0.30, 0.22, 0.15],
            )
        };
        lot.poser(tronc.heurtable("tronc"), true);
        let bande = cylindre(
            [p[0], p[1] + 1.1, p[2]],
            [h * 0.047, 0.45, h * 0.047],
            if self.organique { 24. } else { 16. },
            peinture.blanc,
        );
        lot.poser(bande, false);
        let cm = |v: f64| arrondi(v * 100.) as i64 as u32;
        let mut varier = Alea::neuf(
            graine_bords(c.graine.unwrap_or(0))
                ^ cm(p[0]).wrapping_mul(0x9e37_79b1)
                ^ cm(p[2]).wrapping_mul(0x85eb_ca6b),
        );
        let lacet = varier.tirer() * 2. * PI;
        let echelle_x = 0.85 + varier.tirer() * 0.3;
        let echelle_z = 0.85 + varier.tirer() * 0.3;
        let (essence, vert) = if resineux(theme) {
            ("conifere", [0.10, 0.24, 0.11])
        } else {
            ("feuillu", [0.16, 0.30, 0.11])
        };
        let houppe = Objet::neuf(
            "foliage",
            [p[0], p[1] + h * 0.8, p[2]],
            [h * 0.68 * echelle_x, h * 0.4, h * 0.68 * echelle_z],
            [0., lacet, 0.],
            11.,
            vert,
        );
        lot.poser(houppe, true);
        let habitat = foret.ecologie.richesse(p[0], p[2]);
        let sol = self.sol(p[0], p[2]);
        foret.habiller(self, &mut lot, Some(essence), Some(sol), &habitat);
        lot
    }
    /// Bloc rocheux affleurant l'accotement ou la jupe du remblai.
    // L'original tourne le bloc de 6,28 radians au plus, et non d'un tour exact.
    #[allow(clippy::approx_constant)]
    fn bloc(&self, d: &Danger, i: i64, r: &mut Alea) -> Option<Lot> {
        let (c, m, w) = (self.c, self.m, self.w);
        if !(r.tirer() < 0.6) {
            return None;
        }
        let f = cadre(c, i);
        let limite = self.limite(d.cote, f.i);
        let y = hauteur_route(m, &f, d.cote * w, w);
        let dd = d.cote * (w + 2.6 + r.tirer() * 3.6);
        let t = 1.2 + r.tirer() * 1.6;
        let a = r.tirer() * 6.28;
        let e = 0.85 + r.tirer() * 0.3;
        let largeur_herbe = limite + 4. - (w + 1.2);
        let depuis_bord = dd.abs() - (w + 1.2);
        let externe = y - 0.02 * largeur_herbe;
        // Un ouvrage ou une zone de départ imposée conserve sa propre cote.
        let sol = if vue(c, |v| v.interdit(f.s, 0.)) {
            y
        } else if depuis_bord <= largeur_herbe {
            y - 0.015 + (externe - (y - 0.015)) * depuis_bord / largeur_herbe
        } else {
            externe - 0.65 * (depuis_bord - largeur_herbe)
        };
        let p = point_plan(&f, dd, sol - 0.3);
        let forme = if self.organique {
            let graine = c.graine.unwrap_or(0).max(1) ^ (i as u32).wrapping_mul(73_856_093);
            self.lieux.rocher_pour(&c.theme, graine)
        } else {
            "bevel"
        };
        let taille = t * e;
        // La couleur vient de la palette du noyau : une destination prend la roche par défaut.
        let roche = Theme::du_noyau(&c.theme, m)
            .and_then(|th| th.roche)
            .unwrap_or([0.40, 0.37, 0.33]);
        let roc = Objet::neuf(
            forme,
            [p[0], p[1] + taille * 0.3, p[2]],
            [taille * 1.5, taille, taille * 1.15],
            [0., a, 0.],
            if self.organique { CALCAIRE } else { 9. },
            roche.map(|v| min(1., v * e)),
        );
        let mut lot = lot_en(roc.p);
        lot.poser(roc.heurtable("roche"), true);
        Some(lot)
    }
    /// Eau sombre à fleur de l'accotement entre deux berges, et balises blanches à réflecteur rouge.
    fn fosse(&self, d: &Danger, i: i64, peinture: &Peinture) -> Lot {
        let (c, m, w) = (self.c, self.m, self.w);
        let [q0, q1] = [i, i + 4].map(|i| {
            let f = cadre(c, i);
            (f, hauteur_route(m, &f, d.cote * w, w))
        });
        let bande = |dl: f64, large: f64, haut: f64, couleur: Vecteur| {
            let point = |(f, y): &(Cadre, f64)| {
                point_plan(f, d.cote * (w + dl), y - 0.02 * (dl - 1.2) + haut)
            };
            let (p0, p1) = (point(&q0), point(&q1));
            let dir = ecart(p0, p1);
            boite(
                milieu(p0, p1),
                [m.hypot3(dir[0], dir[1], dir[2]) + 0.05, 1., large],
                angles(m, base(m, dir, HAUT)),
                9.,
                couleur,
            )
        };
        let eau = bande(3.6, 1.6, -0.48, [0.07, 0.11, 0.10]);
        let mut lot = lot_en(eau.p);
        lot.poser(eau, true);
        for dl in [2.7, 4.5] {
            let berge = Objet {
                solide: Some(Solide {
                    groupe: 1,
                    surface: Some("herbe"),
                    ..Solide::obstacle("berge-fosse")
                }),
                ..bande(dl, 0.2, -0.46, [0.26, 0.2, 0.13])
            };
            lot.poser(berge, false);
        }
        let (f, y) = &q0;
        let p = point_plan(f, d.cote * (w + 2.6), *y);
        let balise = |h: f64, s: Vecteur, couleur: Vecteur| {
            boite([p[0], y + h, p[2]], s, [0.; 3], peinture.tole, couleur)
        };
        let poteau = balise(0.5, [0.12, 1., 0.12], peinture.blanc);
        lot.poser(poteau.solide("balise-fosse"), false);
        lot.poser(balise(0.85, [0.13, 0.12, 0.13], ROUGE), false);
        lot
    }
    /// Chevron blanc à l'extérieur, au début d'un vide ou d'un muret.
    fn chevron(&mut self, d: &Danger, i: i64, peinture: &Peinture) {
        let (c, m, w) = (self.c, self.m, self.w);
        let f = cadre(c, i);
        let l = self.limite(d.cote, f.i) + 0.9;
        let y = hauteur_route(m, &f, d.cote * w, w);
        let p = point_plan(&f, d.cote * l, y);
        let mut lot = lot_en(p);
        let fond = boite(
            [p[0], y + 1.4, p[2]],
            [1.2, 0.8, 0.05],
            angles(m, [f.t, HAUT, f.r]),
            peinture.tole,
            [0.08, 0.08, 0.09],
        );
        lot.poser(fond.solide("chevron-bord"), true);
        for sg in [-1., 1.] {
            let (ca, sa) = (m.cos(0.8), m.sin(0.8) * sg);
            let axe = [ca * f.t[0], sa, ca * f.t[2]];
            let dessus = [-sa * f.t[0], ca, -sa * f.t[2]];
            let barre = boite(
                [
                    p[0] - f.r[0] * d.cote * 0.04,
                    y + 1.4 + sg * 0.14,
                    p[2] - f.r[2] * d.cote * 0.04,
                ],
                [0.46, 0.1, 0.03],
                angles(m, [axe, dessus, f.r]),
                peinture.tole,
                peinture.blanc,
            );
            lot.poser(barre, false);
        }
        self.ajouter_bord(lot);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::circuit::{Maths, Options, creer};
    #[test]
    fn les_limites_ne_font_que_se_resserrer() {
        let mut c = creer(4, &Options::default(), Maths::V8).expect("circuit");
        let avant = c.limite_g.to_vec();
        limiter(&mut c);
        assert!(c.limite_g.iter().zip(&avant).all(|(a, b)| a <= b));
        let plan = planifier(&c);
        limiter(&mut c);
        assert_eq!(plan, planifier(&c));
    }
}
