//! Les trois maillages d'un spectateur : corps d'EMPRISE fin, corps allégé et silhouette articulée.
use super::anatomie::{self, RESOLUTIONS, SOURCILS, Surface, YEUX};
use super::{V3, lisse};
use crate::circuit::arrondi;
use ferro::fmath::{
    hypot3,
    v8::{cos, sin},
};
use std::f64::consts::PI;

/// Os : torse, tête, bras, cuisses, tibias, avant-bras et pieds. Le côté −x porte les numéros pairs.
mod os {
    pub const TORSE: u8 = 0;
    pub const TETE: u8 = 1;
    pub const AVANT_BRAS_G: u8 = 18;
    pub const AVANT_BRAS_D: u8 = 19;
}
/// Teinte d'un sommet : couleurs du spectateur, ou teinte fixe à partir du blanc des yeux.
pub mod teinte {
    pub const PEAU: u8 = 0;
    pub const HAUT: u8 = 1;
    pub const BAS: u8 = 2;
    pub const CHAUSSURES: u8 = 3;
    pub const CHEVEUX: u8 = 4;
    pub const COIFFE: u8 = 5;
    pub const ACCESSOIRE: u8 = 6;
    pub const BLANC: u8 = 7;
    pub const SOMBRE: u8 = 8;
    pub const METAL: u8 = 9;
    pub const TETE_LOIN: u8 = 10;
}
/// Partie montrée ou cachée par spectateur ; le corps est toujours montré.
pub mod partie {
    pub const CORPS: u8 = 0;
    pub const CHEVEUX_DESSUS: u8 = 1;
    pub const CHEVEUX_LONGS: u8 = 2;
    pub const QUEUE: u8 = 3;
    pub const CHEVEUX_TOUR: u8 = 4;
    pub const CASQUETTE: u8 = 5;
    pub const BOB: u8 = 6;
    pub const BONNET: u8 = 7;
    pub const CHAPEAU: u8 = 8;
    pub const CAPUCHE: u8 = 9;
    pub const PARAPLUIE: u8 = 10;
    pub const DRAPEAU: u8 = 11;
    pub const ECHARPE: u8 = 12;
    pub const LUNETTES: u8 = 13;
    pub const YEUX: u8 = 14;
    pub const VOLUME: u8 = 15;
    pub const MOUSTACHE: u8 = 16;
}
mod matiere {
    pub const TISSU: u8 = 0;
    pub const PEAU: u8 = 1;
    pub const CUIR: u8 = 2;
    pub const CHEVEUX: u8 = 3;
    pub const TOILE: u8 = 4;
    pub const METAL: u8 = 5;
    pub const PAILLE: u8 = 6;
    pub const VERRE: u8 = 7;
    pub const OEIL: u8 = 8;
    pub const LAINE: u8 = 9;
}
/// Ajouté à la matière d'un sommet porté par deux os.
pub const DEUX_OS: u8 = 32;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Sommet {
    pub position: V3,
    pub normale: V3,
    pub second_os: u8,
    /// Part du second os ; sur une toile, éloignement de la hampe.
    pub poids: f64,
    pub os: u8,
    pub teinte: u8,
    pub partie: u8,
    pub matiere: u8,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Niveau {
    pub premier: usize,
    pub compte: usize,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Maillages {
    pub sommets: Vec<Sommet>,
    pub indices: Vec<u32>,
    pub niveaux: [Niveau; 3],
}
/// Os, teinte, partie et matière des sommets à venir.
#[derive(Clone, Copy)]
struct Reglage(u8, u8, u8, u8);
struct Constructeur {
    sommets: Vec<Sommet>,
    indices: Vec<u32>,
    reglage: Reglage,
}

pub(in crate::export) fn unite([x, y, z]: V3) -> V3 {
    let l = hypot3(x, y, z);
    let l = if l == 0. || l.is_nan() { 1. } else { l };
    [x / l, y / l, z / l]
}
fn fois(n: V3, k: f64) -> V3 {
    n.map(|v| v * k)
}
/// Point de la sphère unité : `v` depuis le pôle, `u` autour de l'axe.
fn sphere(v: f64, u: f64) -> V3 {
    [sin(v) * cos(u), cos(v), sin(v) * sin(u)]
}
impl Constructeur {
    fn regler(&mut self, os: u8, teinte: u8, partie: u8, matiere: u8) {
        self.reglage = Reglage(os, teinte, partie, matiere);
    }
    fn sommet(&mut self, position: V3, normale: V3) -> u32 {
        self.sommet_lie(position, normale, None, 0.)
    }
    fn sommet_lie(&mut self, position: V3, normale: V3, second: Option<u8>, poids: f64) -> u32 {
        let Reglage(os, teinte, partie, matiere) = self.reglage;
        let deux = second.is_some_and(|s| s != os);
        self.sommets.push(Sommet {
            position,
            normale,
            second_os: second.unwrap_or(os),
            poids,
            os,
            teinte,
            partie,
            matiere: matiere | if deux { DEUX_OS } else { 0 },
        });
        self.sommets.len() as u32 - 1
    }
    fn pos(&self, i: u32) -> V3 {
        self.sommets[i as usize].position
    }
    /// Triangle tourné vers la normale voulue.
    fn triangle(&mut self, a: u32, c: u32, d: u32, n: V3) {
        let (pa, pc, pd) = (self.pos(a), self.pos(c), self.pos(d));
        let u = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
        let v = [pd[0] - pa[0], pd[1] - pa[1], pd[2] - pa[2]];
        let x = [
            u[1] * v[2] - u[2] * v[1],
            u[2] * v[0] - u[0] * v[2],
            u[0] * v[1] - u[1] * v[0],
        ];
        let envers = x[0] * n[0] + x[1] * n[1] + x[2] * n[2] < 0.;
        self.indices
            .extend(if envers { [a, d, c] } else { [a, c, d] });
    }
    fn carre(&mut self, [a, b, c, d]: [u32; 4], n: V3) {
        self.triangle(a, b, c, n);
        self.triangle(a, c, d, n);
    }
    /// Ellipsoïde, ou calotte gardée depuis le haut.
    fn ellipsoide(&mut self, c: V3, r: V3, [lon, lat]: [usize; 2], calotte: f64) {
        let vmax = PI * calotte;
        let debut = self.sommets.len() as u32;
        for j in 0..=lat {
            let v = j as f64 / lat as f64 * vmax;
            for i in 0..=lon {
                let e = sphere(v, i as f64 / lon as f64 * PI * 2.);
                self.sommet(
                    std::array::from_fn(|k| c[k] + e[k] * r[k]),
                    unite(std::array::from_fn(|k| e[k] / r[k])),
                );
            }
        }
        let rang = |j: usize, i: usize| debut + (j * (lon + 1) + i) as u32;
        for j in 0..lat {
            for i in 0..lon {
                let (a, d) = (rang(j, i), rang(j + 1, i + 1));
                let (pa, pd) = (self.pos(a), self.pos(d));
                let n = std::array::from_fn(|k| (pa[k] + pd[k]) / 2. - c[k]);
                if j > 0 {
                    self.triangle(a, rang(j, i + 1), d, n);
                }
                if j < lat - 1 || calotte < 1. {
                    self.triangle(a, d, rang(j + 1, i), n);
                }
            }
        }
    }
    /// Anneau plat ou conique des deux faces : bord de chapeau, revers de bonnet.
    fn bord(&mut self, c: V3, [r0, r1]: [f64; 2], [y0, y1]: [f64; 2], n: usize, ez: f64) {
        for signe in [1., -1.] {
            let normale = unite([-(y1 - y0) * signe, (r1 - r0) * signe, 0.]);
            let autour = |a: f64| unite([normale[0] * cos(a), normale[1], normale[0] * sin(a)]);
            let debut = self.sommets.len() as u32;
            for i in 0..=n {
                let a = i as f64 / n as f64 * PI * 2.;
                let (ca, sa) = (cos(a), sin(a));
                for (r, y) in [(r0, y0), (r1, y1)] {
                    let p = [c[0] + ca * r, c[1] + y, c[2] + sa * r * ez];
                    self.sommet(p, autour(a));
                }
            }
            for i in 0..n {
                let v = autour((i as f64 + 0.5) / n as f64 * PI * 2.);
                let a = debut + 2 * i as u32;
                self.carre([a, a + 1, a + 3, a + 2], v);
            }
        }
    }
    /// Verse un corps d'EMPRISE. Les cheveux ne gardent que les triangles du crâne choisis, gonflés.
    fn verser(&mut self, d: &Surface, cheveux: Option<Cheveux>) {
        let garde: Vec<_> = (d.indices.chunks_exact(3))
            .filter(|t| {
                cheveux.as_ref().is_none_or(|k| {
                    let [a, b, c] = [t[0], t[1], t[2]].map(|i| d.positions[i]);
                    (k.filtre)(std::array::from_fn(|q| (a[q] + b[q] + c[q]) / 3.))
                })
            })
            .flatten()
            .copied()
            .collect();
        let mut carte = vec![None; d.positions.len()];
        for i in garde {
            let rang = *carte[i].get_or_insert_with(|| {
                let (os, second, poids) = d.attaches[i];
                let (teinte, matiere) = match d.matieres[i] {
                    1 => (teinte::HAUT, matiere::TISSU),
                    2 => (teinte::BAS, matiere::TISSU),
                    4 => (teinte::CHAUSSURES, matiere::CUIR),
                    _ => (teinte::PEAU, matiere::PEAU),
                };
                let mut p = d.positions[i];
                match &cheveux {
                    Some(k) => {
                        p = [
                            p[0] * k.gonfle,
                            1.68 + (p[1] - 1.68) * k.gonfle,
                            p[2] * k.gonfle,
                        ];
                        self.regler(os, teinte::CHEVEUX, k.partie, matiere::CHEVEUX);
                    }
                    None => self.regler(os, teinte, partie::CORPS, matiere),
                }
                let second = (poids > 0. && second != os).then_some(second);
                self.sommet_lie(p, d.normales[i], second, poids)
            });
            self.indices.push(rang);
        }
    }
    /// Hampe carrée : quatre faces de `bas` à `haut`.
    fn hampe(&mut self, [x, z]: [f64; 2], e: f64, coins: [[f64; 2]; 4]) {
        for [nx, nz] in [[1., 0.], [-1., 0.], [0., 1.], [0., -1.]] {
            let (tx, tz) = (-nz, nx);
            let n = [nx, 0., nz];
            let q = coins.map(|[s, y]| {
                self.sommet([x + nx * e + tx * e * s, y, z + nz * e + tz * e * s], n)
            });
            self.carre(q, n);
        }
    }
    /// Coque des deux faces : point, normale et part du torse de chaque nœud. `maille` rend la normale d'une maille, ou rien.
    fn coque(
        &mut self,
        lignes: &[Vec<(V3, V3, f64)>],
        mut maille: impl FnMut(usize, usize, f64) -> Option<V3>,
    ) {
        for signe in [1., -1.] {
            let s: Vec<Vec<_>> = (lignes.iter())
                .map(|l| {
                    l.iter()
                        .map(|&(p, n, poids)| {
                            let second = (poids > 0.01).then_some(os::TORSE);
                            self.sommet_lie(p, fois(n, signe), second, poids)
                        })
                        .collect()
                })
                .collect();
            for j in 0..lignes.len() - 1 {
                for i in 0..lignes[j].len() - 1 {
                    if let Some(v) = maille(j, i, signe) {
                        self.carre([s[j][i], s[j][i + 1], s[j + 1][i + 1], s[j + 1][i]], v);
                    }
                }
            }
        }
    }
}
struct Cheveux {
    partie: u8,
    /// Choix d'un triangle du crâne par son centre.
    filtre: fn(V3) -> bool,
    gonfle: f64,
}
/// Règle d'EMPRISE : dessus et arrière du crâne.
fn crane(g: V3) -> bool {
    g[1] > 1.752 || (g[1] > 1.65 && g[2] < -0.065)
}

fn accessoires(m: &mut Constructeur, fin: bool, tete: &Surface) {
    let choix = |proche: usize, loin: usize| if fin { proche } else { loin };
    let chevelures: [Cheveux; 3] = [
        Cheveux {
            partie: partie::CHEVEUX_DESSUS,
            filtre: |g| crane(g) && g[1] > 1.775,
            gonfle: 1.025,
        },
        Cheveux {
            partie: partie::CHEVEUX_TOUR,
            filtre: |g| crane(g) && g[1] <= 1.775,
            gonfle: 1.025,
        },
        Cheveux {
            partie: partie::VOLUME,
            filtre: crane,
            gonfle: 1.12,
        },
    ];
    for cheveux in chevelures {
        m.verser(tete, Some(cheveux));
    }
    // Cheveux longs : une coque ouverte devant, du crâne jusqu'aux épaules.
    {
        let (anneaux, cotes) = (choix(7, 3), choix(12, 6));
        m.regler(
            os::TETE,
            teinte::CHEVEUX,
            partie::CHEVEUX_LONGS,
            matiere::CHEVEUX,
        );
        let lignes: Vec<Vec<_>> = (0..=anneaux)
            .map(|j| {
                let k = j as f64 / anneaux as f64;
                let y = 1.76 - k * 0.35;
                let poids = lisse(1.62, 1.46, y);
                (0..=cotes)
                    .map(|i| {
                        let a = PI * (1.06 + 0.88 * i as f64 / cotes as f64);
                        let p = [
                            (0.106 + 0.012 * k) * cos(a),
                            y,
                            -0.012 + (0.102 + 0.01 * k) * sin(a) - 0.02 * k,
                        ];
                        (p, unite([cos(a), 0.15, sin(a)]), poids)
                    })
                    .collect()
            })
            .collect();
        m.coque(&lignes, |j, i, signe| Some(fois(lignes[j][i].1, signe)));
    }
    m.regler(os::TETE, teinte::CHEVEUX, partie::QUEUE, matiere::CHEVEUX);
    m.ellipsoide(
        [0., 1.60, -0.128],
        [0.034, 0.095, 0.036],
        [choix(8, 5), choix(6, 3)],
        1.,
    );
    // Casquette : calotte et visière.
    m.regler(os::TETE, teinte::COIFFE, partie::CASQUETTE, matiere::TISSU);
    let calotte = [choix(14, 8), choix(5, 3)];
    m.ellipsoide([0., 1.722, -0.004], [0.106, 0.118, 0.112], calotte, 0.5);
    {
        let n = choix(8, 4);
        let (dessus, dessous) = (unite([0., 1., 0.25]), unite([0., -1., -0.25]));
        let debut = m.sommets.len() as u32;
        for i in 0..=n {
            let a = PI * i as f64 / n as f64;
            let (x, z) = (cos(a) * 0.095, 0.085 + sin(a) * 0.105);
            m.sommet([x, 1.735 - (z - 0.085) * 0.25, z], dessus);
            m.sommet([x, 1.728 - (z - 0.085) * 0.25, z], dessous);
        }
        let haut = m.sommet([0., 1.737, 0.08], dessus);
        let bas = m.sommet([0., 1.730, 0.08], dessous);
        for i in 0..n as u32 {
            let a = debut + 2 * i;
            m.triangle(haut, a, a + 2, [0., 1., 0.]);
            m.triangle(bas, a + 3, a + 1, [0., -1., 0.]);
        }
    }
    // Bob : calotte et bord tombant.
    m.regler(os::TETE, teinte::COIFFE, partie::BOB, matiere::TISSU);
    m.ellipsoide([0., 1.71, -0.006], [0.112, 0.135, 0.118], calotte, 0.5);
    m.bord(
        [0., 1.71, -0.006],
        [0.112, 0.175],
        [0., -0.045],
        choix(16, 8),
        1.05,
    );
    // Bonnet : jusque sous les oreilles, avec un revers.
    m.regler(os::TETE, teinte::COIFFE, partie::BONNET, matiere::LAINE);
    m.ellipsoide(
        [0., 1.676, -0.01],
        [0.116, 0.158, 0.118],
        [choix(14, 8), choix(6, 3)],
        0.56,
    );
    if fin {
        m.bord([0., 1.64, -0.01], [0.119, 0.121], [0., 0.045], 14, 1.);
    }
    // Chapeau de paille : calotte haute et large bord.
    m.regler(os::TETE, teinte::COIFFE, partie::CHAPEAU, matiere::PAILLE);
    m.ellipsoide([0., 1.70, -0.005], [0.104, 0.155, 0.11], calotte, 0.5);
    m.bord(
        [0., 1.735, -0.005],
        [0.1, 0.225],
        [0., -0.025],
        choix(18, 8),
        1.,
    );
    // Capuche : coque autour de la tête, ouverte sur le visage.
    {
        m.regler(os::TETE, teinte::HAUT, partie::CAPUCHE, matiere::TISSU);
        let (c, r) = ([0., 1.685, -0.012], [0.124, 0.162, 0.132]);
        let (lon, lat) = (choix(16, 8), choix(9, 5));
        let lignes: Vec<Vec<_>> = (0..=lat)
            .map(|j| {
                let v = j as f64 / lat as f64 * PI * 0.8;
                (0..=lon)
                    .map(|i| {
                        let e = sphere(v, i as f64 / lon as f64 * PI * 2.);
                        let p = std::array::from_fn(|k| c[k] + e[k] * r[k]);
                        (p, unite(std::array::from_fn(|k| e[k] / r[k])), 0.)
                    })
                    .collect()
            })
            .collect();
        m.coque(&lignes, |j, i, signe| {
            let (pa, pc) = (lignes[j][i].0, lignes[j + 1][i + 1].0);
            let g: V3 = std::array::from_fn(|k| (pa[k] + pc[k]) / 2.);
            let visage = g[2] > 0.035 && g[1] < 1.80;
            (!visage).then(|| std::array::from_fn(|k| (g[k] - c[k]) * signe))
        });
    }
    // Parapluie : manche et toile en coordonnées de la main droite.
    {
        let haut = 0.80;
        m.regler(
            os::AVANT_BRAS_D,
            teinte::METAL,
            partie::PARAPLUIE,
            matiere::METAL,
        );
        m.hampe(
            [0., 0.],
            0.008,
            [[-1., 0.], [1., 0.], [1., haut], [-1., haut]],
        );
        m.regler(
            os::AVANT_BRAS_D,
            teinte::ACCESSOIRE,
            partie::PARAPLUIE,
            matiere::TOILE,
        );
        let (n, anneaux) = (choix(16, 8), choix(3, 1));
        for signe in [1., -1.] {
            let dehors = [0., signe, 0.];
            let centre = m.sommet([0., haut + 0.17, 0.], dehors);
            for j in 1..=anneaux {
                let k = j as f64 / anneaux as f64;
                for i in 0..=n {
                    let a = i as f64 / n as f64 * PI * 2.;
                    let festons = if fin {
                        1. - 0.05 * (1. - cos(a * 8.)) * k
                    } else {
                        1.
                    };
                    let r = 0.54 * k * festons;
                    let y = haut + 0.17 * (1. - k * k) - 0.03 * k;
                    m.sommet(
                        [cos(a) * r, y, sin(a) * r],
                        unite([cos(a) * k * 0.6 * signe, signe, sin(a) * k * 0.6 * signe]),
                    );
                }
            }
            let rang = |j: usize, i: usize| centre + 1 + (j * (n + 1) + i) as u32;
            for i in 0..n {
                m.triangle(centre, rang(0, i), rang(0, i + 1), dehors);
            }
            for j in 0..anneaux - 1 {
                for i in 0..n {
                    m.triangle(rang(j, i), rang(j + 1, i), rang(j + 1, i + 1), dehors);
                    m.triangle(rang(j, i), rang(j + 1, i + 1), rang(j, i + 1), dehors);
                }
            }
        }
    }
    // Drapeau : hampe dans la main gauche, toile au bout.
    {
        let (x, z) = (-0.26, 0.02);
        m.regler(
            os::AVANT_BRAS_G,
            teinte::METAL,
            partie::DRAPEAU,
            matiere::METAL,
        );
        m.hampe(
            [x, z],
            0.007,
            [[-1., 0.885], [1., 0.885], [1., 0.125], [-1., 0.125]],
        );
        m.regler(
            os::AVANT_BRAS_G,
            teinte::ACCESSOIRE,
            partie::DRAPEAU,
            matiere::TOILE,
        );
        let (nu, nh) = (choix(6, 2), choix(3, 1));
        for signe in [1., -1.] {
            let n = [0., 0., signe];
            let debut = m.sommets.len() as u32;
            for j in 0..=nh {
                for i in 0..=nu {
                    let u = i as f64 / nu as f64;
                    let p = [x - u * 0.40, 0.125 + 0.27 * j as f64 / nh as f64, z];
                    m.sommet_lie(p, n, Some(os::AVANT_BRAS_G), u);
                }
            }
            let rang = |j: usize, i: usize| debut + (j * (nu + 1) + i) as u32;
            for j in 0..nh {
                for i in 0..nu {
                    let q = [
                        rang(j, i),
                        rang(j, i + 1),
                        rang(j + 1, i + 1),
                        rang(j + 1, i),
                    ];
                    m.carre(q, n);
                }
            }
        }
    }
    // Écharpe : un tour de cou épais et un pan sur la poitrine.
    {
        m.regler(
            os::TORSE,
            teinte::ACCESSOIRE,
            partie::ECHARPE,
            matiere::LAINE,
        );
        let (n1, n2, rr) = (choix(14, 7), choix(6, 3), 0.030);
        let normale = |a: f64, b: f64| [cos(a) * cos(b), sin(b), sin(a) * cos(b)];
        let debut = m.sommets.len() as u32;
        for j in 0..=n2 {
            for i in 0..=n1 {
                let a = i as f64 / n1 as f64 * PI * 2.;
                let b = j as f64 / n2 as f64 * PI * 2.;
                let p = [
                    cos(a) * (0.079 + rr * cos(b)),
                    1.492 + rr * sin(b) * 1.1,
                    0.004 + sin(a) * (0.068 + rr * cos(b)),
                ];
                m.sommet(p, unite(normale(a, b)));
            }
        }
        let rang = |j: usize, i: usize| debut + (j * (n1 + 1) + i) as u32;
        for j in 0..n2 {
            for i in 0..n1 {
                let v = normale(
                    (i as f64 + 0.5) / n1 as f64 * PI * 2.,
                    (j as f64 + 0.5) / n2 as f64 * PI * 2.,
                );
                let q = [
                    rang(j, i),
                    rang(j, i + 1),
                    rang(j + 1, i + 1),
                    rang(j + 1, i),
                ];
                m.carre(q, v);
            }
        }
        let pan = [
            [0.035, 1.48, 0.095],
            [0.085, 1.48, 0.09],
            [0.08, 1.27, 0.158],
            [0.03, 1.27, 0.163],
        ];
        for signe in [1., -1.] {
            let n = [0., 0.3, signe];
            let avance = if signe > 0. { 0.006 } else { 0. };
            let q = pan.map(|[x, y, z]| m.sommet([x, y, z + avance], unite(n)));
            m.carre(q, n);
        }
    }
    if !fin {
        return;
    }
    // Lunettes de soleil, yeux, sourcils et moustache.
    m.regler(os::TETE, teinte::SOMBRE, partie::LUNETTES, matiere::VERRE);
    for [x, y, z] in YEUX {
        m.ellipsoide(
            [x * 1.04, y + 0.001, z + 0.016],
            [0.019, 0.0135, 0.005],
            [10, 5],
            1.,
        );
    }
    m.regler(os::TETE, teinte::SOMBRE, partie::LUNETTES, matiere::METAL);
    m.ellipsoide([0., 1.707, 0.095], [0.012, 0.0025, 0.003], [6, 3], 1.);
    for [x, y, z] in YEUX {
        m.regler(os::TETE, teinte::BLANC, partie::YEUX, matiere::OEIL);
        m.ellipsoide([x, y, z], [0.0095, 0.0055, 0.0045], [8, 5], 1.);
        m.regler(os::TETE, teinte::SOMBRE, partie::YEUX, matiere::OEIL);
        m.ellipsoide(
            [x, y - 0.0005, z + 0.0045],
            [0.0035, 0.0035, 0.0018],
            [6, 4],
            1.,
        );
    }
    m.regler(os::TETE, teinte::CHEVEUX, partie::YEUX, matiere::CHEVEUX);
    for s in SOURCILS {
        m.ellipsoide(s, [0.016, 0.0028, 0.0035], [8, 3], 1.);
    }
    m.regler(
        os::TETE,
        teinte::CHEVEUX,
        partie::MOUSTACHE,
        matiere::CHEVEUX,
    );
    m.ellipsoide([0., 1.637, 0.094], [0.029, 0.0065, 0.009], [10, 4], 1.);
}

/// Quatre coins et normale de chaque face d'un pavé.
type Face = [V3; 5];
const AVANT: Face = [
    [-1., -1., 1.],
    [1., -1., 1.],
    [1., 1., 1.],
    [-1., 1., 1.],
    [0., 0., 1.],
];
const ARRIERE: Face = [
    [1., -1., -1.],
    [-1., -1., -1.],
    [-1., 1., -1.],
    [1., 1., -1.],
    [0., 0., -1.],
];
const GAUCHE: Face = [
    [-1., -1., -1.],
    [-1., -1., 1.],
    [-1., 1., 1.],
    [-1., 1., -1.],
    [-1., 0., 0.],
];
const DROITE: Face = [
    [1., -1., 1.],
    [1., -1., -1.],
    [1., 1., -1.],
    [1., 1., 1.],
    [1., 0., 0.],
];
const DESSUS: Face = [
    [-1., 1., 1.],
    [1., 1., 1.],
    [1., 1., -1.],
    [-1., 1., -1.],
    [0., 1., 0.],
];
const DESSOUS: Face = [
    [-1., -1., -1.],
    [1., -1., -1.],
    [1., -1., 1.],
    [-1., -1., 1.],
    [0., -1., 0.],
];
const TOUR: [Face; 4] = [AVANT, ARRIERE, GAUCHE, DROITE];
/// Pavé effilé : centre, hauteurs, demi-tailles [x, z] en bas et en haut.
struct Pave(V3, [f64; 2], [f64; 2], [f64; 2]);
impl Constructeur {
    fn face(&mut self, &Pave(c, [y0, y1], bas, haut): &Pave, f: &Face) {
        let p = [f[0], f[1], f[2], f[3]].map(|[sx, sy, sz]| {
            let d = if sy > 0. { haut } else { bas };
            let y = if sy > 0. { y1 } else { y0 };
            [c[0] + sx * d[0], y, c[2] + sz * d[1]]
        });
        // Normales adoucies vers l'axe : de loin, un pavé à normales franches scintille.
        let n = f[4];
        let s = p.map(|p| {
            let douce = unite([
                n[0] + (p[0] - c[0]) * 2.2,
                n[1] * 1.4 + (p[1] - (y0 + y1) / 2.) * 0.8,
                n[2] + (p[2] - c[2]) * 2.2,
            ]);
            self.sommet(p, douce)
        });
        self.carre(s, n);
    }
    fn pave(&mut self, os: u8, teinte: u8, pave: &Pave, faces: &[Face]) {
        self.regler(os, teinte, partie::CORPS, matiere::TISSU);
        faces.iter().for_each(|f| self.face(pave, f));
    }
}
fn silhouette(m: &mut Constructeur) {
    let tete = Pave([0., 0., 0.008], [1.55, 1.82], [0.072, 0.088], [0.078, 0.09]);
    m.pave(os::TETE, teinte::PEAU, &tete, &[AVANT, GAUCHE, DROITE]);
    m.pave(os::TETE, teinte::TETE_LOIN, &tete, &[ARRIERE, DESSUS]);
    let buste = Pave([0.; 3], [1.04, 1.50], [0.17, 0.115], [0.215, 0.105]);
    m.pave(os::TORSE, teinte::HAUT, &buste, &TOUR);
    m.pave(os::TORSE, teinte::HAUT, &buste, &[DESSUS]);
    let bassin = Pave([0.; 3], [0.87, 1.04], [0.165, 0.112], [0.17, 0.115]);
    m.pave(os::TORSE, teinte::BAS, &bassin, &TOUR);
    m.pave(os::TORSE, teinte::BAS, &bassin, &[DESSOUS]);
    for (cote, bras, avant_bras, cuisse, tibia, pied) in
        [(-1., 2, 18, 4, 16, 20), (1., 3, 19, 5, 17, 21)]
    {
        let x = cote * 0.105;
        let p = Pave(
            [cote * 0.245, 0., 0.],
            [1.19, 1.47],
            [0.048, 0.055],
            [0.055, 0.06],
        );
        m.pave(bras, teinte::HAUT, &p, &TOUR);
        let p = Pave(
            [cote * 0.257, 0., 0.012],
            [0.86, 1.20],
            [0.042, 0.045],
            [0.047, 0.05],
        );
        m.pave(avant_bras, teinte::HAUT, &p, &TOUR);
        m.pave(avant_bras, teinte::PEAU, &p, &[DESSOUS]);
        let p = Pave([x, 0., 0.], [0.52, 0.98], [0.075, 0.085], [0.1, 0.11]);
        m.pave(cuisse, teinte::BAS, &p, &TOUR);
        let p = Pave([x, 0., 0.01], [0.07, 0.53], [0.058, 0.07], [0.075, 0.085]);
        m.pave(tibia, teinte::BAS, &p, &TOUR);
        let p = Pave([x, 0., 0.045], [0.005, 0.075], [0.055, 0.11], [0.05, 0.09]);
        let faces = [AVANT, GAUCHE, DROITE, DESSUS, ARRIERE];
        m.pave(pied, teinte::CHAUSSURES, &p, &faces);
    }
    // Parapluie et drapeau du lointain : une toile octogonale et un fanion, aux mêmes points d'accroche.
    m.regler(
        os::AVANT_BRAS_D,
        teinte::ACCESSOIRE,
        partie::PARAPLUIE,
        matiere::TOILE,
    );
    for signe in [1., -1.] {
        let dehors = [0., signe, 0.];
        let centre = m.sommet([0., 0.97, 0.], dehors);
        for i in 0..=8 {
            let a = f64::from(i) / 8. * PI * 2.;
            m.sommet(
                [cos(a) * 0.54, 0.78, sin(a) * 0.54],
                unite([cos(a) * 0.5 * signe, signe, sin(a) * 0.5 * signe]),
            );
        }
        for i in 1..=8 {
            m.triangle(centre, centre + i, centre + i + 1, dehors);
        }
    }
    m.regler(
        os::AVANT_BRAS_G,
        teinte::ACCESSOIRE,
        partie::DRAPEAU,
        matiere::TOILE,
    );
    let fanion = [
        [-0.26, 0.125, 0.],
        [-0.66, 0.125, 1.],
        [-0.66, 0.395, 1.],
        [-0.26, 0.395, 0.],
    ];
    for signe in [1., -1.] {
        let n = [0., 0., signe];
        let q = fanion
            .map(|[x, y, poids]| m.sommet_lie([x, y, 0.02], n, Some(os::AVANT_BRAS_G), poids));
        m.carre(q, n);
    }
}

impl Maillages {
    pub fn nouveaux() -> Self {
        let mut m = Constructeur {
            sommets: Vec::new(),
            indices: Vec::new(),
            reglage: Reglage(0, 0, 0, 0),
        };
        let niveaux = std::array::from_fn(|n| {
            let premier = m.indices.len();
            match RESOLUTIONS.get(n) {
                Some(r) => {
                    let tete = anatomie::tete(r);
                    m.verser(&anatomie::corps(r), None);
                    m.verser(&tete, None);
                    accessoires(&mut m, n == 0, &tete);
                }
                None => silhouette(&mut m),
            }
            Niveau {
                premier,
                compte: m.indices.len() - premier,
            }
        });
        Self {
            sommets: m.sommets,
            indices: m.indices,
            niveaux,
        }
    }
    /// Sommets de 36 octets : position, normale, second os et poids en simple précision, puis quatre octets.
    pub fn octets(&self) -> Vec<u8> {
        let mut o = Vec::with_capacity(self.sommets.len() * 36);
        for s in &self.sommets {
            let ([x, y, z], [nx, ny, nz]) = (s.position, s.normale);
            for v in [x, y, z, nx, ny, nz, f64::from(s.second_os), s.poids] {
                o.extend((v as f32).to_le_bytes());
            }
            o.extend([s.os, s.teinte, s.partie, s.matiere]);
        }
        o
    }
}
/// Couleur sur trois octets, rouge en tête.
pub(super) fn empaqueter(c: V3) -> u32 {
    let [r, v, b] = c.map(|t| arrondi(super::borner(t, 0., 1.) * 255.) as u32);
    r << 16 | v << 8 | b
}
