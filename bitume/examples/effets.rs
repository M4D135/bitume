//! Jumeau de controles/effets-vivants-ref.mm : mêmes entrées, même flux binaire.
//! effets mac|windows <entrées>
use bitume::canopee::{Botanique, ESSENCES, bout, dessiner};
use bitume::faune::{Danger, Essaim, Faune, InstanceDecor, Piece, Vue, abriter, ailes};
use bitume::gerbes::{Genre, Gerbes, Particule, Voiture, budget, niveau, pose};
use bitume::monde::calcul::{Calcul, Mac, V3, Windows};
use bitume::monde::piste::{Circuit, Point};
use bitume::monde::{Abords, Abri, BandeHerbe};
use ferro_rendu::V4;
use std::cell::RefCell;
use std::fs::File;
use std::io::{self, BufReader, BufWriter, Read, StdoutLock, Write};

struct Entree(BufReader<File>);
impl Entree {
    fn octets<const N: usize>(&mut self) -> [u8; N] {
        let mut b = [0; N];
        self.0.read_exact(&mut b).expect("entrées incomplètes");
        b
    }
    fn octet(&mut self) -> u8 {
        self.octets::<1>()[0]
    }
    fn vrai(&mut self) -> bool {
        self.octet() != 0
    }
    fn entier(&mut self) -> u32 {
        u32::from_le_bytes(self.octets())
    }
    fn relatif(&mut self) -> i32 {
        i32::from_le_bytes(self.octets())
    }
    fn reel(&mut self) -> f32 {
        f32::from_le_bytes(self.octets())
    }
    fn reels<const N: usize>(&mut self) -> [f32; N] {
        std::array::from_fn(|_| self.reel())
    }
    fn vecteur(&mut self) -> V3 {
        let [x, y, z] = self.reels();
        V3::new(x, y, z)
    }
    fn table<T>(&mut self, mut f: impl FnMut(&mut Self) -> T) -> Vec<T> {
        (0..self.entier()).map(|_| f(self)).collect()
    }
    fn circuit(&mut self) -> Circuit {
        Circuit {
            longueur: self.reel(),
            ouvert: self.entier() != 0,
            points: self.table(|e| {
                let [x, y, z, demi_largeur, droit_x, droit_y, droit_z, distance] = e.reels();
                Point {
                    x,
                    y,
                    z,
                    demi_largeur,
                    droit_x,
                    droit_y,
                    droit_z,
                    distance,
                }
            }),
            ..Circuit::default()
        }
    }
    fn abords(&mut self) -> Abords {
        Abords {
            bandes: self.table(|e| BandeHerbe {
                a: e.vecteur(),
                b: e.vecteur(),
                c: e.vecteur(),
                d: e.vecteur(),
            }),
            abris: self.table(|e| {
                let [debut, fin, demi_largeur, galerie] = e.reels();
                Abri {
                    debut,
                    fin,
                    demi_largeur,
                    galerie,
                }
            }),
            altitudes: self.table(Self::reel),
            nx: self.relatif(),
            nz: self.relatif(),
            x0: self.reel(),
            z0: self.reel(),
            pas: self.reel(),
            ..Abords::default()
        }
    }
    fn vision(&mut self) -> Vision {
        Vision {
            mode: self.relatif(),
            o: self.vecteur(),
            d: self.vecteur(),
        }
    }
}

struct Sortie<'a>(RefCell<BufWriter<StdoutLock<'a>>>);
impl Sortie<'_> {
    fn octets(&self, b: &[u8]) {
        self.0.borrow_mut().write_all(b).expect("sortie");
    }
    fn entier(&self, v: u32) {
        self.octets(&v.to_le_bytes());
    }
    fn entiers(&self, v: &[u32]) {
        v.iter().for_each(|&v| self.entier(v));
    }
    fn reel(&self, v: f32) {
        self.octets(&v.to_le_bytes());
    }
    fn reels(&self, v: &[f32]) {
        v.iter().for_each(|&v| self.reel(v));
    }
    fn vecteur(&self, v: V3) {
        self.reels(&[v.x, v.y, v.z]);
    }
    fn vecteurs(&self, v: &[V3]) {
        v.iter().for_each(|&v| self.vecteur(v));
    }
    fn vecteurs4(&self, v: &[V4]) {
        v.iter().for_each(|v| self.reels(&v.0));
    }
    fn instances(&self, v: &[InstanceDecor]) {
        for i in v {
            self.vecteurs4(&[i.p, i.a, i.b, i.c, i.teinte]);
        }
    }
    fn essaim(&self, maille: &Essaim) {
        for s in maille {
            self.reels(&[s.x, s.y, s.z]);
            self.entiers(&[s.normale, s.teinte]);
        }
    }
}

/// Champ de vision : note ce qu'on lui demande, puis répond sans fusion d'arrondis.
struct Vision {
    mode: i32,
    o: V3,
    d: V3,
}
impl Vision {
    fn voir(&self, o: &Sortie, p: V3, rayon: f32, portee: f32) -> bool {
        o.vecteur(p);
        o.reels(&[rayon, portee]);
        if self.mode < 2 {
            return self.mode == 0;
        }
        let (q, d) = (p - self.o, self.d);
        let l = portee + rayon;
        q.x * d.x + q.y * d.y + q.z * d.z >= -rayon && q.x * q.x + q.y * q.y + q.z * q.z < l * l
    }
}

struct Banc<C: Calcul> {
    pistes: Vec<Circuit>,
    sites: Vec<Abords>,
    faunes: Vec<Faune<C>>,
}
fn paliers(o: &Sortie) {
    for pluie in -1..4 {
        for qualite in 0..5 {
            for detail in 0..4 {
                o.entier(niveau(pluie, qualite, detail) as u32);
            }
        }
    }
    for n in -2..7 {
        let b = budget(n);
        o.entiers(&[b.max_total, b.max_brume, b.max_gouttes].map(|v| v as u32));
        o.reels(&[b.portee, b.debit]);
    }
}
fn particule(o: &Sortie, p: &Particule) {
    o.octets(&[u8::from(p.actif)]);
    if !p.actif {
        return;
    }
    o.vecteurs(&[p.p, p.v, p.vc, p.axe]);
    o.reels(&[
        p.sol, p.age, p.vie, p.taille0, p.taille1, p.etire, p.a0, p.roulis, p.graine, p.eau,
        p.clarte,
    ]);
    let drapeaux = [p.genre as u8, p.voiture, p.avant.into(), p.neige.into()];
    o.octets(&drapeaux);
}
fn etat<C: Calcul>(o: &Sortie, g: &Gerbes<C>) {
    o.entiers(&[g.brumes.prochaine as u32, g.gouttes.prochaine as u32]);
    o.reel(g.temps());
    o.entiers(&[
        g.tirage(),
        g.brumes.actives() as u32,
        g.gouttes.actives() as u32,
    ]);
    o.octets(&[u8::from(g.vide())]);
    let particules = g.brumes.particules.iter().chain(&g.gouttes.particules);
    particules.for_each(|p| particule(o, p));
}
fn voiture(e: &mut Entree) -> Voiture {
    let [s, d, lacet, vitesse, braquage, hauteur, tangage, roulis] = e.reels();
    Voiture {
        s,
        d,
        lacet,
        vitesse,
        braquage,
        hauteur,
        tangage,
        roulis,
        debattement: e.reels(),
        arrive: e.vrai(),
        civil: e.vrai(),
    }
}
/// Particule posée par le banc, pour les états qu'une course n'atteint pas.
fn poser(e: &mut Entree) -> Particule {
    let [p, v, vc, axe] = [(); 4].map(|()| e.vecteur());
    let [
        sol,
        age,
        vie,
        taille0,
        taille1,
        etire,
        a0,
        roulis,
        graine,
        eau,
        clarte,
    ] = e.reels();
    Particule {
        p,
        v,
        vc,
        axe,
        sol,
        age,
        vie,
        taille0,
        taille1,
        etire,
        a0,
        roulis,
        graine,
        eau,
        clarte,
        genre: [Genre::Brume, Genre::Filet, Genre::Eclaboussure][usize::from(e.octet())],
        voiture: e.octet(),
        avant: e.vrai(),
        neige: e.vrai(),
        actif: true,
    }
}
fn vue(e: &mut Entree) -> Vue {
    let (saison, niveau) = (e.relatif(), e.relatif());
    Vue {
        saison,
        niveau,
        temps: e.reel(),
        oeil: e.vecteur(),
        focale: e.reel(),
        pluie: e.reel(),
        nuit: e.reel(),
        ombres: e.vrai(),
    }
}
fn silhouette<C: Calcul>(e: &mut Entree, o: &Sortie) {
    let (cote, espece) = (e.entier() as usize, e.entier() as usize);
    o.entiers(&dessiner::<C>(cote, ESSENCES[espece]));
}
fn traits<C: Calcul>(e: &mut Entree, o: &Sortie) {
    let cote = e.entier() as usize;
    let mut b = Botanique::<C>::nouvelle(cote, e.entier());
    for _ in 0..e.entier() {
        let genre = e.entier();
        let v: [f32; 8] = e.reels();
        let traits = (bout(v[0], v[1], v[4]), bout(v[2], v[3], v[5]));
        match genre {
            0 => b.tige(traits.0, traits.1, v[6]),
            1 => b.feuille(v[0], v[1], v[2], v[3], v[4], v[5]),
            2 => b.bois(traits.0, traits.1, v[6], v[7]),
            _ => b.bouquet(v[0], v[1], v[2], v[3]),
        }
        o.entier(b.etat);
    }
    o.entiers(&b.pixels);
}
fn lots<C: Calcul>(o: &Sortie, f: &Faune<C>) {
    o.entier(f.groupes().count() as u32);
    for (i, piece, lot) in f.groupes() {
        o.entiers(&[i, piece.premier, piece.nombre, lot.len() as u32]);
        o.instances(lot);
    }
}
fn commande(o: &Sortie, piece: &Piece, lot: &[InstanceDecor]) {
    o.entiers(&[piece.premier, piece.nombre, lot.len() as u32]);
    o.instances(lot);
}

impl<C: Calcul> Banc<C> {
    fn gerbes(&self, e: &mut Entree, o: &Sortie) {
        let c = &self.pistes[e.entier() as usize];
        let site = &self.sites[e.entier() as usize];
        let mut g = Gerbes::<C>::default();
        let (mut temps, mut nombre) = (0., 0);
        let mut voitures = [Voiture::default(); 12];
        let mut grains = vec![];
        loop {
            match e.octet() {
                0 => return,
                5 => {
                    temps = f64::from_le_bytes(e.octets());
                    nombre = e.entier() as usize;
                    voitures = std::array::from_fn(|_| voiture(e));
                }
                1 => {
                    let (eau, niveau, suivie) = (e.reel(), e.relatif(), e.relatif());
                    let neige = e.vrai();
                    let engagees = &voitures[..nombre];
                    g.noter(c, site, engagees, temps, eau, niveau, suivie, neige);
                    etat(o, &g);
                }
                2 => {
                    // Un numéro négatif de l'original ne désigne aucune voiture.
                    let id = usize::try_from(e.relatif()).unwrap_or(usize::MAX);
                    let (eau, niveau, neige) = (e.reel(), e.relatif(), e.vrai());
                    let engagees = &voitures[..nombre];
                    g.amorcer_voiture(c, site, engagees, temps, id, eau, niveau, neige);
                    etat(o, &g);
                }
                3 => {
                    g.effacer();
                    etat(o, &g);
                }
                6 => {
                    for _ in 0..e.entier() {
                        let (goutte, i) = (e.vrai(), e.entier() as usize);
                        let p = poser(e);
                        if goutte {
                            g.gouttes.particules[i] = p;
                        } else {
                            g.brumes.particules[i] = p;
                        }
                    }
                    etat(o, &g);
                }
                _ => {
                    let (temps, oeil) = (e.reel(), e.vecteur());
                    let [vu, plan, suivie, niveau] = [(); 4].map(|()| e.relatif());
                    let vision = e.vision();
                    let f = pose::<C>(c, &voitures[vu as usize]);
                    o.vecteurs(&[f.p, f.d, f.h, f.a]);
                    let visible = |p, rayon, portee| vision.voir(o, p, rayon, portee);
                    g.extraire(&mut grains, temps, oeil, &f, plan, suivie, niveau, visible);
                    o.entier(grains.len() as u32);
                    for g in &grains {
                        o.vecteurs4(&[g.p, g.axe, g.forme, g.teinte]);
                    }
                }
            }
        }
    }
    fn charger(&mut self, e: &mut Entree, o: &Sortie) {
        let octets = e.table(Entree::octet);
        let (indices, site) = (e.entier(), e.entier() as usize);
        let lue = Faune::<C>::charger("essai.faune", &octets, indices);
        let raison = lue.as_ref().err().cloned().unwrap_or_default();
        o.entier(raison.len() as u32);
        o.octets(raison.as_bytes());
        if let Ok(mut f) = lue {
            f.peupler(&self.sites[site]);
            Self::contenu(o, &f);
            self.faunes.push(f);
        } else {
            self.faunes.push(Faune::default());
        }
    }
    fn contenu(o: &Sortie, f: &Faune<C>) {
        o.entiers(&[f.animaux().len(), f.pieces().len(), f.positions().len()].map(|n| n as u32));
        o.entiers(&f.saisons());
        for a in f.animaux() {
            o.entiers(&a.debut);
            o.entiers(&[a.teinte, a.saison, a.genre, a.position, a.n]);
            o.reels(&[
                a.rayon,
                a.hauteur,
                a.echelle,
                a.phase,
                a.depart,
                a.duree,
                a.periode,
                a.frequence,
            ]);
        }
        for p in f.pieces() {
            o.entiers(&[p.premier, p.nombre]);
            o.vecteur(p.taille);
            for c in &p.cycle {
                o.vecteur(c.p);
                o.vecteurs4(&[c.q]);
            }
        }
        for p in f.positions() {
            o.vecteur(p.p);
            o.reels(&[p.cap, p.pente, p.roulis]);
        }
        o.entiers(f.couleurs());
        o.entier(f.habitats().len() as u32);
        o.vecteurs4(f.habitats());
    }
    fn observer(&self, e: &mut Entree, o: &Sortie, mac: bool) {
        let mut f = self.faunes[e.entier() as usize].clone();
        let site = &self.sites[e.entier() as usize];
        loop {
            match e.octet() {
                0 => return,
                1 => {
                    let nombre = e.relatif().max(0) as usize;
                    let v: [_; 12] =
                        std::array::from_fn(|_| ((e.vecteur(), e.reel()), e.vecteur()));
                    f.peloton(nombre, |i| v[i].0, |i| v[i].1);
                    o.entier(f.dangers().len() as u32);
                    o.octets(&[u8::from(f.en_course())]);
                    for d in f.dangers() {
                        o.vecteurs(&[d.p, d.axe]);
                        o.reel(d.attenuation);
                    }
                }
                2 => {
                    let t = e.reel();
                    f.reagir(site, t, e.relatif());
                    let (reactions, instant, saison) = f.reactions();
                    o.reel(instant);
                    o.entiers(&[
                        saison.map_or(-1, |s| s as i32) as u32,
                        reactions.len() as u32,
                    ]);
                    for r in reactions {
                        o.reels(&[
                            r.alerte,
                            r.cle_alerte,
                            r.cap,
                            r.progression,
                            r.retour,
                            r.foulee,
                            r.allure,
                            r.hauteur,
                        ]);
                        o.vecteur(r.refuge);
                    }
                }
                3 => {
                    let (vue, vision) = (vue(e), e.vision());
                    let visible = |p, rayon, portee| vision.voir(o, p, rayon, portee);
                    if mac {
                        f.afficher(&vue, visible, |p, lot| commande(o, p, lot));
                    } else {
                        f.selectionner(&vue, visible);
                    }
                    o.entier(f.candidats().len() as u32);
                    for c in f.candidats() {
                        o.entier(c.i);
                        o.vecteur(c.p.p);
                        o.reels(&[c.p.cap, c.p.pente, c.p.roulis, c.px, c.opacite]);
                    }
                    lots(o, &f);
                }
                4 => {
                    let (vue, vision) = (vue(e), e.vision());
                    let visible = |p, rayon, portee| vision.voir(o, p, rayon, portee);
                    let total = f.insectes(&vue, visible, |maille, lot| {
                        o.essaim(maille);
                        o.entier(lot.len() as u32);
                        o.instances(lot);
                    });
                    o.entier(total);
                }
                5 => {
                    let [debut, nombre, pas] = [(); 3].map(|()| e.entier());
                    let (t, opacite, detail) = (e.reel(), e.reel(), e.entier() as usize);
                    f.vider();
                    for i in (debut..debut + nombre).step_by(pas as usize) {
                        if let Some(p) = f.position(&f.animaux()[i as usize], t) {
                            f.articuler(i, &p, t, opacite, detail);
                        }
                    }
                    lots(o, &f);
                }
                6 => {
                    let i = e.entier() as usize;
                    let p = f.position(&f.animaux()[i], e.reel());
                    o.octets(&[u8::from(p.is_some())]);
                    if let Some(p) = p {
                        o.vecteur(p.p);
                        o.reels(&[p.cap, p.pente, p.roulis]);
                    }
                }
                _ => {
                    let origine = e.vecteur();
                    let danger = Danger {
                        p: e.vecteur(),
                        axe: e.vecteur(),
                        attenuation: 1.,
                    };
                    o.vecteur(abriter::<C>(site, origine, &danger, e.reel()));
                }
            }
        }
    }
    fn jouer(e: &mut Entree, o: &Sortie, mac: bool) {
        let mut banc = Self {
            pistes: vec![],
            sites: vec![],
            faunes: vec![],
        };
        paliers(o);
        (0..4).for_each(|pose| o.essaim(&ailes::<C>(pose)));
        loop {
            match e.octet() {
                0 => return,
                b'P' => banc.pistes.push(e.circuit()),
                b'A' => banc.sites.push(e.abords()),
                b'F' => banc.charger(e, o),
                b'G' => banc.gerbes(e, o),
                b'S' => banc.observer(e, o, mac),
                b'B' => silhouette::<C>(e, o),
                b'T' => traits::<C>(e, o),
                _ => panic!("entrée inconnue"),
            }
        }
    }
}
fn main() {
    let arguments: Vec<_> = std::env::args().collect();
    let [_, variante, entrees] = &arguments[..] else {
        panic!("effets mac|windows <entrées>");
    };
    let mut e = Entree(BufReader::new(File::open(entrees).expect("entrées")));
    let o = Sortie(RefCell::new(BufWriter::new(io::stdout().lock())));
    match variante.as_str() {
        "mac" => Banc::<Mac>::jouer(&mut e, &o, true),
        "windows" => Banc::<Windows>::jouer(&mut e, &o, false),
        _ => panic!("variante inconnue"),
    }
    o.0.into_inner().flush().expect("sortie");
}
