//! Terrain, stations et portiques.
//!
//! Portage de Monde.hpp, Abords.hpp, route/Stations.hpp et route/Portiques.hpp. Les tableaux
//! ont la disposition des tampons Metal et Direct3D. Le paramètre `Calcul` choisit les
//! arrondis du client Mac ou du client Windows ; `calcul::Natif` suit la machine.
mod abords;
pub mod calcul;
mod catalogue;
pub mod piste;
mod plantations;
pub mod portiques;
pub mod stations;

pub use abords::{Abords, Abri, BandeHerbe, PigmentsHerbe, Plante, SANS_SOL};
use calcul::{Calcul, V3, distance, max, produit_scalaire};
pub use catalogue::catalogue;
use ferro_rendu::V4;
use piste::{Cadre, Circuit, StationRoute, repere};
use plantations::Voisinage;

/// Position et U, normale et V, matière et paramètres.
#[repr(C)]
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Sol {
    pub p: V4,
    pub n: V4,
    pub c: V4,
}
/// Rangée d'herbe : pied, travers, pas le long de la rive et variation du travers.
#[repr(C)]
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Semis {
    pub p: V4,
    pub d: V4,
    pub a: V4,
    pub db: V4,
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Lot {
    pub centre: V3,
    pub rayon: f32,
    pub debut: usize,
    pub nb: usize,
    pub arbres: usize,
    pub feuilles: usize,
    pub prairie: usize,
    pub brins: usize,
    pub rayon_herbe: f32,
    pub rayon_arbres: f32,
    /// Sommets physiques au début du lot, sans la peinture. `usize::MAX` : tous.
    pub solides: usize,
}
impl Default for Lot {
    fn default() -> Self {
        Self {
            centre: V3::default(),
            rayon: 0.,
            debut: 0,
            nb: 0,
            arbres: 0,
            feuilles: 0,
            prairie: 0,
            brins: 0,
            rayon_herbe: 0.,
            rayon_arbres: 62.,
            solides: usize::MAX,
        }
    }
}
/// Poste de bord de piste de la démonstration. `angle` est la tangente du demi-champ horizontal.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct PosteCamera {
    pub oeil: V3,
    pub cible: V3,
    pub angle: f32,
    pub s: f32,
    pub sol: f32,
}
impl Default for PosteCamera {
    fn default() -> Self {
        Self {
            oeil: V3::default(),
            cible: V3::new(0., 0., 1.),
            angle: 0.5,
            s: 0.,
            sol: 0.,
        }
    }
}
/// Flocons ou gouttes, selon la règle d'« averse » de Piste.metal.
pub fn tombe_neige(climat: i32, saison: i32) -> bool {
    (climat == 2 || saison == 3) && climat != 1 && climat != 3
}

// Disposition lue par les nuanceurs.
const _: () = {
    assert!(size_of::<Sol>() == 48 && size_of::<Semis>() == 64);
    assert!(size_of::<Plante>() == 32 && size_of::<PigmentsHerbe>() == 64);
    assert!(size_of::<piste::Point>() == 32 && size_of::<Abri>() == 16);
};

/// Tirage xorshift à graine fixe.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Hasard(pub u32);
impl Hasard {
    pub fn tirer(&mut self) -> f32 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 17;
        self.0 ^= self.0 << 5;
        (self.0 >> 8) as f32 * (1. / 16777216.)
    }
}
const GRAINE: u32 = 738973;

#[derive(Clone, Default, PartialEq, Debug)]
pub struct Monde {
    pub sol: Vec<Sol>,
    pub arbres: Vec<Plante>,
    pub prairie: Vec<Semis>,
    pub pigments: Vec<PigmentsHerbe>,
    pub lots: Vec<Lot>,
    pub gazon: V3,
    pub feuillage: V3,
    pub densite: f32,
    /// 1 sable, 2 neige, 3 mer, 4 alpin, 0 ailleurs.
    pub climat: i32,
}
/// Climat du circuit, dont l'essence des arbres peut changer sur la Route sans fin.
struct Biome {
    sable: bool,
    neige: bool,
    alpin: bool,
}
/// Tranche de chaussée entre deux points de l'axe.
#[derive(Clone, Copy)]
struct Tranche {
    a: Cadre,
    b: Cadre,
    s: f32,
    t: f32,
}
/// Bord gauche ou droit d'une tranche, vers l'extérieur.
#[derive(Clone, Copy)]
struct Rive {
    pa: V3,
    pb: V3,
    da: V3,
    db: V3,
}
fn matiere(m: f32) -> V4 {
    V4([m, 0., 0., 0.])
}

impl Monde {
    pub fn nouveau<C: Calcul>(c: &Circuit, site: Option<&Abords>) -> Result<Self, String> {
        let biome = c.biome.as_str();
        let sable = biome == "sierra";
        let neige = matches!(biome, "hiver" | "baikal");
        let mer = biome == "cote";
        let alpin = matches!(biome, "fjord" | "montagne") || neige;
        let choisir = |cas: [bool; 3], v: [V3; 4]| {
            v[cas.iter().position(|&x| x).unwrap_or(3)] // premier cas vrai
        };
        let mut monde = Self {
            climat: match (sable, neige, mer, alpin) {
                (true, ..) => 1,
                (_, true, ..) => 2,
                (_, _, true, _) => 3,
                (.., true) => 4,
                _ => 0,
            },
            gazon: choisir(
                [sable, neige, mer],
                [
                    V3::new(0.44, 0.24, 0.125),
                    V3::new(0.66, 0.72, 0.76),
                    V3::new(0.23, 0.20, 0.083),
                    V3::new(0.125, 0.144, 0.041),
                ],
            ),
            feuillage: choisir(
                [alpin, biome == "asie", false],
                [
                    V3::new(0.046, 0.093, 0.055),
                    V3::new(0.25, 0.071, 0.021),
                    V3::default(),
                    V3::new(0.121, 0.132, 0.029),
                ],
            ),
            densite: match biome {
                _ if sable => 0.,
                _ if mer => 0.28,
                "ovale" => 0.25,
                _ => 0.84,
            },
            ..Self::default()
        };
        let mut biome = Biome {
            sable,
            neige,
            alpin,
        };
        monde.terrain::<C>(c, site, &mut biome)?;
        // Sur les circuits FERRO les bords incluent les bretelles et les vibreurs véritables.
        if let Some(site) = site.filter(|_| !sable && !neige) {
            monde.rives::<C>(site)?;
        }
        Ok(monde)
    }

    fn terrain<C: Calcul>(
        &mut self,
        c: &Circuit,
        site: Option<&Abords>,
        biome: &mut Biome,
    ) -> Result<(), String> {
        let points = &c.points;
        let n = points.len();
        let Some(premier) = points.first().map(|p| p.distance) else {
            return Ok(());
        };
        let continu = c.id == "sans-fin";
        let voisinage = Voisinage::nouveau::<C>(points);
        let sommet = |k: usize| {
            let i = k % n;
            let g = match (i, c.ouvert) {
                (0, true) => 0,
                (0, false) => n - 1,
                _ => i - 1,
            };
            let d = match (i + 1 < n, c.ouvert) {
                (true, _) => i + 1,
                (false, true) => i,
                (false, false) => 0,
            };
            repere::<C>(&points[i], points[d].axe() - points[g].axe())
        };
        let fin = if c.ouvert { n - 1 } else { n };
        let mut hasard = Hasard(GRAINE);
        let mut i = 0;
        while i < fin {
            let premiere = i;
            let (z0, a0, p0) = (self.sol.len(), self.arbres.len(), self.prairie.len());
            let debut = points[i].distance;
            while i < fin && points[i].distance - debut < 42. {
                let j = (i + 1) % n;
                let s = points[i].distance;
                let t = if j != 0 {
                    points[j].distance
                } else {
                    c.longueur
                };
                if continu {
                    hasard.0 = GRAINE ^ C::entier(s).wrapping_mul(2654435761);
                    // Le chargement d'une fenêtre ne doit ni recolorer l'ensemble du terrain
                    // ni déplacer le couvert forestier.
                    if let Some((_, theme)) = c.paysages.iter().find(|(fin, _)| s < *fin) {
                        biome.alpin = matches!(theme.as_str(), "montagne" | "andes" | "islande");
                        self.densite = match theme.as_str() {
                            "cote" | "corail" | "pacifique" => 0.28,
                            "sierra" => 0.19,
                            _ if biome.alpin => 0.53,
                            _ => 0.84,
                        };
                    }
                }
                let ds = t - s;
                if !(ds > 0. && ds < 40.) {
                    return Err(format!("Pas longitudinal incorrect dans {}", c.nom));
                }
                let tr = Tranche {
                    a: sommet(i),
                    b: sommet(j),
                    s,
                    t,
                };
                let (wa, wb) = (points[i].demi_largeur, points[j].demi_largeur);
                if site.is_none() {
                    self.quad(
                        [
                            C::moins(tr.a.p, tr.a.d, wa),
                            C::moins(tr.b.p, tr.b.d, wb),
                            C::plus(tr.b.p, tr.b.d, wb),
                            C::plus(tr.a.p, tr.a.d, wa),
                        ],
                        [tr.a.h, tr.b.h],
                        [-1., 1., s, t],
                        V4([0., wa, 0., 0.]),
                    );
                }
                for cote in [-1f32, 1.] {
                    let (da, db) = (tr.a.d * cote, tr.b.d * cote);
                    let mut rive = Rive {
                        pa: C::plus(tr.a.p, da, wa),
                        pb: C::plus(tr.b.p, db, wb),
                        da,
                        db,
                    };
                    let (l, r) = (s - premier, t - premier);
                    let station = c
                        .stations
                        .iter()
                        .filter(|_| continu)
                        .find(|st| st.cote == cote && r > st.debut && l < st.fin);
                    if let Some(st) = station {
                        self.acces::<C>(st, &tr, &mut rive, [wa, wb], [l, r]);
                    }
                    if site.is_none() {
                        let origine = if continu { premier * 3. } else { 0. };
                        self.bas_cote::<C>(
                            &tr,
                            &rive,
                            biome,
                            station.is_some(),
                            continu,
                            cote,
                            origine,
                        );
                    }
                    self.planter::<C>(c, site, &voisinage, &mut hasard, biome, &tr, &rive, cote);
                }
                i += 1;
            }
            if i == premiere {
                // Distance non finie : l'original n'en sortirait pas.
                return Err(format!("Pas longitudinal incorrect dans {}", c.nom));
            }
            self.clore::<C>(points[(premiere + i - 1) / 2].axe(), z0, a0, p0);
        }
        Ok(())
    }

    /// Deux triangles : positions, normales des deux bouts, U et V, matière.
    fn quad(&mut self, [a, b, e, f]: [V3; 4], [na, nb]: [V3; 2], [x, y, s, t]: [f32; 4], c: V4) {
        let sommet = |p: V3, u: f32, n: V3, v: f32| Sol {
            p: p.avec(u),
            n: n.avec(v),
            c,
        };
        let v0 = sommet(a, x, na, s);
        let v2 = sommet(e, y, nb, t);
        self.sol
            .extend([v0, sommet(b, x, nb, t), v2, v0, v2, sommet(f, y, na, s)]);
    }

    /// Voie d'une station. Elle prolonge exactement le bord de piste, puis réserve
    /// l'arrière de l'atelier : toute la lisière suit ce nouveau bord.
    fn acces<C: Calcul>(
        &mut self,
        st: &StationRoute,
        tr: &Tranche,
        rive: &mut Rive,
        [wa, wb]: [f32; 2],
        [l, r]: [f32; 2],
    ) {
        let (aa, bb) = (st.bord::<C>(l, wa), st.bord::<C>(r, wb));
        let qa = C::plus(tr.a.p, rive.da, aa);
        let qb = C::plus(tr.b.p, rive.db, bb);
        let normales = [tr.a.h, tr.b.h];
        if aa > wa || bb > wb {
            // L'UV conserve le grain métrique sans peindre un second trait.
            self.quad(
                [rive.pa, rive.pb, qb, qa],
                normales,
                [wa / 32., aa / 32., tr.s, tr.t],
                V4([0., 32., 0., 0.]),
            );
        }
        let fond = |x: f32| 6. * StationRoute::transition((21. - (x - st.s_box).abs()) / 9.);
        let (ga, gb) = (fond(l), fond(r));
        rive.pa = C::plus(qa, rive.da, ga);
        rive.pb = C::plus(qb, rive.db, gb);
        if ga > 0. || gb > 0. {
            self.quad(
                [qa, qb, rive.pb, rive.pa],
                normales,
                [0., 6., tr.s, tr.t],
                matiere(2.),
            );
        }
        self.mur_station::<C>(st, tr, l, r);
    }

    /// Muret du box, fermé aux deux bouts. Ses faces servent aussi à la barrière PhysX.
    fn mur_station<C: Calcul>(&mut self, st: &StationRoute, tr: &Tranche, s: f32, t: f32) {
        if t <= st.mur0 || s >= st.mur1 {
            return;
        }
        let (a, b) = (&tr.a, &tr.b);
        let pied = |x: f32, ecart: f32| {
            let d = st.d_mur + ecart;
            let p = C::plus(a.p, a.d, d);
            let q = C::plus(b.p, b.d, d);
            C::plus(p, q - p, calcul::borner((x - s) / (t - s), 0., 1.))
        };
        let g = pied(st.mur0, -0.21);
        let d = pied(st.mur0, 0.21);
        let h = pied(st.mur1, -0.21);
        let e = pied(st.mur1, 0.21);
        let haut = V3::new(0., 1.02, 0.);
        let mut face = |[p, q, r, u]: [V3; 4], normale: V3| {
            self.sol.extend([p, q, r, p, r, u].map(|v| Sol {
                p: v.avec(0.77),
                n: normale.avec(0.76),
                c: V4([5., 0.70, 0., 0.]),
            }));
        };
        face([g, h, h + haut, g + haut], -a.d);
        face([e, d, d + haut, e + haut], a.d);
        face([g + haut, h + haut, e + haut, d + haut], a.h);
        if s <= st.mur0 {
            face([d, g, g + haut, d + haut], -a.a);
        }
        if t >= st.mur1 {
            face([h, e, e + haut, h + haut], b.a);
        }
    }

    /// Bordure rainurée, accotement, talus, double glissière et prairie d'un circuit sans décor.
    #[allow(clippy::too_many_arguments)]
    fn bas_cote<C: Calcul>(
        &mut self,
        tr: &Tranche,
        &Rive { pa, pb, da, db }: &Rive,
        biome: &Biome,
        acces: bool,
        continu: bool,
        cote: f32,
        origine: f32,
    ) {
        let (a, b, s, t) = (&tr.a, &tr.b, tr.s, tr.t);
        let ds = t - s;
        // Sur la route continue on mesure la courbure en plan : la pente de la maille
        // terminale est unilatérale.
        let tournant = if continu {
            C::croix(calcul::HAUT, b.d - a.d)
        } else {
            b.a - a.a
        };
        let virage = produit_scalaire(tournant, da) / ds;
        let vibreur = !acces && virage.abs() > 0.0022;
        let mut bande = |x: f32, h: f32, y: f32, k: f32, m: f32, vertical: bool| {
            let coin = |p, d, u, haut, v| C::plus(C::plus(p, d, u), haut, v);
            self.quad(
                [
                    coin(pa, da, x, a.h, h),
                    coin(pb, db, x, b.h, h),
                    coin(pb, db, y, b.h, k),
                    coin(pa, da, y, a.h, k),
                ],
                if vertical { [-da, -db] } else { [a.h, b.h] },
                [x, y, s, t],
                matiere(m),
            );
        };
        if vibreur {
            bande(0., 0., 0.49, 0.052, 1., false);
            bande(0.49, 0.052, 0.75, 0., 1., false);
        }
        bande(if vibreur { 0.75 } else { 0. }, 0., 2.85, 0., 2., false);
        bande(2.85, 0., 5., 0., 2., false);
        bande(5., 0., 9., 0.44, 2., false);
        bande(9., 0.44, 16., 1.3, 2., false);
        bande(16., 1.3, 30., -1., 2., false);
        bande(30., -1., 62., -17., 2., false);
        for h in [0.18f32, 0.48] {
            bande(3.28, h, 3.21, h + 0.155, 3., true);
            bande(3.21, h + 0.155, 3.28, h + 0.295, 3., true);
        }
        bande(3.28, 0.775, 3.42, 0.775, 3., false);
        let mut u = (s / 3.).ceil() * 3.;
        while u < t {
            let p = C::plus(C::plus(pa, pb - pa, (u - s) / ds), da, 3.36);
            let long = C::plus(p, a.a, 0.12);
            self.quad(
                [p, long, C::plus(long, a.h, 0.84), C::plus(p, a.h, 0.84)],
                [-da; 2],
                [0., 1., 0., 1.],
                matiere(4.),
            );
            let (g, d) = (C::moins(p, da, 0.07), C::plus(p, da, 0.07));
            self.quad(
                [g, d, C::plus(d, a.h, 0.84), C::plus(g, a.h, 0.84)],
                [-a.a; 2],
                [0., 1., 0., 1.],
                matiere(4.),
            );
            if u + 3. == u {
                break;
            }
            u += 3.;
        }
        if !biome.sable && !biome.neige {
            // Positions déterministes, jamais réattribuées au déplacement.
            let semis = ((ds * 1.35).ceil() as i32).max(1);
            let total = semis as f32;
            for q in 0..semis {
                let u = q as f32 / total;
                self.prairie.push(Semis {
                    p: C::plus(pa, pb - pa, u).avec(if vibreur { 0.76 } else { 0.10 }),
                    d: C::plus(da, db - da, u).avec(cote),
                    a: ((pb - pa) / total).avec(0.),
                    db: ((db - da) / total).avec(origine),
                });
            }
        }
    }

    /// Enveloppes d'un lot de terrain : herbe, puis cimes, pivot décentré et vent compris.
    fn clore<C: Calcul>(&mut self, centre: V3, z0: usize, a0: usize, p0: usize) {
        let mut rayon_herbe = 0.;
        for b in &self.prairie[p0..] {
            let [p, d, a, db] = [b.p, b.d, b.a, b.db].map(V3::de);
            for u in [0., 1.] {
                for v in [b.p.0[3], b.p.0[3] + 4.3] {
                    let brin = C::plus(C::plus(p, a, u), C::plus(d, db, u), v);
                    rayon_herbe = max(rayon_herbe, distance(centre, brin));
                }
            }
        }
        let mut rayon_arbres = 62.;
        for t in &self.arbres[a0..] {
            let (hauteur, largeur) = (t.p.0[3], t.d.0[1]);
            let h = hauteur * 0.5;
            let rayon = h.hypot(0.701 * hauteur * largeur);
            let milieu = V3::de(t.p) + V3::new(0., h, 0.);
            rayon_arbres = max(rayon_arbres, distance(centre, milieu) + rayon + 0.02);
        }
        self.lots.push(Lot {
            centre,
            rayon: 76.,
            debut: z0,
            nb: self.sol.len() - z0,
            arbres: a0,
            feuilles: self.arbres.len() - a0,
            prairie: p0,
            brins: self.prairie.len() - p0,
            rayon_herbe: rayon_herbe + 1.,
            rayon_arbres,
            solides: usize::MAX,
        });
    }

    /// Triangles de collision de la Route sans fin, tournés vers leur face visible :
    /// piste, vibreurs, terre, rails, portes. Portage de `Profil::extraire`.
    pub fn faces_physiques<C: Calcul>(&self) -> Result<[Vec<f32>; 5], String> {
        let mut faces: [Vec<f32>; 5] = Default::default();
        for lot in &self.lots {
            let n = lot.solides.min(lot.nb);
            let sommets = self
                .sol
                .get(lot.debut..)
                .and_then(|s| s.get(..n))
                .filter(|_| n.is_multiple_of(3))
                .ok_or("Géométrie de route invalide")?;
            for t in sommets.as_chunks::<3>().0 {
                let mat = t[0].c.0[0] as usize;
                let rang = match mat {
                    5 if lot.brins != 0 => 3, // muret d'une station
                    4.. => mat - 1,
                    _ => mat,
                };
                let xyz = faces.get_mut(rang).ok_or("Géométrie de route invalide")?;
                let [a, mut b, mut c] = [t[0].p, t[1].p, t[2].p].map(V3::de);
                // Les quads des deux rives n'ont pas le même enroulement.
                let normale = C::croix(b - a, c - a);
                if produit_scalaire(normale, normale) < 1e-12 {
                    continue; // pointe des raccords de voie
                }
                if produit_scalaire(normale, V3::de(t[0].n)) < 0. {
                    std::mem::swap(&mut b, &mut c);
                }
                xyz.extend([a, b, c].iter().flat_map(|v| [v.x, v.y, v.z]));
            }
        }
        Ok(faces)
    }
}

#[cfg(test)]
mod tests {
    use super::calcul::{Mac, Windows};
    use super::piste::Point;
    use super::*;

    fn droite(n: usize) -> Circuit {
        let points = (0..n).map(|i| Point {
            x: 2. * i as f32,
            demi_largeur: 6.,
            droit_z: 1.,
            distance: 2. * i as f32,
            ..Point::default()
        });
        Circuit {
            nom: "Essai".into(),
            biome: "foret".into(),
            longueur: 2. * n as f32,
            ouvert: true,
            points: points.collect(),
            ..Circuit::default()
        }
    }
    #[test]
    fn les_lots_couvrent_tout_le_monde() {
        let m = Monde::nouveau::<Mac>(&droite(200), None).unwrap();
        let (mut sol, mut arbres, mut brins) = (0, 0, 0);
        for l in &m.lots {
            assert_eq!((l.debut, l.arbres, l.prairie), (sol, arbres, brins));
            sol += l.nb;
            arbres += l.feuilles;
            brins += l.brins;
        }
        assert_eq!(
            (sol, arbres, brins),
            (m.sol.len(), m.arbres.len(), m.prairie.len())
        );
        assert!(arbres > 100 && brins > 1000);
        // Aucun tronc sur la chaussée.
        assert!(m.arbres.iter().all(|a| a.p.0[2].abs() > 9.));
    }
    #[test]
    fn entrees_impossibles_refusees() {
        for n in 0..3 {
            for id in ["", "sans-fin"] {
                let mut c = droite(n);
                c.id = id.into();
                c.stations = vec![StationRoute::default()];
                let mut m = Monde::nouveau::<Windows>(&c, None).unwrap();
                portiques::installer::<Windows>(&mut m, &c);
            }
        }
        let mut c = droite(9);
        c.points[4].distance = f32::NAN;
        assert!(Monde::nouveau::<Mac>(&c, None).is_err());
        let site = Abords {
            bandes: vec![BandeHerbe::default()],
            ..Abords::default()
        };
        assert!(Monde::nouveau::<Mac>(&droite(9), Some(&site)).is_err());
        // Grille annoncée plus grande que ses altitudes.
        let troue = Abords {
            nx: 5,
            nz: 5,
            pas: 1.,
            altitudes: vec![0.; 7],
            ..Abords::default()
        };
        assert_eq!(troue.altitude::<Mac>(3.5, 3.5), SANS_SOL);
        assert!(troue.altitude::<Mac>(f32::NAN, 0.).is_nan());
    }
}
