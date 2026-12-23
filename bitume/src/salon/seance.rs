//! Course en ligne : états reçus, voitures distantes lissées, pneus relayés par l'hôte, box partagé.
use super::protocole::seance_valide;
use crate::{
    couverts::math::{max, ramener},
    meteo::math::exp,
    pneus::RoueEtat,
    pneus_reseau::{Contexte, Genre, VERSION},
    reseau::{
        course::{ARRET, Cinematique, Course, Mouvement, Phase, Voiture},
        liaison::{EtatReseau, Reseau, Role},
        paquets::{Paquet, VoitureRecue, emballer, prolonger},
        stands,
        valeurs::{copier, entier, entier_entre, fini, rang, vaut},
    },
};
use ferro::recettes::json::{Texte, Valeur};
use std::rc::Rc;

/// Départ accepté par cette machine.
#[derive(Debug)]
pub struct Depart {
    /// Conditions, grille et pneus, tels que l'hôte les a envoyés.
    pub cfg: Valeur,
    pub seance: Texte,
    /// Heure commune du premier pas, en ms.
    pub t0: f64,
    /// Machine de chaque pilote.
    pub humains: Vec<f64>,
    /// Rangs des pilotes de cette machine.
    pub locaux: Vec<usize>,
    pub role: Role,
}
impl Depart {
    pub(super) fn lire(
        cfg: &Valeur,
        humains: Vec<f64>,
        locaux: Vec<usize>,
        role: Role,
    ) -> Option<Self> {
        Some(Self {
            seance: seance_valide(cfg.champ("seance"))?.clone(),
            t0: fini(cfg.champ("T0"))?,
            cfg: copier(cfg),
            humains,
            locaux,
            role,
        })
    }
}

#[derive(Debug)]
struct Recu {
    t: f64,
    voiture: VoitureRecue,
}
impl Recu {
    fn prolonger(&self, t: f64, course: &Course) -> (Cinematique, Option<Mouvement>) {
        let v = &self.voiture;
        prolonger(
            &v.cinematique,
            v.mouvement.as_ref(),
            (t - self.t) / 1000.,
            course.piste,
        )
    }
}
/// Écart affiché qui se résorbe en 0,12 s après un nouvel état.
#[derive(Clone, Debug)]
struct Correction {
    s: f64,
    d: f64,
    psi: f64,
    recu: Rc<Recu>,
}
#[derive(Clone, Copy, Debug)]
struct Demande {
    id: usize,
    numero: f64,
    derniere: f64,
    accord: bool,
    libere: bool,
}
#[derive(Clone, Copy, Debug)]
struct Reserve {
    id: usize,
    numero: f64,
    machine: f64,
}
/// Un seul service à la fois : l'hôte réserve le box, l'invité redemande jusqu'à l'accusé.
#[derive(Debug)]
struct BoxPartage {
    numero: f64,
    reserve: Option<Reserve>,
    demandes: Vec<Demande>,
    fermes: Vec<f64>,
}

#[derive(Debug)]
pub struct Session {
    pub depart: Depart,
    /// Qui conduit chaque voiture.
    pub pneus: Contexte,
    /// Dernier état valide de chaque machine invitée, à renvoyer à qui se reconnecte.
    archives: Vec<(f64, Valeur)>,
    dernier_envoi: f64,
    box_: Option<BoxPartage>,
    recus: Vec<Option<Rc<Recu>>>,
    corrections: Vec<Option<Correction>>,
    images: u64,
    /// Pneus affichés, lissés à l'intérieur d'un même service.
    pub visibles: Vec<[RoueEtat; 4]>,
    services_vus: Vec<u32>,
}
impl Session {
    /// Rien si les autorités de la grille sont incohérentes.
    pub(super) fn creer(depart: Depart, r: &Reseau, course: &Course) -> Option<Self> {
        let nombre = course.voitures.len();
        let arbitrage = depart.cfg.champ("arbitrageBox").nombre() == Some(1.);
        Some(Self {
            pneus: Contexte::creer(&depart.seance, r.id, &depart.humains, nombre)?,
            depart,
            archives: Vec::new(),
            dernier_envoi: f64::NEG_INFINITY,
            box_: (arbitrage && course.garage.is_some()).then(|| BoxPartage {
                numero: 0.,
                reserve: None,
                demandes: Vec::new(),
                fermes: vec![0.; nombre],
            }),
            recus: (0..nombre).map(|_| None).collect(),
            corrections: vec![None; nombre],
            images: 0,
            visibles: course
                .voitures
                .iter()
                .map(|v| v.etat.pneus.etat_pneus)
                .collect(),
            services_vus: course
                .voitures
                .iter()
                .map(|v| v.etat.pneus.service_pneus)
                .collect(),
        })
    }
    fn hote(&self) -> bool {
        self.depart.role == Role::Hote
    }
    pub fn arbitree(&self) -> bool {
        self.box_.is_some()
    }

    // Les pneus voyagent à 2 Hz sur le canal fiable. L'hôte valide ceux des invités avant de les relayer : quand une
    // machine part, il possède tout remplacement déjà visible ailleurs.
    pub(super) fn envoyer_pneus(
        &mut self,
        r: &mut Reseau,
        course: &Course,
        force: bool,
        genre: Genre,
        vers: Option<f64>,
    ) {
        if r.etat != EtatReseau::Connecte
            || self.pneus.machine != r.id
            || vers.is_some_and(|id| !self.depart.humains.contains(&id) || !r.pret_avec(id))
            || (!force && course.horloge - self.dernier_envoi < 0.5 - 1e-9)
        {
            return;
        }
        let Some(mut paquet) = self.pneus.encoder(&course.voitures, genre) else {
            return;
        };
        paquet.joindre("moteurs", stands::moteurs(&paquet.ids, &course.voitures));
        paquet.joindre("box", stands::box_(&paquet.ids, course));
        let hote = self.pneus.machine == 0.;
        r.envoyer(&paquet.en_valeur(), if hote { vers } else { Some(0.) });
        self.dernier_envoi = course.horloge;
        if hote && vers.is_some() {
            for (origine, etat) in &self.archives {
                if !self.pneus.reprises.contains(origine) {
                    r.envoyer(&relais(*origine, etat), vers);
                }
            }
        }
    }
    fn recevoir_pneus(&mut self, r: &mut Reseau, course: &mut Course, m: &Valeur, de: f64) {
        let hote = self.pneus.machine == 0.;
        if self.pneus.machine != r.id || (!hote && de != 0.) {
            return;
        }
        let (origine, paquet) = if vaut(m.champ("t"), "pneus-relais") {
            match entier(m.champ("origine")) {
                Some(o) if !hote && o != 0. && self.depart.humains.contains(&o) => {
                    (o, m.champ("etat"))
                }
                _ => return,
            }
        } else {
            (de, m)
        };
        let recus = self.pneus.recevoir(paquet, origine, &mut course.voitures);
        if !recus.is_empty() {
            stands::lire(paquet, course, &recus);
            if hote && origine != 0. {
                r.envoyer(&relais(origine, paquet), None);
                match self.archives.iter_mut().find(|(o, _)| *o == origine) {
                    Some((_, etat)) => *etat = copier(paquet),
                    None => self.archives.push((origine, copier(paquet))),
                }
            }
        }
        for v in &mut course.voitures {
            let invite = self.depart.humains.get(v.id).is_none_or(|m| *m != 0.);
            if v.distant && v.humain && invite && self.pneus.autorites[v.id] == 0. {
                v.reprise = true;
            }
        }
        for id in recus {
            // Une monte nouvelle apparaît avec ses quatre pneus à la fois.
            let e = &course.voitures[id].etat.pneus;
            if self.services_vus[id] != e.service_pneus {
                self.visibles[id] = e.etat_pneus;
                self.services_vus[id] = e.service_pneus;
            }
        }
    }
    /// Rapproche les pneus affichés de l'état reçu.
    pub(super) fn lisser_pneus(&mut self, course: &Course, dt: f64) {
        if !dt.is_finite() || dt <= 0. {
            return;
        }
        let f = 1. - exp(-dt / 0.12);
        for v in course.voitures.iter().filter(|v| v.distant) {
            for (a, b) in self.visibles[v.id].iter_mut().zip(&v.etat.pneus.etat_pneus) {
                *a = RoueEtat {
                    usure: a.usure + (b.usure - a.usure) * f,
                    salete: a.salete + (b.salete - a.salete) * f,
                    grainage: a.grainage + (b.grainage - a.grainage) * f,
                    ..*b
                };
            }
        }
    }
    /// L'hôte rend à l'IA les voitures d'une machine partie.
    pub(super) fn reprendre(&mut self, r: &mut Reseau, course: &mut Course, machine: f64) {
        if !self.hote() {
            return;
        }
        let ids = self.pneus.reprendre(machine);
        if let Some(b) = &mut self.box_
            && b.reserve.is_some_and(|r| r.machine == machine)
        {
            b.reserve = None;
        }
        for &id in &ids {
            rendre(course.horloge, course.temps, &mut course.voitures[id]);
            (self.recus[id], self.corrections[id]) = (None, None);
        }
        if !ids.is_empty() {
            self.archives.retain(|(o, _)| *o != machine);
            self.envoyer_pneus(r, course, true, Genre::Etat, None);
        }
    }

    pub(super) fn message(&mut self, r: &mut Reseau, course: &mut Course, m: &Valeur, de: f64) {
        let genre = m.champ("t");
        if vaut(genre, "box") {
            self.recevoir_box(r, course, m, de);
        } else if ["pneus-etat", "pneus-service", "pneus-relais"]
            .iter()
            .any(|g| vaut(genre, g))
        {
            self.recevoir_pneus(r, course, m, de);
        } else if r.role == Some(Role::Hote)
            && vaut(genre, "demande-pneus")
            && m.champ("version").nombre() == Some(VERSION)
            && m.champ("seance").texte() == Some(&self.depart.seance)
        {
            self.envoyer_pneus(r, course, true, Genre::Etat, Some(de));
        } else if vaut(genre, "arrivee")
            && let Some(id) = rang(m.champ("id"))
            && let Some(temps) = fini(m.champ("temps")).filter(|t| *t > 0.)
            && self.pneus.autorites.get(id) == Some(&de)
            && let Some(v) = course.voitures.get_mut(id).filter(|v| v.distant)
        {
            v.temps_officiel = Some(temps);
            if v.fini {
                v.temps_final = Some(temps);
            }
        }
    }

    // Le box.
    fn envoyer_box(&self, r: &mut Reseau, action: &str, id: usize, numero: f64, vers: f64) {
        let m = Valeur::objet([
            ("t", "box".into()),
            ("seance", self.depart.seance.clone().into()),
            ("action", action.into()),
            ("id", (id as f64).into()),
            ("numero", numero.into()),
        ]);
        r.envoyer(&m, Some(vers));
    }
    /// Vrai si la voiture `id` peut commencer son service. L'invité en fait la demande à l'hôte.
    pub(super) fn admettre(&mut self, r: &mut Reseau, course: &Course, id: usize) -> bool {
        let (hote, horloge) = (r.role == Some(Role::Hote), course.horloge);
        let Some(b) = &mut self.box_ else {
            return true;
        };
        if hote {
            return b.reserve.is_none();
        }
        let i = b.demandes.iter().position(|d| d.id == id);
        let i = i.unwrap_or_else(|| {
            b.numero += 1.;
            b.demandes.push(Demande {
                id,
                numero: b.numero,
                derniere: f64::NEG_INFINITY,
                accord: false,
                libere: false,
            });
            b.demandes.len() - 1
        });
        let d = &mut b.demandes[i];
        if d.libere {
            return false;
        }
        let (accord, numero) = (d.accord, d.numero);
        if !accord && horloge - d.derniere >= 0.75 {
            d.derniere = horloge;
            self.envoyer_box(r, "demande", id, numero, 0.);
        }
        accord
    }
    fn suivre_demandes(&mut self, r: &mut Reseau, course: &Course) {
        let mut libres = Vec::new();
        for d in self.box_.iter_mut().flat_map(|b| &mut b.demandes) {
            if !d.libere {
                if !course.termine && au_box(course, &course.voitures[d.id]) {
                    continue;
                }
                (d.libere, d.derniere) = (true, f64::NEG_INFINITY);
            }
            if course.horloge - d.derniere >= 0.75 {
                d.derniere = course.horloge;
                libres.push(*d);
            }
        }
        for d in libres {
            self.envoyer_box(r, "libre", d.id, d.numero, 0.);
        }
    }
    fn recevoir_box(&mut self, r: &mut Reseau, course: &Course, m: &Valeur, de: f64) {
        let Some(b) = &mut self.box_ else { return };
        let (Some(id), Some(numero)) = (
            rang(m.champ("id")),
            entier_entre(m.champ("numero"), 1., f64::INFINITY),
        ) else {
            return;
        };
        let Some(v) = course.voitures.get(id) else {
            return;
        };
        if m.champ("seance").texte() != Some(&self.depart.seance) {
            return;
        }
        let action = m.champ("action");
        if r.role == Some(Role::Hote) {
            if !v.distant || de == 0. || self.pneus.autorites[id] != de {
                return;
            }
            let meme = b.reserve.is_some_and(|r| r.id == id && r.numero == numero);
            if vaut(action, "libre") {
                b.fermes[id] = max(b.fermes[id], numero);
                if meme {
                    b.reserve = None;
                }
                self.envoyer_box(r, "acquitte", id, numero, de);
            } else if vaut(action, "demande")
                && numero > b.fermes[id]
                && (b.reserve.is_none() || meme)
            {
                // La pose brute est celle de la machine qui conduit, sans le lissage.
                let pose = self.recus[id].as_ref().map(|r| r.voiture.cinematique);
                if !meme {
                    if !pose.is_some_and(|p| peut_reserver(course, v, &p)) {
                        return;
                    }
                    b.reserve = Some(Reserve {
                        id,
                        numero,
                        machine: de,
                    });
                }
                self.envoyer_box(r, "accord", id, numero, de);
            }
        } else if de == 0. && !v.distant && self.pneus.autorites[id] == self.pneus.machine {
            let i = b
                .demandes
                .iter()
                .position(|d| d.id == id && d.numero == numero);
            if vaut(action, "accord") {
                match i.map(|i| &mut b.demandes[i]) {
                    Some(d) if !d.libere => d.accord = true,
                    _ => self.envoyer_box(r, "libre", id, numero, 0.),
                }
            } else if vaut(action, "acquitte")
                && let Some(i) = i
                && b.demandes[i].libere
            {
                b.demandes.remove(i);
            }
        }
    }

    // Les états.
    pub(super) fn recevoir_etat(&mut self, course: &Course, p: &Paquet, de: f64) {
        let plausible = |v: &VoitureRecue| {
            let c = &v.cinematique;
            v.id < 12
                && c.valeurs().iter().all(|x| x.is_finite())
                && c.v.abs() < 500.
                && c.d.abs() < 10000.
                && (0.0..=course.piste.longueur() + 0.01).contains(&c.s)
        };
        if !p.voitures.iter().all(plausible) || !p.t.is_finite() || p.t < self.depart.t0 {
            return;
        }
        for v in &p.voitures {
            let id = usize::from(v.id);
            if course.voitures.get(id).is_some_and(|v| v.distant)
                && self.pneus.autorites[id] == de
                && self.recus[id].as_ref().is_none_or(|r| p.t >= r.t)
            {
                self.recus[id] = Some(Rc::new(Recu {
                    t: p.t,
                    voiture: *v,
                }));
            }
        }
    }
    /// Nos voitures à chaque image ; chez l'hôte, celles de l'IA une image sur deux.
    pub(super) fn envoyer_etats(&mut self, r: &mut Reseau, course: &Course) {
        if r.etat != EtatReseau::Connecte {
            return;
        }
        self.images += 1;
        let rivaux = self.hote() && self.images.is_multiple_of(2);
        let ids = self.depart.locaux.iter().copied().chain(
            course
                .voitures
                .iter()
                .filter(|v| rivaux && (!v.humain || v.reprise))
                .map(|v| v.id),
        );
        let voitures = ids.filter_map(|id| Some((id, &course.voitures.get(id)?.etat)));
        r.envoyer_etat(&emballer(self.depart.t0 + course.horloge * 1000., voitures));
        self.envoyer_pneus(r, course, false, Genre::Etat, None);
        self.suivre_demandes(r, course);
    }
    /// Place une voiture distante pour ce pas. À l'arrivée d'un état, la différence avec l'ancienne prédiction devient
    /// une correction : ni saut, ni retard.
    pub(super) fn placer(&mut self, course: &mut Course, id: usize, dt: f64) {
        stands::avancer(course.horloge, &mut course.voitures[id].etat);
        let Some(recu) = self.recus[id].clone() else {
            return;
        };
        let (l, f) = (course.piste.longueur(), exp(-dt / 0.12));
        let t = self.depart.t0 + course.horloge * 1000.;
        let (p, mouvement) = recu.prolonger(t, course);
        let corr = self.corrections[id].get_or_insert_with(|| Correction {
            s: 0.,
            d: 0.,
            psi: 0.,
            recu: recu.clone(),
        });
        if Rc::ptr_eq(&corr.recu, &recu) {
            corr.s *= f;
            corr.d *= f;
            corr.psi *= f;
        } else {
            let (vieux, _) = corr.recu.prolonger(t, course);
            let mut ds = vieux.s + corr.s * f - p.s;
            if ds > l / 2. {
                ds -= l;
            } else if ds < -l / 2. {
                ds += l;
            }
            let dd = vieux.d + corr.d * f - p.d;
            (corr.s, corr.d, corr.psi) = if ds.abs() < 8. && dd.abs() < 4. {
                (ds, dd, vieux.psi + corr.psi * f - p.psi)
            } else {
                (0., 0., 0.)
            };
            corr.recu = recu;
        }
        let e = &mut course.voitures[id].etat;
        e.cinematique = Cinematique {
            s: ramener(p.s + corr.s, l),
            d: p.d + corr.d,
            psi: p.psi + corr.psi,
            ..p
        };
        if let Some(c) = &mut e.chassis {
            c.recu = mouvement.is_some();
            if let Some(m) = mouvement {
                c.distant = m;
            }
        }
    }
    /// Pas dus à l'horloge commune, bornés à 24. Négatif quand cette machine est en avance, rien si l'hôte a répondu
    /// une heure illisible.
    pub(super) fn retard(&self, r: &Reseau, course: &Course) -> Option<i32> {
        if course.termine {
            return Some(0);
        }
        let dus = ((r.horloge() - self.depart.t0) * 0.12 + 1e-6).floor() - course.pas;
        (!dus.is_nan()).then(|| dus.clamp(if course.pas != 0. { -24. } else { 0. }, 24.) as i32)
    }
}
fn relais(origine: f64, etat: &Valeur) -> Valeur {
    Valeur::objet([
        ("t", "pneus-relais".into()),
        ("origine", origine.into()),
        ("etat", copier(etat)),
    ])
}
/// Rend une voiture distante à l'IA.
pub(super) fn rendre(horloge: f64, temps: f64, v: &mut Voiture) {
    stands::reprendre(horloge, temps, v);
    (v.distant, v.joueur, v.reprise) = (false, false, true);
}
/// La voiture occupe encore le box ou l'attend sur sa place.
fn au_box(course: &Course, v: &Voiture) -> bool {
    let c = &v.etat.cinematique;
    !v.fini
        && !v.abandon
        && match v.etat.stand.map(|s| s.phase) {
            Some(Phase::Service) => true,
            Some(Phase::Voie) => {
                c.v.abs() < ARRET
                    && course
                        .garage
                        .is_some_and(|g| g.contient(course.piste, c.s, c.d, c.psi))
            }
            _ => false,
        }
}
fn peut_reserver(course: &Course, v: &Voiture, pose: &Cinematique) -> bool {
    !course.termine
        && !v.fini
        && !v.abandon
        && v.etat.stand.is_some_and(|s| s.phase == Phase::Voie)
        && pose.v.abs() < ARRET
        && pose.psi.is_finite()
        && course
            .garage
            .is_some_and(|g| g.contient(course.piste, pose.s, pose.d, pose.psi))
        && !course.voitures.iter().any(|v| v.etat.en_service())
}
