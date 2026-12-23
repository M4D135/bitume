//! Fichier `.sol` : une table compacte par circuit, valable pour trois moteurs JavaScript.
//!
//! Les moteurs donnent la même structure ; seuls des derniers bits changent. Le fichier
//! garde les valeurs de V8 x86-64, puis les écarts des deux autres.
//!
//! `BTSOL\x01`, taille dépliée (u32), puis un flux zlib de quatre colonnes :
//! - entiers : tous les comptes, rangs et triangles, en base 128, avec les textes ;
//! - simples : bits des sommets, en différence avec le sommet précédent ;
//! - doubles : positions, rotations, tailles, un plan par rang d'octet ;
//! - écarts : pour Jsc puis V8 arm64, rang et différence de chaque valeur changée.
use super::*;
use crate::obstacles::Source;
use miniz_oxide::deflate::compress_to_vec_zlib;
use miniz_oxide::inflate::decompress_to_vec_zlib_with_limit;

const MAGIE: &[u8; 6] = b"BTSOL\x01";
/// Le plus grand circuit déplie 2,4 Mo.
const LIMITE: usize = 32 << 20;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Erreur {
    Entete,
    Compression,
    Tronque,
    /// Valeur impossible : nom du champ.
    Valeur(&'static str),
    /// Deux moteurs ne donnent pas la même structure.
    Structure,
}
impl std::fmt::Display for Erreur {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Entete => write!(f, "Fichier de solides inconnu"),
            Self::Compression => write!(f, "Fichier de solides abîmé"),
            Self::Tronque => write!(f, "Fichier de solides incomplet"),
            Self::Valeur(nom) => write!(f, "Solides : {nom} impossible"),
            Self::Structure => write!(f, "Solides : structures différentes entre moteurs"),
        }
    }
}
impl std::error::Error for Erreur {}
type R<T> = Result<T, Erreur>;

fn zigzag(d: u64) -> u64 {
    (d << 1) ^ ((d as i64 >> 63) as u64)
}
fn dezigzag(z: u64) -> u64 {
    (z >> 1) ^ (z & 1).wrapping_neg()
}
fn ecrire_entier(o: &mut Vec<u8>, mut v: u64) {
    while v > 127 {
        o.push(v as u8 | 128);
        v >>= 7;
    }
    o.push(v as u8);
}
struct Lecteur<'a>(&'a [u8]);
impl<'a> Lecteur<'a> {
    fn octets(&mut self, n: usize) -> R<&'a [u8]> {
        let (a, b) = self.0.split_at_checked(n).ok_or(Erreur::Tronque)?;
        self.0 = b;
        Ok(a)
    }
    fn entier(&mut self) -> R<u64> {
        let mut v = 0;
        for k in 0..10 {
            let o = self.octets(1)?[0];
            v |= u64::from(o & 127) << (7 * k);
            if o < 128 {
                return Ok(v);
            }
        }
        Err(Erreur::Valeur("entier"))
    }
    fn u32(&mut self) -> R<u32> {
        self.entier()?
            .try_into()
            .map_err(|_| Erreur::Valeur("rang"))
    }
    /// Un compte dont chaque élément occupe encore au moins un octet ici.
    fn compte(&mut self) -> R<usize> {
        let n = self.entier()?;
        if n > self.0.len() as u64 {
            return Err(Erreur::Tronque);
        }
        Ok(n as usize)
    }
    fn bloc(&mut self) -> R<Self> {
        let n = self.compte()?;
        Ok(Self(self.octets(n)?))
    }
}

/// Valeurs d'une table, structure d'un côté et nombres de l'autre.
#[derive(Default)]
struct Colonnes {
    entiers: Vec<u8>,
    simples: Vec<u32>,
    doubles: Vec<u64>,
}
impl Colonnes {
    fn u(&mut self, v: impl TryInto<u64>) {
        ecrire_entier(&mut self.entiers, v.try_into().unwrap_or(0));
    }
    fn f(&mut self, v: &[f64]) {
        self.doubles.extend(v.iter().map(|v| v.to_bits()));
    }
}

fn champs(s: &Source) -> (u32, Vec<f64>) {
    match *s {
        Source::Boite {
            x,
            z,
            ymin,
            ymax,
            angle,
            hx,
            hz,
        } => (0, vec![x, z, ymin, ymax, angle, hx, hz]),
        Source::Cercle {
            x,
            z,
            ymin,
            ymax,
            r,
        } => (1, vec![x, z, ymin, ymax, r]),
        Source::Prisme { p, s, r, .. } => (2, [p, s, r].concat()),
    }
}

fn decomposer(t: &Solides) -> Colonnes {
    let mut c = Colonnes::default();
    c.u(t.textes.len());
    for s in &t.textes {
        c.u(s.len());
        c.entiers.extend(s.as_bytes());
    }
    c.u(t.triangles_eau);
    c.u(t.maillages.len());
    for g in &t.maillages {
        let (sommets, indices) = (&t.sommets[g.sommets.clone()], &t.indices[g.indices.clone()]);
        c.u(sommets.len() / 3);
        c.u(indices.len() / 3);
        let mut avant = 0;
        for &i in indices {
            c.u(zigzag(u64::from(i).wrapping_sub(avant)));
            avant = u64::from(i);
        }
        c.simples.extend(sommets.iter().map(|v| v.to_bits()));
    }
    c.u(t.solides.len());
    let mut avant = 0;
    for s in &t.solides {
        c.u(s.genre);
        c.u(zigzag(u64::from(s.index).wrapping_sub(avant)));
        avant = u64::from(s.index);
        c.u(match s.forme {
            Forme::Boite(_) => 0,
            Forme::Maillage(k) => k + 1,
        });
        c.u(u8::from(s.sol));
        match &s.origine {
            Origine::Nappe(p) => {
                c.u(0u8);
                c.entiers.extend(&t.surfaces[p.clone()]);
            }
            Origine::Obstacle => c.u(1u8),
            Origine::Primitive(None) => c.u(2u8),
            Origine::Primitive(Some(k)) => c.u(3 + k),
        }
    }
    for a in 0..3 {
        t.solides.iter().for_each(|s| c.f(&[s.pose.position[a]]));
    }
    for a in 0..4 {
        t.solides.iter().for_each(|s| c.f(&[s.pose.quaternion[a]]));
    }
    for a in 0..3 {
        for s in &t.solides {
            if let Forme::Boite(d) = s.forme {
                c.f(&[d[a]]);
            }
        }
    }
    c.u(t.mobiles.len());
    for m in &t.mobiles {
        c.u(m.modele);
        c.u(m.genre);
        c.u(m.sections.len());
        for s in &m.sections {
            c.u(s.len() / 3);
            c.simples.extend(s.iter().map(|v| v.to_bits()));
        }
        c.f(&m.pose.position);
        c.f(&m.pose.quaternion);
        c.f(&m.taille);
        c.f(&m.rotation);
        c.f(&[m.masse, m.amortissement, m.rayon]);
    }
    c.u(t.obstacles.len());
    for o in &t.obstacles {
        let (genre, valeurs) = champs(&o.source);
        c.u(genre);
        c.u(o.genre);
        if let Source::Prisme { cotes, .. } = o.source {
            c.u(cotes);
        }
        c.f(&valeurs);
    }
    c
}

/// Nombres rendus dans l'ordre où ils ont été rangés.
struct Nombres<'a> {
    simples: &'a [u32],
    doubles: &'a [u64],
}
impl Nombres<'_> {
    fn f32s(&mut self, sommets: usize, vers: &mut Vec<f32>) -> R<()> {
        let n = sommets.saturating_mul(3);
        let (a, b) = self.simples.split_at_checked(n).ok_or(Erreur::Tronque)?;
        self.simples = b;
        for &v in a {
            let v = f32::from_bits(v);
            if !v.is_finite() {
                return Err(Erreur::Valeur("sommet"));
            }
            vers.push(v);
        }
        Ok(())
    }
    fn f64(&mut self) -> R<f64> {
        let (&v, reste) = self.doubles.split_first().ok_or(Erreur::Tronque)?;
        self.doubles = reste;
        let v = f64::from_bits(v);
        v.is_finite().then_some(v).ok_or(Erreur::Valeur("réel"))
    }
    fn v<const N: usize>(&mut self) -> R<[f64; N]> {
        let mut v = [0.; N];
        for x in &mut v {
            *x = self.f64()?;
        }
        Ok(v)
    }
    /// Une composante de chaque élément à la fois.
    fn composantes<const N: usize>(&mut self, n: usize) -> R<Vec<[f64; N]>> {
        let mut v = vec![[0.; N]; n];
        for a in 0..N {
            for x in &mut v {
                x[a] = self.f64()?;
            }
        }
        Ok(v)
    }
}

fn verifier(pose: &Pose) -> R<()> {
    let n = pose.quaternion.iter().map(|v| v * v).sum::<f64>().sqrt();
    ((n - 1.).abs() <= 1e-5)
        .then_some(())
        .ok_or(Erreur::Valeur("rotation"))
}
fn positifs(v: &[f64]) -> R<()> {
    v.iter()
        .all(|&v| v > 0.)
        .then_some(())
        .ok_or(Erreur::Valeur("taille"))
}

fn recomposer(entiers: &[u8], mut n: Nombres) -> R<Solides> {
    let mut e = Lecteur(entiers);
    let mut t = Solides::default();
    for _ in 0..e.compte()? {
        let brut = e.bloc()?.0;
        let s = std::str::from_utf8(brut).map_err(|_| Erreur::Valeur("texte"))?;
        t.textes.push(s.to_owned());
    }
    let texte = |k: u32| {
        ((k as usize) < t.textes.len())
            .then_some(k)
            .ok_or(Erreur::Valeur("texte"))
    };
    t.triangles_eau = e.u32()?;
    for _ in 0..e.compte()? {
        let (sommets, triangles) = (e.u32()?, e.compte()?);
        let debut = (t.sommets.len(), t.indices.len());
        n.f32s(sommets as usize, &mut t.sommets)?;
        let mut i = 0u64;
        for _ in 0..3 * triangles {
            i = i.wrapping_add(dezigzag(e.entier()?));
            if i >= u64::from(sommets) {
                return Err(Erreur::Valeur("triangle"));
            }
            t.indices.push(i as u32);
        }
        t.maillages.push(Maillage {
            sommets: debut.0..t.sommets.len(),
            indices: debut.1..t.indices.len(),
        });
    }
    // Forme, sol, genre, index, origine ; les nombres suivent en colonnes.
    let mut structure = Vec::new();
    let (mut avant, mut boites) = (0u64, 0);
    for _ in 0..e.compte()? {
        let genre = texte(e.u32()?)?;
        avant = avant.wrapping_add(dezigzag(e.entier()?));
        let index = u32::try_from(avant).map_err(|_| Erreur::Valeur("rang"))?;
        let forme = e.u32()? as usize;
        if forme > t.maillages.len() {
            return Err(Erreur::Valeur("maillage"));
        }
        boites += usize::from(forme == 0);
        let sol = match e.u32()? {
            0 => false,
            1 => true,
            _ => return Err(Erreur::Valeur("groupe")),
        };
        let origine = match e.u32()? {
            0 => {
                let g = forme.checked_sub(1).ok_or(Erreur::Valeur("nappe"))?;
                let s = e.octets(t.maillages[g].indices.len() / 3)?;
                if s.iter().any(|&s| s as usize >= SURFACES.len()) {
                    return Err(Erreur::Valeur("surface"));
                }
                let debut = t.surfaces.len();
                t.surfaces.extend(s);
                Origine::Nappe(debut..t.surfaces.len())
            }
            1 => Origine::Obstacle,
            2 => Origine::Primitive(None),
            k => Origine::Primitive(Some(texte(k - 3)?)),
        };
        structure.push((forme, sol, genre, index, origine));
    }
    let positions = n.composantes::<3>(structure.len())?;
    let quaternions = n.composantes::<4>(structure.len())?;
    let mut demis = n.composantes::<3>(boites)?.into_iter();
    for (((forme, sol, genre, index, origine), position), quaternion) in
        structure.into_iter().zip(positions).zip(quaternions)
    {
        let pose = Pose {
            position,
            quaternion,
        };
        verifier(&pose)?;
        let forme = match forme {
            0 => {
                let d = demis.next().ok_or(Erreur::Tronque)?;
                positifs(&d)?;
                Forme::Boite(d)
            }
            k => Forme::Maillage(k as u32 - 1),
        };
        t.solides.push(Solide {
            pose,
            forme,
            sol,
            genre,
            index,
            origine,
        });
    }
    for _ in 0..e.compte()? {
        let (modele, genre) = (texte(e.u32()?)?, texte(e.u32()?)?);
        let mut sections = Vec::new();
        for _ in 0..e.compte()? {
            let mut s = Vec::new();
            n.f32s(e.u32()? as usize, &mut s)?;
            sections.push(s);
        }
        let pose = Pose {
            position: n.v()?,
            quaternion: n.v()?,
        };
        verifier(&pose)?;
        let (taille, rotation, [masse, amortissement, rayon]) = (n.v()?, n.v()?, n.v()?);
        positifs(&[masse, rayon])?;
        t.mobiles.push(Mobile {
            pose,
            sections,
            masse,
            amortissement,
            modele,
            taille,
            rotation,
            rayon,
            genre,
        });
    }
    for _ in 0..e.compte()? {
        let (type_, genre) = (e.u32()?, texte(e.u32()?)?);
        let source = match type_ {
            0 => {
                let [x, z, ymin, ymax, angle, hx, hz] = n.v()?;
                Source::Boite {
                    x,
                    z,
                    ymin,
                    ymax,
                    angle,
                    hx,
                    hz,
                }
            }
            1 => {
                let [x, z, ymin, ymax, r] = n.v()?;
                Source::Cercle {
                    x,
                    z,
                    ymin,
                    ymax,
                    r,
                }
            }
            2 => Source::Prisme {
                cotes: e.u32()?,
                p: n.v()?,
                s: n.v()?,
                r: n.v()?,
            },
            _ => return Err(Erreur::Valeur("obstacle")),
        };
        t.obstacles.push(Descripteur { genre, source });
    }
    if !e.0.is_empty() || !n.simples.is_empty() || !n.doubles.is_empty() {
        return Err(Erreur::Valeur("reste"));
    }
    Ok(t)
}

fn ecrire_bloc(o: &mut Vec<u8>, b: &[u8]) {
    ecrire_entier(o, b.len() as u64);
    o.extend(b);
}
/// Rang relatif et différence de chaque valeur changée.
fn ecarts(o: &mut Vec<u8>, base: &[u64], autre: &[u64]) {
    let changes: Vec<_> = (0..base.len()).filter(|&i| base[i] != autre[i]).collect();
    ecrire_entier(o, changes.len() as u64);
    let mut avant = 0;
    for i in changes {
        ecrire_entier(o, (i - avant) as u64);
        ecrire_entier(o, zigzag(autre[i].wrapping_sub(base[i])));
        avant = i;
    }
}
fn corriger(e: &mut Lecteur, valeurs: &mut [u64]) -> R<()> {
    let mut i = 0usize;
    for _ in 0..e.compte()? {
        i = i.saturating_add(e.u32()? as usize);
        let v = valeurs.get_mut(i).ok_or(Erreur::Valeur("écart"))?;
        *v = v.wrapping_add(dezigzag(e.entier()?));
    }
    Ok(())
}
fn elargir(v: &[u32]) -> Vec<u64> {
    v.iter().map(|&v| v.into()).collect()
}

/// Range les tables des trois moteurs, dans l'ordre de `Moteur::TOUS`.
pub fn ecrire(tables: [&Solides; 3]) -> R<Vec<u8>> {
    let [base, jsc, arm] = tables.map(decomposer);
    let mut o = Vec::new();
    ecrire_bloc(&mut o, &base.entiers);
    let mut bloc = Vec::new();
    for (i, &v) in base.simples.iter().enumerate() {
        let avant = i.checked_sub(3).map_or(0, |k| base.simples[k]);
        ecrire_entier(&mut bloc, zigzag(v.wrapping_sub(avant) as i32 as u64));
    }
    ecrire_entier(&mut o, base.simples.len() as u64);
    ecrire_bloc(&mut o, &bloc);
    bloc.clear();
    for rang in 0..8 {
        bloc.extend(base.doubles.iter().map(|v| v.to_le_bytes()[rang]));
    }
    ecrire_bloc(&mut o, &bloc);
    let simples = elargir(&base.simples);
    for autre in [&jsc, &arm] {
        if autre.entiers != base.entiers
            || autre.simples.len() != simples.len()
            || autre.doubles.len() != base.doubles.len()
        {
            return Err(Erreur::Structure);
        }
        bloc.clear();
        ecarts(&mut bloc, &simples, &elargir(&autre.simples));
        ecarts(&mut bloc, &base.doubles, &autre.doubles);
        ecrire_bloc(&mut o, &bloc);
    }
    let mut fichier = MAGIE.to_vec();
    fichier.extend((o.len() as u32).to_le_bytes());
    fichier.extend(compress_to_vec_zlib(&o, 10));
    Ok(fichier)
}

impl Solides {
    /// Lit et contrôle une table. Aucun fichier, même abîmé, ne fait paniquer.
    pub fn lire(fichier: &[u8], moteur: Moteur) -> R<Self> {
        let corps = fichier.strip_prefix(MAGIE).ok_or(Erreur::Entete)?;
        let (taille, corps) = corps.split_first_chunk::<4>().ok_or(Erreur::Entete)?;
        let taille = u32::from_le_bytes(*taille) as usize;
        if taille > LIMITE {
            return Err(Erreur::Entete);
        }
        let o =
            decompress_to_vec_zlib_with_limit(corps, taille).map_err(|_| Erreur::Compression)?;
        if o.len() != taille {
            return Err(Erreur::Tronque);
        }
        let mut e = Lecteur(&o);
        let entiers = e.bloc()?.0;
        let nombre = e.compte()?;
        let mut bloc = e.bloc()?;
        let mut simples: Vec<u64> = Vec::with_capacity(nombre);
        for i in 0..nombre {
            let avant = i.checked_sub(3).map_or(0, |k| simples[k]);
            let v = avant.wrapping_add(dezigzag(bloc.entier()?));
            simples.push(v & 0xffff_ffff);
        }
        let plans = e.bloc()?.0;
        let n = plans.len() / 8;
        if !bloc.0.is_empty() || plans.len() % 8 != 0 {
            return Err(Erreur::Valeur("colonne"));
        }
        let mut doubles: Vec<u64> = (0..n)
            .map(|i| u64::from_le_bytes(std::array::from_fn(|rang| plans[rang * n + i])))
            .collect();
        for m in [Moteur::Jsc, Moteur::V8Arm64] {
            let mut ecarts = e.bloc()?;
            if m == moteur {
                corriger(&mut ecarts, &mut simples)?;
                corriger(&mut ecarts, &mut doubles)?;
            }
        }
        let simples: Vec<u32> = simples
            .into_iter()
            .map(|v| v.try_into().map_err(|_| Erreur::Valeur("sommet")))
            .collect::<R<_>>()?;
        recomposer(
            entiers,
            Nombres {
                simples: &simples,
                doubles: &doubles,
            },
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fichier(id: &str) -> Vec<u8> {
        let nom = format!("{}/solides/{id}.sol", env!("CARGO_MANIFEST_DIR"));
        std::fs::read(nom).unwrap()
    }
    #[test]
    fn neuf_circuits_pour_trois_moteurs() {
        for c in &crate::CIRCUITS {
            let f = fichier(c.id);
            let t = Moteur::TOUS.map(|m| Solides::lire(&f, m).unwrap());
            assert!(t[0] != t[1] && t[0] != t[2] && t[1] != t[2]);
            assert_eq!(ecrire(t.each_ref()).unwrap(), f);
        }
    }
    #[test]
    fn structures_differentes_refusees() {
        let t = Solides::lire(&fichier("ovale-des-forges"), Moteur::Jsc).unwrap();
        let mut autre = t.clone();
        autre.surfaces[0] ^= 1;
        assert_eq!(ecrire([&t, &autre, &t]), Err(Erreur::Structure));
    }
    #[test]
    fn fichier_abime_refuse() {
        let f = fichier("ovale-des-forges");
        for n in [0, 5, 9, 200, f.len() - 1] {
            assert!(Solides::lire(&f[..n], Moteur::Jsc).is_err());
        }
        // La somme zlib arrête un octet changé ; sans elle, la lecture doit quand même
        // rendre une erreur ou une table cohérente, jamais paniquer.
        let deplie = decompress_to_vec_zlib_with_limit(&f[10..], LIMITE).unwrap();
        for k in 0..400 {
            let mut o = deplie.clone();
            let rang = k * 2654435761 % if k % 2 == 0 { 300 } else { o.len() };
            o[rang] = o[rang].wrapping_add(1 + k as u8 % 255);
            let mut abime = f[..10].to_vec();
            abime.extend(compress_to_vec_zlib(&o, 1));
            if let Ok(t) = Solides::lire(&abime, Moteur::V8Arm64) {
                for g in 0..t.maillages.len() as u32 {
                    assert!(!t.maillage(g).1.is_empty() || t.maillage(g).0.is_empty());
                }
                t.index(Moteur::V8Arm64);
            }
        }
    }
}
