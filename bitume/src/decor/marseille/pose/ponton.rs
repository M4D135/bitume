//! Travée de ponton : `object.pier` de FERRO World, avec ses finitions du catalogue.
use super::*;

/// Essence ou métal d'une pièce : matière et teinte.
#[derive(Clone, Copy)]
struct Finition(f64, V);
const POTEAU: Finition = Finition(PLATELAGE, [0.245, 0.19, 0.145]);
const PLANCHE: Finition = Finition(PLATELAGE, [0.42, 0.337, 0.256]);
const ZINC: Finition = Finition(ACIER_GALVANISE, [0.327, 0.344, 0.34]);

fn grain(graine: u32, n: u32) -> f64 {
    let x = graine.wrapping_add((n + 1).wrapping_mul(0x9e3779b9));
    let x = (x ^ (x >> 16)).wrapping_mul(0x7feb352d);
    let x = (x ^ (x >> 15)).wrapping_mul(0x846ca68b);
    f64::from(x ^ (x >> 16)) / 4294967296.
}

struct Travee {
    origine: V,
    lacet: f64,
    graine: u32,
    patine: f64,
    pieces: Vec<Objet>,
}
impl Travee {
    fn piece(&mut self, forme: &'static str, f: Finition, [u, v, t]: V, taille: V, n: u32) {
        let (co, si) = (cos(self.lacet), sin(self.lacet));
        let [x, y, z] = self.origine;
        let clarte = self.patine * (0.89 + 0.22 * grain(self.graine, n));
        let p = [x + u * co + t * si, y + v, z + t * co - u * si];
        let mut objet = Objet::nouveau(
            forme,
            p,
            taille,
            [0., self.lacet + 0., 0.],
            f.0,
            f.1.map(|q| q * clarte),
        );
        objet.emission = Some(0.);
        objet.monde = true;
        self.pieces.push(objet);
    }
}

/// `taille` : largeur, hauteur et longueur ; `lointaine` garde deux paires de pieux et une dalle.
pub(super) fn travee(
    origine: V,
    [w, h, d]: V,
    lacet: f64,
    graine: u32,
    lointaine: bool,
) -> Vec<Objet> {
    let mut t = Travee {
        origine,
        lacet,
        graine,
        patine: 0.86 + 0.23 * grain(graine, 918),
        pieces: Vec::new(),
    };
    for x in [-0.365, 0.365] {
        if !lointaine {
            t.piece(
                "box",
                POTEAU,
                [x * w, 0.66 * h, 0.],
                [0.091 * w, 0.34 * h, d],
                0,
            );
        }
        for z in [-0.395, 0., 0.395] {
            if lointaine && z == 0. {
                continue;
            }
            let pieu = [w * 0.097, 0.694 * h, min(w * 0.097, d * 0.188)];
            t.piece("cylinder", POTEAU, [x * w, 0.347 * h, z * d], pieu, 0);
            if !lointaine {
                let collier = [0.105 * w, 0.071 * h, min(w * 0.105, d * 0.206)];
                t.piece("cylinder", ZINC, [x * w, 0.433 * h, z * d], collier, 0);
            }
        }
    }
    if lointaine {
        t.piece("box", PLANCHE, [0., 0.839 * h, 0.], [w, 0.322 * h, d], 0);
        return t.pieces;
    }
    let n = max(4., min(32., arrondi(d / 0.246)));
    let pas = d / n;
    for i in 0..n as u32 {
        let z = (f64::from(i) + 0.5) * pas - d / 2.;
        let longueur = if i == 0 {
            w
        } else {
            w * (0.978 + 0.022 * grain(graine, i))
        };
        let lame = [longueur, 0.164 * h, pas * 0.978];
        t.piece("box", PLANCHE, [0., 0.909 * h, z], lame, 3 + i);
        if i == n as u32 - 1 || i % 4 == 0 {
            for x in [-0.365, 0.365] {
                let tete = [0.016 * w, 0.014 * h, 0.115 * pas];
                t.piece("cylinder", ZINC, [x * w, 0.993 * h, z], tete, 0);
            }
        }
    }
    t.pieces
}
