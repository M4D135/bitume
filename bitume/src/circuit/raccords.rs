//! Circuits faits de deux tracés du catalogue. Géométrie, profils et ligne de course ont été préparés hors ligne ;
//! seule leur lecture se fait ici, traduite de `src/circuit-raccords.js`.
//!
//! `controles/extraire-raccords.mjs` tire les flux de `circuit-raccords-data.js` sans les décompresser.
use super::{Colonne, Definition, Erreur, Genre, Maths, Parcours, Raccord, Stands, Zone, erreur};

struct Recette {
    id: &'static str,
    longueur: f64,
    n: usize,
    pas: f64,
    ligne_droite: [f64; 2],
    secteurs: [f64; 2],
    corridors: [[f64; 2]; 2],
    /// Tronçons attendus : identifiant, thème, graine et longueur.
    sources: [(&'static str, &'static str, u32, f64); 2],
    donnees: &'static [u8],
}
static RECETTES: [Recette; 3] = [
    Recette {
        id: "forets-du-pacifique",
        longueur: 9707.978526851392,
        n: 4854,
        pas: 1.9999955761951775,
        ligne_droite: [-184., 342.],
        secteurs: [3235.9928422837975, 6471.985684567595],
        corridors: [
            [2117.5751553432683, 2483.138311383238],
            [7477.3121761064285, 7845.3633913341],
        ],
        sources: [
            ("val-brule", "foret", 11, 4200.),
            ("cap-sequoia", "pacifique", 157, 5200.),
        ],
        donnees: include_bytes!("../../circuits/raccords/forets-du-pacifique.bin"),
    },
    Recette {
        id: "karst-et-lagon",
        longueur: 9782.389765389202,
        n: 4892,
        pas: 1.9996708432929684,
        ligne_droite: [-240., 444.],
        secteurs: [3261.4631454108317, 6520.92661997837],
        corridors: [
            [1806.2650974963385, 2120.2327279997103],
            [6449.886836443259, 6765.886993483649],
        ],
        sources: [
            ("brume-de-jade", "asie", 131, 5000.),
            ("corail", "corail", 283, 4500.),
        ],
        donnees: include_bytes!("../../circuits/raccords/karst-et-lagon.bin"),
    },
    Recette {
        id: "nord-atlantique",
        longueur: 9995.720060221684,
        n: 4998,
        pas: 1.9999439896401927,
        ligne_droite: [-192., 356.],
        secteurs: [3331.906686740561, 6663.813373481122],
        corridors: [
            [3862.713024255782, 4189.921237026617],
            [8583.282347122766, 8924.06436288401],
        ],
        sources: [
            ("fjord", "fjord", 223, 5100.),
            ("lande-noire", "islande", 83, 4600.),
        ],
        donnees: include_bytes!("../../circuits/raccords/nord-atlantique.bin"),
    },
];

/// Blocs littéraux ou nuls, plans d'octets et différences cumulées par ou exclusif.
fn decompresser(nom: &str, flux: &[u8], n: usize, taille: usize) -> Result<Vec<u8>, Erreur> {
    let mut plans = vec![0; n * taille];
    let (mut entree, mut sortie) = (0, 0);
    while let Some(&bloc) = flux.get(entree) {
        entree += 1;
        let longueur = usize::from(bloc & 127) + 1;
        let cible = plans.get_mut(sortie..sortie + longueur);
        let litteral = if bloc < 128 {
            flux.get(entree..entree + longueur)
        } else {
            Some(&[][..])
        };
        let (Some(cible), Some(litteral)) = (cible, litteral) else {
            return erreur(format!("BITUME : bloc de raccord invalide ({nom})"));
        };
        if bloc < 128 {
            cible.copy_from_slice(litteral);
            entree += longueur;
        }
        sortie += longueur;
    }
    if sortie != plans.len() {
        return erreur(format!(
            "BITUME : taille décompressée du raccord incohérente ({nom}, attendu {}, obtenu {sortie} octets)",
            plans.len()
        ));
    }
    let mut octets = vec![0; plans.len()];
    for b in 0..taille {
        let mut v = 0;
        for i in 0..n {
            v ^= plans[b * n + i];
            octets[i * taille + b] = v;
        }
    }
    Ok(octets)
}

/// Crée un des trois circuits à deux tronçons du catalogue.
pub fn creer(def: &Definition, maths: Maths) -> Result<Parcours, Erreur> {
    let recette = RECETTES.iter().find(|r| {
        r.id == def.id
            && r.sources.len() == def.troncons.len()
            && (r.sources.iter().zip(def.troncons))
                .all(|(s, t)| *s == (t.id, t.theme, t.graine, t.longueur))
    });
    let (Some(r), &[premier, second]) = (recette, def.troncons) else {
        return erreur("BITUME : recette de raccord absente ou tronçons différents du catalogue");
    };
    let mut reste = r.donnees;
    let mut flux = |nom: &str| {
        reste
            .split_first_chunk()
            .and_then(|(l, suite)| suite.split_at_checked(u32::from_le_bytes(*l) as usize))
            .map(|(flux, suite)| {
                reste = suite;
                flux
            })
            .ok_or_else(|| Erreur(format!("BITUME : bloc de raccord invalide ({nom})")))
    };
    let mut colonne = |nom: &str| -> Result<Colonne, Erreur> {
        let octets = decompresser(nom, flux(nom)?, r.n, 8)?;
        let (mots, _) = octets.as_chunks();
        Ok(Colonne::from(
            mots.iter()
                .map(|m| f64::from_le_bytes(*m))
                .collect::<Vec<_>>(),
        ))
    };
    let zone = |[debut, fin]: [f64; 2]| Zone { debut, fin };
    let [[a0, a1], [b0, b1]] = r.corridors;
    // Champs évalués dans l'ordre du fichier.
    let mut c = Parcours {
        x: colonne("x")?,
        y: colonne("y")?,
        z: colonne("z")?,
        cap: colonne("cap")?,
        courbure: colonne("courbure")?,
        pente: colonne("pente")?,
        devers: colonne("devers")?,
        limite_g: colonne("limiteG")?,
        limite_d: colonne("limiteD")?,
        ligne: colonne("ligne")?,
        vitesse: colonne("vitesse")?,
        vibreur: decompresser("vibreur", flux("vibreur")?, r.n, 1)?,
        id: def.id.into(),
        nom: def.nom.into(),
        graine: Some(def.graine),
        theme: def.theme.into(),
        genre: Genre::TraceExplicite,
        generation: 1,
        pret_pour_course: true,
        longueur: r.longueur,
        n: r.n,
        pas: r.pas,
        limite: super::LIMITE,
        largeur: super::LARGEUR,
        largeur_g: Colonne::remplie(r.n, super::LARGEUR / 2.),
        largeur_d: Colonne::remplie(r.n, super::LARGEUR / 2.),
        ligne_droite: Some(zone(r.ligne_droite)),
        secteurs: Some(r.secteurs),
        stands: Some(Stands {
            d: 4.4,
            demi: 1.6,
            ..Stands::neufs(1., 30., 240., [70., 118.])
        }),
        raccord: Some(Raccord {
            corridors: r.corridors.map(zone),
            troncons_themes: [(premier, zone([b1, a0])), (second, zone([a1, b0]))],
        }),
        ..Parcours::vide(maths)
    };
    c.preparer_stands();
    Ok(c)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn flux_invalides_refuses() {
        // Un bloc littéral de deux octets, puis un bloc nul de deux octets.
        assert_eq!(
            decompresser("x", &[1, 5, 1, 129], 4, 1).unwrap(),
            [5, 4, 4, 4]
        );
        for flux in [&[5, 1][..], &[1, 5, 1], &[131, 128]] {
            assert!(decompresser("x", flux, 4, 1).is_err());
        }
    }
}
