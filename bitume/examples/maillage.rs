//! Rejoue les cas de `controles/maillage-cas.mjs` et écrit le même flux que le
//! témoin C++ `controles/maillage-bitume.cpp`.
//!   maillage <cas> <flux>
use bitume::maillage::*;
use std::fs::File;
use std::io::{BufReader, BufWriter, Read, Result, Write};
use std::time::{Duration, Instant};

struct Cas(BufReader<File>);
impl Cas {
    fn mot(&mut self) -> Result<u32> {
        let mut b = [0; 4];
        self.0.read_exact(&mut b)?;
        Ok(u32::from_le_bytes(b))
    }
    fn mots(&mut self, n: usize) -> Result<Vec<u32>> {
        (0..n).map(|_| self.mot()).collect()
    }
    fn flottants<const N: usize>(&mut self) -> Result<[f32; N]> {
        let mut v = [0.; N];
        for x in &mut v {
            *x = f32::from_bits(self.mot()?);
        }
        Ok(v)
    }
    fn point(&mut self) -> Result<P> {
        let [x, y, z] = self.flottants()?;
        Ok(P { x, y, z })
    }
    fn sommet(&mut self) -> Result<Sommet> {
        let [x, y, z, nx, ny, nz, r, g, b, a, matiere, groupe] = self.flottants()?;
        Ok(Sommet {
            x,
            y,
            z,
            nx,
            ny,
            nz,
            r,
            g,
            b,
            a,
            matiere,
            groupe,
        })
    }
}
struct Flux(BufWriter<File>);
impl Flux {
    fn mots(&mut self, v: &[u32]) -> Result<()> {
        v.iter()
            .try_for_each(|m| self.0.write_all(&m.to_le_bytes()))
    }
    /// Un NaN n'a pas de signe garanti d'un processeur à l'autre.
    fn nombres(&mut self, v: &[f32]) -> Result<()> {
        v.iter()
            .try_for_each(|x| self.mots(&[if x.is_nan() { 0x7fc00000 } else { x.to_bits() }]))
    }
    fn points(&mut self, v: &[P]) -> Result<()> {
        v.iter().try_for_each(|q| self.nombres(&[q.x, q.y, q.z]))
    }
}

fn main() -> Result<()> {
    let noms: Vec<_> = std::env::args_os().skip(1).collect();
    let [cas, flux] = &noms[..] else {
        eprintln!("usage : maillage <cas> <flux>");
        std::process::exit(2);
    };
    let mut cas = Cas(BufReader::new(File::open(cas)?));
    let mut flux = Flux(BufWriter::new(File::create(flux)?));
    let (mut sommets, mut indices) = (Vec::new(), Vec::new());
    let mut duree = Duration::ZERO;
    loop {
        match cas.mot()? {
            0 => break,
            1 => {
                let (n, m) = (cas.mot()?, cas.mot()? as usize);
                sommets = (0..n).map(|_| cas.sommet()).collect::<Result<_>>()?;
                indices = cas.mots(m)?;
            }
            2 => {
                let (superposees, fils) = (cas.mot()? != 0, cas.mot()?);
                let [semis] = cas.flottants()?;
                let etages = (0..cas.mot()?)
                    .map(|_| {
                        let [erreur, normale] = cas.flottants()?;
                        Ok(Etage { erreur, normale })
                    })
                    .collect::<Result<Vec<_>>>()?;
                let debut = Instant::now();
                let a = alleger(&sommets, &indices, &etages, superposees, fils, semis);
                duree += debut.elapsed();
                for e in a {
                    flux.mots(&[e.indices.len() as u32])?;
                    flux.mots(&e.indices)?;
                    flux.nombres(&[e.ecart, e.disparue])?;
                }
            }
            3 => {
                let m = Pieces::new(&sommets, &indices);
                flux.mots(&[m.nombre])?;
                flux.mots(&m.noeud)?;
                flux.mots(&m.piece)?;
                flux.mots(&[m.pos.len() as u32])?;
                flux.points(&m.pos)?;
            }
            4 => {
                let couches = Couches::new(&indices, &Pieces::new(&sommets, &indices));
                let n = cas.mot()? as usize;
                let lieux = (0..n)
                    .map(|_| Ok((cas.point()?, cas.point()?)))
                    .collect::<Result<Vec<_>>>()?;
                for (p, n) in lieux {
                    flux.nombres(&[couches.jeu(p, n, cas.mot()?)])?;
                }
            }
            5 => {
                for _ in 0..cas.mot()? {
                    let (p, a, b, c) = (cas.point()?, cas.point()?, cas.point()?, cas.point()?);
                    let w = proche(p, a, b, c);
                    flux.nombres(&w)?;
                    flux.points(&[melange(a, b, c, &w), vectoriel(a, b)])?;
                    flux.nombres(&[prod(p, a), longueur(b), distance_segment(p, a, b)])?;
                }
            }
            bloc => {
                eprintln!("Bloc inconnu : {bloc}");
                std::process::exit(2);
            }
        }
    }
    eprintln!("alleger : {} ms", duree.as_millis());
    flux.0.flush()
}
