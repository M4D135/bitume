//! Salon en ligne des clients natifs, traduit de `natif/macos/physique/salon.js` : créer ou rejoindre, choisir le
//! circuit et les pneus, partir ensemble, puis échanger les voitures pendant la course.
//!
//! Tout passe par le relais WebSocket. L'hôte de l'application garde la connexion, l'horloge et la course ;
//! [`hote::LiaisonSalon`] ajoute les délais, les reprises et les limites des clients Mac et Windows.
pub mod hote;
pub mod protocole;
mod seance;

use crate::{
    conduite::Pneus,
    meteo::{Meteo, math::arrondir, math::entier32},
    pneus::type_vers_str,
    pneus_reseau::{self, Genre},
    reseau::{
        course::Course,
        liaison::{Ecoute, EtatReseau, Evenement, Motif, Reseau, Role, Sortie},
        stands::TYPES,
        valeurs::{
            Exception, completer, copier, couper, entier_entre, fini, liste, message, parmi, vaut,
        },
    },
    track::CIRCUITS,
};
use ferro::recettes::json::{Texte, Valeur, ecrire};
use protocole::{
    Troll, choix_pneus, circuit, compatible, conseil_annonce, contrat, ecrire_pneus, force_pluie,
    lire_pneus, machines_valides, pilotes, seance_valide, troll_choisi, troll_depart,
};
pub use seance::{Depart, Session};

/// Course proposée par le menu. Les index suivent les listes du protocole.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Annonce {
    pub circuit: i32,
    pub tours: i32,
    pub difficulte: i32,
    pub eau: f64,
    pub saison: i32,
    pub vent: i32,
    pub moment: i32,
}
/// État montré par le salon.
#[derive(Clone, Debug, PartialEq)]
pub struct Vue {
    pub synchronise: bool,
    pub rtt: f64,
    pub hote: bool,
    pub connecte: bool,
    pub confirmation: bool,
    pub pret: bool,
    pub code: Texte,
    pub machines: usize,
    pub joueurs: usize,
    pub pilotes: f64,
    pub prets: usize,
    pub message: Texte,
    pub erreur: bool,
    pub course: bool,
    pub depart: bool,
    pub circuit: f64,
    pub tours: f64,
    pub difficulte: f64,
    pub pluie: f64,
    pub saison: usize,
    pub vent: usize,
    pub moment: usize,
}
/// Fait survenu pendant un pas de course.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Fait {
    Arrivee(usize),
    /// La voiture sort de son service avec ses pneus neufs.
    Repare(usize),
}
/// Message prêt pour la WebSocket.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Trame {
    Texte(String),
    Binaire(Vec<u8>),
}

#[derive(Debug)]
struct Coeur {
    revision: String,
    /// Rang des pneus choisis par chaque pilote d'ici. Hors liste : pneus conseillés.
    pneus: [i32; 2],
    pneus_de: Vec<(f64, Vec<Pneus>)>,
    troll_de: Vec<(f64, Troll)>,
    annonce: Option<Valeur>,
    /// Dernière proposition du menu. Elle survit à la fermeture du salon.
    proposition: Option<Valeur>,
    confirmation: bool,
    /// Heure du départ, une fois tous les pilotes prêts.
    echeance: Option<f64>,
    lancement: Option<Depart>,
    dernier_depart: f64,
    prets: Vec<f64>,
    message: Texte,
    modifie: bool,
    synchro_vue: Option<(bool, f64)>,
    session: Option<Session>,
}
fn poser<T>(table: &mut Vec<(f64, T)>, machine: f64, valeur: T) {
    match table.iter_mut().find(|(m, _)| *m == machine) {
        Some((_, v)) => *v = valeur,
        None => table.push((machine, valeur)),
    }
}
fn texte(v: &Valeur) -> Texte {
    ecrire(v, 0).unwrap_or_default()
}
fn hote(r: &Reseau) -> bool {
    r.role == Some(Role::Hote)
}
/// Pilotes de la salle. `sum` partirait de −0.
fn effectif(r: &Reseau) -> f64 {
    r.membres.iter().fold(0., |n, m| n + m.joueurs)
}
fn liees(r: &Reseau) -> bool {
    r.etat == EtatReseau::Connecte
        && r.membres.len() >= 2
        && r.membres.iter().all(|m| m.id == r.id || r.pret_avec(m.id))
}

impl Coeur {
    fn pneus_ici(&self, r: &Reseau) -> Vec<Pneus> {
        self.pneus[..r.joueurs.min(2)]
            .iter()
            .map(|i| {
                let choisis = usize::try_from(*i).ok().and_then(|i| TYPES.get(i));
                choisis.copied().unwrap_or_else(|| {
                    conseil_annonce(self.annonce.as_ref().or(self.proposition.as_ref()))
                })
            })
            .collect()
    }
    /// Message de cette machine avec son choix de pneus.
    fn choix(&self, r: &Reseau, genre: &str, oui: Option<bool>) -> Valeur {
        let p = self.pneus_ici(r);
        let mut m = vec![("t", genre.into())];
        m.extend(oui.map(|oui| ("oui", oui.into())));
        m.extend([
            ("versionChoixPneus", protocole::VERSION_CHOIX.into()),
            ("pneusPilotes", ecrire_pneus(&p)),
            ("pneus", type_vers_str(p[0]).into()),
            ("troll", troll_choisi(p.len())),
        ]);
        completer(&Valeur::Nul, m)
    }
    fn complets(&self, r: &Reseau) -> bool {
        self.confirmation && liees(r) && r.membres.iter().all(|m| self.prets.contains(&m.id))
    }
    fn diffuser(&mut self, r: &mut Reseau) {
        self.modifie = true;
        if !hote(r) {
            return;
        }
        let prets = liste(self.prets.iter().copied());
        r.envoyer(
            &Valeur::objet([("t", "prets".into()), ("liste", prets)]),
            None,
        );
        // Un second avis n'allonge pas une temporisation déjà engagée.
        self.echeance = self
            .complets(r)
            .then(|| self.echeance.unwrap_or(r.maintenant + 700.));
    }
    fn annuler(&mut self) {
        self.confirmation = false;
        self.echeance = None;
        self.prets.clear();
        self.modifie = true;
    }
    fn annoncer(&mut self, r: Option<&mut Reseau>, a: &Annonce) {
        let nom = |liste: &[&'static str], i: i32| {
            let nom = usize::try_from(i).ok().and_then(|i| liste.get(i));
            nom.map_or(Valeur::Indefini, |n| (*n).into())
        };
        let Some(i) = usize::try_from(a.circuit)
            .ok()
            .filter(|i| *i < CIRCUITS.len())
        else {
            return;
        };
        if self.session.is_some() || self.lancement.is_some() {
            return;
        }
        // Mêmes intensités que le menu de la page.
        let (force, pluie) = if a.eau <= 0.3 {
            ("fine", 0.2)
        } else if a.eau < 0.65 {
            ("moderee", 0.45)
        } else if a.eau < 0.9 {
            ("forte", 0.75)
        } else {
            ("tres_forte", 1.)
        };
        let eau = if a.eau > 0. { pluie } else { 0. };
        let k = Valeur::objet([
            ("i", (i as f64).into()),
            ("tours", f64::from(a.tours).into()),
            ("difficulte", f64::from(a.difficulte).into()),
            ("vehicule", "monoplace".into()),
            ("piste", contrat(i, &self.revision)),
            ("versionChoixPneus", protocole::VERSION_CHOIX.into()),
            ("protocolePneus", pneus_reseau::VERSION.into()),
            ("meteo", if eau > 0. { "pluie" } else { "soleil" }.into()),
            ("forcePluie", force.into()),
            ("eau", eau.into()),
            ("schemaTroll", 1.0.into()),
            ("saison", nom(&protocole::SAISONS, a.saison)),
            ("vent", nom(&protocole::VENTS, a.vent)),
            ("moment", nom(&protocole::MOMENTS, a.moment)),
        ]);
        if self
            .proposition
            .as_ref()
            .is_some_and(|p| texte(p) == texte(&k))
        {
            return;
        }
        self.proposition = Some(k);
        if let Some(r) = r.filter(|r| hote(r)) {
            if self.confirmation {
                self.annuler();
                r.envoyer(&Valeur::objet([("t", "annuler".into())]), None);
            }
            self.proposer(r, None);
            self.modifie = true;
        }
    }
    /// La proposition du menu devient la course annoncée.
    fn proposer(&mut self, r: &mut Reseau, a: Option<f64>) {
        self.annonce = self.proposition.as_ref().map(copier);
        if let Some(k) = &self.annonce {
            r.envoyer(&message("course", k), a);
        }
    }
    fn confirmer(&self, r: &mut Reseau, a: Option<f64>) {
        let course = self.annonce.as_ref().map_or(Valeur::Nul, copier);
        r.envoyer(
            &Valeur::objet([("t", "confirmer".into()), ("course", course)]),
            a,
        );
    }
    /// Course annoncée par l'hôte. Une autre version de la piste ou du protocole l'annule.
    fn recevoir(&mut self, k: &Valeur) -> Result<bool, Exception> {
        let entre = |champ, min, max| entier_entre(k.champ(champ), min, max).is_some();
        if compatible(k, &self.revision).is_none()
            || !entre("tours", 1., 99.)
            || !entre("difficulte", 0., 2.)
            || parmi(k.champ("saison"), &protocole::SAISONS).is_none()
        {
            self.annuler();
            self.annonce = None;
            self.message = "Tracé ou version incompatible".into();
            return Ok(false);
        }
        let eau = if let Some(eau) = fini(k.champ("eauMetal")) {
            Some(eau)
        } else if vaut(k.champ("meteo"), "pluie") {
            force_pluie(k.champ("forcePluie"))?.map(|f| f.pluie())
        } else {
            fini(k.champ("eau"))
        };
        let eau = crate::couverts::math::borner(eau.unwrap_or(0.), 0., 1.);
        self.annonce = Some(completer(k, vec![("eau", eau.into())]));
        self.modifie = true;
        self.message = Texte::default();
        Ok(true)
    }
    fn pret(&mut self, r: &mut Reseau, pneus: [i32; 2]) {
        if !liees(r) || self.annonce.is_none() || self.lancement.is_some() || self.session.is_some()
        {
            return;
        }
        self.pneus = pneus;
        if !self.confirmation {
            if !hote(r) {
                return;
            }
            self.confirmation = true;
            self.confirmer(r, None);
        }
        let oui = !self.prets.contains(&r.id);
        if oui {
            self.prets.push(r.id);
        } else {
            self.prets.retain(|id| *id != r.id);
        }
        if hote(r) {
            self.diffuser(r);
        } else {
            r.envoyer(&self.choix(r, "pret", Some(oui)), Some(0.));
        }
        self.modifie = true;
    }
    fn accepter(&mut self, r: &Reseau, cfg: &Valeur) -> Result<(), Exception> {
        let Some(role) = r.role else { return Ok(()) };
        if !self.confirmation
            || !self.prets.contains(&r.id)
            || self.lancement.is_some()
            || self.session.is_some()
            || seance_valide(cfg.champ("seance")).is_none()
            || fini(cfg.champ("T0")).is_none_or(|t| t <= self.dernier_depart)
            || entier_entre(cfg.champ("graine"), 0., f64::INFINITY).is_none()
        {
            return Ok(());
        }
        let Some(humains) = machines_valides(cfg.champ("humains"), &r.membres) else {
            return Ok(());
        };
        if lire_pneus(cfg.champ("pneus")).is_none_or(|p| p.len() != humains.len())
            || !self.recevoir(cfg)?
        {
            return Ok(());
        }
        let locaux: Vec<usize> = (0..humains.len()).filter(|i| humains[*i] == r.id).collect();
        if locaux.len() != r.joueurs || humains.len() as f64 != effectif(r) {
            return Ok(());
        }
        if let Some(d) = Depart::lire(cfg, humains, locaux, role) {
            self.dernier_depart = d.t0;
            self.lancement = Some(d);
            self.annuler();
        }
        Ok(())
    }
    /// `date` : heure du système en ms, entière.
    fn partir(&mut self, r: &mut Reseau, date: f64) -> Result<(), Exception> {
        if !hote(r) || !self.complets(r) {
            return Ok(());
        }
        let (humains, graine) = (pilotes(r), entier32(date));
        let mut pneus = Vec::with_capacity(humains.len());
        for h in &humains {
            let ici = (h.machine == r.id).then(|| self.pneus_ici(r));
            let choisis = ici.as_ref().or_else(|| {
                let choix = self.pneus_de.iter().find(|(m, _)| *m == h.machine);
                choix.map(|(_, p)| p)
            });
            let choisis = choisis.ok_or(Exception)?.get(h.local);
            pneus.push(choisis.map_or(Valeur::Indefini, |p| type_vers_str(*p).into()));
        }
        let grille = humains.iter().map(|h| {
            Valeur::objet([
                ("nom", h.nom.clone().into()),
                ("machine", h.machine.into()),
                ("local", (h.local as f64).into()),
            ])
        });
        let annonce = self.annonce.as_ref().unwrap_or(&Valeur::Nul);
        let cfg = completer(
            annonce,
            vec![
                ("humains", liste(grille)),
                ("graine", f64::from(graine).into()),
                ("T0", (r.horloge() + 4000.).into()),
                ("dateDepart", (date + 4000.).into()),
                ("arbitrageBox", 1.0.into()),
                (
                    "seance",
                    Texte::from(format!("{}-{graine}", en_base_36(date))).into(),
                ),
                ("pneus", pneus.into()),
                ("troll", troll_depart(&humains, &self.troll_de)),
            ],
        );
        self.accepter(r, &cfg)?;
        if self.lancement.is_some() {
            r.envoyer(&Valeur::objet([("t", "depart".into()), ("cfg", cfg)]), None);
        }
        Ok(())
    }
    /// Message d'une machine jointe, au salon.
    fn fiable(&mut self, r: &mut Reseau, m: &Valeur, de: f64) -> Result<(), Exception> {
        let genre = m.champ("t");
        if self.lancement.is_some() {
            return Ok(());
        }
        if !hote(r) && de == 0. {
            if vaut(genre, "course") {
                if self.recevoir(m)? {
                    r.envoyer(&self.choix(r, "pneus", None), Some(0.));
                }
            } else if vaut(genre, "confirmer") {
                if self.recevoir(m.champ("course"))? {
                    self.annuler();
                    self.confirmation = true;
                }
            } else if vaut(genre, "annuler") {
                self.annuler();
            } else if vaut(genre, "prets")
                && self.confirmation
                && let Some(ids) = m.champ("liste").liste()
            {
                self.prets.clear();
                for id in ids.iter().filter_map(Valeur::nombre) {
                    if r.membres.iter().any(|m| m.id == id) && !self.prets.contains(&id) {
                        self.prets.push(id);
                    }
                }
                self.modifie = true;
            } else if vaut(genre, "depart") {
                self.accepter(r, m.champ("cfg"))?;
            }
        } else if hote(r) && (vaut(genre, "pneus") || vaut(genre, "pret")) {
            let Some(membre) = r.membres.iter().find(|x| x.id == de) else {
                return Ok(());
            };
            let (pneus, troll) = (choix_pneus(m, membre), Troll::lire(m, membre));
            let ancien = self.pneus_de.iter().find(|(id, _)| *id == de);
            let ancien = ancien.map(|(_, p)| p.clone());
            let meme = self.troll_de.iter().any(|(id, t)| *id == de && *t == troll);
            poser(&mut self.troll_de, de, troll);
            let valides = pneus.is_some();
            // Un pilote de moins garde les mêmes premiers pneus : l'original n'y voit aucun changement.
            let memes = pneus
                .as_ref()
                .zip(ancien.as_ref())
                .is_some_and(|(p, a)| p.iter().zip(0..).all(|(p, i)| a.get(i) == Some(p)));
            if let Some(p) = pneus {
                poser(&mut self.pneus_de, de, p);
            }
            if vaut(genre, "pneus") && meme && memes {
                return Ok(());
            }
            if self.confirmation {
                let oui = matches!(m.champ("oui"), Valeur::Booleen(true));
                if !(vaut(genre, "pret") && oui && valides) {
                    self.prets.retain(|id| *id != de);
                } else if !self.prets.contains(&de) {
                    self.prets.push(de);
                }
                self.diffuser(r);
            }
        }
        Ok(())
    }
    /// L'effectif a changé. L'hôte peut repartir avec les invités toujours prêts, ou revenir au salon s'il reste seul.
    fn salle(&mut self, r: &mut Reseau) {
        self.modifie = true;
        let absents = |r: &Reseau, id: f64| id != r.id && !r.pret_avec(id);
        for id in r.membres.iter().map(|m| m.id).collect::<Vec<_>>() {
            if !absents(r, id) {
                continue;
            }
            // Un navigateur plus ancien appelle par WebRTC. S'il passe directement au relais, notre moitié de liaison
            // doit exister avant son premier « passer-relais ».
            r.nouveau_pair(id);
            let id = texte(&id.into());
            r.poster_direct(format!(r#"{{"t":"signal","a":{id}}}"#));
            r.poster_direct(format!(
                r#"{{"t":"relais","a":{id},"m":{{"t":"passer-relais"}}}}"#
            ));
        }
        if hote(r) && self.confirmation && self.lancement.is_none() && self.session.is_none() {
            if r.membres.len() < 2 {
                self.annuler();
            } else {
                self.diffuser(r);
            }
        }
    }
}
/// `nombre.toString(36)` d'un entier positif.
fn en_base_36(x: f64) -> String {
    let (mut n, mut chiffres) = (x as u64, Vec::new());
    loop {
        chiffres.extend(char::from_digit((n % 36) as u32, 36));
        n /= 36;
        if n == 0 {
            return chiffres.iter().rev().collect();
        }
    }
}

/// Coeur du salon et course en cours, le temps d'un message.
struct Ecouteur<'a, 'b, 'c> {
    coeur: &'a mut Coeur,
    course: Option<&'b mut Course<'c>>,
}
impl Ecoute for Ecouteur<'_, '_, '_> {
    fn evenement(&mut self, r: &mut Reseau, e: Evenement) -> Result<(), Exception> {
        let c = &mut *self.coeur;
        match e {
            Evenement::Salon => {
                c.annonce = c.proposition.as_ref().filter(|_| hote(r)).map(copier);
                c.modifie = true;
            }
            Evenement::Salle => c.salle(r),
            Evenement::Pair(id, _) => {
                c.modifie = true;
                if hote(r) && c.session.is_none() && c.proposition.is_some() {
                    c.proposer(r, Some(id));
                    if c.confirmation {
                        c.confirmer(r, Some(id));
                        c.diffuser(r);
                    }
                }
            }
            Evenement::Message(m, de) => {
                if !r.pret_avec(de) || !r.membres.iter().any(|x| x.id == de) {
                    return Ok(());
                }
                match (&mut c.session, &mut self.course) {
                    (Some(s), Some(course)) => s.message(r, course, &m, de),
                    (Some(_), None) => {}
                    (None, _) => c.fiable(r, &m, de)?,
                }
            }
            Evenement::Etat(p, de) => {
                if let (Some(s), Some(course)) = (&mut c.session, &self.course) {
                    s.recevoir_etat(course, &p, de);
                }
            }
            Evenement::Parti(id) => {
                c.prets.retain(|x| *x != id);
                c.pneus_de.retain(|(x, _)| *x != id);
                c.troll_de.retain(|(x, _)| *x != id);
                c.echeance = None;
                if let (Some(s), Some(course), true) = (&mut c.session, &mut self.course, hote(r)) {
                    s.reprendre(r, course, id);
                }
                c.modifie = true;
            }
            Evenement::Ferme(motif) if motif != Motif::Local => {
                c.message = if motif == Motif::Parti {
                    "L’hôte a quitté la partie"
                } else {
                    "Salon fermé"
                }
                .into();
                c.modifie = true;
            }
            Evenement::Erreur(motif) => {
                c.message = couper(&motif, 120);
                c.modifie = true;
            }
            Evenement::Ferme(_) | Evenement::Relais(_) => {}
        }
        Ok(())
    }
}

/// Salon d'une machine. Les méthodes qui prennent la course la demandent dès que [`Salon::en_course`] est vrai ; sans
/// elle, les messages de course sont ignorés.
#[derive(Debug)]
pub struct Salon {
    coeur: Coeur,
    reseau: Option<Reseau>,
    horloge: f64,
}
impl Salon {
    /// `revision` : empreinte des sources de la physique, la même chez tous les pilotes d'une partie.
    pub fn creer(revision: &str) -> Self {
        Self {
            coeur: Coeur {
                revision: revision.into(),
                pneus: [-1; 2],
                pneus_de: Vec::new(),
                troll_de: Vec::new(),
                annonce: None,
                proposition: None,
                confirmation: false,
                echeance: None,
                lancement: None,
                dernier_depart: f64::NEG_INFINITY,
                prets: Vec::new(),
                message: Texte::default(),
                modifie: true,
                synchro_vue: None,
                session: None,
            },
            reseau: None,
            horloge: 0.,
        }
    }
    /// Crée un salon, ou rejoint celui de `code`.
    pub fn ouvrir(
        &mut self,
        nom: &str,
        code: &str,
        joueurs: usize,
        pneus: [i32; 2],
        course: Option<&mut Course>,
    ) {
        self.fermer(course);
        let code = Texte::from(code);
        self.reseau = Some(Reseau::creer(
            protocole::propre(&nom.into()),
            joueurs,
            (!code.est_vide()).then_some(&code),
            false,
        ));
        self.dater(self.horloge);
        self.coeur.pneus = pneus;
    }
    /// Quitte le salon. Les voitures distantes reviennent à l'IA.
    pub fn fermer(&mut self, course: Option<&mut Course>) {
        // L'adieu destiné aux autres machines part avec la file d'envoi : le relais les prévient à la place.
        self.reseau = None;
        let c = &mut self.coeur;
        if let (Some(_), Some(course)) = (&c.session, course) {
            for v in course.voitures.iter_mut().filter(|v| v.distant) {
                seance::rendre(course.horloge, course.temps, v);
            }
        }
        (c.session, c.lancement, c.annonce) = (None, None, None);
        c.message = Texte::default();
        c.dernier_depart = f64::NEG_INFINITY;
        c.pneus_de.clear();
        c.troll_de.clear();
        c.synchro_vue = None;
        c.annuler();
    }
    pub fn annoncer(&mut self, a: &Annonce) {
        self.coeur.annoncer(self.reseau.as_mut(), a);
    }
    /// Se déclare prêt avec ces pneus, ou se rétracte.
    pub fn pret(&mut self, pneus: [i32; 2]) {
        if let Some(r) = &mut self.reseau {
            self.coeur.pret(r, pneus);
        }
    }
    /// Horloge monotone du système, en ms, à donner avant les messages reçus.
    pub fn dater(&mut self, t: f64) {
        self.horloge = t;
        if let Some(r) = &mut self.reseau {
            r.maintenant = t;
        }
    }
    fn avec<T>(
        &mut self,
        course: Option<&mut Course>,
        f: impl FnOnce(&mut Reseau, &mut dyn Ecoute) -> Result<T, Exception>,
    ) -> Result<Option<T>, Exception> {
        let Some(r) = &mut self.reseau else {
            return Ok(None);
        };
        r.maintenant = self.horloge;
        let course = course.filter(|c| self.coeur.suit(c));
        f(
            r,
            &mut Ecouteur {
                coeur: &mut self.coeur,
                course,
            },
        )
        .map(Some)
    }
    pub fn entree_texte(
        &mut self,
        message: &Texte,
        course: Option<&mut Course>,
    ) -> Result<(), Exception> {
        self.avec(course, |r, e| {
            if r.ouverte() {
                r.texte(message, e)
            } else {
                Ok(())
            }
        })
        .map(drop)
    }
    pub fn entree_binaire(
        &mut self,
        octets: &[u8],
        course: Option<&mut Course>,
    ) -> Result<(), Exception> {
        self.avec(course, |r, e| {
            if r.ouverte() {
                r.binaire(octets, e)
            } else {
                Ok(())
            }
        })
        .map(drop)
    }
    /// Une image. `ouvert` et `attente` : état de la WebSocket et octets qu'elle n'a pas encore émis. `date` : heure du
    /// système en ms. Rend le nouvel état du salon s'il a changé.
    pub fn actualiser(
        &mut self,
        t: f64,
        ouvert: bool,
        attente: f64,
        date: f64,
        course: Option<&mut Course>,
    ) -> Result<Option<Vue>, Exception> {
        self.dater(t);
        self.avec(course, |r, e| {
            r.octets = attente;
            if ouvert && r.en_attente() {
                // Rien n'a pu annuler l'ouverture entre-temps.
                let _ = r.socket_ouverte();
            }
            r.echeances(e)
        })?;
        let (Some(r), c) = (&mut self.reseau, &mut self.coeur) else {
            return Ok(None);
        };
        if c.echeance.is_some_and(|fin| t >= fin) {
            c.echeance = None;
            c.partir(r, date)?;
        }
        let vue = Some((hote(r) || r.synchro, arrondir(r.rtt)));
        if c.synchro_vue != vue {
            c.synchro_vue = vue;
            c.modifie = true;
        }
        Ok(std::mem::take(&mut c.modifie).then(|| c.vue(r)))
    }
    /// Messages à envoyer, dans l'ordre.
    pub fn sorties(&mut self) -> Vec<Trame> {
        let sorties = self
            .reseau
            .iter_mut()
            .flat_map(|r| std::mem::take(&mut r.sorties));
        sorties
            .filter_map(|s| match s {
                Sortie::Texte(t) => Some(Trame::Texte(t)),
                Sortie::Binaire(o) => Some(Trame::Binaire(o)),
                Sortie::Direct(..) | Sortie::Fermer => None,
            })
            .collect()
    }
    /// Départ accepté, à charger avant [`Salon::commencer`].
    pub fn prochain(&self) -> Option<&Depart> {
        self.coeur.lancement.as_ref()
    }
    /// Météo du départ, la même sur toutes les machines.
    pub fn meteo(&self) -> Result<Option<Meteo>, Exception> {
        let Some(cfg) = self.prochain().map(|d| &d.cfg) else {
            return Ok(None);
        };
        let (Some(i), Some(graine)) = (circuit(cfg.champ("i")), cfg.champ("graine").nombre())
        else {
            return Ok(None);
        };
        protocole::meteo(cfg, i, graine).map(Some)
    }
    /// La course du départ est chargée : ses voitures passent sous l'autorité de chaque machine.
    pub fn commencer(&mut self, course: &mut Course) -> Result<(), Exception> {
        let (Some(r), c) = (&mut self.reseau, &mut self.coeur) else {
            return Err(Exception);
        };
        let depart = c.lancement.take().ok_or(Exception)?;
        let mut s = Session::creer(depart, r, course).ok_or(Exception)?;
        s.envoyer_pneus(r, course, true, Genre::Etat, None);
        if !hote(r) {
            let demande = Valeur::objet([
                ("t", "demande-pneus".into()),
                ("version", pneus_reseau::VERSION.into()),
                ("seance", s.depart.seance.clone().into()),
            ]);
            r.envoyer(&demande, Some(0.));
        }
        c.session = Some(s);
        c.modifie = true;
        Ok(())
    }
    pub fn reseau(&self) -> Option<&Reseau> {
        self.reseau.as_ref()
    }
    pub fn session(&self) -> Option<&Session> {
        self.coeur.session.as_ref()
    }
    pub fn en_course(&self) -> bool {
        self.coeur.session.is_some()
    }
    /// Session et réseau, si `course` est bien celle qui a commencé.
    fn jeu(&mut self, course: &Course) -> Option<(&mut Session, &mut Reseau)> {
        let c = Some(&mut self.coeur).filter(|c| c.suit(course))?;
        self.reseau.as_mut().zip(c.session.as_mut()).map(|(r, s)| {
            r.maintenant = self.horloge;
            (s, r)
        })
    }
    /// Après chaque pas de simulation. L'image de réseau tombe un pas sur deux.
    pub fn apres_pas(&mut self, faits: &[Fait], course: &Course) {
        let Some((s, r)) = self.jeu(course) else {
            return;
        };
        for fait in faits {
            let (Fait::Arrivee(id) | Fait::Repare(id)) = *fait;
            let Some(v) = course.voitures.get(id).filter(|v| !v.distant) else {
                continue;
            };
            if matches!(fait, Fait::Arrivee(_)) {
                let m = Valeur::objet([
                    ("t", "arrivee".into()),
                    ("id", (id as f64).into()),
                    ("temps", v.temps_final.map_or(Valeur::Nul, Valeur::Nombre)),
                ]);
                r.envoyer(&m, None);
            } else {
                s.envoyer_pneus(r, course, true, Genre::Service, None);
            }
        }
        if course.pas % 2. == 0. {
            s.envoyer_etats(r, course);
        }
    }
    /// Place la voiture distante `id` pour le pas à venir, de `dt` secondes.
    pub fn distant(&mut self, course: &mut Course, id: usize, dt: f64) {
        if let Some((s, _)) = self.jeu(course)
            && id < course.voitures.len()
        {
            s.placer(course, id, dt);
        }
    }
    /// Vrai si la voiture locale `id` peut commencer son service au box.
    pub fn admettre_stand(&mut self, course: &Course, id: usize) -> bool {
        match self.jeu(course) {
            Some((s, r)) if id < course.voitures.len() => s.admettre(r, course, id),
            _ => true,
        }
    }
    /// Pas de simulation dus à l'horloge commune, de −24 à 24.
    pub fn retard(&mut self, course: &Course) -> i32 {
        self.jeu(course).map_or(0, |(s, r)| s.retard(r, course))
    }
    /// Rapproche les pneus affichés des voitures distantes de leur état reçu.
    pub fn lisser_pneus(&mut self, course: &Course, dt: f64) {
        if let Some((s, _)) = self.jeu(course) {
            s.lisser_pneus(course, dt);
        }
    }
}
impl Coeur {
    /// La grille est celle de la session, voitures dans l'ordre de leurs identifiants.
    fn suit(&self, course: &Course) -> bool {
        self.session.as_ref().is_some_and(|s| {
            s.visibles.len() == course.voitures.len()
                && course.voitures.iter().enumerate().all(|(i, v)| v.id == i)
        })
    }
    fn vue(&self, r: &Reseau) -> Vue {
        let k = self.annonce.as_ref().unwrap_or(&Valeur::Nul);
        let (code, connecte) = (r.code.clone().unwrap_or_default(), liees(r));
        let nombre = |champ, defaut| k.champ(champ).nombre().unwrap_or(defaut);
        let message = if !self.message.est_vide() {
            self.message.clone()
        } else {
            if code.est_vide() {
                "Connexion…"
            } else if !connecte {
                "En attente des pilotes"
            } else if self.annonce.is_none() {
                "En attente du circuit"
            } else if self.confirmation {
                "Confirmation du départ"
            } else if hote(r) {
                "Proposer le départ"
            } else {
                "En attente de l’hôte"
            }
            .into()
        };
        Vue {
            synchronise: hote(r) || r.synchro,
            rtt: arrondir(r.rtt),
            hote: hote(r),
            connecte,
            confirmation: self.confirmation,
            pret: self.prets.contains(&r.id),
            code,
            machines: r.membres.len(),
            joueurs: r.joueurs,
            pilotes: effectif(r),
            prets: self.prets.len(),
            message,
            erreur: !self.message.est_vide(),
            course: self.session.is_some(),
            depart: self.lancement.is_some(),
            circuit: nombre("i", 0.),
            tours: nombre("tours", 3.),
            difficulte: nombre("difficulte", 1.),
            pluie: nombre("eau", 1.),
            saison: parmi(k.champ("saison"), &protocole::SAISONS).unwrap_or(0),
            vent: parmi(k.champ("vent"), &protocole::VENTS).unwrap_or(0),
            moment: parmi(k.champ("moment"), &protocole::MOMENTS).unwrap_or(0),
        }
    }
}
