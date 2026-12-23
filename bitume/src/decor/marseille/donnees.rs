//! Relief, bâti et îles relevés par l'IGN, embarqués par `controles/extraire-marseille.mjs`.
//!
//! RGE ALTI® et BD TOPO®, © IGN, Licence Ouverte 2.0.
use miniz_oxide::inflate::decompress_to_vec_zlib_with_limit;

/// Altitudes sur une grille carrée, en simple précision.
#[derive(Clone, Debug)]
pub struct Grille {
    pub x0: f64,
    pub z0: f64,
    pub pas: f64,
    pub nx: usize,
    pub nz: usize,
    pub h: Vec<f32>,
}
impl Grille {
    /// Interpolation dans la maille `(i, j)`, aux parts `u` et `v`.
    pub(super) fn interpoler(&self, (i, j): (usize, usize), u: f64, v: f64) -> f64 {
        let k = j * self.nx + i;
        let h = |k: usize| f64::from(self.h[k]);
        (h(k) * (1. - u) + h(k + 1) * u) * (1. - v)
            + (h(k + self.nx) * (1. - u) + h(k + self.nx + 1) * u) * v
    }
}

/// Bâtiment de la BD TOPO, longueurs en centimètres.
#[derive(Clone, Debug)]
pub struct Batiment {
    pub numero: usize,
    pub reference: u32,
    pub x: i32,
    pub z: i32,
    /// Sommets de l'emprise autour du centre, d'aire positive.
    pub sommets: Vec<[i32; 2]>,
    pub hauteur: i32,
    /// Altitudes basse, médiane et haute du terrain sous l'emprise.
    pub sol: [i32; 3],
    /// Abscisse et écart sur l'axe du circuit (m).
    pub s: i32,
    pub d: i32,
    /// Usage : `C` pour un commerce.
    pub usage: char,
    /// Toit de tuiles à deux pans, sinon toit plat.
    pub tuiles: bool,
    pub teinte: usize,
    pub volet: usize,
    /// Arêtes vues de la route.
    pub rue: Vec<usize>,
}
/// Bâtiment des îles, en mètres.
#[derive(Clone, Debug)]
pub(super) struct Edifice {
    pub pierre: bool,
    pub sol: f64,
    pub hauteur: f64,
    pub sommets: Vec<[f64; 2]>,
    pub triangles: Vec<[usize; 3]>,
}
#[derive(Clone, Debug)]
pub(super) struct Archipel {
    /// L'île d'If à 8 m, puis l'archipel à 16 m.
    pub grilles: [Grille; 2],
    pub edifices: Vec<Edifice>,
    /// Points des murs : x, z, crête, pied.
    pub murs: Vec<Vec<[f64; 4]>>,
}

/// Entiers en zigzag par groupes de sept bits.
struct Suite(std::vec::IntoIter<u8>);
impl Suite {
    fn ouvrir(fichier: &[u8]) -> Option<Self> {
        let octets = decompress_to_vec_zlib_with_limit(fichier, 8 << 20).ok()?;
        Some(Self(octets.into_iter()))
    }
    fn entier(&mut self) -> Option<i64> {
        let mut z = 0_u64;
        for rang in (0..56).step_by(7) {
            let o = self.0.next()?;
            z |= u64::from(o & 127) << rang;
            if o < 128 {
                return Some((z >> 1) as i64 ^ -((z & 1) as i64));
            }
        }
        None
    }
    fn court<T: TryFrom<i64>>(&mut self) -> Option<T> {
        self.entier()?.try_into().ok()
    }
    /// Lignes de `N` nombres, précédées de leur nombre total.
    fn lignes<T: TryFrom<i64>, const N: usize>(&mut self) -> Option<Vec<[T; N]>> {
        let n: usize = self.court()?;
        (0..n / N)
            .map(|_| {
                let ligne: Vec<T> = (0..N).map(|_| self.court()).collect::<Option<_>>()?;
                ligne.try_into().ok()
            })
            .collect()
    }
    fn dixiemes<const N: usize>(&mut self) -> Option<Vec<[f64; N]>> {
        let lignes = self.lignes::<i32, N>()?;
        Some(
            (lignes.iter())
                .map(|l| l.map(|v| f64::from(v) / 10.))
                .collect(),
        )
    }
    fn grille(&mut self) -> Option<Grille> {
        let [x0, z0, pas] = [self.entier()?, self.entier()?, self.entier()?].map(|v| v as f64);
        let (nx, nz): (usize, usize) = (self.court()?, self.court()?);
        let mut altitude = 0;
        let h = (0..nx * nz)
            .map(|_| {
                altitude += self.entier()?;
                Some((altitude as f64 / 10.) as f32)
            })
            .collect::<Option<_>>()?;
        Some(Grille {
            x0,
            z0,
            pas,
            nx,
            nz,
            h,
        })
    }
    fn batiment(&mut self, numero: usize) -> Option<Batiment> {
        Some(Batiment {
            numero,
            reference: self.court()?,
            x: self.court()?,
            z: self.court()?,
            hauteur: self.court()?,
            sol: [self.court()?, self.court()?, self.court()?],
            s: self.court()?,
            d: self.court()?,
            usage: self.court::<u8>()?.into(),
            tuiles: self.entier()? == i64::from(b't'),
            teinte: self.court()?,
            volet: self.court()?,
            sommets: self.lignes()?,
            rue: self.lignes()?.into_iter().map(|[i]| i).collect(),
        })
    }
    fn edifice(&mut self) -> Option<Edifice> {
        let pierre = self.entier()? != 0;
        let [sol, hauteur] = *self.dixiemes()?.first()?;
        Some(Edifice {
            pierre,
            sol,
            hauteur,
            sommets: self.dixiemes()?,
            triangles: self.lignes()?,
        })
    }
    fn plusieurs<T>(&mut self, lire: impl Fn(&mut Self, usize) -> Option<T>) -> Option<Vec<T>> {
        let n: usize = self.court()?;
        (0..n).map(|rang| lire(self, rang)).collect()
    }
}

pub(super) fn relief() -> Option<Grille> {
    Suite::ouvrir(include_bytes!("../../../decors/marseille/relief.bin"))?.grille()
}
/// Bâtiments le long du circuit, dans l'ordre de leur numéro.
pub fn batiments() -> Option<Vec<Batiment>> {
    Suite::ouvrir(include_bytes!("../../../decors/marseille/bati.bin"))?
        .plusieurs(Suite::batiment)
}
pub(super) fn archipel() -> Option<Archipel> {
    let mut s = Suite::ouvrir(include_bytes!("../../../decors/marseille/frioul.bin"))?;
    Some(Archipel {
        grilles: [s.grille()?, s.grille()?],
        edifices: s.plusieurs(|s, _| s.edifice())?,
        murs: s.plusieurs(|s, _| s.dixiemes())?,
    })
}
