//! Jumeau de controles/monde-ref.cpp : mêmes entrées, même flux binaire.
//! monde mac|windows <entrées>, ou monde mac catalogue <dossier>
use bitume::monde::calcul::{Calcul, Mac, V3, Windows};
use bitume::monde::piste::{Circuit, Point, StationRoute, repere};
use bitume::monde::stations::{Ouvrage, lettre};
use bitume::monde::{
    Abords, Abri, BandeHerbe, Lot, Monde, PigmentsHerbe, Plante, PosteCamera, Semis, Sol,
    catalogue, portiques, tombe_neige,
};
use std::io::{self, Read, Write};

struct Entree(Box<dyn Read>);
impl Entree {
    fn mot(&mut self) -> [u8; 4] {
        let mut b = [0; 4];
        self.0.read_exact(&mut b).expect("entrées incomplètes");
        b
    }
    fn entier(&mut self) -> u32 {
        u32::from_le_bytes(self.mot())
    }
    fn reel(&mut self) -> f32 {
        f32::from_le_bytes(self.mot())
    }
    fn reels<const N: usize>(&mut self) -> [f32; N] {
        std::array::from_fn(|_| self.reel())
    }
    fn vecteur(&mut self) -> V3 {
        let [x, y, z] = self.reels();
        V3::new(x, y, z)
    }
    fn texte(&mut self) -> String {
        let mut b = vec![0; self.entier() as usize];
        self.0.read_exact(&mut b).expect("texte incomplet");
        String::from_utf8(b).expect("UTF-8")
    }
    fn table<T>(&mut self, mut f: impl FnMut(&mut Self) -> T) -> Vec<T> {
        (0..self.entier()).map(|_| f(self)).collect()
    }
    fn circuit(&mut self) -> Circuit {
        Circuit {
            id: self.texte(),
            nom: self.texte(),
            biome: self.texte(),
            longueur: self.reel(),
            ouvert: self.entier() != 0,
            points: self.table(|e| point(e.reels())),
            paysages: self.table(|e| (e.reel(), e.texte())),
            stations: self.table(|e| station(e.reels())),
            ..Circuit::default()
        }
    }
    fn abords(&mut self) -> Option<Abords> {
        (self.entier() != 0).then(|| Abords {
            bandes: self.table(|e| BandeHerbe {
                a: e.vecteur(),
                b: e.vecteur(),
                c: e.vecteur(),
                d: e.vecteur(),
            }),
            pigments: self.table(|e| {
                PigmentsHerbe(std::array::from_fn(|_| std::array::from_fn(|_| e.entier())))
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
            arbres: vec![],
            nx: self.entier() as i32,
            nz: self.entier() as i32,
            x0: self.reel(),
            z0: self.reel(),
            pas: self.reel(),
        })
    }
}
fn point([x, y, z, demi_largeur, droit_x, droit_y, droit_z, distance]: [f32; 8]) -> Point {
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
}
fn station(v: [f32; 14]) -> StationRoute {
    let [debut, fin, garage0, garage1, cote, mur0, mur1, ..] = v;
    let [.., d_mur, s_box, d_box, d, demi, d_fond, vitesse] = v;
    StationRoute {
        debut,
        fin,
        garage0,
        garage1,
        cote,
        mur0,
        mur1,
        d_mur,
        s_box,
        d_box,
        d,
        demi,
        d_fond,
        vitesse,
    }
}
struct Tirage(u32);
impl Tirage {
    fn mot(&mut self) -> u32 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 17;
        self.0 ^= self.0 << 5;
        self.0
    }
    /// `C` porte les arrondis du compilateur de la référence, comme dans le jeu.
    fn entre<C: Calcul>(&mut self, a: f32, b: f32) -> f32 {
        C::somme(b - a, (self.mot() >> 8) as f32 / 16777216., a)
    }
    fn vecteur<C: Calcul>(&mut self, k: f32) -> V3 {
        V3::new(
            self.entre::<C>(-k, k),
            self.entre::<C>(-k, k),
            self.entre::<C>(-k, k),
        )
    }
}
const GRAINE: u32 = 0x9e3779b9;

struct Sortie(io::BufWriter<io::StdoutLock<'static>>);
impl Sortie {
    fn octets(&mut self, b: &[u8]) {
        self.0.write_all(b).expect("sortie fermée");
    }
    fn reels(&mut self, v: &[f32]) {
        v.iter().for_each(|x| self.octets(&x.to_le_bytes()));
    }
    fn vecteur(&mut self, v: V3) {
        self.reels(&[v.x, v.y, v.z]);
    }
    fn entier(&mut self, n: u32) {
        self.octets(&n.to_le_bytes());
    }
    fn compte(&mut self, n: usize) {
        self.octets(&(n as u64).to_le_bytes());
    }
    fn texte(&mut self, s: &str) {
        self.compte(s.len());
        self.octets(s.as_bytes());
    }
    /// Mémoire même des tableaux : la disposition fait partie de la comparaison.
    fn brut<T: Copy>(&mut self, v: &[T]) {
        self.compte(v.len());
        // SAFETY : les types passés ici sont en repr(C), sans octet de remplissage.
        self.octets(unsafe {
            std::slice::from_raw_parts(v.as_ptr().cast(), std::mem::size_of_val(v))
        });
    }
    fn point(&mut self, p: &Point) {
        self.vecteur(p.axe());
        self.reels(&[p.demi_largeur]);
        self.vecteur(p.droite());
        self.reels(&[p.distance]);
    }
    fn monde(&mut self, m: &Monde) {
        self.brut::<Sol>(&m.sol);
        self.brut::<Plante>(&m.arbres);
        self.brut::<Semis>(&m.prairie);
        self.brut::<PigmentsHerbe>(&m.pigments);
        self.compte(m.lots.len());
        for l in &m.lots {
            let Lot {
                centre,
                rayon,
                debut,
                nb,
                arbres,
                feuilles,
                prairie,
                brins,
                rayon_herbe,
                rayon_arbres,
                solides,
            } = *l;
            self.vecteur(centre);
            self.reels(&[rayon]);
            for n in [debut, nb, arbres, feuilles, prairie, brins, solides] {
                self.compte(n);
            }
            self.reels(&[rayon_herbe, rayon_arbres]);
        }
        self.vecteur(m.gazon);
        self.vecteur(m.feuillage);
        self.reels(&[m.densite]);
        self.entier(m.climat as u32);
    }
    fn sondes<C: Calcul>(&mut self, c: &Circuit, site: Option<&Abords>, r: &mut Tirage) {
        for _ in 0..400 {
            let s = r.entre::<C>(-0.2, 1.2) * c.longueur;
            let p = c.position::<C>(s);
            self.point(&p);
            let k = repere::<C>(&p, r.vecteur::<C>(1.));
            for v in [k.p, k.d, k.h, k.a] {
                self.vecteur(v);
            }
            for st in &c.stations {
                let large = r.entre::<C>(4., 16.);
                self.reels(&[st.bord::<C>(s, large)]);
            }
            let Some(a) = site else { continue };
            let mut dans =
                |x0: f32, n: i32| C::somme(r.entre::<C>(-0.1, 1.1) * a.pas, n as f32, x0);
            let (x, z) = (dans(a.x0, a.nx), dans(a.z0, a.nz));
            self.reels(&[a.altitude::<C>(x, z)]);
            let marge = r.entre::<C>(0., 40.);
            self.entier(u32::from(a.stands(s, marge)) | u32::from(a.couvert(s, marge)) << 1);
            self.reels(&[a.dehors(s, 6.), a.dehors(s, marge)]);
        }
    }
    fn ouvrages<C: Calcul>(&mut self) {
        let mut r = Tirage(GRAINE);
        for i in 0..300 {
            let biome = if i % 2 != 0 { "foret" } else { "sierra" };
            let vide = Circuit {
                biome: biome.into(),
                ..Circuit::default()
            };
            let mut m = Monde::nouveau::<C>(&vide, None).expect("circuit vide");
            let origine = r.vecteur::<C>(3000.);
            let a = C::normaliser(r.vecteur::<C>(1.));
            let h = C::normaliser(r.vecteur::<C>(1.));
            let mut o = Ouvrage::<C>::nouveau(&mut m, origine, [a, h, r.vecteur::<C>(1.)]);
            for _ in 0..i % 5 {
                let (p, taille) = (r.vecteur::<C>(20.), r.vecteur::<C>(8.));
                o.bloc(p, taille, r.vecteur::<C>(1.), r.entre::<C>(0., 2.));
            }
            o.fin_solides();
            for j in 0..i % 3 {
                let p = r.vecteur::<C>(20.);
                let (rayon, hauteur) = (r.entre::<C>(0.05, 2.), r.entre::<C>(0.1, 3.));
                o.cylindre(p, rayon, hauteur, r.vecteur::<C>(1.), j != 0);
            }
            if i % 7 == 0 {
                for z in [0., -0.] {
                    let n = r.vecteur::<C>(1.);
                    o.sommet(V3::new(z, -z, z), n, r.vecteur::<C>(1.), 0.);
                }
            }
            o.terminer();
            self.monde(&m);
        }
        for c in 0..128u8 {
            self.octets(&lettre(char::from(c)));
        }
        for climat in 0..5 {
            for saison in 0..4 {
                self.octets(&[tombe_neige(climat, saison).into()]);
            }
        }
        for _ in 0..4_000_000 {
            let x = f32::from_bits(r.mot() & 0x5fff_ffff);
            let v = V3::new(x, r.entre::<C>(-1., 1.) * x, r.entre::<C>(-1., 1.) * x);
            self.vecteur(C::normaliser(v));
        }
        self.relief::<C>(&mut r);
        let p = PosteCamera::default();
        self.vecteur(p.oeil);
        self.vecteur(p.cible);
        self.reels(&[p.angle, p.s, p.sol]);
    }
    fn relief<C: Calcul>(&mut self, r: &mut Tirage) {
        let abri = |debut, fin, galerie| Abri {
            debut,
            fin,
            demi_largeur: 7.,
            galerie,
        };
        let mut a = Abords {
            nx: 5,
            nz: 4,
            x0: -3.,
            z0: 2.,
            pas: 2.,
            abris: vec![abri(8., 16., 0.), abri(20., 24., 1.), abri(32., 40., 2.)],
            ..Abords::default()
        };
        for _ in 0..200 {
            let mut altitude = |_| {
                if !r.mot().is_multiple_of(9) {
                    r.entre::<C>(-50., 50.)
                } else if r.mot() & 256 != 0 {
                    -90000.
                } else {
                    -90001.
                }
            };
            a.altitudes = (0..20).map(&mut altitude).collect();
            for x in -1..=33 {
                for z in -1..=25 {
                    let (x, z) = (-3. + x as f32 * 0.25, 2. + z as f32 * 0.25);
                    self.reels(&[a.altitude::<C>(x, z)]);
                }
            }
        }
        for s in 0..48 {
            let s = s as f32;
            for marge in [0., 2., 6.] {
                self.octets(&[a.stands(s, marge).into(), a.couvert(s, marge).into()]);
                self.reels(&[a.dehors(s, marge)]);
            }
        }
    }
    fn catalogue(&mut self, dossier: &str) {
        match catalogue(dossier.as_ref()) {
            Err(e) => self.texte(&e),
            Ok(liste) => {
                for c in liste {
                    for s in [&c.id, &c.nom, &c.biome] {
                        self.texte(s);
                    }
                    self.reels(&[c.longueur]);
                    self.entier(c.ouvert.into());
                    self.reels(&[c.depart, c.arrivee]);
                    self.brut::<Point>(&c.points);
                    self.brut::<[f32; 2]>(&c.consignes);
                    self.brut::<[u8; 2]>(&c.rails);
                }
            }
        }
    }
    fn mondes<C: Calcul>(&mut self, entrees: &str) {
        let fichier = std::fs::File::open(entrees).expect("entrées illisibles");
        let mut e = Entree(Box::new(io::BufReader::new(fichier)));
        self.ouvrages::<C>();
        let mut r = Tirage(GRAINE);
        for _ in 0..e.entier() {
            let c = e.circuit();
            let site = e.abords();
            self.sondes::<C>(&c, site.as_ref(), &mut r);
            match Monde::nouveau::<C>(&c, site.as_ref()) {
                Err(e) => self.texte(&e),
                Ok(mut m) => {
                    if c.id == "sans-fin" {
                        portiques::installer::<C>(&mut m, &c);
                    }
                    self.monde(&m);
                    if site.is_none() {
                        let faces = m.faces_physiques::<C>().expect("lots valides");
                        faces.iter().for_each(|f| self.brut::<f32>(f));
                    }
                }
            }
        }
    }
}
fn main() {
    let args: Vec<_> = std::env::args().skip(1).collect();
    let mut sortie = Sortie(io::BufWriter::with_capacity(1 << 20, io::stdout().lock()));
    match args.iter().map(String::as_str).collect::<Vec<_>>()[..] {
        [_, "catalogue", dossier] => sortie.catalogue(dossier),
        ["mac", entrees] => sortie.mondes::<Mac>(entrees),
        ["windows", entrees] => sortie.mondes::<Windows>(entrees),
        _ => panic!("monde mac|windows <entrées>, ou monde mac catalogue <dossier>"),
    }
    sortie.0.flush().expect("sortie incomplète");
}
