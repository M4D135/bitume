//! Archive `.btd` d'un circuit : nappes et prototypes dans un seul tampon, lots, poses, abris, grille du sol et bandes
//! enherbées. La bibliothèque commune (`formes.btd`) a la même forme, sans lot ni pose.
use crate::circuit::{Ouvrage, Stands};
use crate::decor::Objet;
use crate::export::animaux::bibliotheque::{Bibliotheque, pigment};
use crate::export::public::{self, Lot};

const SIGNATURE: u32 = 0x4244_5432;

/// Instance d'une forme, ou arbre de bord que le nuanceur redessine.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pose {
    pub p: [f64; 3],
    pub s: [f64; 3],
    pub r: [f64; 3],
    pub pigment: u32,
    /// Lumière propre ; pour un arbre de bord, un conifère.
    pub emissif: bool,
    /// Sous un tunnel : ni soleil ni ciel.
    pub abrite: bool,
}
impl From<&Objet> for Pose {
    fn from(o: &Objet) -> Self {
        Self {
            p: o.p,
            s: o.s,
            r: o.r,
            pigment: pigment(o.couleur, if o.mat.is_nan() { 0. } else { o.mat }),
            emissif: o.emission.is_some_and(|e| e != 0. && !e.is_nan()),
            abrite: o.dehors == Some(false),
        }
    }
}
impl From<&public::Pose> for Pose {
    fn from(o: &public::Pose) -> Self {
        Self {
            p: o.p,
            s: o.s,
            r: o.r,
            pigment: pigment(o.couleur, if o.matiere.is_nan() { 0. } else { o.matiere }),
            emissif: false,
            abrite: false,
        }
    }
}
/// Grille des hauteurs du sol, une par nœud ; −1e5 sous l'eau.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Sol {
    pub nx: u32,
    pub nz: u32,
    pub x0: f64,
    pub z0: f64,
    pub pas: f64,
    pub altitudes: Vec<f32>,
}
/// Tunnel, galerie ou voie des stands.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Abri {
    pub debut: f64,
    pub fin: f64,
    pub mur: f64,
    /// 0 tunnel, 1 galerie, 2 stands.
    pub genre: u32,
}
impl From<&Ouvrage> for Abri {
    fn from(o: &Ouvrage) -> Self {
        Self {
            debut: o.debut,
            fin: o.fin,
            mur: if o.mur.is_nan() { 0. } else { o.mur },
            genre: u32::from(o.genre == "galerie"),
        }
    }
}
impl From<&Stands> for Abri {
    fn from(s: &Stands) -> Self {
        Self {
            debut: s.debut,
            fin: s.fin,
            mur: 0.,
            genre: 2,
        }
    }
}
#[derive(Clone, Debug, Default)]
pub struct Archive {
    /// Sommets de 20 octets et indices de 32 bits.
    pub tampon: Bibliotheque,
    pub lots: Vec<Lot>,
    pub poses: Vec<Pose>,
    /// Quatre sommets par bande d'accotement enherbée.
    pub bandes: Vec<u32>,
    pub spectateurs: usize,
}
/// Ce que l'original écrit dans son journal à chaque archive.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Bilan {
    pub sommets: u32,
    pub triangles: u32,
    pub lots: usize,
    pub objets: usize,
    pub spectateurs: usize,
    pub abris: usize,
    pub bandes: usize,
}
impl Bilan {
    pub fn journal(&self, id: &str, octets: usize) -> String {
        format!(
            "{{\"id\":\"{id}\",\"sommets\":{},\"triangles\":{},\"lots\":{},\"objets\":{},\"spectateurs\":{},\
             \"abris\":{},\"bandes\":{},\"octets\":{octets}}}",
            self.sommets,
            // L'original divise par trois sans arrondir.
            nombre(f64::from(self.triangles) / 3.),
            self.lots,
            self.objets,
            self.spectateurs,
            self.abris,
            self.bandes
        )
    }
}
/// Nombre écrit comme `JSON.stringify` : entier sans virgule quand il l'est.
pub fn nombre(v: f64) -> String {
    if v == v.trunc() && v.abs() < 1e15 {
        format!("{}", v as i64)
    } else {
        format!("{v}")
    }
}
/// Réel de 32 bits ; l'original refuse d'écrire un nombre non fini.
pub fn reel(o: &mut Vec<u8>, v: f64) -> Result<(), String> {
    let v = v as f32;
    if !v.is_finite() {
        return Err("Nombre non fini dans une archive".into());
    }
    o.extend(v.to_le_bytes());
    Ok(())
}
pub fn entier(o: &mut Vec<u8>, v: u32) {
    o.extend(v.to_le_bytes());
}
impl Archive {
    /// Contenu du fichier avant compression.
    pub fn ecrire(&self, abris: &[Abri], sol: Option<&Sol>) -> Result<(Vec<u8>, Bilan), String> {
        let b = &self.tampon;
        let vide = Sol::default();
        let grille = sol.unwrap_or(&vide);
        let mut o = Vec::with_capacity(
            48 + b.sommets.len() + b.indices.len() + 36 * self.lots.len() + 48 * self.poses.len(),
        );
        for v in [
            SIGNATURE,
            b.n,
            b.m,
            self.lots.len() as u32,
            self.poses.len() as u32,
            abris.len() as u32,
            grille.nx,
            grille.nz,
        ] {
            entier(&mut o, v);
        }
        for v in [grille.x0, grille.z0, grille.pas] {
            reel(&mut o, if v.is_nan() { 0. } else { v })?;
        }
        if !self.bandes.len().is_multiple_of(4) {
            return Err("Bande d'accotement incomplète".into());
        }
        entier(&mut o, (self.bandes.len() / 4) as u32);
        o.extend(&b.sommets);
        o.extend(&b.indices);
        for l in &self.lots {
            for v in l.centre.into_iter().chain([l.rayon]) {
                reel(&mut o, v)?;
            }
            for v in [l.plage.depart, l.plage.compte, l.depart, l.nombre, l.genre] {
                entier(&mut o, v);
            }
        }
        for p in &self.poses {
            for v in p.p.into_iter().chain(p.s).chain(p.r) {
                reel(&mut o, v)?;
            }
            entier(&mut o, p.pigment);
            reel(&mut o, f64::from(u8::from(p.emissif)))?;
            reel(&mut o, f64::from(u8::from(p.abrite)))?;
        }
        for a in abris {
            for v in [a.debut, a.fin, a.mur, f64::from(a.genre)] {
                reel(&mut o, v)?;
            }
        }
        for v in &grille.altitudes {
            o.extend(v.to_le_bytes());
        }
        for &v in &self.bandes {
            entier(&mut o, v);
        }
        let bilan = Bilan {
            sommets: b.n,
            triangles: b.m,
            lots: self.lots.len(),
            objets: self.poses.len(),
            spectateurs: self.spectateurs,
            abris: abris.iter().filter(|a| a.genre != 2).count(),
            bandes: self.bandes.len() / 4,
        };
        Ok((o, bilan))
    }
}
