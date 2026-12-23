//! Règles du salon communes à la page web et aux clients natifs : versions, choix des pilotes, météo annoncée.
use crate::{
    chaussee::{ProfilSaison, exposee, preparer},
    conditions::{Climat, ForcePluie, ForceVent, Saison, TypeMeteo, climat_de},
    conduite::{Pneus, Surface, conseil},
    meteo::{Meteo, Observation, Phase, cap_vent, depuis_reel, initial, math::entier32, pour},
    pneus::{type_depuis_str, type_vers_str},
    reseau::{
        liaison::{Membre, Reseau},
        valeurs::{
            Exception, couper, en_texte, entier, fini, identiques, liste, parmi, vaut, vrai,
        },
    },
    track::CIRCUITS,
};
use ferro::recettes::json::{Texte, Valeur};

pub const VERSION_CHOIX: f64 = 2.;
pub const PHYSIQUE: &str = "p65";
pub const SAISONS: [&str; 4] = ["printemps", "ete", "automne", "hiver"];
pub const VENTS: [&str; 5] = ["naturel", "calme", "brise", "fort", "tempete"];
pub const MOMENTS: [&str; 5] = ["aube", "crepuscule", "jour", "nuit", "cycle"];
const GESTES: [&str; 3] = ["majeur", "poing", "salut"];
const KLAXONS: [&str; 3] = ["classique", "ancien", "mariage"];

/// Rang d'un circuit du catalogue.
pub fn circuit(v: &Valeur) -> Option<usize> {
    let i = entier(v).filter(|i| (0.0..CIRCUITS.len() as f64).contains(i))?;
    Some(i as usize)
}
/// Même tracé et mêmes modules des deux côtés, sinon la course divergerait.
pub fn contrat(i: usize, revision: &str) -> Valeur {
    Valeur::objet([
        ("id", CIRCUITS[i].id.into()),
        ("revision", revision.into()),
        ("physique", PHYSIQUE.into()),
    ])
}
/// Rang du circuit annoncé, si toutes les versions concordent. Un pair ancien peut encore annoncer « 205 ».
pub fn compatible(k: &Valeur, revision: &str) -> Option<usize> {
    let (i, vehicule, piste) = (
        circuit(k.champ("i"))?,
        k.champ("vehicule"),
        k.champ("piste"),
    );
    let connu = matches!(vehicule, Valeur::Indefini | Valeur::Nul)
        || parmi(vehicule, &["monoplace", "205"]).is_some();
    (connu
        && k.champ("versionChoixPneus").nombre() == Some(VERSION_CHOIX)
        && k.champ("protocolePneus").nombre() == Some(crate::pneus_reseau::VERSION)
        && vaut(piste.champ("id"), CIRCUITS[i].id)
        && vaut(piste.champ("revision"), revision)
        && vaut(piste.champ("physique"), PHYSIQUE))
    .then_some(i)
}
pub fn seance_valide(v: &Valeur) -> Option<&Texte> {
    v.texte().filter(|t| (1..=128).contains(&t.unites().len()))
}
/// Nom de seize unités au plus, « Pilote » à défaut.
pub fn propre(nom: &Texte) -> Texte {
    if nom.est_vide() {
        "Pilote".into()
    } else {
        couper(nom, 16)
    }
}
pub fn places(m: &Membre) -> usize {
    if m.joueurs == 2. { 2 } else { 1 }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Humain {
    pub nom: Texte,
    pub machine: f64,
    pub local: usize,
}
/// Grille des pilotes, dans l'ordre d'arrivée des machines jointes.
pub fn pilotes(r: &Reseau) -> Vec<Humain> {
    let mut membres: Vec<&Membre> = r.membres.iter().collect();
    membres.sort_by(|a, b| a.id.total_cmp(&b.id));
    membres
        .iter()
        .filter(|m| m.id == r.id || r.pret_avec(m.id))
        .flat_map(|m| {
            (0..places(m)).map(|local| Humain {
                nom: propre(&m.nom) + if local > 0 { " 2" } else { "" },
                machine: m.id,
                local,
            })
        })
        .collect()
}
/// Machines d'une grille reçue : deux à quatre pilotes, tous dans la salle, hôte compris.
pub fn machines_valides(humains: &Valeur, membres: &[Membre]) -> Option<Vec<f64>> {
    let humains = humains.liste()?;
    if !(2..=4).contains(&humains.len()) {
        return None;
    }
    let mut machines: Vec<f64> = Vec::new();
    for h in humains {
        let machine = entier(h.champ("machine"))?;
        let membre = membres.iter().find(|m| m.id == machine)?;
        if machines.iter().filter(|m| **m == machine).count() >= places(membre) {
            return None;
        }
        machines.push(machine);
    }
    (machines.contains(&0.) && machines.iter().any(|m| *m != 0.)).then_some(machines)
}

/// Geste et klaxon d'un pilote. Les clients natifs ne les choisissent pas mais les transmettent.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Paire {
    geste: usize,
    klaxon: usize,
}
impl Paire {
    fn lire(c: &Valeur) -> Option<Self> {
        Some(Self {
            geste: parmi(c.champ("geste"), &GESTES)?,
            klaxon: parmi(c.champ("klaxon"), &KLAXONS)?,
        })
    }
    pub fn geste(self) -> &'static str {
        GESTES[self.geste]
    }
    pub fn klaxon(self) -> &'static str {
        KLAXONS[self.klaxon]
    }
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Troll {
    pub compatible: bool,
    pub pilotes: Vec<Paire>,
}
impl Troll {
    /// Choix d'une machine, ou les réglages d'origine pour tous ses pilotes si un seul est illisible.
    pub fn lire(m: &Valeur, membre: &Membre) -> Self {
        let (nombre, t) = (places(membre), m.champ("troll"));
        let lus = (t.champ("schema").nombre() == Some(1.))
            .then(|| t.champ("pilotes").liste())
            .flatten()
            .filter(|l| l.len() == nombre)
            .and_then(|l| l.iter().map(Paire::lire).collect::<Option<Vec<_>>>());
        Self {
            compatible: lus.is_some(),
            pilotes: lus.unwrap_or_else(|| vec![Paire::default(); nombre]),
        }
    }
}
/// Bloc `troll` d'un message de choix : les réglages d'origine.
pub fn troll_choisi(pilotes: usize) -> Valeur {
    let paire =
        |p: Paire| Valeur::objet([("geste", p.geste().into()), ("klaxon", p.klaxon().into())]);
    Valeur::objet([
        ("schema", 1.0.into()),
        (
            "pilotes",
            liste((0..pilotes).map(|_| paire(Paire::default()))),
        ),
    ])
}
/// Bloc `troll` du départ, une paire par pilote de la grille.
pub fn troll_depart(humains: &[Humain], choix: &[(f64, Troll)]) -> Valeur {
    let pilotes = humains.iter().map(|h| {
        let paire = choix
            .iter()
            .find(|(machine, _)| *machine == h.machine)
            .and_then(|(_, t)| t.pilotes.get(h.local).copied())
            .unwrap_or_default();
        Valeur::objet([
            ("machine", h.machine.into()),
            ("local", (h.local as f64).into()),
            ("geste", paire.geste().into()),
            ("klaxon", paire.klaxon().into()),
        ])
    });
    Valeur::objet([
        ("schema", 1.0.into()),
        // La grille vient de `pilotes` : les paires y sont toujours dans l'ordre attendu.
        ("compatible", true.into()),
        ("pilotes", liste(pilotes)),
    ])
}

pub fn pneus(v: &Valeur) -> Option<Pneus> {
    type_depuis_str(&v.texte()?.to_string())
}
pub fn lire_pneus(v: &Valeur) -> Option<Vec<Pneus>> {
    v.liste()?.iter().map(pneus).collect()
}
/// Pneus annoncés par une machine : un par pilote, tous jouables.
pub fn choix_pneus(m: &Valeur, membre: &Membre) -> Option<Vec<Pneus>> {
    if m.champ("versionChoixPneus").nombre() != Some(VERSION_CHOIX) {
        return None;
    }
    lire_pneus(m.champ("pneusPilotes")).filter(|p| p.len() == places(membre))
}
pub fn ecrire_pneus(p: &[Pneus]) -> Valeur {
    liste(p.iter().map(|p| type_vers_str(*p)))
}

/// Seuls Port-Sable et le speedway caraïbe ont un climat côtier, sans neige.
fn profil(k: &Valeur, i: usize) -> ProfilSaison {
    let cote = ["marseille", "ovale-des-forges"].contains(&CIRCUITS[i].id);
    ProfilSaison {
        cote,
        neige: !cote && vaut(k.champ("saison"), "hiver"),
    }
}
/// Pneus conseillés pour la course annoncée.
pub fn conseil_annonce(k: Option<&Valeur>) -> Pneus {
    let Some((k, i)) = k.and_then(|k| Some((k, circuit(k.champ("i"))?))) else {
        return Pneus::Slicks;
    };
    let (profil, eau) = (profil(k, i), k.champ("eau").nombre().unwrap_or(f64::NAN));
    let mut m = Meteo {
        pluie: eau,
        mouille: if profil.neige { 0. } else { eau },
        ..Meteo::default()
    };
    preparer(&mut m, profil);
    let s = exposee(Some(&m));
    conseil(Surface {
        eau: s.eau,
        neige: s.neige,
        ..Surface::default()
    })
}
/// Force de pluie nommée par une clé JavaScript, qui peut être une liste d'un seul texte.
pub fn force_pluie(v: &Valeur) -> Result<Option<ForcePluie>, Exception> {
    Ok(ForcePluie::depuis(&en_texte(v)?.to_string()))
}
fn observation(o: &Valeur) -> Observation {
    let nombre = |c| fini(o.champ(c));
    Observation {
        reel: matches!(o.champ("reel"), Valeur::Booleen(true)),
        phase: o
            .champ("phase")
            .texte()
            .and_then(|t| Phase::depuis(&t.to_string())),
        pluie: nombre("pluie"),
        nuage: nombre("nuage"),
        mouille: nombre("mouille"),
        vent_x: nombre("ventX"),
        vent_z: nombre("ventZ"),
        neige: matches!(o.champ("neige"), Valeur::Booleen(true)),
    }
}
/// `B.meteoPourConditions` : météo du départ, la même sur toutes les machines.
pub fn meteo(k: &Valeur, i: usize, graine: f64) -> Result<Meteo, Exception> {
    let (reelle, meteo, saison) = (k.champ("mReelle"), k.champ("meteo"), k.champ("saison"));
    let graine = entier32(graine);
    let type_meteo = meteo
        .texte()
        .and_then(|t| TypeMeteo::depuis(&t.to_string()));
    let rang_saison = parmi(saison, &SAISONS).map(|s| Saison::TOUS[s]);
    let mut m = depuis_reel(&observation(reelle))
        .or_else(|| type_meteo.map(pour))
        .unwrap_or_else(|| initial(graine, rang_saison));
    if !vrai(reelle) {
        let pluie = type_meteo == Some(TypeMeteo::Pluie);
        let force = if pluie {
            force_pluie(k.champ("forcePluie"))?
        } else {
            None
        };
        if pluie {
            let force = force.unwrap_or(ForcePluie::Forte);
            (m.pluie, m.pluie_fixe) = (force.pluie(), Some(force.pluie()));
            // Le déluge est un orage fixe pendant toute la course.
            if force.furie() > 0. {
                m.furie = Some(force.furie());
                (m.phase, m.nuage, m.prochain_eclair) = (Phase::Orage, 1., 1.6);
            }
        }
        let climat = climat(k, rang_saison, type_meteo, force);
        if climat.grele > 0. {
            m.grele = Some(climat.grele);
        }
        if climat.vent > 0. {
            m.vent = Some(climat.vent);
        }
        let vent = k.champ("vent");
        if let Some(vitesse) = ForceVent::normaliser(&en_texte(vent)?.to_string()).vitesse() {
            (m.vent_choisi, m.cap_vent) = (Some(vitesse), Some(cap_vent(graine)));
            if vaut(vent, "tempete") && pluie {
                (m.phase, m.nuage) = (Phase::Orage, 1.);
                if m.prochain_eclair.is_nan() || m.prochain_eclair <= 0. {
                    m.prochain_eclair = 1.6;
                }
            }
        }
    }
    preparer(&mut m, profil(k, i));
    Ok(m)
}
/// Climat résolu par l'hôte s'il porte encore l'étiquette des conditions annoncées, sinon recalculé.
fn climat(
    k: &Valeur,
    saison: Option<Saison>,
    meteo: Option<TypeMeteo>,
    force: Option<ForcePluie>,
) -> Climat {
    let c = k.champ("climat");
    if vrai(c)
        && identiques(c.champ("meteo"), k.champ("meteo"))
        && identiques(c.champ("saison"), k.champ("saison"))
    {
        let nombre = |champ| c.champ(champ).nombre().unwrap_or(f64::NAN);
        return Climat {
            grele: nombre("grele"),
            vent: nombre("vent"),
            meteo,
            saison: saison.unwrap_or(Saison::Ete),
        };
    }
    climat_de(saison, meteo, force)
}
