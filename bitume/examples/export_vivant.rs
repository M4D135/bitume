//! Banc des animaux, du public et du sous-bois exportés : relit ce que le décor de l'original a fourni et écrit le même
//! flux que `controles/export-vivant-ref.cjs`.
//!   export_vivant ENTRÉES SORTIE
use bitume::bords::{self, TypeDanger};
use bitume::circuit::{CATALOGUE, Colonne, Maths, Ouvrage, Parcours, Zone, fabriquer};
use bitume::couverts::{Couvert, Genre};
use bitume::export::animaux::bibliotheque::Bibliotheque;
use bitume::export::animaux::especes::{Corps as Morphologie, ESPECES, Pelage, Robes, Saison};
use bitume::export::animaux::habitat::{Decor, Grille, Lagon, Maillage, Obstacle, Sol};
use bitume::export::animaux::peuplement::{Peuplement, Trajet};
use bitume::export::animaux::{self, Bestiaire, Cle, Robe, formes::Triangle, sommets};
use bitume::export::public::{
    self, Collision, Corps, Lot, Pose, Solide, Spectateur, Terrain, Tribune, maillages::Maillages,
};
use bitume::export::vegetation::{self, Bosquet, Ecologie};
use std::collections::HashMap;

struct Entrees(Vec<u8>, usize);
impl Entrees {
    fn octets<const N: usize>(&mut self) -> [u8; N] {
        self.1 += N;
        self.0[self.1 - N..self.1].try_into().unwrap()
    }
    fn u(&mut self) -> usize {
        u32::from_le_bytes(self.octets()) as usize
    }
    fn b(&mut self) -> bool {
        self.u() != 0
    }
    fn f(&mut self) -> f64 {
        f64::from_le_bytes(self.octets())
    }
    fn v<const N: usize>(&mut self) -> [f64; N] {
        std::array::from_fn(|_| self.f())
    }
    fn texte(&mut self) -> String {
        let n = self.u();
        self.1 += n;
        String::from_utf8(self.0[self.1 - n..self.1].to_vec()).unwrap()
    }
    fn liste<T>(&mut self, mut f: impl FnMut(&mut Self) -> T) -> Vec<T> {
        (0..self.u()).map(|_| f(self)).collect()
    }
    fn nombres(&mut self) -> Vec<f64> {
        self.liste(Self::f)
    }
    /// Réponses notées d'une fonction du terrain.
    fn reponses(&mut self) -> Reponses {
        let t = self.nombres();
        Reponses(
            t.chunks_exact(3)
                .map(|r| ([r[0].to_bits(), r[1].to_bits()], r[2]))
                .collect(),
        )
    }
    fn plage(&mut self) -> Option<[f64; 2]> {
        let v: [f64; 2] = self.v();
        (!v[0].is_nan()).then_some(v)
    }
}
struct Reponses(HashMap<[u64; 2], f64>);
impl Reponses {
    fn a(&self, x: f64, z: f64) -> f64 {
        *(self.0.get(&[x.to_bits(), z.to_bits()]))
            .unwrap_or_else(|| panic!("point ({x}, {z}) jamais demandé par l'original"))
    }
}
#[derive(Default)]
struct Sortie(Vec<u8>);
impl Sortie {
    fn u<const N: usize>(&mut self, v: [usize; N]) {
        v.iter()
            .for_each(|&v| self.0.extend((v as u32).to_le_bytes()));
    }
    fn f<const N: usize>(&mut self, v: [f64; N]) {
        v.iter().for_each(|v| self.0.extend(v.to_le_bytes()));
    }
    fn t(&mut self, t: &str) {
        self.u([t.len()]);
        self.0.extend(t.as_bytes());
    }
    fn brut<const N: usize>(&mut self, n: usize, v: impl IntoIterator<Item = [u8; N]>) {
        self.u([n]);
        v.into_iter().for_each(|v| self.0.extend(v));
    }
    fn triangles(&mut self, t: &[Triangle]) {
        self.brut(t.len() * 18, sommets(t).flatten().map(f32::to_le_bytes));
    }
    fn pose(&mut self, o: &Pose) {
        for v in [o.p, o.s, o.r, o.couleur] {
            self.f(v);
        }
        self.f([o.matiere]);
    }
    fn bosquets(&mut self, l: &[Bosquet]) {
        self.u([l.len()]);
        for l in l {
            self.t(l.forme.nom());
            self.u([l.plants.len()]);
            l.plants.iter().for_each(|p| self.pose(p));
        }
    }
    fn foule(&mut self, foule: &[Spectateur]) {
        let n = foule.len();
        self.u([n]);
        let flottants = foule.iter().flat_map(|s| s.flottants);
        self.brut(n * 8, flottants.map(f32::to_le_bytes));
        let entiers = foule.iter().flat_map(|s| s.entiers);
        self.brut(n * 8, entiers.map(u32::to_le_bytes));
    }
    fn grille(&mut self, g: &Grille) {
        self.f([g.x0, g.z0]);
        self.u([g.nx as usize, g.nz as usize, g.d.len()]);
        self.f([g.eau, g.niveau_lagon]);
        for k in [
            |l: &animaux::habitat::Ligne| l.premier,
            |l: &animaux::habitat::Ligne| l.fin,
            |l: &animaux::habitat::Ligne| l.depart,
        ] {
            self.brut(g.lignes.len(), g.lignes.iter().map(|l| k(l).to_le_bytes()));
        }
        for k in [&g.d, &g.bords, &g.h] {
            self.brut(k.len(), k.iter().map(|v| v.to_le_bytes()));
        }
        for k in [&g.ny, &g.arbres, &g.interdit] {
            self.brut(k.len(), k.iter().map(|&v| [v]));
        }
        let eau = g.eau_locale.as_deref().unwrap_or(&[]);
        self.brut(eau.len(), eau.iter().map(|v| v.to_le_bytes()));
    }
    fn etat(&mut self, e: &Peuplement) {
        self.t(&e.theme);
        self.t(match e.saison {
            Saison::Printemps => "printemps",
            Saison::Ete => "ete",
            Saison::Automne => "automne",
            Saison::Hiver => "hiver",
        });
        self.u([e.groupes.len()]);
        for g in &e.groupes {
            self.t(g.espece.cle);
            self.f([g.hx, g.hz, g.hr, g.espacement]);
            self.u([g.debut, g.n]);
        }
        self.u([e.animaux.len()]);
        for a in &e.animaux {
            self.f([a.echelle, a.graine, a.x, a.z, a.cap]);
            self.u([a.cornes, a.jeune.into(), a.male.into()]);
        }
        self.u([e.volants.len()]);
        for v in &e.volants {
            self.t(v.espece.cle);
            self.u([v.espece.famille as usize, v.oiseaux.len()]);
            self.f([v.phase, v.sens, v.cx, v.cz, v.h]);
            let mut t = [0.; 12];
            t[8] = v.v;
            match v.trajet {
                Trajet::Spirale { ax, az, wx, wz } => t[..4].copy_from_slice(&[ax, az, wx, wz]),
                Trajet::Boucle {
                    a,
                    b,
                    psi,
                    eau,
                    periode,
                } => {
                    t[4..8].copy_from_slice(&[a, b, psi, eau]);
                    t[9] = periode;
                }
                Trajet::Traversee { d, periode, graine } => {
                    t[9..].copy_from_slice(&[periode, d, graine]);
                }
            }
            self.f(t);
            for o in &v.oiseaux {
                self.f([o.r, o.th, o.dh, o.echelle, o.battement, o.rang, o.cote]);
            }
        }
        self.u([e.patures.len()]);
        for s in &e.patures {
            self.f([s.x, s.y, s.z, s.phase]);
            self.0.extend(s.graine.to_le_bytes());
            self.u([s.n, s.groupe]);
        }
    }
}

/// Chaque espèce avec toutes ses robes, ses cornes, ses postures et ses niveaux.
fn bestiaire(o: &mut Sortie, bete: &Bestiaire) {
    const ARTICULATIONS: [[f64; 7]; 4] = [
        [-0.87, 0.29, -0.35, 0., 0.14, 0.12, 0.17],
        [0., 0., 0., 0.25, 0.05, 0.66, 0.],
        [0.79, -0.1, 0.2, 0.5, 0.05, 0.66, -0.17],
        [-0.3, 0.05, 0.01, 0.8125, 0.14, 0.12, 0.05],
    ];
    let presences = |l: &[Saison]| Saison::TOUTES.map(|s| l.contains(&s).into());
    o.u([ESPECES.len()]);
    for e in &ESPECES {
        o.t(e.cle);
        let h = e.habitat;
        for v in [e.taille, e.effectif, [e.echelle, e.fuite], e.altitude] {
            o.f(v);
        }
        for v in [h.d, h.ny, h.eau, h.arbres, [h.rayon, h.espace]] {
            o.f(v);
        }
        o.u([h.etroit.into(), e.cornes_deux_sexes.into()]);
        o.u(presences(e.saisons));
        o.f(e.jeunes.map_or([0.; 2], |j| [j.part, j.echelle]));
        o.u(e.jeunes.map_or([0; 4], |j| presences(j.saisons)));
        o.f(e.male.map_or([0.; 2], |m| [m.part, m.echelle]));
        let sans_bois = e.male.and_then(|m| m.sans_bois_au);
        o.u([(Saison::TOUTES.iter())
            .position(|&s| Some(s) == sans_bois)
            .unwrap_or(4)]);
        let robes: Vec<_> = match e.robes {
            Robes::Pelages(l) => {
                let male = (e.male.and_then(|m| m.cou)).map(|cou| Pelage { cou, ..l[0] });
                (l.iter().chain(e.hiver.unwrap_or(&[])).copied())
                    .chain(e.jeunes.and_then(|j| j.pelage))
                    .chain(male)
                    .map(Robe::Pelage)
                    .collect()
            }
            Robes::Plumages(l) => l.iter().copied().map(Robe::Plumage).collect(),
            Robes::Baleine(r) => vec![Robe::Baleine(r)],
        };
        let vols: &[bool] = match e.corps {
            Morphologie::Oiseau("autruche") => &[false],
            Morphologie::Oiseau("rapace" | "milan") => &[true],
            Morphologie::Oiseau(_) => &[true, false],
            _ => &[false],
        };
        for robe in &robes {
            // Un jeune n'a pas de cornes, donc pas de couleur pour elles.
            let cornu = matches!(robe, Robe::Pelage(p) if p.cornes != [0.; 3]);
            for &vol in vols {
                for cornes in 0..if cornu { 3 } else { 1 } {
                    for lod in 1..=3 {
                        for [cou, regard, queue, battement, diedre, bat, caudale] in ARTICULATIONS {
                            let cle = Cle {
                                cou,
                                regard,
                                queue,
                                battement,
                                diedre,
                                bat,
                                caudale,
                            };
                            let pieces = bete.poser(e, lod, cornes, vol, cle, robe);
                            o.u([pieces.len()]);
                            for p in pieces {
                                o.t(&bete.formes.0[p.forme].nom);
                                for v in [p.p, p.s, p.r, p.couleur] {
                                    o.f(v);
                                }
                                o.f([p.matiere]);
                            }
                        }
                    }
                }
            }
        }
    }
}

/// Resserre les limites le long des bords dangereux, comme la fonction `circuit` du client natif.
fn limiter(c: &mut Parcours) {
    let zones = |t: &[Ouvrage]| -> Vec<_> {
        let zone = |o: &Ouvrage| bords::Zone {
            debut: o.debut,
            fin: o.fin,
        };
        t.iter().map(zone).collect()
    };
    let couverts: Vec<_> = (c.couverts.iter().chain(&c.tunnel))
        .take(c.couverts.len().max(1))
        .map(|o| Couvert {
            genre: match o.genre {
                "galerie" => Some(Genre::Galerie),
                _ => Some(Genre::Tunnel),
            },
            ouvert: None,
            debut: o.debut,
            fin: o.fin,
            mur: o.mur,
            hauteur: o.hauteur,
            id: None,
        })
        .collect();
    let dangers: Vec<_> = (c.bords.iter())
        .map(|o| bords::Danger {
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
    let ponts = zones(&c.ponts);
    let circuit = bords::Circuit {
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
        couverts: &couverts,
        ponts: &ponts,
        sauts: &sauts,
        bords: &dangers,
    };
    let plan = circuit.planifier();
    let simple = |k: &Colonne| k.iter().map(|&v| v as f32).collect::<Vec<_>>();
    if c.limite_g.est_simple() {
        let (mut g, mut d) = (simple(&c.limite_g), simple(&c.limite_d));
        circuit.limites(&plan, &mut g, &mut d);
        for i in 0..c.n {
            c.limite_g.ecrire(i, g[i].into());
            c.limite_d.ecrire(i, d[i].into());
        }
    } else {
        let (mut g, mut d) = (c.limite_g.to_vec(), c.limite_d.to_vec());
        circuit.limites(&plan, &mut g, &mut d);
        c.limite_g = g.into();
        c.limite_d = d.into();
    }
}

fn main() {
    let args: Vec<_> = std::env::args().skip(1).collect();
    let mut e = Entrees(std::fs::read(&args[0]).unwrap(), 0);
    let mut o = Sortie::default();
    let bete = Bestiaire::nouveau();
    o.u([bete.formes.0.len()]);
    for f in &bete.formes.0 {
        o.t(&f.nom);
        o.f(f.centre);
        o.f(f.taille);
        o.triangles(&f.triangles);
    }
    o.triangles(&vegetation::fougere());
    o.triangles(&vegetation::terreau());
    let maillages = Maillages::nouveaux();
    let octets = maillages.octets();
    o.brut(octets.len(), octets.iter().map(|&v| [v]));
    let indices = &maillages.indices;
    o.brut(indices.len(), indices.iter().map(|v| v.to_le_bytes()));
    o.u([maillages.niveaux.len()]);
    for n in maillages.niveaux {
        o.u([n.premier, n.compte]);
    }
    for biome in ["foret", "cote", "montagne", "baikal", "pacifique"] {
        for graine in [0, 1, 2, 3, u32::MAX] {
            let e = Ecologie::nouvelle(graine, biome);
            for i in 0..400 {
                let (x, z) = (f64::from(i) * 37.5 - 3000., f64::from(i * i % 977) * -7.25);
                let r = e.richesse(x, z + 1500.);
                o.f([r.herbe, r.boisement]);
            }
        }
    }
    bestiaire(&mut o, &bete);
    let mut corps = Corps::nouveaux(maillages);
    let mut bibliotheque = Bibliotheque::default();
    for _ in 0..e.u() {
        circuit(&mut e, &mut o, &bete, &mut corps, &mut bibliotheque);
    }
    assert_eq!(e.1, e.0.len(), "entrées non lues");
    std::fs::write(&args[1], &o.0).unwrap();
    println!("{} octets", o.0.len());
}

fn circuit(
    e: &mut Entrees,
    o: &mut Sortie,
    bete: &Bestiaire,
    corps: &mut Corps,
    b: &mut Bibliotheque,
) {
    let id = e.texte();
    let def = CATALOGUE.iter().find(|d| d.id == id).unwrap();
    let mut c = fabriquer(def, Maths::V8).unwrap();
    if !c.ouvert {
        limiter(&mut c);
    }
    for k in [
        &c.x,
        &c.y,
        &c.z,
        &c.cap,
        &c.devers,
        &c.largeur_g,
        &c.largeur_d,
        &c.limite_g,
        &c.limite_d,
    ] {
        o.brut(k.len(), k.iter().map(|v| v.to_le_bytes()));
    }
    // Le décor tel que l'original l'a construit.
    let eau = Some(e.f()).filter(|v| !v.is_nan());
    let maillage = e
        .b()
        .then(|| (e.v::<3>(), [e.u(), e.u(), e.u()], e.nombres()));
    let lagon = e.b().then(|| (e.v::<5>(), e.b()));
    let arbres: Vec<_> = (e.nombres().chunks_exact(2))
        .map(|t| [t[0], t[1]])
        .collect();
    let enceinte = e.plage().map(|[debut, fin]| Zone { debut, fin });
    let noms = e.liste(Entrees::texte);
    let obstacles = e.liste(|e| Obstacle {
        forme: &noms[e.u()],
        roche: e.b(),
        couvre_sol: e.b(),
        matiere: e.f(),
        p: e.v(),
        s: e.v(),
        cap: e.f(),
    });
    let solides = e.liste(|e| Solide {
        rond: e.b(),
        collision: match e.u() {
            0 => Collision::Aucune,
            1 => Collision::Gradin,
            2 => Collision::Toit,
            _ => Collision::Autre,
        },
        p: e.v(),
        s: e.v(),
        cap: e.f(),
    });
    let ligne = e.plage();
    let tribunes = e.liste(|e| {
        let [
            s,
            x,
            y,
            z,
            a,
            cote,
            recul,
            longueur,
            marches,
            profondeur,
            haut,
        ] = e.v();
        Tribune {
            s,
            x,
            y,
            z,
            a,
            cote,
            recul,
            longueur,
            marches,
            profondeur,
            haut,
            couvert: e.b(),
        }
    });
    let stands = e.liste(Entrees::v);
    let graine = e.u() as u32;
    let ecologie = Ecologie::nouvelle(graine, &e.texte());
    let variantes = e.liste(|e| (e.texte(), e.u() as u32));
    let [niveau_inonde, niveau_lagune] = e.v();
    let plantes: Vec<_> = (e.nombres().chunks_exact(2))
        .map(|t| [t[0], t[1]])
        .collect();
    let [sols, eaux, habitats] = std::array::from_fn(|_| e.reponses());
    let sol = |x, z| sols.a(x, z);
    let niveau = |x, z| eaux.a(x, z);
    let habitat = |x, z| habitats.a(x, z);
    let decor = Decor {
        sol: match &maillage {
            Some(([x0, z0, pas], [nx, nz, alterne], h)) => Sol::Maillage(Maillage {
                x0: *x0,
                z0: *z0,
                pas: *pas,
                nx: *nx,
                nz: *nz,
                alterne: *alterne != 0,
                h,
            }),
            None => Sol::Fonction(&sol),
        },
        eau,
        lagon: lagon.map(|([s, niv, cap, mx, mz], local)| Lagon {
            s,
            niveau: niv,
            cap,
            mouillage: (!mx.is_nan()).then_some([mx, mz]),
            eau: &niveau,
            habitat: local.then_some(&habitat as _),
        }),
        obstacles: &obstacles,
        arbres: &arbres,
        enceinte,
    };
    // Formes rangées entre-temps par les autres modules de l'export.
    let ajouts = e.liste(|e| [e.u() as u32, e.u() as u32]);
    if let Some(([n, m], suite)) = ajouts.split_first().map(|(a, s)| (*a, s)) {
        assert!(
            suite.iter().all(|&a| a == [0, 0]),
            "forme étrangère intercalée"
        );
        b.n += n;
        b.m += m;
    }
    let connues = (b.formes.len(), b.sommets.len(), b.indices.len());

    let bosquets = vegetation::sous_bois(&c, &ecologie);
    o.bosquets(&bosquets);
    let (mut lots, mut poses) = (Vec::new(), Vec::new());
    vegetation::grouper(b, &bosquets, &mut lots, &mut poses);
    for l in &lots {
        let [x, y, z] = l.centre;
        let plage = [l.plage.depart, l.plage.compte].map(f64::from);
        o.f([
            x,
            y,
            z,
            l.rayon,
            plage[0],
            plage[1],
            l.nombre.into(),
            l.genre.into(),
        ]);
    }

    let terrain = Terrain {
        sol: &sol,
        solides: &solides,
        enceinte: ligne,
        tribunes: &tribunes,
        stands: &stands,
    };
    let mut autre = c.clone();
    let propre = c.graine.unwrap();
    for (theme, graine) in [
        ("foret", propre),
        ("pacifique", propre),
        ("foret", 14),
        ("pacifique", 0),
        ("foret", u32::MAX),
    ] {
        (autre.theme, autre.graine) = (theme.into(), Some(graine));
        let ecologie = Ecologie::nouvelle(graine, theme);
        o.bosquets(&vegetation::sous_bois(&autre, &ecologie));
    }
    (autre.graine, autre.ouvert, autre.largeur) = (Some(14), !c.ouvert, c.largeur * 0.7);
    o.bosquets(&vegetation::sous_bois(
        &autre,
        &Ecologie::nouvelle(14, "foret"),
    ));
    autre = c.clone();
    let rang = CATALOGUE.iter().position(|d| d.id == id).unwrap() as u32;
    for graine in [0, 7, u32::MAX - rang] {
        autre.graine = Some(graine);
        o.foule(&public::creer(&autre, &terrain));
    }
    autre.graine = Some(7);
    let reduites: Vec<_> = (tribunes.iter())
        .map(|t| Tribune {
            couvert: !t.couvert,
            marches: t.marches - 0.5,
            longueur: t.longueur * 0.6,
            ..*t
        })
        .collect();
    o.foule(&public::creer(
        &autre,
        &Terrain {
            enceinte: None,
            tribunes: &reduites,
            ..terrain
        },
    ));
    o.foule(&public::creer(
        &autre,
        &Terrain {
            tribunes: &[],
            stands: &[],
            ..terrain
        },
    ));
    autre = c.clone();
    autre.partition = if c.partition == "ovale-des-forges" {
        "autre"
    } else {
        "ovale-des-forges"
    };
    let semes: Vec<_> = (solides.iter().enumerate())
        .map(|(k, s)| Solide {
            collision: match k % 3 {
                0 => Collision::Toit,
                1 => Collision::Autre,
                _ => s.collision,
            },
            ..*s
        })
        .collect();
    o.foule(&public::creer(
        &autre,
        &Terrain {
            solides: &semes,
            ..terrain
        },
    ));
    (autre.partition, autre.ouvert) = (c.partition, !c.ouvert);
    let releve = |x, z| sol(x, z) + 1.5;
    o.foule(&public::creer(
        &autre,
        &Terrain {
            sol: &releve,
            ..terrain
        },
    ));
    o.foule(&public::creer(&c, &terrain));
    let (mut lots, mut poses) = (Vec::new(), Vec::new());
    let n = corps.peupler(b, &c, &terrain, &mut lots, &mut poses);
    o.u([n, lots.len(), poses.len()]);
    for Lot {
        centre: [x, y, z],
        rayon,
        plage,
        depart,
        nombre,
        genre,
    } in lots
    {
        let entiers = [plage.depart, plage.compte, depart, nombre, genre].map(f64::from);
        o.f([x, y, z, rayon]);
        o.f(entiers);
    }
    poses.iter().for_each(|p| o.pose(p));

    let graine_circuit = c.graine;
    let grille = Grille::nouvelle(&c, &decor);
    o.grille(&grille);
    let faune = animaux::fabriquer(&c, &decor, &grille, bete, b, |etat| o.etat(etat));
    o.brut(faune.len(), faune.iter().map(|&v| [v]));
    for (theme, graine) in variantes {
        let marseille = id == "marseille" && theme == "marseille";
        c.id = if marseille { "marseille" } else { "x" }.into();
        (c.theme, c.graine) = (theme, Some(graine));
        // La grille ne dépend ni du paysage ni de la graine.
        let faune = animaux::fabriquer(&c, &decor, &grille, bete, b, |etat| o.etat(etat));
        o.brut(faune.len(), faune.iter().map(|&v| [v]));
    }
    if let Some(raccord) = &mut c.raccord {
        // Paysages décalés, dont l'un franchit l'arrivée.
        for (_, zone) in &mut raccord.troncons_themes {
            for s in [&mut zone.debut, &mut zone.fin] {
                *s = (*s + c.longueur * 0.3) % c.longueur;
            }
        }
        let faune = animaux::fabriquer(&c, &decor, &grille, bete, b, |etat| o.etat(etat));
        o.brut(faune.len(), faune.iter().map(|&v| [v]));
    }
    // Circuit ouvert, chaussée sans largeur et stands plus profonds que le corridor ; puis sans arrivée connue.
    let mut nu = c.clone();
    (nu.id, nu.raccord, nu.ouvert, nu.largeur) = ("x".into(), None, true, 0.);
    (nu.largeur_g, nu.largeur_d) = (Vec::new().into(), Vec::new().into());
    if let Some(s) = &mut nu.stands {
        s.d_fond = 300.;
    }
    for (theme, graine, depart, arrivee) in [
        ("montagne", (1 << 31) + rang, 200., c.longueur * 0.6),
        ("desert", 5, 0., f64::NAN),
    ] {
        (nu.theme, nu.graine) = (theme.into(), Some(graine));
        (nu.depart, nu.arrivee) = (depart, arrivee);
        let grille = Grille::nouvelle(&nu, &decor);
        if theme == "montagne" {
            o.grille(&grille);
        }
        let faune = animaux::fabriquer(&nu, &decor, &grille, bete, b, |etat| o.etat(etat));
        o.brut(faune.len(), faune.iter().map(|&v| [v]));
    }
    // Le même circuit inondé, planté d'arbres et sans enceinte ni raccord de paysages, ramené sur une maille de 2 m.
    (c.id, c.theme, c.graine, c.raccord) = ("x".into(), "pacifique".into(), graine_circuit, None);
    let maille = |t: &[f64]| -> Vec<f64> { t.iter().map(|v| (v / 2.).floor() * 2.).collect() };
    (c.x, c.z) = (maille(&c.x).into(), maille(&c.z).into());
    let decor = Decor {
        eau: Some(niveau_inonde),
        lagon: decor.lagon.map(|l| Lagon {
            niveau: niveau_lagune,
            ..l
        }),
        arbres: &plantes,
        enceinte: None,
        ..decor
    };
    let grille = Grille::nouvelle(&c, &decor);
    o.grille(&grille);
    let faune = animaux::fabriquer(&c, &decor, &grille, bete, b, |etat| o.etat(etat));
    o.brut(faune.len(), faune.iter().map(|&v| [v]));
    let nouvelles = &b.formes[connues.0..];
    o.u([nouvelles.len()]);
    for (nom, plage) in nouvelles {
        o.t(nom);
        o.u([plage.depart as usize, plage.compte as usize]);
    }
    for nouveaux in [&b.sommets[connues.1..], &b.indices[connues.2..]] {
        o.brut(nouveaux.len(), nouveaux.iter().map(|&v| [v]));
    }
}
