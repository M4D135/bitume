//! Rejoue en Rust les opérations de `controles/salon-entrees.mjs` et écrit le même texte que les originaux.
//! Usage : salon reseau|mac|windows REVISION OPERATIONS SORTIE
use bitume::{
    CIRCUITS,
    conduite::Pneus,
    pneus::{RoueEtat, type_depuis_str, type_vers_str},
    pneus_reseau::{Contexte, Genre},
    reseau::{
        self,
        course::{Cinematique, Course, Etat, Garage, Mouvement, Phase, Piste, Stand, Voiture},
        liaison::{
            Canal, Echec, Ecoute, EtatDirect, EtatReseau, Evenement, Motif, Ordre, Reseau, Role,
            Sortie,
        },
        paquets::{Paquet, deballer, emballer, prolonger},
        stands,
        valeurs::Exception,
    },
    salon::{
        Annonce, Fait, Salon, Trame, Vue,
        hote::{self, EtatSalon, LiaisonSalon, Plateforme, Signal},
    },
};
use ferro::recettes::json::{Texte, Valeur, ecrire, lire};
use std::{collections::HashMap, fmt::Write as _, io::Write as _};

/// Un nombre par ses 64 bits, un champ absent par un tiret.
fn bits(x: f64) -> String {
    if x.is_nan() {
        "NaN".into()
    } else {
        format!("{:x}", x.to_bits())
    }
}
fn option(x: Option<f64>) -> String {
    x.map_or("-".into(), bits)
}
fn absent(x: f64) -> String {
    option(Some(x).filter(|x| !x.is_nan()))
}
fn bit(x: bool) -> String {
    u8::from(x).to_string()
}
fn tous(t: impl IntoIterator<Item = f64>) -> String {
    t.into_iter().map(bits).collect::<Vec<_>>().join(" ")
}
fn hex(o: &[u8]) -> String {
    o.iter().fold(String::new(), |mut t, b| {
        let _ = write!(t, "{b:02x}");
        t
    })
}
fn octets(h: &str) -> Vec<u8> {
    (0..h.len() / 2)
        .map(|i| u8::from_str_radix(&h[2 * i..2 * i + 2], 16).unwrap())
        .collect()
}
fn json(v: &Valeur) -> String {
    ecrire(v, 0).map_or("undefined".into(), |t| t.to_string())
}
fn cite(t: &Texte) -> String {
    json(&t.clone().into())
}
fn type_pneu(p: Option<Pneus>) -> &'static str {
    p.map_or("-", type_vers_str)
}

// Lecture des opérations.
fn nombre(v: &Valeur) -> Option<f64> {
    match v {
        Valeur::Texte(t) => Some(match t.to_string().as_str() {
            "NaN" => f64::NAN,
            "Infinity" => f64::INFINITY,
            "-Infinity" => f64::NEG_INFINITY,
            t => t.parse().unwrap(),
        }),
        v => v.nombre(),
    }
}
fn n(m: &Valeur, champ: &str) -> f64 {
    nombre(m.champ(champ)).unwrap_or(f64::NAN)
}
fn rang(m: &Valeur, champ: &str) -> usize {
    n(m, champ) as usize
}
fn entier(m: &Valeur, champ: &str) -> i32 {
    n(m, champ) as i32
}
fn vrai(v: &Valeur) -> bool {
    matches!(v, Valeur::Booleen(true)) || v.nombre().is_some_and(|x| x != 0.)
}
fn texte(m: &Valeur, champ: &str) -> String {
    m.champ(champ)
        .texte()
        .map(ToString::to_string)
        .unwrap_or_default()
}
fn liste(v: &Valeur) -> &[Valeur] {
    v.liste().unwrap_or(&[])
}
fn tableau<const N: usize>(v: &Valeur) -> [f64; N] {
    let t = liste(v);
    std::array::from_fn(|i| nombre(&t[i]).unwrap_or(f64::NAN))
}
fn pneu(v: &Valeur) -> Option<Pneus> {
    type_depuis_str(&v.texte()?.to_string())
}
fn pneus_choisis(m: &Valeur) -> [i32; 2] {
    tableau::<2>(m.champ("pneus")).map(|x| x as i32)
}
fn phase(t: &str) -> Phase {
    match t {
        "voie" => Phase::Voie,
        "service" => Phase::Service,
        _ => Phase::Sortie,
    }
}
fn nom_phase(p: Phase) -> &'static str {
    ["voie", "service", "sortie"][p as usize]
}

fn poser(v: &mut Voiture, m: &Valeur) {
    let Valeur::Objet(o) = m else { return };
    let e = &mut v.etat;
    for (k, x) in o.paires() {
        match k.to_string().as_str() {
            "cin" => e.cinematique = tableau::<15>(x).into(),
            "mouv" => match x {
                Valeur::Nul => e.chassis = None,
                x => e.chassis.get_or_insert_default().mouvement = tableau(x),
            },
            "pneus" => {
                let t = liste(x);
                e.pneus.pneus = pneu(&t[0]).unwrap();
                e.pneus.service_pneus = nombre(&t[1]).unwrap() as u32;
                for (r, x) in e.pneus.etat_pneus.iter_mut().zip(liste(&t[2])) {
                    let [usure, salete, grainage, distance, sollicitation, graine] = tableau(x);
                    *r = RoueEtat {
                        usure,
                        salete,
                        grainage,
                        distance,
                        sollicitation,
                        graine: graine as u32,
                    };
                }
            }
            "prochain" => e.pneus_prochain = pneu(x),
            "carburant" => e.carburant = nombre(x),
            "moteur" => {
                let t = liste(x);
                e.moteur.feu = nombre(&t[0]).unwrap();
                e.moteur.integrite = nombre(&t[1]);
                e.moteur.brasier = nombre(&t[2]).unwrap();
                e.moteur.chauffe = nombre(&t[3]).unwrap();
                e.moteur.choc = vrai(&t[4]);
            }
            "stand" => {
                let Valeur::Objet(o) = x else {
                    e.stand = None;
                    continue;
                };
                let p = phase(&texte(x, "phase"));
                let mut st = e
                    .stand
                    .filter(|s| s.phase == p)
                    .unwrap_or_else(|| Stand::neuf(p));
                for (k, y) in o.paires() {
                    let x = nombre_ou_absent(y);
                    match k.to_string().as_str() {
                        "t" => st.t = x.unwrap_or(f64::NAN),
                        "duree" => st.duree = x.unwrap_or(f64::NAN),
                        "s" => st.s = x.unwrap_or(f64::NAN),
                        "d" => st.d = x.unwrap_or(f64::NAN),
                        "avant" => st.pneus_avant = pneu(y),
                        "pneus" => st.pneus = pneu(y),
                        "carburant" => st.carburant_avant = x,
                        "revision" => st.revision = x.map(|x| x as i64),
                        "repare" => st.repare = vrai(y),
                        "feu" => st.feu_avant = x.unwrap_or(0.),
                        "fin" => st.fin_feu = x,
                        "poudre" => st.poudre = vrai(y),
                        "origine" => st.origine = x,
                        _ => {}
                    }
                }
                e.stand = Some(st);
            }
            "plan" => (v.planifiable, v.plan) = (vrai(x), None),
            "tempsFinal" => v.temps_final = nombre(x),
            "livree" => v.livree = pneu(x).unwrap(),
            "distant" => v.distant = vrai(x),
            "joueur" => v.joueur = vrai(x),
            "humain" => v.humain = vrai(x),
            "reprise" => v.reprise = vrai(x),
            "fini" => v.fini = vrai(x),
            "abandon" => v.abandon = vrai(x),
            autre => panic!("champ {autre}"),
        }
    }
}
fn nombre_ou_absent(v: &Valeur) -> Option<f64> {
    match v {
        Valeur::Texte(t) if t.to_string().starts_with(|c: char| c.is_ascii_lowercase()) => None,
        v => nombre(v),
    }
}
fn voiture(v: &Voiture) -> [(&'static str, String); 5] {
    let (e, st) = (&v.etat, &v.etat.stand);
    let drapeaux = [v.distant, v.joueur, v.humain, v.reprise, v.fini, v.abandon];
    let plan = v.plan.map_or("-".into(), |p| {
        let reussi = p.phase == Phase::Sortie;
        format!(
            "{} {} {} {} {}",
            nom_phase(p.phase),
            bits(p.debut),
            type_vers_str(p.pneus),
            bits(p.revision as f64),
            bit(reussi)
        )
    });
    let stand = st.map_or("-".into(), |s| {
        [
            nom_phase(s.phase).into(),
            absent(s.t),
            absent(s.duree),
            absent(s.s),
            absent(s.d),
            type_pneu(s.pneus_avant).into(),
            type_pneu(s.pneus).into(),
            option(s.carburant_avant),
            option(s.revision.map(|r| r as f64)),
            bit(s.repare),
            bits(s.feu_avant),
            option(s.fin_feu),
            bit(s.poudre),
            option(s.origine),
            option(s.carburant_confirme),
        ]
        .join(" ")
    });
    let roues = e.pneus.etat_pneus.iter().flat_map(roue);
    [
        (
            "drapeaux",
            format!(
                "{} {} {} | {} | {plan}",
                drapeaux.map(bit).join(" "),
                option(v.temps_final),
                option(v.temps_officiel),
                type_vers_str(v.livree)
            ),
        ),
        ("pose", tous(e.cinematique.valeurs())),
        (
            "chassis",
            e.chassis.map_or("-".into(), |c| {
                format!("{} {}", bit(c.recu), tous(c.distant))
            }),
        ),
        (
            "pneus",
            format!(
                "{} {} {}",
                type_vers_str(e.pneus.pneus),
                bits(e.pneus.service_pneus.into()),
                tous(roues)
            ),
        ),
        (
            "arret",
            format!(
                "{} | {} {} {} {} {} {} | {stand}",
                type_pneu(e.pneus_prochain),
                option(e.carburant),
                bits(e.moteur.feu),
                option(e.moteur.integrite),
                bits(e.moteur.brasier),
                bits(e.moteur.chauffe),
                bit(e.moteur.choc)
            ),
        ),
    ]
}
fn roue(r: &RoueEtat) -> [f64; 6] {
    [
        r.usure,
        r.salete,
        r.grainage,
        r.distance,
        r.sollicitation,
        r.graine.into(),
    ]
}
fn creer_course(m: &Valeur) -> Course<'static> {
    let garage = m.champ("garage").liste().map(|g| Garage {
        debut: nombre(&g[0]).unwrap(),
        fin: nombre(&g[1]).unwrap(),
        place: nombre(&g[2]).zip(nombre(&g[3])),
    });
    let voitures = liste(m.champ("voitures"))
        .iter()
        .enumerate()
        .map(|(id, x)| {
            let mut v = Voiture {
                id,
                distant: false,
                joueur: false,
                humain: false,
                reprise: false,
                fini: false,
                abandon: false,
                temps_final: None,
                temps_officiel: None,
                livree: Pneus::Slicks,
                planifiable: false,
                plan: None,
                etat: Etat {
                    cinematique: Cinematique::default(),
                    chassis: None,
                    pneus: bitume::pneus::EtatPneus {
                        version_pneus: 1,
                        pneus: Pneus::Slicks,
                        service_pneus: 0,
                        etat_pneus: [RoueEtat {
                            usure: 0.,
                            salete: 0.,
                            grainage: 0.,
                            distance: 0.,
                            sollicitation: 0.,
                            graine: 0,
                        }; 4],
                    },
                    pneus_prochain: None,
                    carburant: None,
                    stand: None,
                    moteur: bitume::feu_moteur::FeuMoteur::default(),
                },
            };
            poser(&mut v, x);
            v
        });
    Course {
        piste: &CIRCUITS[rang(m, "circuit")],
        garage,
        horloge: 0.,
        temps: 0.,
        termine: false,
        pas: 0.,
        voitures: voitures.collect(),
    }
}

/// Journal comparé, et dernières valeurs écrites de chaque état suivi.
#[derive(Default)]
struct Journal {
    texte: String,
    vus: HashMap<String, String>,
}
impl Journal {
    fn dire(&mut self, t: impl AsRef<str>) {
        self.texte.push_str(t.as_ref());
        self.texte.push('\n');
    }
    fn suivre(&mut self, nom: &str, texte: String) {
        if self.vus.get(nom) != Some(&texte) {
            self.dire(format!("{nom} {texte}"));
            self.vus.insert(nom.into(), texte);
        }
    }
    fn trame(&mut self, m: &Trame) {
        match m {
            Trame::Texte(t) => self.dire(format!("T {t}")),
            Trame::Binaire(o) => self.dire(format!("B {}", hex(o))),
        }
    }
    fn course(&mut self, c: &Course) {
        for (i, v) in c.voitures.iter().enumerate() {
            for (k, t) in voiture(v) {
                self.suivre(&format!("{k} {i}"), t);
            }
        }
    }
    fn contexte(&mut self, nom: &str, c: Option<&Contexte>) {
        let t = c.map_or("-".into(), |c| {
            [
                tous(c.autorites.iter().copied()),
                tous(c.epochs.iter().map(|e| f64::from(*e))),
                tous(c.sequences_envoi.iter().copied()),
                tous(c.sequences_recues.iter().copied()),
                tous(c.reprises.iter().copied()),
                tous(c.resynchronisations.iter().map(|i| *i as f64)),
            ]
            .join(" | ")
        });
        self.suivre(nom, t);
    }
    fn reseau(&mut self, r: Option<&Reseau>) {
        let t = r.map_or("-".into(), |r| {
            let etat = match r.etat {
                EtatReseau::Ferme => "ferme",
                EtatReseau::Salon => "salon",
                EtatReseau::Connecte => "connecte",
            };
            let role = match r.role {
                Some(Role::Hote) => "hote",
                Some(Role::Invite) => "invite",
                None => "-",
            };
            let membres = r.membres.iter();
            let membres =
                membres.map(|m| format!("{} {} {}", bits(m.id), bits(m.joueurs), cite(&m.nom)));
            let pairs = r.pairs.iter();
            let pairs = pairs.map(|p| format!("{} {} {}", bits(p.id), bit(p.relais), bit(p.pret)));
            [
                etat.into(),
                role.into(),
                bits(r.id),
                r.code.as_ref().map_or("null".into(), cite),
                cite(&r.nom),
                format!(
                    "{} {} {} {} {}",
                    bits(r.joueurs as f64),
                    bits(r.rtt),
                    bits(r.decalage),
                    bit(r.synchro),
                    bits(r.horloge() - r.maintenant)
                ),
                membres.collect::<Vec<_>>().join(","),
                pairs.collect::<Vec<_>>().join(","),
                bit(r.relais()),
            ]
            .join(" | ")
        });
        self.suivre("reseau", t);
    }
}
fn paquet(p: Option<&Paquet>) -> String {
    p.map_or("-".into(), |p| {
        let mut t = vec![bits(p.t)];
        t.extend(p.voitures.iter().map(|v| {
            let mouvement = v.mouvement.map_or("-".into(), tous);
            format!("{} {} {mouvement}", v.id, tous(v.cinematique.valeurs()))
        }));
        t.join(" | ")
    })
}

/// Réseau général : écoute, transports et réponses demandées par la partie.
struct Direct {
    r: Reseau,
    journal: Journal,
    reaction: String,
    adieu: String,
    /// Rang de chaque liaison directe, dans l'ordre de leur ouverture.
    liens: Vec<u32>,
    clos: bool,
}
struct Oreille<'a> {
    journal: &'a mut Journal,
    liens: &'a mut Vec<u32>,
    reaction: &'a str,
    adieu: &'a str,
    clos: &'a mut bool,
}
impl Oreille<'_> {
    fn sorties(&mut self, r: &mut Reseau) {
        for s in std::mem::take(&mut r.sorties) {
            let t = match s {
                Sortie::Texte(t) => format!("T {t}"),
                Sortie::Binaire(o) => format!("B {}", hex(&o)),
                Sortie::Fermer => {
                    *self.clos = true;
                    "fermer".into()
                }
                Sortie::Direct(id, o) => {
                    let i = self.liens.iter().position(|l| *l == id);
                    let i = i.unwrap_or_else(|| {
                        self.liens.push(id);
                        self.liens.len() - 1
                    });
                    let nom = |c| ["etat", "fiable"][c as usize];
                    let o = match o {
                        Ordre::Ouvrir => "ouvrir".into(),
                        Ordre::Canal(c) => format!("canal {}", nom(c)),
                        Ordre::Offre => "offre".into(),
                        Ordre::Distante(x) => format!("distante {}", json(&x)),
                        Ordre::Candidat(x) => format!("candidat {}", json(&x)),
                        Ordre::Texte(t) => format!("fiable {t}"),
                        Ordre::Binaire(o) => format!("etat {}", hex(&o)),
                        Ordre::Fermer => "fermer".into(),
                    };
                    format!("direct {i} {o}")
                }
            };
            self.journal.dire(t);
        }
    }
}
impl Ecoute for Oreille<'_> {
    fn evenement(&mut self, r: &mut Reseau, e: Evenement) -> Result<(), Exception> {
        self.sorties(r);
        let (nom, t) = match e {
            Evenement::Salon => ("salon", String::new()),
            Evenement::Salle => ("salle", String::new()),
            Evenement::Pair(id, relais) => ("pair", format!("{} {}", bits(id), bit(relais))),
            Evenement::Relais(id) => ("relais", bits(id)),
            Evenement::Parti(id) => ("parti", bits(id)),
            Evenement::Message(m, de) => ("message", format!("{} {}", json(&m), bits(de))),
            Evenement::Etat(p, de) => ("etat", format!("{} {}", paquet(Some(&p)), bits(de))),
            Evenement::Erreur(t) => ("erreur", cite(&t)),
            Evenement::Ferme(m) => (
                "ferme",
                match m {
                    Motif::Salon => "salon",
                    Motif::Parti => "parti",
                    Motif::Local => "local",
                }
                .into(),
            ),
        };
        self.journal.dire(format!("evenement {nom} {t}"));
        if nom == self.reaction {
            r.envoyer(&Valeur::objet([("t", "reaction".into())]), None);
        }
        if nom == self.adieu {
            r.fermer(self)?;
        }
        Ok(())
    }
}
impl Direct {
    fn appliquer(&mut self, m: &Valeur) {
        let r = &mut self.r;
        let mut e = Oreille {
            journal: &mut self.journal,
            liens: &mut self.liens,
            reaction: &self.reaction,
            adieu: &self.adieu,
            clos: &mut self.clos,
        };
        let e = &mut e;
        let lien = e.liens.get(n(m, "n") as usize).copied().unwrap_or(0);
        let canal = if texte(m, "x") == "etat" {
            Canal::Etat
        } else {
            Canal::Fiable
        };
        let mut ouverture = Ok(());
        let mut reponse = "";
        let resultat = match texte(m, "o").as_str() {
            "temps" => {
                r.maintenant = n(m, "t");
                r.echeances(e)
            }
            "wsOuverte" => {
                ouverture = r.socket_ouverte();
                if ouverture.is_ok() {
                    reponse = "ouvert";
                }
                Ok(())
            }
            "wsErreur" => {
                ouverture = r.socket_en_erreur();
                Ok(())
            }
            "wsFermee" => r.socket_fermee(e).map(|o| ouverture = o),
            "wsTexte" => r.texte(m.champ("x").texte().unwrap(), e),
            "wsBinaire" => r.binaire(&octets(&texte(m, "x")), e),
            "wsTampon" => {
                r.octets = n(m, "x");
                Ok(())
            }
            "sdp" => {
                if vrai_ou_objet(m.champ("x")) {
                    r.description_locale(lien, reseau::valeurs::copier(m.champ("x")));
                }
                Ok(())
            }
            "ice" => {
                if vrai_ou_objet(m.champ("x")) {
                    r.candidat_local(lien, reseau::valeurs::copier(m.champ("x")));
                }
                Ok(())
            }
            "canalEntrant" => {
                r.canal_entrant(lien, canal);
                Ok(())
            }
            "canalOuvert" => r.canal_ouvert(lien, canal, e),
            "canalFerme" => r.canal_ferme(lien, canal, e),
            "canalTexte" => r.message_direct(lien, m.champ("x").texte().unwrap(), e),
            "canalEtat" => r.etat_direct(lien, &octets(&texte(m, "x")), e),
            "canalTampon" => {
                r.tampon_direct(lien, n(m, "x"));
                Ok(())
            }
            "connexion" => {
                let etat = match texte(m, "x").as_str() {
                    "connected" => EtatDirect::Connecte,
                    "disconnected" => EtatDirect::Coupe,
                    "failed" => EtatDirect::Echoue,
                    "closed" => EtatDirect::Ferme,
                    _ => EtatDirect::Autre,
                };
                r.connexion(lien, etat, e)
            }
            "profil" => {
                let nom = m.champ("nom").texte().unwrap().clone();
                r.profil(nom, rang(m, "joueurs"));
                Ok(())
            }
            "envoyer" => {
                r.envoyer(m.champ("x"), m.champ("a").nombre());
                Ok(())
            }
            "envoyerEtat" => {
                r.envoyer_etat(&octets(&texte(m, "x")));
                Ok(())
            }
            "quitter" => r.fermer(e),
            autre => panic!("opération {autre}"),
        };
        e.sorties(r);
        if resultat.is_err() {
            e.journal.dire("exception");
        }
        match ouverture {
            Err(Echec::Annulee) => e.journal.dire("echec connexion annulée"),
            Err(Echec::Injoignable) => e.journal.dire("echec salon injoignable"),
            Err(Echec::Fermee) => e.journal.dire("echec connexion fermée"),
            Ok(()) if !reponse.is_empty() => e.journal.dire(reponse),
            Ok(()) => {}
        }
    }
}
fn vrai_ou_objet(v: &Valeur) -> bool {
    matches!(v, Valeur::Objet(_)) || vrai(v)
}

struct Banc {
    revision: String,
    salon: Salon,
    course: Option<Course<'static>>,
    contextes: Vec<Option<Contexte>>,
    direct: Option<Direct>,
    journal: Journal,
}
impl Banc {
    fn neuf(&mut self) {
        self.salon = Salon::creer(&self.revision);
        self.journal.vus.clear();
        self.course = None;
        self.contextes.clear();
        self.direct = None;
    }
    fn vue(&mut self, v: Option<Vue>) {
        let Some(v) = v else {
            return self.journal.dire("vue -");
        };
        let a = [bit(true), bit(v.synchronise), bits(v.rtt)].join(" ");
        let b = [v.hote, v.connecte, v.confirmation, v.pret].map(bit);
        let c = [
            v.machines as f64,
            v.joueurs as f64,
            v.pilotes,
            v.prets as f64,
        ];
        let d = [v.erreur, v.course, v.depart].map(bit).join(" ");
        let e = [
            v.circuit,
            v.tours,
            v.difficulte,
            v.pluie,
            v.saison as f64,
            v.vent as f64,
            v.moment as f64,
        ];
        self.journal.dire(format!(
            "vue {a} {} {} {} {} {d} {}",
            b.join(" "),
            cite(&v.code),
            tous(c),
            cite(&v.message),
            tous(e)
        ));
    }
    fn appliquer(&mut self, m: &Valeur) -> Result<(), Exception> {
        let nom = texte(m, "o");
        self.journal.dire(format!("# {nom}"));
        let j = &mut self.journal;
        if let Some(d) = &mut self.direct
            && !["neuf", "reseau"].contains(&nom.as_str())
        {
            std::mem::swap(&mut d.journal, j);
            d.appliquer(m);
            std::mem::swap(&mut d.journal, j);
            return Ok(());
        }
        let s = &mut self.salon;
        let course = self.course.as_mut();
        match nom.as_str() {
            "neuf" => self.neuf(),
            "ouvrir" => s.ouvrir(
                &texte(m, "nom"),
                &texte(m, "code"),
                rang(m, "joueurs"),
                pneus_choisis(m),
                course,
            ),
            "fermer" => s.fermer(course),
            "annoncer" => s.annoncer(&annonce(m)),
            "pret" => s.pret(pneus_choisis(m)),
            "dater" => s.dater(n(m, "t")),
            "texte" => s.entree_texte(m.champ("x").texte().unwrap(), course)?,
            "binaire" => s.entree_binaire(&octets(&texte(m, "x")), course)?,
            "actualiser" => {
                let ouvert = vrai(m.champ("ouvert"));
                let vue = s.actualiser(n(m, "t"), ouvert, n(m, "attente"), n(m, "date"), course)?;
                self.vue(vue);
            }
            "sorties" => {
                for t in s.sorties() {
                    j.trame(&t);
                }
            }
            "course" => self.course = Some(creer_course(m)),
            "prochain" => match s.prochain() {
                None => j.dire("depart -"),
                Some(d) => j.dire(format!(
                    "depart {} {} {}",
                    json(&d.cfg),
                    tous(d.locaux.iter().map(|i| *i as f64)),
                    ["hote", "invite"][d.role as usize]
                )),
            },
            "meteo" => match s.meteo()? {
                None => j.dire("meteo -"),
                Some(w) => {
                    let a = [
                        w.t,
                        w.tp,
                        w.pluie,
                        w.nuage,
                        w.mouille,
                        w.eclair,
                        w.prochain_eclair,
                        w.vent_x,
                        w.vent_z,
                    ];
                    let c = [
                        w.neige_sol,
                        w.pluie_fixe,
                        w.furie,
                        w.vent,
                        w.vent_choisi,
                        w.cap_vent,
                        w.grele,
                    ];
                    j.dire(format!(
                        "meteo {} {} {} {} {} {}",
                        w.phase.id(),
                        tous(a),
                        bit(w.fixe),
                        [w.reel, w.neige, w.giboulees].map(bit).join(" "),
                        w.precipitations_neige.map_or("-".into(), bit),
                        c.map(option).join(" ")
                    ));
                }
            },
            "adresse" => j.dire(format!("adresse {} s,d,v,psi,beta,omega,y,tangage,roulis,regime,volant,rapport,gaz,frein,braquage", reseau::ADRESSE)),
            "deballer" => {
                let p = deballer(&octets(&texte(m, "x")));
                j.dire(format!("paquet {}", paquet(p.as_ref())));
            }
            "prolonger" => {
                let mouvement: Option<Mouvement> =
                    m.champ("mouv").liste().map(|_| tableau(m.champ("mouv")));
                let (c, p) = prolonger(
                    &tableau::<15>(m.champ("cin")).into(),
                    mouvement.as_ref(),
                    n(m, "dt"),
                    &CIRCUITS[rang(m, "circuit")] as &dyn Piste,
                );
                let p = p.map_or("-".into(), tous);
                j.dire(format!("prolonge {} {p}", tous(c.valeurs())));
            }
            "ctxCreer" => {
                let i = rang(m, "n");
                if self.contextes.len() <= i {
                    self.contextes.resize_with(i + 1, || None);
                }
                let humains: Vec<f64> = liste(m.champ("humains"))
                    .iter()
                    .map(|x| x.nombre().unwrap_or(f64::NAN))
                    .collect();
                self.contextes[i] = Contexte::creer(
                    &m.champ("seance").texte().cloned().unwrap_or_default(),
                    n(m, "machine"),
                    &humains,
                    rang(m, "nombre"),
                );
            }
            "ctxReprendre" => {
                if let Some(Some(c)) = self.contextes.get_mut(rang(m, "n")) {
                    let ids = c.reprendre(n(m, "machine"));
                    j.dire(format!("repris {}", tous(ids.iter().map(|i| *i as f64))));
                }
            }
            "reseau" => {
                let code = m.champ("code").texte();
                let nom = m.champ("nom").texte().unwrap().clone();
                let webrtc = vrai(m.champ("webrtc"));
                let mut r = Reseau::creer(nom, rang(m, "joueurs"), code, webrtc);
                r.maintenant = n(m, "t");
                self.direct = Some(Direct {
                    r,
                    journal: Journal::default(),
                    reaction: texte(m, "reaction"),
                    adieu: texte(m, "adieu"),
                    liens: Vec::new(),
                    clos: false,
                });
            }
            autre => {
                let Some(co) = course else { return Ok(()) };
                en_course(autre, m, s, co, &mut self.contextes, j)?;
            }
        }
        Ok(())
    }
    fn relever(&mut self) {
        let j = &mut self.journal;
        if let Some(c) = &self.course {
            j.course(c);
        }
        if self.direct.is_none() {
            j.reseau(self.salon.reseau());
        }
        let session = self.salon.session();
        if self.direct.is_none() {
            j.contexte("pneus", session.map(|s| &s.pneus));
        }
        let visibles = session.map_or("-".into(), |s| {
            let v = s.visibles.iter().map(|t| tous(t.iter().flat_map(roue)));
            v.collect::<Vec<_>>().join(" | ")
        });
        if self.direct.is_none() {
            j.suivre("visibles", visibles);
        }
        for (i, c) in self.contextes.iter().enumerate() {
            j.contexte(&format!("contexte {i}"), c.as_ref());
        }
        if let Some(d) = &self.direct {
            j.reseau(Some(&d.r));
        }
    }
}
fn annonce(m: &Valeur) -> Annonce {
    Annonce {
        circuit: entier(m, "i"),
        tours: entier(m, "tours"),
        difficulte: entier(m, "difficulte"),
        eau: n(m, "eau"),
        saison: entier(m, "saison"),
        vent: entier(m, "vent"),
        moment: entier(m, "moment"),
    }
}
fn faits(m: &Valeur) -> Vec<Fait> {
    liste(m.champ("faits"))
        .iter()
        .map(|f| {
            let t = liste(f);
            let id = nombre(&t[1]).unwrap() as usize;
            if t[0].texte().is_some_and(|t| t.vaut("arrivee")) {
                Fait::Arrivee(id)
            } else {
                Fait::Repare(id)
            }
        })
        .collect()
}
fn temps(m: &Valeur, co: &mut Course) {
    co.horloge = n(m, "h");
    co.temps = n(m, "temps");
    co.termine = vrai(m.champ("termine"));
    co.pas = n(m, "pas");
}
fn en_course(
    nom: &str,
    m: &Valeur,
    s: &mut Salon,
    co: &mut Course,
    contextes: &mut [Option<Contexte>],
    j: &mut Journal,
) -> Result<(), Exception> {
    let id = n(m, "id") as usize;
    match nom {
        "voiture" => poser(&mut co.voitures[id], m.champ("v")),
        "temps" => temps(m, co),
        "commencer" => {
            if s.prochain().is_some() {
                s.commencer(co)?;
            } else {
                j.dire("rien");
            }
        }
        "apres" => s.apres_pas(&faits(m), co),
        "distant" => s.distant(co, id, n(m, "dt")),
        "admettre" => {
            let ok = s.admettre_stand(co, id);
            j.dire(format!("admis {}", bit(ok)));
        }
        "retard" => {
            let pas = s.retard(co).unwrap_or(0);
            j.dire(format!("retard {pas}"));
        }
        "lisser" => s.lisser_pneus(co, n(m, "dt")),
        "emballer" => {
            let ids = liste(m.champ("ids")).iter().filter_map(Valeur::nombre);
            let v = ids.map(|i| (i as usize, &co.voitures[i as usize].etat));
            j.dire(format!("B {}", hex(&emballer(n(m, "t"), v))));
        }
        "ctxEncoder" => {
            let genre = if texte(m, "genre") == "pneus-service" {
                Genre::Service
            } else {
                Genre::Etat
            };
            let p = contextes[rang(m, "n")]
                .as_mut()
                .and_then(|c| c.encoder(&co.voitures, genre));
            let t = p.map_or("-".into(), |mut p| {
                p.joindre("moteurs", stands::moteurs(&p.ids, &co.voitures));
                p.joindre("box", stands::box_(&p.ids, co));
                json(&p.en_valeur())
            });
            j.dire(format!("message {t}"));
        }
        "ctxRecevoir" => {
            if let Some(c) = &mut contextes[rang(m, "n")] {
                let x = lire(m.champ("x").texte().unwrap().unites()).unwrap();
                let ids = c.recevoir(&x, n(m, "de"), &mut co.voitures);
                if !ids.is_empty() {
                    stands::lire(&x, co, &ids);
                }
                j.dire(format!("acceptes {}", tous(ids.iter().map(|i| *i as f64))));
            }
        }
        "avancer" => stands::avancer(co.horloge, &mut co.voitures[id].etat),
        "reprendre" => stands::reprendre(co.horloge, co.temps, &mut co.voitures[id]),
        autre => panic!("opération {autre}"),
    }
    Ok(())
}

/// Clients natifs : la même suite d'opérations, vue par la liaison de l'application.
struct Client {
    revision: String,
    plateforme: Plateforme,
    l: LiaisonSalon,
    course: Option<Course<'static>>,
    journal: Journal,
    /// Dernière connexion ouverte : les signaux du numéro 0 la visent.
    derniere: u32,
}
impl Client {
    fn appliquer(&mut self, m: &Valeur) -> Result<(), Exception> {
        let nom = texte(m, "o");
        self.journal.dire(format!("# {nom}"));
        let (l, course) = (&mut self.l, self.course.as_mut());
        match nom.as_str() {
            "neuf" => {
                *l = LiaisonSalon::creer(self.plateforme, &self.revision);
                self.course = None;
                self.derniere = 0;
                self.journal.vus.clear();
            }
            "ouvrir" => {
                l.pneus_depart = pneus_choisis(m);
                l.ouvrir(
                    &texte(m, "nom"),
                    &texte(m, "code"),
                    rang(m, "joueurs"),
                    course,
                );
            }
            "fermer" => l.fermer(course),
            "annoncer" => l.annoncer(&annonce(m)),
            "pret" => {
                l.pneus_depart = pneus_choisis(m);
                l.pret();
            }
            "signal" => {
                let x = texte(m, "x");
                let o = octets(if texte(m, "g") == "binaire" { &x } else { "" });
                let signal = match texte(m, "g").as_str() {
                    "ouverte" => Signal::Ouverte,
                    "texte" => Signal::Texte(&x),
                    "binaire" => Signal::Binaire(&o),
                    "emise" => Signal::Emise,
                    _ => Signal::Perdue,
                };
                let fois = n(m, "fois").max(1.) as usize;
                let numero = match rang(m, "n") {
                    0 => self.derniere,
                    n => n as u32,
                };
                for _ in 0..fois {
                    l.signaler(numero, signal);
                }
            }
            "actualiser" => {
                let change = l.actualiser(n(m, "t"), n(m, "date"), course)?;
                self.journal.dire(format!("change {}", bit(change)));
            }
            "course" => self.course = Some(creer_course(m)),
            "en_piste" => l.en_piste(),
            autre => {
                let Some(co) = course else { return Ok(()) };
                if autre == "pas" {
                    let pas = l.pas(co);
                    self.journal.dire(format!("pas {pas}"));
                } else {
                    en_course(autre, m, &mut l.salon, co, &mut [], &mut self.journal)?;
                }
            }
        }
        Ok(())
    }
    fn relever(&mut self) {
        for o in self.l.ordres() {
            match o {
                hote::Ordre::Ouvrir(n) => {
                    self.derniere = n;
                    self.journal.dire(format!("ouvrir {n}"));
                }
                hote::Ordre::Fermer(n) => self.journal.dire(format!("fermer {n}")),
                hote::Ordre::Envoyer(n, t) => {
                    self.journal.dire(format!("vers {n}"));
                    self.journal.trame(&t);
                }
            }
        }
        if let Some(c) = &self.course {
            self.journal.course(c);
        }
        let t = etat(&self.l.etat);
        self.journal.suivre("etat", t);
    }
}
fn etat(e: &EtatSalon) -> String {
    let a = [
        e.ouvert,
        e.hote,
        e.connecte,
        e.confirmation,
        e.pret,
        e.depart,
        e.course,
        e.synchronise,
    ];
    let b = [
        e.rtt,
        e.reconnexion,
        e.pilotes,
        e.machines,
        e.prets,
        e.joueurs,
        e.circuit,
        e.tours,
        e.difficulte,
        e.saison,
        e.vent,
        e.moment,
    ];
    format!(
        "{} {} {:08x} [{}] [{}]",
        a.map(bit).join(" "),
        b.map(|x| x.to_string()).join(" "),
        e.pluie.to_bits(),
        e.code,
        e.message
    )
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let [mode, revision, operations, sortie] = &args[..] else {
        panic!("usage : salon reseau|mac|windows REVISION OPERATIONS SORTIE");
    };
    let operations = std::fs::read_to_string(operations).unwrap();
    let mut fichier = std::io::BufWriter::new(std::fs::File::create(sortie).unwrap());
    let revision = revision.clone();
    let operations = operations
        .split('\n')
        .filter(|l| !l.is_empty())
        .map(|l| lire(Texte::from(l).unites()).expect("opération"));
    let mut ecrire = |j: &mut Journal| {
        fichier.write_all(j.texte.as_bytes()).unwrap();
        j.texte.clear();
    };
    if mode == "reseau" {
        let mut b = Banc {
            salon: Salon::creer(&revision),
            revision,
            course: None,
            contextes: Vec::new(),
            direct: None,
            journal: Journal::default(),
        };
        for m in operations {
            if b.appliquer(&m).is_err() {
                b.journal.dire("exception");
            }
            b.relever();
            ecrire(&mut b.journal);
        }
    } else {
        let plateforme = if mode == "mac" {
            Plateforme::Mac
        } else {
            Plateforme::Windows
        };
        let mut c = Client {
            l: LiaisonSalon::creer(plateforme, &revision),
            revision,
            plateforme,
            course: None,
            journal: Journal::default(),
            derniere: 0,
        };
        for m in operations {
            if c.appliquer(&m).is_err() {
                c.journal.dire("exception");
            }
            c.relever();
            ecrire(&mut c.journal);
        }
    }
}
