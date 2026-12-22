//! Conditions de course au départ : réglages du menu, tirage selon la saison ou
//! conditions réelles. L'hôte partage le résultat, les invités ne résolvent
//! rien. Le réseau, l'horloge et le hasard sont fournis par l'appelant.
mod horloge;
mod reponses;
use crate::meteo::Meteo;
use crate::meteo::math::borner;
pub use horloge::{Date, Fuseaux, HeureCivile, Horloge, Journee, part_jour, saison_reelle};
use horloge::{Heures, JOUR, horloge_solaire, jour_proche};
pub use reponses::{Actuel, Coordonnee, Localisation, Prevision, Quotidien, Traduction, meteo_wmo};
use reponses::{Lieu, localiser};

/// Choix d'un menu, enregistrés et échangés sous leur identifiant.
macro_rules! choix {
    ($($(#[$doc:meta])* $nom:ident { $($cas:ident = $id:literal),+ $(,)? })+) => { $(
        $(#[$doc])*
        #[derive(Clone, Copy, Debug, PartialEq, Eq)]
        pub enum $nom { $($cas),+ }
        impl $nom {
            pub const TOUS: &'static [Self] = &[$(Self::$cas),+];
            pub fn id(self) -> &'static str {
                match self { $(Self::$cas => $id),+ }
            }
            pub fn depuis(id: &str) -> Option<Self> {
                Self::TOUS.iter().copied().find(|c| c.id() == id)
            }
        }
    )+ };
}
choix! {
    Mode { Manuel = "manuel", Aleatoire = "aleatoire", Reel = "reel" }
    Saison { Printemps = "printemps", Ete = "ete", Automne = "automne", Hiver = "hiver" }
    Moment { Jour = "jour", Crepuscule = "crepuscule", Nuit = "nuit", Cycle = "cycle" }
    TypeMeteo { Soleil = "soleil", Pluie = "pluie", Variable = "variable" }
    ForcePluie {
        Fine = "fine",
        Moderee = "moderee",
        Forte = "forte",
        TresForte = "tres_forte",
        Deluge = "deluge",
    }
    ForceVent {
        Naturel = "naturel",
        Calme = "calme",
        Brise = "brise",
        Fort = "fort",
        Tempete = "tempete",
    }
    /// Provenance du résultat.
    Statut { Ok = "ok", Cache = "cache", Repli = "repli" }
}
impl Mode {
    pub fn normaliser(id: &str) -> Self {
        Self::depuis(id).unwrap_or(Self::Manuel)
    }
}
impl Saison {
    /// Temps possibles d'une course tirée ; les répétitions pondèrent.
    pub fn climats(self) -> &'static [TypeMeteo] {
        use TypeMeteo::*;
        match self {
            Self::Printemps => &[Variable, Variable, Pluie, Soleil],
            Self::Ete => &[Pluie, Pluie, Pluie, Variable, Soleil],
            Self::Automne | Self::Hiver => &[Pluie, Pluie, Pluie, Variable],
        }
    }
}
impl ForcePluie {
    pub fn normaliser(id: &str) -> Self {
        Self::depuis(id).unwrap_or(Self::Forte)
    }
    pub fn pluie(self) -> f64 {
        [0.2, 0.45, 0.75, 1., 1.][self as usize]
    }
    /// Rafales du déluge.
    pub fn furie(self) -> f64 {
        if self == Self::Deluge { 1. } else { 0. }
    }
    /// Grêle qui accompagne une pluie d'été.
    pub fn grele(self) -> f64 {
        [0.3, 0.45, 0.6, 0.85, 1.][self as usize]
    }
}
impl ForceVent {
    pub fn normaliser(id: &str) -> Self {
        Self::depuis(id).unwrap_or(Self::Naturel)
    }
    /// Vitesse moyenne en m/s ; `None` suit la saison et le temps.
    pub fn vitesse(self) -> Option<f64> {
        [None, Some(0.4), Some(5.), Some(13.), Some(23.)][self as usize]
    }
}

/// Grêle et vent d'un climat, avec les conditions qui l'ont produit.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Climat {
    pub grele: f64,
    pub vent: f64,
    pub meteo: Option<TypeMeteo>,
    pub saison: Saison,
}
/// Une saison inconnue vaut l'été, une force de pluie inconnue vaut 0,6.
pub fn climat_de(
    saison: Option<Saison>,
    meteo: Option<TypeMeteo>,
    force: Option<ForcePluie>,
) -> Climat {
    let saison = saison.unwrap_or(Saison::Ete);
    Climat {
        grele: if saison == Saison::Ete && meteo == Some(TypeMeteo::Pluie) {
            force.map_or(0.6, ForcePluie::grele)
        } else {
            0.
        },
        vent: match saison {
            Saison::Automne => 0.8,
            Saison::Hiver => 0.35,
            _ => 0.,
        },
        meteo,
        saison,
    }
}
/// Garde le climat résolu par l'hôte tant que son étiquette correspond aux
/// conditions courantes, sinon le recalcule.
pub fn climat_coherent(
    climat: Option<Climat>,
    saison: Option<Saison>,
    meteo: Option<TypeMeteo>,
    force: Option<ForcePluie>,
) -> Climat {
    match climat {
        Some(c) if c.meteo == meteo && Some(c.saison) == saison => c,
        _ => climat_de(saison, meteo, force),
    }
}
/// Au plus un tirage, et seulement en mode aléatoire.
fn choisir<T: Copy + PartialEq>(
    liste: &[T],
    valeur: Option<T>,
    defaut: T,
    mode: Mode,
    hasard: &mut dyn FnMut() -> f64,
) -> T {
    if mode != Mode::Aleatoire {
        return valeur.filter(|v| liste.contains(v)).unwrap_or(defaut);
    }
    let h = hasard();
    let h = if h.is_finite() { borner(h, 0., 1.) } else { 0. };
    let i = (h * liste.len() as f64).floor() as usize;
    liste[i.min(liste.len() - 1)]
}

/// Réglages enregistrés, sous leur forme brute.
#[derive(Clone, Copy, Debug, Default)]
pub struct Reglages<'a> {
    pub saison_mode: &'a str,
    pub saison: &'a str,
    pub moment_mode: &'a str,
    pub moment: &'a str,
    pub meteo_mode: &'a str,
    pub meteo: &'a str,
    pub force_pluie: &'a str,
    pub vent: &'a str,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Echec {
    /// Résolution abandonnée, par le joueur ou par une résolution plus
    /// récente.
    Annule,
    Delai,
    Service,
}
/// Accès de l'hôte aux deux services. Un corps illisible est un
/// `Echec::Service`.
pub trait Reseau {
    /// Change quand l'accès change : les réponses gardées sont alors oubliées.
    fn identite(&self) -> u64;
    /// Délai commun aux requêtes qui suivent, en ms.
    fn limiter(&mut self, delai: f64);
    fn localiser(&mut self, url: &str) -> Result<Localisation, Echec>;
    fn prevoir(&mut self, url: &str) -> Result<Prevision, Echec>;
}
pub struct Options<'a> {
    pub date: Date,
    /// Horloge des caches, en ms.
    pub maintenant: f64,
    pub hasard: &'a mut dyn FnMut() -> f64,
    pub fuseaux: &'a dyn Fuseaux,
    pub reseau: Option<&'a mut dyn Reseau>,
    /// Lieu déjà connu.
    pub localisation: Option<&'a Localisation>,
    pub forcer: bool,
    /// Vrai si l'appelant a renoncé avant le départ.
    pub annule: bool,
    pub delai: Option<f64>,
}

/// D'où vient chaque condition.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Sources {
    pub saison: &'static str,
    pub moment: &'static str,
    pub meteo: &'static str,
}
/// Relevé météo employé.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Releve {
    /// Instant du relevé, en ms.
    pub date: f64,
    pub code: f64,
    pub libelle: &'static str,
    pub temperature: Option<f64>,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Meta {
    pub statut: Statut,
    pub sources: Sources,
    pub lieu: Option<String>,
    pub message: String,
    pub cache: bool,
    /// Requête évitée faute d'avoir attendu trente secondes.
    pub limite: bool,
    pub releve: Option<Releve>,
    pub lever: Option<f64>,
    pub coucher: Option<f64>,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Resolution {
    pub saison_mode: Mode,
    pub moment_mode: Mode,
    pub meteo_mode: Mode,
    pub saison: Saison,
    pub moment: Moment,
    pub meteo: TypeMeteo,
    pub force_pluie: ForcePluie,
    pub vent: ForceVent,
    pub climat: Option<Climat>,
    pub reelle: Option<Meteo>,
    pub horloge: Option<Horloge>,
    pub meta: Meta,
}

const GEO: &str = "https://get.geojs.io/v1/ip/geo.json";
const METEO: &str = "https://api.open-meteo.com/v1/forecast";
/// Durée de vie d'une réponse, puis attente entre deux requêtes, en ms.
const CACHE: f64 = 12. * 60000.;
const DELAI_MIN: f64 = 30000.;

#[derive(Clone, Debug)]
struct Mesure {
    traduction: Traduction,
    releve: f64,
    quotidien: Option<Quotidien>,
    temperature: Option<f64>,
}
/// Résolution des conditions, avec ses réponses gardées en mémoire seulement.
#[derive(Clone, Debug, Default)]
pub struct Conditions {
    geo: Option<(f64, Lieu)>,
    mesure: Option<(f64, [f64; 2], Mesure)>,
    dernier_geo: Option<f64>,
    derniere_meteo: Option<f64>,
    acces: Option<u64>,
    heures: Heures,
}
fn recent(quand: f64, maintenant: f64, duree: f64) -> bool {
    maintenant >= quand && maintenant - quand < duree
}
impl Conditions {
    /// Nuit de 0 à 1 à l'horloge de la course, sans réseau.
    pub fn nuit_reelle(&mut self, f: &dyn Fuseaux, date: Date, h: Option<&Horloge>) -> f64 {
        self.heures.nuit(f, date, h)
    }
    fn mesure_valide(&self, lieu: Option<&Lieu>, maintenant: f64) -> Option<Mesure> {
        let (quand, cle, mesure) = self.mesure.as_ref()?;
        let ici = lieu.is_some_and(|l| [l.latitude, l.longitude] == *cle);
        (ici && recent(*quand, maintenant, CACHE)).then(|| mesure.clone())
    }
    /// Interroge ce qui manque. Le lieu trouvé reste acquis si la météo
    /// échoue ensuite.
    fn interroger(
        &mut self,
        o: &mut Options,
        lieu: &mut Option<Lieu>,
        besoin_meteo: bool,
    ) -> Result<Option<Mesure>, Echec> {
        let maintenant = o.maintenant;
        let delai = o.delai.filter(|d| d.is_finite()).unwrap_or(4000.);
        let reseau = o.reseau.as_deref_mut().ok_or(Echec::Service)?;
        reseau.limiter(borner(delai, 1., 4000.));
        let ici = match lieu {
            Some(l) => l,
            None => {
                self.dernier_geo = Some(maintenant);
                let l = localiser(o.fuseaux, &reseau.localiser(GEO)?).ok_or(Echec::Service)?;
                self.geo = Some((maintenant, l.clone()));
                lieu.insert(l)
            }
        };
        if !besoin_meteo {
            return Ok(None);
        }
        self.derniere_meteo = Some(maintenant);
        // JavaScript écrit « 0 » pour un zéro négatif.
        let (latitude, longitude) = (ici.latitude + 0., ici.longitude + 0.);
        let p = reseau.prevoir(&format!(
            "{METEO}?latitude={latitude}&longitude={longitude}&current=weather_code,cloud_cover,\
             precipitation,wind_speed_10m,wind_direction_10m,temperature_2m&daily=sunrise,sunset\
             &timezone=auto&timeformat=unixtime&forecast_days=2&wind_speed_unit=ms"
        ))?;
        let traduction = meteo_wmo(&p.current).ok_or(Echec::Service)?;
        // Un relevé de plus de trois heures est périmé.
        let releve = p.current.time.unwrap_or(f64::NAN) * 1000.;
        if !releve.is_finite() || (o.date.ms() - releve).abs() > 3. * 3600000. {
            return Err(Echec::Service);
        }
        let mesure = Mesure {
            traduction,
            releve,
            quotidien: p.daily,
            temperature: p.current.temperature_2m.filter(|t| t.is_finite()),
        };
        self.mesure = Some((maintenant, [latitude, longitude], mesure.clone()));
        Ok(Some(mesure))
    }
    /// Résout les conditions de la course. Seul un abandon échoue : sans
    /// réseau, les réglages du menu servent de repli.
    pub fn resoudre(&mut self, r: &Reglages, mut o: Options) -> Result<Resolution, Echec> {
        if o.annule {
            return Err(Echec::Annule);
        }
        let [saison_mode, moment_mode] = [r.saison_mode, r.moment_mode].map(Mode::normaliser);
        let meteo_mode = if r.meteo == "aleatoire" && r.meteo_mode.is_empty() {
            Mode::Aleatoire
        } else {
            Mode::normaliser(r.meteo_mode)
        };
        // Un tirage par champ, dans l'ordre du menu.
        let saison = choisir(
            Saison::TOUS,
            Saison::depuis(r.saison),
            Saison::Ete,
            saison_mode,
            o.hasard,
        );
        let moment = choisir(
            Moment::TOUS,
            Moment::depuis(r.moment),
            Moment::Jour,
            moment_mode,
            o.hasard,
        );
        let meteos = if meteo_mode == Mode::Aleatoire {
            saison.climats()
        } else {
            TypeMeteo::TOUS
        };
        let meteo = choisir(
            meteos,
            TypeMeteo::depuis(r.meteo),
            TypeMeteo::Soleil,
            meteo_mode,
            o.hasard,
        );
        let force_pluie = ForcePluie::normaliser(r.force_pluie);
        let climat = |saison, meteo| climat_de(Some(saison), Some(meteo), Some(force_pluie));
        let mut sortie = Resolution {
            saison_mode,
            moment_mode,
            meteo_mode,
            saison,
            moment,
            meteo,
            force_pluie,
            vent: ForceVent::normaliser(r.vent),
            climat: (meteo_mode == Mode::Aleatoire).then(|| climat(saison, meteo)),
            reelle: None,
            horloge: None,
            meta: Meta {
                statut: Statut::Ok,
                sources: Sources {
                    saison: saison_mode.id(),
                    moment: moment_mode.id(),
                    meteo: meteo_mode.id(),
                },
                lieu: None,
                message: String::new(),
                cache: false,
                limite: false,
                releve: None,
                lever: None,
                coucher: None,
            },
        };
        if ![saison_mode, moment_mode, meteo_mode].contains(&Mode::Reel) {
            return Ok(sortie);
        }
        let maintenant = o.maintenant;
        let acces = o.reseau.as_ref().map(|n| n.identite());
        if acces != self.acces {
            (self.geo, self.mesure) = (None, None);
            (self.dernier_geo, self.derniere_meteo) = (None, None);
            self.acces = acces;
        }
        let mut lieu = o
            .localisation
            .and_then(|l| localiser(o.fuseaux, l))
            .or_else(|| {
                let (quand, lieu) = self.geo.as_ref()?;
                recent(*quand, maintenant, CACHE).then(|| lieu.clone())
            });
        let besoin_meteo = meteo_mode == Mode::Reel;
        let attendre = |t: Option<f64>| t.is_some_and(|t| recent(t, maintenant, DELAI_MIN));
        let (geo_recent, meteo_recente) =
            (attendre(self.dernier_geo), attendre(self.derniere_meteo));
        let mut mesure = None;
        if besoin_meteo && (!o.forcer || meteo_recente) {
            mesure = self.mesure_valide(lieu.as_ref(), maintenant);
            sortie.meta.cache = mesure.is_some();
        }
        let mut erreur = "données absentes";
        if lieu.is_none() || besoin_meteo && mesure.is_none() {
            let limite =
                lieu.is_none() && geo_recent || besoin_meteo && mesure.is_none() && meteo_recente;
            if limite {
                sortie.meta.limite = true;
                erreur = "nouvel essai possible après 30 secondes";
            } else if o.reseau.is_none() {
                erreur = "réseau indisponible";
            } else {
                match self.interroger(&mut o, &mut lieu, besoin_meteo) {
                    Ok(m) => mesure = m.or(mesure),
                    Err(Echec::Annule) => return Err(Echec::Annule),
                    Err(Echec::Delai) => erreur = "délai dépassé",
                    Err(Echec::Service) => erreur = "service indisponible",
                }
            }
        }
        if o.forcer && besoin_meteo && meteo_recente {
            sortie.meta.limite = true;
        }
        let mut messages = Vec::new();
        sortie.meta.lieu = lieu.as_ref().and_then(|l| l.nom.clone());
        if saison_mode == Mode::Reel {
            let (latitude, fuseau) = lieu
                .as_ref()
                .map_or((45., None), |l| (l.latitude, l.fuseau.as_deref()));
            sortie.saison = saison_reelle(o.fuseaux, o.date, latitude, fuseau);
            sortie.meta.sources.saison = if lieu.is_some() {
                "date-locale"
            } else {
                messages.push("Saison selon le calendrier de l’hémisphère nord.".to_owned());
                "calendrier-nord"
            };
            if meteo_mode == Mode::Aleatoire {
                // Second tirage : la météo suit la vraie saison.
                sortie.meteo = choisir(
                    sortie.saison.climats(),
                    None,
                    TypeMeteo::Soleil,
                    Mode::Aleatoire,
                    o.hasard,
                );
                sortie.climat = Some(climat(sortie.saison, sortie.meteo));
            }
        }
        if moment_mode == Mode::Reel {
            let horloge = match &lieu {
                Some(l) => {
                    let mut h = horloge_solaire(o.date, l);
                    if let Some(q) = mesure.as_ref().and_then(|m| m.quotidien.as_ref()) {
                        recaler(&mut h, q, o.date);
                    }
                    h
                }
                None => {
                    messages.push("Heure locale utilisée sans position solaire.".to_owned());
                    Horloge {
                        source: "heure-locale",
                        fuseau: o.fuseaux.nom_local(),
                        ..Horloge::default()
                    }
                }
            };
            sortie.meta.sources.moment = horloge.source;
            let nuit = self.nuit_reelle(o.fuseaux, o.date, Some(&horloge));
            sortie.moment = if nuit < 0.15 {
                Moment::Jour
            } else if nuit > 0.85 {
                Moment::Nuit
            } else {
                Moment::Crepuscule
            };
            if let Some(jour) = jour_proche(o.date.ms(), &horloge) {
                (sortie.meta.lever, sortie.meta.coucher) = (jour.lever, jour.coucher);
            }
            sortie.horloge = Some(horloge);
        }
        if besoin_meteo {
            if let Some(m) = &mesure {
                let t = m.traduction;
                sortie.meteo = t.meteo;
                sortie.reelle = Some(t.reelle);
                sortie.meta.sources.meteo = "open-meteo";
                sortie.meta.releve = Some(Releve {
                    date: m.releve,
                    code: t.code,
                    libelle: t.libelle,
                    temperature: m.temperature,
                });
            } else {
                sortie.meta.sources.meteo = "repli-manuel";
                messages.push(format!(
                    "Météo réelle indisponible ({erreur}) : réglage manuel conservé."
                ));
            }
        }
        sortie.meta.statut = if lieu.is_none() || besoin_meteo && mesure.is_none() {
            Statut::Repli
        } else if sortie.meta.cache {
            Statut::Cache
        } else {
            Statut::Ok
        };
        sortie.meta.message = if !messages.is_empty() {
            messages.join(" ")
        } else if let Some(nom) = &sortie.meta.lieu {
            format!("Conditions locales : {nom}.")
        } else {
            "Conditions réelles disponibles.".to_owned()
        };
        Ok(sortie)
    }
}
/// Remplace les journées calculées par les levers et couchers reçus.
fn recaler(h: &mut Horloge, q: &Quotidien, date: Date) {
    for (i, lever) in q.sunrise.iter().take(3).enumerate() {
        let lever = lever * 1000.;
        let coucher = q.sunset.get(i).map_or(f64::NAN, |c| c * 1000.);
        let valable = lever.is_finite()
            && coucher.is_finite()
            && coucher > lever
            && coucher - lever < JOUR
            && (lever - date.ms()).abs() < 4. * JOUR;
        if !valable {
            continue;
        }
        let midi = (lever + coucher) / 2.;
        let ecart = |j: &Journee| (j.midi - midi).abs();
        let mut proche = 0;
        for k in 1..h.jours.len() {
            if ecart(&h.jours[k]) < ecart(&h.jours[proche]) {
                proche = k;
            }
        }
        if let Some(jour) = h.jours.get_mut(proche) {
            *jour = Journee {
                midi,
                lever: Some(lever),
                coucher: Some(coucher),
                polaire: 0,
            };
            h.source = "open-meteo-et-calcul-solaire";
        }
    }
}
