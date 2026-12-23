//! Banc des circuits : exécute les demandes de `controles/circuits-entrees.mjs` et écrit le même flux que
//! `controles/circuits-ref.js`.
//!   circuits node|systeme ENTRÉES SORTIE
use bitume::circuit::*;
use bitume::virages::{Axe, Position, Suivi, Virage, planifier};

struct Flux(Vec<f64>);
impl Flux {
    fn num<const N: usize>(&mut self, v: [f64; N]) {
        self.0.extend(v);
    }
    fn oui(&mut self, v: bool) {
        self.0.push(f64::from(v));
    }
    fn n(&mut self, v: usize) {
        self.0.push(v as f64);
    }
    fn texte(&mut self, t: &str) {
        let place = self.0.len();
        self.0.push(0.);
        self.0.extend(t.encode_utf16().map(f64::from));
        self.0[place] = (self.0.len() - place - 1) as f64;
    }
    fn valeurs(&mut self, genre: u8, k: &[f64]) {
        self.num([
            if k.is_empty() { 0. } else { f64::from(genre) },
            k.len() as f64,
        ]);
        self.0.extend(k);
    }
    fn colonne(&mut self, k: &Colonne) {
        self.valeurs(if k.est_simple() { 2 } else { 1 }, k);
    }
    fn zone(&mut self, z: Option<Zone>) {
        self.num(z.map_or([f64::NAN; 2], |z| [z.debut, z.fin]));
    }
    fn ouvrage(&mut self, o: Option<&Ouvrage>) {
        let Some(o) = o else {
            self.num([0., 0., 0., 0.]);
            return self.num([f64::NAN; 4]);
        };
        for t in [&o.id, o.genre, o.nom, o.cote] {
            self.texte(t);
        }
        self.num([o.debut, o.fin, o.mur, o.hauteur]);
    }
    fn ouvrages(&mut self, t: &[Ouvrage]) {
        self.n(t.len());
        t.iter().for_each(|o| self.ouvrage(Some(o)));
    }
    fn textes(&mut self, t: &[String]) {
        self.n(t.len());
        t.iter().for_each(|t| self.texte(t));
    }
    fn relief(&mut self, c: &Parcours) {
        for k in [&c.y, &c.pente, &c.devers] {
            self.colonne(k);
        }
        self.n(c.sauts.len());
        for z in &c.sauts {
            self.num([z.debut, z.sommet, z.fin, z.hauteur, z.vitesse]);
        }
    }
    fn adouci(&mut self, a: Option<Adouci>) {
        self.num(a.map_or([f64::NAN; 3], |a| {
            [a.touches as f64, a.operations as f64, a.residu]
        }));
    }
    fn plan(&mut self, plan: &[Virage]) {
        self.n(plan.len());
        for v in plan {
            self.num([
                v.id as f64,
                v.debut,
                v.sommet,
                v.fin,
                v.longueur,
                v.sens,
                v.rayon_min,
                v.angle,
                v.vitesse_min,
                f64::from(v.difficulte),
            ]);
            self.texte(v.libelle());
        }
    }
    fn stands(&mut self, v: Option<&Stands>) {
        self.oui(v.is_some());
        let Some(v) = v else { return };
        self.oui(v.detachee);
        self.num([
            v.cote, v.retrait, v.raccord, v.debut, v.fin, v.garage0, v.garage1, v.vitesse, v.d,
            v.demi, v.d_mur, v.mur0, v.mur1, v.s_box, v.d_box, v.demi_box, v.d_fond,
        ]);
    }
    fn cimes(&mut self, d: &Cimes) {
        self.valeurs(1, &d.kv);
        self.n(d.sequence_de.len());
        self.0.extend(d.sequence_de.iter().map(|&s| f64::from(s)));
        self.n(d.sequences.len());
        for q in &d.sequences {
            let pente = match q.pente {
                Pente::Fixe(p) => p,
                Pente::Auto => f64::NAN,
            };
            self.num([q.droite, q.rayon, q.angle, pente]);
            self.oui(q.ajuste);
            self.oui(q.stands);
            self.num([q.devers.unwrap_or(f64::NAN), f64::from(q.lieu)]);
            self.oui(q.vibreurs);
            self.num([q.limite_d.unwrap_or(f64::NAN)]);
            for o in [q.bord, q.couvert, q.pont] {
                o.unwrap_or_default().iter().for_each(|t| self.texte(t));
            }
            self.num([q.longueur, q.courbure, q.debut, q.fin]);
        }
        let (f, m) = (&d.fermeture, &d.mesures);
        self.num([
            f.angle_ajuste,
            f.residu_plan,
            f.residu_cap,
            f.residu_vertical,
        ]);
        self.n(f.allongements.len());
        self.0.extend(&f.allongements);
        self.num([
            m.longueur,
            m.denivele,
            m.pente_min,
            m.pente_max,
            m.rayon_min,
            m.longueur_au_20,
            m.longueur_couverte,
            m.ecart_au_plan_final,
        ]);
    }
    fn circuit(&mut self, c: &Parcours) {
        for t in [&c.id, c.partition, &c.nom, &c.theme] {
            self.texte(t);
        }
        let genre = match c.genre {
            Genre::Genere => 0.,
            Genre::TraceExplicite => 1.,
            Genre::TraceDirige => 2.,
        };
        self.num([
            c.graine.map_or(f64::NAN, f64::from),
            genre,
            f64::from(c.generation),
            f64::from(c.essais),
        ]);
        self.oui(c.pret_pour_course);
        self.oui(c.ouvert);
        self.num([
            c.longueur, c.pas, c.n as f64, c.depart, c.arrivee, c.largeur, c.limite,
        ]);
        for k in [
            &c.x,
            &c.y,
            &c.z,
            &c.cap,
            &c.courbure,
            &c.pente,
            &c.devers,
            &c.ligne,
            &c.vitesse,
            &c.largeur_g,
            &c.largeur_d,
            &c.limite_g,
            &c.limite_d,
        ] {
            self.colonne(k);
        }
        let vibreur: Vec<f64> = c.vibreur.iter().map(|&v| f64::from(v)).collect();
        self.valeurs(3, &vibreur);
        self.zone(c.ligne_droite);
        self.num(c.secteurs.unwrap_or([f64::NAN; 2]));
        self.stands(c.stands.as_ref());
        self.oui(c.tunnel.is_some());
        self.ouvrage(c.tunnel.as_ref());
        self.ouvrages(&c.couverts);
        self.ouvrages(&c.ponts);
        self.ouvrages(&c.bords);
        self.n(c.lieux.len());
        for l in &c.lieux {
            for t in [l.nom, l.court, l.categorie] {
                self.texte(t);
            }
            self.num([l.debut, l.fin, l.s, l.x, l.z]);
        }
        self.relief(c);
        self.adouci(c.relief_adouci);
        self.num(
            c.croisement
                .map_or([f64::NAN; 4], |c| [c.haut, c.bas, c.envol, c.reception]),
        );
        self.oui(c.raccord.is_some());
        if let Some(r) = &c.raccord {
            r.corridors.iter().for_each(|z| self.zone(Some(*z)));
            for (t, z) in &r.troncons_themes {
                for texte in [t.id, t.theme, t.nom] {
                    self.texte(texte);
                }
                self.num([f64::from(t.graine), t.longueur]);
                self.zone(Some(*z));
            }
        }
        self.oui(c.cimes.is_some());
        if let Some(d) = &c.cimes {
            self.cimes(d);
        }
        self.n(c.source.len());
        for p in &c.source {
            self.num([
                p.x,
                p.y,
                p.z,
                p.largeur_g,
                p.largeur_d,
                p.devers,
                p.limite_g,
                p.limite_d,
            ]);
        }
        self.valeurs(1, &c.abscisses_source);
    }
    fn resultat(&mut self, r: Result<Parcours, Erreur>) -> Option<Parcours> {
        r.map_err(|e| {
            self.num([-999.]);
            self.texte(&e.0);
        })
        .ok()
    }
    fn lire(&mut self, c: &Parcours, a: &[f64]) {
        for q in a.chunks_exact(4) {
            let (s, d, h) = (q[0], q[1], q[2]);
            let e = c.echantillon(s);
            self.num([
                e.x,
                e.y,
                e.z,
                e.cap,
                e.courbure,
                e.pente,
                e.devers,
                e.ligne,
                e.vitesse,
                e.largeur_g,
                e.largeur_d,
                e.limite_g,
                e.limite_d,
            ]);
            self.num(c.position_xz(s));
            self.num(c.point(s, d, h));
            let r = c.repere(s);
            self.num(r.t);
            self.num(r.r);
            self.num(r.n);
            self.num([c.ramener(s), c.ecart(d, s), c.abscisse_grille(q[3] as u32)]);
            for cote in [-1., 1.] {
                self.num([c.largeur_a(s, cote), c.limite_a(s, cote)]);
                self.oui(c.vibreur_a(s, cote));
                self.num([c.bord_stands(s, cote)]);
            }
            self.num([c.axe_stands(s)]);
            self.num(c.bande_stands(s));
            self.oui(c.sur_voie_stands(s, d, h));
            self.oui(c.emprise_stands(s, d, h));
        }
    }
    fn suivre(&mut self, axe: &Axe, a: &[f64]) {
        let mut suivi = Suivi::nouveau(axe);
        for q in a.chunks_exact(6) {
            let position = (q[0] != 0.).then_some(Position {
                s: q[1],
                progression: q[2],
                vitesse: q[3],
                actif: q[4] != 0.,
                adherence: q[5],
            });
            let r = suivi.lire(position.as_ref());
            self.oui(r.is_some());
            if let Some(r) = r {
                let v = &r.virage;
                self.texte(&format!("{}:{}", v.id, r.tour));
                self.num([
                    v.id as f64,
                    v.sens,
                    f64::from(v.difficulte),
                    r.distance,
                    r.distance_affichee,
                ]);
                self.oui(r.nouveau);
                self.texte(v.libelle());
            }
        }
    }
}

const THEMES: [Option<&str>; 14] = [
    None,
    Some("foret"),
    Some("montagne"),
    Some("cote"),
    Some("islande"),
    Some("desert"),
    Some("asie"),
    Some("pacifique"),
    Some("corail"),
    Some("sierra"),
    Some("fjord"),
    Some("baikal"),
    Some("ovale"),
    Some(""),
];
const PARTITIONS: [&str; 5] = [
    "ovale-des-forges",
    "grand-huit",
    "marseille",
    "route-des-cimes",
    "inconnue",
];
fn defini(x: f64) -> Option<f64> {
    (!x.is_nan()).then_some(x)
}
fn zones(a: &[f64]) -> Vec<Zone> {
    a.chunks_exact(2)
        .map(|z| Zone {
            debut: z[0],
            fin: z[1],
        })
        .collect()
}
fn reglages(a: &[f64]) -> ReglagesSaut {
    let v = |i: usize, defaut: f64| a.get(i).copied().and_then(defini).unwrap_or(defaut);
    let j = ReglagesSaut::JEU;
    ReglagesSaut {
        nombre: v(0, 1.) as usize,
        pente: v(1, j.pente),
        courbure: v(2, j.courbure),
        rampe: v(3, j.rampe),
        creux: v(4, j.creux),
        droit_avant: v(5, j.droit_avant),
        droit_apres: v(6, j.droit_apres),
        rayon_min: v(7, j.rayon_min),
        vitesse_min: v(8, j.vitesse_min),
        pente_max: v(9, j.pente_max),
        marge: v(10, j.marge),
        ecart: v(11, j.ecart),
    }
}
fn trace(a: &[f64]) -> Source {
    Source {
        points: a[6..]
            .chunks_exact(8)
            .map(|p| PointTrace {
                x: p[0],
                y: p[1],
                z: p[2],
                largeur_g: p[3],
                largeur_d: p[4],
                devers: defini(p[5]).unwrap_or(0.),
                limite_g: defini(p[6]).unwrap_or(p[3]),
                limite_d: defini(p[7]).unwrap_or(p[4]),
            })
            .collect(),
        nom: [None, Some("Essai"), Some(" \t"), Some("")][a[5] as usize].map(str::to_owned),
        ouvert: a[0] != 0.,
        pas_max: defini(a[1]),
        pas_source: defini(a[2]),
        depart: defini(a[3]),
        arrivee: defini(a[4]),
    }
}
fn modifier(c: &mut Parcours, a: &[f64]) {
    let v = a.get(1).copied().unwrap_or(f64::NAN);
    match a[0] as u8 {
        1 => {
            let vide = f64::NAN;
            c.stands = Some(Stands {
                cote: v,
                detachee: a[2] != 0.,
                retrait: a[3],
                raccord: a[4],
                debut: a[5],
                fin: a[6],
                garage0: a[7],
                garage1: a[8],
                vitesse: 11.,
                d: vide,
                demi: vide,
                d_mur: vide,
                mur0: vide,
                mur1: vide,
                s_box: vide,
                d_box: vide,
                demi_box: vide,
                d_fond: vide,
            });
        }
        3 => {
            let k = match v as u8 {
                0 => &mut c.x,
                1 => &mut c.y,
                2 => &mut c.z,
                3 => &mut c.cap,
                4 => &mut c.courbure,
                5 => &mut c.pente,
                6 => &mut c.devers,
                7 => &mut c.ligne,
                8 => &mut c.vitesse,
                9 => &mut c.largeur_g,
                10 => &mut c.largeur_d,
                11 => &mut c.limite_g,
                _ => &mut c.limite_d,
            };
            if (a[2] as usize) < k.len() {
                k.ecrire(a[2] as usize, a[3]);
            }
        }
        4 => {
            let k = [&mut c.couverts, &mut c.ponts, &mut c.bords];
            k[v as usize].push(Ouvrage {
                id: String::new(),
                genre: "",
                nom: "",
                cote: "",
                debut: a[2],
                fin: a[3],
                mur: f64::NAN,
                hauteur: f64::NAN,
            });
        }
        5 => c.vibreur.clear(),
        6 => c.largeur = v,
        7 => c.arrivee = v,
        8 => c.id = "marseille".into(),
        9 => (c.stands, c.sans_stands) = (None, true),
        10 => c.lieux.push(Lieu {
            nom: "",
            court: "",
            categorie: if v != 0. { "village" } else { "port" },
            debut: f64::NAN,
            fin: f64::NAN,
            s: a[2],
            x: f64::NAN,
            z: f64::NAN,
        }),
        11 => c.vitesse = Colonne::default(),
        12 if v != 0. => c.pente = Colonne::default(),
        12 => c.devers = Colonne::default(),
        13 => c.pas = v,
        _ => c.longueur = v,
    }
}
/// Courbures et vitesses données telles quelles.
struct AxeLibre {
    a: Vec<f64>,
}
impl AxeLibre {
    fn axe(&self) -> Axe<'_> {
        let a = &self.a;
        let (courbure, vitesse) = a[7..].split_at((a.len() - 7) / 2);
        Axe {
            longueur: a[0],
            pas: a[1],
            n: a[2] as usize,
            ouvert: a[3] != 0.,
            depart: a[4],
            arrivee: a[5],
            courbure,
            vitesse: if a[6] != 0. { vitesse } else { &[] },
        }
    }
}
enum Lu {
    Rien,
    Parcours(Box<Parcours>),
    Libre(AxeLibre),
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let [moteur, entrees, sortie] = &args[..] else {
        panic!("circuits node|systeme ENTRÉES SORTIE");
    };
    let m = match moteur.as_str() {
        "node" => Maths::V8,
        "systeme" => Maths::Systeme,
        _ => panic!("moteur node ou systeme"),
    };
    let octets = std::fs::read(entrees).expect("entrées");
    let e: Vec<f64> = (octets.as_chunks().0.iter())
        .map(|b| f64::from_le_bytes(*b))
        .collect();
    let mut f = Flux(Vec::new());
    let mut courant: Option<Parcours> = None;
    let mut lu = Lu::Rien;
    let mut reste = &e[..];
    while let [code, nombre, suite @ ..] = reste {
        let (a, suite) = suite.split_at(*nombre as usize);
        reste = suite;
        let code = *code as u8;
        // Demandes qui n'ont pas besoin d'un circuit.
        let cree = match code {
            0 => {
                let def = &CATALOGUE[a[0] as usize];
                Some(if a[1] != 0. {
                    fabriquer(def, m)
                } else if !def.troncons.is_empty() {
                    creer_raccord(def, m)
                } else if def.id == "marseille" {
                    Ok(creer_marseille(def.graine, m))
                } else {
                    creer(
                        def.graine,
                        &Options {
                            theme: Some(def.theme),
                            longueur: def.longueur,
                            nom: Some(def.nom),
                            partition: def.partition,
                            ..Default::default()
                        },
                        m,
                    )
                })
            }
            1 => {
                let options = Options {
                    theme: THEMES[a[1] as usize],
                    longueur: defini(a[2]),
                    sans_tunnel: a[3] != 0.,
                    differer_trajectoire: a[4] != 0.,
                    ..Default::default()
                };
                Some(creer(a[0] as u32, &options, m).map(|mut c| {
                    if options.differer_trajectoire {
                        assert!(c.ligne.is_empty() && c.vitesse.is_empty());
                        c.preparer_parcours();
                    }
                    c
                }))
            }
            2 => Some(creer_cimes(a[0] != 0., m)),
            6 => Some(creer_depuis_trace(trace(a), m)),
            17 => {
                let options = Options {
                    partition: Some(PARTITIONS[a[1] as usize]),
                    nom: (a[0] % 2. == 0.).then_some("Autre"),
                    ..Default::default()
                };
                Some(creer(a[0] as u32, &options, m))
            }
            18 => {
                let mut def = CATALOGUE[0].clone();
                match a[0] as u8 {
                    0 => def.id = "sierra",
                    1 => def.troncons = CATALOGUE[2].troncons,
                    _ => def.troncons = &def.troncons[1..],
                }
                Some(creer_raccord(&def, m))
            }
            _ => None,
        };
        if let Some(r) = cree {
            courant = f.resultat(r);
            if let Some(c) = &courant {
                f.circuit(c);
            }
            continue;
        }
        match code {
            8 => {
                let r = vitesses_troncon(&a[3..], a[0], a[1], a[2]);
                f.num([VMAX]);
                f.0.extend(&r.v);
                f.0.extend(&r.frein);
                continue;
            }
            11 => {
                match &lu {
                    Lu::Rien => {}
                    Lu::Parcours(c) => f.suivre(&(&**c).into(), a),
                    Lu::Libre(l) => f.suivre(&l.axe(), a),
                }
                continue;
            }
            13 => {
                let libre = AxeLibre { a: a.to_vec() };
                f.plan(&planifier(&libre.axe()));
                lu = Lu::Libre(libre);
                continue;
            }
            14 => {
                let mut r = [f64::NAN; 12];
                r[1..5].copy_from_slice(&a[1..5]);
                f.num([bosse_saut(m, a[0], &reglages(&r))]);
                continue;
            }
            15 => {
                f.num([choisir_tunnel(&a[1..], a[0] as usize).map_or(-1., |i| i as f64)]);
                continue;
            }
            _ => {}
        }
        let Some(c) = &mut courant else { continue };
        match code {
            3 if a[0] == -1. => {
                c.adoucir_catalogue();
                f.adouci(c.relief_adouci.take());
            }
            3 => {
                let defaut = Adoucissement::default();
                let r = c.adoucir_relief(&Adoucissement {
                    crete: defini(a[0]).unwrap_or(defaut.crete),
                    creux: defini(a[1]).unwrap_or(defaut.creux),
                    plafond: defini(a[2]).map(|p| p as usize),
                    garder: zones(&a[3..]),
                });
                f.adouci(r);
            }
            4 => c.poser_sauts(&reglages(a)),
            5 => f.lire(c, a),
            7 => {
                c.preparer_parcours();
                f.circuit(c);
            }
            9 => f.textes(&c.valider()),
            10 => {
                f.plan(&planifier(&(&*c).into()));
                lu = Lu::Parcours(Box::new(c.clone()));
            }
            12 => modifier(c, a),
            16 => f.relief(c),
            _ => panic!("demande inconnue {code}"),
        }
    }
    let octets: Vec<u8> = (f.0.iter())
        .flat_map(|x| if x.is_nan() { f64::NAN } else { *x }.to_le_bytes())
        .collect();
    std::fs::write(sortie, &octets).expect("sortie");
    println!("Rust {moteur} : {} nombres", f.0.len());
}
