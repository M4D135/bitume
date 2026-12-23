//! Liaisons entre les machines d'un salon : directes en WebRTC, ou relayées par le salon.
//!
//! La plus ancienne machine appelle la plus récente. Une liaison directe qui n'aboutit pas en 7 s, ou qui se perd en
//! course, passe par le salon. L'horloge commune est celle de l'hôte, machine 0. L'hôte de l'application garde la
//! WebSocket et le WebRTC du système : il exécute les [`Sortie`] dans l'ordre et rapporte ce qu'il reçoit.
use super::{
    paquets::{Paquet, deballer},
    valeurs::{Exception, ajouter, copier, couper, en_majuscules, en_nombre, en_texte, vaut},
};
use ferro::recettes::json::{Texte, Valeur, ecrire, lire};

const RELAIS_APRES: f64 = 7000.;
const RETOUR_APRES: f64 = 2500.;
/// Au-delà de cette attente en émission, les états sont sautés.
const TAMPON_MAX: f64 = 64. * 1024.;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum EtatReseau {
    #[default]
    Ferme,
    Salon,
    Connecte,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Role {
    Hote,
    Invite,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Membre {
    pub id: f64,
    pub nom: Texte,
    pub joueurs: f64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Motif {
    Salon,
    Parti,
    Local,
}
#[derive(Debug)]
pub enum Evenement {
    Salon,
    Salle,
    /// Machine jointe, et vrai si elle l'est par le salon.
    Pair(f64, bool),
    Relais(f64),
    Parti(f64),
    Message(Valeur, f64),
    Etat(Paquet, f64),
    Erreur(Texte),
    Ferme(Motif),
}
/// Destinataire des événements, appelé au milieu du traitement comme les écouteurs d'origine.
pub trait Ecoute {
    fn evenement(&mut self, r: &mut Reseau, e: Evenement) -> Result<(), Exception>;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Canal {
    /// Sans reprise ni ordre : états des voitures.
    Etat,
    /// Ordonné : tout le reste.
    Fiable,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum EtatDirect {
    Autre,
    Connecte,
    Coupe,
    Echoue,
    Ferme,
}
/// Travail demandé pour une liaison directe. L'échec d'une étape est sans suite : le relais prendra la place.
#[derive(Debug)]
pub enum Ordre {
    Ouvrir,
    Canal(Canal),
    /// Créer une offre, l'appliquer, puis la rendre à `description_locale`.
    Offre,
    /// Appliquer la description reçue ; si c'est une offre, y répondre puis rendre la réponse à `description_locale`.
    Distante(Valeur),
    Candidat(Valeur),
    Texte(String),
    Binaire(Vec<u8>),
    Fermer,
}
#[derive(Debug)]
pub enum Sortie {
    Texte(String),
    Binaire(Vec<u8>),
    Direct(u32, Ordre),
    /// Fermer la WebSocket.
    Fermer,
}
/// Échec de l'ouverture du salon.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Echec {
    Annulee,
    Injoignable,
    Fermee,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
enum EtatCanal {
    #[default]
    Absent,
    Attente,
    Ouvert,
    Clos,
}
#[derive(Clone, Debug)]
pub struct Pair {
    pub id: f64,
    /// Liaison directe, tant qu'elle vit.
    direct: Option<u32>,
    connexion: Option<EtatDirect>,
    canaux: [EtatCanal; 2],
    /// Octets en attente sur le canal d'état.
    tampon: f64,
    pub relais: bool,
    pub pret: bool,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Tache {
    Relais(f64),
    Coupure(f64),
    Ping,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Socket {
    Attente,
    Ouverte,
    Close,
}

#[derive(Debug)]
pub struct Reseau {
    pub etat: EtatReseau,
    pub role: Option<Role>,
    pub id: f64,
    pub code: Option<Texte>,
    pub membres: Vec<Membre>,
    pub rtt: f64,
    pub decalage: f64,
    pub synchro: bool,
    pub nom: Texte,
    pub joueurs: usize,
    pub pairs: Vec<Pair>,
    pub sorties: Vec<Sortie>,
    /// Octets en attente sur la WebSocket. Les textes y comptent pour leurs unités UTF-16.
    pub octets: f64,
    /// Horloge monotone de cette machine, en ms.
    pub maintenant: f64,
    /// Minuteries dans leur ordre de création.
    pub minuteurs: Vec<(u32, f64, Tache)>,
    prochain: u32,
    webrtc: bool,
    socket: Socket,
    rattachee: bool,
    /// L'ouverture a déjà réussi ou échoué : seul le premier résultat compte.
    repondu: bool,
    /// Code à rejoindre, ou rien pour créer un salon.
    demande: Option<Texte>,
    pings: Option<u32>,
    echantillons: Vec<(f64, f64)>,
}

fn json(v: &Valeur) -> String {
    ecrire(v, 0).unwrap_or_default().to_string()
}
impl Reseau {
    /// `code` : salon à rejoindre, ou rien pour en créer un. `webrtc` : la machine sait ouvrir une liaison directe.
    pub fn creer(nom: Texte, joueurs: usize, code: Option<&Texte>, webrtc: bool) -> Self {
        Self {
            etat: EtatReseau::Ferme,
            role: None,
            id: -1.,
            code: None,
            membres: Vec::new(),
            rtt: 0.,
            decalage: 0.,
            synchro: false,
            nom,
            joueurs: if joueurs == 2 { 2 } else { 1 },
            pairs: Vec::new(),
            sorties: Vec::new(),
            octets: 0.,
            maintenant: 0.,
            minuteurs: Vec::new(),
            prochain: 0,
            webrtc,
            socket: Socket::Attente,
            rattachee: true,
            repondu: false,
            demande: code.map(|c| en_majuscules(&c.rogner())),
            pings: None,
            echantillons: Vec::new(),
        }
    }
    /// Heure commune, en ms.
    pub fn horloge(&self) -> f64 {
        let invite = self.role == Some(Role::Invite);
        self.maintenant + if invite { self.decalage } else { 0. }
    }
    pub fn relais(&self) -> bool {
        self.pairs.iter().any(|p| p.relais)
    }
    pub fn pair(&self, id: f64) -> Option<&Pair> {
        self.pairs.iter().find(|p| p.id == id)
    }
    fn pair_mut(&mut self, id: f64) -> Option<&mut Pair> {
        self.pairs.iter_mut().find(|p| p.id == id)
    }
    pub fn pret_avec(&self, id: f64) -> bool {
        self.pair(id).is_some_and(|p| p.pret)
    }
    /// Vrai si la WebSocket n'est pas encore ouverte.
    pub fn en_attente(&self) -> bool {
        self.socket == Socket::Attente
    }
    /// Vrai tant que la WebSocket accepte et livre des messages.
    pub fn ouverte(&self) -> bool {
        self.socket == Socket::Ouverte
    }

    fn differer(&mut self, delai: f64, tache: Tache) -> u32 {
        self.prochain += 1;
        self.minuteurs
            .push((self.prochain, self.maintenant + delai, tache));
        self.prochain
    }
    fn annuler(&mut self, tache: Tache) {
        self.minuteurs.retain(|(.., t)| *t != tache);
    }
    /// Exécute les minuteries échues à l'heure `maintenant`.
    pub fn echeances(&mut self, ecoute: &mut dyn Ecoute) -> Result<(), Exception> {
        let (mut vue, derniere) = (0, self.prochain);
        while let Some(i) = self
            .minuteurs
            .iter()
            .position(|(n, fin, _)| *n > vue && *n <= derniere && *fin <= self.maintenant)
        {
            let (n, _, tache) = self.minuteurs.remove(i);
            vue = n;
            match tache {
                Tache::Relais(id) if !self.pret_avec(id) => self.pair_pret(id, true, ecoute)?,
                Tache::Coupure(id)
                    if self.pair(id).is_some_and(|p| {
                        p.direct.is_some() && p.connexion != Some(EtatDirect::Connecte)
                    }) =>
                {
                    self.perdre_direct(id, ecoute)?;
                }
                Tache::Ping => self.ping(),
                _ => {}
            }
        }
        Ok(())
    }

    fn poster(&mut self, texte: String) {
        if self.rattachee {
            self.poster_direct(texte);
        }
    }
    /// Écrit sur la WebSocket même après la fin du salon, comme `socket.send`.
    pub(crate) fn poster_direct(&mut self, texte: String) {
        if self.ouverte() {
            self.octets += texte.encode_utf16().count() as f64;
            self.sorties.push(Sortie::Texte(texte));
        }
    }
    fn poster_valeur<const N: usize>(&mut self, paires: [(&str, Valeur); N]) {
        self.poster(json(&Valeur::objet(paires)));
    }
    fn maj_etat(&mut self) {
        if self.etat != EtatReseau::Ferme {
            self.etat = if self.pairs.iter().any(|p| p.pret) {
                EtatReseau::Connecte
            } else {
                EtatReseau::Salon
            };
        }
    }

    // La WebSocket. Un échec n'est rendu qu'une fois, et jamais après l'ouverture.
    fn echouer(&mut self, e: Echec) -> Result<(), Echec> {
        if std::mem::replace(&mut self.repondu, true) {
            return Ok(());
        }
        Err(e)
    }
    pub fn socket_ouverte(&mut self) -> Result<(), Echec> {
        if !self.rattachee {
            return self.echouer(Echec::Annulee);
        }
        self.repondu = true;
        self.socket = Socket::Ouverte;
        self.etat = EtatReseau::Salon;
        let nom = self.nom.clone().into();
        let joueurs = (self.joueurs as f64).into();
        match self.demande.clone() {
            Some(code) => self.poster_valeur([
                ("t", "rejoindre".into()),
                ("code", code.into()),
                ("nom", nom),
                ("joueurs", joueurs),
            ]),
            None => {
                self.poster_valeur([("t", "creer".into()), ("nom", nom), ("joueurs", joueurs)]);
            }
        }
        Ok(())
    }
    pub fn socket_en_erreur(&mut self) -> Result<(), Echec> {
        if self.etat == EtatReseau::Ferme {
            return self.echouer(Echec::Injoignable);
        }
        Ok(())
    }
    /// Sans salon, plus de nouvelles liaisons ni de relais : la partie ne tient que si elles sont toutes directes.
    pub fn socket_fermee(
        &mut self,
        ecoute: &mut dyn Ecoute,
    ) -> Result<Result<(), Echec>, Exception> {
        self.socket = Socket::Close;
        if self.etat == EtatReseau::Ferme {
            return Ok(self.echouer(Echec::Fermee));
        }
        if self.rattachee
            && (self.pairs.is_empty() || self.pairs.iter().any(|p| p.relais || !p.pret))
        {
            self.terminer(Motif::Salon, ecoute)?;
        }
        Ok(Ok(()))
    }
    /// `[u8 expéditeur]` puis un paquet d'état.
    pub fn binaire(&mut self, octets: &[u8], ecoute: &mut dyn Ecoute) -> Result<(), Exception> {
        match octets {
            [de, paquet @ ..] if !paquet.is_empty() => {
                self.recevoir_etat(paquet, f64::from(*de), ecoute)
            }
            _ => Ok(()),
        }
    }
    pub fn texte(&mut self, texte: &Texte, ecoute: &mut dyn Ecoute) -> Result<(), Exception> {
        let Some(m) = lire(texte.unites()) else {
            return Ok(());
        };
        let Valeur::Texte(genre) = m.champ("t") else {
            // `null.t` échoue ; tout autre message sans genre est ignoré.
            return if matches!(m, Valeur::Nul) {
                Err(Exception)
            } else {
                Ok(())
            };
        };
        // Le salon attribue les identifiants : toujours des nombres.
        let numero = |champ: &str| m.champ(champ).nombre().unwrap_or(f64::NAN);
        match genre.to_string().as_str() {
            "salon" => {
                self.code = m.champ("code").texte().cloned();
                self.id = numero("id");
                self.role = if vaut(m.champ("role"), "hote") {
                    Some(Role::Hote)
                } else {
                    vaut(m.champ("role"), "invite").then_some(Role::Invite)
                };
                ecoute.evenement(self, Evenement::Salon)
            }
            "salle" => {
                self.membres = m
                    .champ("membres")
                    .liste()
                    .unwrap_or(&[])
                    .iter()
                    .map(|x| {
                        if matches!(x, Valeur::Nul) {
                            return Err(Exception);
                        }
                        Ok(Membre {
                            id: x.champ("id").nombre().unwrap_or(f64::NAN),
                            nom: x.champ("nom").texte().cloned().unwrap_or_default(),
                            joueurs: x.champ("joueurs").nombre().unwrap_or(f64::NAN),
                        })
                    })
                    .collect::<Result<_, _>>()?;
                for id in self.membres.iter().map(|x| x.id).collect::<Vec<_>>() {
                    if id > self.id && self.pair(id).is_none() {
                        self.lier(id);
                    }
                }
                for id in self.ids() {
                    if !self.membres.iter().any(|x| x.id == id) {
                        self.fermer_pair(id);
                    }
                }
                ecoute.evenement(self, Evenement::Salle)
            }
            "signal" => {
                self.signal(numero("de"), &m);
                Ok(())
            }
            "relais" => self.recevoir_fiable(m.champ("m"), numero("de"), ecoute),
            "parti" => {
                let id = numero("id");
                self.fermer_pair(id);
                if super::valeurs::vrai(m.champ("hote")) {
                    self.terminer(Motif::Parti, ecoute)
                } else {
                    ecoute.evenement(self, Evenement::Parti(id))
                }
            }
            "erreur" => {
                let motif = en_texte(m.champ("message"))?;
                ecoute.evenement(self, Evenement::Erreur(couper(&motif, 120)))
            }
            _ => Ok(()),
        }
    }
    fn ids(&self) -> Vec<f64> {
        self.pairs.iter().map(|p| p.id).collect()
    }
    /// Annonce un nouveau nom ou un nouveau nombre de pilotes.
    pub fn profil(&mut self, nom: Texte, joueurs: usize) {
        (self.nom, self.joueurs) = (nom, if joueurs == 2 { 2 } else { 1 });
        self.poster_valeur([
            ("t", "profil".into()),
            ("nom", self.nom.clone().into()),
            ("joueurs", (self.joueurs as f64).into()),
        ]);
    }

    // Les liaisons.
    fn ordonner(&mut self, direct: u32, ordre: Ordre) {
        self.sorties.push(Sortie::Direct(direct, ordre));
    }
    /// Liaison directe d'une machine, créée au premier appel.
    pub(crate) fn nouveau_pair(&mut self, id: f64) -> Option<u32> {
        if let Some(p) = self.pair(id) {
            return p.direct;
        }
        let direct = self.webrtc.then(|| {
            self.prochain += 1;
            self.prochain
        });
        self.pairs.push(Pair {
            id,
            direct,
            connexion: None,
            canaux: [EtatCanal::Absent; 2],
            tampon: 0.,
            relais: false,
            pret: false,
        });
        if let Some(d) = direct {
            self.ordonner(d, Ordre::Ouvrir);
        }
        self.differer(RELAIS_APRES, Tache::Relais(id));
        direct
    }
    fn lier(&mut self, id: f64) {
        let Some(d) = self.nouveau_pair(id) else {
            return;
        };
        if let Some(p) = self.pair_mut(id) {
            p.canaux = [EtatCanal::Attente; 2];
        }
        for canal in [Canal::Etat, Canal::Fiable] {
            self.ordonner(d, Ordre::Canal(canal));
        }
        self.ordonner(d, Ordre::Offre);
    }
    fn signal(&mut self, de: f64, m: &Valeur) {
        let Some(d) = self.nouveau_pair(de) else {
            return;
        };
        let vrai = super::valeurs::vrai;
        if vrai(m.champ("sdp")) {
            self.ordonner(d, Ordre::Distante(copier(m.champ("sdp"))));
        } else if vrai(m.champ("ice")) {
            self.ordonner(d, Ordre::Candidat(copier(m.champ("ice"))));
        }
    }
    /// Machine d'une liaison directe encore vivante.
    fn machine(&self, direct: u32) -> Option<f64> {
        let p = self.pairs.iter().find(|p| p.direct == Some(direct))?;
        Some(p.id)
    }
    /// Offre ou réponse prête à partir vers l'autre machine.
    pub fn description_locale(&mut self, direct: u32, sdp: Valeur) {
        self.signaler(direct, "sdp", sdp);
    }
    pub fn candidat_local(&mut self, direct: u32, ice: Valeur) {
        self.signaler(direct, "ice", ice);
    }
    fn signaler(&mut self, direct: u32, champ: &str, valeur: Valeur) {
        if let Some(id) = self.machine(direct) {
            self.poster_valeur([("t", "signal".into()), ("a", id.into()), (champ, valeur)]);
        }
    }
    /// Canal ouvert par l'autre machine.
    pub fn canal_entrant(&mut self, direct: u32, canal: Canal) {
        if let Some(p) = self.pairs.iter_mut().find(|p| p.direct == Some(direct)) {
            p.canaux[canal as usize] = EtatCanal::Attente;
        }
    }
    pub fn canal_ouvert(
        &mut self,
        direct: u32,
        canal: Canal,
        ecoute: &mut dyn Ecoute,
    ) -> Result<(), Exception> {
        let Some(p) = self.pairs.iter_mut().find(|p| p.direct == Some(direct)) else {
            return Ok(());
        };
        p.canaux[canal as usize] = EtatCanal::Ouvert;
        let id = p.id;
        if p.canaux == [EtatCanal::Ouvert; 2] {
            self.pair_pret(id, false, ecoute)?;
        }
        Ok(())
    }
    pub fn canal_ferme(
        &mut self,
        direct: u32,
        canal: Canal,
        ecoute: &mut dyn Ecoute,
    ) -> Result<(), Exception> {
        let Some(p) = self.pairs.iter_mut().find(|p| p.direct == Some(direct)) else {
            return Ok(());
        };
        p.canaux[canal as usize] = EtatCanal::Clos;
        let id = p.id;
        self.perdre_direct(id, ecoute)
    }
    /// Octets en attente sur le canal d'état.
    pub fn tampon_direct(&mut self, direct: u32, octets: f64) {
        if let Some(p) = self.pairs.iter_mut().find(|p| p.direct == Some(direct)) {
            p.tampon = octets;
        }
    }
    pub fn message_direct(
        &mut self,
        direct: u32,
        texte: &Texte,
        ecoute: &mut dyn Ecoute,
    ) -> Result<(), Exception> {
        if let Some(id) = self.machine(direct)
            && let Some(m) = lire(texte.unites())
        {
            // L'original ignore ici toute exception, celles des écouteurs comprises.
            let _ = self.recevoir_fiable(&m, id, ecoute);
        }
        Ok(())
    }
    pub fn etat_direct(
        &mut self,
        direct: u32,
        octets: &[u8],
        ecoute: &mut dyn Ecoute,
    ) -> Result<(), Exception> {
        match self.machine(direct) {
            Some(id) => self.recevoir_etat(octets, id, ecoute),
            None => Ok(()),
        }
    }
    pub fn connexion(
        &mut self,
        direct: u32,
        etat: EtatDirect,
        ecoute: &mut dyn Ecoute,
    ) -> Result<(), Exception> {
        let Some(p) = self.pairs.iter_mut().find(|p| p.direct == Some(direct)) else {
            return Ok(());
        };
        p.connexion = Some(etat);
        let id = p.id;
        match etat {
            EtatDirect::Echoue | EtatDirect::Ferme => self.perdre_direct(id, ecoute)?,
            // Souvent passager, au changement de réseau.
            EtatDirect::Coupe => {
                self.annuler(Tache::Coupure(id));
                self.differer(RETOUR_APRES, Tache::Coupure(id));
            }
            _ => {}
        }
        Ok(())
    }
    fn pair_pret(
        &mut self,
        id: f64,
        relais: bool,
        ecoute: &mut dyn Ecoute,
    ) -> Result<(), Exception> {
        let Some(p) = self.pair_mut(id) else {
            return Ok(());
        };
        if p.pret && (!relais || p.relais) {
            return Ok(());
        }
        let nouveau = !std::mem::replace(&mut p.pret, true);
        self.annuler(Tache::Relais(id));
        if relais {
            self.passer_relais(id, true, ecoute)?;
        }
        self.maj_etat();
        if nouveau {
            if id == 0. && self.role == Some(Role::Invite) && self.pings.is_none() {
                self.pings = Some(0);
                self.ping();
            }
            ecoute.evenement(self, Evenement::Pair(id, relais))?;
        }
        Ok(())
    }
    /// L'une passe par le salon : l'autre la suit, même si elle croyait la liaison directe établie.
    fn passer_relais(
        &mut self,
        id: f64,
        prevenir: bool,
        ecoute: &mut dyn Ecoute,
    ) -> Result<(), Exception> {
        let Some(p) = self.pair_mut(id) else {
            return Ok(());
        };
        p.relais = true;
        p.canaux = [EtatCanal::Absent; 2];
        let (direct, pret) = (p.direct.take(), p.pret);
        self.annuler(Tache::Coupure(id));
        if prevenir {
            self.relayer(id, r#"{"t":"passer-relais"}"#);
        }
        if let Some(d) = direct {
            self.ordonner(d, Ordre::Fermer);
        }
        if pret {
            ecoute.evenement(self, Evenement::Relais(id))?;
        }
        Ok(())
    }
    fn relayer(&mut self, id: f64, message: &str) {
        let id = json(&id.into());
        self.poster(format!(r#"{{"t":"relais","a":{id},"m":{message}}}"#));
    }
    /// Liaison directe impossible ou perdue : la partie continue par le salon.
    fn perdre_direct(&mut self, id: f64, ecoute: &mut dyn Ecoute) -> Result<(), Exception> {
        let Some(p) = self.pair(id) else {
            return Ok(());
        };
        if p.relais || self.etat == EtatReseau::Ferme {
            return Ok(());
        }
        let pret = p.pret;
        if !self.rattachee || !self.ouverte() {
            self.fermer_pair(id);
            return ecoute.evenement(self, Evenement::Parti(id));
        }
        if pret {
            self.passer_relais(id, true, ecoute)
        } else {
            self.pair_pret(id, true, ecoute)
        }
    }
    fn fermer_pair(&mut self, id: f64) {
        let Some(i) = self.pairs.iter().position(|p| p.id == id) else {
            return;
        };
        let p = self.pairs.remove(i);
        self.annuler(Tache::Relais(id));
        self.annuler(Tache::Coupure(id));
        if let Some(d) = p.direct {
            self.ordonner(d, Ordre::Fermer);
        }
        self.maj_etat();
    }

    // Les messages.
    /// L'invité interroge l'hôte, vite au début puis toutes les secondes.
    fn ping(&mut self) {
        let a = self.maintenant.into();
        self.envoyer(&Valeur::objet([("t", "ping".into()), ("a", a)]), Some(0.));
        let n = self.pings.unwrap_or(0).saturating_add(1);
        self.pings = Some(n);
        self.differer(if n < 12 { 120. } else { 1000. }, Tache::Ping);
    }
    fn recevoir_fiable(
        &mut self,
        m: &Valeur,
        de: f64,
        ecoute: &mut dyn Ecoute,
    ) -> Result<(), Exception> {
        if !matches!(m, Valeur::Objet(_) | Valeur::Liste(_)) {
            return Ok(());
        }
        let genre = m.champ("t");
        if vaut(genre, "passer-relais") {
            match self.pair(de) {
                Some(p) if !p.relais && p.pret => self.passer_relais(de, false, ecoute),
                Some(p) if !p.relais => self.pair_pret(de, true, ecoute),
                _ => Ok(()),
            }
        } else if vaut(genre, "ping") {
            let pong = Valeur::objet([
                ("t", "pong".into()),
                ("a", copier(m.champ("a"))),
                ("b", self.maintenant.into()),
            ]);
            self.envoyer(&pong, Some(de));
            Ok(())
        } else if vaut(genre, "pong") {
            let rtt = self.maintenant - en_nombre(m.champ("a"))?;
            let decalage = ajouter(m.champ("b"), rtt / 2.)? - self.maintenant;
            self.echantillons.push((rtt, decalage));
            if self.echantillons.len() > 16 {
                self.echantillons.remove(0);
            }
            // Le trajet le plus court donne l'heure la plus juste ; à égalité, le plus ancien.
            let mut meilleur = self.echantillons[0];
            for x in &self.echantillons {
                if x.0 < meilleur.0 {
                    meilleur = *x;
                }
            }
            (self.rtt, self.decalage) = meilleur;
            self.synchro = self.echantillons.len() >= 6;
            Ok(())
        } else if vaut(genre, "bye") {
            self.fermer_pair(de);
            if de == 0. {
                self.terminer(Motif::Parti, ecoute)
            } else {
                ecoute.evenement(self, Evenement::Parti(de))
            }
        } else {
            ecoute.evenement(self, Evenement::Message(copier(m), de))
        }
    }
    fn recevoir_etat(
        &mut self,
        octets: &[u8],
        de: f64,
        ecoute: &mut dyn Ecoute,
    ) -> Result<(), Exception> {
        match deballer(octets) {
            Some(p) => ecoute.evenement(self, Evenement::Etat(p, de)),
            None => Ok(()),
        }
    }
    /// Message fiable à une machine, ou à toutes.
    pub fn envoyer(&mut self, m: &Valeur, a: Option<f64>) {
        let texte = json(m);
        for i in 0..self.pairs.len() {
            let p = &self.pairs[i];
            if a.is_some_and(|a| p.id != a) || !p.pret {
                continue;
            }
            match p.direct {
                Some(d) if !p.relais && p.canaux[Canal::Fiable as usize] == EtatCanal::Ouvert => {
                    self.ordonner(d, Ordre::Texte(texte.clone()));
                }
                _ => self.relayer(p.id, &texte),
            }
        }
    }
    /// États à toutes les machines, en direct ou par le salon. Une machine dont l'émission déborde saute son tour.
    pub fn envoyer_etat(&mut self, octets: &[u8]) {
        for i in 0..self.pairs.len() {
            let p = &self.pairs[i];
            if !p.pret {
                continue;
            }
            match p.direct {
                Some(d) if !p.relais && p.canaux[Canal::Etat as usize] == EtatCanal::Ouvert => {
                    if p.tampon < TAMPON_MAX {
                        self.ordonner(d, Ordre::Binaire(octets.to_vec()));
                    }
                }
                _ if self.rattachee && self.ouverte() && self.octets < TAMPON_MAX => {
                    let mut trame = Vec::with_capacity(octets.len() + 1);
                    trame.push(p.id as i64 as u8);
                    trame.extend(octets);
                    self.octets += trame.len() as f64;
                    self.sorties.push(Sortie::Binaire(trame));
                }
                _ => {}
            }
        }
    }
    fn terminer(&mut self, motif: Motif, ecoute: &mut dyn Ecoute) -> Result<(), Exception> {
        if self.etat == EtatReseau::Ferme {
            return Ok(());
        }
        self.etat = EtatReseau::Ferme;
        self.annuler(Tache::Ping);
        for id in self.ids() {
            self.fermer_pair(id);
        }
        self.detacher();
        ecoute.evenement(self, Evenement::Ferme(motif))
    }
    fn detacher(&mut self) {
        if std::mem::replace(&mut self.rattachee, false) && self.socket != Socket::Close {
            self.socket = Socket::Close;
            self.sorties.push(Sortie::Fermer);
        }
    }
    pub fn fermer(&mut self, ecoute: &mut dyn Ecoute) -> Result<(), Exception> {
        // Pendant l'ouverture, il n'y a pas encore de salon à quitter.
        if self.etat == EtatReseau::Ferme && self.rattachee {
            self.detacher();
            return Ok(());
        }
        self.envoyer(&Valeur::objet([("t", "bye".into())]), None);
        self.terminer(Motif::Local, ecoute)
    }
}
