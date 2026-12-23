//! Rejoue les entrées de controles/championnat-entrees.mm et écrit le même flux que
//! controles/championnat-ref.mm : championnat mac|windows <entrées>
use bitume::championnat::ancienne_conduite::{Commandes, Trace};
use bitume::championnat::{Championnat, Client, Course, NOMS, Telemetrie, Valeur};
use bitume::geometrie_piste::calcul::{Mac, Windows};
use bitume::geometrie_piste::{Piste, Point};
use bitume::tour::{Cartouche, Commande, Passage, TourTv};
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
        (0..self.i32()?).map(|_| un(self)).collect()
    }
    fn texte(&mut self) -> Result<String> {
        String::from_utf8(self.table(Self::octet)?).map_err(Error::other)
    }
    /// `0` tient la place d'un objet absent.
    fn arbre(&mut self) -> Result<Option<Valeur>> {
        let present = |v: Option<Valeur>| v.ok_or(Error::other("Nœud absent"));
        Ok(Some(match self.octet()? {
            b'0' => return Ok(None),
            b'b' => Valeur::Booleen(self.vrai()?),
            b'i' => Valeur::Entier(i64::from_le_bytes(self.mot()?)),
            b'r' => Valeur::Reel(self.f64()?),
            b's' => Valeur::Texte(self.texte()?),
            b'l' => Valeur::Liste(self.table(|l| present(l.arbre()?))?),
            b'd' => {
                let champs = self.table(|l| Ok((l.texte()?, present(l.arbre()?)?)))?;
                Valeur::Dictionnaire(champs.into_iter().collect())
            }
            _ => Valeur::Autre,
        }))
    }
    fn course(&mut self) -> Result<Course> {
        let mut c = Course::default();
        for p in &mut c.pilotes {
            [
                p.s, p.d, p.lacet, p.vitesse, p.volant, p.regime, p.rotation, p.braquage,
            ] = self.f32s()?;
            (p.tour, p.rapport) = (self.i32()?, self.i32()?);
            [p.coupure, p.hauteur, p.vertical, p.tangage, p.roulis] = self.f32s()?;
            p.arrive = self.vrai()?;
        }
        (c.participants, c.position, c.tours) = (self.i32()?, self.i32()?, self.i32()?);
        (c.temps, c.temps_tour, c.meilleur) = (self.f64()?, self.f64()?, self.f64()?);
        c.fini = self.vrai()?;
        Ok(c)
    }
    fn etats(&mut self) -> Result<[Telemetrie; 12]> {
        let mut etats = [Telemetrie::default(); 12];
        for e in &mut etats {
            *e = Telemetrie {
                position: self.i32()?,
                pneus: self.i32()?,
                stand: self.i32()?,
                abandon: self.vrai()?,
                progression: self.f64()?,
                temps_final: self.f64()?,
                meilleur: self.f64()?,
            };
        }
        Ok(etats)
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
    fn u32(&mut self, v: u32) -> Result<()> {
        self.octets(&v.to_le_bytes())
    }
    fn f32s(&mut self, v: &[f32]) -> Result<()> {
        v.iter().try_for_each(|v| self.octets(&v.to_le_bytes()))
    }
    fn f64s(&mut self, v: &[f64]) -> Result<()> {
        v.iter().try_for_each(|v| self.octets(&v.to_le_bytes()))
    }
    fn texte(&mut self, s: &str) -> Result<()> {
        self.i32(s.len() as i32)?;
        self.octets(s.as_bytes())
    }
    fn arbre(&mut self, v: &Valeur) -> Result<()> {
        match v {
            Valeur::Booleen(b) => self.octets(&[b'b', u8::from(*b)]),
            Valeur::Entier(n) => {
                self.octets(b"i")?;
                self.octets(&n.to_le_bytes())
            }
            Valeur::Reel(x) => {
                self.octets(b"r")?;
                self.f64s(&[*x])
            }
            Valeur::Texte(s) => {
                self.octets(b"s")?;
                self.texte(s)
            }
            Valeur::Liste(l) => {
                self.octets(b"l")?;
                self.i32(l.len() as i32)?;
                l.iter().try_for_each(|v| self.arbre(v))
            }
            Valeur::Dictionnaire(d) => {
                self.octets(b"d")?;
                self.i32(d.len() as i32)?;
                d.iter().try_for_each(|(cle, v)| {
                    self.texte(cle)?;
                    self.arbre(v)
                })
            }
            Valeur::Autre => Err(Error::other("Type inattendu dans la sauvegarde")),
        }
    }
    fn course(&mut self, c: &Course) -> Result<()> {
        for p in &c.pilotes {
            self.f32s(&[
                p.s, p.d, p.lacet, p.vitesse, p.volant, p.regime, p.rotation, p.braquage,
            ])?;
            self.i32(p.tour)?;
            self.i32(p.rapport)?;
            self.f32s(&[p.coupure, p.hauteur, p.vertical, p.tangage, p.roulis])?;
            self.vrai(p.arrive)?;
        }
        for v in [c.participants, c.position, c.tours] {
            self.i32(v)?;
        }
        self.f64s(&[c.temps, c.temps_tour, c.meilleur])?;
        self.vrai(c.fini)
    }
    fn suivi(&mut self, coupe: &Championnat) -> Result<()> {
        let s = coupe.suivi();
        self.i32(s.manche.map_or(-1, |m| m as i32))?;
        self.f64s(&[s.instant, s.drapeau])?;
        for p in &s.passages {
            self.i32(p.tours)?;
            self.f64s(&[p.dernier, p.meilleur, p.arrivee])?;
        }
        Ok(())
    }
    fn coupe(&mut self, ok: bool, coupe: &Championnat) -> Result<()> {
        self.vrai(ok)?;
        self.texte(coupe.saison())?;
        self.texte(coupe.nom())?;
        self.i32(coupe.index() as i32)?;
        self.i32(coupe.nombre() as i32)?;
        self.i32(coupe.circuit().map_or(-1, |i| i as i32))?;
        self.vrai(coupe.active())?;
        self.vrai(coupe.termine())?;
        self.vrai(coupe.sauvegarde_ok())?;
        for m in coupe.manches() {
            self.texte(&m.circuit_id)?;
            self.i32(m.circuit.map_or(-1, |i| i as i32))?;
            self.vrai(m.pluie)?;
            self.i32(m.tours)?;
            for r in &m.resultats {
                for v in [r.id as i32, r.rang, r.points] {
                    self.i32(v)?;
                }
                self.vrai(r.abandon)?;
                self.vrai(r.bonus)?;
                self.f64s(&[r.meilleur_tour, r.temps])?;
            }
        }
        self.vrai(coupe.derniere().is_some())?;
        if let Some(m) = coupe.derniere() {
            self.texte(&m.circuit_id)?;
        }
        for p in &coupe.classement() {
            self.i32(p.id as i32)?;
            self.texte(p.nom)?;
            for v in [p.points, p.victoires, p.podiums] {
                self.i32(v)?;
            }
            self.f64s(&[p.meilleur_tour])?;
            self.texte(NOMS[p.id])?;
        }
        self.suivi(coupe)?;
        self.arbre(&coupe.donnees())
    }
    /// Les appels de dessin de l'original, un par un.
    fn cartouche(&mut self, c: &Cartouche) -> Result<()> {
        self.octets(b"P")?;
        self.f32s(&[c.echelle])?;
        self.i32(c.largeur)?;
        self.i32(c.hauteur)?;
        for commande in &c.commandes {
            match commande {
                Commande::Cadre {
                    rect,
                    rayon,
                    couleur,
                    opacite,
                } => {
                    self.octets(b"q")?;
                    self.f64s(rect)?;
                    self.octets(b" ")?;
                    self.f32s(&[*rayon])?;
                    self.u32(*couleur)?;
                    self.f32s(&[*opacite])?;
                }
                Commande::Polygone { couleur, points } => {
                    self.encre(*couleur)?;
                    for (i, point) in points.iter().enumerate() {
                        self.octets(if i == 0 { b"m" } else { b"l" })?;
                        self.f64s(point)?;
                    }
                    self.octets(b"f")?;
                }
                Commande::Disque { couleur, rect } => {
                    self.encre(*couleur)?;
                    self.octets(b"e")?;
                    self.f64s(rect)?;
                }
                Commande::Cercle {
                    couleur,
                    trait_,
                    rect,
                } => {
                    self.encre(*couleur)?;
                    self.octets(b"w")?;
                    self.f64s(&[f64::from(*trait_)])?;
                    self.octets(b"o")?;
                    self.f64s(rect)?;
                }
                Commande::Texte {
                    texte,
                    x,
                    y,
                    taille,
                    couleur,
                    italique,
                    largeur_max,
                } => {
                    self.octets(b"t")?;
                    self.texte(texte)?;
                    self.f32s(&[*x, *y, *taille])?;
                    self.u32(*couleur)?;
                    self.vrai(*italique)?;
                    self.vrai(false)?;
                    self.f32s(&[*largeur_max])?;
                }
            }
        }
        self.octets(b"s")?;
        self.f32s(&c.coin)?;
        self.f32s(&c.ecran)
    }
    fn encre(&mut self, couleur: u32) -> Result<()> {
        self.octets(b"k")?;
        self.u32(couleur)?;
        self.f32s(&[1.])
    }
}

struct Circuit {
    id: String,
    longueur: f32,
    ouvert: bool,
    points: Vec<Point>,
    consignes: Vec<[f32; 2]>,
}
impl AsRef<str> for Circuit {
    fn as_ref(&self) -> &str {
        &self.id
    }
}
impl Circuit {
    fn lire(l: &mut Lecteur) -> Result<Self> {
        Ok(Self {
            id: l.texte()?,
            longueur: l.f32()?,
            ouvert: l.vrai()?,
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
            consignes: l.table(Lecteur::f32s)?,
        })
    }
    fn trace(&self) -> Trace<'_> {
        Trace {
            piste: Piste {
                longueur: self.longueur,
                ouvert: self.ouvert,
                points: &self.points,
                ..Piste::default()
            },
            consignes: &self.consignes,
        }
    }
}

#[derive(Default)]
struct Banc {
    listes: Vec<Vec<Circuit>>,
    /// Remplace un circuit absent, comme dans le programme de référence.
    vide: Vec<Circuit>,
    coupe: Championnat,
    memoire: Option<Valeur>,
    tv: TourTv,
    dessins: u32,
}
impl Banc {
    fn circuit(&self, l: &mut Lecteur) -> Result<&Circuit> {
        let (liste, i) = (l.octet()? as usize, l.octet()? as usize);
        Ok(self.listes[liste].get(i).unwrap_or(&self.vide[0]))
    }
    fn courir<C: Client>(&mut self, l: &mut Lecteur, s: &mut Sortie) -> Result<()> {
        let (liste, i) = (l.octet()? as usize, l.octet()? as usize);
        let c = self.listes[liste].get(i).unwrap_or(&self.vide[0]);
        let (participants, tours, pluie) = (l.i32()?, l.i32()?, l.f32()?);
        let (pas, conduite, abandon) = (l.i32()?, l.vrai()?, l.vrai()?);
        let ordres = l.table(Lecteur::f32s::<3>)?;
        let trace = c.trace();
        let coupe = &mut self.coupe;
        let mut course = Course::depart(c.ouvert, participants, tours);
        s.course(&course)?;
        s.vrai(coupe.demarrer(&course, &c.id))?;
        for k in 0..pas {
            if course.fini {
                break;
            }
            let cmd = if conduite {
                course.ia::<C>(&trace, 0, pluie)
            } else {
                let [gaz, frein, direction] = ordres[(k / 20) as usize % ordres.len()];
                Commandes {
                    gaz,
                    frein,
                    direction,
                }
            };
            course.avancer::<C>(&trace, cmd, 1. / 120., pluie);
            coupe.suivre(&course);
            if k % 24 == 0 {
                s.course(&course)?;
            }
        }
        s.course(&course)?;
        s.suivi(coupe)?;
        let ok =
            coupe.valider_sans_moteur::<C>(&course, &c.id, &trace, pluie, abandon && !course.fini);
        s.coupe(ok, coupe)?;
        s.course(&course)
    }
    fn tour<C: Client>(&mut self, l: &mut Lecteur, s: &mut Sortie) -> Result<()> {
        let tv = &mut self.tv;
        match l.octet()? {
            b'n' => *tv = TourTv::default(),
            b'r' => tv.reinitialiser(),
            b'l' => tv.livree = l.i32()?,
            b'v' => {
                let voiture = l.i32()? as usize;
                tv.suivre_voiture(voiture, l.vrai()?);
            }
            b't' => {
                let mut c = Course {
                    temps: l.f64()?,
                    tours: l.i32()?,
                    participants: l.i32()?,
                    ..Course::default()
                };
                for p in &mut c.pilotes {
                    (p.tour, p.arrive) = (l.i32()?, l.vrai()?);
                }
                let (longueur, ouvert) = (l.f32()?, l.vrai()?);
                tv.suivre::<C>(&c, longueur, ouvert, &l.etats()?);
            }
            b'c' => {
                let a = tv.classement();
                s.texte(&a.titre)?;
                s.i32(a.lignes.len() as i32)?;
                s.i32(a.couleur as i32)?;
                s.i32(a.suivie as i32)?;
                for ligne in &a.lignes {
                    for v in [ligne.rang, ligne.id as i32, ligne.gomme, ligne.fleche] {
                        s.i32(v)?;
                    }
                    s.texte(&ligne.intervalle)?;
                }
                for voiture in 0..12 {
                    let Passage { boucle, heure } = tv.passage(voiture);
                    s.i32(boucle)?;
                    s.f64s(&[heure])?;
                }
            }
            b'p' => {
                let (image, neuve) = tv.dessiner::<C>(l.f32()?, l.f32()?);
                if neuve {
                    self.dessins += 1;
                    s.cartouche(image)?;
                }
                s.octets(b".")?;
                s.u32(self.dessins)?;
                s.f32s(&image.place())?;
            }
            _ => return Err(Error::other("Appel inconnu du tour")),
        }
        Ok(())
    }
    fn jouer<C: Client>(&mut self, l: &mut Lecteur, s: &mut Sortie) -> Result<()> {
        loop {
            match l.octet()? {
                b'0' => return Ok(()),
                b'N' => self.coupe = Championnat::default(),
                b'C' => {
                    let code = l.texte()?;
                    let ok = self.coupe.creer(&code, &self.listes[l.octet()? as usize]);
                    s.coupe(ok, &self.coupe)?;
                }
                b'A' => {
                    self.coupe.annuler();
                    s.suivi(&self.coupe)?;
                }
                b'D' => {
                    let course = l.course()?;
                    let id = self.circuit(l)?.id.clone();
                    s.vrai(self.coupe.demarrer(&course, &id))?;
                    s.suivi(&self.coupe)?;
                }
                b'S' => {
                    self.coupe.suivre(&l.course()?);
                    s.suivi(&self.coupe)?;
                }
                b'V' => {
                    let course = l.course()?;
                    let id = self.circuit(l)?.id.clone();
                    let (pluie, abandon, etats) = (l.f32()?, l.vrai()?, l.etats()?);
                    let ok = self.coupe.valider(&course, &id, pluie, abandon, &etats);
                    s.coupe(ok, &self.coupe)?;
                }
                b'W' => {
                    let course = l.course()?;
                    let (liste, i) = (l.octet()? as usize, l.octet()? as usize);
                    let c = self.listes[liste].get(i).unwrap_or(&self.vide[0]);
                    let (pluie, abandon) = (l.f32()?, l.vrai()?);
                    let trace = c.trace();
                    let ok = self
                        .coupe
                        .valider_sans_moteur::<C>(&course, &c.id, &trace, pluie, abandon);
                    s.coupe(ok, &self.coupe)?;
                }
                b'J' => self.courir::<C>(l, s)?,
                b'X' => {
                    let mut course = l.course()?;
                    let trace = self.circuit(l)?.trace();
                    let [gaz, frein, direction, dt, pluie] = l.f32s()?;
                    let cmd = Commandes {
                        gaz,
                        frein,
                        direction,
                    };
                    for _ in 0..l.i32()? {
                        let a = course.ia::<C>(&trace, 0, pluie);
                        s.f32s(&[a.gaz, a.frein, a.direction])?;
                        course.avancer::<C>(&trace, cmd, dt, pluie);
                        s.course(&course)?;
                    }
                }
                b'R' => {
                    let a = l.arbre()?;
                    let liste = l.octet()? as usize;
                    let ok = a.is_some_and(|a| self.coupe.restaurer(&a, &self.listes[liste]));
                    s.coupe(ok, &self.coupe)?;
                }
                b'P' => {
                    let refus = l.vrai()?;
                    let memoire = &mut self.memoire;
                    let ok = self.coupe.sauver(|_, v| {
                        if !refus {
                            *memoire = Some(v.clone());
                        }
                        !refus
                    });
                    s.coupe(ok, &self.coupe)?;
                    s.vrai(self.memoire.is_some())?;
                    if let Some(v) = &self.memoire {
                        s.arbre(v)?;
                    }
                }
                b'G' => {
                    let mode = l.octet()?;
                    let a = l.arbre()?;
                    let liste = &self.listes[l.octet()? as usize];
                    let lu = match mode {
                        0 => a.as_ref(),
                        1 => None,
                        _ => self.memoire.as_ref(),
                    };
                    let ok = lu.is_some_and(|v| self.coupe.restaurer(v, liste));
                    s.coupe(ok, &self.coupe)?;
                }
                b'T' => self.tour::<C>(l, s)?,
                _ => return Err(Error::other("Entrée inconnue")),
            }
        }
    }
}
fn main() -> Result<()> {
    let args: Vec<_> = std::env::args().collect();
    let [_, client, entrees] = args.as_slice() else {
        return Err(Error::other("championnat mac|windows <entrées>"));
    };
    let mut l = Lecteur(std::io::BufReader::with_capacity(
        1 << 20,
        std::fs::File::open(entrees)?,
    ));
    let mut s = Sortie(BufWriter::with_capacity(1 << 20, std::io::stdout().lock()));
    let mut banc = Banc {
        listes: l.table(|l| l.table(Circuit::lire))?,
        vide: vec![Circuit {
            id: String::new(),
            longueur: 0.,
            ouvert: false,
            points: Vec::new(),
            consignes: Vec::new(),
        }],
        ..Banc::default()
    };
    match client.as_str() {
        "mac" => banc.jouer::<Mac>(&mut l, &mut s)?,
        "windows" => banc.jouer::<Windows>(&mut l, &mut s)?,
        _ => return Err(Error::other("Client inconnu")),
    }
    s.0.flush()
}
