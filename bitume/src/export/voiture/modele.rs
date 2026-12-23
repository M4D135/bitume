//! Monoplace du joueur posée au repos : pièces de la carrosserie, roues, numéros et train avant du poste.
use super::{caisse, pilote::assise};
use crate::export::{outils::*, poste::pilotage::Livree};

/// L’essieu arrière et la mécanique avancent sous le capot court.
pub(super) const AVANCE_ROBE: f64 = 0.33;
const TETE: V = [0.517, -0.034, 0.];
const COU: V = [0.486, 0.714, 0.];
pub(super) const ABAISSE_ROBE: f64 = 0.10;
const RECUL_CASQUE: f64 = 0.045;
const ABAISSE_CASQUE: f64 = 0.010;
const REHAUSSE: f64 = 0.023;

pub(super) const MAT: f64 = 7.;
pub(super) const GOMME: f64 = 7.25;
pub(super) const PLASTIQUE: f64 = 7.375;
const CARBONE: f64 = 7.125;
const EMAIL: f64 = 17.125;
const LAQUE: f64 = 16.;
pub(super) const TISSU: f64 = 29.125;
pub(super) const ALCANTARA: f64 = 29.25;
const INOX: f64 = 1.25;
pub(super) const NOIR: V = [0.03, 0.03, 0.035];
pub(super) const ACIER: V = [0.56, 0.57, 0.59];
const TEINTE_CARBONE: V = [0.06, 0.065, 0.07];
const TEINTE_INOX: V = [0.58, 0.59, 0.61];
const BLANC: V = [0.95, 0.94, 0.9];

/// Livrée complète du joueur.
pub struct Joueur {
    pub livree: Livree,
    pub casque: V,
    pub combinaison: V,
    pub numero: u32,
}

/// Roue vue : centre x et z, rayon et largeur.
pub struct Roue {
    pub x: f64,
    pub z: f64,
    pub r: f64,
    pub l: f64,
}
pub const ROUES: [Roue; 4] = {
    const AVANT: Roue = Roue {
        x: 1.35,
        z: 0.85,
        r: 0.345,
        l: 0.34,
    };
    const ARRIERE: Roue = Roue {
        x: -1.02,
        z: 0.883,
        r: 0.369,
        l: 0.44,
    };
    [
        Roue {
            z: -AVANT.z,
            ..AVANT
        },
        AVANT,
        Roue {
            z: -ARRIERE.z,
            ..ARRIERE
        },
        ARRIERE,
    ]
};

/// Attitude de la caisse à l’arrêt ; les zéros négatifs passent dans les angles.
pub fn attitude() -> [V; 3] {
    produit(
        &euler(0., -0., 0.),
        &produit(&euler(0., 0., 0.), &euler(0., 0., 0.)),
    )
}
/// Rotation du casque : regard droit, sans geste.
fn regard() -> [V; 3] {
    produit(
        &euler(0., -0., 0.),
        &produit(&euler(0., 0., -0.), &euler(-0., 0., 0.)),
    )
}

/// Repère d’une pièce dans la voiture.
#[derive(Clone, Copy)]
enum Place {
    Caisse,
    /// Mécanique arrière avancée avec l’essieu.
    Arriere,
    Pilote,
    Tete,
    Dossier,
}
struct Montage<'a> {
    formes: &'a Formes,
    m: [V; 3],
    pieces: Vec<Piece>,
}
impl Montage<'_> {
    fn forme(&self, nom: &str) -> Result<&Forme, String> {
        let f = self.formes.0.get(&format!("bitume-{nom}"));
        f.ok_or_else(|| format!("Forme absente {nom}"))
    }
    fn placer(&mut self, forme: String, o: V, s: V, mat: f64, couleur: V, r: V) {
        self.pieces.push(Piece {
            forme,
            p: mul(&self.m, o).map(|v| 0. + v),
            s,
            r,
            mat,
            couleur,
            alpha: None,
            groupe: String::new(),
        });
    }
    fn poser(&mut self, nom: &str, mat: f64, couleur: V, place: Place) -> Result<(), String> {
        // Les profils raccordés de l’accueil remplacent ceux de la carrosserie.
        let accueil = nom
            .strip_prefix("robe-")
            .map(|n| format!("ferroview-accueil-{n}"))
            .filter(|n| self.formes.0.contains_key(&format!("bitume-{n}")));
        let nom = accueil.as_deref().unwrap_or(nom);
        let f = self.forme(nom)?;
        let (mut o, mut s) = (f.centre, f.taille);
        let mut r = angles(&self.m);
        match place {
            Place::Caisse => {}
            Place::Arriere => o[0] += AVANCE_ROBE,
            Place::Pilote => o[1] -= ABAISSE_ROBE,
            Place::Tete => {
                o = plus(o, TETE);
                o[0] -= RECUL_CASQUE;
                o[1] -= ABAISSE_CASQUE;
                let t = regard();
                let d = sous(o, COU);
                o = [0, 1, 2].map(|k| COU[k] + t[0][k] * d[0] + t[1][k] * d[1] + t[2][k] * d[2]);
                r = angles(&produit(&self.m, &t));
            }
            Place::Dossier => {
                // Flancs rentrés pour dégager les coudes.
                let bas = assise().y + 0.004;
                o = [
                    0.395 + 0.43 * (o[0] - 0.475),
                    bas + 0.788 * (o[1] - bas),
                    0.53 * o[2],
                ];
                s = [0.43 * s[0], 0.788 * s[1], 0.53 * s[2]];
            }
        }
        self.placer(format!("bitume-{nom}"), o, s, mat, couleur, r);
        Ok(())
    }
    /// Place d’un pot haut dans la liste : `pots::monter` fournit sa forme.
    fn reserver(&mut self, nom: &str, mat: f64, couleur: V) {
        self.placer(
            format!("bitume-{nom}"),
            [0.; 3],
            [1.; 3],
            mat,
            couleur,
            [0.; 3],
        );
    }
    fn derniere(&mut self) -> Option<&mut Piece> {
        self.pieces.last_mut()
    }
    /// Numéro sur chaque flanc des pontons : segments droits, les montants penchés.
    fn numeroter(&mut self, j: &Joueur) {
        const PENCHE: f64 = 0.21;
        const H: f64 = 0.15;
        const L: f64 = H * 0.5;
        const T: f64 = H * 0.15;
        // Centre et taille des segments a à g ; les montants suivent la pente.
        const SEGMENTS: [([f64; 4], bool); 7] = [
            ([0., H / 2., L + T, T], false),
            ([L / 2., H / 4., T, H / 2. + T], true),
            ([L / 2., -H / 4., T, H / 2. + T], true),
            ([0., -H / 2., L + T, T], false),
            ([-L / 2., -H / 4., T, H / 2. + T], true),
            ([-L / 2., H / 4., T, H / 2. + T], true),
            ([0., 0., L + T, T], false),
        ];
        const CHIFFRES: [&[usize]; 10] = [
            &[0, 1, 2, 3, 4, 5],
            &[1, 2],
            &[0, 1, 3, 4, 6],
            &[0, 1, 2, 3, 6],
            &[1, 2, 5, 6],
            &[0, 2, 3, 5, 6],
            &[0, 2, 3, 4, 5, 6],
            &[0, 1, 2],
            &[0, 1, 2, 3, 4, 5, 6],
            &[0, 1, 2, 3, 5, 6],
        ];
        if j.numero == 0 {
            return;
        }
        // Encre blanche sur une caisse sombre, noire sinon.
        let clarte = |c: V| 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        let contraste = (clarte(BLANC) + 0.05) / (clarte(j.livree.couleur) + 0.05);
        let encre = if contraste >= 3. { BLANC } else { NOIR };
        // Deux chiffres au plus, les premiers.
        let mut texte = j.numero;
        while texte > 99 {
            texte /= 10;
        }
        let chiffres = [texte / 10, texte % 10];
        let chiffres = &chiffres[usize::from(texte < 10)..];
        for k in [-1., 1.] {
            let (o, ex, ey) = ([-0.62, 0.262, k * 0.72], [k, 0., 0.], [0., 1., 0.]);
            let nz = croix(ex, ey);
            let eyp = norme(plus(ey, fois(ex, tan(PENCHE))));
            for (i, &chiffre) in chiffres.iter().enumerate() {
                let rang = i as f64 - (chiffres.len() - 1) as f64 / 2.;
                for &s in CHIFFRES[chiffre as usize] {
                    let ([x, y, sx, sy], vertical) = SEGMENTS[s];
                    let dx = x + rang * (L + H * 0.24) + y * tan(PENCHE);
                    let c = plus(plus(o, fois(ex, dx)), fois(ey, y));
                    let c = [
                        c[0],
                        c[1],
                        k * (caisse::large(caisse::flanc_ponton(c[0], c[1])) + 0.004),
                    ];
                    let axes = if vertical {
                        [croix(eyp, nz), eyp, nz]
                    } else {
                        [ex, ey, nz]
                    };
                    let r = angles(&produit(&self.m, &axes));
                    self.placer("box".into(), c, [sx, sy, 0.003], MAT, encre, r);
                }
            }
        }
    }
    fn roue(&mut self, i: usize, numero: u32) -> Result<(), String> {
        let w = &ROUES[i];
        let avant = i < 2;
        let essieu = if avant { "av" } else { "ar" };
        // Orientation de montage déterministe pour la livrée.
        let graine = (i as u32 + 1).wrapping_mul(0x9e37_79b9);
        let phase = f64::from((numero ^ graine).wrapping_mul(0x85eb_ca6b)) / 4294967296. * 2. * PI;
        let mut m = produit(&euler(PI / 2., 0., 0.), &euler(0., phase - 0. / w.r, 0.));
        if avant {
            m = produit(&euler(0., -0., 0.), &m);
        }
        let m = produit(&self.m, &m);
        let r = angles(&m);
        let o = [w.x, w.r, w.z];
        for (nom, mat, couleur) in [
            (format!("pneu-{essieu}"), GOMME, [0.058, 0.053, 0.049]),
            (format!("jante-{essieu}-0"), MAT, [0.073, 0.065, 0.059]),
            (format!("rayons-{essieu}-0"), 17.375, [0.060, 0.055, 0.050]),
            (
                format!("moyeu-roue-{essieu}-0"),
                1.375,
                [0.066, 0.062, 0.056],
            ),
            (format!("bague-pneu-{essieu}-0"), MAT, [0.95, 0.76, 0.08]),
        ] {
            let s = self.forme(&nom)?.taille;
            self.placer(format!("bitume-{nom}"), o, s, mat, couleur, r);
        }
        let s = self.forme("valve-roue")?.taille;
        let decale = mul(&m, [0.145, signe(w.z) * (w.l / 2. - 0.016), 0.]);
        let p = plus(mul(&self.m, o), decale);
        self.placer("bitume-valve-roue".into(), o, s, MAT, [0.20, 0.18, 0.13], r);
        if let Some(valve) = self.derniere() {
            valve.p = p.map(|v| 0. + v);
        }
        Ok(())
    }
}

/// Carrosserie, habitacle, casque, mécanique et roues, dans l’ordre du jeu.
pub(super) fn corps(formes: &Formes, j: &Joueur, m: [V; 3]) -> Result<Vec<Piece>, String> {
    use Place::{Arriere, Caisse, Dossier, Pilote, Tete};
    let vive = j.livree.couleur.map(lineaire);
    let claire = j.livree.seconde.map(lineaire);
    let mut b = Montage {
        formes,
        m,
        pieces: Vec::new(),
    };
    for (nom, mat, couleur) in [
        ("robe-caisson-claire", EMAIL, claire),
        ("robe-caisson-vive", EMAIL, vive),
        ("robe-caisson-bouche", MAT, [0.020, 0.019, 0.018]),
        ("pontons-conduits", MAT, [0.025, 0.027, 0.030]),
        ("robe-goutte-claire", 15.875, claire),
        ("robe-goutte-vive", EMAIL, vive),
        ("robe-goutte-dedans", MAT, [0.022, 0.020, 0.019]),
        ("robe-poste", MAT, [0.030, 0.028, 0.026]),
        ("robe-jonc", 1.125, [0.10, 0.09, 0.08]),
        ("robe-bulle", 0., [0.112, 0.094, 0.080]),
        ("robe-fond-plat", CARBONE, TEINTE_CARBONE),
        ("robe-capot-clair", EMAIL, claire),
        ("robe-capot-vif", EMAIL, vive),
        ("robe-capot-face", MAT, [0.030, 0.028, 0.026]),
        ("robe-trappes", 17., [0.36, 0.335, 0.30]),
        ("robe-trappes-cadre", MAT, [0.060, 0.045, 0.035]),
        ("robe-arceau", INOX, [0.11, 0.105, 0.095]),
        ("robe-bras", 17., [0.013, 0.013, 0.018]),
        ("robe-rotules", 17., [0.013, 0.013, 0.018]),
        ("robe-fonds", MAT, [0.020, 0.018, 0.017]),
        ("robe-joints", MAT, [0.15, 0.115, 0.09]),
        ("robe-eclats", MAT, [0.105, 0.066, 0.038]),
        ("robe-appui", MAT, [0.062, 0.054, 0.050]),
        ("robe-jonc-bulle", 1.125, [0.10, 0.09, 0.08]),
        ("robe-jonc-capot", MAT, [0.46, 0.38, 0.34]),
        ("robe-retro", EMAIL, vive),
        ("robe-retro-patte", MAT, [0.030, 0.027, 0.026]),
        ("robe-garniture", MAT, [0.30, 0.17, 0.08]),
        ("robe-avant-lames", 16.125, claire),
        ("robe-avant-derives", EMAIL, claire),
        ("robe-avant-fente", MAT, [0.074, 0.059, 0.053]),
        ("robe-deflecteur", MAT, [0.040, 0.035, 0.031]),
        ("etriers-freins", MAT, [0.05, 0.048, 0.045]),
        ("cuve", 0., [0.27, 0.28, 0.29]),
        ("assise-pilote", ALCANTARA, [0.23, 0.035, 0.027]),
    ] {
        b.poser(nom, mat, couleur, Caisse)?;
        if let Some(p) = b.derniere() {
            match nom {
                "robe-bulle" => p.alpha = Some(0.29),
                "robe-fond-plat" => p.s[2] *= 0.945,
                _ => {}
            }
        }
    }
    // Le coussin de la coque longue recule et s’épaissit.
    if let Some(p) = b.derniere() {
        p.p = [p.p[0] - 0.175, p.p[1] + REHAUSSE / 2., p.p[2]];
        p.s[1] += REHAUSSE;
    }
    for (nom, mat, couleur) in [
        ("siege-dossier", ALCANTARA, [0.030, 0.028, 0.026]),
        ("siege-stries", ALCANTARA, [0.19, 0.025, 0.020]),
        ("siege-coutures", ALCANTARA, [0.31, 0.055, 0.042]),
        ("harnais-poses", 29.375, [0.60, 0.045, 0.025]),
    ] {
        b.poser(nom, mat, couleur, Dossier)?;
    }
    b.poser("siege-supports", 0., [0.12, 0.125, 0.13], Caisse)?;
    if let Some(p) = b.derniere() {
        p.p[0] -= 0.175;
    }
    b.poser("pilote-corps-robe", TISSU, j.combinaison, Pilote)?;
    b.poser("pilote-bottines-robe", 28.125, [0.05, 0.05, 0.055], Pilote)?;
    b.poser("pilote-cou-robe", TISSU, [0.84, 0.83, 0.80], Pilote)?;
    let peaux = [
        [0.86, 0.66, 0.54],
        [0.74, 0.54, 0.41],
        [0.55, 0.38, 0.27],
        [0.92, 0.76, 0.64],
    ];
    for (nom, mat, couleur) in [
        ("casque", LAQUE, j.casque),
        ("bande", LAQUE, j.livree.couleur),
        ("joint", MAT, [0.018, 0.016, 0.015]),
        ("attaches", 0., [0.46, 0.43, 0.39]),
        ("visage", MAT, peaux[j.numero as usize % 4]),
        ("visiere", LAQUE, [0.017, 0.021, 0.027]),
    ] {
        b.poser(&format!("pilote-{nom}"), mat, couleur, Tete)?;
    }
    for (nom, mat, couleur) in [
        ("suspension-arriere", MAT, NOIR),
        ("cardans-arriere", MAT, [0.022, 0.021, 0.020]),
        ("freins-arriere", MAT, [0.085, 0.082, 0.077]),
        ("ressorts-arriere", 0., ACIER),
        ("amortisseurs-arriere", 17., [0.42, 0.09, 0.06]),
    ] {
        b.poser(nom, mat, couleur, Arriere)?;
    }
    b.numeroter(j);
    for (nom, mat, couleur) in [
        ("bloc-moteur", 0., [0.165, 0.16, 0.15]),
        ("robe-brides", 1.375, [0.24, 0.225, 0.20]),
        ("robe-goujons", 17.375, [0.31, 0.29, 0.28]),
    ] {
        b.poser(nom, mat, couleur, Caisse)?;
    }
    b.reserver("collecteurs", 0., [0.27, 0.23, 0.20]);
    b.reserver("brides-turbos", 0., [0.45, 0.44, 0.42]);
    b.poser("moteur-auxiliaires", 0., [0.57, 0.58, 0.57], Caisse)?;
    for (nom, mat, couleur) in [
        ("boite-transversale", 0., [0.38, 0.39, 0.40]),
        ("carter-arriere", 0., [0.43, 0.44, 0.44]),
        ("nervures-boite", 0., [0.53, 0.54, 0.53]),
        ("platines-arriere", 0., [0.57, 0.58, 0.57]),
    ] {
        b.poser(nom, mat, couleur, Arriere)?;
    }
    b.reserver("echappements-hauts", INOX, TEINTE_INOX);
    for (nom, mat, couleur) in [
        ("echappements-bas", INOX, [0.60, 0.56, 0.50]),
        ("echappements-interieurs", MAT, [0.018, 0.019, 0.021]),
        ("echappements-levres", INOX, TEINTE_INOX),
        ("diffuseur", CARBONE, TEINTE_CARBONE),
        ("feu-stop-boitier", PLASTIQUE, NOIR),
        ("feu-stop-lentille", LAQUE, [0.23, 0.008, 0.012]),
    ] {
        b.poser(nom, mat, couleur, Arriere)?;
    }
    for (nom, mat, couleur) in [
        ("robe-aile-claire", EMAIL, claire),
        ("robe-aile-vive", EMAIL, vive),
        ("robe-aile-sombre", CARBONE, [0.093, 0.082, 0.076]),
    ] {
        b.poser(nom, mat, couleur, Caisse)?;
    }
    for i in 0..ROUES.len() {
        b.roue(i, j.numero)?;
    }
    b.poser("robe-avant-levres", 17.375, [0.32, 0.254, 0.246], Caisse)?;
    Ok(b.pieces)
}
/// Pièces du train avant, gardées devant le poste de pilotage.
pub(super) fn train_avant(p: &Piece) -> bool {
    let roue = ["pneu-", "jante-", "rayons-", "moyeu-roue-", "bague-pneu-"]
        .iter()
        .any(|n| p.forme.starts_with(&format!("bitume-{n}av")));
    roue || p.forme == "bitume-valve-roue" && p.p[0] > 0.
        || matches!(
            &*p.forme,
            "bitume-robe-bras" | "bitume-robe-rotules" | "bitume-robe-fonds"
        )
}
