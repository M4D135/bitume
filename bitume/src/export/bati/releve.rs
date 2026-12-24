//! Emprises du bâti de Marseille : celles de la BD TOPO® que le Web partage, puis le tour du Vieux-Port relevé pour
//! les clients natifs (`natif/macos/rive-nord-data.json`, rangé par `controles/extraire-rive-nord.cjs`).
use crate::decor::marseille::Batiment;

/// Gabarit imposé à un ouvrage du Vieux-Port, dans l'ordre de `STYLE`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Style {
    Rapport,
    Trois,
    Villa,
    Cabanon,
    Village,
    Filants,
    Residence,
    Pierre,
    Hangar,
    Rempart,
}
impl Style {
    pub const TOUS: [Self; 10] = [
        Self::Rapport,
        Self::Trois,
        Self::Villa,
        Self::Cabanon,
        Self::Village,
        Self::Filants,
        Self::Residence,
        Self::Pierre,
        Self::Hangar,
        Self::Rempart,
    ];
}
/// Référence d'une emprise, dont l'original tire la graine en la lisant comme un texte.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Reference {
    Numero(u32),
    /// Premier code de chaque caractère.
    Texte(Vec<u16>),
}
/// Emprise relevée, longueurs en centimètres. Un champ absent de l'original vaut `None` ou faux.
#[derive(Clone, Debug, PartialEq)]
pub struct Fiche {
    pub numero: usize,
    pub reference: Reference,
    pub x: f64,
    pub z: f64,
    /// Sommets autour du centre, d'aire positive.
    pub sommets: Vec<[f64; 2]>,
    pub hauteur: f64,
    /// Altitudes basse, médiane et haute du terrain sous l'emprise.
    pub sol: [f64; 3],
    /// Abscisse et écart sur l'axe du circuit (m).
    pub s: f64,
    pub d: f64,
    pub usage: char,
    pub plat: bool,
    /// Arêtes vues de la route.
    pub rue: Vec<usize>,
    pub genre: Option<Style>,
    /// Pied et crête d'un ouvrage, en altitude.
    pub y0: Option<f64>,
    pub y1: Option<f64>,
    /// Référence de l'emprise BD TOPO que l'ouvrage remplace.
    pub remplace: Option<u32>,
    pub monument: bool,
    pub enduit: Option<[f64; 3]>,
    /// Hauteur d'une flèche de pierre.
    pub coiffe: Option<f64>,
    /// Hauteur du culot sous une échauguette.
    pub culot: Option<f64>,
    pub baies: bool,
    pub dome: bool,
    pub raye: bool,
    pub fruit: bool,
    pub resille: bool,
    pub ardoise: bool,
    /// Bords du relevé, sans mur.
    pub vide: Option<Vec<usize>>,
}
impl From<&Batiment> for Fiche {
    fn from(b: &Batiment) -> Self {
        Self {
            numero: b.numero,
            reference: Reference::Numero(b.reference),
            x: b.x.into(),
            z: b.z.into(),
            sommets: b.sommets.iter().map(|p| p.map(f64::from)).collect(),
            hauteur: b.hauteur.into(),
            sol: b.sol.map(f64::from),
            s: b.s.into(),
            d: b.d.into(),
            usage: b.usage,
            plat: !b.tuiles,
            rue: b.rue.clone(),
            genre: None,
            y0: None,
            y1: None,
            remplace: None,
            monument: false,
            enduit: None,
            coiffe: None,
            culot: None,
            baies: false,
            dome: false,
            raye: false,
            fruit: false,
            resille: false,
            ardoise: false,
            vide: None,
        }
    }
}

const ABSENT: i32 = i32::MIN;
struct Lecture<'a>(&'a [u8]);
impl Lecture<'_> {
    fn entier(&mut self) -> Option<i32> {
        let (v, reste) = self.0.split_first_chunk::<4>()?;
        self.0 = reste;
        Some(i32::from_le_bytes(*v))
    }
    fn reel(&mut self) -> Option<f64> {
        let (v, reste) = self.0.split_first_chunk::<8>()?;
        self.0 = reste;
        Some(f64::from_le_bytes(*v))
    }
    fn present(&mut self) -> Option<Option<f64>> {
        Some(Some(self.entier()?).filter(|&v| v != ABSENT).map(f64::from))
    }
    fn mesure(&mut self) -> Option<Option<f64>> {
        Some(Some(self.reel()?).filter(|v| !v.is_nan()))
    }
    fn liste<T: TryFrom<i32>>(&mut self) -> Option<Vec<T>> {
        let n = usize::try_from(self.entier()?).ok()?;
        (0..n).map(|_| self.entier()?.try_into().ok()).collect()
    }
    fn fiche(&mut self, numero: usize) -> Option<Fiche> {
        let reference = Reference::Texte(self.liste()?);
        let [x, z, hauteur] = [self.entier()?, self.entier()?, self.entier()?].map(f64::from);
        let sol = [self.entier()?, self.entier()?, self.entier()?].map(f64::from);
        let [s, d] = [self.entier()?, self.entier()?].map(f64::from);
        let usage = char::from(u8::try_from(self.entier()?).ok()?);
        let plat = self.entier()? != 0;
        let genre = match self.entier()? {
            -1 => None,
            g => Some(*Style::TOUS.get(usize::try_from(g).ok()?)?),
        };
        let (y0, y1) = (self.present()?, self.present()?);
        let remplace = Some(self.entier()?)
            .filter(|&v| v != ABSENT)
            .map(|v| v as u32);
        let monument = self.entier()? != 0;
        let drapeaux = self.entier()?;
        let (coiffe, culot) = (self.mesure()?, self.mesure()?);
        let enduit = [self.reel()?, self.reel()?, self.reel()?];
        let cotes: Vec<i32> = self.liste()?;
        let rue = self.liste()?;
        let borde = self.entier()? != 0;
        let vide = self.liste()?;
        Some(Fiche {
            numero,
            reference,
            x,
            z,
            sommets: cotes
                .as_chunks::<2>()
                .0
                .iter()
                .map(|p| p.map(f64::from))
                .collect(),
            hauteur,
            sol,
            s,
            d,
            usage,
            plat,
            rue,
            genre,
            y0,
            y1,
            remplace,
            monument,
            enduit: (!enduit[0].is_nan()).then_some(enduit),
            coiffe,
            culot,
            baies: drapeaux & 1 != 0,
            dome: drapeaux & 2 != 0,
            raye: drapeaux & 4 != 0,
            fruit: drapeaux & 8 != 0,
            resille: drapeaux & 16 != 0,
            ardoise: drapeaux & 32 != 0,
            vide: borde.then_some(vide),
        })
    }
}
/// Ouvrages rangés par `controles/extraire-rive-nord.cjs`.
pub fn lire(octets: &[u8]) -> Option<Vec<Fiche>> {
    let mut l = Lecture(octets);
    let n = usize::try_from(l.entier()?).ok()?;
    let fiches = (0..n)
        .map(|rang| l.fiche(rang))
        .collect::<Option<Vec<_>>>()?;
    l.0.is_empty().then_some(fiches)
}
/// Tour du Vieux-Port : quai du Port, Panier, forts, Major, Pharo.
pub fn rive_nord() -> Option<Vec<Fiche>> {
    lire(include_bytes!("rive-nord.bin"))
}
