//! Forêts, hameaux lointains et rochers, propres à chaque paysage.
use super::super::Lointain;
use super::super::batiments::{Maison, Site};
use super::super::calcul::{PI, Vecteur, maximum, minimum};
use super::super::{Cadre, Lot, Objet, Proche, cadre};
use super::arbres::{Foret, arbre, parties, seuil_de_futaie};
use super::lots::{Chantier, boite, cylindre};
use super::mobilier::couverts_du;
use super::outils::{Alea, fbm, hache, melange, point_plan};
use super::themes::CALCAIRE;
use crate::circuit::{max, min};
use crate::couverts;

/// Neige posée sur les rochers.
const NEIGE: Vecteur = [0.90, 0.93, 0.96];
/// Argile du catalogue FERRO.
const ARGILE: f64 = 24.875;

/// Réglages du peuplement.
#[derive(Clone, Copy, Debug)]
pub(super) struct Reglages {
    /// Nombre d'arbres imposé.
    pub arbres: Option<f64>,
    pub cinema: bool,
    pub ovale: bool,
}
/// Rocher ou butte : place, dimensions et angle.
struct Bloc {
    x: f64,
    z: f64,
    largeur: f64,
    profondeur: f64,
    a: f64,
}

impl<'a> Chantier<'_, 'a> {
    fn loin_du_depart(&self, i: usize) -> f64 {
        self.c.ecart(0., i as f64 * self.c.pas).abs()
    }
    /// Trop près de la piste, ou de la ligne de départ et de ses tribunes.
    fn gene(&self, q: Proche, piste: f64, [rayon, depart]: [f64; 2]) -> bool {
        q.i.is_some_and(|i| q.d < piste || self.loin_du_depart(i) < rayon && q.d < depart)
    }
    /// Altitude sous toute l'emprise d'un bloc, enfoui de `centre` au milieu et de `coins` à ses angles.
    fn pied(&self, b: &Bloc, centre: f64, coins: f64) -> f64 {
        let m = self.m;
        let (co, si) = (m.cos(b.a), m.sin(b.a));
        let mut bas = self.sol(b.x, b.z) - centre;
        for dx in [-b.largeur / 2., b.largeur / 2.] {
            for dz in [-b.profondeur / 2., b.profondeur / 2.] {
                let sol = self.sol(b.x + dx * co + dz * si, b.z - dx * si + dz * co);
                bas = min(bas, sol - coins);
            }
        }
        bas
    }
    fn station(&self, r: &mut Alea) -> Cadre {
        cadre(self.c, (r.tirer() * self.c.n as f64).floor() as i64)
    }

    pub fn peupler(
        &mut self,
        foret: &mut Foret,
        reglages: &Reglages,
        maisons: Option<&mut Vec<Maison<'a>>>,
    ) {
        let th = self.theme;
        self.boiser(foret, reglages);
        if th.pacifique {
            self.grands_coniferes(foret, reglages);
            self.ecueils();
        }
        let isole = reglages.ovale || self.c.id == "marseille";
        if !(isole || th.volcanique || th.aride || th.karstique || th.pacifique) {
            self.hameaux(maisons);
        }
        if th.montagnes {
            self.eboulis();
        }
        if th.volcanique {
            self.basaltes();
        }
        if th.aride {
            self.gres();
        }
        if th.karstique {
            self.eperons();
        }
    }
    /// Arbres le long de la piste, puis sur tout le terrain.
    fn boiser(&mut self, foret: &mut Foret, reglages: &Reglages) {
        let (c, th) = (self.c, self.theme);
        let dense = self.organique && !self.leger && reglages.arbres.is_none();
        let nu = reglages.ovale || c.id == "marseille" || th.volcanique || th.aride || th.pacifique;
        let mut plafond = match reglages.arbres {
            _ if nu => 0.,
            Some(n) => n,
            None => match (th.karstique, dense) {
                (true, true) => 460.,
                (true, false) => 160.,
                (false, true) => 4400.,
                (false, false) => 2600.,
            },
        };
        if reglages.cinema && reglages.arbres.is_none() {
            plafond = min(plafond, if th.karstique { 260. } else { 1400. });
        }
        let mut pas = if dense { 4 } else { 7 };
        if th.karstique {
            // Le petit budget du karst se répartit sur tout le tour.
            pas = pas.max(c.n.div_ceil(if dense { 180 } else { 72 }));
        }
        let (ecart, abords) = if dense {
            (19., [180., 44.])
        } else {
            (30., [320., 90.])
        };
        let g = f64::from(self.graine);
        let couverts = couverts_du(c);
        let tunnel = |q: &Proche| {
            q.i.is_some_and(|i| {
                q.d < 48. && couverts::dans_tunnel(c.longueur, &couverts, i as f64 * c.pas, 6.)
            })
        };
        let convient = |ch: &Self, y: f64| {
            !(th.eau.is_some_and(|eau| y < eau + 2.5)
                || th.montagnes && y > if dense { 310. } else { 160. }
                || ch.theme.pacifique)
        };
        let recul = match (dense, reglages.cinema) {
            (true, true) => 20.,
            (true, false) => 21.,
            (false, _) => 40.,
        };
        let etendue = match (reglages.cinema, dense) {
            (true, _) => 82.,
            (false, true) => 135.,
            (false, false) => 150.,
        };
        let mut nombre = 0.;
        for i in (0..c.n).step_by(pas) {
            if !(nombre < plafond) {
                break;
            }
            let f = cadre(c, i as i64);
            let i = i as f64;
            for cote in [-1., 1.] {
                // Une place prise en fait essayer une autre, plus près ou plus loin.
                for essai in 0..3 {
                    let essai = f64::from(essai);
                    let d = recul + hache(i * 3. + essai, cote + 5., g + 57.) * etendue;
                    let glisse = (hache(i, cote + essai + 7., g + 71.) - 0.5) * 12.;
                    let p = point_plan(&f, cote * d, 0.);
                    let (x, z) = (p[0] + f.t[0] * glisse, p[2] + f.t[2] * glisse);
                    let q = self.index.interroger(x, z, 120.);
                    if self.gene(q, ecart, abords) || tunnel(&q) {
                        continue;
                    }
                    let y = self.sol(x, z);
                    if !convient(self, y) {
                        continue;
                    }
                    self.semer(foret, x, y, z, q);
                    nombre += 1.;
                    break;
                }
            }
        }
        let [x0, z0, x1, z1] = self.terrain.bornes;
        let pas = if dense { 9. } else { 11. };
        let mut z = z0 + 40.;
        while z < z1 - 40. && nombre < plafond {
            let mut x = x0 + 40.;
            while x < x1 - 40. && nombre < plafond {
                let jx = x + (hache(x, z, g) - 0.5) * pas * 0.9;
                let jz = z + (hache(z, x, g + 1.) - 0.5) * pas * 0.9;
                x += pas;
                let q = self.index.interroger(jx, jz, 120.);
                let distance = if q.i.is_some() { q.d } else { 999. };
                if distance < ecart || distance > 460. || tunnel(&q) {
                    continue;
                }
                if fbm(jx / 210., jz / 210., g + 21., 3)
                    < seuil_de_futaie(th.densite, dense, distance)
                {
                    continue;
                }
                let y = self.sol(jx, jz);
                if !convient(self, y) || self.gene(q, ecart, abords) {
                    continue;
                }
                self.semer(foret, jx, y, jz, q);
                nombre += 1.;
            }
            z += pas;
        }
    }
    fn semer(&mut self, foret: &mut Foret, x: f64, y: f64, z: f64, q: Proche) {
        let essence = foret.essence(self.terrain, self.theme, x, z);
        let lot = arbre([x, y - 0.2, z], essence, &mut self.hasard);
        foret.retenir(self, lot, essence, Some(q));
    }

    /// Bosquets irréguliers séparés par des clairières, avec leur propre hasard.
    fn grands_coniferes(&mut self, foret: &mut Foret, reglages: &Reglages) {
        const BOIS: Vecteur = [0.34, 0.17, 0.085];
        let m = self.m;
        let dense = self.organique && !self.leger && reglages.arbres.is_none();
        let mut r = Alea::neuf(self.graine ^ 0x5d83_e7a1);
        let deja = foret.positions.len();
        let plafond = match reglages.arbres {
            None if dense => 920.,
            None => 320.,
            Some(n) => max(0., min(320., n.floor())),
        };
        let eau = self.theme.eau.unwrap_or(f64::NAN);
        let (recul, seuil, sujets_min) = if dense {
            (30., 0.10, 12.)
        } else {
            (80., 0.19, 9.)
        };
        let (piste, abords) = if dense {
            (22., [190., 46.])
        } else {
            (42., [330., 108.])
        };
        let complet = |f: &Foret| !(((f.positions.len() - deja) as f64) < plafond);
        for _ in 0..if dense { 220 } else { 100 } {
            if complet(foret) {
                break;
            }
            let f = self.station(&mut r);
            let cote = if r.tirer() < 0.5 { -1. } else { 1. };
            let centre = point_plan(&f, cote * (recul + r.tirer() * 320.), 0.);
            let cx = centre[0] + (r.tirer() - 0.5) * 85.;
            let cz = centre[2] + (r.tirer() - 0.5) * 85.;
            if foret.ecologie.richesse(cx, cz).boisement < seuil {
                continue;
            }
            let orientation = r.tirer() * PI;
            let (co, si) = (m.cos(orientation), m.sin(orientation));
            let (rx, rz) = (23. + r.tirer() * 38., 18. + r.tirer() * 28.);
            let sujets = sujets_min + (r.tirer() * 14.).floor();
            for _ in 0..sujets as u32 {
                if complet(foret) {
                    break;
                }
                let a = r.tirer() * PI * 2.;
                let rayon = r.tirer().sqrt();
                let (u, v) = (m.cos(a) * rx * rayon, m.sin(a) * rz * rayon);
                let (x, z) = (cx + u * co - v * si, cz + u * si + v * co);
                let q = self.index.interroger(x, z, 160.);
                if self.gene(q, piste, abords) {
                    continue;
                }
                let y = self.sol(x, z);
                let pente = max(
                    (self.sol(x + 8., z) - self.sol(x - 8., z)).abs(),
                    (self.sol(x, z + 8.) - self.sol(x, z - 8.)).abs(),
                );
                let serre = |p: &[f64; 2]| m.hypot(p[0] - x, p[1] - z) < 7.;
                if y < eau + 20. || pente > 9. || foret.positions.iter().any(serre) {
                    continue;
                }
                let pied = y - 0.35;
                let mut lot = arbre([x, pied, z], Some("conifere"), &mut r);
                // Le tronc géant reste visible au loin : la couronne ne flotte jamais.
                lot.loin.push(Lointain::Meme(0));
                let taille = 2.8 + r.tirer() * 0.5;
                for o in parties(&mut lot) {
                    let [px, py, pz] = o.p;
                    o.p = [
                        x + (px - x) * taille,
                        pied + (py - pied) * taille,
                        z + (pz - z) * taille,
                    ];
                    o.s = o.s.map(|v| v * taille);
                    if o.collision == Some("tronc") {
                        o.s[0] *= 1.3;
                        o.s[2] *= 1.3;
                        o.couleur = BOIS;
                    } else {
                        let [rouge, vert, bleu] = o.couleur;
                        o.couleur = [rouge * 0.80, vert * 0.90, bleu * 1.20];
                    }
                }
                foret.retenir(self, lot, self.theme.essence, None);
            }
        }
    }
    /// Rochers côtiers enfouis sous toute leur emprise.
    fn ecueils(&mut self) {
        let m = self.m;
        let mut r = Alea::neuf(self.graine ^ 0x2fd7_6c89);
        let eau = self.theme.eau.unwrap_or(f64::NAN);
        for k in 0..90_u32 {
            let f = self.station(&mut r);
            let cote = if r.tirer() < 0.5 { -1. } else { 1. };
            let [x, _, z] = point_plan(&f, cote * (95. + r.tirer() * 390.), 0.);
            let y = self.sol(x, z);
            if y < eau - 9. || y > eau + 40. {
                continue;
            }
            let (largeur, profondeur) = (4. + r.tirer() * 8., 3. + r.tirer() * 8.);
            let h = 4. + r.tirer() * 10.;
            let a = r.tirer() * PI;
            let q = self.index.interroger(x, z, 200.);
            let rayon = m.hypot(largeur, profondeur) / 2.;
            if self.gene(q, self.w + 30. + rayon, [330., 108.]) {
                continue;
            }
            let bloc = Bloc {
                x,
                z,
                largeur,
                profondeur,
                a,
            };
            let bas = self.pied(&bloc, 0.7, 0.4);
            if bas + h < eau + 0.6 {
                continue;
            }
            let forme = if self.organique {
                self.lieux
                    .rocher_pour("pacifique", self.graine ^ (k + 1).wrapping_mul(997))
            } else {
                "bevel"
            };
            let rocher = Objet::neuf(
                forme,
                [x, bas + h * 0.5, z],
                [largeur, h, profondeur],
                [0., a, 0.],
                9.,
                r.varier(self.theme.roche_ou_nan(), 0.35),
            );
            let objets = vec![rocher.heurtable("roche")];
            self.ajouter(Lot::repris(objets, 1, x, z));
        }
    }

    /// Phare et cabanons sur la côte, chalets en montagne, fermes en forêt.
    fn hameaux(&mut self, mut maisons: Option<&mut Vec<Maison<'a>>>) {
        let th = self.theme;
        let [x0, z0, x1, z1] = self.terrain.bornes;
        let mut r = self.hasard;
        for v in 0..if th.eau.is_some() { 3 } else { 4 } {
            for _ in 0..40 {
                let x = x0 + 200. + r.tirer() * (x1 - x0 - 400.);
                let z = z0 + 200. + r.tirer() * (z1 - z0 - 400.);
                let q = self.index.interroger(x, z, 300.);
                if q.i.is_some() && q.d < 140. {
                    continue;
                }
                let y = self.sol(x, z);
                if th.eau.is_some_and(|eau| y < eau + 3.) || th.montagnes && y > 140. {
                    continue;
                }
                let a = r.tirer() * PI;
                let mut objets = Vec::new();
                let mut m = 0.;
                // Le nombre de maisons se tire à nouveau à chaque tour de boucle, comme dans l'original.
                while m < 6. + (r.tirer() * 6.).floor() {
                    m += 1.;
                    let maison = self.maison(&mut r, x, z, a, &mut objets);
                    if let (Some(maison), Some(maisons)) = (maison, maisons.as_deref_mut()) {
                        maisons.push(maison);
                    }
                }
                if th.eau.is_some() && v == 0 {
                    phare([x, y, z], &mut objets);
                }
                let objets = objets.into_iter().map(|o| o.solide("batiment-lointain"));
                self.deposer(Lot::repris(objets.collect(), usize::MAX, x, z), None);
                break;
            }
        }
        self.hasard = r;
    }
    /// Une maison du hameau, ancrée dans la pente. Une pente trop forte la refuse après ses tirages.
    fn maison(
        &self,
        r: &mut Alea,
        x: f64,
        z: f64,
        a: f64,
        objets: &mut Vec<Objet>,
    ) -> Option<Maison<'a>> {
        let (c, m, montagnes) = (self.c, self.m, self.theme.montagnes);
        let x = x + (r.tirer() - 0.5) * 70.;
        let z = z + (r.tirer() - 0.5) * 70.;
        let y = self.sol(x, z);
        let (l, w) = (7. + r.tirer() * 6., 6. + r.tirer() * 4.);
        let h = 4. + r.tirer() * 3.;
        let enduit = if montagnes {
            [0.55, 0.42, 0.30]
        } else {
            [0.88, 0.84, 0.76]
        };
        let mat = 13.1 + r.tirer() * 0.3;
        let rot = [0., a, 0.];
        if self.organique {
            let coins = [
                y,
                self.sol(x - l * 0.5, z - w * 0.5),
                self.sol(x + l * 0.5, z - w * 0.5),
                self.sol(x - l * 0.5, z + w * 0.5),
                self.sol(x + l * 0.5, z + w * 0.5),
            ];
            let bas = minimum(&coins);
            if maximum(&coins) - bas > 3.6 {
                return None;
            }
            let socle = max(1.2, (y - bas) + 1.1);
            objets.push(boite(
                [x, y - socle * 0.5, z],
                [l + 0.3, socle, w + 0.3],
                rot,
                23.125,
                [0.34, 0.33, 0.31],
            ));
        }
        objets.push(boite([x, y + h / 2. - 0.3, z], [l, h, w], rot, mat, enduit));
        let ez = [m.sin(a), m.cos(a)];
        let (mat, couleur) = if montagnes {
            (23.875, [0.30, 0.20, 0.14])
        } else {
            (23.75, [0.62, 0.26, 0.14])
        };
        for sens in [-1., 1.] {
            objets.push(boite(
                [
                    x + ez[0] * sens * w * 0.25,
                    y + h - 0.3 + w * 0.14,
                    z + ez[1] * sens * w * 0.25,
                ],
                [l + 0.6, 0.22, w * 0.6],
                [sens * 0.5, a, 0.],
                mat,
                couleur,
            ));
        }
        Some(Maison {
            site: Site {
                x,
                z,
                sol: y - 0.3,
                a: -a,
                graine: c.graine.unwrap_or(0),
            },
            l,
            w,
            h,
            theme: &c.theme,
            bas: None,
            enduit: Some(enduit),
            cabane: false,
            baikal: None,
        })
    }

    fn eboulis(&mut self) {
        let [x0, z0, x1, z1] = self.terrain.bornes;
        let roche = self.theme.roche_ou_nan();
        for k in 0..160_u32 {
            let r = &mut self.hasard;
            let x = x0 + r.tirer() * (x1 - x0);
            let z = z0 + r.tirer() * (z1 - z0);
            let q = self.index.interroger(x, z, 200.);
            if q.i.is_some() && q.d < 34. {
                continue;
            }
            let t = 2. + r.tirer() * 7.;
            let historique = if r.tirer() < 0.5 { "octa" } else { "sphere" };
            let (sx, sz) = (t * (1. + r.tirer()), t * (1. + r.tirer()));
            let rot = [r.tirer(), r.tirer() * 6., r.tirer()];
            let y = self.sol(x, z);
            let rocher = if self.organique {
                let (dx, dz) = (sx * 0.45, sz * 0.45);
                let bas = minimum(&[
                    y,
                    self.sol(x - dx, z - dz),
                    self.sol(x + dx, z - dz),
                    self.sol(x - dx, z + dz),
                    self.sol(x + dx, z + dz),
                ]);
                let graine = self.graine ^ (k + 1).wrapping_mul(1319);
                Objet::neuf(
                    self.lieux.rocher_pour("montagne", graine),
                    [x, bas + t * 0.22, z],
                    [sx, t * 1.15, sz],
                    [rot[0] * 0.25, rot[1], rot[2] * 0.25],
                    CALCAIRE,
                    self.hasard.varier(roche, 0.35),
                )
            } else {
                Objet::neuf(historique, [x, y + t * 0.2, z], [sx, t, sz], rot, 9., roche)
            };
            self.ajouter(Lot::repris(vec![rocher], 0, x, z));
        }
    }
    /// Couleur et matière d'un sommet : mousse ou sable, ou neige l'hiver.
    fn dessus(&self, mat: f64, couleur: Vecteur) -> (f64, Vecteur) {
        if self.saison.neige {
            (3., NEIGE)
        } else {
            (mat, couleur)
        }
    }
    /// Poche de rochers autour d'un point de la piste. `bloc` en construit un, ou le refuse après ses tirages.
    fn poches(
        &mut self,
        r: &mut Alea,
        nombre: u32,
        recul: [f64; 2],
        [base, plus]: [u32; 2],
        mut bloc: impl FnMut(&Self, &mut Alea, Vecteur, [u32; 2], &mut Vec<Objet>),
    ) {
        for k in 0..nombre {
            let f = self.station(r);
            let cote = if r.tirer() < 0.5 { -1. } else { 1. };
            let p = point_plan(&f, cote * (recul[0] + r.tirer() * recul[1]), 0.);
            let sujets = base + (r.tirer() * f64::from(plus)).floor() as u32;
            let mut objets = Vec::new();
            for j in 0..sujets {
                bloc(self, r, p, [k, j], &mut objets);
            }
            if !objets.is_empty() {
                self.ajouter(Lot::repris(objets, usize::MAX, p[0], p[2]));
            }
        }
    }
    /// Basaltes aux flancs noirs, coiffés de mousse ou de neige.
    fn basaltes(&mut self) {
        let mut r = Alea::neuf(self.graine ^ 0x6a41_b391);
        let th = self.theme;
        self.poches(
            &mut r,
            120,
            [46., 210.],
            [2, 4],
            |ch, r, p, [k, j], objets| {
                let x = p[0] + (r.tirer() - 0.5) * 22.;
                let z = p[2] + (r.tirer() - 0.5) * 22.;
                let q = ch.index.interroger(x, z, 160.);
                let (largeur, hauteur) = (1.6 + r.tirer() * 4.2, 2. + r.tirer() * 7.);
                if ch.gene(q, 35. + largeur, [330., 100.]) {
                    return;
                }
                let y = ch.sol(x, z);
                let a = r.tirer() * PI;
                let couleur = r.varier(th.roche_ou_nan(), 0.5);
                let mousse = melange(couleur, th.herbe, 0.38 + r.tirer() * 0.4);
                if ch.organique {
                    let graine = (k * 7 + j + 1).wrapping_mul(2_654_435_761);
                    let forme = ch.lieux.rocher_pour("islande", ch.graine ^ graine);
                    let (l, h) = (largeur * 1.35, hauteur * 0.82);
                    let corps = Objet::neuf(
                        forme,
                        [x, y + h * 0.38, z],
                        [l, h, l * 0.86],
                        [0., a, 0.],
                        CALCAIRE,
                        couleur,
                    );
                    objets.push(corps.heurtable("roche"));
                    let (mat, couleur) = ch.dessus(25., mousse);
                    objets.push(Objet::neuf(
                        "bitume-lieu-rocher-volcan",
                        [x, y + h * 0.68, z],
                        [l * 0.82, h * 0.32, l * 0.72],
                        [0., a + 0.4, 0.],
                        mat,
                        couleur,
                    ));
                } else {
                    let corps = boite(
                        [x, y + hauteur * 0.44, z],
                        [largeur, hauteur, largeur * 0.78],
                        [0., a, 0.],
                        9.,
                        couleur,
                    );
                    objets.push(corps.heurtable("roche"));
                    let (mat, couleur) = ch.dessus(8., mousse);
                    objets.push(boite(
                        [x, y + hauteur * 0.94 + 0.035, z],
                        [largeur, 0.07, largeur * 0.78],
                        [0., a, 0.],
                        mat,
                        couleur,
                    ));
                }
            },
        );
    }
    /// Buttes et rochers de grès du désert.
    fn gres(&mut self) {
        let mut r = Alea::neuf(self.graine ^ 0xa513_9d6b);
        let (th, m, w) = (self.theme, self.m, self.w);
        let (roche, sable) = (th.roche_ou_nan(), th.sable_ou_nan());
        self.poches(
            &mut r,
            64,
            [58., 240.],
            [1, 3],
            |ch, r, p, [k, j], objets| {
                let x = p[0] + (r.tirer() - 0.5) * 36.;
                let z = p[2] + (r.tirer() - 0.5) * 36.;
                let q = ch.index.interroger(x, z, 200.);
                let largeur = 5. + r.tirer() * 10.;
                let profondeur = largeur * (0.55 + r.tirer() * 0.30);
                let rayon = m.hypot(largeur, profondeur) / 2.;
                if ch.gene(q, w + 28. + rayon, [330., 105.]) {
                    return;
                }
                let a = r.tirer() * PI;
                let niveaux = 2. + (r.tirer() * 2.).floor();
                let h = 2.2 + r.tirer() * 2.8;
                let bloc = Bloc {
                    x,
                    z,
                    largeur,
                    profondeur,
                    a,
                };
                let bas = ch.pied(&bloc, 0.5, 0.25);
                if ch.organique {
                    let graine = ch.graine ^ (k * 11 + j + 1).wrapping_mul(1_597_334_677);
                    let butte = k % 3 == 0 && j == 0;
                    let fond = if butte { sable } else { th.terre };
                    let couleur = melange(roche, fond, 0.42 + r.tirer() * 0.25);
                    let (theme, haut, mat, [ex, ez]) = if butte {
                        ("montagne", largeur * 0.72, ARGILE, [1.45, 1.35])
                    } else {
                        ("desert", h * niveaux * 0.78, CALCAIRE, [1.15, 1.15])
                    };
                    let tangage = (r.tirer() - 0.5) * 0.16;
                    let roulis = (r.tirer() - 0.5) * 0.16;
                    let rocher = Objet::neuf(
                        ch.lieux.rocher_pour(theme, graine),
                        [x, bas + haut * 0.46, z],
                        [largeur * ex, haut, profondeur * ez],
                        [tangage, a, roulis],
                        mat,
                        couleur,
                    );
                    objets.push(rocher.heurtable("roche"));
                    return;
                }
                for etage in 0..niveaux as u32 {
                    let taille = 1. - f64::from(etage) * 0.16;
                    let fond = if etage % 2 == 1 { sable } else { th.terre };
                    let couleur = melange(roche, fond, 0.38 + r.tirer() * 0.25);
                    let strate = boite(
                        [x, bas + h * (f64::from(etage) + 0.5), z],
                        [largeur * taille, h, profondeur * taille],
                        [0., a, 0.],
                        9.,
                        couleur,
                    );
                    objets.push(strate.heurtable("roche"));
                }
                let sommet = 1. - (niveaux - 1.) * 0.16;
                let (mat, couleur) = ch.dessus(9., sable);
                objets.push(boite(
                    [x, bas + h * niveaux + 0.035, z],
                    [largeur * sommet, 0.07, profondeur * sommet],
                    [0., a, 0.],
                    mat,
                    couleur,
                ));
            },
        );
    }
    /// Petits éperons calcaires entre les bosquets.
    fn eperons(&mut self) {
        let mut r = Alea::neuf(self.graine ^ 0x37a9_bd25);
        let (th, m, w) = (self.theme, self.m, self.w);
        let (corps, cape, large) = if self.organique {
            ("bitume-lieu-rocher-calcaire", "bitume-lieu-galet-b", 1.25)
        } else {
            ("bevel", "bevel", 1.)
        };
        self.poches(&mut r, 54, [65., 230.], [1, 3], |ch, r, p, _, objets| {
            let x = p[0] + (r.tirer() - 0.5) * 38.;
            let z = p[2] + (r.tirer() - 0.5) * 38.;
            let q = ch.index.interroger(x, z, 200.);
            let largeur = 3. + r.tirer() * 5.;
            let profondeur = largeur * (0.7 + r.tirer() * 0.35);
            let h = 7. + r.tirer() * 15.;
            let rayon = m.hypot(largeur, profondeur) / 2.;
            if ch.gene(q, w + 29. + rayon, [330., 105.]) {
                return;
            }
            let a = r.tirer() * PI;
            let couleur = r.varier(th.roche_ou_nan(), 0.28);
            let bloc = Bloc {
                x,
                z,
                largeur,
                profondeur,
                a,
            };
            let bas = ch.pied(&bloc, 0.6, 0.6);
            let rocher = Objet::neuf(
                corps,
                [x, bas + h * 0.5, z],
                [largeur * large, h, profondeur * large],
                [0., a, 0.],
                9.,
                couleur,
            );
            objets.push(rocher.heurtable("roche"));
            let (mat, couleur) = ch.dessus(8., th.herbe);
            objets.push(Objet::neuf(
                cape,
                [x + largeur * 0.05, bas + h * 0.87, z],
                [largeur * 0.72, h * 0.24, profondeur * 0.69],
                [0., a, 0.],
                mat,
                couleur,
            ));
        });
    }
}
fn phare([x, y, z]: Vecteur, objets: &mut Vec<Objet>) {
    objets.push(cylindre(
        [x, y + 11., z],
        [3., 22., 3.],
        16.,
        [0.94, 0.94, 0.9],
    ));
    for b in 0..3 {
        let p = [x, y + 4. + f64::from(b) * 7., z];
        objets.push(cylindre(p, [3.08, 2.2, 3.08], 16., [0.8, 0.1, 0.08]));
    }
    let lanterne = cylindre([x, y + 23., z], [2.2, 2., 2.2], 5., [1., 0.8, 0.4]);
    objets.push(lanterne.emission(0.5));
}
