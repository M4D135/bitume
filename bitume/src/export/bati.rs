//! Bâti de Marseille et décor des circuits : les fichiers `.btd`, `.saisons`, `.faune`, `.rails` et `.bati` de
//! `natif/macos/decor.cjs` et `bati.cjs`, puis les deux carrosseries civiles de `route/civils.cjs`.
//!
//! Ces scripts ne tournent qu'à la construction du jeu, sous Node 24 : les fonctions `Math` sont celles de V8.
// Une comparaison niée garde le sort que l'original fait aux NaN.
#![allow(clippy::neg_cmp_op_on_partial_ord)]
mod allees;
pub mod archive;
pub mod civils;
pub mod compression;
mod couloir;
pub mod formes;
mod garrigue;
pub mod immeubles;
mod palettes;
pub mod releve;
#[cfg(test)]
mod tests;
mod ville;
mod vivant;

use crate::circuit::{Definition, Maths, Parcours, fabriquer, max, min};
use crate::decor::Nappe;
use crate::decor::noyau::{Decor, Options, Periode, Qualite, Ressources, construire, limiter};
use crate::export::animaux::Bestiaire;
use crate::export::animaux::bibliotheque::{Bibliotheque, Plage, Prototype, pigment};
use crate::export::public::maillages::Maillages;
use crate::export::public::{self, Corps, Lot};
use crate::export::vegetation;
use archive::{Abri, Archive, Pose, Sol};
use ferro::fmath::{hypot3, v8::pow};
use formes::Formes;
use garrigue::{Garrigue, pierre_ville, sol_ville};
use releve::Fiche;
use std::collections::{HashMap, HashSet};
use ville::{TerrainDessine, Ville};

/// Fichier publié : son contenu d'avant compression s'il est compressé, et la ligne que l'original écrit au journal.
#[derive(Clone, Debug, PartialEq)]
pub struct Fichier {
    pub nom: String,
    pub brut: Option<Vec<u8>>,
    pub donnees: Vec<u8>,
    pub journal: String,
}
impl Fichier {
    /// Compresse comme `zlib.deflateRawSync` au niveau 6.
    fn compresse(nom: String, brut: Vec<u8>, journal: impl FnOnce(usize) -> String) -> Self {
        let donnees = compression::deflater(&brut, 6);
        Self {
            journal: journal(donnees.len()),
            nom,
            brut: Some(brut),
            donnees,
        }
    }
}
/// Ce que le script de décor confie au bâti, quand le banc en retire une part.
#[derive(Clone, Copy, Debug, Default)]
pub struct Variante<'a> {
    /// Ouvrages ajoutés aux emprises de la BD TOPO ; l'export y met le tour du Vieux-Port.
    pub complement: Option<&'a [Fiche]>,
    /// Les façades se calent sur le terrain dessiné.
    pub terrain: bool,
    pub reperes: bool,
    pub arbres: bool,
    /// Le circuit garde sa voie des stands, où rien ne se bâtit.
    pub stands: bool,
}
/// Reçoit chaque fichier dans l'ordre où l'original l'écrit.
pub type Publier<'a> = dyn FnMut(Fichier) -> Result<(), String> + 'a;
/// Relit un fichier déjà publié, pour l'option `--garder-palettes`.
pub type Relire<'a> = dyn Fn(&str) -> Result<Vec<u8>, String> + 'a;

/// Circuit du catalogue tel que le script le prépare : relief adouci, sauts posés, limites resserrées aux bords.
pub fn circuit(def: &Definition) -> Result<Parcours, String> {
    let mut c = fabriquer(def, Maths::V8).map_err(|e| e.to_string())?;
    if !c.ouvert {
        limiter(&mut c);
    }
    if c.stands.is_some() {
        c.preparer_stands();
    }
    Ok(c)
}
/// Réglages du décor natif. Les arbres et les brins d'herbe sont créés sur place par le client.
fn reglages(saison: Periode, arbres_releves: bool) -> Options {
    Options {
        qualite: Qualite::Haute,
        qualite_arbres: Some(Qualite::Haute),
        organique: true,
        matieres: true,
        sols_proceduraux: true,
        pierres_procedurales: true,
        vegetation: false,
        public: true,
        saison: Some(saison),
        arbres: Some(0.),
        arbres_releves,
        ..Options::default()
    }
}
/// 0 terrain, 1 accotement, 2 eau, 3 panorama : le type des lots de `Decor.hpp`.
fn genre_nappe(n: &Nappe) -> u32 {
    if n.genre == "accotement" {
        1
    } else if n.sommets.get(9) == Some(&12.) {
        2
    } else if n.genre == "panorama" {
        3
    } else {
        0
    }
}
/// Sommet d'une nappe : treize réels, dont la matière au rang 9 et la teinte aux rangs 10 à 12.
fn sommet(s: &[f32], i: usize) -> Option<[f64; 13]> {
    let v: &[f32; 13] = s.get(13 * i..13 * i + 13)?.try_into().ok()?;
    Some(v.map(f64::from))
}

/// Export en cours : la bibliothèque de formes se remplit d'un circuit à l'autre.
pub struct Export {
    ressources: Ressources,
    formes: Formes,
    bete: Bestiaire,
    corps: Corps,
    bibliotheque: Bibliotheque,
    rive_nord: Vec<Fiche>,
}
impl Export {
    pub fn nouveau() -> Result<Self, String> {
        let ressources = Ressources::charger(Maths::V8);
        Ok(Self {
            formes: Formes::du_decor(&ressources),
            ressources,
            bete: Bestiaire::nouveau(),
            corps: Corps::nouveaux(Maillages::nouveaux()),
            bibliotheque: Bibliotheque::default(),
            rive_nord: releve::rive_nord().ok_or("Relevés de la rive nord illisibles")?,
        })
    }
    /// Tous les fichiers d'un circuit. Avec `garder`, les palettes déjà écrites sont relues et contrôlées.
    pub fn circuit(
        &mut self,
        def: &Definition,
        garder: Option<&Relire>,
        publier: &mut Publier,
    ) -> Result<(), String> {
        let c = circuit(def)?;
        let marseille = def.id == "marseille";
        let decor = construire(&c, &self.ressources, &reglages(Periode::Automne, marseille));
        let urbain = marseille.then(|| ville::trier(&c, &decor, &self.rive_nord));
        let mut archive = Archive::default();
        nappes(&c, &decor, urbain.is_some(), &mut archive)?;
        let (bords, allees) = allees::relever(&decor)?;

        // Mobilier : un lot par forme et par case de 84 m.
        struct Groupe {
            forme: Prototype,
            liste: Vec<Pose>,
            min: [f64; 3],
            max: [f64; 3],
        }
        let mut rangs = HashMap::new();
        let mut groupes: Vec<Groupe> = Vec::new();
        for &rang in decor.lots.iter().flat_map(|l| &l.objets) {
            if bords.contains(&rang) || urbain.as_ref().is_some_and(|u| u.retires.contains(&rang)) {
                continue;
            }
            let o = &decor.objets[rang as usize];
            let forme = enregistrer(&mut self.bibliotheque, &self.formes, &o.forme)?;
            let case = [o.p[0], o.p[2]].map(|v| (v / 84.).floor().to_bits());
            let place = *rangs.entry((o.forme.to_string(), case)).or_insert_with(|| {
                groupes.push(Groupe {
                    forme,
                    liste: Vec::new(),
                    min: [f64::INFINITY; 3],
                    max: [f64::NEG_INFINITY; 3],
                });
                groupes.len() - 1
            });
            let g = &mut groupes[place];
            let r = forme.rayon * max(max(o.s[0].abs(), o.s[1].abs()), o.s[2].abs());
            for i in 0..3 {
                g.min[i] = min(g.min[i], o.p[i] - r);
                g.max[i] = max(g.max[i], o.p[i] + r);
            }
            let mut pose = Pose::from(o);
            if urbain.is_some() {
                let mat = if o.mat.is_nan() { 0. } else { o.mat };
                pose.pigment = pigment(pierre_ville(o), mat);
            }
            g.liste.push(pose);
        }
        // Les lots de 420 m du sous-bois sont déjà regroupés par forme.
        let bosquets = vegetation::sous_bois(&c, &decor.ecologie);
        ajouter(&mut archive, |lots, poses| {
            vegetation::grouper(&mut self.bibliotheque, &bosquets, lots, poses);
        });
        for g in groupes {
            let centre: [f64; 3] = std::array::from_fn(|i| (g.min[i] + g.max[i]) / 2.);
            let [x, y, z] = std::array::from_fn(|i| g.max[i] - centre[i]);
            archive.lots.push(Lot {
                centre,
                rayon: hypot3(x, y, z),
                plage: g.forme.plage,
                depart: archive.poses.len() as u32,
                nombre: g.liste.len() as u32,
                genre: 4,
            });
            archive.poses.extend(g.liste);
        }
        let sol = sol(&decor);
        let (mut spectateurs, corps, b) = (0, &mut self.corps, &mut self.bibliotheque);
        ajouter(&mut archive, |lots, poses| {
            spectateurs = vivant::public(&c, &decor, corps, b, lots, poses);
        });
        archive.spectateurs = spectateurs;
        let faune = vivant::faune(&c, &decor, &self.bete, &mut self.bibliotheque);
        publier(journal_faune(def.id, faune))?;
        if !allees.is_empty() {
            archive
                .lots
                .push(lot_des_allees(&allees, archive.poses.len()));
            archive.poses.extend(allees);
        }
        // Les couverts, ou à défaut le tunnel, puis la voie des stands.
        let couverts = (c.couverts.iter().chain(&c.tunnel)).take(c.couverts.len().max(1));
        let abris: Vec<Abri> = (couverts.map(Abri::from))
            .chain(c.stands.as_ref().map(Abri::from))
            .collect();
        let (brut, bilan) = archive.ecrire(&abris, Some(&sol))?;
        publier(Fichier::compresse(
            format!("{}.btd", def.id),
            brut,
            |octets| bilan.journal(def.id, octets),
        ))?;
        let nom = format!("{}.saisons", def.id);
        match garder {
            Some(relire) => palettes::controler(&relire(&nom)?, archive.tampon.n)?,
            None => {
                let brut = palettes::peindre(def, &c, &self.ressources, &decor, archive.tampon.n)?;
                publier(Fichier::compresse(nom, brut, |octets| {
                    format!(
                        "{{\"id\":\"{}\",\"palettes\":3,\"octets\":{octets}}}",
                        def.id
                    )
                }))?;
            }
        }
        if let Some(urbain) = &urbain {
            publier(self.bati(&c, &decor, urbain)?)?;
        }
        let (table, obstacles) = couloir::mesurer(&c, &decor, urbain.as_ref().map(|u| &u.retires));
        publier(Fichier {
            nom: format!("{}.rails", def.id),
            brut: None,
            journal: format!(
                "{{\"id\":\"{}.rails\",\"points\":{},\"obstacles\":{obstacles},\"octets\":{}}}",
                def.id,
                c.n,
                table.len()
            ),
            donnees: table,
        })
    }
    /// Archive du bâti de Marseille sur un décor déjà trié.
    fn bati(&self, c: &Parcours, decor: &Decor, urbain: &Ville) -> Result<Fichier, String> {
        let complet = Variante {
            complement: Some(&self.rive_nord),
            terrain: true,
            reperes: true,
            arbres: true,
            stands: true,
        };
        self.batir(&c.id, c, decor, urbain, &complet)
    }
    fn batir(
        &self,
        id: &str,
        c: &Parcours,
        decor: &Decor,
        urbain: &Ville,
        v: &Variante,
    ) -> Result<Fichier, String> {
        let terrain = TerrainDessine::nouveau(&decor.nappes);
        let sans_stands;
        let c = if v.stands {
            c
        } else {
            sans_stands = Parcours {
                stands: None,
                ..c.clone()
            };
            &sans_stands
        };
        let reperes: Vec<_> = (urbain.reperes.iter())
            .filter(|_| v.reperes)
            .map(|&rang| &decor.objets[rang as usize])
            .collect();
        let entree = immeubles::Entree {
            c,
            reperes: &reperes,
            formes: &self.formes,
            arbres: if v.arbres { &urbain.arbres } else { &[] },
            complement: v.complement.unwrap_or(&[]),
            terrain: &|x, z| terrain.hauteur(x, z).filter(|_| v.terrain),
        };
        let bati = immeubles::construire(&entree)?;
        let donnees = compression::deflater(&bati.brut, 9);
        Ok(Fichier {
            nom: format!("{id}.bati"),
            journal: bati.stats.journal(id, reperes.len(), donnees.len()),
            brut: Some(bati.brut),
            donnees,
        })
    }
    /// Circuit de Marseille et son décor d'automne, neufs.
    fn marseille(&self) -> Result<Parcours, String> {
        let def = (crate::circuit::CATALOGUE.iter())
            .find(|d| d.id == "marseille")
            .ok_or("Marseille absent du catalogue")?;
        circuit(def)
    }
    /// `node bati.cjs` : le seul bâti de Marseille, sur un décor neuf.
    pub fn bati_seul(&self) -> Result<Fichier, String> {
        let c = self.marseille()?;
        let decor = construire(&c, &self.ressources, &reglages(Periode::Automne, true));
        self.bati(&c, &decor, &ville::trier(&c, &decor, &self.rive_nord))
    }
    /// Le bâti de Marseille sur d'autres entrées que celles de l'export, pour le banc : `nom.bati`.
    pub fn bati_variante(&self, nom: &str, v: &Variante) -> Result<Fichier, String> {
        let c = self.marseille()?;
        let decor = construire(&c, &self.ressources, &reglages(Periode::Automne, true));
        self.batir(
            nom,
            &c,
            &decor,
            &ville::trier(&c, &decor, &self.rive_nord),
            v,
        )
    }
    /// Formes du moteur que le décor emploie.
    pub fn moteur(&self) -> &Formes {
        &self.formes
    }
    /// Bibliothèque des formes communes aux circuits déjà exportés.
    pub fn formes(&self) -> Result<Fichier, String> {
        let archive = Archive {
            tampon: self.bibliotheque.clone(),
            ..Archive::default()
        };
        let (brut, bilan) = archive.ecrire(&[], None)?;
        Ok(Fichier::compresse("formes.btd".into(), brut, |octets| {
            bilan.journal("formes", octets)
        }))
    }
}

/// Forme du moteur rangée dans la bibliothèque commune. Le mot de teinte du prototype est libre pour les instances.
fn enregistrer(b: &mut Bibliotheque, formes: &Formes, nom: &str) -> Result<Prototype, String> {
    match formes.lire(nom) {
        Some(t) if !t.is_empty() => Ok(b.enregistrer(nom, t, 0)),
        _ => Err(format!("Forme FERRO absente {nom}")),
    }
}
/// Laisse un module ranger ses lots et ses poses, puis les décale à la suite de l'archive.
fn ajouter(a: &mut Archive, ranger: impl FnOnce(&mut Vec<Lot>, &mut Vec<public::Pose>)) {
    let (debut, base) = (a.lots.len(), a.poses.len() as u32);
    let mut poses = Vec::new();
    ranger(&mut a.lots, &mut poses);
    for l in &mut a.lots[debut..] {
        l.depart += base;
    }
    a.poses.extend(poses.iter().map(Pose::from));
}
/// Fichier de la faune et sa ligne de journal : modèles et animaux se comptent dans l'en-tête et les membres.
fn journal_faune(id: &str, brut: Vec<u8>) -> Fichier {
    let lire = |k: usize| {
        brut.get(k..k + 4)
            .map_or(0, |v| u32::from_le_bytes([v[0], v[1], v[2], v[3]]))
    };
    let membres = lire(4);
    // Chaque membre cite la première pièce de son modèle : autant de modèles que de premières pièces.
    let premieres: HashSet<u32> = (0..membres as usize).map(|m| lire(20 + 68 * m)).collect();
    let modeles = premieres.len();
    Fichier::compresse(format!("{id}.faune"), brut, |octets| {
        format!(
            "{{\"id\":\"{id}\",\"modeles\":{modeles},\"animaux\":{membres},\"octets\":{octets}}}"
        )
    })
}
/// Tuile 8 sans triangles : le nuanceur redessine tronc, bande ivoire et houppier.
fn lot_des_allees(poses: &[Pose], depart: usize) -> Lot {
    let n = poses.len() as f64;
    let centre: [f64; 3] = std::array::from_fn(|j| poses.iter().fold(0., |s, o| s + o.p[j]) / n);
    let portee = |o: &Pose| {
        let [x, y, z] = std::array::from_fn(|j| o.p[j] - centre[j]);
        hypot3(x, y, z) + ferro::fmath::hypot2(o.s[0] / 2., o.s[1])
    };
    Lot {
        centre,
        rayon: poses.iter().map(portee).fold(f64::NEG_INFINITY, max),
        plage: Plage::default(),
        depart: depart as u32,
        nombre: poses.len() as u32,
        genre: 8,
    }
}
/// Une hauteur par nœud de la grille du terrain, que le client lit pour ses plantations. Le fond immergé reste
/// visible mais n'accueille pas d'arbre. Marseille n'a pas de grille.
fn sol(decor: &Decor) -> Sol {
    let Some(g) = decor.terrain.grille() else {
        return Sol::default();
    };
    let mut altitudes = Vec::with_capacity(g.nx * g.nz);
    for j in 0..g.nz {
        for i in 0..g.nx {
            let (x, z) = (g.x0 + i as f64 * g.pas, g.z0 + j as f64 * g.pas);
            let y = g.hauteurs.get(j * g.nx + i).copied().unwrap_or(f32::NAN);
            let eau = match decor.terrain.niveau_eau_local(x, z) {
                Some(niveau) => niveau,
                None => decor.terrain.niveau_eau.unwrap_or(f64::NAN),
            };
            altitudes.push(if eau.is_finite() && f64::from(y) < eau + 0.12 {
                -1e5
            } else {
                y
            });
        }
    }
    Sol {
        nx: g.nx as u32,
        nz: g.nz as u32,
        x0: g.x0,
        z0: g.z0,
        pas: g.pas,
        altitudes,
    }
}
/// Nappes du décor : sommets teints, lots et bandes d'accotement à semer d'herbe.
fn nappes(c: &Parcours, decor: &Decor, urbain: bool, archive: &mut Archive) -> Result<(), String> {
    let seche = urbain.then(|| Garrigue::nouvelle(Periode::Automne, c));
    // Les galeries et les tunnels ont une dalle rapportée : pas d'herbe à leurs abords.
    let mut centres = Vec::new();
    for a in &c.couverts {
        let mut u = a.debut - 4.;
        while u <= a.fin + 4. {
            centres.push(c.point(u, 0., 0.));
            u += 4.;
        }
    }
    for n in &decor.nappes {
        if n.indices.is_empty() {
            continue;
        }
        let s = &n.sommets;
        let lire = |i: u32, k: usize| {
            s.get(13 * i as usize + k)
                .copied()
                .map_or(f64::NAN, f64::from)
        };
        let mut genre = genre_nappe(n);
        // À Marseille, tout le terrain garde la portée du panorama, sans fondu vers lui : les immeubles se voient
        // jusqu'à 1 500 m. Sa matière le signale au fragment.
        let ville = urbain && genre == 0;
        if ville {
            genre = 3;
        }
        if genre == 1 {
            let (paires, seul) = n.herbe.as_chunks::<2>();
            if !seul.is_empty() {
                return Err("Triangles enherbés mal appariés".into());
            }
            for paire in paires {
                let i = paire[0] as usize;
                let ii = |k: usize| n.indices.get(i + k).copied();
                let marque = paire[1] as usize == i + 3 && ii(0) == ii(3) && ii(2) == ii(4);
                let (true, Some(a), Some(b), Some(cc), Some(d)) =
                    (marque, ii(0), ii(1), ii(2), ii(5))
                else {
                    return Err("Triangles enherbés mal appariés".into());
                };
                // Ne jamais semer sur le terre-plein vertical qui ferme le talus.
                if max(
                    (lire(a, 1) - lire(b, 1)).abs(),
                    (lire(cc, 1) - lire(d, 1)).abs(),
                ) > 1.8
                {
                    continue;
                }
                let couvert = |p: &[f64; 3]| {
                    pow(p[0] - lire(a, 0), 2.) + pow(p[2] - lire(a, 2), 2.) < 17. * 17.
                };
                if centres.iter().any(couvert) {
                    continue;
                }
                let n0 = archive.tampon.n;
                archive.bandes.extend([n0 + a, n0 + b, n0 + cc, n0 + d]);
            }
        }
        let sec = (seche.as_ref()).filter(|_| n.genre == "terrain" || genre == 1);
        let mut sommets = Vec::with_capacity(s.len() / 13);
        for i in 0..s.len() / 13 {
            let v = sommet(s, i).ok_or("Nappe tronquée")?;
            if v[..3].iter().any(|x| !x.is_finite()) {
                return Err("Sommet de nappe non fini".into());
            }
            let (mut teinte, mut maquis) = ([v[10], v[11], v[12]], false);
            if let Some(sec) = sec.filter(|_| genre != 1 || v[9] == 25.) {
                (teinte, maquis) = sec.teindre(v[0], v[2], v[4], teinte, genre == 1);
            }
            let matiere = if ville && v[9] == 25. {
                sol_ville(maquis)
            } else {
                v[9]
            };
            sommets.push((
                [v[0], v[1], v[2], v[3], v[4], v[5]],
                pigment(teinte, matiere),
            ));
        }
        if n.indices.iter().any(|&i| i as usize >= sommets.len()) {
            return Err("Indice de nappe hors bornes".into());
        }
        let plage = archive.tampon.ajouter("", &sommets, &n.indices);
        archive.lots.push(Lot {
            centre: n.centre,
            rayon: n.rayon,
            plage,
            depart: 0,
            nombre: 1,
            genre,
        });
    }
    Ok(())
}
