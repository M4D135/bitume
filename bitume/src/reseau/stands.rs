//! Stands, carburant et moteur, joints à l'instantané fiable des pneus.
//!
//! Chaque entrée suit la ligne de pneus de la même voiture, avec la même autorité et la même séquence. Hors des
//! stands, seul le niveau de carburant en millilitres voyage. Un pair plus ancien ignore ces champs.
use super::{
    course::{
        BRANCHEMENT, Course, DEBIT, DEBRANCHEMENT, Etat, Phase, RESERVOIR, Reprise, Stand, Voiture,
    },
    valeurs::{entier_entre, fini, liste, rang},
};
use crate::{
    conduite::Pneus,
    couverts::math::{max, min, ou_zero},
    meteo::math::arrondir,
};
use ferro::recettes::json::Valeur;

/// Ordre des pneus sur le fil.
pub const TYPES: [Pneus; 4] = [Pneus::Slicks, Pneus::Inter, Pneus::Pluie, Pneus::Neige];

fn millilitres(x: Option<f64>) -> f64 {
    x.map_or(-1., |x| arrondir(x * 1000.))
}
fn litres(x: f64) -> Option<f64> {
    (x >= 0.).then_some(x / 1000.)
}
fn indice(p: Option<Pneus>) -> f64 {
    p.map_or(-1., |p| p as u8 as f64)
}

/// Champ `moteurs` du paquet : rien tant qu'aucun moteur n'a brûlé.
pub fn moteurs(ids: &[usize], voitures: &[Voiture]) -> Option<Valeur> {
    let touche = |e: &Etat| e.moteur.feu > 0. || e.moteur.integrite.is_some();
    if !ids.iter().any(|id| touche(&voitures[*id].etat)) {
        return None;
    }
    Some(liste(ids.iter().map(|id| {
        let e = &voitures[*id].etat;
        if !touche(e) {
            return Valeur::Nul;
        }
        let (m, st) = (&e.moteur, e.stand.as_ref());
        vec![
            ou_zero(m.feu).into(),
            m.integrite.unwrap_or(1.).into(),
            ou_zero(m.brasier).into(),
            ou_zero(m.chauffe).into(),
            f64::from(m.choc).into(),
            st.map_or(0., |s| ou_zero(s.feu_avant)).into(),
            st.and_then(|s| s.fin_feu)
                .map_or(Valeur::Nul, Valeur::Nombre),
            f64::from(st.is_some_and(|s| s.poudre)).into(),
        ]
        .into()
    })))
}
/// Champ `box` du paquet, daté à la milliseconde de la course. Rien sans voie des stands.
pub fn box_(ids: &[usize], course: &Course) -> Option<Valeur> {
    course.garage?;
    let mut sortie = vec![Valeur::Nombre(arrondir(course.horloge * 1000.))];
    sortie.extend(ids.iter().map(|id| {
        let e = &course.voitures[*id].etat;
        let niveau = millilitres(e.carburant);
        let Some(st) = &e.stand else {
            return niveau.into();
        };
        let t = arrondir(st.t * 1000.);
        let phase = match st.phase {
            Phase::Voie => return liste([niveau, 1., t, indice(e.pneus_prochain)]),
            Phase::Service => 2.,
            Phase::Sortie => 3.,
        };
        liste([
            niveau,
            phase,
            t,
            st.duree,
            st.s,
            st.d,
            indice(st.pneus_avant),
            indice(st.pneus),
            millilitres(st.carburant_avant),
            st.revision.map_or(f64::NAN, |r| r as f64),
        ])
    }));
    Some(sortie.into())
}

/// Fait courir le service d'une voiture distante à l'horloge de la course.
pub fn avancer(horloge: f64, e: &mut Etat) {
    let Some(st) = &mut e.stand else { return };
    let Some(origine) = st.origine else { return };
    st.t = max(0., horloge - origine);
    if st.phase != Phase::Service {
        return;
    }
    st.t = min(st.t, st.duree);
    let Some(avant) = st.carburant_avant else {
        return;
    };
    if e.moteur.feu > 0. || st.poudre {
        return;
    }
    let fraction = max(0., min(st.t / st.duree, DEBRANCHEMENT) - BRANCHEMENT);
    let niveau = avant + fraction * st.duree * DEBIT;
    e.carburant = Some(max(
        st.carburant_confirme.unwrap_or(0.),
        min(RESERVOIR, niveau),
    ));
}

fn lire_moteurs(paquet: &Valeur, lignes: &[Valeur], voitures: &mut [Voiture], recus: &[usize]) {
    let Some(moteurs) = paquet.champ("moteurs").liste() else {
        return;
    };
    if moteurs.len() != lignes.len() {
        return;
    }
    for (ligne, moteur) in lignes.iter().zip(moteurs) {
        let Some(id) = identifiant(ligne, recus) else {
            continue;
        };
        let Some([feu, integrite, brasier, chauffe, choc, avant, fin, poudre]) = moteur.liste()
        else {
            continue;
        };
        let entre = |v: &Valeur, max: f64| fini(v).filter(|x| (0.0..=max).contains(x));
        let bit = |v: &Valeur| v.nombre().filter(|x| *x == 0. || *x == 1.);
        let fin_feu = match fin {
            Valeur::Nul => Some(None),
            v => entre(v, 120.).map(Some),
        };
        let (Some(feu), Some(integrite), Some(brasier), Some(chauffe)) = (
            entre(feu, 1.),
            entre(integrite, 1.),
            entre(brasier, 15.),
            entre(chauffe, 1.),
        ) else {
            continue;
        };
        let (Some(choc), Some(avant), Some(fin_feu), Some(poudre)) =
            (bit(choc), entre(avant, 1.), fin_feu, bit(poudre))
        else {
            continue;
        };
        let e = &mut voitures[id].etat;
        let m = &mut e.moteur;
        (m.feu, m.integrite, m.brasier, m.chauffe) = (feu, Some(integrite), brasier, chauffe);
        m.choc = choc != 0.;
        if let Some(st) = e.stand.as_mut().filter(|s| s.phase == Phase::Service) {
            (st.feu_avant, st.fin_feu, st.poudre) = (avant, fin_feu, poudre != 0.);
        }
    }
}
/// Voiture d'une ligne, si ses pneus viennent d'être acceptés.
fn identifiant(ligne: &Valeur, recus: &[usize]) -> Option<usize> {
    rang(ligne.liste()?.first()?).filter(|id| recus.contains(id))
}
fn niveau(v: &Valeur) -> Option<f64> {
    entier_entre(v, -1., RESERVOIR * 1000.)
}
/// Entrée `box` d'une voiture en voie, en service ou en sortie. Rien si elle est incohérente avec ses pneus.
fn lire_stand(a: &[Valeur], horloge: f64, course: &Course, e: &Etat) -> Option<Etat> {
    let mut e = *e;
    let [essence, phase, t, suite @ ..] = a else {
        return None;
    };
    let essence = niveau(essence)?;
    let t = entier_entre(t, 0., super::valeurs::ENTIER_SUR)?;
    let phase = match phase.nombre()? {
        1. => Phase::Voie,
        2. => Phase::Service,
        3. => Phase::Sortie,
        _ => return None,
    };
    let memes = e.stand.filter(|s| s.phase == phase);
    let mut st = memes.unwrap_or_else(|| Stand::neuf(phase));
    st.repare = phase == Phase::Sortie;
    st.origine = Some((horloge - t) / 1000.);
    e.carburant = litres(essence);
    if phase == Phase::Voie {
        let [choix] = suite else { return None };
        let choix = entier_entre(choix, -1., 3.)?;
        e.pneus_prochain = (choix >= 0.).then(|| TYPES[choix as usize]);
    } else {
        let [duree, s, d, avant, apres, essence_avant, revision] = suite else {
            return None;
        };
        let duree = fini(duree).filter(|x| *x > 0. && *x <= 120.)?;
        let s = fini(s).filter(|x| (0.0..=course.piste.longueur()).contains(x))?;
        let d = fini(d)?;
        let pneus = |v| entier_entre(v, 0., 3.).map(|x| TYPES[x as usize]);
        let (avant, apres) = (pneus(avant)?, pneus(apres)?);
        let (service, sortie) = (phase == Phase::Service, phase == Phase::Sortie);
        let essence_avant = niveau(essence_avant)?;
        // Une sortie sans service vaut −1, que l'original accepte.
        let attendue = i64::from(e.pneus.service_pneus) - i64::from(sortie);
        if !course.garage?.contient(course.piste, s, d, 0.)
            || (if service { avant } else { apres }) != e.pneus.pneus
            || (essence < 0.) != (essence_avant < 0.)
            || revision.nombre() != Some(attendue as f64)
        {
            return None;
        }
        (st.duree, st.s, st.d) = (duree, s, d);
        (st.pneus_avant, st.pneus) = (Some(avant), Some(apres));
        st.carburant_avant = litres(essence_avant);
        st.revision = Some(attendue);
        st.carburant_confirme = e.carburant;
        e.pneus_prochain = Some(apres);
    }
    e.stand = Some(st);
    Some(e)
}
/// Applique les champs `box` et `moteurs` aux voitures dont les pneus viennent d'être acceptés.
pub fn lire(paquet: &Valeur, course: &mut Course, recus: &[usize]) {
    let lignes = paquet.champ("voitures").liste().unwrap_or(&[]);
    if course.garage.is_none() {
        lire_moteurs(paquet, lignes, &mut course.voitures, recus);
        return;
    }
    let Some([horloge, box_ @ ..]) = paquet.champ("box").liste() else {
        return;
    };
    let Some(horloge) = entier_entre(horloge, 0., super::valeurs::ENTIER_SUR) else {
        return;
    };
    if box_.len() != lignes.len() {
        return;
    }
    for (ligne, a) in lignes.iter().zip(box_) {
        let Some(id) = identifiant(ligne, recus) else {
            continue;
        };
        if let Some(n) = niveau(a) {
            let e = &mut course.voitures[id].etat;
            (e.carburant, e.stand) = (litres(n), None);
        } else if let Some(a) = a.liste()
            && let Some(e) = lire_stand(a, horloge, course, &course.voitures[id].etat)
        {
            course.voitures[id].etat = e;
        }
    }
    lire_moteurs(paquet, lignes, &mut course.voitures, recus);
    for id in recus {
        avancer(course.horloge, &mut course.voitures[*id].etat);
    }
}
/// L'hôte reprend une voiture arrêtée aux stands : l'IA y suit le même arrêt.
pub fn reprendre(horloge: f64, temps: f64, v: &mut Voiture) {
    if v.etat.stand.is_none() || !v.planifiable {
        return;
    }
    avancer(horloge, &mut v.etat);
    let e = &mut v.etat;
    let Some(st) = &mut e.stand else { return };
    st.origine = None;
    v.plan = Some(Reprise {
        phase: st.phase,
        debut: temps,
        pneus: st.pneus.or(e.pneus_prochain).unwrap_or(e.pneus.pneus),
        revision: st.revision.unwrap_or(e.pneus.service_pneus.into()),
    });
}
