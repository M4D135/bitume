//! Rejoue en Rust les appels de `controles/chaussee-meteo-entrees.mjs` et écrit
//! le même flux que les modules d'origine.
//! Usage : chaussee_meteo DOSSIER chaussee|meteo|conditions SORTIE
use bitume::chaussee::{
    self, Chaussee, Fenetre, Piste, ProfilSaison, Releve, Route, Surface, Tapis, Trace,
    hauteur_vibreur,
    ruban::{Cadre, Rangee},
};
use bitume::conditions::{
    self as cond, Actuel, Climat, Conditions, Coordonnee, Date, Echec, ForcePluie, ForceVent,
    Fuseaux, HeureCivile, Horloge, Journee, Localisation, Mode, Options, Prevision, Quotidien,
    Reglages, Reseau, Saison, TypeMeteo,
};
use bitume::meteo::{self, Meteo, Mulberry32, Observation, Phase, abri};
use bitume::{CIRCUITS, Circuit};
use std::cell::Cell;
use std::collections::HashMap;

const ABSENT: f64 = -9.87e300;
fn nombres(nom: &str) -> Vec<f64> {
    let octets = std::fs::read(nom).expect("entrées");
    octets
        .chunks_exact(8)
        .map(|b| f64::from_le_bytes(b.try_into().unwrap()))
        .collect()
}
struct Banc {
    e: Vec<f64>,
    p: usize,
    flux: Vec<u8>,
}
impl Banc {
    fn fini(&self) -> bool {
        self.p >= self.e.len()
    }
    fn lire(&mut self) -> f64 {
        self.p += 1;
        self.e[self.p - 1]
    }
    fn rang(&mut self) -> usize {
        self.lire() as usize
    }
    fn vrai(&mut self) -> bool {
        self.lire() != 0.
    }
    fn option(&mut self) -> Option<f64> {
        Some(self.lire()).filter(|x| *x != ABSENT)
    }
    fn ou_nan(&mut self) -> f64 {
        self.option().unwrap_or(f64::NAN)
    }
    fn trois(&mut self) -> [f64; 3] {
        std::array::from_fn(|_| self.lire())
    }
    fn ecrire(&mut self, valeurs: &[f64]) {
        for &x in valeurs {
            let x = if x.is_nan() {
                f64::from_bits(0x7ff8 << 48)
            } else {
                x
            };
            self.flux.extend(x.to_le_bytes());
        }
    }
    fn drapeau(&mut self, x: bool) {
        self.ecrire(&[f64::from(u8::from(x))]);
    }
    fn nulle(&mut self, x: Option<f64>) {
        self.ecrire(&[x.unwrap_or(ABSENT)]);
    }
    fn texte(&mut self, t: Option<&str>) {
        let Some(t) = t else {
            return self.ecrire(&[-1.]);
        };
        let unites: Vec<f64> = t.encode_utf16().map(f64::from).collect();
        self.ecrire(&[unites.len() as f64]);
        self.ecrire(&unites);
    }
}

// ------------------------------------------------------------ chaussée
struct Ouvrage {
    debut: f64,
    fin: f64,
    mur: f64,
    hauteur: f64,
    tunnel: bool,
    axe: Vec<[f64; 5]>,
}
fn ouvrages(dossier: &str) -> Vec<Vec<Ouvrage>> {
    let mut b = Banc {
        e: nombres(&format!("{dossier}/ouvrages.f64")),
        p: 0,
        flux: vec![],
    };
    let mut tous = vec![];
    while !b.fini() {
        tous.push(
            (0..b.rang())
                .map(|_| Ouvrage {
                    debut: b.lire(),
                    fin: b.lire(),
                    mur: b.lire(),
                    hauteur: b.lire(),
                    tunnel: b.vrai(),
                    axe: (0..b.rang() / 5)
                        .map(|_| std::array::from_fn(|_| b.lire()))
                        .collect(),
                })
                .collect(),
        );
    }
    tous
}
/// `couverts.segment` sans marge ; ce module a son propre lot.
fn couvert(c: &Circuit, ouvrages: &[Ouvrage], s: f64) -> bool {
    let l = c.longueur;
    let ramener = |s: f64| ((s % l) + l) % l;
    ouvrages.iter().any(|o| {
        let d = o.fin - o.debut;
        let taille = if d < 0. { ramener(d) } else { d };
        let d = ramener(s - o.debut);
        d > 0. && d < taille
    })
}
struct Glissante<'a, R>(&'a R, Fenetre);
impl<R: Route> Route for Glissante<'_, R> {
    fn trace(&self) -> Trace {
        Trace::SansFin(self.1)
    }
    fn largeur(&self) -> f64 {
        self.0.largeur()
    }
    fn longueur(&self) -> f64 {
        self.0.longueur()
    }
    fn relever(&self, s: f64) -> Releve {
        self.0.relever(s)
    }
    fn vibreur(&self, s: f64, cote: f64) -> bool {
        self.0.vibreur(s, cote)
    }
    fn couvert(&self, s: f64) -> bool {
        self.0.couvert(s)
    }
}
fn temps(b: &mut Banc) -> Option<Meteo> {
    let present = b.vrai();
    let m = Meteo {
        precipitations_neige: b.option().map(|x| x != 0.),
        reel: b.vrai(),
        neige: b.vrai(),
        pluie: b.ou_nan(),
        mouille: b.ou_nan(),
        neige_sol: b.option(),
        ..Meteo::default()
    };
    present.then_some(m)
}
fn surface(b: &mut Banc, q: Surface) {
    b.ecrire(&[q.eau, q.neige]);
    b.drapeau(q.abri);
}
fn banc_chaussee(b: &mut Banc, dossier: &str) {
    let ouvrages = ouvrages(dossier);
    let pistes: Vec<_> = CIRCUITS
        .iter()
        .zip(&ouvrages)
        .map(|(circuit, o)| Piste {
            circuit,
            couvert: move |s| couvert(circuit, o, s),
        })
        .collect();
    let mut k = Chaussee::default();
    while !b.fini() {
        match b.rang() {
            0 => k.nouvelle_seance(),
            1 => {
                let (i, s) = (b.lire(), b.lire());
                let m = temps(b);
                let piste = (i >= 0.).then(|| &pistes[i as usize]);
                surface(b, chaussee::lire(piste, s, m.as_ref()));
            }
            2 => {
                let m = temps(b);
                surface(b, chaussee::exposee(m.as_ref()));
            }
            3 => {
                // Sans objet météo, l'original part d'un objet vide.
                let mut m = temps(b).unwrap_or_default();
                let profil = ProfilSaison {
                    cote: b.vrai(),
                    neige: b.vrai(),
                };
                chaussee::preparer(&mut m, profil);
                b.drapeau(m.precipitations_neige == Some(true));
                b.nulle(m.neige_sol);
            }
            4 => {
                let n = b.lire();
                k.lier_grele((n >= 0.).then(Tapis::default));
                for _ in 0..n.max(0.) as usize {
                    let [x, z, epaisseur] = b.trois();
                    if let Some(tapis) = k.grele_mut() {
                        tapis.poser(x, z, epaisseur);
                    }
                }
            }
            5 => {
                let v = k.couverture_grele(b.lire(), b.lire());
                b.ecrire(&[v]);
            }
            6 => {
                let p = &pistes[b.rang()];
                let v = k.lire_grele(p, b.lire(), b.ou_nan());
                b.ecrire(&[v]);
            }
            op @ (7 | 9) => {
                let i = b.lire();
                let (s, d) = (b.lire(), b.ou_nan());
                let q = if op == 7 { b.ou_nan() } else { 0. };
                let (k0, graine) = (b.lire(), b.lire());
                let fenetre = Fenetre {
                    graine: graine as u32,
                    k0: k0 as i64,
                };
                let v = if i < 0. {
                    0.
                } else {
                    let piste = &pistes[i as usize];
                    let glissante = Glissante(piste, fenetre);
                    match (op == 7, k0 < 0.) {
                        (true, true) => k.deposer_gomme(piste, s, d, q),
                        (true, false) => k.deposer_gomme(&glissante, s, d, q),
                        (false, true) => k.lire_piste(piste, s, d),
                        (false, false) => k.lire_piste(&glissante, s, d),
                    }
                };
                b.ecrire(&[v]);
            }
            8 => {
                let v = k.couverture_piste(b.lire(), b.lire());
                b.ecrire(&[v]);
            }
            10 => {
                let p = &pistes[b.rang()];
                let v = hauteur_vibreur(p, b.lire(), b.lire());
                b.ecrire(&[v]);
            }
            11 => {
                let c = &CIRCUITS[b.rang()];
                let i = b.rang();
                let (largeur, marche) = (b.lire(), b.lire());
                let cadre = Cadre {
                    i,
                    t: b.trois(),
                    r: b.trois(),
                };
                let rangee = Rangee::preparer(c, cadre, largeur, marche).expect("station");
                for _ in 0..b.rang() {
                    let n = rangee.normale(b.lire(), b.lire(), b.vrai());
                    b.ecrire(&n);
                }
            }
            12 => match k.etat_piste() {
                None => b.ecrire(&[-1.]),
                Some(g) => {
                    b.ecrire(&[g.len() as f64]);
                    for (cle, gomme) in g.iter() {
                        b.ecrire(&[cle, gomme]);
                    }
                }
            },
            op => panic!("appel inconnu {op}"),
        }
    }
    b.ecrire(&[
        chaussee::SEUIL_COUVERTURE,
        chaussee::SEUIL_GOMME,
        chaussee::GOMME_MAX,
        chaussee::GOMME_CELLULE,
        chaussee::MAX_CELLULES as f64,
        chaussee::HAUTEUR_VIBREUR,
        chaussee::LARGEUR_VIBREUR,
        chaussee::ONDULATION_VIBREUR,
        chaussee::LONGUEUR_ONDE_VIBREUR,
    ]);
}

// ------------------------------------------------------------ météo
fn phase(x: f64) -> Option<Phase> {
    (0. ..4.).contains(&x).then(|| Phase::TOUTES[x as usize])
}
/// L'état et la phase lue, absente si l'indice est négatif.
fn etat(b: &mut Banc) -> (Meteo, Option<Phase>) {
    let (reel, fixe) = (b.vrai(), b.vrai());
    let lue = phase(b.lire());
    let m = Meteo {
        reel,
        fixe,
        phase: lue.unwrap_or_default(),
        t: b.ou_nan(),
        tp: b.ou_nan(),
        pluie: b.ou_nan(),
        nuage: b.ou_nan(),
        mouille: b.ou_nan(),
        eclair: b.ou_nan(),
        prochain_eclair: b.ou_nan(),
        vent_x: b.ou_nan(),
        vent_z: b.ou_nan(),
        derive_x: b.option().unwrap_or(0.),
        derive_z: b.option().unwrap_or(0.),
        neige: b.vrai(),
        giboulees: false,
        precipitations_neige: b.option().map(|x| x != 0.),
        neige_sol: b.option(),
        pluie_fixe: b.option(),
        furie: b.option(),
        vent: b.option(),
        vent_choisi: b.option(),
        cap_vent: b.option(),
        grele: None,
        cible: b.option().and_then(phase),
    };
    (m, lue)
}
fn corps(b: &mut Banc, m: &Meteo) {
    b.ecrire(&[
        m.t,
        m.tp,
        m.phase as u8 as f64,
        m.pluie,
        m.nuage,
        m.mouille,
        m.eclair,
        m.prochain_eclair,
        m.vent_x,
        m.vent_z,
    ]);
}
fn relever(b: &mut Banc, m: &Meteo) {
    corps(b, m);
    if !m.reel {
        b.ecrire(&[m.derive_x, m.derive_z]);
    }
}
fn depart(b: &mut Banc, m: Option<&Meteo>) {
    let Some(m) = m else {
        return b.ecrire(&[-1.]);
    };
    corps(b, m);
    for x in [m.fixe, m.reel, m.neige, m.giboulees] {
        b.drapeau(x);
    }
    for x in [m.grele, m.vent, m.pluie_fixe] {
        b.nulle(x);
    }
}
fn banc_meteo(b: &mut Banc, dossier: &str) {
    let ouvrages = ouvrages(dossier);
    let boites: Vec<_> = CIRCUITS
        .iter()
        .zip(&ouvrages)
        .map(|(circuit, o)| {
            let vus: Vec<_> = o
                .iter()
                .map(|o| abri::Ouvrage {
                    mur: o.mur,
                    hauteur: o.hauteur,
                    tunnel: o.tunnel,
                    axe: &o.axe,
                })
                .collect();
            let piste = Piste {
                circuit,
                couvert: |_| false,
            };
            abri::boites(&piste, &vus)
        })
        .collect();
    let mut m = Meteo::default();
    while !b.fini() {
        match b.rang() {
            0 => m = etat(b).0,
            1 => {
                for _ in 0..b.rang() {
                    m.avancer(b.lire());
                    relever(b, &m);
                }
            }
            2 => {
                let a = meteo::ambiance(&m);
                b.ecrire(&[
                    a.pluie, a.nuage, a.eclair, a.mouille, a.vent_x, a.vent_z, a.derive_x,
                    a.derive_z, a.orage,
                ]);
                b.ecrire(&a.grand_vent);
            }
            3 => {
                let graine = b.lire() as u32;
                let s = b.lire();
                m = meteo::initial(graine, (s >= 0.).then(|| Saison::TOUS[s as usize]));
                depart(b, Some(&m));
            }
            4 => {
                let i = b.lire();
                let m = (i >= 0.).then(|| meteo::pour(TypeMeteo::TOUS[i as usize]));
                depart(b, m.as_ref());
            }
            5 => b.ecrire(&[meteo::force_vent(&m), meteo::distance_eclair(Some(&m))]),
            6 => {
                let mut neuve = Meteo::default();
                for _ in 0..5 {
                    neuve.avancer(b.lire());
                    relever(b, &neuve);
                }
                b.ecrire(&[0., meteo::distance_eclair(None)]);
            }
            7 => {
                m.furie = b.option();
                m.vent_choisi = b.option();
                m.cap_vent = b.option();
                m.cible = b.option().and_then(phase);
            }
            8 => {
                let (m, lue) = etat(b);
                let vue = Observation {
                    phase: lue,
                    ..Observation::from(&m)
                };
                depart(b, meteo::depuis_reel(&vue).as_ref());
            }
            9 => {
                let (t, furie) = (b.lire(), b.lire());
                let v = meteo::vent_jeu(t, furie, b.option(), b.option(), b.option());
                b.ecrire(&[v.x, v.z, v.derive_x, v.derive_z]);
            }
            10 => {
                let v = meteo::cap_vent(b.lire() as u32);
                b.ecrire(&[v]);
            }
            11 => {
                let mut t = Mulberry32::new(b.lire() as u32);
                b.ecrire(&[t.tirer(), t.tirer(), t.tirer()]);
            }
            12 => b.ecrire(&[meteo::cap_vent(0)]),
            13 => {
                let i = b.rang();
                let p = b.trois();
                let (logique, presente, genre) = (b.vrai(), b.vrai(), b.rang());
                let genres = [
                    Some("voute-tunnel"),
                    Some("voute-galerie"),
                    Some("portail-tunnel"),
                    Some("pilier"),
                    None,
                ];
                let mut rayon = -1.;
                let abrite = abri::abri_couverts(logique, p, &boites[i], |_, distance| {
                    if !presente {
                        return None;
                    }
                    rayon = distance;
                    genres[genre]
                });
                b.drapeau(abrite);
                b.ecrire(&[rayon]);
            }
            op => panic!("appel inconnu {op}"),
        }
    }
}

// ------------------------------------------------------------ conditions
/// Un fuseau lu dans la base du système (TZif) : débuts et décalages en s.
struct Zone {
    initial: i64,
    changements: Vec<(i64, i64)>,
}
impl Zone {
    fn lire(nom: &str) -> Option<Self> {
        let d = std::fs::read(format!("/usr/share/zoneinfo/{nom}")).ok()?;
        let compte = |p: usize| -> [usize; 6] {
            std::array::from_fn(|i| {
                u32::from_be_bytes(d[p + 20 + 4 * i..][..4].try_into().unwrap()) as usize
            })
        };
        let [isut, isstd, leap, temps, types, noms] = compte(0);
        let p = 44 + temps * 5 + types * 6 + noms + leap * 8 + isstd + isut;
        let [_, _, _, temps, types, _] = compte(p);
        let (dates, p) = (p + 44, p + 44 + temps * 9);
        let decalage =
            |i: usize| i64::from(i32::from_be_bytes(d[p + 6 * i..][..4].try_into().unwrap()));
        let premier = (0..types).find(|&i| d[p + 6 * i + 4] == 0).unwrap_or(0);
        Some(Self {
            initial: decalage(premier),
            changements: (0..temps)
                .map(|i| {
                    let quand = i64::from_be_bytes(d[dates + 8 * i..][..8].try_into().unwrap());
                    (quand, decalage(d[dates + 8 * temps + i] as usize))
                })
                .collect(),
        })
    }
    fn heure(&self, date: Date) -> HeureCivile {
        let s = (date.ms() / 1000.).floor() as i64;
        let avant = self.changements.partition_point(|c| c.0 <= s);
        let ecart = match avant {
            0 => self.initial,
            n => self.changements[n - 1].1,
        };
        let s = s + ecart;
        let (jour, reste) = (s.div_euclid(86400), s.rem_euclid(86400));
        let z = (jour + 719468).rem_euclid(146097);
        let an = (z - z / 1460 + z / 36524 - z / 146096) / 365;
        let mp = (5 * (z - (365 * an + an / 4 - an / 100)) + 2) / 153;
        HeureCivile {
            mois: if mp < 10 { mp + 3 } else { mp - 9 } as u32,
            heure: (reste / 3600) as u32,
            minute: (reste / 60 % 60) as u32,
        }
    }
}
struct Machine {
    local: String,
    zones: HashMap<String, Option<Zone>>,
}
impl Fuseaux for Machine {
    fn locale(&self, date: Date) -> HeureCivile {
        self.civile(date, &self.local).expect("fuseau local")
    }
    fn civile(&self, date: Date, fuseau: &str) -> Option<HeureCivile> {
        Some(self.zones.get(fuseau)?.as_ref()?.heure(date))
    }
    fn connu(&self, fuseau: &str) -> bool {
        self.zones.get(fuseau).is_some_and(Option::is_some)
    }
    fn nom_local(&self) -> Option<String> {
        Some(self.local.clone())
    }
}
struct Doublure {
    quel: u64,
    urls: Vec<String>,
    delai: f64,
    geo: (f64, Localisation),
    prevision: (f64, Prevision),
}
fn issue<T: Clone>((issue, reponse): &(f64, T)) -> Result<T, Echec> {
    match *issue as u8 {
        0 => Ok(reponse.clone()),
        1 | 2 | 6 => Err(Echec::Service),
        3 => Err(Echec::Delai),
        _ => Err(Echec::Annule),
    }
}
impl Reseau for Doublure {
    fn identite(&self) -> u64 {
        self.quel
    }
    fn limiter(&mut self, delai: f64) {
        self.delai = delai;
    }
    fn localiser(&mut self, url: &str) -> Result<Localisation, Echec> {
        self.urls.push(url.to_owned());
        issue(&self.geo)
    }
    fn prevoir(&mut self, url: &str) -> Result<Prevision, Echec> {
        self.urls.push(url.to_owned());
        issue(&self.prevision)
    }
}
fn mot<'a>(b: &mut Banc, textes: &'a [String]) -> Option<&'a str> {
    let i = b.lire();
    (i >= 0.).then(|| textes[i as usize].as_str())
}
fn localisation(b: &mut Banc, t: &[String]) -> Localisation {
    let mut coordonnee = || match (b.lire(), b.lire()) {
        (0., _) => Coordonnee::Absente,
        (1., x) => Coordonnee::Nombre(x),
        (_, i) => Coordonnee::Texte(t[i as usize].clone()),
    };
    let (latitude, longitude) = (coordonnee(), coordonnee());
    let mut texte = || mot(b, t).map(str::to_owned);
    Localisation {
        latitude,
        longitude,
        timezone: texte(),
        fuseau: texte(),
        city: texte(),
        country: texte(),
    }
}
fn ciel(b: &mut Banc) -> Actuel {
    Actuel {
        weather_code: b.option(),
        cloud_cover: b.option(),
        precipitation: b.option(),
        wind_speed_10m: b.option(),
        wind_direction_10m: b.option(),
        temperature_2m: b.option(),
        interval: b.option(),
        time: None,
    }
}
fn prevision(b: &mut Banc) -> Prevision {
    let mut current = ciel(b);
    current.time = b.option();
    let n = b.lire();
    let daily = (n >= 0.).then(|| Quotidien {
        sunrise: (0..n as usize).map(|_| b.lire()).collect(),
        sunset: (0..b.rang()).map(|_| b.lire()).collect(),
    });
    Prevision { current, daily }
}
fn horloge(b: &mut Banc, t: &[String]) -> Option<Horloge> {
    let genre = b.lire();
    let h = Horloge {
        solaire: genre == 2.,
        source: "",
        fuseau: mot(b, t).map(str::to_owned),
        jours: (0..b.rang())
            .map(|_| Journee {
                midi: b.lire(),
                lever: b.option(),
                coucher: b.option(),
                polaire: b.lire() as i8,
            })
            .collect(),
    };
    (genre != 0.).then_some(h)
}
fn meteo_reelle(b: &mut Banc, m: &Meteo) {
    for x in [m.reel, m.fixe, m.neige] {
        b.drapeau(x);
    }
    corps(b, m);
}
fn climat(b: &mut Banc, c: Option<Climat>) {
    let Some(c) = c else {
        return b.ecrire(&[-1.]);
    };
    b.ecrire(&[c.grele, c.vent]);
    b.texte(c.meteo.map(TypeMeteo::id));
    b.texte(Some(c.saison.id()));
}
fn resoudre(b: &mut Banc, t: &[String], machine: &Machine, k: &mut Conditions) {
    let m: [&str; 8] = std::array::from_fn(|_| mot(b, t).unwrap_or(""));
    let reglages = Reglages {
        saison_mode: m[0],
        saison: m[1],
        moment_mode: m[2],
        moment: m[3],
        meteo_mode: m[4],
        meteo: m[5],
        force_pluie: m[6],
        vent: m[7],
    };
    let date = Date::depuis_ms(b.lire()).expect("date");
    let (maintenant, quel) = (b.lire(), b.lire());
    let (annule, forcer) = (b.vrai(), b.vrai());
    let delai = b.option();
    let tirages = b.trois();
    let lieu = b.vrai().then(|| localisation(b, t));
    let mut reseau = Doublure {
        quel: quel as u64,
        urls: vec![],
        delai: -1.,
        geo: (b.lire(), localisation(b, t)),
        prevision: (b.lire(), prevision(b)),
    };
    let faits = Cell::new(0);
    let mut hasard = || {
        faits.set(faits.get() + 1);
        tirages[faits.get() - 1]
    };
    let r = k.resoudre(
        &reglages,
        Options {
            date,
            maintenant,
            hasard: &mut hasard,
            fuseaux: machine,
            reseau: (quel >= 0.).then_some(&mut reseau as &mut dyn Reseau),
            localisation: lieu.as_ref(),
            forcer,
            annule,
            delai,
        },
    );
    b.ecrire(&[reseau.urls.len() as f64]);
    for url in &reseau.urls {
        b.texte(Some(url));
    }
    b.ecrire(&[reseau.delai, faits.get() as f64]);
    let Ok(r) = r else {
        return b.ecrire(&[-7.]);
    };
    for id in [
        r.saison_mode.id(),
        r.moment_mode.id(),
        r.meteo_mode.id(),
        r.saison.id(),
        r.moment.id(),
        r.meteo.id(),
        r.force_pluie.id(),
        r.vent.id(),
    ] {
        b.texte(Some(id));
    }
    climat(b, r.climat);
    b.drapeau(r.reelle.is_some());
    if let Some(m) = &r.reelle {
        meteo_reelle(b, m);
    }
    b.drapeau(r.horloge.is_some());
    if let Some(h) = &r.horloge {
        b.texte(Some(if h.solaire { "soleil" } else { "locale" }));
        b.texte(Some(h.source));
        b.texte(h.fuseau.as_deref());
        b.ecrire(&[h.jours.len() as f64]);
        for j in &h.jours {
            b.ecrire(&[j.midi]);
            b.nulle(j.lever);
            b.nulle(j.coucher);
            b.ecrire(&[f64::from(j.polaire)]);
        }
    }
    let m = &r.meta;
    for s in [
        m.statut.id(),
        m.sources.saison,
        m.sources.moment,
        m.sources.meteo,
    ] {
        b.texte(Some(s));
    }
    b.texte(m.lieu.as_deref());
    b.texte(Some(&m.message));
    b.drapeau(m.cache);
    b.drapeau(m.limite);
    b.nulle(m.releve.map(|x| x.date));
    b.nulle(m.releve.map(|x| x.code));
    b.texte(m.releve.map(|x| x.libelle));
    b.nulle(m.releve.and_then(|x| x.temperature));
    b.nulle(m.lever);
    b.nulle(m.coucher);
}
fn banc_conditions(b: &mut Banc, dossier: &str) {
    let textes = std::fs::read_to_string(format!("{dossier}/textes.txt")).expect("textes");
    let t: Vec<String> = textes.split('\0').map(str::to_owned).collect();
    let local = std::env::var("TZ").expect("TZ");
    let fuseau = |z: &String| {
        (z.contains('/') || z == "UTC")
            .then(|| Zone::lire(z))
            .flatten()
    };
    let machine = Machine {
        zones: t
            .iter()
            .chain([&local])
            .map(|z| (z.clone(), fuseau(z)))
            .collect(),
        local,
    };
    let mut k = Conditions::default();
    while !b.fini() {
        match b.rang() {
            0 => k = Conditions::default(),
            1 => resoudre(b, &t, &machine, &mut k),
            op @ (2 | 3) => {
                let date = Date::depuis_ms(b.lire());
                let h = horloge(b, &t);
                let v = date.map_or(-7., |d| match op {
                    2 => k.nuit_reelle(&machine, d, h.as_ref()),
                    _ => cond::part_jour(&machine, d, h.as_ref()),
                });
                b.ecrire(&[v]);
            }
            4 => {
                let (date, latitude) = (Date::depuis_ms(b.lire()), b.lire());
                let fuseau = mot(b, &t);
                let v = date.map_or(-7., |d| {
                    cond::saison_reelle(&machine, d, latitude, fuseau) as u8 as f64
                });
                b.ecrire(&[v]);
            }
            5 => {
                let a = ciel(b);
                let Some(r) = cond::meteo_wmo(&a) else {
                    b.ecrire(&[-7.]);
                    continue;
                };
                b.texte(Some(r.meteo.id()));
                b.ecrire(&[r.code]);
                b.texte(Some(r.libelle));
                b.drapeau(r.neige);
                meteo_reelle(b, &r.reelle);
            }
            op @ (6 | 7) => {
                let saison = mot(b, &t).and_then(Saison::depuis);
                let meteo = mot(b, &t).and_then(TypeMeteo::depuis);
                let force = mot(b, &t).and_then(ForcePluie::depuis);
                let c = if op == 6 {
                    cond::climat_de(saison, meteo, force)
                } else {
                    let resolu = b.vrai().then(|| {
                        let saison = mot(b, &t).and_then(Saison::depuis);
                        let meteo = mot(b, &t).and_then(TypeMeteo::depuis);
                        let (grele, vent) = (b.lire(), b.lire());
                        saison.map(|saison| Climat {
                            grele,
                            vent,
                            meteo,
                            saison,
                        })
                    });
                    cond::climat_coherent(resolu.flatten(), saison, meteo, force)
                };
                climat(b, Some(c));
            }
            8 => {
                let id = mot(b, &t).unwrap_or("");
                b.texte(Some(Mode::normaliser(id).id()));
                b.texte(Some(ForcePluie::normaliser(id).id()));
                b.texte(Some(ForceVent::normaliser(id).id()));
            }
            op => panic!("appel inconnu {op}"),
        }
    }
    climat(b, Some(cond::climat_coherent(None, None, None, None)));
    for f in ForcePluie::TOUS {
        b.texte(Some(f.id()));
        b.ecrire(&[f.pluie(), f.furie(), f.grele()]);
    }
    for v in ForceVent::TOUS {
        b.texte(Some(v.id()));
        b.nulle(v.vitesse());
    }
    for s in Saison::TOUS {
        b.texte(Some(s.id()));
        for m in s.climats() {
            b.texte(Some(m.id()));
        }
    }
    for m in Mode::TOUS {
        b.texte(Some(m.id()));
    }
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let [_, dossier, partie, sortie] = &args[..] else {
        panic!("DOSSIER PARTIE SORTIE")
    };
    let mut b = Banc {
        e: nombres(&format!("{dossier}/{partie}.f64")),
        p: 0,
        flux: vec![],
    };
    match partie.as_str() {
        "chaussee" => banc_chaussee(&mut b, dossier),
        "meteo" => banc_meteo(&mut b, dossier),
        _ => banc_conditions(&mut b, dossier),
    }
    std::fs::write(sortie, &b.flux).expect("sortie");
}
