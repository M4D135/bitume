use super::ecoute::{Ecoute, Voiture, ecouter};
use super::moteur::Synthese;
use super::pupitre::transmission;
use super::radio::{Frappe, Instrument, Note, partition};
use super::{Consigne, Locale, Mac, Passage, TAILLE, Windows, hasard};

/// Relevé de tests/radio.cpp, calculé à l'origine sur son.js.
struct Partition {
    empreinte: u32,
    total: u32,
    pas: u32,
    tempo: f32,
}
impl Partition {
    fn inscrire(&mut self, valeurs: &[i32]) {
        self.total += 1;
        for x in valeurs {
            self.empreinte = (self.empreinte ^ *x as u32).wrapping_mul(16_777_619);
        }
    }
}
impl Instrument for Partition {
    fn frappe(&mut self, sorte: Frappe) {
        let sorte = match sorte {
            Frappe::Grosse => b'g',
            Frappe::Claire => b'c',
            Frappe::Ouvert => b'o',
            Frappe::Ferme => b'h',
        };
        self.inscrire(&[2, self.pas as i32, sorte.into()]);
    }
    fn note(&mut self, n: Note) {
        self.inscrire(&[
            1,
            self.pas as i32,
            n.onde as i32,
            n.midi,
            (100. * n.duree * self.tempo / 15.).round() as i32,
            (100. * n.niveau).round() as i32,
            n.coupure as i32,
            (n.attaque * 1000.).round() as i32,
            n.echo.into(),
            n.cents as i32,
        ]);
    }
}

#[test]
fn partitions_du_jeu_web() {
    for (canal, tempo, total, empreinte) in [
        (-1, 126., 654, 0xd647_8a01),
        (1, 108., 368, 0x3d08_76d9),
        (2, 126., 384, 0x9b64_05b5),
        (3, 96., 352, 0x420b_2bb1),
    ] {
        let mut p = Partition {
            empreinte: 2_166_136_261,
            total: 0,
            pas: 0,
            tempo,
        };
        for pas in 0..256 {
            p.pas = pas;
            partition(&mut p, canal, pas);
        }
        assert_eq!((p.total, p.empreinte), (total, empreinte), "canal {canal}");
    }
}

fn consigne_pleine() -> Consigne {
    let mut c = Consigne {
        regime: 9000.,
        charge: 0.8,
        vitesse: 0.7,
        crissement: 0.6,
        pluie: 0.5,
        gain: 0.15,
        choc: 1.,
        numero: 1,
        station: 2,
        echo: 0.6,
        ..Consigne::default()
    };
    c.rivaux[3] = Passage {
        regime: 7000.,
        gauche: 0.3,
        droite: 0.1,
        gaz: 1.,
        tours: 7200.,
    };
    c
}

#[test]
fn rendu_independant_des_blocs() {
    let mut c = consigne_pleine();
    let mut a = Box::new(Synthese::<Locale>::default());
    let mut b = Box::new(Synthese::<Locale>::default());
    let (mut x, mut y) = (vec![0f32; 2 * TAILLE], vec![0f32; 2 * TAILLE]);
    for i in 0..80 {
        c.gain = if (30..50).contains(&i) { 0. } else { 0.15 };
        a.rendre(&mut x, &c);
        for bloc in y.chunks_mut(2 * 117) {
            b.rendre(bloc, &c);
        }
        assert_eq!(x, y, "bloc {i}");
    }
    assert!(x.iter().any(|v| v.abs() > 0.01));
}

/// Aucune consigne, même absurde, ne fait paniquer le fil audio.
#[test]
fn consignes_absurdes() {
    let bizarres = [
        f32::NAN,
        f32::INFINITY,
        f32::NEG_INFINITY,
        -1.,
        0.,
        1e30,
        -1e30,
        1e-40,
    ];
    let mut graine = 77u32;
    let mut son = Box::new(Synthese::<Mac>::default());
    let mut stereo = vec![0f32; 2 * 64];
    for i in 0..2000 {
        let mut tirer = || bizarres[hasard(&mut graine) as usize % bizarres.len()];
        let mut c = consigne_pleine();
        for x in [
            &mut c.regime,
            &mut c.charge,
            &mut c.vitesse,
            &mut c.crissement,
            &mut c.frequence_gomme,
            &mut c.finesse_gomme,
            &mut c.pluie,
            &mut c.aigus,
            &mut c.general,
            &mut c.echo,
            &mut c.echo_delai,
            &mut c.rivaux[3].regime,
            &mut c.rivaux[3].tours,
        ] {
            *x = tirer();
        }
        c.echappements[0].numero = i;
        c.echappements[0].timbre = (i % 20) as u32;
        c.echappements[0].niveau = 0.4;
        c.echappements[0].hauteur = tirer();
        c.echappements[0].coupe = tirer();
        c.station = (i / 50 % 7) as i32 - 2;
        son.portable = i % 3 == 0;
        son.klaxons.jouer::<Mac>(i as i32 % 5, tirer(), tirer());
        if i % 40 == 0 {
            *son = Synthese::default();
        }
        son.rendre(&mut stereo, &c);
    }
    son.rendre(&mut [], &consigne_pleine());
    son.rendre(&mut [0.; 3], &consigne_pleine());
    let voitures = [Voiture {
        regime: f32::NAN,
        vitesse: f32::INFINITY,
        ..Voiture::default()
    }; 12];
    for participants in [i32::MIN, 0, 1, 12, i32::MAX] {
        ecouter::<Windows>(&voitures, participants, None, &Ecoute::default());
    }
}

#[test]
fn transmission_entiere_et_ordonnee() {
    const N: u64 = 50_000;
    let (mut jeu, mut audio) = transmission();
    let fil = std::thread::spawn(move || {
        for i in 1..=N {
            let mut c = Consigne {
                numero: i,
                choc: i as f32,
                ..Consigne::default()
            };
            c.rivaux[10].droite = -(i as f32);
            c.echappements[11].numero = i;
            jeu.publier(&c);
        }
    });
    let mut dernier = 0;
    while dernier < N {
        let c = audio.lire();
        assert!(c.numero >= dernier);
        assert_eq!(c.numero as f32, c.choc);
        assert_eq!(c.choc, -c.rivaux[10].droite);
        assert_eq!(c.numero, c.echappements[11].numero);
        dernier = c.numero;
    }
    fil.join().unwrap();
}
