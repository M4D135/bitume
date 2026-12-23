//! Banc de la Route sans fin et de sa circulation : exécute les demandes de `controles/route-sans-fin-entrees.mjs` et
//! écrit le même flux que `controles/route-sans-fin-ref.js`.
//!   route_sans_fin node|systeme ENTRÉES SORTIE [decor]
//! `route_sans_fin client GRAINE FENÊTRES SORTIE` écrit les fenêtres du client natif, prises au fil de fond.
use bitume::circuit::{Maths, Stands};
use bitume::route_sans_fin::{
    Biome, Route, Station, client,
    fenetre::{Bornes, CircuitFenetre, Fenetre, Options},
    physique::{Cause, Conduite, Etape, HABILETE, Joueur, Montage, Nappe, Parcouru, Vue, station},
    pont::{Generateur, Livraison, Preparation},
    seance::{Flux as FluxWeb, Pret, Seance},
    station_active,
};
use bitume::trafic_civil::{Consigne, FROTTEMENT, RESTITUTION, Trafic, boites, modele, nom_forme};
use std::{collections::HashMap, rc::Rc};

#[derive(Default)]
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
    fn colonne(&mut self, k: &[f64]) {
        self.n(k.len());
        self.0.extend(k);
    }
    fn stands(&mut self, s: Option<&Stands>) {
        self.oui(s.is_some());
        let Some(s) = s else { return };
        self.num([
            s.debut, s.fin, s.garage0, s.garage1, s.cote, s.vitesse, s.d, s.demi, s.d_mur, s.mur0,
            s.mur1, s.s_box, s.d_box, s.demi_box, s.d_fond,
        ]);
    }
    fn station(&mut self, s: Option<&Station>) {
        self.oui(s.is_some());
        let Some(s) = s else { return };
        self.num([
            s.debut_abs,
            s.fin_abs,
            s.garage0,
            s.garage1,
            s.vitesse,
            s.cote,
            f64::from(s.troncon),
        ]);
    }
    fn circuit(&mut self, c: &CircuitFenetre) {
        let p = &c.parcours;
        self.texte(&p.nom);
        self.texte(&p.theme);
        self.num([
            p.graine.map_or(f64::NAN, f64::from),
            p.longueur,
            p.pas,
            p.n as f64,
            p.depart,
            p.arrivee,
            p.largeur,
        ]);
        let vibreur: Vec<f64> = p.vibreur.iter().map(|&v| f64::from(v)).collect();
        for k in [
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
        ] {
            self.colonne(k);
        }
        self.n(p.sauts.len());
        for z in &p.sauts {
            self.num([z.debut, z.sommet, z.fin, z.hauteur, z.vitesse]);
        }
        self.oui(c.soleil.is_some());
        self.0.extend(c.soleil.into_iter().flatten());
        self.n(c.troncons.len());
        for t in &c.troncons {
            self.texte(t.theme);
            self.texte(t.biome.id());
            self.num([t.debut, t.fin]);
        }
        self.n(c.portiques.len());
        for q in &c.portiques {
            self.num([q.s, q.s_abs, q.numero]);
        }
        self.num([f64::from(c.k0), f64::from(c.k1), c.s_origine]);
        self.stands(p.stands.as_ref());
    }
    fn bornes(&mut self, b: &Bornes) {
        self.num([f64::from(b.k0), f64::from(b.k1), b.s_origine, b.longueur]);
    }
    fn lieu(&mut self, (biome, theme): (Biome, &str)) {
        self.texte(biome.id());
        self.texte(biome.libelle());
        self.texte(theme);
    }
    fn livraison(&mut self, l: &Livraison) {
        self.n(l.points.len() * 10);
        self.0
            .extend(l.points.iter().flatten().map(|&v| f64::from(v)));
        self.colonne(&l.colonnes);
        self.texte(&l.description);
        self.n(l.troncons.len());
        for t in &l.troncons {
            self.lieu((t.biome, t.theme));
            self.num([t.debut, t.fin]);
        }
        self.n(l.stations.len());
        l.stations.iter().for_each(|s| self.stands(Some(s)));
        self.num([l.origine, l.longueur, l.bascule, l.checkpoint]);
    }
    fn trafic(&mut self, t: &Trafic) {
        self.n(t.voitures().len());
        self.num([t.vitesse(-1), t.vitesse(1)]);
        for v in t.voitures() {
            self.num([
                v.cle() as f64,
                f64::from(v.k),
                f64::from(v.sens),
                v.origine,
                f64::from(v.familial),
            ]);
            self.num(v.couleur);
            self.oui(v.corps);
            self.oui(v.visible);
            self.num([v.s_absolu, v.d]);
            self.num(v.p);
            self.num(v.q);
            self.num(v.r);
        }
    }
}

/// Numérotation des corps par la scène simulée de la référence.
#[derive(Default)]
struct Scene {
    numero: usize,
    corps: HashMap<i64, usize>,
    journal: Vec<Vec<f64>>,
}
impl Scene {
    fn civils(&mut self, consignes: &[Consigne]) {
        for c in consignes {
            self.journal.push(match *c {
                Consigne::Creer {
                    cle,
                    familial,
                    pose,
                } => {
                    self.numero += 1;
                    assert!(self.corps.insert(cle, self.numero).is_none());
                    let mut l = vec![1., self.numero as f64];
                    l.extend(pose);
                    for b in boites(familial) {
                        l.extend(b.demi.into_iter().chain(b.centre));
                    }
                    l.extend([FROTTEMENT, RESTITUTION]);
                    l
                }
                Consigne::Viser { cle, pose } => {
                    let mut l = vec![2., self.corps[&cle] as f64];
                    l.extend(pose);
                    l
                }
                Consigne::Retirer { cle } => {
                    vec![
                        3.,
                        self.corps.remove(&cle).expect("corps retiré deux fois") as f64,
                    ]
                }
            });
        }
    }
    fn etape(&mut self, e: &Etape) {
        if let Some(l) = e.lot {
            self.numero += 1;
            self.journal.push(vec![
                4.,
                f64::from(l.nappe.sol()),
                l.nappe.frottement(),
                l.sommets.len() as f64,
                f64::from(l.sommets[0]),
                f64::from(l.sommets[l.sommets.len() - 1]),
            ]);
        }
        if e.dernier {
            self.journal.push(vec![5.]);
        }
    }
    fn rendre(&mut self, flux: &mut Flux) {
        flux.n(self.journal.len());
        flux.0.extend(self.journal.drain(..).flatten());
    }
}

fn options(a: &[f64]) -> Options {
    let d = Options::default();
    let ou = |v: f64, defaut: f64| if v.is_nan() { defaut } else { v };
    Options {
        derriere: ou(a[0], d.derriere),
        devant: ou(a[1], d.devant),
        max_segments: ou(a[2], d.max_segments),
    }
}
fn defini(v: f64) -> Option<f64> {
    (!v.is_nan()).then_some(v)
}

struct Banc {
    maths: Maths,
    decor: bool,
    routes: HashMap<u32, Route>,
    generateur: Option<Generateur>,
    seance: Option<Seance>,
    pret: Option<Pret>,
    fenetre: Option<Fenetre>,
    trafic: Option<(CircuitFenetre, Trafic)>,
    scene: Scene,
    natif: Option<Natif>,
    flux: Flux,
}
/// Conduite native : la fenêtre roulée et ce qui la suit.
struct Natif {
    generateur: Generateur,
    livraison: Livraison,
    conduite: Conduite,
    trafic: Trafic,
    table: Vec<f64>,
    parcouru: Parcouru,
    s: f64,
    d: f64,
    horloge: f64,
    lancement: f64,
    pose: [f64; 3],
}
fn monter(l: &Livraison, tailles: &[f64]) -> Montage {
    let faces = std::array::from_fn(|i| {
        (0..9 * tailles[i] as usize)
            .map(|k| (i as f64 + k as f64 * 0.25) as f32)
            .collect()
    });
    Montage::nouveau(l.longueur, l.origine, faces).expect("montage")
}
impl Natif {
    /// La voiture prend place dans le monde.
    fn poser(&mut self) {
        self.pose = self.livraison.circuit.parcours.point(self.s, self.d, 0.);
    }
    fn rouler(&mut self, scene: &mut Scene) {
        let p = &self.livraison.circuit.parcours;
        let origine = self.livraison.origine;
        let consignes = (self.trafic).actualiser(p, origine, self.horloge, &[self.s], &[self.pose]);
        scene.civils(consignes);
    }
    fn transmettre(&mut self, suite_prete: bool) {
        let mut vue = Vue {
            parcouru: &mut self.parcouru,
            horloge: self.horloge,
            s: self.s,
            d: self.d,
            lancement: self.lancement,
            suite_prete,
            origine: self.livraison.origine,
            stations: &self.livraison.prevues,
            trafic: &self.trafic,
        };
        self.conduite.transmettre(&mut vue, &mut self.table);
    }
    fn station(&self) -> Option<&Stands> {
        station(&self.livraison.prevues, self.s).map(|(_, st)| st)
    }
}

impl Banc {
    fn route(&mut self, graine: f64) -> &mut Route {
        let (graine, maths) = (graine as u32, self.maths);
        (self.routes.entry(graine)).or_insert_with(|| Route::nouvelle(graine, maths))
    }
    fn neuve(&self, graine: f64) -> Route {
        let mut route = Route::nouvelle(graine as u32, self.maths);
        route.decor = self.decor;
        route
    }
    fn avancer_montage(&mut self, montage: &mut Montage, pas: usize) {
        for _ in 0..pas {
            let reste = montage.avancer().map(|e| {
                self.scene.etape(&e);
                !e.dernier
            });
            self.flux.oui(reste == Some(true));
        }
    }
    fn finir_montage(&mut self, montage: &mut Montage) {
        while let Some(e) = montage.avancer() {
            self.scene.etape(&e);
        }
    }

    fn executer(&mut self, code: u32, a: &[f64]) {
        match code {
            1 => {
                let t = self.route(a[0]).troncon(a[1] as u32);
                let (p, d, f) = (&t.profil, &t.deplacement, &mut self.flux);
                f.texte(p.theme);
                f.texte(p.biome.id());
                f.num([f64::from(p.k), p.longueur, p.largeur, p.degagement]);
                f.n(t.points.len());
                for q in &t.points {
                    f.num([q.x, q.y, q.z, q.cap, q.s]);
                }
                f.oui(t.saut.is_some());
                if let Some(z) = &t.saut {
                    f.num([z.debut, z.sommet, z.fin, z.hauteur]);
                    f.num([z.i_debut, z.i_sommet, z.i_fin].map(|i| i as f64));
                }
                f.num([d.dx, d.dy, d.dz, d.dcap]);
            }
            2 => {
                for k in &a[1..] {
                    let b = self.route(a[0]).etat_bord(*k as u32);
                    self.flux.num([b.x, b.y, b.z, b.cap]);
                }
            }
            3 => {
                let liste = self.route(a[0]).stations_entre(a[1], a[2]);
                self.flux.n(liste.len());
                liste.iter().for_each(|s| self.flux.station(Some(s)));
                self.flux.station(station_active(a[3], &liste).as_ref());
            }
            4 if self.decor => {
                // Le générateur natif n'a pas de décor : ses fenêtres prennent ici le soleil de la route.
                let (g, l) = Generateur::avec(self.neuve(a[0])).expect("fenêtre");
                self.flux.livraison(&l);
                self.generateur = Some(g);
            }
            4 => {
                let (g, l) = Generateur::creer(a[0] as u32, self.maths).expect("fenêtre");
                self.flux.livraison(&l);
                self.generateur = Some(g);
            }
            5 => {
                let l = self.generateur.as_mut().expect("générateur").suivante();
                self.flux.livraison(&l.expect("fenêtre suivante"));
            }
            6 => {
                let s = Seance::creer(self.neuve(a[0]), options(&a[1..])).expect("séance");
                self.flux
                    .num([a[0], s.checkpoints.len() as f64, s.prochain_checkpoint]);
                self.flux.circuit(&s.porteur.borrow());
                self.seance = Some(s);
                self.pret = None;
            }
            7 => {
                let s = self.seance.as_mut().expect("séance");
                let avant = s.porteur.clone();
                let origine = avant.borrow().s_origine;
                let positions: Vec<f64> = a[3..].iter().map(|x| x - origine).collect();
                let web = (a[1] != 0.).then_some(FluxWeb {
                    pret: self.pret.as_ref(),
                    en_preparation: a[2] != 0.,
                });
                let change = s.avancer(&positions, a[0], web).expect("séance");
                let f = &mut self.flux;
                f.oui(change);
                f.oui(Rc::ptr_eq(&avant, &s.porteur));
                f.oui(Rc::ptr_eq(&s.c, &s.porteur));
                f.oui(Rc::ptr_eq(&s.c, &s.fenetre.c));
                f.n(s.checkpoints.len());
                f.num([
                    s.prochain_checkpoint,
                    s.t_depuis_glissement,
                    s.s_joueur.unwrap_or(f64::NAN),
                ]);
                let cp = s.checkpoints.last().expect("checkpoint");
                f.num([cp.s]);
                f.texte(&cp.nom);
                f.station(s.station.as_ref());
                f.bornes(&s.fenetre.bornes);
                f.num([s.fenetre.plafond_segments()]);
                if change {
                    f.circuit(&s.porteur.borrow());
                }
            }
            8 => {
                let s = self.seance.as_mut().expect("séance");
                let origine = s.porteur.borrow().s_origine;
                let positions: Vec<f64> = a.iter().map(|x| x - origine).collect();
                let p = s.anticiper(&positions);
                self.flux.oui(p.is_some());
                if let Some(p) = p {
                    self.flux.texte(&p.cle());
                    self.flux.num([f64::from(p.graine)]);
                    self.flux.bornes(&p.bornes);
                    self.flux.station(p.station.as_ref());
                    let pret = p.preparer(&mut s.fenetre.route).expect("préparation");
                    self.flux.circuit(&pret.c.borrow());
                    self.pret = Some(pret);
                }
            }
            9 => {
                let s = self.seance.as_mut().expect("séance");
                let origine = s.porteur.borrow().s_origine;
                let m = s.meteo_cible();
                self.flux.texte(m.phase.id());
                self.flux.oui(m.neige);
                self.flux.texte(s.meteo_biome.expect("biome").id());
                for x in a {
                    self.flux.lieu(s.biome_a(x - origine));
                }
            }
            10 => {
                let f = Fenetre::creer(self.neuve(a[0]), options(&a[1..])).expect("fenêtre");
                self.flux.bornes(&f.bornes);
                self.flux.circuit(&f.c.borrow());
                self.fenetre = Some(f);
            }
            11 => {
                let f = self.fenetre.as_mut().expect("fenêtre");
                let avant = f.c.clone();
                let c = f.avancer(a).expect("fenêtre");
                let meme = Rc::ptr_eq(&avant, &c);
                self.flux.oui(meme);
                self.flux.bornes(&f.bornes);
                self.flux.num([f.plafond_segments()]);
                if !meme {
                    self.flux.circuit(&c.borrow());
                }
            }
            12 => {
                let f = self.fenetre.as_ref().expect("fenêtre");
                let p = f.planifier(&a[1..], defini(a[0]));
                self.flux.bornes(&p.bornes);
                self.flux.num([p.plafond_segments]);
                self.flux.oui(p.change);
            }
            13 => {
                let f = self.fenetre.as_mut().expect("fenêtre");
                for &s in a {
                    self.flux.stands(f.station_active(s).as_ref());
                    self.flux.num([f.s_absolu(s), f.s_fenetre(s)]);
                }
            }
            14 => {
                let c = self.fenetre.as_ref().expect("fenêtre").c.borrow().clone();
                self.trafic = Some((c, Trafic::nouveau(a[0] as u32)));
                self.scene = Scene::default();
            }
            15 => self.circuler(a),
            16 => {
                let c = self.fenetre.as_ref().expect("fenêtre").c.borrow().clone();
                self.trafic.as_mut().expect("trafic").0 = c;
            }
            17 => {
                for familial in [false, true] {
                    for (i, piece) in modele(familial).iter().enumerate() {
                        self.flux.texte(&nom_forme(familial, i));
                        self.flux.n(piece.len());
                        self.flux.0.extend(piece.iter().flatten().flatten());
                    }
                }
            }
            20 => self.partir(a),
            21 => self.conduire(a),
            22 => self.basculer(a),
            _ => panic!("demande inconnue {code}"),
        }
    }

    fn circuler(&mut self, a: &[f64]) {
        let (c, trafic) = self.trafic.as_mut().expect("trafic");
        let p = &c.parcours;
        let [temps, nv, ne, mode, dx, dz, rayon] = a[..7].try_into().expect("circulation");
        let [px, _, pz] = p.point(a[7], a[8], 0.);
        let (cx, cz) = (px + dx, pz + dz);
        let (voitures, evites) = a[7..].split_at(3 * nv as usize);
        let mut joueurs = Vec::new();
        let mut poses = Vec::new();
        for v in voitures.chunks_exact(3) {
            let drapeaux = v[2] as u32;
            if drapeaux & 3 != 0 {
                joueurs.push(v[0]);
            }
            if drapeaux & 4 == 0 {
                poses.push(if drapeaux & 8 != 0 {
                    [f64::NAN; 3]
                } else {
                    p.point(v[0], v[1], 0.)
                });
            }
        }
        let consignes = trafic.actualiser(p, c.s_origine, temps, &joueurs, &poses);
        self.scene.civils(consignes);
        self.scene.rendre(&mut self.flux);
        assert_eq!(evites.len(), 3 * ne as usize);
        for q in evites.chunks_exact(3) {
            let ligne = trafic.eviter(c.s_origine, q[0], q[1], q[2]);
            self.flux.num([ligne]);
        }
        if mode != 0. {
            let cadre = |[x, _, z]: [f64; 3], r: f64| {
                ((x - cx) * (x - cx) + (z - cz) * (z - cz)).sqrt() - r < rayon
            };
            let visible: Option<&dyn Fn([f64; 3], f64) -> bool> =
                if mode == 1. { None } else { Some(&cadre) };
            let objets = trafic.dessiner(p, c.s_origine, visible);
            self.flux.n(objets.len());
            for o in &objets {
                self.flux.texte(&o.forme());
                self.flux.num(o.p);
                self.flux.num(o.r);
                self.flux.num(o.taille);
                self.flux.num(o.couleur);
                self.flux
                    .num([o.matiere, f64::from(o.vitre), o.alpha, o.emission]);
            }
        }
        self.flux.trafic(trafic);
    }

    fn partir(&mut self, a: &[f64]) {
        let (generateur, livraison) =
            Generateur::creer(a[0] as u32, self.maths).expect("première fenêtre");
        self.scene = Scene::default();
        let mut montage = monter(&livraison, &a[1..6]);
        self.avancer_montage(&mut montage, a[6] as usize);
        self.scene.rendre(&mut self.flux);
        let refus = montage.verifier(livraison.longueur + 1., 0.).unwrap_err();
        self.flux.texte(&refus.to_string());
        montage.verifier(livraison.longueur, 0.).expect("montage");
        self.finir_montage(&mut montage);
        self.scene.rendre(&mut self.flux);
        self.flux
            .num([montage.triangles_sol, montage.triangles_obstacles]);
        let nappes = [
            Nappe::Piste,
            Nappe::Vibreur,
            Nappe::Terrain,
            Nappe::Glissiere,
            Nappe::Portique,
        ];
        for (i, nappe) in nappes.into_iter().enumerate() {
            for _ in 0..(a[1 + i] as usize).div_ceil(512) {
                self.flux.texte(nappe.genre());
                self.flux.texte(nappe.surface().unwrap_or(""));
            }
        }
        self.flux.num([HABILETE]);
        let mut natif = Natif {
            trafic: Trafic::nouveau(a[0] as u32),
            generateur,
            livraison,
            conduite: Conduite::default(),
            table: vec![7.; 1055],
            parcouru: Parcouru {
                s_max: 0.,
                restant: 60.,
                checkpoint: -1,
                cause: None,
            },
            s: 0.,
            d: 0.,
            horloge: 0.,
            lancement: 220.,
            pose: [0.; 3],
        };
        (natif.conduite).ajouter_portiques(0., natif.livraison.longueur);
        natif.poser();
        natif.rouler(&mut self.scene);
        self.flux.colonne(&natif.conduite.portiques);
        self.flux.stands(natif.station());
        self.natif = Some(natif);
    }
    fn conduire(&mut self, a: &[f64]) {
        let n = self.natif.as_mut().expect("conduite");
        let drapeaux = a[6] as u32;
        let mut j = Joueur {
            s: a[0],
            d: a[1],
            v: a[2],
            psi: a[3],
            gaz: a[4],
            rapport: a[5],
            abandon: drapeaux & 1 != 0,
            fini: drapeaux & 2 != 0,
            recuperation: drapeaux & 4 != 0,
            stands: drapeaux & 8 != 0,
        };
        n.horloge = a[7];
        n.lancement = a[11];
        n.parcouru = Parcouru {
            s_max: a[13],
            restant: a[8],
            checkpoint: a[9] as i32,
            cause: [
                None,
                Some(Cause::Panne),
                Some(Cause::Feu),
                Some(Cause::Temps),
            ][a[10] as usize],
        };
        for &k in &a[14..] {
            n.conduite
                .choc(["glissiere", "vehicule-civil", "arbre", ""][k as usize]);
        }
        let largeur = n.livraison.circuit.parcours.largeur;
        let secours = (n.conduite).suivre(self.maths, &mut j, largeur, a[12] != 0.);
        self.flux.num([if secours { 1001. } else { 0. }, j.s]);
        (n.s, n.d) = (j.s, j.d);
        n.poser();
        n.rouler(&mut self.scene);
        self.scene.rendre(&mut self.flux);
        n.transmettre(false);
        self.flux.num([n.parcouru.s_max]);
        self.flux.colonne(&n.table);
    }
    fn basculer(&mut self, a: &[f64]) {
        let mut n = self.natif.take().expect("conduite");
        let suivante = n.generateur.suivante().expect("fenêtre suivante");
        let mut montage = monter(&suivante, a);
        self.avancer_montage(&mut montage, a[5] as usize);
        n.transmettre(montage.pret());
        self.flux.num([n.table[40]]);
        self.scene.rendre(&mut self.flux);
        self.finir_montage(&mut montage);
        n.s = a[6];
        // Le changement de fenêtre garde la pose : le monde ne bouge pas.
        n.poser();
        let (mut avant, mut service) = (a[6] - 1., a[7]);
        let ancienne = n.livraison.origine;
        (n.conduite).basculer(
            ancienne,
            &montage,
            &mut [&mut n.s, &mut avant, &mut service],
        );
        n.livraison = suivante;
        let graine = n.livraison.circuit.parcours.graine.expect("graine");
        // Le monde neuf reçoit une circulation neuve, aux mêmes créneaux. L'ancien emporte ses corps.
        n.trafic = Trafic::nouveau(graine);
        self.scene.corps.clear();
        n.rouler(&mut self.scene);
        self.scene.rendre(&mut self.flux);
        self.flux.num([n.s, avant, service]);
        self.flux.colonne(&n.conduite.portiques);
        self.flux.stands(n.station());
        self.flux.trafic(&n.trafic);
        self.natif = Some(n);
    }
}

fn ecrire(sortie: &str, mut flux: Flux) {
    let nombre = flux.0.len();
    for v in &mut flux.0 {
        if v.is_nan() {
            *v = f64::from_bits(0x7ff8_0000_0000_0000);
        }
    }
    let octets: Vec<u8> = flux.0.iter().flat_map(|v| v.to_le_bytes()).collect();
    std::fs::write(sortie, octets).expect("sortie");
    println!("Rust : {nombre} nombres");
}

/// Fenêtres du client natif, dans l'ordre de `route-sans-fin-client.mm`.
fn client(graine: u32, nombre: usize, sortie: &str) {
    let mut flux = Flux::default();
    let mut suite = None;
    for i in 0..nombre {
        let l = match suite.as_mut() {
            None => {
                let (p, l) = Preparation::demarrer(graine, Maths::Systeme).expect("départ");
                suite = Some(p);
                l
            }
            Some(p) => {
                if i % 2 == 0 {
                    while !p.prete() {
                        std::thread::yield_now();
                    }
                }
                p.suivante().expect("suite")
            }
        };
        let f = client::Fenetre::try_from(l).expect("fenêtre du client");
        let p = &f.piste;
        flux.num([f64::from(p.longueur), f.origine, f.bascule, f.checkpoint]);
        flux.n(p.points.len());
        for (q, c) in p.points.iter().zip(&p.consignes) {
            flux.num(
                [
                    q.x,
                    q.y,
                    q.z,
                    q.demi_largeur,
                    q.droit_x,
                    q.droit_y,
                    q.droit_z,
                    q.distance,
                    c[0],
                    c[1],
                ]
                .map(f64::from),
            );
        }
        flux.n(p.paysages.len());
        for (fin, theme) in &p.paysages {
            flux.num([f64::from(*fin)]);
            flux.texte(theme);
        }
        flux.n(f.troncons.len());
        for t in &f.troncons {
            flux.num([t.debut, t.fin]);
            flux.lieu((t.biome, t.theme));
        }
        flux.n(p.stations.len());
        for s in &p.stations {
            flux.num(
                [
                    s.debut, s.fin, s.garage0, s.garage1, s.cote, s.mur0, s.mur1, s.d_mur, s.s_box,
                    s.d_box, s.d, s.demi, s.d_fond, s.vitesse,
                ]
                .map(f64::from),
            );
        }
        flux.texte(&f.description);
        flux.colonne(&f.colonnes);
    }
    ecrire(sortie, flux);
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args[0] == "client" {
        let nombre = |i: usize| args[i].parse::<u32>().expect("nombre");
        return client(nombre(1), nombre(2) as usize, &args[3]);
    }
    let brut = std::fs::read(&args[1]).expect("entrées");
    let e: Vec<f64> = brut
        .chunks_exact(8)
        .map(|b| f64::from_le_bytes(b.try_into().expect("huit octets")))
        .collect();
    let mut banc = Banc {
        maths: if args[0] == "node" {
            Maths::V8
        } else {
            Maths::Systeme
        },
        decor: args.get(3).is_some(),
        routes: HashMap::new(),
        generateur: None,
        seance: None,
        pret: None,
        fenetre: None,
        trafic: None,
        scene: Scene::default(),
        natif: None,
        flux: Flux::default(),
    };
    let mut i = 0;
    while i < e.len() {
        let fin = i + 2 + e[i + 1] as usize;
        banc.executer(e[i] as u32, &e[i + 2..fin]);
        i = fin;
    }
    ecrire(&args[2], banc.flux);
}
