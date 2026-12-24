//! Assemblage du décor d'un circuit : route, relief, mobilier, paysages, lots de dessin et herbier.
//!
//! Traduit de `src/decor.js` et de `poser` dans `src/bords.js`. Les tirages se font dans l'ordre d'origine.
// Une comparaison niée garde le sort que l'original fait aux NaN.
#![allow(clippy::neg_cmp_op_on_partial_ord)]
mod amenagement;
mod arbres;
mod axe;
mod bords;
mod flux;
mod herbier;
mod image;
mod lots;
mod mobilier;
mod obstacles;
mod outils;
mod peuplement;
mod reperes;
mod route;
mod saison;
pub mod sans_fin;
mod soleil;
mod soutenements;
mod terrain;
mod themes;
mod tunnels;

pub use amenagement::{Architecture, Enceinte, Gradins, PlaceStands};
pub use arbres::{CASE_ARBRES, SourceFeuilles};
pub use axe::{Index, Sonde, limites};
pub use bords::{limiter, planifier as planifier_bords};
pub use flux::Flux;
pub use herbier::{Herbier, Surface as SurfaceHerbe, TriangleHerbe};
pub use image::{
    ARBRES_EPARS, BASCULE_ARBRES, CaseArbres, LotImage, PIXELS_BASCULE, REFERENCE_BASCULE,
    basculer_arbres, lots_second_moteur,
};
pub use mobilier::{Portique, Rail};
pub use obstacles::{Contour, Obstacle};
pub use soleil::{Course, Lieu};
pub use terrain::{Grille, Horizon, Terrain};
pub use themes::{Atmosphere, Famille, Periode, Profil, Theme, ZoneExterieure};

use super::batiments::{self, Maison, Site};
use super::calcul::Vecteur;
use super::lieux::Lieux;
use super::lieux::destinations::Pont;
use super::marseille::{self, Marseille};
use super::objet::{Marqueur, Objet};
use super::ovale::{self, palmiers};
use super::paysages::secteurs::{self, Secteurs};
use super::paysages::{baikal, cimes};
use super::{Limites, Lointain, Lot, Nappe, Proche, Solide};
use crate::circuit::{Maths, Parcours, min};
use crate::export::vegetation::Ecologie;
use arbres::{Cases, Foret};
use image::{DemiFormes, Mesure};
use lots::{Chantier, Cle};
use reperes::Reperes;
use std::collections::{HashMap, HashSet};
use std::sync::{Arc, OnceLock};

/// Palier de construction.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Qualite {
    /// Aussi celui d'un réglage absent ou inconnu.
    #[default]
    Basse,
    Moyenne,
    Haute,
}
/// Réglages du décor. Les clients natifs activent les matières, les sols et les pierres procéduraux.
#[derive(Clone, Debug, PartialEq)]
pub struct Options {
    pub qualite: Qualite,
    /// Palier des arbres, sinon celui du décor.
    ///
    /// L'original lit ici le palier du décor tel qu'il est écrit : un décor demandé en « ultra » se bâtit au palier
    /// léger avec des arbres au palier fin. L'appelant le traduit par `qualite: Basse, qualite_arbres: Some(Haute)`.
    pub qualite_arbres: Option<Qualite>,
    /// Bibliothèque de lieux, palettes photographiques et relief plus fin.
    pub organique: bool,
    pub matieres: bool,
    pub sols_proceduraux: bool,
    pub pierres_procedurales: bool,
    /// L'herbe est plantée : les sols nus gardent leur propre matière.
    pub vegetation: bool,
    pub decor_cinema: bool,
    pub neige_volume: bool,
    /// Le décor se charge par portions, voir [`Flux`].
    pub progressif: bool,
    /// Garages et maisons détaillés plutôt que des boîtes.
    pub batiments: bool,
    /// Panneaux de freinage chiffrés et chevrons.
    pub reperes_virages: bool,
    /// Vrais spectateurs, dessinés à part.
    pub public: bool,
    /// Sans saison choisie, le décor garde l'été sans ses fêtes.
    pub saison: Option<Periode>,
    /// Direction du soleil imposée par le circuit.
    pub soleil: Option<Vecteur>,
    pub horizon: Option<Horizon>,
    /// Nombre d'arbres imposé.
    pub arbres: Option<f64>,
    /// Facteur des distances de bascule.
    pub echelle_bascule: f64,
    /// Arbres de ville de Marseille tels que l'export natif les relève (`avecArbres` de `natif/macos/decor.cjs`) :
    /// une boîte par arbre, qui porte son essence, sa taille et son cap. Sans effet sur les autres circuits.
    pub arbres_releves: bool,
}
impl Default for Options {
    fn default() -> Self {
        Self {
            qualite: Qualite::Basse,
            qualite_arbres: None,
            organique: false,
            matieres: true,
            sols_proceduraux: false,
            pierres_procedurales: false,
            vegetation: false,
            decor_cinema: false,
            neige_volume: false,
            progressif: false,
            batiments: true,
            reperes_virages: true,
            public: false,
            saison: None,
            soleil: None,
            horizon: None,
            arbres: None,
            echelle_bascule: 1.,
            arbres_releves: false,
        }
    }
}

/// Formes et relevés partagés par tous les décors.
pub struct Ressources {
    pub lieux: Lieux,
    pub marseille: Marseille,
    formes: DemiFormes,
}
impl Ressources {
    pub fn charger(m: Maths) -> Self {
        let (lieux, marseille) = (Lieux::nouveau(m, false), Marseille::charger());
        let mut formes = DemiFormes::default();
        for (nom, triangles) in lieux.formes() {
            formes.ajouter(nom, triangles);
        }
        for (nom, triangles) in &palmiers::formes(m) {
            formes.ajouter(nom, triangles);
        }
        for f in marseille.formes() {
            formes.ajouter(&f.nom, &f.triangles);
        }
        Self {
            lieux,
            marseille,
            formes,
        }
    }
}

/// Rive du Baïkal et ses lieux nommés.
#[derive(Clone, Debug, PartialEq)]
pub struct RiveBaikal {
    pub maisons: Vec<baikal::Maison>,
    pub lieux: [(&'static str, Vecteur); 3],
}
/// Décor complet d'un circuit.
pub struct Decor<'a> {
    /// Primitives posées ; les autres listes n'en gardent que le rang.
    pub objets: Vec<Objet>,
    /// Rubans de la route, relief et eaux, puis pierre des soutènements.
    pub nappes: Vec<Nappe>,
    pub lots: Vec<LotImage>,
    /// Lots d'avant le regroupement des arbres, lus par l'herbier et les collisions.
    pub lots_herbier: Vec<LotImage>,
    /// Pierres que les voitures poussent.
    pub mobiles: Vec<u32>,
    pub rails: Vec<Rail>,
    pub atmosphere: Atmosphere,
    pub theme: Theme,
    pub soleil: Course,
    pub portique: Portique,
    pub obstacles: Vec<Obstacle>,
    pub terrain: Terrain<'a>,
    /// Limites de la chaussée à gauche et à droite.
    pub limites: [Vec<f64>; 2],
    pub arbres: Vec<[f64; 2]>,
    /// Portion bordée de tribunes : une caméra s'y place devant elles.
    pub enceinte: Enceinte,
    /// Lampes des tunnels et des galeries ; `None` sans ouvrage couvert.
    pub lampes: Option<Vec<Vecteur>>,
    pub feuilles: Vec<SourceFeuilles>,
    /// Gradins à peupler de vrais spectateurs.
    pub gradins: Option<Gradins>,
    pub architecture: Option<Architecture<'a>>,
    pub lieux: Option<Vec<Marqueur>>,
    pub baikal: Option<RiveBaikal>,
    pub saison: Profil,
    pub ecologie: Ecologie,
    pub qualite: Qualite,
    /// Hauteur de l'herbe, rase en forêt l'automne.
    pub tonte: f64,
    pub flux: Option<Flux>,
    c: &'a Parcours,
    cle_herbier: CleHerbier,
    herbier: OnceLock<Arc<Herbier>>,
}
/// Réglages qui nomment un herbier gardé : palier léger, nombre d'arbres, décor progressif, décor de cinéma, horizon.
type CleHerbier = (bool, u64, bool, bool, Option<Horizon>);
/// Herbiers déjà ouverts d'un circuit, un par réglage. Chaque circuit a les siens.
///
/// Comme dans l'original, le réglage ne retient ni le palier moyen ou fin, ni les matières, ni le public : un décor
/// de même saison reprend tel quel l'herbier gardé, même bâti avec d'autres options.
#[derive(Clone, Debug, Default)]
pub struct Herbiers(HashMap<CleHerbier, (Periode, Arc<Herbier>)>);
impl Decor<'_> {
    /// Prairies où l'herbe pousse, ouvertes une seule fois par décor. Un herbier gardé de la même saison est repris ;
    /// celui d'une autre saison prête son découpage si le sol n'a pas changé.
    pub fn herbier(&self, gardes: &mut Herbiers) -> Arc<Herbier> {
        if let Some(h) = self.herbier.get() {
            return h.clone();
        }
        let garde = gardes.0.get(&self.cle_herbier);
        let herbier = match garde {
            Some((saison, h)) if *saison == self.saison.id => h.clone(),
            _ => {
                let objets = (self.lots_herbier.iter())
                    .flat_map(|l| &l.objets)
                    .map(|&i| &self.objets[i as usize]);
                let entree = herbier::Entree {
                    c: self.c,
                    nappes: &self.nappes,
                    objets,
                    limites: vue_limites(&self.limites),
                    enceinte: self.enceinte,
                    eau: self.terrain.niveau_eau,
                };
                Arc::new(Herbier::nouveau(entree, garde.map(|g| &*g.1)))
            }
        };
        (gardes.0).insert(self.cle_herbier, (self.saison.id, herbier.clone()));
        self.herbier.get_or_init(|| herbier).clone()
    }
    /// Herbe sous un point, jamais dans une eau locale.
    pub fn surface_herbe(&self, herbier: &Herbier, x: f64, z: f64) -> Option<SurfaceHerbe> {
        let noye = (self.terrain.niveau_eau_local(x, z)).is_some_and(f64::is_finite);
        if noye { None } else { herbier.surface(x, z) }
    }
    /// Saison du paysage dominant à cet endroit.
    pub fn saison_a(&self, x: f64, z: f64) -> &Profil {
        arbres::saison_a(&self.terrain, &self.saison, x, z)
    }
}
fn vue_limites([g, d]: &[Vec<f64>; 2]) -> Limites<'_> {
    Limites { g, d }
}

/// Le relief et la route, tels que les lieux les lisent.
struct AvecRoute<'e, 'a> {
    terrain: &'e Terrain<'a>,
    route: &'e [Nappe],
}
impl super::Terrain for AvecRoute<'_, '_> {
    fn sol(&self, x: f64, z: f64) -> f64 {
        self.terrain.sol(x, z)
    }
    fn niveau_eau(&self) -> Option<f64> {
        self.terrain.niveau_eau
    }
    fn nappes(&self) -> Option<&[Nappe]> {
        Some(&self.terrain.nappes)
    }
    fn nappes_route(&self) -> &[Nappe] {
        self.route
    }
    fn lagon(&self) -> Option<&super::paysages::lagon::Reperes> {
        super::Terrain::lagon(self.terrain)
    }
    fn niveau_eau_a(&self, x: f64, z: f64) -> f64 {
        super::Terrain::niveau_eau_a(self.terrain, x, z)
    }
}

/// Palette du circuit avec le soleil de la saison, ses matières et son niveau d'eau.
fn preparer_theme(c: &Parcours, options: &Options, saison: &Profil) -> (Theme, Course) {
    let m = c.maths;
    let mut th = Theme::nomme(&c.theme, m)
        .or_else(|| Theme::nomme("foret", m))
        .expect("la forêt a une palette");
    if options.organique {
        th = th.photo(&c.theme);
    }
    if let Some(soleil) = options.soleil {
        th.atmosphere.direction_soleil = soleil;
    }
    let course = soleil::course(c, &c.theme, th.atmosphere.direction_soleil, saison.id);
    th.atmosphere.direction_soleil = course.jour;
    th.matieres = options.matieres && (options.organique || c.theme == "foret");
    th.asphalte = if options.qualite != Qualite::Basse && options.matieres {
        themes::ASPHALTE
    } else {
        14.125
    };
    // L'eau ne noie jamais la piste.
    let bas = c.y.iter().fold(f64::INFINITY, |a, &b| min(a, b));
    th.eau = th.eau.map(|eau| min(eau, bas - 2.5));
    (th, course)
}
/// Atmosphère du circuit : tout le terrain est dehors, et la saison règle la lumière.
fn preparer_atmosphere(c: &Parcours, th: &Theme, saison: &Profil) -> Atmosphere {
    let mut a = th.atmosphere.clone();
    if a.zones_exterieures.is_empty() {
        a.zones_exterieures.push(ZoneExterieure {
            x: 0.,
            z: 0.,
            w: 1e7,
            d: 1e7,
        });
    }
    if c.id == "marseille" {
        a.densite_brume = 0.00046;
    }
    saison.atmosphere(&a)
}

/// Construit le décor. Les stands du parcours sont préparés et ses limites resserrées par [`limiter`].
pub fn construire<'a>(c: &'a Parcours, ressources: &'a Ressources, options: &Options) -> Decor<'a> {
    let (qualite, organique) = (options.qualite, options.organique);
    let leger = qualite == Qualite::Basse;
    let est_ovale = c.partition == "ovale-des-forges";
    let est_marseille = c.id == "marseille";
    let graine = lots::graine_du_decor(c);
    let ecologie = Ecologie::nouvelle(c.graine.unwrap_or(0), &c.theme);
    let saison = Profil::nouveau(options.saison.unwrap_or_default(), &c.theme);
    let (theme, course) = preparer_theme(c, options, &saison);
    let pierres_procedurales = c.theme == "montagne"
        && qualite == Qualite::Haute
        && options.matieres
        && options.pierres_procedurales;
    let neige_volume = options.decor_cinema || options.neige_volume;

    let limites = axe::limites(c);
    let vue = vue_limites(&limites);
    let index = Index::nouveau(c);
    let interroger = |x: f64, z: f64, rayon: f64| -> Proche { index.interroger(x, z, rayon) };
    let troncons = secteurs::troncons(c);
    let decoupage = Secteurs::nouveau(c, &troncons).map(Arc::new);
    let portions = (decoupage.as_ref()).map(|d| secteurs::portions(c, &troncons, d, false));
    let fjord = (portions.iter().flatten()).find(|p| p.theme == "fjord");
    let pont = if portions.is_none() || fjord.is_some() {
        Pont::planifier(c, fjord)
    } else {
        None
    };
    let plan_bords = planifier_bords(c);
    let reperes = options.reperes_virages.then(|| Reperes::nouveaux(c));
    let plan_cimes = cimes::Plan::nouveau(c);

    // Route, relief, puis leurs pigments de saison.
    let ecologie_sol = (!leger).then_some(&ecologie);
    let mut troncons = route::nappes(&route::Entree {
        c,
        theme: &theme,
        limites: vue,
        ecologie: ecologie_sol,
        saison: &saison,
        reperes: reperes.as_ref().map(|r| &r.vibreurs[..]),
        pont: pont.as_ref(),
        cimes: plan_cimes.as_ref(),
        secteurs: decoupage.as_deref(),
        organique,
        neige_volume,
    });
    let entree = terrain::Entree {
        c,
        theme: &theme,
        index: &index,
        graine: f64::from(graine),
        ecologie: ecologie_sol,
        organique,
        saison: &saison,
        pont: pont.as_ref(),
        cimes: plan_cimes.as_ref(),
        secteurs: decoupage.as_deref(),
        marseille: Some(&ressources.marseille),
        corridor: options.progressif,
        decor_cinema: options.decor_cinema,
        neige_volume,
        horizon: options.horizon,
    };
    let degager = est_ovale || c.croisement.is_some();
    let mut terrain = terrain::construire(&entree, degager.then_some(&troncons[..]));
    let tremplin = route::raccorder_tremplin(c, &mut troncons, |x, z| terrain.sol_rendu(x, z));
    let (mut route, rives): (Vec<_>, Vec<_>) =
        troncons.into_iter().map(|t| (t.nappe, t.rives)).unzip();
    route.extend(tremplin);
    let mut relief = std::mem::take(&mut terrain.nappes);
    saison::teindre(
        route.iter_mut().chain(&mut relief),
        &terrain,
        &theme,
        &saison,
        &ecologie,
    );
    terrain.nappes = relief;

    let habitations = (terrain.baikal.as_ref()).map(|p| p.habitations(c, &terrain, &interroger));
    let mut architecture = options.batiments.then(Architecture::default);
    let mut ch = Chantier::nouveau(
        c,
        &theme,
        &saison,
        vue,
        &index,
        &terrain,
        &ressources.lieux,
        organique,
        leger,
    );

    // Bord de piste et ligne droite principale.
    let virages = crate::virages::planifier(&crate::virages::Axe::from(c));
    let rails = ch.glissieres(&virages, reperes.as_ref(), &plan_bords, est_ovale);
    ch.murets_stands();
    let lampes = ch.couverts();
    ch.virages_serres(reperes.as_ref(), est_ovale);
    ch.postes(architecture.as_mut().map(|a| &mut a.maisons));
    let portique = ch.depart();
    let (candidats, mut gradins) = amenagement::planifier(c);
    if est_ovale {
        ovale::asseoir(c, &mut gradins.tribunes, &terrain);
    }
    if !est_marseille {
        ch.tribunes(&candidats, &gradins, options.public, architecture.as_mut());
        if !est_ovale {
            ch.passerelle();
        }
    }

    // Peuplement, bâtiments, bords de route et repères.
    let arbres_legers = leger && options.qualite_arbres.unwrap_or(qualite) == Qualite::Basse;
    let mut foret = Foret {
        ecologie: &ecologie,
        pont: pont.as_ref(),
        maisons: habitations.as_deref().unwrap_or_default(),
        cases: (!arbres_legers).then(Cases::default),
        positions: Vec::new(),
        feuilles: Vec::new(),
    };
    let reglages = peuplement::Reglages {
        arbres: options.arbres,
        cinema: options.decor_cinema,
        ovale: est_ovale,
    };
    let maisons = architecture.as_mut().map(|a| &mut a.maisons);
    ch.peupler(&mut foret, &reglages, maisons);
    ch.hameau_baikal(foret.maisons, architecture.as_mut());
    if let Some(a) = &architecture {
        ch.detailler(&a.maisons);
    }
    ch.bords(&plan_bords, &mut foret, decoupage.as_deref());
    if let Some(r) = &reperes {
        ch.poser_reperes(r);
    }
    ch.annoncer_sauts();

    // Lieux remarquables.
    if let Some(plan) = &plan_cimes {
        let mut outils = super::Outils {
            terrain: &terrain,
            limites: vue,
            interroger: &interroger,
            leger,
            neige: saison.neige,
            secteur: None,
            ajouter: &mut |lot| {
                ch.ajouter(lot);
            },
        };
        plan.poser(&mut outils, pierres_procedurales);
    }
    let releve = options.arbres_releves;
    let marseille = ch.marseille(&ressources.marseille, qualite, releve, foret.cases.as_mut());
    let avec_route = AvecRoute {
        terrain: &terrain,
        route: &route,
    };
    let mut par_paysage = |poser: &mut dyn FnMut(super::Outils) -> Vec<Marqueur>| {
        let mut marqueurs = Vec::new();
        let mut un = |secteur: Option<&secteurs::Secteur>, neige: bool| {
            marqueurs.extend(poser(super::Outils {
                terrain: &avec_route,
                limites: vue,
                interroger: &interroger,
                leger,
                neige,
                secteur,
                ajouter: &mut |lot| {
                    ch.ajouter(lot);
                },
            }));
        };
        match &portions {
            None => un(None, saison.neige),
            Some(portions) => {
                for s in portions {
                    un(Some(s), Profil::nouveau(saison.id, &s.theme).neige);
                }
            }
        }
        marqueurs
    };
    let bibliotheque = &ressources.lieux;
    let destinations = par_paysage(&mut |mut outils| {
        (bibliotheque.poser_destination(c, &mut outils, pont.as_ref())).unwrap_or_default()
    });
    let mut lieux = (organique && !est_marseille && !est_ovale)
        .then(|| par_paysage(&mut |outils| bibliotheque.poser(c, outils)));
    if est_ovale {
        lieux = Some(ovale::poser(
            c,
            &terrain,
            &vue,
            &interroger,
            &mut |lot| {
                ch.ajouter(lot);
            },
            &gradins.tribunes,
        ));
    }
    if !marseille.is_empty() {
        lieux = Some(marseille);
    } else if !destinations.is_empty() {
        let premiers = lieux.filter(|_| portions.is_some()).unwrap_or_default();
        lieux = Some(premiers.into_iter().chain(destinations).collect());
    }

    // Lots, collisions et cases d'arbres.
    ch.degager_stands(foret.cases.as_mut());
    ch.finir_matieres(pierres_procedurales, est_ovale);
    let formes = organique.then_some(&ressources.formes);
    let mut lots_herbier = ch.finir_lots(formes);
    let obstacles: Vec<_> = (lots_herbier.iter().flat_map(|l| &l.objets))
        .filter_map(|&i| Obstacle::lire(&ch.objets[i as usize]))
        .collect();
    let mesure = Mesure {
        m: c.maths,
        reserve: &ch.objets,
        formes,
    };
    let mut lots = match &foret.cases {
        Some(cases) => mesure.lots_image(&lots_herbier, cases),
        None => lots_herbier.clone(),
    };
    mesure.cacher_troncs(&lots_herbier, &mut lots);
    if options.saison.is_some() {
        lots.extend(ch.fetes(qualite, &obstacles, gradins.enceinte));
    }
    image::etirer_bascules(&mut lots, &mut lots_herbier, options.echelle_bascule);
    let Chantier {
        objets, mobiles, ..
    } = ch;

    let baikal = terrain.baikal.as_ref().map(|p| {
        let lieu = |nom, t: f64| {
            let [x, z] = p.monde(p.rivage(t) - 90., t);
            (nom, [x, terrain.sol(x, z), z])
        };
        RiveBaikal {
            maisons: habitations.clone().unwrap_or_default(),
            lieux: [
                lieu("Cap des Pins", p.cap),
                lieu("Anse Claire", p.baie),
                lieu("Éperon du Nord", 880.),
            ],
        }
    });
    let (arbres, feuilles) = (foret.positions, foret.feuilles);
    peindre_sols(route.iter_mut().chain(&mut terrain.nappes), options);
    let soutenements = soutenements::poser(c, &route, &rives, &terrain, &index);
    route.append(&mut terrain.nappes);
    route.extend(soutenements);
    let tonte = if c.theme == "foret" && saison.id == Periode::Automne {
        0.40
    } else {
        1.
    };
    Decor {
        objets,
        nappes: route,
        flux: (options.progressif).then(|| Flux::nouveau(c.maths, &lots)),
        lots,
        lots_herbier,
        mobiles,
        rails,
        atmosphere: preparer_atmosphere(c, &theme, &saison),
        theme,
        soleil: course,
        portique,
        obstacles,
        terrain,
        arbres,
        enceinte: gradins.enceinte,
        limites,
        lampes,
        feuilles,
        gradins: options.public.then_some(gradins),
        architecture,
        lieux,
        baikal,
        saison,
        ecologie,
        qualite,
        tonte,
        c,
        cle_herbier: cle_herbier(leger, options),
        herbier: OnceLock::new(),
    }
}
fn cle_herbier(leger: bool, options: &Options) -> CleHerbier {
    // L'original écrit le nombre d'arbres dans la clé : sans réglage, 2 600.
    let arbres = match options.arbres.unwrap_or(2600.) {
        a if a.is_nan() => f64::NAN,
        a => a + 0.,
    };
    (
        leger,
        arbres.to_bits(),
        options.progressif,
        options.decor_cinema,
        options.horizon,
    )
}
/// Pigments interpolés, puis recettes de sol et de roche quand les sols sont procéduraux.
fn peindre_sols<'n>(nappes: impl Iterator<Item = &'n mut Nappe>, options: &Options) {
    let matiere = if options.vegetation { 25.125 } else { 25. };
    for n in nappes {
        if !matches!(n.genre, "accotement" | "terrain" | "panorama") {
            continue;
        }
        n.teinte_lisse = true;
        if !options.sols_proceduraux {
            continue;
        }
        let nu = !options.vegetation && n.genre != "accotement";
        for m in n.sommets.iter_mut().skip(9).step_by(super::nappe::PAS) {
            if n.genre == "terrain" && (*m == 9. || *m == 23.) {
                *m = 23.;
            } else if matches!(*m, 8. | 8.125 | 25.125) || nu && matches!(*m, 3. | 9. | 23. | 25.) {
                *m = matiere;
            }
        }
    }
}

/// Ouvrages maçonnés : ils suivent le réglage des pierres, les rochers naturels celui des matières.
const PIERRES_MONTAGNE: [&str; 5] = [
    "roche-tunnel",
    "portail-tunnel",
    "arche-cimes",
    "tympan-cimes",
    "rive-pont-cimes",
];

impl<'a> Chantier<'_, 'a> {
    /// Hameau boréal, présent dans les deux niveaux de détail.
    fn hameau_baikal(
        &mut self,
        maisons: &[baikal::Maison],
        mut architecture: Option<&mut Architecture<'a>>,
    ) {
        let c = self.c;
        for q in maisons {
            let objets = q.objets(self.m, self.saison.neige);
            self.ajouter(Lot::repris(objets, usize::MAX, q.x, q.z));
            if let Some(a) = &mut architecture {
                a.maisons.push(Maison {
                    site: Site {
                        x: q.x,
                        z: q.z,
                        sol: q.sol,
                        a: q.a,
                        graine: c.graine.unwrap_or(0),
                    },
                    l: q.l,
                    w: q.w,
                    h: 3.2,
                    theme: &c.theme,
                    bas: Some(q.bas),
                    enduit: None,
                    cabane: false,
                    baikal: Some(q.variante),
                });
            }
        }
    }
    /// Détails des maisons, chacune dans son lot : ils ne retardent pas la bascule d'une forêt.
    fn detailler(&mut self, maisons: &[Maison]) {
        let options = batiments::Options {
            detail: !self.leger,
            neige: self.saison.neige,
            patine: self.organique,
        };
        for (i, maison) in maisons.iter().enumerate() {
            let bati = batiments::maison(self.m, maison, &options);
            let lot = Lot {
                objets: bati.objets,
                loin: bati.loin,
                ..Lot::default()
            };
            self.verser(Cle::Maison(i), false, lot);
            self.groupes.ouvrir(Cle::Maison(i), false).bascule = Some(180.);
        }
    }
    /// Bâti, monuments et îles de Marseille ; rend ses repères. `releve` : chaque arbre de ville devient la boîte que
    /// l'export natif relève, rangée aussi dans les cases d'arbres.
    fn marseille(
        &mut self,
        ville: &Marseille,
        qualite: Qualite,
        releve: bool,
        mut cases: Option<&mut Cases>,
    ) -> Vec<Marqueur> {
        let terrain = self.terrain;
        let sol = |x: f64, z: f64| terrain.sol(x, z);
        let pose = ville.poser(
            self.c,
            &marseille::Outils {
                sol: Some(&sol),
                qualite: match qualite {
                    Qualite::Basse => marseille::Qualite::Basse,
                    Qualite::Moyenne => marseille::Qualite::Moyenne,
                    Qualite::Haute => marseille::Qualite::Haute,
                },
                qualite_arbres: None,
                saison: None,
                rochers: marseille::ROCHERS_GALETS,
                arbres: releve,
            },
        );
        let Some(pose) = pose else {
            return Vec::new();
        };
        for g in pose.groupes {
            let arbre = g.origine == marseille::Origine::Arbre;
            let (objets, loin) = if arbre {
                (
                    g.objets.first().map(relever).into_iter().collect(),
                    Vec::new(),
                )
            } else {
                let objets: Vec<_> = g.objets.into_iter().map(convertir).collect();
                let loin = match g.loin {
                    marseille::Loin::Rien => Vec::new(),
                    marseille::Loin::Memes => (0..objets.len()).map(Lointain::Meme).collect(),
                    marseille::Loin::Autres(v) => (v.into_iter())
                        .map(|o| Lointain::Propre(Box::new(convertir(o))))
                        .collect(),
                };
                (objets, loin)
            };
            let rangs = self.ajouter(Lot {
                objets,
                loin,
                x: g.x,
                z: g.z,
            });
            if arbre && let Some(cases) = cases.as_deref_mut() {
                cases.ranger(g.x, g.z, &rangs);
            }
        }
        let marqueur = |q: marseille::Marqueur| Marqueur {
            nom: q.nom.into(),
            genre: "",
            p: q.p,
            rayon: q.rayon,
            hauteur: q.hauteur,
        };
        pose.marqueurs.into_iter().map(marqueur).collect()
    }

    /// Libère l'aire des stands, dans les lots puis dans les cases d'arbres.
    fn degager_stands(&mut self, cases: Option<&mut Cases>) {
        let mut groupes = std::mem::take(&mut self.groupes);
        let mut refuses = HashSet::new();
        for g in &mut groupes.liste {
            self.degager(&mut g.objets, &mut refuses);
            self.degager(&mut g.loin, &mut refuses);
        }
        self.groupes = groupes;
        if let Some(cases) = cases
            && self.c.stands.is_some()
        {
            cases.liste.retain_mut(|l| {
                self.degager(&mut l.objets, &mut refuses);
                self.degager(&mut l.loin, &mut refuses);
                !l.objets.is_empty()
            });
        }
    }
    /// Matières FERRO à la place des recettes génériques, sans toucher aux formes ni aux solides.
    fn finir_matieres(&mut self, pierres: bool, est_ovale: bool) {
        let matieres = self.theme.matieres;
        if !matieres && !pierres {
            return;
        }
        for g in &self.groupes.liste {
            if g.objets.is_empty() && (!self.organique || g.loin.is_empty()) {
                continue;
            }
            for &i in g.objets.iter().chain(&g.loin) {
                let o = &mut self.objets[i as usize];
                let genre = o.solide.as_ref().map_or("", |s| s.genre);
                let stipe = matches!(&*o.forme, "alizes-stipe" | "alizes-stipe-loin");
                if est_ovale && matieres && o.mat == 26. && stipe {
                    // Écorce annelée, de près comme de loin.
                    o.mat = 25.875;
                } else if o.mat == 3. && matieres && genre != "portail-tunnel" {
                    o.mat = themes::BETON;
                } else if o.mat == 9. {
                    let ouvrage = PIERRES_MONTAGNE.contains(&genre)
                        || genre == "refuge-cimes" && o.partie == Some("socle-refuge");
                    let sculpte = matches!(genre, "roche-tunnel" | "portail-tunnel")
                        && o.forme.starts_with("bitume-lieu-");
                    let change = if ouvrage {
                        pierres || sculpte && matieres
                    } else {
                        matieres
                    };
                    if change {
                        o.mat = themes::ROCHE;
                    }
                }
            }
        }
    }
    fn finir_lots(&self, formes: Option<&DemiFormes>) -> Vec<LotImage> {
        let mesure = Mesure {
            m: self.m,
            reserve: &self.objets,
            formes,
        };
        let allege = self.leger && self.organique;
        (self.groupes.liste.iter())
            .filter(|g| !g.objets.is_empty() || formes.is_some() && !g.loin.is_empty())
            .map(|g| {
                // Un tronc y tient en un pixel.
                let defaut = match (allege, g.lointain) {
                    (true, true) => 480.,
                    (true, false) => 280.,
                    (false, true) => 900.,
                    (false, false) => 520.,
                };
                let mut lot = LotImage {
                    objets: g.objets.clone(),
                    loin: g.loin.clone(),
                    bascule: g.bascule.unwrap_or(defaut),
                    ..LotImage::default()
                };
                mesure.mesurer(&mut lot);
                lot
            })
            .collect()
    }
}
/// Boîte qui tient lieu d'arbre dans le relevé de l'export natif : même pose que le modèle, ni matière ni couleur.
fn relever(o: &marseille::Objet) -> Objet {
    let releve = o.arbre.and_then(|a| a.releve);
    let essence = |espece| match espece {
        "platane" => "feuillu",
        "cypres" => "conifere",
        _ => "pin",
    };
    Objet {
        arbre_ville: releve.map(|r| essence(r.1)),
        hauteur_arbre: releve.map(|r| r.0),
        espece_marseille: releve.map(|r| r.1),
        ..Objet::neuf("box", o.p, o.s, o.r.unwrap_or_default(), 0., [0.; 3])
    }
}
fn convertir(o: marseille::Objet) -> Objet {
    Objet {
        forme: o.forme,
        p: o.p,
        s: o.s,
        r: o.r.unwrap_or_default(),
        mat: o.mat,
        couleur: o.couleur,
        emission: o.emission,
        dehors: o.monde.then_some(true),
        surface: o.monde.then_some("object"),
        architecture: (!o.architecture.is_empty()).then_some(o.architecture),
        partie: (!o.partie.is_empty()).then_some(o.partie),
        solide: o.solide.map(|s| Solide::obstacle(s.genre())),
        bois_arbre: o.arbre.filter(|a| a.bois).map(|_| true),
        hauteur_arbre: o.arbre.and_then(|a| a.releve).map(|r| r.0),
        espece_marseille: o.arbre.and_then(|a| a.releve).map(|r| r.1),
        triangles_masque: (o.architecture == "marseille-bati").then(|| o.masque.into()),
        ..Objet::default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn la_cle_d_un_herbier_lit_le_nombre_d_arbres_comme_l_original() {
        let avec = |arbres| Options {
            arbres,
            ..Options::default()
        };
        let cle = |arbres| cle_herbier(false, &avec(arbres));
        assert_eq!(cle(None), cle(Some(2600.)));
        assert_eq!(cle(Some(0.)), cle(Some(-0.)));
        assert_eq!(cle(Some(f64::NAN)), cle(Some(-f64::NAN)));
        assert_ne!(cle(None), cle(Some(0.)));
        assert_ne!(cle(None), cle_herbier(true, &avec(None)));
    }
}
