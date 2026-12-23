//! Protocole des pneus, traduit de `src/pneus-reseau.js`, sans transport ni minuterie.
//!
//! Une ligne de 29 nombres par voiture : identifiant, service, séquence, époque, type, puis quatre fois usure, saleté
//! et grainage sur 16 bits, distance et sollicitation au centième, graine. Les séquences montent par voiture et par
//! époque ; l'époque 1 est la reprise définitive par l'hôte, dont chaque paquet porte la liste des machines reprises.
use crate::{
    conduite::Pneus,
    couverts::math::max,
    meteo::math::arrondir,
    pneus::{DISTANCE_MAX, EtatPneus, RoueEtat, SERVICE_MAX, SOLLICITATION_MAX, VERSION_ETAT},
    reseau::{
        course::Voiture,
        stands::TYPES,
        valeurs::{ENTIER_SUR, entier_entre, liste, vaut},
    },
};
use ferro::recettes::json::{Objet, Texte, Valeur};

pub const VERSION: f64 = 1.;
pub const QUANTIFICATION: f64 = 65535.;
pub const TAILLE_LIGNE: usize = 29;
const MACHINE_MAX: f64 = 255.;
const SERVICES: f64 = SERVICE_MAX as f64;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Genre {
    #[default]
    Etat,
    /// Fin d'un service : envoyé aussitôt.
    Service,
}
impl Genre {
    pub fn id(self) -> &'static str {
        ["pneus-etat", "pneus-service"][self as usize]
    }
}

/// Autorité et séquences d'une seule course.
#[derive(Clone, Debug)]
pub struct Contexte {
    pub seance: Texte,
    pub machine: f64,
    /// Machine qui conduisait chaque voiture au départ. Les rivaux sont à l'hôte, machine 0.
    pub origines: Vec<f64>,
    pub autorites: Vec<f64>,
    pub epochs: Vec<u8>,
    pub machines: Vec<f64>,
    /// Machines parties, dans l'ordre de leur reprise.
    pub reprises: Vec<f64>,
    /// Voitures dont l'hôte a repris un état plus ancien que celui déjà vu ici.
    pub resynchronisations: Vec<usize>,
    pub sequences_envoi: Vec<f64>,
    pub sequences_recues: Vec<f64>,
}
/// Lignes prêtes à partir.
#[derive(Debug)]
pub struct Paquet {
    pub ids: Vec<usize>,
    pub message: Vec<(Texte, Valeur)>,
}
impl Paquet {
    pub fn joindre(&mut self, champ: &str, valeur: Option<Valeur>) {
        self.message.extend(valeur.map(|v| (champ.into(), v)));
    }
    pub fn en_valeur(self) -> Valeur {
        Valeur::Objet(Objet::depuis_paires(self.message))
    }
}

fn entier(x: f64, min: f64, max: f64) -> bool {
    x.fract() == 0. && (min..=max).contains(&x)
}
fn etat_valide(e: &EtatPneus) -> bool {
    let part = |x: &f64| (0.0..=1.).contains(x);
    e.version_pneus == VERSION_ETAT
        && e.pneus.catalogue().disponible
        && e.etat_pneus.iter().all(|r| {
            [r.usure, r.salete, r.grainage].iter().all(part)
                && (0.0..=DISTANCE_MAX).contains(&r.distance)
                && (0.0..=SOLLICITATION_MAX).contains(&r.sollicitation)
        })
}
fn ligne_valide(l: &[Valeur], nombre: usize) -> Option<[f64; TAILLE_LIGNE]> {
    if l.len() != TAILLE_LIGNE {
        return None;
    }
    let mut sortie = [0.; TAILLE_LIGNE];
    for (i, (x, v)) in sortie.iter_mut().zip(l).enumerate() {
        let (min, max) = match i {
            0 => (0., nombre as f64 - 1.),
            1 => (0., SERVICES),
            2 => (1., ENTIER_SUR),
            3 => (0., 1.),
            4 => (0., TYPES.len() as f64 - 1.),
            _ => match (i - 5) % 6 {
                0..=2 => (0., QUANTIFICATION),
                3 => (0., DISTANCE_MAX * 100.),
                4 => (0., SOLLICITATION_MAX * 100.),
                _ => (0., SERVICES),
            },
        };
        *x = entier_entre(v, min, max)?;
    }
    Some(sortie)
}

impl Contexte {
    /// `humains` : machine de chaque pilote, dans l'ordre de la grille. Rien si les autorités sont incohérentes.
    pub fn creer(seance: &Texte, machine: f64, humains: &[f64], nombre: usize) -> Option<Self> {
        let machine_valide = |m: f64| entier(m, 0., MACHINE_MAX);
        if !(1..=128).contains(&seance.unites().len())
            || !machine_valide(machine)
            || !(1..=256).contains(&nombre)
            || !(1..=nombre.min(4)).contains(&humains.len())
        {
            return None;
        }
        let mut machines = Vec::new();
        for (i, &h) in humains.iter().enumerate() {
            // Deux pilotes au plus par machine.
            if !machine_valide(h) || humains[..i].iter().filter(|m| **m == h).count() > 1 {
                return None;
            }
            if !machines.contains(&h) {
                machines.push(h);
            }
        }
        if !machines.contains(&0.) || !machines.contains(&machine) {
            return None;
        }
        let mut origines = vec![0.; nombre];
        origines[..humains.len()].copy_from_slice(humains);
        Some(Self {
            seance: seance.clone(),
            machine,
            autorites: origines.clone(),
            origines,
            epochs: vec![0; nombre],
            machines,
            reprises: Vec::new(),
            resynchronisations: Vec::new(),
            sequences_envoi: vec![0.; nombre],
            sequences_recues: vec![0.; nombre],
        })
    }
    /// Instantané des seules voitures conduites ici, ou rien si aucune ne l'est ou si un état est invalide.
    pub fn encoder(&mut self, voitures: &[Voiture], genre: Genre) -> Option<Paquet> {
        let nombre = self.origines.len();
        if voitures.len() > nombre {
            return None;
        }
        let (mut lignes, mut envois) = (Vec::new(), Vec::new());
        for (i, v) in voitures.iter().enumerate() {
            if v.id >= nombre || voitures[..i].iter().any(|a| a.id == v.id) {
                return None;
            }
            if v.distant || self.autorites[v.id] != self.machine {
                continue;
            }
            let (e, sequence) = (&v.etat.pneus, self.sequences_envoi[v.id] + 1.);
            if !etat_valide(e) || sequence > ENTIER_SUR {
                return None;
            }
            let mut ligne = vec![
                v.id as f64,
                e.service_pneus.into(),
                sequence,
                self.epochs[v.id].into(),
                f64::from(e.pneus as u8),
            ];
            for r in &e.etat_pneus {
                ligne.extend([
                    arrondir(r.usure * QUANTIFICATION),
                    arrondir(r.salete * QUANTIFICATION),
                    arrondir(r.grainage * QUANTIFICATION),
                    arrondir(r.distance * 100.),
                    arrondir(r.sollicitation * 100.),
                    r.graine.into(),
                ]);
            }
            lignes.push(liste(ligne));
            envois.push((v.id, sequence));
        }
        if lignes.is_empty() {
            return None;
        }
        let mut message: Vec<(Texte, Valeur)> = vec![
            ("t".into(), genre.id().into()),
            ("version".into(), VERSION.into()),
            ("seance".into(), self.seance.clone().into()),
            ("voitures".into(), lignes.into()),
        ];
        if self.machine == 0. {
            let mut reprises = self.reprises.clone();
            reprises.sort_by(f64::total_cmp);
            message.push(("reprises".into(), liste(reprises)));
        }
        for (id, sequence) in &envois {
            self.sequences_envoi[*id] = *sequence;
        }
        Some(Paquet {
            ids: envois.into_iter().map(|(id, _)| id).collect(),
            message,
        })
    }
    fn transferer(&mut self, machine: f64) -> Vec<usize> {
        if self.reprises.contains(&machine) {
            return Vec::new();
        }
        self.reprises.push(machine);
        let ids: Vec<usize> = (0..self.origines.len())
            .filter(|i| self.origines[*i] == machine)
            .collect();
        for &i in &ids {
            (self.autorites[i], self.epochs[i]) = (0., 1);
            (self.sequences_envoi[i], self.sequences_recues[i]) = (0., 0.);
        }
        ids
    }
    /// L'hôte reprend les voitures d'une machine partie. Rend leurs identifiants.
    pub fn reprendre(&mut self, machine: f64) -> Vec<usize> {
        if self.machine != 0.
            || !entier(machine, 1., MACHINE_MAX)
            || !self.machines.contains(&machine)
        {
            return Vec::new();
        }
        self.transferer(machine)
    }
    /// Machines reprises annoncées par `m`, ou rien si le message n'a pas la forme attendue.
    fn annonces(&self, m: &Valeur, de: f64) -> Option<Vec<f64>> {
        let reprises = m.champ("reprises");
        if de != 0. {
            return reprises.est_indefini().then(Vec::new);
        }
        let reprises = reprises.liste()?;
        if reprises.len() > self.machines.len() - 1 {
            return None;
        }
        let mut annonces = Vec::new();
        for v in reprises {
            let machine = entier_entre(v, 1., MACHINE_MAX)?;
            if !self.machines.contains(&machine) || annonces.contains(&machine) {
                return None;
            }
            annonces.push(machine);
        }
        Some(annonces)
    }
    /// Lignes du message, toutes valides et toutes de voitures différentes.
    fn lignes(&self, m: &Valeur, de: f64) -> Option<Vec<[f64; TAILLE_LIGNE]>> {
        let nombre = self.origines.len();
        if !entier(de, 0., MACHINE_MAX)
            || de == self.machine
            || !self.machines.contains(&de)
            || ![Genre::Etat, Genre::Service]
                .iter()
                .any(|g| vaut(m.champ("t"), g.id()))
            || m.champ("version").nombre() != Some(VERSION)
            || m.champ("seance").texte() != Some(&self.seance)
        {
            return None;
        }
        let voitures = m.champ("voitures").liste()?;
        if voitures.len() > nombre {
            return None;
        }
        let mut lignes: Vec<[f64; TAILLE_LIGNE]> = Vec::with_capacity(voitures.len());
        for l in voitures {
            let l = ligne_valide(l.liste()?, nombre)?;
            if lignes.iter().any(|a| a[0] == l[0]) {
                return None;
            }
            lignes.push(l);
        }
        Some(lignes)
    }
    /// Applique un message aux voitures distantes et rend les identifiants acceptés. Un message mal formé est refusé
    /// en entier ; une ligne périmée ou sans autorité est ignorée sans bloquer les autres voitures.
    pub fn recevoir(&mut self, m: &Valeur, de: f64, voitures: &mut [Voiture]) -> Vec<usize> {
        let nombre = self.origines.len();
        let Some(lignes) = self.lignes(m, de) else {
            return Vec::new();
        };
        let Some(annonces) = self.annonces(m, de) else {
            return Vec::new();
        };
        let mut cibles = vec![None; nombre];
        for (rang, v) in voitures.iter().enumerate() {
            match cibles.get_mut(v.id) {
                Some(place @ None) => *place = Some(rang),
                _ => return Vec::new(),
            }
        }
        let mut repris = self.reprises.clone();
        repris.extend(annonces);
        let (mut acceptes, mut conflits) = (Vec::new(), Vec::new());
        for l in &lignes {
            let id = l[0] as usize;
            let reprise = self.origines[id] != 0. && repris.contains(&self.origines[id]);
            let (autorite, epoch) = if reprise {
                (0., 1)
            } else {
                (self.origines[id], 0)
            };
            let derniere = if epoch == self.epochs[id] {
                self.sequences_recues[id]
            } else {
                0.
            };
            if de != autorite || l[3] != f64::from(epoch) || l[2] <= derniere {
                continue;
            }
            let Some(rang) = cibles[id] else { continue };
            let v = &voitures[rang];
            if !v.distant || !etat_valide(&v.etat.pneus) {
                continue;
            }
            match appliquer(l, &v.etat.pneus) {
                Ok(e) => acceptes.push((rang, id, l[2], e)),
                Err(regression) if regression && epoch == 1 => conflits.push(id),
                Err(_) => {}
            }
        }
        for machine in repris {
            self.transferer(machine);
        }
        for id in conflits {
            if !self.resynchronisations.contains(&id) {
                self.resynchronisations.push(id);
            }
        }
        for (rang, id, sequence, e) in &acceptes {
            let v = &mut voitures[*rang];
            (v.etat.pneus, v.livree) = (*e, e.pneus);
            self.sequences_recues[*id] = *sequence;
            self.resynchronisations.retain(|r| r != id);
        }
        acceptes.into_iter().map(|(_, id, ..)| id).collect()
    }
}
/// État annoncé par une ligne, ou l'erreur « vrai si l'usure ou le service reculent ».
fn appliquer(l: &[f64; TAILLE_LIGNE], e: &EtatPneus) -> Result<EtatPneus, bool> {
    let (service, pneus): (f64, Pneus) = (l[1], TYPES[l[4] as usize]);
    let ancien = f64::from(e.service_pneus);
    let roues = l[5..].as_chunks::<6>().0;
    let meme = service == ancien;
    let mut regression = service < ancien;
    let mut rejet = regression;
    if meme {
        rejet |= pneus != e.pneus;
        for ([usure, _, _, distance, sollicitation, graine], r) in roues.iter().zip(&e.etat_pneus) {
            rejet |= *graine != f64::from(r.graine);
            regression |= *usure < arrondir(r.usure * QUANTIFICATION)
                || *distance < arrondir(r.distance * 100.)
                || *sollicitation < arrondir(r.sollicitation * 100.);
        }
    }
    if rejet || regression {
        return Err(regression);
    }
    // L'arrondi du fil ne rend jamais un pneu plus neuf qu'il n'était.
    let garder = |avant: f64, x: f64| max(if meme { avant } else { 0. }, x);
    let mut etat_pneus = e.etat_pneus;
    for (r, [usure, salete, grainage, distance, sollicitation, graine]) in
        etat_pneus.iter_mut().zip(roues)
    {
        *r = RoueEtat {
            usure: garder(r.usure, usure / QUANTIFICATION),
            salete: salete / QUANTIFICATION,
            grainage: grainage / QUANTIFICATION,
            distance: garder(r.distance, distance / 100.),
            sollicitation: garder(r.sollicitation, sollicitation / 100.),
            graine: *graine as u32,
        };
    }
    Ok(EtatPneus {
        version_pneus: VERSION_ETAT,
        pneus,
        service_pneus: service as u32,
        etat_pneus,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn autorites_du_depart() {
        let s = "s".into();
        let c = Contexte::creer(&s, 3., &[0., 0., 3.], 12).unwrap();
        assert_eq!(c.autorites[..4], [0., 0., 3., 0.]);
        for (machine, humains, nombre) in [
            (3., &[0., 0., 0., 3.][..], 12),
            (3., &[3.], 12),
            (1., &[0., 3.], 12),
            (3., &[0., 3.], 1),
            (300., &[0., 300.], 12),
        ] {
            assert!(Contexte::creer(&s, machine, humains, nombre).is_none());
        }
        assert!(Contexte::creer(&Texte::default(), 0., &[0.], 12).is_none());
    }
    #[test]
    fn une_machine_partie_ne_revient_pas() {
        let mut c = Contexte::creer(&"s".into(), 0., &[0., 2.], 12).unwrap();
        assert_eq!(c.reprendre(2.), [1]);
        assert_eq!((c.autorites[1], c.epochs[1]), (0., 1));
        assert!(c.reprendre(2.).is_empty() && c.reprendre(0.).is_empty());
    }
}
