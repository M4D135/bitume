//! Fichiers de construction du jeu.
pub mod abri;
pub mod animaux;
pub mod assemblage;
pub mod bati;
pub mod outils;
pub mod pistes;
pub mod poste;
mod primitives;
pub mod prise;
pub mod public;
#[cfg(test)]
mod tests;
pub mod vegetation;
pub mod voiture;

/// Livrée rouge et blanche de la version Metal, numéro 1.
pub fn joueur() -> voiture::Joueur {
    let seconde = [0.95, 0.93, 0.88];
    voiture::Joueur {
        livree: poste::pilotage::Livree {
            couleur: [0.86, 0.10, 0.08],
            seconde,
        },
        casque: seconde,
        combinaison: seconde,
        numero: 1,
    }
}

/// Fichiers publiés par l’export de base : circuits, pots, voiture, cockpit et index.
pub fn exporter(mut publier: impl FnMut(&str, &[u8]) -> Result<(), String>) -> Result<(), String> {
    let mut index = String::new();
    for def in &crate::circuit::CATALOGUE {
        let p = pistes::exporter(def)?;
        publier(&format!("{}.bin", p.id), &p.axe)?;
        publier(&format!("{}.ia", p.id), &p.ia)?;
        index += &p.index;
    }
    let mut pots = Vec::new();
    for [x, y, z, r] in voiture::pots::sorties() {
        // La flamme naît un centimètre et demi dans le tube.
        outils::ecrire(&mut pots, [x + 0.015, y, z, r])?;
    }
    publier("echappements.bin", &pots)?;
    let modele = voiture::modeler(&joueur())?;
    for (nom, vue) in [
        ("voiture.bin", assemblage::Vue::Voiture),
        ("cockpit.bin", assemblage::Vue::Cockpit),
    ] {
        let mut sommets = assemblage::assembler(&modele, vue)?;
        assemblage::abriter_voiture(&mut sommets)?;
        publier(nom, &assemblage::octets(&sommets))?;
    }
    publier("index.txt", index.as_bytes())
}
