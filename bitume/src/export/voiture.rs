//! Modèle de la monoplace : carrosserie, mécanique, pilote et poste de pilotage, posés au repos.
pub(crate) mod accueil;
pub(crate) mod anatomie;
pub(crate) mod caisse;
pub(crate) mod commandes;
pub(crate) mod decoupe;
pub(crate) mod lettrage;
pub(crate) mod mecanique;
pub(crate) mod modele;
pub(crate) mod pilote;
pub mod pots;
pub(crate) mod roues;
pub(crate) mod siege;
pub use modele::{Joueur, ROUES, Roue};

use ferro::carene::{Triangle, V};

/// Enregistre une forme, pour les lots qui bâtissent hors de l’export.
pub(crate) fn poser_forme(formes: &mut Formes, nom: &str, triangles: &[Triangle]) {
    formes.poser(nom, triangles);
}

/// Versions allocantes des rotations, exposées aux lots hors de l’export
/// (`outils` les tient en `pub(super)`).
pub fn euler(rx: f64, ry: f64, rz: f64) -> [V; 3] {
    crate::export::outils::euler(rx, ry, rz)
}
pub fn mul(m: &[V; 3], v: V) -> V {
    crate::export::outils::mul(m, v)
}
pub fn angles(m: &[V; 3]) -> V {
    crate::export::outils::angles(m)
}
pub fn produit(a: &[V; 3], b: &[V; 3]) -> [V; 3] {
    crate::export::outils::produit(a, b)
}
/// `mulM` de l’original : produit de deux matrices tenues en colonnes.
pub fn mul_m(a: &[V; 3], b: &[V; 3]) -> [V; 3] {
    produit(a, b)
}
/// Attitude de la caisse : `mulM(euler(0, −h, 0), mulM(euler(0, 0, p), euler(q, 0, 0)))`.
pub fn attitude(h: f64, p: f64, q: f64) -> [V; 3] {
    produit(
        &euler(0., -h, 0.),
        &produit(&euler(0., 0., p), &euler(q, 0., 0.)),
    )
}

use super::{
    outils::{Formes, Piece, cle_sommet},
    poste::{gants, pilotage},
    prise,
};
use std::collections::HashMap;

/// Voiture vue de dehors et vue du siège, avec leurs formes.
pub struct Modele {
    pub formes: Formes,
    pub joueur: Vec<Piece>,
    pub cockpit: Vec<Piece>,
    /// Marque des doigts du gant droit par sommet, au pas de 5 µm.
    pub doigts: HashMap<[i64; 3], f64>,
}

pub fn modeler(joueur: &Joueur) -> Result<Modele, String> {
    let mut formes = Formes::default();
    caisse::batir(&mut formes);
    mecanique::batir(&mut formes);
    pilote::batir(&mut formes);
    roues::batir(&mut formes);
    siege::batir(&mut formes);
    commandes::batir(&mut formes);
    accueil::batir(&mut formes);

    let (mut gants, poignets) = gants::creer();
    prise::ajuster_prise(&mut gants)?;
    // Relevé avant le regroupement par matière, qui efface le nom des doigts.
    let mut doigts = HashMap::new();
    for g in gants.iter().filter(|g| g.peau.groupe == "main-d") {
        let marque = ["index", "majeur", "annulaire", "auriculaire"]
            .iter()
            .position(|d| g.peau.nom.contains(&format!("-{d}-")));
        let Some(rang) = marque else { continue };
        let marque = if rang == 0 { 5.6875 } else { 5.625 };
        for p in g.peau.triangles.iter().flat_map(|t| &t[..3]) {
            doigts.insert(cle_sommet(*p, 2e5), marque);
        }
    }

    let m = modele::attitude();
    let mut pieces = modele::corps(&formes, joueur, m)?;
    let mut cockpit: Vec<Piece> = pieces
        .iter()
        .filter(|p| modele::train_avant(p))
        .cloned()
        .collect();
    cockpit.extend(pilotage::assembler(
        &mut formes,
        gants,
        poignets,
        &joueur.livree,
        &m,
    ));
    let vitrage = ["bitume-robe-bulle", "bitume-robe-jonc-bulle"];
    let verres = pieces.iter().filter(|p| vitrage.contains(&&*p.forme));
    cockpit.extend(verres.map(|p| pilotage::vitrer(p, &m)));
    pieces.extend(commandes::poser(&mut formes, joueur, m)?);
    pots::monter(&mut formes, &mut pieces)?;
    // Les pièces translucides passent après les opaques.
    pieces.sort_by_key(|p| p.alpha.is_some());
    cockpit.sort_by_key(|p| p.alpha.is_some());
    Ok(Modele {
        formes,
        joueur: pieces,
        cockpit,
        doigts,
    })
}
