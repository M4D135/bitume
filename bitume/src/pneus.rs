//! Contrat p65 des pneus, géométrie visible et état du train de roues.
use crate::conduite::Pneus;

pub const VERSION_ETAT: u32 = 1;
pub const DISTANCE_MAX: f64 = 1e9;
pub const SOLLICITATION_MAX: f64 = 1e9;
pub const SERVICE_MAX: u32 = 0xffff_ffff;
pub const EMPATTEMENT: f64 = 2.70;
pub const DEMI_VOIE_AV: f64 = 0.85;
pub const DEMI_VOIE_AR: f64 = 0.8075;
pub const JANTE_R: f64 = 0.165;
pub const JANTE_VUE: f64 = 0.205;

#[derive(Clone, Copy, Debug)]
pub struct Roue {
    pub id: &'static str,
    pub indice: u8,
    pub nom: &'static str,
    pub avant: bool,
    pub cote: i8,
    pub x: f64,
    pub z: f64,
    pub r: f64,
    pub l: f64,
}

pub const ROUES: [Roue; 4] = [
    Roue {
        id: "AVG",
        indice: 0,
        nom: "roue avant gauche",
        avant: true,
        cote: -1,
        x: 1.35,
        z: -DEMI_VOIE_AV,
        r: 0.29,
        l: 0.28,
    },
    Roue {
        id: "AVD",
        indice: 1,
        nom: "roue avant droite",
        avant: true,
        cote: 1,
        x: 1.35,
        z: DEMI_VOIE_AV,
        r: 0.29,
        l: 0.28,
    },
    Roue {
        id: "ARG",
        indice: 2,
        nom: "roue arrière gauche",
        avant: false,
        cote: -1,
        x: -1.35,
        z: -DEMI_VOIE_AR,
        r: 0.335,
        l: 0.46,
    },
    Roue {
        id: "ARD",
        indice: 3,
        nom: "roue arrière droite",
        avant: false,
        cote: 1,
        x: -1.35,
        z: DEMI_VOIE_AR,
        r: 0.335,
        l: 0.46,
    },
];

pub struct ArriereVu {
    pub x: f64,
    pub z: f64,
    pub r: f64,
    pub l: f64,
}

pub const ARRIERE_VU: ArriereVu = ArriereVu {
    x: -1.02,
    z: 0.883,
    r: 0.369,
    l: 0.44,
};

pub const ROUES_VUES: [Roue; 4] = [
    Roue {
        id: "AVG",
        indice: 0,
        nom: "roue avant gauche",
        avant: true,
        cote: -1,
        x: 1.35,
        z: -DEMI_VOIE_AV,
        r: 0.345,
        l: 0.34,
    },
    Roue {
        id: "AVD",
        indice: 1,
        nom: "roue avant droite",
        avant: true,
        cote: 1,
        x: 1.35,
        z: DEMI_VOIE_AV,
        r: 0.345,
        l: 0.34,
    },
    Roue {
        id: "ARG",
        indice: 2,
        nom: "roue arrière gauche",
        avant: false,
        cote: -1,
        x: -1.02,
        z: -0.883,
        r: 0.369,
        l: 0.44,
    },
    Roue {
        id: "ARD",
        indice: 3,
        nom: "roue arrière droite",
        avant: false,
        cote: 1,
        x: -1.02,
        z: 0.883,
        r: 0.369,
        l: 0.44,
    },
];

pub const ORDRE_ROUES: [&str; 4] = ["AVG", "AVD", "ARG", "ARD"];
pub const NOMS_ROUES: [&str; 4] = [
    "roue avant gauche",
    "roue avant droite",
    "roue arrière gauche",
    "roue arrière droite",
];

pub const INDICES_ROUES: [(&str, u8); 4] = [("AVG", 0), ("AVD", 1), ("ARG", 2), ("ARD", 3)];

#[derive(Clone, Copy)]
pub struct AdherenceBase {
    pub sec: f64,
    pub variation_eau: f64,
}

pub const PNEUS_SLICKS: AdherenceBase = AdherenceBase {
    sec: 1.0,
    variation_eau: -0.30,
};
pub const PNEUS_INTER: AdherenceBase = AdherenceBase {
    sec: 0.96,
    variation_eau: -0.10,
};
pub const PNEUS_PLUIE: AdherenceBase = AdherenceBase {
    sec: 0.88,
    variation_eau: 0.07,
};
pub const PNEUS_NEIGE: AdherenceBase = AdherenceBase {
    sec: 0.78,
    variation_eau: -0.10,
};

pub struct AdherenceNeige {
    pub slicks: f64,
    pub inter: f64,
    pub pluie: f64,
    pub neige: f64,
}

pub const ADHERENCE_NEIGE: AdherenceNeige = AdherenceNeige {
    slicks: 0.32,
    inter: 0.46,
    pluie: 0.54,
    neige: 0.82,
};

#[derive(Clone, Copy)]
pub struct PerteUsure {
    pub sec: f64,
    pub eau: f64,
    pub neige: f64,
}

pub const PERTE_USURE_SLICKS: PerteUsure = PerteUsure {
    sec: 0.18,
    eau: 0.04,
    neige: 0.06,
};
pub const PERTE_USURE_INTER: PerteUsure = PerteUsure {
    sec: 0.18,
    eau: 0.12,
    neige: 0.10,
};
pub const PERTE_USURE_PLUIE: PerteUsure = PerteUsure {
    sec: 0.18,
    eau: 0.14,
    neige: 0.10,
};
pub const PERTE_USURE_NEIGE: PerteUsure = PerteUsure {
    sec: 0.18,
    eau: 0.10,
    neige: 0.14,
};

pub struct CatalogueEntree {
    pub id: &'static str,
    pub nom: &'static str,
    pub sculpture: &'static str,
    pub cercle: [f64; 3],
    pub rainures: u32,
    pub disponible: bool,
    pub adherence: AdherenceBase,
}

pub const CATALOGUE_SLICKS: CatalogueEntree = CatalogueEntree {
    id: "slicks",
    nom: "Slicks",
    sculpture: "lisse",
    cercle: [0.95, 0.76, 0.08],
    rainures: 0,
    disponible: true,
    adherence: PNEUS_SLICKS,
};
pub const CATALOGUE_INTER: CatalogueEntree = CatalogueEntree {
    id: "inter",
    nom: "Intermédiaires",
    sculpture: "intermediaire",
    cercle: [0.16, 0.72, 0.30],
    rainures: 8,
    disponible: true,
    adherence: PNEUS_INTER,
};
pub const CATALOGUE_PLUIE: CatalogueEntree = CatalogueEntree {
    id: "pluie",
    nom: "Pluie",
    sculpture: "pluie",
    cercle: [0.16, 0.46, 0.90],
    rainures: 14,
    disponible: true,
    adherence: PNEUS_PLUIE,
};
pub const CATALOGUE_NEIGE: CatalogueEntree = CatalogueEntree {
    id: "neige",
    nom: "Neige",
    sculpture: "paves-lamelles",
    cercle: [0.86, 0.90, 0.96],
    rainures: 18,
    disponible: true,
    adherence: PNEUS_NEIGE,
};

pub const TYPES: [&str; 4] = ["slicks", "inter", "pluie", "neige"];
pub const TYPES_JOUABLES: [&str; 4] = ["slicks", "inter", "pluie", "neige"];
pub const NOMS_PNEUS: [(&str, &str); 4] = [
    ("slicks", "Slicks"),
    ("inter", "Intermédiaires"),
    ("pluie", "Pluie"),
    ("neige", "Neige"),
];

pub fn type_vers_str(t: Pneus) -> &'static str {
    match t {
        Pneus::Slicks => "slicks",
        Pneus::Inter => "inter",
        Pneus::Pluie => "pluie",
        Pneus::Neige => "neige",
    }
}

pub fn type_depuis_str(s: &str) -> Option<Pneus> {
    match s {
        "slicks" => Some(Pneus::Slicks),
        "inter" => Some(Pneus::Inter),
        "pluie" => Some(Pneus::Pluie),
        "neige" => Some(Pneus::Neige),
        _ => None,
    }
}

impl Pneus {
    pub fn catalogue(self) -> &'static CatalogueEntree {
        match self {
            Self::Slicks => &CATALOGUE_SLICKS,
            Self::Inter => &CATALOGUE_INTER,
            Self::Pluie => &CATALOGUE_PLUIE,
            Self::Neige => &CATALOGUE_NEIGE,
        }
    }
    pub fn conditions(self) -> (f64, PerteUsure, f64) {
        match self {
            Self::Slicks => (ADHERENCE_NEIGE.slicks, PERTE_USURE_SLICKS, 0.17),
            Self::Inter => (ADHERENCE_NEIGE.inter, PERTE_USURE_INTER, 0.10),
            Self::Pluie => (ADHERENCE_NEIGE.pluie, PERTE_USURE_PLUIE, 0.13),
            Self::Neige => (ADHERENCE_NEIGE.neige, PERTE_USURE_NEIGE, 0.06),
        }
    }
}

pub fn choix_pilotes(preference: &str, choix: [Option<&str>; 2]) -> [Pneus; 2] {
    let repli = type_depuis_str(preference).unwrap_or_default();
    choix.map(|c| c.and_then(type_depuis_str).unwrap_or(repli))
}
pub fn melanger(n: u32) -> u32 {
    let mut x = n;
    x ^= x >> 16;
    let mut y = x.wrapping_mul(0x7feb_352d);
    y ^= y >> 15;
    let mut z = y.wrapping_mul(0x846c_a68b);
    z ^= z >> 16;
    z
}

pub struct Identite<'a> {
    pub seance: &'a str,
    pub voiture: &'a str,
}

pub fn graine_identite(identite: &Identite, service: u32) -> u32 {
    graine_utf16(
        &identite.seance.encode_utf16().collect::<Vec<_>>(),
        &identite.voiture.encode_utf16().collect::<Vec<_>>(),
        service,
    )
}

/// En JavaScript longueur et charCodeAt comptent les unités UTF-16, même
/// pour les chaînes contenant un demi-surrogate isolé.
fn graine_utf16(s: &[u16], v: &[u16], service: u32) -> u32 {
    let a = format!("{}:", s.len());
    let b = format!("{}:", v.len());
    let c = format!(":{service}");
    a.encode_utf16()
        .chain(s.iter().copied())
        .chain(b.encode_utf16())
        .chain(v.iter().copied())
        .chain(c.encode_utf16())
        .fold(0x811c_9dc5, |h, c| {
            (h ^ u32::from(c)).wrapping_mul(0x0100_0193)
        })
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct RoueEtat {
    pub usure: f64,
    pub salete: f64,
    pub grainage: f64,
    pub distance: f64,
    pub sollicitation: f64,
    pub graine: u32,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct EtatPneus {
    pub version_pneus: u32,
    pub pneus: Pneus,
    pub service_pneus: u32,
    pub etat_pneus: [RoueEtat; 4],
}

fn roue_neuve(base: u32, i: u32) -> RoueEtat {
    let mult = (i.wrapping_add(1)).wrapping_mul(0x9e37_79b9);
    let g = melanger(base.wrapping_add(mult));
    RoueEtat {
        usure: 0.0,
        salete: 0.0,
        grainage: 0.0,
        distance: 0.0,
        sollicitation: 0.0,
        graine: g,
    }
}

pub fn etat_neuf(t: Pneus, identite: &Identite, service: u32) -> EtatPneus {
    neuf(t, service, graine_identite(identite, service))
}
fn neuf(t: Pneus, service: u32, base: u32) -> EtatPneus {
    let etat_pneus = std::array::from_fn(|i| roue_neuve(base, i as u32));
    EtatPneus {
        version_pneus: VERSION_ETAT,
        pneus: t,
        service_pneus: service,
        etat_pneus,
    }
}

/// L'hôte convertit les champs numériques absents ou d'un autre type en NaN.
/// Les identifiants textuels sont fournis après conversion des numéros.
pub type DonneesRoue = [f64; 6];
fn borne(n: f64, max: f64) -> f64 {
    if n.is_finite() {
        n.max(0.).min(max)
    } else {
        0.
    }
}
fn graine(n: f64) -> Option<u32> {
    (n.fract() == 0. && (0.0..=SERVICE_MAX as f64).contains(&n)).then_some(n as u32)
}
impl EtatPneus {
    pub fn normaliser(t: &str, identite: &Identite, service: f64, roues: &[DonneesRoue]) -> Self {
        Self::normaliser_utf16(
            t,
            &identite.seance.encode_utf16().collect::<Vec<_>>(),
            &identite.voiture.encode_utf16().collect::<Vec<_>>(),
            service,
            roues,
        )
    }
    pub fn normaliser_utf16(
        t: &str,
        seance: &[u16],
        voiture: &[u16],
        service: f64,
        roues: &[DonneesRoue],
    ) -> Self {
        let service = borne(service, SERVICE_MAX as f64) as u32;
        let mut etat = neuf(
            type_depuis_str(t).unwrap_or_default(),
            service,
            graine_utf16(seance, voiture, service),
        );
        for (r, &[u, s, g, d, f, h]) in etat.etat_pneus.iter_mut().zip(roues) {
            *r = RoueEtat {
                usure: borne(u, 1.),
                salete: borne(s, 1.),
                grainage: borne(g, 1.),
                distance: borne(d, DISTANCE_MAX),
                sollicitation: borne(f, SOLLICITATION_MAX),
                graine: graine(h).unwrap_or(r.graine),
            };
        }
        etat
    }

    /// Une commande déjà effectuée, ou une seule roue invalide, laisse les
    /// quatre roues et le compteur de service intégralement inchangés.
    pub fn remplacer(&mut self, choix: &str, id: &Identite, attendu: u32) -> bool {
        let Some(t) = type_depuis_str(choix) else {
            return false;
        };
        let Some(suivant) = attendu.checked_add(1) else {
            return false;
        };
        if self.version_pneus != VERSION_ETAT
            || !t.catalogue().disponible
            || id.seance.is_empty()
            || id.voiture.is_empty()
            || self.service_pneus != attendu
            || !self.etat_pneus.iter().all(|r| {
                [r.usure, r.salete, r.grainage]
                    .into_iter()
                    .all(|v| (0.0..=1.).contains(&v))
                    && (0.0..=DISTANCE_MAX).contains(&r.distance)
                    && (0.0..=SOLLICITATION_MAX).contains(&r.sollicitation)
            })
        {
            return false;
        }
        *self = etat_neuf(t, id, suivant);
        true
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn remplacement_unique() {
        let id = Identite {
            seance: "été 🚥",
            voiture: "A:2",
        };
        let mut e = etat_neuf(Pneus::Slicks, &id, 0);
        let avant = e;
        assert!(e.remplacer("inter", &id, 0));
        assert_ne!(avant.etat_pneus, e.etat_pneus);
        let apres = e;
        assert!(!e.remplacer("pluie", &id, 0));
        assert_eq!(apres, e);
        e.etat_pneus[3].usure = 2.;
        let ancienne = e;
        assert!(!e.remplacer("neige", &id, 1));
        assert_eq!(e, ancienne);
    }
    #[test]
    fn identites_et_revision() {
        let id = Identite {
            seance: "a:b",
            voiture: "z",
        };
        let autre = Identite {
            seance: "a",
            voiture: "b:z",
        };
        assert_ne!(graine_identite(&id, 1), graine_identite(&autre, 1));
        let mut e = etat_neuf(Pneus::Slicks, &id, u32::MAX);
        assert!(!e.remplacer("inter", &id, u32::MAX));
        assert_eq!(
            choix_pilotes("pluie", [Some("inter"), Some("x")]),
            [Pneus::Inter, Pneus::Pluie]
        );
    }
}
