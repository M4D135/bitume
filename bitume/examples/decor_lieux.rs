//! Banc des décors de lieux : rejoue les appels notés par `controles/decor-lieux-ref.js` et écrit le même flux.
//!   decor_lieux node|systeme ENTRÉES SORTIE
use bitume::circuit::*;
use bitume::decor::lieux::arche::Face;
use bitume::decor::lieux::{Lieux, destinations, pyramide_pour};
use bitume::decor::ovale::{self, palmiers};
use bitume::decor::paysages::{baikal, cimes, coniferes, lagon, secteurs};
use bitume::decor::{
    Cadre, Limites, Lointain, Lot, Marqueur, Masque, Nappe, Objet, Outils, Proche, Terrain,
    Triangle, batiments,
};
use std::cell::{Cell, RefCell};
use std::rc::Rc;
use std::sync::Arc;

struct Flux(Vec<f64>);
impl Flux {
    fn num(&mut self, v: impl IntoIterator<Item = f64>) {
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
    fn suite<T: Copy + Into<f64>>(&mut self, v: &[T]) {
        self.n(v.len());
        self.0.extend(v.iter().map(|&v| v.into()));
    }
    fn objet(&mut self, o: &Objet) {
        let ou = |v: Option<f64>| v.unwrap_or(f64::NAN);
        self.texte(&o.forme);
        self.num([o.p, o.s, o.r].concat());
        self.num([o.mat]);
        self.num(o.couleur);
        self.num([ou(o.emission)]);
        for t in [
            o.collision,
            o.architecture,
            o.partie,
            o.lieu,
            o.lieu_cimes,
            o.ovale_forges,
            o.essence_alpine,
        ] {
            self.texte(t.unwrap_or_default());
        }
        let masque = match o.masque_herbier {
            None => 0.,
            Some(Masque::Objet) => 1.,
            Some(Masque::Cylindre) => 2.,
        };
        self.num([masque, ou(o.bois_arbre.map(f64::from)), ou(o.hauteur_arbre)]);
        self.oui(o.emprise_faune.is_some());
        if let Some(e) = o.emprise_faune {
            self.num([e.p, e.s, e.r].concat());
        }
        self.oui(o.mobile.is_some());
        if let Some(m) = o.mobile {
            self.texte(m.genre);
            self.num([m.masse]);
        }
        self.oui(o.solide.is_some());
        if let Some(s) = &o.solide {
            self.texte(s.genre);
            self.n(s.groupe as usize);
            self.texte(s.surface.unwrap_or_default());
            self.oui(s.maillage.is_some());
            if let Some(m) = &s.maillage {
                self.suite(&m.sommets);
                self.suite(&m.indices);
            }
        }
    }
    fn objets(&mut self, objets: &[Objet]) {
        self.n(objets.len());
        objets.iter().for_each(|o| self.objet(o));
    }
    fn lot(&mut self, lot: &Lot) {
        self.num([lot.x, lot.z]);
        self.objets(&lot.objets);
        self.loin(&lot.loin);
    }
    fn loin(&mut self, loin: &[Lointain]) {
        self.n(loin.len());
        for l in loin {
            match l {
                Lointain::Meme(i) => self.n(*i),
                Lointain::Propre(o) => {
                    self.num([-1.]);
                    self.objet(o);
                }
            }
        }
    }
    fn batiment(&mut self, b: &batiments::Batiment) {
        self.num([0., 0.]);
        self.objets(&b.objets);
        self.loin(&b.loin);
    }
    fn marqueurs(&mut self, marqueurs: &[Marqueur]) {
        self.n(marqueurs.len());
        for m in marqueurs {
            self.texte(&m.nom);
            self.texte(m.genre);
            self.num(m.p);
            self.num([m.rayon, m.hauteur]);
        }
    }
    fn triangles(&mut self, t: &[Triangle]) {
        self.n(t.len());
        self.num(t.iter().flatten().flatten().copied());
    }
    fn nappe(&mut self, n: &Nappe) {
        self.suite(&n.sommets);
        self.suite(&n.indices);
        self.num(n.centre);
        self.num([n.rayon]);
        self.oui(n.teinte_lisse);
        self.texte(n.genre);
    }
    fn place(&mut self, p: Option<lagon::Place>) {
        self.num(p.map_or([f64::NAN; 4], |p| [p.x, p.y, p.z, p.cap]));
    }
    fn cadre(&mut self, f: &Cadre) {
        self.num([f.i as f64, f.s, f.x, f.y, f.z, f.a]);
        self.num(f.t);
        self.num(f.r);
        self.num([f.devers, f.k]);
    }
    fn tribune(&mut self, t: &ovale::Tribune) {
        self.num([
            t.s,
            t.x,
            t.y,
            t.z,
            t.a,
            t.cote,
            t.recul,
            t.longueur,
            f64::from(t.marches),
            t.profondeur,
            t.haut,
        ]);
        self.num(t.toit);
        self.oui(t.couvert);
        self.num([t.socle.unwrap_or(f64::NAN)]);
    }
}

struct Entrees {
    v: Vec<f64>,
    i: usize,
}
impl Entrees {
    fn num(&mut self) -> f64 {
        self.i += 1;
        self.v[self.i - 1]
    }
    fn nums<const N: usize>(&mut self) -> [f64; N] {
        std::array::from_fn(|_| self.num())
    }
    fn n(&mut self) -> usize {
        self.num() as usize
    }
    fn oui(&mut self) -> bool {
        self.num() != 0.
    }
    fn option(&mut self) -> Option<f64> {
        Some(self.num()).filter(|v| !v.is_nan())
    }
    fn suite(&mut self) -> Vec<f64> {
        let n = self.n();
        self.i += n;
        self.v[self.i - n..self.i].to_vec()
    }
    fn texte(&mut self) -> String {
        let mots: Vec<u16> = self.suite().iter().map(|&v| v as u16).collect();
        String::from_utf16(&mots).unwrap()
    }
    fn statique(&mut self) -> &'static str {
        self.texte().leak()
    }
    fn proche(&mut self) -> Proche {
        let i = self.num();
        let d = self.num();
        Proche {
            i: (i >= 0.).then_some(i as usize),
            d,
        }
    }
    fn ouvrages(&mut self) -> Vec<Ouvrage> {
        (0..self.n())
            .map(|_| Ouvrage {
                id: String::new(),
                genre: self.statique(),
                nom: self.statique(),
                cote: self.statique(),
                debut: self.num(),
                fin: self.num(),
                mur: self.num(),
                hauteur: self.num(),
            })
            .collect()
    }
    fn stands(&mut self) -> Stands {
        let [
            cote,
            retrait,
            raccord,
            debut,
            fin,
            garage0,
            garage1,
            vitesse,
            d,
            demi,
            d_mur,
            mur0,
            mur1,
            s_box,
            d_box,
            demi_box,
            d_fond,
        ] = self.nums();
        Stands {
            cote,
            detachee: false,
            retrait,
            raccord,
            debut,
            fin,
            garage0,
            garage1,
            vitesse,
            d,
            demi,
            d_mur,
            mur0,
            mur1,
            s_box,
            d_box,
            demi_box,
            d_fond,
        }
    }
    fn circuit(&mut self, modele: &Parcours) -> Circuit {
        let mut c = modele.clone();
        c.id = self.texte();
        c.theme = self.texte();
        c.partition = self.statique();
        c.graine = self.option().map(|g| g as u32);
        c.genre = [Genre::Genere, Genre::TraceExplicite, Genre::TraceDirige][self.n()];
        c.ouvert = self.oui();
        [c.longueur, c.pas] = self.nums();
        c.n = self.n();
        [c.largeur, c.limite, c.depart, c.arrivee] = self.nums();
        for k in [
            &mut c.x,
            &mut c.y,
            &mut c.z,
            &mut c.cap,
            &mut c.courbure,
            &mut c.pente,
            &mut c.devers,
            &mut c.ligne,
            &mut c.vitesse,
            &mut c.largeur_g,
            &mut c.largeur_d,
            &mut c.limite_g,
            &mut c.limite_d,
        ] {
            *k = self.suite().into();
        }
        c.stands = self.oui().then(|| self.stands());
        c.tunnel = self.ouvrages().pop();
        c.couverts = self.ouvrages();
        c.ponts = self.ouvrages();
        c.bords = self.ouvrages();
        c.lieux = (0..self.n())
            .map(|_| {
                let [_, debut] = self.nums();
                Lieu {
                    nom: "",
                    court: "",
                    categorie: "",
                    debut,
                    fin: f64::NAN,
                    s: f64::NAN,
                    x: f64::NAN,
                    z: f64::NAN,
                }
            })
            .collect();
        let fenetre = self.oui();
        let troncons: Vec<_> = (0..self.n())
            .map(|_| secteurs::Troncon {
                theme: self.texte(),
                debut: self.num(),
                fin: self.num(),
                graine: self.option().map(|g| g as u32),
            })
            .collect();
        let decoupage = secteurs::Secteurs::nouveau(&c, &troncons).map(Arc::new);
        let portions = decoupage
            .as_ref()
            .map(|d| secteurs::portions(&c, &troncons, d, fenetre))
            .unwrap_or_default();
        Circuit {
            c,
            decoupage,
            portions,
        }
    }
    fn nappes(&mut self) -> Vec<Nappe> {
        (0..self.n())
            .map(|_| Nappe {
                genre: self.statique(),
                centre: self.nums(),
                rayon: self.num(),
                sommets: self.suite().iter().map(|&v| v as f32).collect(),
                indices: self.suite().iter().map(|&v| v as u32).collect(),
                teinte_lisse: false,
            })
            .collect()
    }
}

struct Circuit {
    c: Parcours,
    decoupage: Option<Arc<secteurs::Secteurs>>,
    portions: Vec<secteurs::Secteur>,
}
impl Circuit {
    fn secteur(&self, e: &mut Entrees) -> Option<&secteurs::Secteur> {
        e.oui().then(|| {
            let theme = e.texte();
            let n = e.n();
            let premier = e.num() as i64;
            let egal =
                |s: &&secteurs::Secteur| s.theme == theme && s.n == n && s.indice(0., 0) == premier;
            self.portions.iter().find(egal).expect("secteur inconnu")
        })
    }
}
/// Nappes du relief, puis nappes de la route.
type Sol = [Vec<Nappe>; 2];
/// Terrain et index de l'axe rejoués : chaque question s'écrit, la réponse suivante du journal la suit.
struct Rejeu<'a> {
    sortie: &'a RefCell<Flux>,
    journal: Vec<f64>,
    lu: Cell<usize>,
    sol: Option<&'a Sol>,
    niveau_eau: Option<f64>,
    lagon: Option<lagon::Reperes>,
}
impl Rejeu<'_> {
    fn reponse(&self) -> f64 {
        let i = self.lu.replace(self.lu.get() + 1);
        *self.journal.get(i).expect("question de trop")
    }
    fn interroger(&self, x: f64, z: f64, portee: f64) -> Proche {
        self.sortie.borrow_mut().num([x, z, portee]);
        let (i, d) = (self.reponse(), self.reponse());
        Proche {
            i: (i >= 0.).then_some(i as usize),
            d,
        }
    }
}
impl Drop for Rejeu<'_> {
    fn drop(&mut self) {
        if !std::thread::panicking() {
            assert_eq!(self.lu.get(), self.journal.len(), "questions oubliées");
        }
    }
}
impl Terrain for Rejeu<'_> {
    fn sol(&self, x: f64, z: f64) -> f64 {
        self.sortie.borrow_mut().num([x, z]);
        self.reponse()
    }
    fn niveau_eau(&self) -> Option<f64> {
        self.niveau_eau
    }
    fn nappes(&self) -> Option<&[Nappe]> {
        self.sol.map(|s| &s[0][..])
    }
    fn nappes_route(&self) -> &[Nappe] {
        self.sol.map_or(&[], |s| &s[1])
    }
    fn lagon(&self) -> Option<&lagon::Reperes> {
        self.lagon.as_ref()
    }
    fn niveau_eau_a(&self, x: f64, z: f64) -> f64 {
        self.sol(x, z)
    }
}

struct Banc {
    m: Maths,
    e: Entrees,
    sortie: RefCell<Flux>,
    lieux: Rc<Lieux>,
    modele: Parcours,
    circuits: Vec<&'static Circuit>,
    sols: Vec<Sol>,
    pont: Option<destinations::Pont>,
    rive: Option<baikal::Plan>,
    littoral: Option<ovale::Littoral<'static>>,
    tribunes: Vec<ovale::Tribune>,
}
impl Banc {
    fn circuit(&mut self) -> &'static Circuit {
        self.circuits[self.e.n()]
    }
    fn journal(&mut self) -> Rejeu<'_> {
        let t = self.e.num();
        if self.e.oui() {
            let sol = [self.e.nappes(), self.e.nappes()];
            self.sols.push(sol);
        }
        Rejeu {
            sortie: &self.sortie,
            journal: self.e.suite(),
            lu: Cell::new(0),
            sol: (t >= 0.).then(|| &self.sols[t as usize]),
            niveau_eau: None,
            lagon: None,
        }
    }
    /// Lieux, destinations ou Route-des-Cimes, avec les outils de l'assemblage.
    fn poser(&mut self, code: usize) {
        let circuit = self.circuit();
        let c = &circuit.c;
        let (g, d) = (self.e.suite(), self.e.suite());
        let (leger, neige) = (self.e.oui(), self.e.oui());
        let niveau_eau = self.e.option();
        let secteur = circuit.secteur(&mut self.e);
        let lagon = self.e.oui().then(|| {
            let mut place = || {
                let [x, y, z, cap] = self.e.nums();
                (!x.is_nan()).then_some(lagon::Place { x, y, z, cap })
            };
            lagon::Reperes {
                rive: place(),
                mouillage: place(),
            }
        });
        let procedurales = code == 42 && self.e.oui();
        let lieux = Rc::clone(&self.lieux);
        let pont = self.pont;
        let mut rejeu = self.journal();
        rejeu.niveau_eau = niveau_eau;
        rejeu.lagon = lagon;
        let sortie = rejeu.sortie;
        let mut outils = Outils {
            terrain: &rejeu,
            limites: Limites { g: &g, d: &d },
            interroger: &|x, z, portee| rejeu.interroger(x, z, portee),
            leger,
            neige,
            secteur,
            ajouter: &mut |lot| sortie.borrow_mut().lot(&lot),
        };
        match code {
            10 => {
                let marqueurs = lieux.poser(c, outils);
                sortie.borrow_mut().marqueurs(&marqueurs);
            }
            11 => {
                let marqueurs = lieux.poser_destination(c, &mut outils, pont.as_ref());
                let mut s = sortie.borrow_mut();
                s.oui(marqueurs.is_some());
                if let Some(m) = marqueurs {
                    s.marqueurs(&m);
                }
            }
            _ => {
                let Some(plan) = cimes::Plan::nouveau(c) else {
                    return sortie.borrow_mut().oui(false);
                };
                {
                    let pose = plan.poser(&mut outils, procedurales);
                    let mut s = sortie.borrow_mut();
                    s.oui(true);
                    s.n(pose.objets_pont);
                    s.num([c.ponts[0].debut, c.ponts[0].fin]);
                    s.texte(c.ponts[0].nom);
                    let ([x, y, z], objets) = pose.refuge.unwrap();
                    s.num([x, y, z]);
                    s.n(objets);
                    s.n(plan.corniches().count());
                    for v in plan.corniches() {
                        s.texte(v.nom);
                        s.num([v.debut, v.fin]);
                    }
                }
            }
        }
    }
    fn site(&mut self) -> batiments::Site {
        let [x, z, sol, a] = self.e.nums();
        let graine = self.e.option().unwrap_or(0.) as u32;
        batiments::Site {
            x,
            z,
            sol,
            a,
            graine,
        }
    }
    fn lagon(&mut self) {
        let circuit = self.circuit();
        let c = &circuit.c;
        let decoupage = circuit.decoupage.as_ref().unwrap();
        {
            let mut s = self.sortie.borrow_mut();
            s.n(decoupage.plages.len());
            for p in &decoupage.plages {
                s.num([p.debut, p.fin]);
                s.texte(&p.theme);
            }
            s.suite(&decoupage.indices);
        }
        // Le journal précède la grille.
        let t = self.e.num();
        assert!(t < 0. && !self.e.oui());
        let journal = self.e.suite();
        let [x0, z0] = self.e.nums();
        let (nx, nz, pas, alterne) = (self.e.n(), self.e.n(), self.e.num(), self.e.oui());
        let mut hauteurs: Vec<f32> = self.e.suite().iter().map(|&v| v as f32).collect();
        let distances: Vec<f32> = self.e.suite().iter().map(|&v| v as f32).collect();
        let poids_sol: Vec<u8> = self.e.suite().iter().map(|&v| v as u8).collect();
        let points = self.e.suite();
        let rejeu = Rejeu {
            sortie: &self.sortie,
            journal,
            lu: Cell::new(0),
            sol: None,
            niveau_eau: None,
            lagon: None,
        };
        let mut grille = lagon::Grille {
            x0,
            z0,
            nx,
            nz,
            pas,
            hauteurs: &mut hauteurs,
            distances: &distances,
            poids_sol: &poids_sol,
            alterne,
        };
        let interroger = |x, z, portee| rejeu.interroger(x, z, portee);
        let lagon = lagon::construire(c, decoupage, &interroger, &mut grille);
        let mut s = self.sortie.borrow_mut();
        s.suite(&hauteurs);
        s.oui(lagon.is_some());
        let Some(l) = lagon else {
            return;
        };
        let q = l.site;
        s.num([q.x, q.z, q.s, q.cap, q.tx, q.tz, q.niveau]);
        s.place(l.reperes.rive);
        s.place(l.reperes.mouillage);
        s.nappe(&l.eau);
        for p in points.chunks_exact(2) {
            let (x, z) = (p[0], p[1]);
            let i = ((x - x0) / pas).floor() as i64;
            let j = ((z - z0) / pas).floor() as i64;
            s.num([l.niveau_eau_a(x, z), l.niveau_habitat_a(x, z)]);
            s.oui(l.contient_cellule(i, j));
            s.num([l.sable(i, j)]);
        }
    }

    fn executer(&mut self) {
        let m = self.m;
        let code = self.e.n();
        match code {
            1 => {
                let circuit = self.e.circuit(&self.modele);
                self.circuits.push(Box::leak(Box::new(circuit)));
            }
            2 => {
                let circuit = self.circuit();
                let secteur = circuit.secteur(&mut self.e).unwrap();
                for k in 0..12 {
                    let f = f64::from(k) * 0.13 - 0.3;
                    let i = secteur.indice(f, 37 * i64::from(k) - 150);
                    let s = secteur.position(f, 53.7 * f64::from(k) - 260.);
                    self.sortie.get_mut().num([i as f64, s]);
                }
            }
            10 | 11 | 42 => self.poser(code),
            12 => {
                let circuit = self.circuit();
                let secteur = circuit.secteur(&mut self.e);
                self.pont = destinations::Pont::planifier(&circuit.c, secteur);
                let s = self.sortie.get_mut();
                s.oui(self.pont.is_some());
                if let Some(p) = &self.pont {
                    let f = &p.f;
                    s.num([
                        f.x, f.y, f.z, f.cap, f.courbure, f.pente, f.devers, p.s, p.demi,
                    ]);
                }
            }
            13 => {
                let c = &self.circuit().c;
                let ([x, z], q, h) = (self.e.nums(), self.e.proche(), self.e.num());
                let r = self.pont.unwrap().relief(c, x, z, q, h);
                self.sortie.get_mut().num([r]);
            }
            20 => {
                let plan = batiments::Stands {
                    site: self.site(),
                    demi_route: self.e.num(),
                    longueur: self.e.num(),
                };
                let options = batiments::Options {
                    detail: self.e.oui(),
                    neige: false,
                    patine: self.e.oui(),
                };
                let b = batiments::stands(m, &plan, &options);
                self.sortie.get_mut().batiment(&b);
            }
            21 => {
                let site = self.site();
                let [l, w, h] = self.e.nums();
                let theme = self.e.statique();
                let plan = batiments::Maison {
                    site,
                    l,
                    w,
                    h,
                    theme,
                    bas: self.e.option(),
                    enduit: {
                        let present = self.e.oui();
                        Some(self.e.nums()).filter(|_| present)
                    },
                    cabane: self.e.oui(),
                    baikal: Some(self.e.num()).filter(|v| *v >= 0.).map(|v| v as usize),
                };
                let options = batiments::Options {
                    detail: self.e.oui(),
                    neige: self.e.oui(),
                    patine: self.e.oui(),
                };
                let b = batiments::maison(m, &plan, &options);
                self.sortie.get_mut().batiment(&b);
            }
            22 => {
                let b = batiments::voie_service(&self.circuit().c);
                self.sortie.get_mut().batiment(&b);
            }
            30 => {
                let c = &self.circuit().c;
                let p = baikal::Plan::nouveau(c, self.e.num());
                let s = self.sortie.get_mut();
                s.num([p.centre, p.axe, p.tangente].concat());
                s.num([p.depart, p.niveau_eau, f64::from(p.graine), p.cap, p.baie]);
                self.rive = Some(p);
            }
            31..=36 => {
                let p = self.rive.unwrap();
                let s = self.sortie.get_mut();
                let e = &mut self.e;
                match code {
                    31 => s.num([p.relief(e.num(), e.num(), e.num(), e.num())]),
                    32 => s.num([p.rive_rocheuse(e.num(), e.num())]),
                    33 => s.texte(p.essence(e.num(), e.num())),
                    34 => s.num(p.coins_eau().concat()),
                    35 => s.num(p.monde(e.num(), e.num())),
                    _ => s.num([p.rivage(e.num())]),
                }
            }
            37 => {
                let c = &self.circuit().c;
                let rive = self.rive.unwrap();
                let rejeu = self.journal();
                let interroger = |x, z, portee| rejeu.interroger(x, z, portee);
                let maisons = rive.habitations(c, &rejeu, &interroger);
                let mut s = rejeu.sortie.borrow_mut();
                s.n(maisons.len());
                for m in maisons {
                    s.num([m.x, m.z, m.a, m.l, m.w, m.bas, m.sol, m.s]);
                    s.n(m.variante);
                }
            }
            38 => {
                let [x, z, a, l, w, bas, sol, s] = self.e.nums();
                let maison = baikal::Maison {
                    x,
                    z,
                    a,
                    l,
                    w,
                    bas,
                    sol,
                    s,
                    variante: self.e.n(),
                };
                let neige = self.e.oui();
                self.sortie.get_mut().objets(&maison.objets(m, neige));
            }
            40 => {
                let c = &self.circuit().c;
                let ([x, z], q, h) = (self.e.nums(), self.e.proche(), self.e.num());
                let r = cimes::Plan::nouveau(c).map_or(h, |p| p.relief(x, z, q, h));
                self.sortie.get_mut().num([r]);
            }
            41 => {
                let c = &self.circuit().c;
                let (s, genre) = (self.e.num(), self.e.texte());
                let r = cimes::Plan::nouveau(c).is_some_and(|p| p.couper_accotement(s, &genre));
                self.sortie.get_mut().oui(r);
            }
            50 => self.lagon(),
            60 => {
                let e = &mut self.e;
                let murs = ovale::mur(e.nums(), e.num(), e.nums(), e.nums(), e.nums(), e.num());
                murs.iter().for_each(|o| self.sortie.get_mut().objet(o));
            }
            61 => {
                let plan = ovale::plan_gradins(&self.circuit().c);
                let s = self.sortie.get_mut();
                s.n(plan.len());
                for (f, t) in &plan {
                    s.cadre(f);
                    s.tribune(t);
                }
                self.tribunes = plan.into_iter().map(|p| p.1).collect();
            }
            62 => {
                let c = &self.circuit().c;
                let mut tribunes = std::mem::take(&mut self.tribunes);
                ovale::asseoir(c, &mut tribunes, &self.journal());
                tribunes
                    .iter()
                    .for_each(|t| self.sortie.get_mut().tribune(t));
                self.tribunes = tribunes;
            }
            63 => {
                let c = &self.circuit().c;
                self.littoral = Some(ovale::Littoral::nouveau(c, self.e.num()));
            }
            64..=66 => {
                let l = self.littoral.unwrap();
                let s = self.sortie.get_mut();
                let e = &mut self.e;
                match code {
                    64 => s.num([l.relief(e.num(), e.num(), e.num())]),
                    65 => s.nappe(&l.eau()),
                    _ => {
                        let [x, z] = e.nums();
                        s.num([l.niveau_eau_a(x, z), l.distance(x, z)]);
                    }
                }
            }
            67 => {
                let c = &self.circuit().c;
                let (g, d) = (self.e.suite(), self.e.suite());
                let tribunes = std::mem::take(&mut self.tribunes);
                let rejeu = self.journal();
                let marqueurs = ovale::poser(
                    c,
                    &rejeu,
                    &Limites { g: &g, d: &d },
                    &|x, z, portee| rejeu.interroger(x, z, portee),
                    &mut |lot| rejeu.sortie.borrow_mut().lot(&lot),
                    &tribunes,
                );
                rejeu.sortie.borrow_mut().marqueurs(&marqueurs);
                drop(rejeu);
                self.tribunes = tribunes;
            }
            70 => {
                let theme = self.e.texte();
                let r = self.lieux.rocher_pour(&theme, self.e.num() as u32);
                self.sortie.get_mut().texte(r);
            }
            71 => {
                let r = pyramide_pour(self.e.num() as u32);
                self.sortie.get_mut().texte(r);
            }
            72 => {
                let e = &mut self.e;
                let faces: Vec<_> = (0..e.n())
                    .map(|_| {
                        let [x0, x1, z0, z1, x, y, z, ux, uz, vx, vz, det, dx, dz] = e.nums();
                        #[rustfmt::skip]
                        let face = Face { x0, x1, z0, z1, x, y, z, ux, uz, vx, vz, det, dx, dz };
                        face
                    })
                    .collect();
                let forme = e.statique();
                let mut pierre = Objet::neuf(forme, e.nums(), e.nums(), e.nums(), 0., [0.; 3]);
                let r = (self.lieux).appuyer_eboulis(&faces, &mut pierre, e.nums(), e.num());
                self.sortie.get_mut().oui(r);
                self.sortie.get_mut().num(pierre.p);
            }
            80 => {
                let s = self.sortie.get_mut();
                s.n(self.lieux.formes().len());
                for (nom, t) in self.lieux.formes() {
                    s.texte(nom);
                    s.triangles(t);
                }
            }
            81 => {
                let s = self.sortie.get_mut();
                for (nom, t) in palmiers::formes(m) {
                    s.texte(nom);
                    s.triangles(&t);
                }
                use palmiers::Niveau::*;
                for v in 0..3 {
                    for niveau in [Mince, Simple, Riche] {
                        s.triangles(&palmiers::palmes(m, niveau, v));
                    }
                    for detail in [false, true] {
                        s.triangles(&palmiers::stipe(m, detail, v));
                        s.triangles(&palmiers::arbuste(m, detail, v));
                    }
                }
            }
            82 => {
                let v = self.e.n() as u32;
                let detail = coniferes::Detail::TOUS[self.e.n()];
                let g = coniferes::construire(m, detail, v);
                let s = self.sortie.get_mut();
                for (partie, t) in [("bois", &g.bois), ("toutes", &g.toutes)] {
                    s.texte(&coniferes::nom(detail, v, partie));
                    s.triangles(t);
                }
            }
            83 => {
                use coniferes::{Essence, Palier};
                let essence = [Essence::Sapin, Essence::Meleze, Essence::MelezeNu][self.e.n()];
                let palier = [Palier::Bas, Palier::Moyen, Palier::Haut, Palier::Haut][self.e.n()];
                let neige = self.e.oui();
                let v = self.e.n() as u32;
                let pose = coniferes::Pose {
                    p: self.e.nums(),
                    s: self.e.nums(),
                    r: self.e.nums(),
                };
                let (couleur, ecorce) = (self.e.nums(), self.e.nums());
                let a = coniferes::modeles(essence, palier, &pose, couleur, ecorce, v, neige);
                self.sortie.get_mut().objets(&a.proche);
                self.sortie.get_mut().objets(&a.loin);
            }
            84 => palettes(m, self.sortie.get_mut()),
            _ => panic!("code {code}"),
        }
    }
}
fn palettes(m: Maths, s: &mut Flux) {
    for d in destinations::CATALOGUE {
        for t in [d.id, d.nom, d.lieu, d.theme] {
            s.texte(t);
        }
        s.num([f64::from(d.graine), d.longueur]);
    }
    for t in destinations::THEMES {
        s.texte(t.nom);
        let soleil = t.direction_soleil(m);
        s.num(
            [
                t.ciel_haut,
                t.ciel_bas,
                t.brume,
                soleil,
                t.couleur_soleil,
                t.ambiance,
            ]
            .concat(),
        );
        s.num([t.densite_brume, t.vent]);
        s.texte(t.biome);
        s.num([t.herbe, t.herbe_claire, t.terre, t.roche, t.sable].concat());
        s.num([t.relief, t.echelle]);
        s.texte(t.essence.unwrap_or_default());
        s.num([t.densite, t.marge, t.eau.unwrap_or(f64::NAN)]);
        for v in [t.montagnes, t.aride, t.pacifique] {
            s.oui(v);
        }
        s.num(t.neige);
    }
    let t = ovale::THEME;
    s.num(
        [
            t.ciel_haut,
            t.ciel_bas,
            t.brume,
            t.soleil,
            t.couleur_soleil,
            t.ambiance,
        ]
        .concat(),
    );
    s.num([t.densite_brume, t.vent]);
    s.texte(t.biome);
    s.num([t.herbe, t.herbe_claire, t.terre, t.roche, t.sable].concat());
    s.num([t.relief, t.echelle]);
    s.texte("");
    s.num([t.densite, t.marge, t.eau, 0., 0., 0.]);
}

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let [_, moteur, entrees, sortie] = &a[..] else {
        panic!("usage : decor_lieux node|systeme ENTRÉES SORTIE");
    };
    let m = match moteur.as_str() {
        "node" => Maths::V8,
        "systeme" => Maths::Systeme,
        _ => panic!("moteur {moteur}"),
    };
    let v = std::fs::read(entrees)
        .unwrap()
        .chunks_exact(8)
        .map(|o| f64::from_le_bytes(o.try_into().unwrap()))
        .collect();
    let mut e = Entrees { v, i: 0 };
    let web = e.oui();
    let mut banc = Banc {
        m,
        e,
        sortie: RefCell::new(Flux(Vec::new())),
        lieux: Rc::new(Lieux::nouveau(m, web)),
        modele: creer(1, &Options::default(), m).unwrap(),
        circuits: Vec::new(),
        sols: Vec::new(),
        pont: None,
        rive: None,
        littoral: None,
        tribunes: Vec::new(),
    };
    while banc.e.i < banc.e.v.len() {
        banc.executer();
    }
    let sortie_f64 = banc.sortie.into_inner().0;
    let octets: Vec<u8> = sortie_f64
        .iter()
        .map(|v| {
            if v.is_nan() {
                f64::from_bits(0x7ff8 << 48)
            } else {
                *v
            }
        })
        .flat_map(f64::to_le_bytes)
        .collect();
    std::fs::write(sortie, octets).unwrap();
    println!("{} nombres", sortie_f64.len());
}
