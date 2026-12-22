//! Compare les fonctions pures de bitume/src/son.js au portage bitume::son.
use bitume::son::{
    ContactRaclement, Rival, TypeKlaxon, VueRaclement, coupure, creer_raclement, doppler,
    frequence_allumage, frequence_cycle, gain_distance, matiere_raclement, normaliser_klaxon,
    panoramique, selectionner_rivaux, spectre_moteur, suivre_raclement, synth_echappement,
    synth_klaxons,
};
use std::process::ExitCode;

struct Flux {
    données: Vec<f64>,
    position: usize,
}
impl Flux {
    fn n(&mut self) -> f64 {
        let v = self.données[self.position];
        self.position += 1;
        v
    }
    fn b(&mut self) -> bool {
        self.n() != 0.
    }
    fn texte(&mut self) -> Option<&'static str> {
        let longueur = self.n();
        if longueur < 0. {
            return None;
        }
        let mut octets = Vec::with_capacity(longueur as usize);
        for _ in 0..longueur as usize {
            octets.push(self.n() as u8);
        }
        Some(Box::leak(
            String::from_utf8(octets).unwrap().into_boxed_str(),
        ))
    }
}

fn egal(a: f64, b: f64) -> bool {
    (a.is_nan() && b.is_nan()) || a.to_bits() == b.to_bits()
}

fn attendre_nombre(f: &mut Flux, attendu: f64, cas: &str) -> Result<(), String> {
    let obtenu = f.n();
    if egal(attendu, obtenu) {
        Ok(())
    } else {
        Err(format!("{cas} : attendu {attendu:?}, obtenu {obtenu:?}"))
    }
}

fn lire_tampon(f: &mut Flux) -> Vec<f32> {
    let n = f.n() as usize;
    let mut v = Vec::with_capacity(n);
    for _ in 0..n {
        v.push(f32::from_bits(f.n() as u32));
    }
    v
}

fn lire_liste(f: &mut Flux) -> Vec<Vec<f32>> {
    let n = f.n() as usize;
    (0..n).map(|_| lire_tampon(f)).collect()
}

fn comparer_tampon(attendu: &[f32], obtenu: &[f32], cas: &str) -> Result<(), String> {
    if attendu.len() != obtenu.len() {
        return Err(format!(
            "{cas} : longueur {} au lieu de {}",
            obtenu.len(),
            attendu.len()
        ));
    }
    for (i, (&a, &b)) in attendu.iter().zip(obtenu.iter()).enumerate() {
        if a.to_bits() != b.to_bits() {
            return Err(format!(
                "{cas}[{i}] : attendu {a} ({:08x}), obtenu {b} ({:08x})",
                a.to_bits(),
                b.to_bits()
            ));
        }
    }
    Ok(())
}

fn comparer_liste(attendu: &[Vec<f32>], obtenu: &[Vec<f32>], cas: &str) -> Result<(), String> {
    if attendu.len() != obtenu.len() {
        return Err(format!(
            "{cas} : {} tampons au lieu de {}",
            obtenu.len(),
            attendu.len()
        ));
    }
    for (i, (a, b)) in attendu.iter().zip(obtenu.iter()).enumerate() {
        comparer_tampon(a, b, &format!("{cas}[{i}]"))?;
    }
    Ok(())
}

fn lire_rivaux(f: &mut Flux) -> Vec<Rival> {
    let n = f.n() as usize;
    (0..n)
        .map(|_| Rival {
            id: f.n(),
            distance: f.n(),
        })
        .collect()
}

fn lire_etat(f: &mut Flux) -> (Option<u64>, &'static str, &'static str, [f64; 6], bool) {
    let acteur = if f.b() { Some(f.n() as u64) } else { None };
    let matiere = f.texte().unwrap_or("");
    let paroi = f.texte().unwrap_or("");
    let nombres = [f.n(), f.n(), f.n(), f.n(), f.n(), f.n()];
    let coup = f.b();
    (acteur, matiere, paroi, nombres, coup)
}

fn verifier_etat(f: &mut Flux, r: &bitume::son::Raclement, cas: &str) -> Result<(), String> {
    let (acteur, matiere, paroi, nombres, coup) = lire_etat(f);
    if r.acteur != acteur
        || r.matiere != matiere
        || r.paroi != paroi
        || !egal(r.debut, nombres[0])
        || !egal(r.dernier, nombres[1])
        || !egal(r.duree, nombres[2])
        || !egal(r.vitesse, nombres[3])
        || !egal(r.nx, nombres[4])
        || !egal(r.nz, nombres[5])
        || r.coup_joue != coup
    {
        return Err(format!(
            "{cas} : état obtenu acteur={:?} matiere={:?} paroi={:?} debut={:?} dernier={:?} duree={:?} vitesse={:?} nx={:?} nz={:?} coup={} ; attendu acteur={:?} matiere={:?} paroi={:?} nombres={:?} coup={}",
            r.acteur,
            r.matiere,
            r.paroi,
            r.debut,
            r.dernier,
            r.duree,
            r.vitesse,
            r.nx,
            r.nz,
            r.coup_joue,
            acteur,
            matiere,
            paroi,
            nombres,
            coup
        ));
    }
    Ok(())
}

fn executer() -> Result<(), String> {
    let chemin = std::env::args().nth(1).ok_or("chemin du témoin manquant")?;
    let octets = std::fs::read(&chemin).map_err(|e| e.to_string())?;
    let données: Vec<f64> = octets
        .chunks_exact(8)
        .map(|s| f64::from_le_bytes(s.try_into().unwrap()))
        .collect();
    let mut f = Flux {
        données,
        position: 0,
    };

    // A. Fonctions scalaires.
    let n = f.n() as usize;
    for i in 0..n {
        let x = f.n();
        attendre_nombre(&mut f, frequence_allumage(x), &format!("allumage {i}"))?;
    }
    let n = f.n() as usize;
    for i in 0..n {
        let x = f.n();
        attendre_nombre(&mut f, frequence_cycle(x), &format!("cycle {i}"))?;
    }
    let n = f.n() as usize;
    for i in 0..n {
        let gaz = f.n();
        let regime = f.n();
        attendre_nombre(&mut f, coupure(gaz, regime), &format!("coupure {i}"))?;
    }
    let n = f.n() as usize;
    for i in 0..n {
        let d = f.n();
        attendre_nombre(&mut f, gain_distance(d), &format!("distance {i}"))?;
    }
    let n = f.n() as usize;
    for i in 0..n {
        let v = f.n();
        attendre_nombre(&mut f, doppler(v), &format!("doppler {i}"))?;
    }
    let n = f.n() as usize;
    for i in 0..n {
        let a = f.n();
        attendre_nombre(&mut f, panoramique(a), &format!("panoramique {i}"))?;
    }

    // B. Spectre moteur.
    let n = f.n() as usize;
    for i in 0..n {
        let taille = f.n() as usize;
        let cylindres = f.n() as i32;
        let attendu = lire_tampon(&mut f);
        let obtenu = spectre_moteur(taille, cylindres);
        comparer_tampon(&attendu, &obtenu, &format!("spectre {i}"))?;
    }

    // C. Klaxons : normalisation.
    let n = f.n() as usize;
    for i in 0..n {
        let tag = f.n() as i32;
        let demande = match tag {
            0 => TypeKlaxon::Nom(f.texte().unwrap_or("")),
            1 => TypeKlaxon::Indice(f.n()),
            _ => TypeKlaxon::Autre,
        };
        let attendu = f.texte();
        let obtenu = normaliser_klaxon(demande);
        if Some(obtenu) != attendu {
            return Err(format!(
                "klaxon {i} : attendu {attendu:?}, obtenu {obtenu:?}"
            ));
        }
    }

    // D. Matières de raclement.
    let n = f.n() as usize;
    for i in 0..n {
        let genre = if f.b() { f.texte() } else { None };
        let attendu = f.texte();
        let obtenu = matiere_raclement(genre);
        if Some(obtenu) != attendu {
            return Err(format!(
                "matière raclement {i} : attendu {attendu:?}, obtenu {obtenu:?}"
            ));
        }
    }

    // E. Rivaux.
    let n = f.n() as usize;
    for i in 0..n {
        let rivaux = lire_rivaux(&mut f);
        let mut sortie = lire_rivaux(&mut f);
        let joueur = f.n();
        let joueur2 = f.n();
        let attendu = lire_rivaux(&mut f);
        selectionner_rivaux(&rivaux, &mut sortie, joueur, joueur2);
        if sortie.len() != attendu.len() {
            return Err(format!("rivaux {i} : longueur {}", sortie.len()));
        }
        for (j, (a, b)) in attendu.iter().zip(sortie.iter()).enumerate() {
            if !egal(a.id, b.id) || !egal(a.distance, b.distance) {
                return Err(format!("rivaux {i}[{j}] : {b:?} au lieu de {a:?}"));
            }
        }
    }

    // F. Échappement.
    let n = f.n() as usize;
    for i in 0..n {
        let sr = f.n();
        let detonation = lire_liste(&mut f);
        let crepitement = lire_liste(&mut f);
        let rate = lire_liste(&mut f);
        let obtenu = synth_echappement(sr);
        comparer_liste(
            &detonation,
            &obtenu.detonation,
            &format!("échappement {i} détonation"),
        )?;
        comparer_liste(
            &crepitement,
            &obtenu.crepitement,
            &format!("échappement {i} crépitement"),
        )?;
        comparer_liste(&rate, &obtenu.rate, &format!("échappement {i} raté"))?;
    }

    // G. Klaxons synthétisés.
    let n = f.n() as usize;
    for i in 0..n {
        let sr = f.n();
        let valide = f.b();
        if valide {
            let classique = lire_tampon(&mut f);
            let ancien = lire_tampon(&mut f);
            let mariage = lire_tampon(&mut f);
            let obtenu = synth_klaxons(sr).ok_or(format!("klaxon {i} : refusé"))?;
            comparer_tampon(
                &classique,
                &obtenu.classique,
                &format!("klaxon {i} classique"),
            )?;
            comparer_tampon(&ancien, &obtenu.ancien, &format!("klaxon {i} ancien"))?;
            comparer_tampon(&mariage, &obtenu.mariage, &format!("klaxon {i} mariage"))?;
        } else if synth_klaxons(sr).is_some() {
            return Err(format!("klaxon {i} : fréquence invalide acceptée"));
        }
    }

    // H. Raclements.
    let nb_sequences = f.n() as usize;
    for seq in 0..nb_sequences {
        let ecoute = f.n() as i32;
        let mut r = creer_raclement(ecoute);
        verifier_etat(&mut f, &r, &format!("séquence {seq} initial"))?;
        let nb_etapes = f.n() as usize;
        for etape in 0..nb_etapes {
            let mut solides: Vec<(f64, &'static str)> = Vec::new();
            let mut contacts: Vec<ContactRaclement> = Vec::new();
            let mut acteur = None;
            let mut vue = None;
            if f.b() {
                acteur = Some(f.n() as u64);
                let id = f.n();
                let distant = f.b();
                let fini = f.b();
                let abandon = f.b();
                let recuperation = f.b();
                let obstacle_memo = f.b();
                let vx = f.n();
                let vz = f.n();
                let ns = f.n() as usize;
                for _ in 0..ns {
                    let cle = f.n();
                    let genre = f.texte().unwrap_or("");
                    solides.push((cle, genre));
                }
                let nc = f.n() as usize;
                for _ in 0..nc {
                    contacts.push(ContactRaclement {
                        a: f.n(),
                        b: f.n(),
                        ny: f.n(),
                        separation: f.n(),
                        ix: f.n(),
                        iy: f.n(),
                        iz: f.n(),
                        nx: f.n(),
                        nz: f.n(),
                    });
                }
                vue = Some(VueRaclement {
                    id,
                    distant,
                    fini,
                    abandon,
                    recuperation,
                    obstacle_memo,
                    velocity: [vx, vz],
                    solides: &solides,
                    contacts: &contacts,
                });
            }
            let temps = f.n();
            suivre_raclement(&mut r, acteur, vue.as_ref(), temps);
            verifier_etat(&mut f, &r, &format!("séquence {seq} étape {etape}"))?;
        }
    }

    println!(
        "BITUME son : {} sections, {} valeurs lues, aucun écart",
        nb_sequences, f.position
    );
    Ok(())
}

fn main() -> ExitCode {
    match executer() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("{e}");
            ExitCode::FAILURE
        }
    }
}
