//! Définitions des neuf circuits, reprises de `CATALOGUE` dans `src/jeu.js`.
use super::ReglagesSaut;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Troncon {
    pub id: &'static str,
    pub nom: &'static str,
    pub theme: &'static str,
    pub graine: u32,
    pub longueur: f64,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Definition {
    pub id: &'static str,
    pub nom: &'static str,
    pub theme: &'static str,
    pub graine: u32,
    pub longueur: Option<f64>,
    pub partition: Option<&'static str>,
    pub sauts: Option<ReglagesSaut>,
    /// Deux tracés réunis par un raccord préparé hors ligne ; vide sinon.
    pub troncons: &'static [Troncon],
}

const fn sauts(nombre: usize) -> Option<ReglagesSaut> {
    Some(ReglagesSaut {
        nombre,
        ..ReglagesSaut::JEU
    })
}
const fn troncon(
    id: &'static str,
    nom: &'static str,
    theme: &'static str,
    graine: u32,
    longueur: f64,
) -> Troncon {
    Troncon {
        id,
        nom,
        theme,
        graine,
        longueur,
    }
}
const fn circuit(
    id: &'static str,
    nom: &'static str,
    theme: &'static str,
    graine: u32,
) -> Definition {
    Definition {
        id,
        nom,
        theme,
        graine,
        longueur: None,
        partition: None,
        sauts: None,
        troncons: &[],
    }
}
pub static CATALOGUE: [Definition; 9] = [
    Definition {
        sauts: sauts(2),
        troncons: &[
            troncon("val-brule", "Val-Brûlé", "foret", 11, 4200.),
            troncon("cap-sequoia", "Cap-Séquoia", "pacifique", 157, 5200.),
        ],
        ..circuit(
            "forets-du-pacifique",
            "Circuit des Longues Ombres",
            "foret",
            11,
        )
    },
    Definition {
        longueur: Some(6004.),
        ..circuit("marseille", "Promenade de la Corniche", "cote", 313)
    },
    Definition {
        troncons: &[
            troncon("brume-de-jade", "Brume-de-Jade", "asie", 131, 5000.),
            troncon("corail", "Baie-du-Corail", "corail", 283, 4500.),
        ],
        ..circuit("karst-et-lagon", "Boucle des Eaux Dormantes", "asie", 131)
    },
    Definition {
        longueur: Some(5000.),
        sauts: sauts(1),
        ..circuit("sierra", "Circuit du Second Écho", "sierra", 271)
    },
    Definition {
        sauts: sauts(2),
        troncons: &[
            troncon("fjord", "Fjord-d’Argent", "fjord", 223, 5100.),
            troncon("lande-noire", "Lande-Noire", "islande", 83, 4600.),
        ],
        ..circuit("nord-atlantique", "Passe du Beau Temps", "fjord", 223)
    },
    Definition {
        longueur: Some(9697.52858032384),
        partition: Some("route-des-cimes"),
        sauts: Some(ReglagesSaut {
            nombre: 1,
            pente_max: 0.1,
            ..ReglagesSaut::JEU
        }),
        ..circuit("route-des-cimes", "Lacets de l’Aiglière", "montagne", 181)
    },
    Definition {
        longueur: Some(5400.),
        sauts: sauts(1),
        ..circuit("baikal", "Circuit de la Glace Vive", "baikal", 179)
    },
    Definition {
        longueur: Some(1600.),
        partition: Some("ovale-des-forges"),
        ..circuit("ovale-des-forges", "Autodrome des Alizés", "ovale", 347)
    },
    Definition {
        partition: Some("grand-huit"),
        ..circuit("grand-huit", "Le Grand Huit", "foret", 359)
    },
];
