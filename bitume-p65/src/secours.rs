//! Frontière du module de simulation, commune à JavaScriptCore et WebView2.
use super::{DONNEES, bit, ecrire, lire};
use bitume::secours::{
    Action, Contexte, Entree, Etat, Mode, PROTECTION, RELANCE, depanner, masques,
};

#[unsafe(no_mangle)]
pub extern "C" fn p65_profil(niveau: f64, pilote: bool, reseau: bool) {
    let mode = Mode::profil(niveau, pilote, reseau);
    DONNEES.with_borrow_mut(|v| {
        v[0] = bit(mode == Mode::Arcade);
        v[1] = bit(mode == Mode::Sport);
        v[2] = bit(mode == Mode::Simulation);
    });
}

/// Les temporisateurs transitent avec le pilote. Pas de table indexée par
/// numéro de grille, qui pourrait survivre au changement de circuit.
#[unsafe(no_mangle)]
pub extern "C" fn p65_secours(dt: f64) -> u32 {
    DONNEES.with_borrow_mut(|v| {
        let mut d = lire(v);
        let mut etat = Etat {
            attente: v[32],
            blocage: v[33],
        };
        let contexte = Contexte {
            course: v[34] != 0.,
            termine: v[35] != 0.,
            stands: v[36] != 0.,
            panne: v[37] != 0.,
            distant: v[38] != 0.,
            accident: v[39] != 0.,
            protection: v[40],
            sauter: v[41] != 0.,
            incendie_thermique: v[42] != 0.,
        };
        let entree = contexte.commande(
            &d,
            Entree {
                gaz: v[43],
                frein: v[44],
                recul: v[45] < 0.,
                vitesse: v[46],
                dt,
                ..Default::default()
            },
        );
        let action = etat.pas(Mode::Sport, entree);
        v[32] = etat.attente;
        v[33] = etat.blocage;
        match action {
            Action::Libre => 0,
            Action::Immobiliser => 1,
            Action::Reparer | Action::Replacer => {
                depanner(&mut d, action);
                ecrire(v, &d);
                v[34] = RELANCE;
                v[35] = PROTECTION;
                v[36] = bit(action == Action::Reparer);
                2
            }
        }
    })
}

/// La commande manuelle ne doit pas permettre d'escamoter les deux secondes.
#[unsafe(no_mangle)]
pub extern "C" fn p65_retour_possible(sport: bool, accident: bool, attente: f64) -> bool {
    !(sport && (accident || attente > 0.))
}

#[unsafe(no_mangle)]
pub extern "C" fn p65_filtre(temps: f64, attente: f64) -> bool {
    let protege = temps > 1e-10 || attente > 0.;
    let [caisse, roues] = masques(protege);
    DONNEES.with_borrow_mut(|v| {
        v[0] = caisse.into();
        v[1] = roues.into();
    });
    protege
}
#[unsafe(no_mangle)]
pub extern "C" fn p65_nez(avant: f64, pli: f64) -> u32 {
    bitume::nez::profil(avant, pli)
}
/// La teinte ne modifie ni les autocollants ni les roues.
#[unsafe(no_mangle)]
pub extern "C" fn p65_patine(teinte: f64) -> f64 {
    1. - 0.18 * teinte.clamp(0., 1.)
}
