//! Construction et contrôle des tables de solides : voir controles/generer-solides.sh
//! et controles/comparer-solides.sh.
use bitume::obstacles::{Caisse, Descripteur, Index, Objet, Source, tester};
use bitume::solides::{Forme, Maillage, Mobile, Monde, Moteur, Origine, Pose, Reglages, Solide};
use bitume::solides::{Montage, SOL, Solides, Statistiques, format, rotation};
use std::collections::HashMap;
use std::error::Error;
use std::path::Path;
use std::time::Instant;

type R<T> = Result<T, Box<dyn Error>>;

/// Lecture du flux écrit par controles/solides-flux.js.
struct Entree<'a>(&'a [u8]);
impl<'a> Entree<'a> {
    fn octets(&mut self, n: usize) -> R<&'a [u8]> {
        let (a, b) = self.0.split_at_checked(n).ok_or("flux incomplet")?;
        self.0 = b;
        Ok(a)
    }
    fn u32(&mut self) -> R<u32> {
        Ok(u32::from_le_bytes(self.octets(4)?.try_into()?))
    }
    fn f64(&mut self) -> R<f64> {
        Ok(f64::from_le_bytes(self.octets(8)?.try_into()?))
    }
    fn v<const N: usize>(&mut self) -> R<[f64; N]> {
        let mut v = [0.; N];
        for x in &mut v {
            *x = self.f64()?;
        }
        Ok(v)
    }
    fn u8s(&mut self) -> R<&'a [u8]> {
        let n = self.u32()? as usize;
        self.octets(n)
    }
    fn mots(&mut self) -> R<Vec<u32>> {
        let n = self.u32()? as usize;
        let mots = self.octets(4 * n)?.chunks_exact(4);
        Ok(mots
            .map(|m| u32::from_le_bytes([m[0], m[1], m[2], m[3]]))
            .collect())
    }
    fn texte(&mut self) -> R<String> {
        Ok(std::str::from_utf8(self.u8s()?)?.to_owned())
    }
    /// Type, réglages et rotation des options de l'adaptateur PhysX.
    fn options(&mut self) -> R<(String, Reglages, [f64; 4])> {
        let nom = self.texte()?;
        let r = Reglages {
            groupe: self.u32()?,
            masque: self.u32()?,
            requete: self.u32()?,
            frottement: self.f64()?,
            restitution: self.f64()?,
        };
        Ok((nom, r, self.v()?))
    }
    fn source(&mut self) -> R<(Source, String)> {
        let (type_, genre) = (self.u32()?, self.texte()?);
        Ok((self.champs(type_)?, genre))
    }
    fn champs(&mut self, type_: u32) -> R<Source> {
        Ok(match type_ {
            0 => {
                let [x, z, ymin, ymax, angle, hx, hz] = self.v()?;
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
                let [x, z, ymin, ymax, r] = self.v()?;
                Source::Cercle {
                    x,
                    z,
                    ymin,
                    ymax,
                    r,
                }
            }
            2 => {
                let (p, s, r) = (self.v()?, self.v()?, self.v()?);
                let cotes = self.f64()? as u32;
                Source::Prisme { p, s, r, cotes }
            }
            _ => return Err("obstacle inconnu".into()),
        })
    }
}

/// Même flux que controles/solides-flux.js, champ pour champ.
#[derive(Default)]
struct Flux {
    o: Vec<u8>,
    appels: u32,
}
impl Flux {
    fn u32(&mut self, v: u32) {
        self.o.extend(v.to_le_bytes());
    }
    fn f(&mut self, v: &[f64]) {
        // Un seul NaN : JavaScript n'en distingue pas les bits.
        let bits = |v: &f64| if v.is_nan() { f64::NAN } else { *v }.to_le_bytes();
        v.iter().for_each(|v| self.o.extend(bits(v)));
    }
    fn f32s(&mut self, v: &[f32]) {
        self.u32(v.len() as u32);
        v.iter().for_each(|v| self.o.extend(v.to_le_bytes()));
    }
    fn u32s(&mut self, v: &[u32]) {
        self.u32(v.len() as u32);
        v.iter().for_each(|&v| self.u32(v));
    }
    fn u8s(&mut self, v: &[u8]) {
        self.u32(v.len() as u32);
        self.o.extend(v);
    }
    fn texte(&mut self, s: &str) {
        self.u8s(s.as_bytes());
    }
    fn options(&mut self, nom: &str, r: &Reglages, q: &[f64; 4]) {
        self.texte(nom);
        self.u32(r.groupe);
        self.u32(r.masque);
        self.u32(r.requete);
        self.f(&[r.frottement, r.restitution]);
        self.f(q);
    }
    fn numero(&mut self) -> Result<u32, String> {
        self.appels += 1;
        Ok(self.appels)
    }

    fn montage(&mut self, t: &Solides, m: &Montage) {
        self.u32s(&m.ids);
        self.u32(m.ids.len() as u32);
        for &id in &m.ids {
            self.u32(id);
            use bitume::solides::Acteur;
            let s = match m.acteur(id) {
                Some(Acteur::Solide(k)) => &t.solides[k as usize],
                Some(Acteur::Mobile(k)) => {
                    self.texte("mobile");
                    self.texte(t.texte(t.mobiles[k as usize].genre));
                    self.u32(2);
                    continue;
                }
                None => unreachable!("acteur sans numéro"),
            };
            self.texte(match s.origine {
                Origine::Nappe(_) => "nappe",
                Origine::Obstacle => "obstacle",
                Origine::Primitive(_) => "primitive",
            });
            self.texte(t.texte(s.genre));
            self.u32(if s.sol { 1 } else { 2 });
            self.u32(s.index);
            match &s.origine {
                Origine::Nappe(p) => self.u8s(&t.surfaces[p.clone()]),
                Origine::Obstacle => {}
                Origine::Primitive(nom) => self.texte(nom.map_or("", |k| t.texte(k))),
            }
        }
        let Statistiques {
            nappes,
            obstacles,
            complements,
            triangles_sol,
            triangles_obstacles,
            triangles_eau,
        } = m.statistiques;
        for v in [
            nappes,
            obstacles,
            complements,
            triangles_sol,
            triangles_obstacles,
            triangles_eau,
        ] {
            self.u32(v);
        }
        self.u32(t.mobiles.len() as u32);
        let premier = m.ids.len() - t.mobiles.len();
        for (o, &id) in t.mobiles.iter().zip(&m.ids[premier..]) {
            self.u32(id);
            self.f(&o.pose.position);
            self.f(&o.pose.quaternion);
            self.f(&[o.rayon]);
            self.texte(t.texte(o.modele));
            self.f(&o.pose.position);
            self.f(&o.rotation);
            self.f(&o.taille);
            self.texte(t.texte(o.genre));
            self.f(&[o.masse]);
        }
    }

    fn objet(&mut self, id: usize, o: &Objet, genre: &str) {
        let type_ = match o.source {
            Source::Boite { .. } => 0,
            Source::Cercle { .. } => 1,
            Source::Prisme { .. } => 2,
        };
        self.u32(type_);
        self.u32(id as u32);
        self.texte(genre);
        match o.source {
            Source::Boite {
                x,
                z,
                angle,
                hx,
                hz,
                ..
            } => self.f(&[x, z, o.ymin, o.ymax, angle, hx, hz]),
            Source::Cercle { x, z, r, .. } => self.f(&[x, z, o.ymin, o.ymax, r]),
            Source::Prisme { p, s, r, cotes } => {
                let Some(q) = &o.prisme else {
                    unreachable!("prisme sans géométrie")
                };
                self.f(&p);
                self.f(&s);
                self.f(&r);
                self.f(&[cotes.into()]);
                self.f(&p);
                for a in 0..3 {
                    self.f(&[q.min[a], q.max[a]]);
                }
                for v in [&q.sommets[..], &q.axes, &q.aretes] {
                    self.u32(v.len() as u32);
                    v.iter().for_each(|v| self.f(v));
                }
            }
        }
    }
    fn index(&mut self, index: &Index, textes: &[String]) {
        self.u32(index.objets.len() as u32);
        for (id, o) in index.objets.iter().enumerate() {
            self.objet(id, o, &textes[o.genre as usize]);
        }
        self.u32(4 * index.boites.len() as u32);
        index.boites.iter().for_each(|b| self.f(b));
        self.u32(index.cellules.len() as u32);
        let mut colonnes: Vec<(i64, Vec<usize>)> = Vec::new();
        for (k, c) in index.cellules.iter().enumerate() {
            self.f(&[c.x as f64, c.z as f64]);
            self.u32s(index.cellule(c.x, c.z));
            match colonnes.iter_mut().find(|(x, _)| *x == c.x) {
                Some((_, l)) => l.push(k),
                None => colonnes.push((c.x, vec![k])),
            }
        }
        self.u32(colonnes.len() as u32);
        for (x, l) in colonnes {
            self.f(&[x as f64]);
            self.u32(l.len() as u32);
            for k in l {
                self.f(&[index.cellules[k].z as f64]);
                self.u32s(&index.cellules[k].ids);
            }
        }
        // Compteur de parcours et voisins : vides dans un index neuf.
        self.u32(0);
        self.u32(0);
    }
    fn surfaces(&mut self, t: &Solides, m: &Montage) {
        for &id in [0].iter().chain(&m.ids) {
            let faces = match m.acteur(id) {
                Some(bitume::solides::Acteur::Solide(k)) => match &t.solides[k as usize].origine {
                    Origine::Nappe(p) => p.len(),
                    _ => 1,
                },
                _ => 1,
            };
            for face in std::iter::once(None).chain((0..=faces).map(|f| Some(f as u32))) {
                self.o.push(match t.surface(m, id, face) {
                    None => 0,
                    Some("piste") => 1,
                    Some("vibreur") => 2,
                    Some("herbe") => 3,
                    Some(_) => 255,
                });
            }
        }
    }
    fn source(&mut self, t: &Solides) {
        self.u32(t.obstacles.len() as u32);
        for o in &t.obstacles {
            let (type_, valeurs) = match o.source {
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
                Source::Prisme { p, s, r, cotes } => {
                    (2, [&p[..], &s, &r, &[cotes.into()]].concat())
                }
            };
            self.u32(type_);
            self.texte(t.texte(o.genre));
            self.f(&valeurs);
        }
    }
}
impl Monde for Flux {
    type Erreur = String;
    fn boite(&mut self, p: &Pose, demi: [f64; 3], r: &Reglages) -> Result<u32, String> {
        self.u32(1);
        self.f(&p.position);
        self.f(&demi);
        self.options("static", r, &p.quaternion);
        self.numero()
    }
    fn maillage(
        &mut self,
        p: &Pose,
        sommets: &[f32],
        indices: &[u32],
        r: &Reglages,
    ) -> Result<u32, String> {
        self.u32(2);
        self.f32s(sommets);
        self.u32s(indices);
        self.f(&p.position);
        self.options("static", r, &p.quaternion);
        self.numero()
    }
    fn mobile(&mut self, m: &Mobile, r: &Reglages) -> Result<u32, String> {
        self.u32(3);
        self.f(&m.pose.position);
        self.u32(m.sections.len() as u32);
        for s in &m.sections {
            self.texte("convex");
            self.f32s(s);
        }
        self.options("dynamic", r, &m.pose.quaternion);
        self.f(&[m.masse, m.amortissement]);
        self.numero()
    }
    fn retirer(&mut self, _: u32) -> Result<(), String> {
        Ok(())
    }
}

/// Textes et maillages partagés. Un maillage n'est commun que s'il l'est dans les trois
/// moteurs, ce qui leur garantit la même structure.
#[derive(Default)]
struct Partage {
    textes: Vec<String>,
    maillages: HashMap<[Vec<u8>; 3], u32>,
}
impl Partage {
    fn texte(&mut self, s: String) -> u32 {
        let k = self.textes.iter().position(|t| *t == s);
        k.unwrap_or_else(|| {
            self.textes.push(s);
            self.textes.len() - 1
        }) as u32
    }
}

/// Reconstitue les trois tables depuis les relevés de l'original.
fn assembler(flux: &[Vec<u8>; 3], sources: &[Vec<u8>; 3]) -> R<[Solides; 3]> {
    let mut e = flux.each_ref().map(|f| Entree(f));
    let mut t: [Solides; 3] = Default::default();
    let mut partage = Partage::default();
    let appels = e.each_mut().map(|e| e.u32().unwrap_or(0));
    if appels.iter().any(|&n| n != appels[0]) {
        return Err("les moteurs ne font pas le même nombre d'appels".into());
    }
    for _ in 0..appels[0] {
        // Les maillages d'abord : ils décident du rang commun.
        let avant = e.each_ref().map(|e| e.0);
        if avant.iter().all(|b| b.starts_with(&[2, 0, 0, 0])) {
            let mut cle: [Vec<u8>; 3] = Default::default();
            for (e, cle) in e.iter_mut().zip(&mut cle) {
                e.u32()?;
                let debut = e.0;
                let n = e.u32()? as usize;
                e.octets(4 * n)?;
                e.mots()?;
                cle.extend(&debut[..debut.len() - e.0.len()]);
            }
            let rang = partage.maillages.len() as u32;
            let nouveau = !partage.maillages.contains_key(&cle);
            let rang = *partage.maillages.entry(cle).or_insert(rang);
            for ((e, avant), t) in e.iter_mut().zip(avant).zip(&mut t) {
                if nouveau {
                    let mut lu = Entree(&avant[4..]);
                    let (s, i) = (t.sommets.len(), t.indices.len());
                    t.sommets.extend(lu.mots()?.into_iter().map(f32::from_bits));
                    t.indices.extend(lu.mots()?);
                    t.maillages.push(Maillage {
                        sommets: s..t.sommets.len(),
                        indices: i..t.indices.len(),
                    });
                }
                let position = e.v()?;
                let (_, r, quaternion) = e.options()?;
                let pose = Pose {
                    position,
                    quaternion,
                };
                t.solides
                    .push(solide(pose, Forme::Maillage(rang), r.groupe == SOL));
            }
            continue;
        }
        for (e, t) in e.iter_mut().zip(&mut t) {
            let genre = e.u32()?;
            let position = e.v()?;
            match genre {
                1 => {
                    let demi = e.v()?;
                    let (_, r, quaternion) = e.options()?;
                    let pose = Pose {
                        position,
                        quaternion,
                    };
                    t.solides
                        .push(solide(pose, Forme::Boite(demi), r.groupe == SOL));
                }
                3 => {
                    let mut sections = Vec::new();
                    for _ in 0..e.u32()? {
                        e.texte()?;
                        sections.push(e.mots()?.into_iter().map(f32::from_bits).collect());
                    }
                    let (_, _, quaternion) = e.options()?;
                    let [masse, amortissement] = e.v()?;
                    t.mobiles.push(Mobile {
                        pose: Pose {
                            position,
                            quaternion,
                        },
                        sections,
                        masse,
                        amortissement,
                        modele: 0,
                        taille: [0.; 3],
                        rotation: [0.; 3],
                        rayon: 0.,
                        genre: 0,
                    });
                }
                _ => return Err("appels différents entre moteurs".into()),
            }
        }
    }
    for ((e, t), source) in e.iter_mut().zip(&mut t).zip(sources) {
        e.mots()?;
        e.u32()?;
        for s in &mut t.solides {
            e.u32()?;
            let nom = e.texte()?;
            s.genre = partage.texte(e.texte()?);
            e.u32()?;
            s.index = e.u32()?;
            s.origine = match nom.as_str() {
                "nappe" => {
                    let debut = t.surfaces.len();
                    t.surfaces.extend(e.u8s()?);
                    Origine::Nappe(debut..t.surfaces.len())
                }
                "obstacle" => Origine::Obstacle,
                "primitive" => {
                    let nom = e.texte()?;
                    Origine::Primitive((!nom.is_empty()).then(|| partage.texte(nom)))
                }
                _ => return Err(format!("origine {nom}").into()),
            };
        }
        for m in &mut t.mobiles {
            e.u32()?;
            e.texte()?;
            m.genre = partage.texte(e.texte()?);
            e.u32()?;
        }
        for _ in 0..5 {
            e.u32()?;
        }
        t.triangles_eau = e.u32()?;
        e.u32()?;
        for m in &mut t.mobiles {
            e.u32()?;
            e.v::<7>()?;
            m.rayon = e.f64()?;
            m.modele = partage.texte(e.texte()?);
            e.v::<3>()?;
            m.rotation = e.v()?;
            m.taille = e.v()?;
            e.texte()?;
            e.f64()?;
        }
        let mut e = Entree(source);
        for _ in 0..e.u32()? {
            let (source, genre) = e.source()?;
            let genre = partage.texte(genre);
            t.obstacles.push(Descripteur { genre, source });
        }
    }
    for t in &mut t {
        t.textes.clone_from(&partage.textes);
    }
    Ok(t)
}
fn solide(pose: Pose, forme: Forme, sol: bool) -> Solide {
    Solide {
        pose,
        forme,
        sol,
        genre: 0,
        index: 0,
        origine: Origine::Obstacle,
    }
}

fn moteur(nom: &str) -> R<Moteur> {
    Ok(match nom {
        "jsc" => Moteur::Jsc,
        "node-x64" => Moteur::V8X64,
        "node" => Moteur::V8Arm64,
        _ => return Err(format!("moteur {nom}").into()),
    })
}
fn lire(dossier: &str, id: &str, m: Moteur) -> R<Solides> {
    let fichier = std::fs::read(Path::new(dossier).join(format!("{id}.sol")))?;
    Ok(Solides::lire(&fichier, m)?)
}

/// Listes, sondes et caisses tirées par controles/solides-banc.js.
fn obstacles(entree: &[u8], m: Moteur) -> R<Vec<u8>> {
    let (mut e, mut f) = (Entree(entree), Flux::default());
    for _ in 0..e.u32()? {
        let (mut liste, mut textes) = (Vec::new(), Vec::new());
        for _ in 0..e.u32()? {
            let (source, genre) = e.source()?;
            let rang = textes.len() as u32;
            textes.push(genre);
            liste.push(Descripteur {
                genre: rang,
                source,
            });
        }
        let index = Index::creer(&liste, m);
        f.index(&index, &textes);
        for _ in 0..e.u32()? {
            let [x, z, rayon] = e.v()?;
            f.f(&[index.sommet_proche(x, z, rayon)]);
        }
        for _ in 0..e.u32()? {
            let [x, z, angle, hx, hz, ymin, ymax] = e.v()?;
            let a = Caisse {
                x,
                z,
                angle,
                hx,
                hz,
                ymin,
                ymax,
            };
            for o in &index.objets {
                match tester(&a, o, m) {
                    None => f.u32(0),
                    Some(c) => {
                        f.u32(1);
                        f.f(&[c.nx, c.nz, c.profondeur]);
                    }
                }
            }
        }
        for _ in 0..e.u32()? {
            f.f(&rotation(e.v()?, m));
        }
    }
    Ok(f.o)
}

fn main() -> R<()> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    let circuits = || bitume::CIRCUITS.iter().map(|c| c.id);
    match args[..] {
        ["ecrire", x64, jsc, arm, sortie] => {
            let mut total = 0;
            for id in circuits() {
                let lire = |ext: &str| -> R<[Vec<u8>; 3]> {
                    let nom = |d: &str| std::fs::read(Path::new(d).join(format!("{id}.{ext}")));
                    Ok([nom(x64)?, nom(jsc)?, nom(arm)?])
                };
                let (flux, sources) = (lire("flux")?, lire("source")?);
                let tables = assembler(&flux, &sources)?;
                let fichier = format::ecrire(tables.each_ref())?;
                for (m, t) in Moteur::TOUS.into_iter().zip(&tables) {
                    if Solides::lire(&fichier, m)? != *t {
                        return Err(format!("{id} : relecture différente").into());
                    }
                }
                std::fs::write(Path::new(sortie).join(format!("{id}.sol")), &fichier)?;
                println!("{id} : {} octets, relevé {}", fichier.len(), flux[0].len());
                total += fichier.len();
            }
            println!("total : {total} octets");
        }
        ["flux", nom, tables, sortie] => {
            let m = moteur(nom)?;
            for id in circuits() {
                let t = lire(tables, id, m)?;
                let mut appels = Flux::default();
                let montage = t.installer(&mut appels)?;
                let mut f = Flux::default();
                f.u32(appels.appels);
                f.o.append(&mut appels.o);
                f.montage(&t, &montage);
                f.index(&t.index(m), &t.textes);
                f.surfaces(&t, &montage);
                std::fs::write(Path::new(sortie).join(format!("{id}.flux")), &f.o)?;
                let mut f = Flux::default();
                f.source(&t);
                std::fs::write(Path::new(sortie).join(format!("{id}.source")), &f.o)?;
            }
        }
        ["obstacles", nom, entree, sortie] => {
            std::fs::write(sortie, obstacles(&std::fs::read(entree)?, moteur(nom)?)?)?;
        }
        ["temps", tables] => {
            let m = Moteur::client();
            for id in circuits() {
                let mut essais: Vec<_> = (0..9)
                    .map(|_| -> R<[f64; 2]> {
                        let debut = Instant::now();
                        let t = std::hint::black_box(lire(tables, id, m)?);
                        let lecture = debut.elapsed();
                        std::hint::black_box(t.index(m));
                        Ok([lecture, debut.elapsed() - lecture].map(|d| 1e3 * d.as_secs_f64()))
                    })
                    .collect::<R<_>>()?;
                essais.sort_by(|a, b| (a[0] + a[1]).total_cmp(&(b[0] + b[1])));
                let [lecture, index] = essais[4];
                println!("{id} : lecture {lecture:.1} ms, obstacles {index:.1} ms");
            }
        }
        _ => {
            return Err(
                "solides ecrire X64 JSC ARM SORTIE | flux MOTEUR TABLES SORTIE \
                 | obstacles MOTEUR ENTREE SORTIE | temps TABLES"
                    .into(),
            );
        }
    }
    Ok(())
}
