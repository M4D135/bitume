//! Rejoue les entrées de controles/realisateur-entrees.mm et écrit le même flux que
//! controles/realisateur-ref.cpp : realisateur mac|windows <entrées>
use bitume::geometrie_piste::calcul::{Mac, Windows};
use bitume::geometrie_piste::{
    Abords, Abri, Calcul, EmpriseStation, Piste, Plante, Point, V3, courbure,
};
use bitume::realisateur::{
    Attente, Decor, Pose, Ramure, Realisateur, Releve, Terrain, Tirage, Tournee, Voiture, Vue,
};
use std::io::{BufWriter, Error, Read, Result, Write};

struct Lecteur(std::io::BufReader<std::fs::File>);
impl Lecteur {
    fn mot<const N: usize>(&mut self) -> Result<[u8; N]> {
        let mut mot = [0; N];
        self.0.read_exact(&mut mot)?;
        Ok(mot)
    }
    fn octet(&mut self) -> Result<u8> {
        Ok(self.mot::<1>()?[0])
    }
    fn vrai(&mut self) -> Result<bool> {
        Ok(self.octet()? != 0)
    }
    fn u32(&mut self) -> Result<u32> {
        self.mot().map(u32::from_le_bytes)
    }
    fn i32(&mut self) -> Result<i32> {
        self.mot().map(i32::from_le_bytes)
    }
    fn f32(&mut self) -> Result<f32> {
        self.mot().map(f32::from_le_bytes)
    }
    fn f64(&mut self) -> Result<f64> {
        self.mot().map(f64::from_le_bytes)
    }
    fn f32s<const N: usize>(&mut self) -> Result<[f32; N]> {
        let mut v = [0.; N];
        for x in &mut v {
            *x = self.f32()?;
        }
        Ok(v)
    }
    fn table<T>(&mut self, un: impl Fn(&mut Self) -> Result<T>) -> Result<Vec<T>> {
        (0..self.u32()?).map(|_| un(self)).collect()
    }
}
struct Sortie(BufWriter<std::io::StdoutLock<'static>>);
impl Sortie {
    fn octets(&mut self, b: &[u8]) -> Result<()> {
        self.0.write_all(b)
    }
    fn vrai(&mut self, v: bool) -> Result<()> {
        self.octets(&[u8::from(v)])
    }
    fn i32(&mut self, v: i32) -> Result<()> {
        self.octets(&v.to_le_bytes())
    }
    fn f64(&mut self, v: f64) -> Result<()> {
        self.octets(&v.to_le_bytes())
    }
    fn f32s(&mut self, v: &[f32]) -> Result<()> {
        v.iter().try_for_each(|v| self.octets(&v.to_le_bytes()))
    }
    fn vecteur(&mut self, v: V3) -> Result<()> {
        self.f32s(&[v.x, v.y, v.z])
    }
    fn texte(&mut self, s: &str) -> Result<()> {
        self.i32(s.len() as i32)?;
        self.octets(s.as_bytes())
    }
}

struct Circuit {
    longueur: f32,
    ouvert: bool,
    depart: f32,
    arrivee: f32,
    points: Vec<Point>,
    rails: Vec<[u8; 2]>,
    stations: Vec<EmpriseStation>,
}
impl Circuit {
    fn lire(l: &mut Lecteur) -> Result<Self> {
        Ok(Self {
            longueur: l.f32()?,
            ouvert: l.u32()? != 0,
            depart: l.f32()?,
            arrivee: l.f32()?,
            points: l.table(|l| {
                let [x, y, z, demi_largeur, droit_x, droit_y, droit_z, distance] = l.f32s()?;
                Ok(Point {
                    x,
                    y,
                    z,
                    demi_largeur,
                    droit_x,
                    droit_y,
                    droit_z,
                    distance,
                })
            })?,
            rails: l.table(Lecteur::mot)?,
            stations: l.table(|l| {
                let [debut, fin, cote] = l.f32s()?;
                Ok(EmpriseStation { debut, fin, cote })
            })?,
        })
    }
    fn vue(&self) -> Piste<'_> {
        Piste {
            longueur: self.longueur,
            ouvert: self.ouvert,
            depart: self.depart,
            arrivee: self.arrivee,
            points: &self.points,
            rails: &self.rails,
            stations: &self.stations,
        }
    }
}
struct Site {
    abris: Vec<Abri>,
    altitudes: Vec<f32>,
    arbres: Vec<Plante>,
    nx: i32,
    nz: i32,
    x0: f32,
    z0: f32,
    pas: f32,
}
impl Site {
    fn lire(l: &mut Lecteur) -> Result<Self> {
        Ok(Self {
            abris: l.table(|l| {
                let [debut, fin, demi_largeur, galerie] = l.f32s()?;
                Ok(Abri {
                    debut,
                    fin,
                    demi_largeur,
                    galerie,
                })
            })?,
            altitudes: l.table(Lecteur::f32)?,
            arbres: l.table(|l| {
                Ok(Plante {
                    p: l.f32s()?,
                    d: l.f32s()?,
                })
            })?,
            nx: l.i32()?,
            nz: l.i32()?,
            x0: l.f32()?,
            z0: l.f32()?,
            pas: l.f32()?,
        })
    }
    fn vue(&self) -> Abords<'_> {
        Abords {
            abris: &self.abris,
            altitudes: &self.altitudes,
            arbres: &self.arbres,
            nx: self.nx,
            nz: self.nz,
            x0: self.x0,
            z0: self.z0,
            pas: self.pas,
        }
    }
}

enum Evenement {
    Tenir(Box<Releve>, i32),
    Cadrer(Box<[Pose; 12]>, usize, f32),
    Glisser(f32, usize),
    Terminee(bool),
}
fn evenements(l: &mut Lecteur) -> Result<Vec<Evenement>> {
    let mut liste = vec![];
    loop {
        liste.push(match l.octet()? {
            0 => return Ok(liste),
            1 => {
                let pas = l.i32()?;
                let [participants, tours, feux] = [l.i32()?, l.i32()?, l.i32()?];
                let (route, pluie) = (l.vrai()?, l.f32()?);
                let mut voitures = [Voiture::default(); 12];
                for v in &mut voitures {
                    v.progression = l.f64()?;
                    v.temps_final = l.f64()?;
                    [v.s, v.d, v.vitesse, v.sante] = l.f32s()?;
                    v.rang = l.i32()?;
                    v.tour = l.i32()?;
                    v.stands = l.i32()? != 0;
                    v.abandon = l.vrai()?;
                    v.freine = l.vrai()?;
                }
                let releve = Releve::new(voitures, participants, tours, feux, route, pluie);
                Evenement::Tenir(Box::new(releve), pas)
            }
            2 => {
                let (participants, aspect) = (l.i32()?, l.f32()?);
                let mut poses = Box::new([Pose::default(); 12]);
                for p in poses.iter_mut() {
                    [p.s, p.d, p.lacet, p.vitesse, p.hauteur] = l.f32s()?;
                    p.arrive = l.vrai()?;
                }
                // L'original lit la voiture filmée même sans engagé.
                Evenement::Cadrer(poses, participants.clamp(1, 12) as usize, aspect)
            }
            3 => Evenement::Glisser(l.f32()?, l.u32()? as usize),
            _ => Evenement::Terminee(l.vrai()?),
        });
    }
}

struct Banc {
    entree: Lecteur,
    sortie: Sortie,
    pistes: Vec<Circuit>,
    sites: Vec<Site>,
}
impl Banc {
    fn jouer<C: Calcul>(&mut self) -> Result<()> {
        let Self {
            entree: l,
            sortie: o,
            pistes,
            sites,
        } = self;
        let depart = l.u32()? as usize;
        let abords = sites[l.u32()? as usize].vue();
        let flocons = l.u32()? != 0;
        let graines = l.table(Lecteur::u32)?;
        let suite = evenements(l)?;
        let mut r = Realisateur::<C>::default();
        for graine in graines {
            let mut decor = Decor {
                piste: pistes[depart].vue(),
                abords,
            };
            r.commencer(&decor, graine, flocons);
            let mut coupes = 0;
            for e in &suite {
                match e {
                    Evenement::Tenir(releve, pas) => {
                        let p = *r.tenir(&decor, releve, *pas);
                        o.octets(&[p.vue as u8, p.motif as u8, p.sujet as u8, p.camera() as u8])?;
                        o.f64(p.debut)?;
                        o.f64(p.fin)?;
                        o.f32s(&[p.cote, p.angle])?;
                        o.octets(&r.coupes.to_le_bytes())?;
                        o.vecteur(r.oeil_poste())?;
                        o.f32s(&[r.s_poste()])?;
                        o.f64(r.temps())?;
                        o.octets(&r.alea().etat.to_le_bytes())?;
                        let a = r.annonce();
                        o.texte(a.titre)?;
                        o.i32(a.pilote.map_or(-1, |i| i as i32))?;
                        if coupes != r.coupes {
                            coupes = r.coupes;
                            o.texte(p.virage)?;
                            o.texte(&r.legende())?;
                        }
                    }
                    Evenement::Cadrer(poses, participants, aspect) => {
                        let mut poses = **poses;
                        poses.swap(0, r.courant().sujet);
                        let q = r.cadrer(&decor.piste, &poses[..*participants], *aspect);
                        o.vecteur(q.oeil)?;
                        o.vecteur(q.cible)?;
                        o.f32s(&[q.angle, q.s, q.sol])?;
                    }
                    Evenement::Glisser(metres, piste) => {
                        decor.piste = pistes[*piste].vue();
                        r.glisser(&decor, *metres);
                    }
                    Evenement::Terminee(fini) => o.vrai(r.terminee(*fini))?,
                }
            }
        }
        Ok(())
    }
    fn sonder<C: Calcul>(&mut self) -> Result<()> {
        let Self {
            entree: l,
            sortie: o,
            ..
        } = self;
        let decor = Decor {
            piste: self.pistes[l.u32()? as usize].vue(),
            abords: self.sites[l.u32()? as usize].vue(),
        };
        let Decor { piste, abords } = decor;
        let terrain = Terrain::<C>::relever(&piste);
        o.i32(terrain.virages.len() as i32)?;
        for v in &terrain.virages {
            o.f32s(&[v.sommet])?;
            o.texte(v.nom)?;
        }
        for &c in &terrain.croisements {
            o.vrai(c)?;
        }
        for q in l.table(Lecteur::f32s::<12>)? {
            let [ox, oy, oz, cx, cy, cz, depuis, vers, s, d, vitesse, ras] = q;
            let (oeil, cible) = (V3::new(ox, oy, oz), V3::new(cx, cy, cz));
            let v = Voiture {
                s,
                d,
                vitesse,
                ..Voiture::default()
            };
            let i = piste.intervalle::<C>(s);
            o.i32(i.a as i32)?;
            o.i32(i.b as i32)?;
            o.f32s(&[i.t])?;
            let p = piste.position::<C>(s);
            o.vecteur(p.axe())?;
            o.f32s(&[p.demi_largeur])?;
            o.vecteur(p.droite())?;
            let k = courbure::<C>(
                &piste.position::<C>(s - 6.),
                &piste.position::<C>(s + 6.),
                12.,
            );
            o.f32s(&[p.distance, piste.ramener::<C>(s), piste.ecart(s - vers), k])?;
            o.vecteur(piste.lieu::<C>(s, d, oy))?;
            o.f32s(&[abords.altitude::<C>(ox, oz)])?;
            o.vrai(abords.stands(s, vitesse))?;
            o.vrai(abords.couvert(s, vitesse))?;
            for a_droite in [false, true] {
                o.f32s(&[Terrain::<C>::libre(&piste, i.a, a_droite)])?;
            }
            o.vrai(terrain.degage(&decor, oeil, depuis, cible, vers))?;
            o.f32s(&[Terrain::<C>::feuillage(&decor, oeil, depuis, &v, ras != 0.)])?;
            o.vrai(Terrain::<C>::voute(&decor, &v))?;
            for t in abords.arbres {
                if (t.p[0] - ox).hypot(t.p[2] - oz) >= 60. {
                    continue;
                }
                for u in [-1.5, 0., 1.] {
                    let rayon = cible - oeil + V3::new(u, u, 0.);
                    o.f32s(&[Ramure::<C>::new(t, oeil).traversee(rayon)])?;
                }
            }
        }
        Ok(())
    }
    fn aides(&mut self) -> Result<()> {
        let o = &mut self.sortie;
        for graine in (0..400u32).map(|g| g.wrapping_mul(2_654_435_761)) {
            let mut t = Tirage { etat: graine };
            for _ in 0..200 {
                o.f64(t.tirer())?;
            }
            let mut tournee = Tournee::new(graine);
            for _ in 0..60 {
                o.i32(tournee.suivante() as i32)?;
            }
        }
        let mut a = Attente::default();
        o.vrai(a.echue(1e6))?;
        for depart in [0., 10., 1234.5] {
            a.geste(depart);
            for t in (-200..1200).map(|i| depart + f64::from(i) * 0.007) {
                o.vrai(a.echue(t))?;
                o.i32(a.secondes(t))?;
            }
        }
        for v in [
            Vue::Tele,
            Vue::Cockpit,
            Vue::Poursuite,
            Vue::Arceau,
            Vue::Arriere,
            Vue::Sol,
            Vue::Peloton,
        ] {
            o.octets(&[u8::from(v.embarquee()) + 2 * u8::from(v.posee())])?;
        }
        Ok(())
    }
    fn derouler<C: Calcul>(mut self) -> Result<()> {
        self.aides()?;
        loop {
            match self.entree.octet()? {
                b'P' => self.pistes.push(Circuit::lire(&mut self.entree)?),
                b'A' => self.sites.push(Site::lire(&mut self.entree)?),
                b'K' => self.sonder::<C>()?,
                b'S' => self.jouer::<C>()?,
                0 => return self.sortie.0.flush(),
                _ => return Err(Error::other("Entrée inconnue")),
            }
        }
    }
}
fn main() -> Result<()> {
    let args: Vec<_> = std::env::args().collect();
    let [_, variante, entrees] = &args[..] else {
        return Err(Error::other("realisateur mac|windows <entrées>"));
    };
    let banc = Banc {
        entree: Lecteur(std::io::BufReader::with_capacity(
            1 << 20,
            std::fs::File::open(entrees)?,
        )),
        sortie: Sortie(BufWriter::with_capacity(1 << 20, std::io::stdout().lock())),
        pistes: vec![],
        sites: vec![],
    };
    match variante.as_str() {
        "mac" => banc.derouler::<Mac>(),
        "windows" => banc.derouler::<Windows>(),
        _ => Err(Error::other("Variante inconnue")),
    }
}
