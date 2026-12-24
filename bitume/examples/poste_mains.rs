//! Banc du lot web-poste-mains-roues : suspension, pneus et gouttes, en f64 petit-boutiste.
//! GRAINE choisit les surfaces tirées ; les cas fixes reproduisent les tests d'origine.
use bitume::export::poste::gouttes::{Options, Surface};
use bitume::export::poste::{gouttes, pneus, suspension};
use ferro::Random;
use ferro::fmath::v8::{cos, sin};
use std::f64::consts::PI;

type V = [f64; 3];
type Triangle = [V; 6];

struct Flux {
    b: Vec<u8>,
}
impl Flux {
    fn d(&mut self, v: f64) {
        if v.is_nan() {
            self.b
                .extend_from_slice(&0x7ff8000000000000u64.to_le_bytes());
        } else {
            self.b.extend_from_slice(&v.to_le_bytes());
        }
    }
    fn u(&mut self, v: u32) {
        self.b.extend_from_slice(&v.to_le_bytes());
    }
    fn texte(&mut self, s: &str) {
        let unites: Vec<u16> = s.encode_utf16().collect();
        self.u(unites.len() as u32);
        for u in unites {
            self.b.extend_from_slice(&u.to_le_bytes());
        }
    }
    fn presence(&mut self, present: bool) {
        self.u(u32::from(present));
    }
    fn peau(&mut self, nom: &str, triangles: &[Triangle], mat: f64, couleur: V, groupe: &str) {
        self.texte(nom);
        self.d(mat);
        for v in couleur {
            self.d(v);
        }
        self.texte(groupe);
        self.u(triangles.len() as u32);
        for t in triangles {
            for v in t {
                for x in v {
                    self.d(*x);
                }
            }
        }
    }
    fn piece_goutte(&mut self, p: &gouttes::Piece) {
        self.texte(&p.nom);
        self.d(p.mat);
        for v in p.couleur {
            self.d(v);
        }
        self.presence(p.groupe.is_some());
        if let Some(g) = &p.groupe {
            self.texte(g);
        }
        self.presence(p.support.is_some());
        if let Some(s) = p.support {
            self.u(s as u32);
        }
        self.u(p.triangles.len() as u32);
        for t in &p.triangles {
            for v in t {
                for x in v {
                    self.d(*x);
                }
            }
        }
    }
}
fn unite(a: V) -> V {
    let l = ferro::fmath::hypot3(a[0], a[1], a[2]);
    a.map(|v| v / l)
}
fn plan(nom: &str, groupe: &str, origine: V, u: V, v: V) -> Surface {
    let a = origine;
    let b = std::array::from_fn(|k| a[k] + u[k]);
    let c = std::array::from_fn(|k| b[k] + v[k]);
    let d = std::array::from_fn(|k| a[k] + v[k]);
    let n = unite([
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
    ]);
    Surface {
        nom: Some(nom.into()),
        groupe: Some(groupe.into()),
        tri: vec![[a, b, c, n, n, n], [a, c, d, n, n, n]],
    }
}
fn cylindre(segments: usize) -> Surface {
    let mut tri = Vec::new();
    let centre = [0.6, 0.4, 0.];
    let rayon = 0.24;
    for i in 0..segments {
        let a = i as f64 * 2. * PI / segments as f64;
        let b = (i + 1) as f64 * 2. * PI / segments as f64;
        let na = [cos(a), sin(a), 0.];
        let nb = [cos(b), sin(b), 0.];
        let pa = [centre[0] + rayon * na[0], centre[1] + rayon * na[1], -0.1];
        let pb = [centre[0] + rayon * nb[0], centre[1] + rayon * nb[1], -0.1];
        let pc = [pb[0], pb[1], 0.1];
        let pd = [pa[0], pa[1], 0.1];
        tri.push([pa, pb, pc, na, nb, nb]);
        tri.push([pa, pc, pd, na, nb, na]);
    }
    Surface {
        nom: Some("pneu-essai".into()),
        groupe: Some("roue-avant".into()),
        tri,
    }
}
fn surfaces_graine(graine: u32) -> Vec<Surface> {
    let mut alea = Random(graine);
    let mut surfaces = Vec::new();
    for k in 0..4 {
        let (nom, groupe) = match k {
            0 => ("capot", "coque"),
            1 => ("pneu", "roue"),
            2 => ("chrome", "metal"),
            _ => ("flanc", "coque"),
        };
        let origine = [
            -0.4 + 0.2 * alea.unit(),
            0.5 + 0.1 * alea.unit(),
            -0.3 + 0.2 * alea.unit(),
        ];
        let u = [
            0.05 * alea.unit() - 0.025,
            0.03 * alea.unit() - 0.015,
            0.3 + 0.1 * alea.unit(),
        ];
        let v = [
            0.3 + 0.1 * alea.unit(),
            0.03 * alea.unit() - 0.015,
            0.05 * alea.unit() - 0.025,
        ];
        surfaces.push(plan(nom, groupe, origine, u, v));
    }
    surfaces.push(cylindre(32));
    surfaces.push(plan(
        "bas",
        "coque",
        [0.1, 0.6, -0.15],
        [0., 0., -0.3],
        [0.3, 0., 0.],
    ));
    surfaces.push(Surface {
        nom: Some("invalide".into()),
        groupe: Some("x".into()),
        tri: vec![
            [
                [0., 0., 0.],
                [0., 0., 0.],
                [0., 0., 0.],
                [0., 1., 0.],
                [0., 1., 0.],
                [0., 1., 0.],
            ],
            [
                [f64::NAN, 0., 0.],
                [1., 0., 0.],
                [0., 1., 0.],
                [0., 1., 0.],
                [0., 1., 0.],
                [0., 1., 0.],
            ],
        ],
    });
    surfaces.push(Surface {
        nom: Some("vide".into()),
        groupe: Some("vide".into()),
        tri: Vec::new(),
    });
    surfaces
}
fn main() {
    let sortie = std::env::args_os().nth(1).expect("fichier de sortie");
    let graine: u32 = std::env::var("GRAINE")
        .ok()
        .and_then(|g| g.parse().ok())
        .unwrap_or(1);
    let mut flux = Flux { b: Vec::new() };
    // Les pièces suspension et pneus, dans l'ordre des appels.
    let suspension = suspension::creer();
    flux.u(suspension.len() as u32);
    for p in &suspension {
        flux.peau(&p.nom, &p.triangles, p.mat, p.couleur, &p.groupe);
    }
    let pneus = pneus::creer();
    flux.u(pneus.len() as u32);
    for p in &pneus {
        flux.peau(&p.nom, &p.triangles, p.mat, p.couleur, &p.groupe);
    }
    let oeil = [-0.61, 0.779, 0.];
    let plan_defaut = || {
        plan(
            "capot",
            "coque",
            [0.1, 0.6, -0.15],
            [0., 0., 0.3],
            [0.3, 0., 0.],
        )
    };
    let cas_flux = |options: Options, flux: &mut Flux| {
        let pieces = gouttes::creer(options);
        flux.u(pieces.len() as u32);
        for p in &pieces {
            flux.piece_goutte(p);
        }
    };
    cas_flux(
        Options {
            surfaces: vec![plan(
                "capot",
                "coque",
                [0.1, 0.6, -0.15],
                [0., -0.10, 0.28],
                [0.3, 0., 0.],
            )],
            densite: Some(4000.),
            graine: Some(19.),
            oeil: Some(oeil),
            niveau: Some(12.),
            ..Default::default()
        },
        &mut flux,
    );
    cas_flux(
        Options {
            surfaces: vec![plan_defaut()],
            graine: Some(19.),
            oeil: Some(oeil),
            niveau: Some(32.),
            ..Default::default()
        },
        &mut flux,
    );
    cas_flux(
        Options {
            surfaces: vec![plan(
                "capot",
                "coque",
                [0.1, 0.55, -0.25],
                [0., 0., 0.5],
                [0.5, 0.1, 0.],
            )],
            densite: Some(2500.),
            graine: Some(17.),
            oeil: Some(oeil),
            niveau: Some(12.),
            ..Default::default()
        },
        &mut flux,
    );
    cas_flux(
        Options {
            surfaces: vec![plan(
                "pneu-plan",
                "coque",
                [0.1, 0.6, -0.15],
                [0., 0., 0.3],
                [0.3, 0., 0.],
            )],
            densite: Some(5000.),
            graine: Some(31.),
            oeil: Some(oeil),
            niveau: Some(12.),
            ..Default::default()
        },
        &mut flux,
    );
    cas_flux(
        Options {
            surfaces: vec![cylindre(32)],
            densite: Some(5000.),
            graine: Some(71.),
            oeil: Some(oeil),
            ..Default::default()
        },
        &mut flux,
    );
    let mut courbe = cylindre(32);
    courbe.nom = Some("coque-courbe".into());
    courbe.groupe = Some("coque".into());
    cas_flux(
        Options {
            surfaces: vec![courbe],
            densite: Some(4000.),
            graine: Some(73.),
            oeil: Some(oeil),
            niveau: Some(12.),
            ..Default::default()
        },
        &mut flux,
    );
    for g in [0., 1.] {
        cas_flux(
            Options {
                surfaces: vec![plan_defaut(), cylindre(32)],
                densite: Some(1700.),
                graine: Some(g),
                oeil: Some(oeil),
                ..Default::default()
            },
            &mut flux,
        );
    }
    cas_flux(
        Options {
            surfaces: vec![
                plan(
                    "capot",
                    "coque-g",
                    [0.1, 0.6, -0.15],
                    [0., 0., 0.3],
                    [0.3, 0., 0.],
                ),
                plan(
                    "capot",
                    "coque-d",
                    [0.1, 0.6, 0.3],
                    [0., 0., 0.3],
                    [0.3, 0., 0.],
                ),
            ],
            densite: Some(1000.),
            graine: Some(5.),
            oeil: Some(oeil),
            ..Default::default()
        },
        &mut flux,
    );
    let invalide = Surface {
        nom: Some("invalide".into()),
        groupe: Some("x".into()),
        tri: vec![
            [
                [0., 0., 0.],
                [0., 0., 0.],
                [0., 0., 0.],
                [0., 1., 0.],
                [0., 1., 0.],
                [0., 1., 0.],
            ],
            [
                [f64::NAN, 0., 0.],
                [1., 0., 0.],
                [0., 1., 0.],
                [0., 1., 0.],
                [0., 1., 0.],
                [0., 1., 0.],
            ],
        ],
    };
    cas_flux(
        Options {
            surfaces: vec![
                Surface {
                    nom: None,
                    groupe: None,
                    tri: Vec::new(),
                },
                invalide,
            ],
            densite: Some(10000.),
            ..Default::default()
        },
        &mut flux,
    );
    let mut nan_normales = plan_defaut();
    for t in nan_normales.tri.iter_mut() {
        t[3] = [f64::NAN, 0., 0.];
        t[4] = [0., 0., 0.];
        t[5] = [0., f64::INFINITY, 0.];
    }
    cas_flux(
        Options {
            surfaces: vec![nan_normales],
            densite: Some(1000.),
            graine: Some(f64::NAN),
            oeil: Some([f64::NAN, 0., 0.]),
            ..Default::default()
        },
        &mut flux,
    );
    cas_flux(Options::default(), &mut flux);
    cas_flux(
        Options {
            surfaces: vec![plan_defaut()],
            densite: Some(f64::NAN),
            ..Default::default()
        },
        &mut flux,
    );
    cas_flux(
        Options {
            surfaces: vec![plan_defaut()],
            densite: Some(0.),
            ..Default::default()
        },
        &mut flux,
    );
    cas_flux(
        Options {
            surfaces: surfaces_graine(graine),
            graine: Some(5.),
            oeil: Some(oeil),
            echelle: Some(1.52),
            densite: Some(23600.),
            budget: Some(54000.),
            visibles: true,
            niveau: Some(12.),
        },
        &mut flux,
    );
    cas_flux(
        Options {
            surfaces: surfaces_graine(graine),
            graine: Some(graine as f64),
            oeil: Some(oeil),
            echelle: Some(1.3),
            densite: Some(4000.),
            budget: Some(14000.),
            visibles: true,
            niveau: Some(32.),
        },
        &mut flux,
    );
    cas_flux(
        Options {
            surfaces: surfaces_graine(graine),
            graine: Some(7.),
            oeil: Some(oeil),
            echelle: Some(8.),
            densite: Some(3000.),
            niveau: Some(12.),
            ..Default::default()
        },
        &mut flux,
    );
    cas_flux(
        Options {
            surfaces: surfaces_graine(graine),
            graine: Some(8.),
            oeil: Some(oeil),
            echelle: Some(0.),
            densite: Some(3000.),
            niveau: Some(12.),
            ..Default::default()
        },
        &mut flux,
    );
    cas_flux(
        Options {
            surfaces: surfaces_graine(graine),
            graine: Some(9.),
            oeil: Some(oeil),
            densite: Some(100000.),
            budget: Some(100.),
            niveau: Some(32.),
            ..Default::default()
        },
        &mut flux,
    );
    for oeil2 in [[2.4, 0.779, 0.], [-20., 0.779, 0.]] {
        cas_flux(
            Options {
                surfaces: vec![plan(
                    "capot",
                    "coque",
                    [3., 0.6, -0.2],
                    [0., 0., 0.4],
                    [0.4, 0., 0.],
                )],
                densite: Some(1000.),
                graine: Some(83.),
                oeil: Some(oeil2),
                ..Default::default()
            },
            &mut flux,
        );
    }
    cas_flux(
        Options {
            surfaces: vec![plan_defaut()],
            densite: Some(1000.),
            graine: Some(83.),
            oeil: Some(oeil),
            ..Default::default()
        },
        &mut flux,
    );
    cas_flux(
        Options {
            surfaces: vec![plan_defaut()],
            densite: Some(1000.),
            graine: Some(83.),
            oeil: Some(oeil),
            niveau: Some(6.),
            ..Default::default()
        },
        &mut flux,
    );
    let mut sans_nom = plan_defaut();
    sans_nom.nom = None;
    sans_nom.groupe = None;
    cas_flux(
        Options {
            surfaces: vec![sans_nom],
            densite: Some(1000.),
            graine: Some(11.),
            oeil: Some(oeil),
            niveau: Some(12.),
            ..Default::default()
        },
        &mut flux,
    );
    std::fs::write(sortie, flux.b).expect("écriture");
}
