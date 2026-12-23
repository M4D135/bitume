//! Rejoue les cas de controles/stands-ia-entrees.mjs : strategie_stands node|systeme CAS SORTIE. Les circuits et l'ordre
//! des nombres suivent controles/stands-ia-commun.js.
use bitume::circuit::{CATALOGUE, Maths, Parcours, Stands, fabriquer};
use bitume::conduite::Pneus;
use bitume::couverts::{Couvert, Genre};
use bitume::meteo::Meteo;
use bitume::strategie_stands::{Course, Etat, Ia, Motif, Phase, Plan, Service, Strategie, Voiture};

const PNEUS: [Pneus; 4] = [Pneus::Slicks, Pneus::Inter, Pneus::Pluie, Pneus::Neige];
const MOTIFS: [Motif; 4] = [Motif::Feu, Motif::Carburant, Motif::Usure, Motif::Monte];
const SERVICES: [Service; 3] = [Service::Voie, Service::Service, Service::Sortie];
const PHASES: [Phase; 6] = [
    Phase::Repos,
    Phase::Approche,
    Phase::Voie,
    Phase::Service,
    Phase::Sortie,
    Phase::Degager,
];

struct Entree<'a>(&'a [u8]);
impl Entree<'_> {
    fn n(&mut self) -> f64 {
        let (x, reste) = self.0.split_first_chunk().expect("cas tronqué");
        self.0 = reste;
        f64::from_le_bytes(*x)
    }
    fn b(&mut self) -> bool {
        self.n() != 0.
    }
    fn i(&mut self) -> i32 {
        self.n() as i32
    }
    fn rang(&mut self) -> Option<usize> {
        usize::try_from(self.i()).ok()
    }
    fn choix<T: Copy>(&mut self, liste: &[T]) -> Option<T> {
        self.rang().map(|k| liste[k])
    }
    fn plan(&mut self) -> Plan {
        Plan {
            phase: self.choix(&PHASES).expect("phase"),
            motif: self.choix(&MOTIFS),
            pneus: self.choix(&PNEUS),
            candidat: self.choix(&PNEUS),
            duree_candidat: self.n(),
            prochaine_decision: self.n(),
            derniere_decision: self.n(),
            attendre: self.n(),
            passage_attente: self.i(),
            debut: self.n(),
            revision: self.n() as u32,
            vu_stand: self.b(),
            reussi: self.b(),
            admission: self.b(),
            recul: self.n() as u8,
            recul_s: self.n(),
            recul_d: self.n(),
            recul_debut: self.n(),
            recul_essais: self.n() as u32,
            contourne: self.b(),
            bloqueur: self.rang(),
        }
    }
    fn voiture(&mut self) -> Voiture {
        let mut v = Voiture {
            distant: self.b(),
            fini: self.b(),
            abandon: self.b(),
            joueur: self.b(),
            humain: self.b(),
            reprise: self.b(),
            arrivee_apres_stand: self.b(),
            max_passages: self.i(),
            tours: self.i(),
            etat: Etat {
                s: self.n(),
                d: self.n(),
                v: self.n(),
                psi: self.n(),
                beta: self.n(),
                rapport: self.n() as i8,
                cap_av: self.n(),
                pneus: self.choix(&PNEUS).expect("monte"),
                service_pneus: self.n() as u32,
                carburant: self.n(),
                feu: self.n(),
                integrite_moteur: self.n(),
                stands_sortie: self.b(),
                recuperation: self.b(),
                accident: self.b(),
                saut: self.b(),
                reparation: self.b(),
                pneus_prochain_arret: self.choix(&PNEUS),
                casse: self.b(),
                stands: self.choix(&SERVICES),
                ..Etat::default()
            },
            ia: Ia::default(),
        };
        for k in 0..4 {
            v.etat.charges[k] = self.n();
            v.etat.usure[k] = self.n();
        }
        v.ia = Ia {
            plan: self.plan(),
            cible: self.rang(),
            cote: self.n(),
            decal_vise: self.n(),
            decal_dep: self.n(),
            sillage: self.rang(),
            defend: self.n(),
            presse: self.rang(),
            bloque: self.n(),
            degagement: self.n(),
            retour_bloque: self.b(),
        };
        v
    }
}

struct Flux(Vec<u8>);
impl Flux {
    fn n(&mut self, x: f64) {
        let x = if x.is_nan() { f64::NAN } else { x };
        self.0.extend(x.to_le_bytes());
    }
    fn suite(&mut self, valeurs: impl IntoIterator<Item = f64>) {
        for x in valeurs {
            self.n(x);
        }
    }
    fn plan(&mut self, p: &Plan) {
        let b = |x: bool| f64::from(u8::from(x));
        self.suite([
            place(&PHASES, Some(p.phase)),
            place(&MOTIFS, p.motif),
            place(&PNEUS, p.pneus),
            place(&PNEUS, p.candidat),
            p.duree_candidat,
            p.prochaine_decision,
            p.derniere_decision,
            p.attendre,
            p.passage_attente.into(),
            p.debut,
            p.revision.into(),
            b(p.vu_stand),
            b(p.reussi),
            b(p.admission),
            p.recul.into(),
            p.recul_s,
            p.recul_d,
            p.recul_debut,
            p.recul_essais.into(),
            b(p.contourne),
            rang(p.bloqueur),
        ]);
    }
}
fn rang(x: Option<usize>) -> f64 {
    x.map_or(-1., |k| k as f64)
}
fn place<T: PartialEq>(liste: &[T], x: Option<T>) -> f64 {
    rang(x.and_then(|x| liste.iter().position(|y| *y == x)))
}

fn circuits(m: Maths) -> Vec<Parcours> {
    let fait = |k: usize| fabriquer(&CATALOGUE[k], m).expect("circuit du catalogue");
    let par = |id: &str| fait(CATALOGUE.iter().position(|k| k.id == id).expect("circuit"));
    let mut liste: Vec<_> = (0..CATALOGUE.len()).map(fait).collect();
    let mut variante = |id: &str, f: &dyn Fn(&mut Parcours)| {
        let mut c = par(id);
        f(&mut c);
        liste.push(c);
    };
    let sans_box = |c: &mut Parcours| {
        c.stands.iter_mut().for_each(|v| v.d_box = f64::NAN);
    };
    let voie = |c: &mut Parcours, v: Stands| {
        c.stands = Some(v);
        c.preparer_stands();
    };
    const N: f64 = f64::NAN;
    let neuve = Stands {
        cote: -1.,
        detachee: false,
        retrait: N,
        raccord: N,
        debut: 30.,
        fin: 240.,
        garage0: 70.,
        garage1: 118.,
        vitesse: 11.,
        d: N,
        demi: N,
        d_mur: N,
        mur0: N,
        mur1: N,
        s_box: N,
        d_box: N,
        demi_box: N,
        d_fond: N,
    };
    variante("sierra", &sans_box);
    variante("marseille", &sans_box);
    variante("sierra", &|c| voie(c, neuve));
    let detachee = Stands {
        cote: 1.,
        detachee: true,
        retrait: 55.,
        raccord: 124.,
        debut: 4300.,
        fin: 4676.,
        garage0: 4462.,
        garage1: 4514.,
        ..neuve
    };
    variante("marseille", &|c| voie(c, detachee));
    variante("marseille", &|c| c.arrivee = N);
    let sans_cote = |c: &mut Parcours| c.stands.iter_mut().for_each(|v| v.cote = N);
    variante("grand-huit", &|c| {
        sans_cote(c);
        c.ligne_droite = None;
    });
    variante("baikal", &|c| c.stands = None);
    variante("marseille", &|c| {
        voie(c, detachee);
        sans_cote(c);
    });
    variante("route-des-cimes", &|c| {
        c.couverts.truncate(1);
        c.couverts[0].debut = 9000.;
        c.couverts[0].fin = 9600.;
    });
    liste
}
fn couverts(c: &Parcours) -> Vec<Couvert> {
    c.couverts
        .iter()
        .map(|o| Couvert {
            genre: match o.genre {
                "tunnel" => Some(Genre::Tunnel),
                "galerie" => Some(Genre::Galerie),
                _ => None,
            },
            ouvert: None,
            debut: o.debut,
            fin: o.fin,
            mur: o.mur,
            hauteur: o.hauteur,
            id: None,
        })
        .collect()
}

fn main() -> std::io::Result<()> {
    let args: Vec<_> = std::env::args().skip(1).collect();
    let [moteur, cas, sortie] = &args[..] else {
        panic!("strategie_stands node|systeme CAS SORTIE");
    };
    let maths = match moteur.as_str() {
        "node" => Maths::V8,
        "systeme" => Maths::Systeme,
        _ => panic!("moteur inconnu"),
    };
    let circuits = circuits(maths);
    let couverts: Vec<_> = circuits.iter().map(couverts).collect();
    let strategies: Vec<_> = (circuits.iter().zip(&couverts))
        .map(|(c, o)| Strategie::nouvelle(c, o))
        .collect();
    let octets = std::fs::read(cas)?;
    let mut e = Entree(&octets);
    let mut f = Flux(Vec::new());
    f.plan(&Plan::default());
    let mut voitures = Vec::new();
    let mut compte = 0;
    while !e.0.is_empty() {
        let (circuit, i, nombre) = (e.n() as usize, e.n() as usize, e.i());
        let (en_course, partie, termine) = (e.b(), e.b(), e.b());
        let (drapeau, temps, tours_total) = (e.n(), e.n(), e.i());
        let (present, chute) = (e.b(), e.rang());
        let meteo = Meteo {
            precipitations_neige: chute.map(|x| x != 0),
            pluie: e.n(),
            mouille: e.n(),
            neige_sol: Some(e.n()).filter(|x| !x.is_nan()),
            reel: e.b(),
            neige: e.b(),
            ..Meteo::default()
        };
        let course = Course {
            meteo: present.then_some(&meteo),
            en_course,
            partie,
            termine,
            drapeau: !drapeau.is_nan(),
            temps,
            tours_total,
        };
        voitures.clear();
        voitures.extend((0..nombre).map(|_| e.voiture()));
        let avant = voitures.clone();
        let (mut autorise, mut possible, mut arret) = (false, false, None);
        if let Some(s) = &strategies[circuit] {
            autorise = s.autorise(&course, &voitures, i);
            possible = s.service_possible(&course, &voitures, i);
            arret = s.commandes(&course, &mut voitures, i);
        }
        f.suite([autorise, possible, arret.is_some()].map(|x| f64::from(u8::from(x))));
        let arret = arret.unwrap_or_default();
        let c = arret.commande;
        assert!(!c.derive && !c.manuelle && !c.haut && !c.bas);
        let marche = f64::from(u8::from(arret.marche_arriere));
        f.suite([c.gaz, c.frein, c.volant, c.aide, c.guidage, marche]);
        if let Some(v) = voitures.get(i) {
            f.plan(&v.ia.plan);
            let ia = &v.ia;
            f.suite([
                rang(ia.cible),
                ia.cote,
                ia.decal_vise,
                ia.decal_dep,
                rang(ia.sillage),
                ia.defend,
                rang(ia.presse),
                ia.bloque,
                ia.degagement,
                f64::from(u8::from(ia.retour_bloque)),
                place(&PNEUS, v.etat.pneus_prochain_arret),
            ]);
        }
        // Les autres voitures ne changent jamais ; un NaN les rendrait différentes d'elles-mêmes.
        let autres = |v: &[Voiture]| {
            let v = v.iter().enumerate().filter(|(j, _)| *j != i);
            v.map(|(_, v)| format!("{v:?}")).collect::<Vec<_>>()
        };
        if compte % 97 == 0 {
            assert_eq!(autres(&avant), autres(&voitures));
        }
        compte += 1;
    }
    println!("Rust {moteur} : {compte} cas, {} nombres", f.0.len() / 8);
    std::fs::write(sortie, f.0)
}
