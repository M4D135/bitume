//! Fenêtres du client natif : axe à dessiner, profil de conduite et bornes, préparés d'avance sur un fil de fond.
use super::calcul::texte;
use super::fenetre::{CircuitFenetre, Fenetre, Options, en_fenetre};
use super::seance::{REPRISE_DECOR, biome_a};
use super::{Biome, PAS_CHECKPOINT, Route};
use crate::circuit::{Erreur, Maths, Parcours, PointTrace, Stands};
use std::{cell::RefCell, fmt::Write, rc::Rc, sync::mpsc, thread};

/// Route gardée au-delà de la fenêtre pour l'alerte d'autonomie (m).
const PREVISION_STATIONS: f64 = 8000.;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct TronconLivre {
    pub biome: Biome,
    pub theme: &'static str,
    pub debut: f64,
    pub fin: f64,
}
/// Ce que le générateur rend pour une fenêtre. Aucune valeur n'est partagée avec lui.
#[derive(Clone, Debug)]
pub struct Livraison {
    /// Circuit de conduite, pour une simulation en Rust. Ses limites suivent déjà toutes les stations prévues.
    pub circuit: CircuitFenetre,
    /// Axe recentré : x, y, z, demi-largeur, droite (x, y, z), abscisse, ligne et vitesse visées.
    pub points: Vec<[f32; 10]>,
    pub troncons: Vec<TronconLivre>,
    /// Stations qui commencent dans la fenêtre.
    pub stations: Vec<Stands>,
    /// Les mêmes et celles des 8 000 m suivants, pour l'alerte d'autonomie.
    pub prevues: Vec<Stands>,
    /// Profil de conduite en JSON, sauf ses colonnes : celui que lit encore la simulation JavaScript.
    pub description: String,
    /// Les [`COLONNES`] bout à bout.
    pub colonnes: Vec<f64>,
    pub origine: f64,
    pub longueur: f64,
    /// Abscisse où la fenêtre suivante prend le relais.
    pub bascule: f64,
    pub checkpoint: f64,
}
pub const COLONNES: [&str; 15] = [
    "abscissesSource",
    "x",
    "y",
    "z",
    "largeurG",
    "largeurD",
    "devers",
    "limiteG",
    "limiteD",
    "cap",
    "courbure",
    "pente",
    "vibreur",
    "ligne",
    "vitesse",
];

pub struct Generateur {
    fenetre: Fenetre,
}
impl Generateur {
    /// Première fenêtre d'une graine, depuis l'origine.
    pub fn creer(graine: u32, maths: Maths) -> Result<(Self, Livraison), Erreur> {
        Self::avec(Route::nouvelle(graine, maths))
    }
    /// Première fenêtre d'une route déjà réglée.
    pub fn avec(route: Route) -> Result<(Self, Livraison), Erreur> {
        let mut generateur = Self {
            fenetre: Fenetre::creer(route, Options::default())?,
        };
        let livraison = generateur.livrer();
        Ok((generateur, livraison))
    }
    /// Fenêtre qui prend le relais à 1 500 m du bout de la précédente. Le dernier joueur réel, et non le point visé,
    /// protège l'arrière.
    pub fn suivante(&mut self) -> Result<Livraison, Erreur> {
        let f = &mut self.fenetre;
        let bout = f.bornes.s_origine + f.c.borrow().parcours.longueur;
        let bascule = bout - REPRISE_DECOR;
        let plan = f.planifier(&[bascule + 600.], Some(bascule));
        if !plan.change {
            return Err(Erreur("Fenêtre sans prolongement".into()));
        }
        let futur = plan.bornes.construire(&mut f.route)?;
        f.appliquer_prepare(Rc::new(RefCell::new(futur)));
        Ok(self.livrer())
    }

    fn livrer(&mut self) -> Livraison {
        let route = &mut self.fenetre.route;
        let c = &mut *self.fenetre.c.borrow_mut();
        let points = axe(route, c);
        let troncons = (c.troncons.iter())
            .map(|t| {
                let milieu = (t.debut + t.fin) * 0.5;
                let (biome, theme) = biome_a(route, c.k0, c.k1, c.s_origine, milieu);
                TronconLivre {
                    biome,
                    theme,
                    debut: t.debut,
                    fin: t.fin,
                }
            })
            .collect();
        // Chaque accès écarte les limites du circuit : tous ceux de la fenêtre s'y inscrivent.
        let longueur = c.parcours.longueur;
        let bout = c.s_origine + longueur + PREVISION_STATIONS;
        let mut prevues = Vec::new();
        for st in route.stations_entre(c.s_origine, bout) {
            c.parcours.stands = Some(en_fenetre(&st, c.s_origine));
            c.parcours.preparer_stands();
            prevues.extend(c.parcours.stands.take());
        }
        Livraison {
            points,
            troncons,
            description: decrire(c, &prevues),
            stations: (prevues.iter().copied())
                .filter(|s| s.debut < longueur)
                .collect(),
            prevues,
            circuit: c.clone(),
            colonnes: colonnes(&c.parcours),
            origine: c.s_origine,
            longueur,
            bascule: longueur - REPRISE_DECOR,
            checkpoint: PAS_CHECKPOINT,
        }
    }
}

/// Axe du dessin. Aux deux bouts, la tangente lit le voisin réel : elle reste centrée sur la route continue, alors que
/// le profil de conduite garde celle d'une route ouverte.
fn axe(route: &mut Route, c: &CircuitFenetre) -> Vec<[f32; 10]> {
    let (m, p) = (route.maths, &c.parcours);
    let n = p.n;
    let mut raccord = p.clone();
    let mut tangente = |i: usize, a: [f64; 3], b: [f64; 3]| {
        raccord.cap.ecrire(i, m.atan2(b[2] - a[2], b[0] - a[0]));
        raccord.pente.ecrire(i, (b[1] - a[1]) / (2. * p.pas));
    };
    let xyz = |i: usize| [p.x[i], p.y[i], p.z[i]];
    let place = |q: &PointTrace| [q.x, q.y, q.z];
    // Une jonction appartient au tronçon précédent, largeurs comprises.
    let precedent = c.k0.checked_sub(1).map(|k| route.sommets(k));
    if let Some([.., avant, _]) = precedent.as_deref() {
        tangente(0, place(avant), xyz(1));
    }
    tangente(n - 1, xyz(n - 2), place(&route.sommets(c.k1)[1]));
    let jonction = precedent.as_deref().and_then(<[_]>::last);
    (0..n)
        .map(|i| {
            let s = i as f64 * p.pas;
            let droite = raccord.repere(s).r;
            let [g, d] = match jonction.filter(|_| i == 0) {
                Some(q) => [q.largeur_g, q.largeur_d],
                None => [p.largeur_a(s, -1.), p.largeur_a(s, 1.)],
            };
            let [x, y, z] = p.point(s, (d - g) * 0.5, 0.);
            let devers = p.devers[i];
            // À dévers nul la transversale est horizontale, sans résidu d'orthogonalisation.
            let montee = if devers == 0. { 0. } else { droite[1] };
            let demi = (g + d) * 0.5 / m.cos(devers);
            [
                x,
                y,
                z,
                demi,
                droite[0],
                montee,
                droite[2],
                s,
                p.ligne[i],
                p.vitesse[i],
            ]
            .map(|v| v as f32)
        })
        .collect()
}

fn colonnes(p: &Parcours) -> Vec<f64> {
    let vibreur: Vec<f64> = p.vibreur.iter().map(|&v| f64::from(v)).collect();
    [
        &p.abscisses_source[..],
        &p.x,
        &p.y,
        &p.z,
        &p.largeur_g,
        &p.largeur_d,
        &p.devers,
        &p.limite_g,
        &p.limite_d,
        &p.cap,
        &p.courbure,
        &p.pente,
        &vibreur,
        &p.ligne,
        &p.vitesse,
    ]
    .concat()
}

/// Objet JSON écrit à la manière de `JSON.stringify` : ordre des champs et texte des nombres.
#[derive(Default)]
struct Objet(String);
impl Objet {
    fn brut(mut self, nom: &str, valeur: &str) -> Self {
        let virgule = if self.0.is_empty() { "" } else { "," };
        // Écrire dans une String n'échoue pas.
        let _ = write!(self.0, "{virgule}\"{nom}\":{valeur}");
        self
    }
    /// Les textes de la route n'ont rien à échapper.
    fn texte(self, nom: &str, valeur: &str) -> Self {
        self.brut(nom, &format!("\"{valeur}\""))
    }
    fn nombre(self, nom: &str, valeur: f64) -> Self {
        self.brut(nom, &nombre(valeur))
    }
    fn nombres<const N: usize>(self, champs: [(&str, f64); N]) -> Self {
        champs
            .into_iter()
            .fold(self, |o, (nom, v)| o.nombre(nom, v))
    }
    fn fin(self) -> String {
        format!("{{{}}}", self.0)
    }
}
fn nombre(v: f64) -> String {
    if v.is_finite() {
        texte(v)
    } else {
        "null".into()
    }
}
fn liste<T>(t: &[T], f: impl Fn(&T) -> String) -> String {
    format!("[{}]", t.iter().map(f).collect::<Vec<_>>().join(","))
}

fn decrire(c: &CircuitFenetre, stations: &[Stands]) -> String {
    let p = &c.parcours;
    let sauts = liste(&p.sauts, |z| {
        Objet::default()
            .nombres([
                ("debut", z.debut),
                ("sommet", z.sommet),
                ("fin", z.fin),
                ("hauteur", z.hauteur),
                ("vitesse", z.vitesse),
            ])
            .fin()
    });
    let troncons = liste(&c.troncons, |t| {
        Objet::default()
            .texte("theme", t.theme)
            .texte("biome", t.biome.id())
            .nombres([("debut", t.debut), ("fin", t.fin)])
            .fin()
    });
    let portiques = liste(&c.portiques, |q| {
        Objet::default()
            .nombres([("s", q.s), ("sAbs", q.s_abs), ("numero", q.numero)])
            .fin()
    });
    let fenetre = Objet::default()
        .nombres([
            ("k0", f64::from(c.k0)),
            ("k1", f64::from(c.k1)),
            ("sOrigine", c.s_origine),
        ])
        .fin();
    let stations = liste(stations, |s| {
        Objet::default()
            .nombres([
                ("debut", s.debut),
                ("fin", s.fin),
                ("garage0", s.garage0),
                ("garage1", s.garage1),
                ("cote", s.cote),
                ("vitesse", s.vitesse),
                ("d", s.d),
                ("demi", s.demi),
                ("dMur", s.d_mur),
                ("mur0", s.mur0),
                ("mur1", s.mur1),
                ("sBox", s.s_box),
                ("dBox", s.d_box),
                ("demiBox", s.demi_box),
                ("dFond", s.d_fond),
            ])
            .fin()
    });
    let soleil = match c.soleil {
        Some(d) => liste(&d, |v| nombre(*v)),
        None => "null".into(),
    };
    let infos = Objet::default()
        .texte("type", "trace-explicite")
        .brut("formatTrace", "1")
        .texte("unite", "m")
        .brut("pretPourCourse", "true")
        .texte("nom", &p.nom)
        .nombres([
            ("longueur", p.longueur),
            ("pas", p.pas),
            ("n", p.n as f64),
            ("depart", p.depart),
        ])
        .brut("ouvert", "true")
        .texte("topologie", "ouvert")
        .nombre("arrivee", p.arrivee)
        .brut(
            "zoneDeceleration",
            &liste(&[p.arrivee, p.longueur], |v| nombre(*v)),
        )
        .nombre("largeur", p.largeur)
        .brut("sauts", &sauts)
        .nombre("graine", p.graine.map_or(f64::NAN, f64::from))
        .texte("theme", &p.theme)
        .brut("soleil", &soleil)
        .brut("tronconsThemes", &troncons)
        .brut("checkpointsSansFin", &portiques)
        .brut("sansFinFenetre", &fenetre)
        .brut("stationsMetal", &stations)
        .fin();
    Objet::default()
        .brut("infos", &infos)
        .brut("noms", &liste(&COLONNES, |nom| format!("\"{nom}\"")))
        .fin()
}

/// Générateur sur un fil de fond, une fenêtre d'avance. Abandonné, il s'arrête après le calcul en cours.
pub struct Preparation {
    demandes: mpsc::Sender<()>,
    livraisons: mpsc::Receiver<Result<Livraison, Erreur>>,
    prete: Option<Result<Livraison, Erreur>>,
}
impl Preparation {
    /// Rend la première fenêtre et met la suivante en préparation.
    pub fn demarrer(graine: u32, maths: Maths) -> Result<(Self, Livraison), Erreur> {
        let (demandes, ordres) = mpsc::channel();
        let (sortie, livraisons) = mpsc::channel();
        let travail = move || {
            let (mut generateur, premiere) = match Generateur::creer(graine, maths) {
                Ok(v) => v,
                Err(e) => {
                    let _ = sortie.send(Err(e));
                    return;
                }
            };
            if sortie.send(Ok(premiere)).is_err() {
                return;
            }
            while ordres.recv().is_ok() {
                if sortie.send(generateur.suivante()).is_err() {
                    return;
                }
            }
        };
        thread::Builder::new()
            .name("route sans fin".into())
            .spawn(travail)
            .map_err(|e| Erreur(e.to_string()))?;
        let preparation = Self {
            demandes,
            livraisons,
            prete: None,
        };
        let premiere = preparation.recevoir()?;
        preparation.demander();
        Ok((preparation, premiere))
    }
    fn demander(&self) {
        // Un fil arrêté se signale à la réception.
        let _ = self.demandes.send(());
    }
    fn recevoir(&self) -> Result<Livraison, Erreur> {
        (self.livraisons.recv())
            .unwrap_or_else(|_| Err(Erreur("Préparation de la route interrompue".into())))
    }
    pub fn prete(&mut self) -> bool {
        if self.prete.is_none() {
            self.prete = self.livraisons.try_recv().ok();
        }
        self.prete.is_some()
    }
    /// Prend la fenêtre suivante, en l'attendant au besoin, et met la prochaine en préparation.
    pub fn suivante(&mut self) -> Result<Livraison, Erreur> {
        let livraison = match self.prete.take() {
            Some(l) => l,
            None => self.recevoir(),
        }?;
        self.demander();
        Ok(livraison)
    }
}
