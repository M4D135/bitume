//! Peinture du cartouche, en commandes que l'hôte applique dans l'ordre.
use super::{Affiche, code};
use crate::geometrie_piste::calcul::min;

const COULEURS: [u32; 12] = [
    0xe92c20, 0x3573d8, 0x49a67a, 0xffb51b, 0x613a89, 0xe1e7eb, 0xfe721e, 0x5b687c, 0xaf1837,
    0x76a6d8, 0xd1df49, 0x48a58e,
];
/// Couleur et lettre des slicks, des intermédiaires, des pneus pluie et neige.
const GOMMES: [(u32, &str); 4] = [
    (0xffd21c, "S"),
    (0x24cd75, "I"),
    (0x3897ff, "P"),
    (0xd5f8ff, "N"),
];
const LARGEUR: i32 = 178;
const HAUTEUR_LIGNE: i32 = 22;

/// Rectangles en x, y, largeur, hauteur. Les couleurs sont en 0xRRVVBB.
#[derive(Clone, PartialEq, Debug)]
pub enum Commande {
    /// Rectangle plein aux coins arrondis.
    Cadre {
        rect: [f64; 4],
        rayon: f32,
        couleur: u32,
        opacite: f32,
    },
    Polygone {
        couleur: u32,
        points: Vec<[f64; 2]>,
    },
    Disque {
        couleur: u32,
        rect: [f64; 4],
    },
    Cercle {
        couleur: u32,
        trait_: f32,
        rect: [f64; 4],
    },
    /// Ligne de texte posée sur sa base, resserrée au-delà de `largeur_max`, en police système
    /// accentuée.
    Texte {
        texte: String,
        x: f32,
        y: f32,
        taille: f32,
        couleur: u32,
        italique: bool,
        largeur_max: f32,
    },
}
/// Dessin en unités de composition, à l'échelle de l'écran demandé.
#[derive(Clone, PartialEq, Debug)]
pub struct Cartouche {
    pub echelle: f32,
    pub largeur: i32,
    pub hauteur: i32,
    /// Coin supérieur gauche en pixels.
    pub coin: [f32; 2],
    pub ecran: [f32; 2],
    pub commandes: Vec<Commande>,
}
impl Cartouche {
    /// Taille de l'image en pixels.
    pub fn pixels(&self) -> [i32; 2] {
        [self.largeur, self.hauteur].map(|n| (self.echelle * n as f32).ceil() as i32)
    }
    /// Place de l'image à l'écran, en fractions : gauche, haut, largeur, hauteur.
    pub fn place(&self) -> [f32; 4] {
        let [w, h] = self.pixels();
        let [largeur, hauteur] = self.ecran;
        [
            self.coin[0] / largeur,
            self.coin[1] / hauteur,
            w as f32 / largeur,
            h as f32 / hauteur,
        ]
    }
    pub(super) fn composer(affiche: &Affiche, demo: bool, ecran: [f32; 2]) -> Self {
        let echelle = min(ecran[0] / 1512., ecran[1] / 950.);
        // Une seule rupture possible entre le podium et le groupe du joueur.
        let saut = match affiche.lignes.get(3) {
            Some(l) if l.rang > 4 => 7,
            _ => 0,
        };
        let mut commandes = Vec::new();
        entete(&mut commandes, &affiche.titre);
        for i in 0..affiche.lignes.len() {
            let y = 26 + i as i32 * HAUTEUR_LIGNE + if i >= 3 { saut } else { 0 };
            ligne(&mut commandes, affiche, i, y as f32, demo);
        }
        Self {
            echelle,
            largeur: LARGEUR,
            hauteur: 28 + affiche.lignes.len() as i32 * HAUTEUR_LIGNE + saut,
            coin: [24. * echelle, 210. * echelle],
            ecran,
            commandes,
        }
    }
}
fn cadre(rect: [f32; 4], rayon: f32, couleur: u32, opacite: f32) -> Commande {
    Commande::Cadre {
        rect: rect.map(f64::from),
        rayon,
        couleur,
        opacite,
    }
}
fn texte(texte: String, [x, y, taille]: [f32; 3], couleur: u32, largeur_max: f32) -> Commande {
    Commande::Texte {
        texte,
        x,
        y,
        taille,
        couleur,
        italique: false,
        largeur_max,
    }
}
fn entete(p: &mut Vec<Commande>, titre: &str) {
    let l = LARGEUR as f32;
    p.push(cadre([0., 0., l, 26.], 3., 0x151b29, 0.95));
    p.push(Commande::Polygone {
        couleur: 0xf3311c,
        points: vec![[7., 18.], [11., 6.], [21., 6.], [17., 18.]],
    });
    p.push(Commande::Texte {
        texte: titre.to_owned(),
        x: 29.,
        y: 18.,
        taille: 14.,
        couleur: 0xfffcf5,
        italique: true,
        largeur_max: 142.,
    });
    p.push(cadre([0., 24., l, 2.], 0., 0xef341f, 1.));
}
fn ligne(p: &mut Vec<Commande>, affiche: &Affiche, i: usize, y: f32, demo: bool) {
    let ligne = &affiche.lignes[i];
    let (l, h) = (LARGEUR as f32, HAUTEUR_LIGNE as f32 - 0.5);
    let (encre, appui, fond, opacite) = if ligne.id == affiche.suivie {
        (0x101521, 0x292f38, 0xfaf8f1, 0.985)
    } else {
        (0xfcf7ed, 0xe9e5e0, 0x0b101b, 0.9)
    };
    p.push(cadre([0., y, l, h], 0., fond, opacite));
    if i == 0 {
        p.push(cadre([0., y, 23., h], 0., 0xee311d, 1.));
    }
    let x = if ligne.rang < 10 { 7. } else { 3. };
    let chiffre = if i == 0 { 0xffffff } else { encre };
    p.push(texte(
        ligne.rang.to_string(),
        [x, y + 16., 14.],
        chiffre,
        1000.,
    ));
    // Le rival qui porte la livrée du joueur prend la première couleur.
    let livree = match ligne.id {
        0 => affiche.couleur,
        id if id == affiche.couleur => 0,
        id => id,
    };
    p.push(cadre([26., y + 3., 4., 16.], 0.6, COULEURS[livree], 1.));
    p.push(texte(code(ligne.id, demo), [34., y + 16., 14.], encre, 40.));
    if ligne.fleche != 0 {
        let signe = ligne.fleche as f32;
        let (pointe, base) = (y + 11. - 4. * signe, y + 11. + 3. * signe);
        p.push(Commande::Polygone {
            couleur: if signe > 0. { 0x25bd72 } else { 0xf4442c },
            points: [[81., pointe], [77., base], [85., base]]
                .map(|q| q.map(f64::from))
                .into(),
        });
    }
    p.push(texte(
        ligne.intervalle.clone(),
        [91., y + 15., 12.],
        appui,
        56.,
    ));
    let gomme = ligne.gomme.clamp(0, 3);
    let (cercle, lettre) = GOMMES[gomme as usize];
    p.push(Commande::Disque {
        couleur: 0x161b23,
        rect: [154., y + 2., 18., 18.].map(f64::from),
    });
    p.push(Commande::Cercle {
        couleur: cercle,
        trait_: 1.9,
        rect: [155., y + 3., 16., 16.].map(f64::from),
    });
    let x = if gomme == 1 { 161.3 } else { 159.5 };
    p.push(texte(
        lettre.to_owned(),
        [x, y + 14.5, 10.],
        0xffffff,
        1000.,
    ));
}
