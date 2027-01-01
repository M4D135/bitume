use super::archive::{Archive, Bilan, nombre};
use super::compression::{Hachage, deflater, deflater_comme};
use super::formes::Formes;
use super::garrigue::{entier32, sol_ville};
use super::releve::{Reference, Style, rive_nord};
use super::ville::TerrainDessine;
use super::{civils, palettes};
use crate::decor::Nappe;
use miniz_oxide::inflate::decompress_to_vec;

fn hexa(octets: &[u8]) -> String {
    octets.iter().map(|o| format!("{o:02x}")).collect()
}
/// Octets tirés d'une graine, plus ou moins répétitifs.
fn contenu(graine: u32, taille: usize, alphabet: u32) -> Vec<u8> {
    let mut a = graine;
    let mut tirer = |n: u32| {
        a = a.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        (a >> 8) % n
    };
    let mut v: Vec<u8> = Vec::with_capacity(taille);
    while v.len() < taille {
        if v.len() > 4 && tirer(3) == 0 {
            let distance = 1 + tirer(v.len().min(40_000) as u32) as usize;
            for _ in 0..3 + tirer(300) {
                v.push(v[v.len() - distance]);
            }
        } else {
            v.push(tirer(alphabet) as u8);
        }
    }
    v.truncate(taille);
    v
}

#[test]
fn compression_de_node_sur_de_petits_textes() {
    // Node 24 produit ces mêmes octets aux niveaux 4 à 9, y compris si
    // le bloc est vide ou si son arbre de distances n’a aucun symbole réel.
    for (texte, attendu) in [
        ("", "0300"),
        ("a", "4b0400"),
        ("aaaaa", "4b4c4c4c4c0400"),
        ("abcdeXabcde", "4b4c4a4e498d48049100"),
        ("QabcXQabcYQabc", "0b4c4c4a8e084c4c4a8e041100"),
    ] {
        for niveau in 4..=9 {
            assert_eq!(
                hexa(&deflater(texte.as_bytes(), niveau)),
                attendu,
                "{texte:?}, niveau {niveau}"
            );
        }
    }
    // La zlib d'origine range les chaînes par trois octets : elle trouve la répétition que Chromium laisse.
    assert_eq!(
        hexa(&deflater_comme(b"aaaaa", 6, Hachage::Glissant)),
        "4b4c040200"
    );
}
#[test]
fn compression_reversible_a_tous_les_niveaux() {
    for (graine, taille, alphabet) in [
        (1, 0, 4),
        (2, 70_000, 3),
        (3, 140_001, 256),
        (4, 33_000, 17),
        (5, 263, 2),
    ] {
        let brut = contenu(graine, taille, alphabet);
        for niveau in 0..=10 {
            for hachage in [Hachage::Chromium, Hachage::Glissant] {
                let flux = deflater_comme(&brut, niveau, hachage);
                assert_eq!(
                    decompress_to_vec(&flux).ok().as_ref(),
                    Some(&brut),
                    "{graine} {niveau}"
                );
            }
        }
    }
}
#[test]
fn primitives_du_moteur_dans_le_cube() {
    let triangles = [12, 288, 72, 64, 8, 288, 44, 8];
    for ((nom, forme), attendus) in Formes::primitives().into_iter().zip(triangles) {
        assert_eq!(forme.len(), attendus, "{nom}");
        for t in &forme {
            assert!(
                t[..3].iter().flatten().all(|v| v.abs() <= 0.5 + 1e-12),
                "{nom}"
            );
            assert!(t[3..].iter().flatten().all(|v| v.is_finite()), "{nom}");
        }
    }
}
#[test]
fn conversions_de_javascript() {
    assert_eq!(entier32(-1e10) as i32, -1_410_065_408);
    assert_eq!(entier32(4_294_967_297.9), 1);
    assert_eq!(
        [entier32(-0.5), entier32(f64::NAN), entier32(f64::INFINITY)],
        [0; 3]
    );
    assert_eq!([sol_ville(false), sol_ville(true)], [25.25, 25.375]);
    assert_eq!([nombre(3.), nombre(-0.), nombre(2.5)], ["3", "0", "2.5"]);
}
#[test]
fn releves_de_la_rive_nord() {
    let fiches = rive_nord().expect("relevés lisibles");
    assert_eq!(fiches.len(), 629);
    let texte = |t: &str| Reference::Texte(t.encode_utf16().collect());
    assert_eq!(fiches[0].reference, texte("coeur:1342"));
    assert!(
        fiches
            .iter()
            .enumerate()
            .all(|(i, f)| f.numero == i && f.sommets.len() >= 3)
    );
    // Les deux corps du fort Ganteaume que la BD TOPO tient pour des bâtiments ordinaires.
    let remplaces: Vec<u32> = fiches.iter().filter_map(|f| f.remplace).collect();
    assert_eq!(remplaces, [273_395_022, 273_394_978]);
    assert!(
        fiches
            .iter()
            .any(|f| f.genre == Some(Style::Rempart) && f.fruit)
    );
}
#[test]
fn archive_vide_et_journal() {
    let (brut, bilan) = Archive::default().ecrire(&[], None).expect("archive");
    assert_eq!(brut.len(), 48);
    assert_eq!(brut[..4], 0x4244_5432_u32.to_le_bytes());
    assert!(brut[4..].iter().all(|&o| o == 0));
    let attendu = Bilan {
        sommets: 0,
        triangles: 0,
        lots: 0,
        objets: 0,
        spectateurs: 0,
        abris: 0,
        bandes: 0,
    };
    assert_eq!(bilan, attendu);
    let ligne = "{\"id\":\"x\",\"sommets\":0,\"triangles\":0,\"lots\":0,\"objets\":0,\"spectateurs\":0,\"abris\":0,\
                 \"bandes\":0,\"octets\":7}";
    assert_eq!(bilan.journal("x", 7), ligne);
}
#[test]
fn palettes_gardees_controlees() {
    let mut brut = 0x4254_5331_u32.to_le_bytes().to_vec();
    brut.extend(2_u32.to_le_bytes());
    brut.extend([7; 24]);
    let fichier = deflater(&brut, 6);
    assert!(palettes::controler(&fichier, 2).is_ok());
    // Un autre nombre de sommets, une autre signature, un fichier abîmé.
    assert!(palettes::controler(&fichier, 3).is_err());
    brut[0] ^= 1;
    assert!(palettes::controler(&deflater(&brut, 6), 2).is_err());
    assert!(palettes::controler(&fichier[1..], 2).is_err());
}
#[test]
fn terrain_dessine_sous_un_point() {
    let coin = |x: f32, y: f32, z: f32| [x, y, z, 0., 1., 0., 0., 0., 0., 25., 0., 0., 0.];
    let sol = |y: f32, genre: &'static str, matiere: f32| {
        let mut sommets = [coin(0., y, 0.), coin(30., y, 0.), coin(0., y + 3., 30.)].concat();
        sommets[9] = matiere;
        Nappe {
            sommets,
            indices: vec![0, 1, 2],
            genre,
            ..Nappe::default()
        }
    };
    // L'eau et le panorama ne portent pas de façade ; la plus haute des autres nappes l'emporte.
    let nappes = [
        sol(2., "terrain", 25.),
        sol(5., "accotement", 25.),
        sol(9., "", 12.),
        sol(20., "panorama", 25.),
    ];
    let t = TerrainDessine::nouveau(&nappes);
    assert_eq!(t.hauteur(10., 10.), Some(6.));
    assert_eq!(t.hauteur(29., 29.), None);
    assert_eq!(t.hauteur(-500., 3.), None);
}
#[test]
fn carrosseries_civiles() {
    let [compacte, familiale] = civils::exporter().expect("carrosseries");
    assert_eq!((compacte.nom, familiale.nom), ("compacte.bin", "break.bin"));
    for c in [compacte, familiale] {
        assert_eq!(c.octets.len(), c.triangles * 3 * 48);
        // L'abri se range au-dessus de l'opacité : entre 1 et 2 pour la tôle, 0,48 pour les vitres.
        for s in c.octets.as_chunks::<48>().0 {
            let opacite = f32::from_le_bytes([s[36], s[37], s[38], s[39]]);
            assert!(opacite == 0.48 || (1. ..=2.).contains(&opacite));
        }
    }
}
