//! Rejoue les appels de `controles/web-fv-releves-ref.mjs` et écrit le même flux.
//! D'abord toutes les tables ECRANS, puis css(), puis les appels générés par Mulberry32.

use bitume_web::ferroview::releves::{
    Champ, Commande, Ecran, Etat, Lame, Mode, Repere, Vue, cle, coins, css, deja_devant, ecrans,
    lisser, pente, porter, reperer,
};
use ferro::Random;
use std::env;
use std::fs;

struct Flux {
    sortie: Vec<f64>,
}

impl Flux {
    fn presence(&mut self, v: bool) {
        self.sortie.push(if v { 1. } else { 0. });
    }
    fn texte(&mut self, s: &str) {
        self.sortie.push(s.encode_utf16().count() as f64);
        for u in s.encode_utf16() {
            self.sortie.push(u as f64);
        }
    }
    fn nombres(&mut self, v: &[f64]) {
        self.sortie.push(v.len() as f64);
        self.sortie.extend_from_slice(v);
    }
    fn points(&mut self, v: &[[f64; 2]]) {
        self.sortie.push(v.len() as f64);
        for p in v {
            self.sortie.extend_from_slice(p);
        }
    }
    fn opt_bool(&mut self, v: Option<bool>) {
        self.presence(v.is_some());
        if let Some(v) = v {
            self.sortie.push(if v { 1. } else { 0. });
        }
    }
    fn opt_num(&mut self, v: Option<f64>) {
        self.presence(v.is_some());
        if let Some(v) = v {
            self.sortie.push(v);
        }
    }
    fn opt_texte(&mut self, v: Option<&str>) {
        self.presence(v.is_some());
        if let Some(v) = v {
            self.texte(v);
        }
    }
    fn opt_nombres(&mut self, v: Option<&[f64]>) {
        self.presence(v.is_some());
        if let Some(v) = v {
            self.nombres(v);
        }
    }
    fn opt_points(&mut self, v: Option<&[[f64; 2]]>) {
        self.presence(v.is_some());
        if let Some(v) = v {
            self.points(v);
        }
    }
    fn opt_feux(&mut self, v: Option<&Vec<[f64; 4]>>) {
        self.presence(v.is_some());
        if let Some(v) = v {
            self.sortie.push(v.len() as f64);
            for q in v {
                self.sortie.extend_from_slice(q);
            }
        }
    }
    fn opt_feux7(&mut self, v: Option<&Vec<[f64; 7]>>) {
        self.presence(v.is_some());
        if let Some(v) = v {
            self.sortie.push(v.len() as f64);
            for q in v {
                self.sortie.extend_from_slice(q);
            }
        }
    }
    fn opt_textes(&mut self, v: Option<&Vec<String>>) {
        self.presence(v.is_some());
        if let Some(v) = v {
            self.sortie.push(v.len() as f64);
            for s in v {
                self.texte(s);
            }
        }
    }
    fn lame(&mut self, l: &Lame) {
        self.sortie.push(l.couche);
        self.opt_bool(l.liane);
        self.opt_nombres(l.ton.as_deref());
        self.opt_num(l.dessous);
        self.points(&l.entier);
        self.opt_points(l.corps.as_deref());
        self.opt_feux(l.feux.as_ref());
        self.opt_feux(l.feux_tranche.as_ref());
        self.opt_bool(l.cartouche);
        self.opt_texte(l.commande.as_deref());
        self.opt_num(l.ombre);
        self.opt_bool(l.clic_entier);
        self.opt_num(l.ambre);
        self.opt_feux(l.vifs.as_ref());
        self.opt_bool(l.creux);
        self.opt_points(l.flanc.as_deref());
    }
    fn ecran(&mut self, e: &Ecran) {
        self.opt_bool(e.separees);
        self.opt_feux(e.eclats.as_ref());
        self.opt_nombres(e.ton_plaques.as_deref());
        self.opt_nombres(e.ton_choisi.as_deref());
        self.opt_num(e.ombre_plaques);
        self.sortie.push(e.lames.len() as f64);
        for l in &e.lames {
            self.lame(l);
        }
        self.presence(e.filets.is_some());
        if let Some(filets) = &e.filets {
            self.sortie.push(filets.len() as f64);
            for f in filets {
                self.sortie.push(f.couche);
                self.points(&f.points);
                self.opt_feux(f.feux.as_ref());
            }
        }
        self.presence(e.traits.is_some());
        if let Some(traits) = &e.traits {
            self.sortie.push(traits.len() as f64);
            for tr in traits {
                self.nombres(tr);
            }
        }
        self.presence(e.plaques.is_some());
        if let Some(plaques) = &e.plaques {
            self.sortie.push(plaques.len() as f64);
            for p in plaques {
                self.sortie.push(p.couche);
                self.points(&p.coins);
                self.sortie.push(p.rayon);
            }
        }
        self.sortie.push(e.commandes.len() as f64);
        for c in &e.commandes {
            self.commande(c);
        }
        self.presence(e.textes.is_some());
        if let Some(textes) = &e.textes {
            self.sortie.push(textes.len() as f64);
            for x in textes {
                self.texte(&x.choix);
                self.sortie
                    .extend([x.x, x.base, x.corps, x.graisse, x.angle]);
                self.opt_texte(x.hote.as_deref());
                self.opt_texte(x.style.as_deref());
            }
        }
        self.presence(e.boites.is_some());
        if let Some(bs) = &e.boites {
            self.sortie.push(bs.len() as f64);
            for b in bs {
                self.texte(&b.choix);
                self.sortie.extend([b.x, b.y, b.l, b.h]);
                self.texte(&b.hote);
            }
        }
        self.presence(e.jauges.is_some());
        if let Some(js) = &e.jauges {
            self.sortie.push(js.len() as f64);
            for (nom, vals) in js {
                self.texte(nom);
                self.sortie.extend_from_slice(vals);
            }
        }
        self.opt_feux7(e.voiles.as_ref());
        self.opt_textes(e.libres.as_ref());
        self.presence(e.pied.is_some());
        if let Some(pied) = &e.pied {
            self.sortie.push(pied.len() as f64);
            for (n, s) in pied {
                self.sortie.push(*n);
                self.texte(s);
            }
        }
    }
    fn commande(&mut self, c: &Commande) {
        self.texte(&c.choix);
        self.points(&c.coins);
        self.sortie.extend([c.corps, c.graisse]);
        self.sortie.push(match c.mode {
            Mode::Absent => 0.,
            Mode::Faux => 1.,
            Mode::Vrai => 2.,
            Mode::Lame => 3.,
            Mode::Allume => 4.,
        });
        self.opt_nombres(c.rayons.as_deref());
    }
}

fn entier(rng: &mut Random, n: usize) -> usize {
    (rng.unit() * n as f64) as usize
}

const SPECIALS: [f64; 12] = [
    -40., 0., 1., -1., 1000., -1000., 1672., 941., 0.5, -0.5, -39.999, 941.5,
];

fn coord(rng: &mut Random) -> f64 {
    if entier(rng, 10) == 0 {
        SPECIALS[entier(rng, 12)]
    } else {
        -1000. + rng.unit() * 2000.
    }
}

fn generer_etat(rng: &mut Random) -> Option<Etat> {
    let r = entier(rng, 10);
    if r == 0 || r == 1 {
        return None;
    }
    let noms: [Option<&str>; 7] = [
        Some("preparation"),
        Some("titre"),
        Some("pause"),
        Some("reglages"),
        Some("inconnu"),
        Some(""),
        None,
    ];
    let nom = noms[entier(rng, 7)];
    let tag = entier(rng, 10);
    let mut etat = Etat {
        ecran: nom.map(str::to_string),
        etape: Champ::Absent,
        page_titre: Champ::Absent,
        page_pause: Champ::Absent,
        onglet_reglages: Champ::Absent,
    };
    let champ = match nom {
        Some("preparation") => &mut etat.etape,
        Some("titre") => &mut etat.page_titre,
        Some("pause") => &mut etat.page_pause,
        _ => &mut etat.onglet_reglages,
    };
    match tag {
        1 => *champ = Champ::Nombre(0.),
        2 => *champ = Champ::Nombre(1.),
        3 => *champ = Champ::Nombre(2.),
        4 => *champ = Champ::Nombre(-1.),
        5 => *champ = Champ::Texte(String::new()),
        6..=8 => {
            let vals = [
                "accueil",
                "solo",
                "multi",
                "stands",
                "options",
                "r-image",
                "r-pilotage",
                "r-audio",
                "r-commandes-panel",
                "x",
            ];
            *champ = Champ::Texte(vals[entier(rng, 10)].to_string());
        }
        9 => *champ = Champ::Nombre(f64::NAN),
        _ => {}
    }
    Some(etat)
}

enum Element {
    Nul,
    SansMatches,
    Ensemble(Vec<String>),
}

fn generer_element(rng: &mut Random, pool: &[String]) -> Element {
    let r = entier(rng, 10);
    if r == 0 {
        return Element::Nul;
    }
    if r == 1 {
        return Element::SansMatches;
    }
    let k = entier(rng, 3);
    let mut ensemble = Vec::new();
    for _ in 0..k {
        ensemble.push(pool[entier(rng, pool.len())].clone());
    }
    Element::Ensemble(ensemble)
}

fn main() {
    let mut args = env::args_os().skip(1);
    let sortie = args.next().expect("sortie");
    let mut flux = Flux { sortie: Vec::new() };
    let ecrans = ecrans();
    flux.sortie.push(ecrans.len() as f64);
    for (nom, e) in ecrans {
        flux.texte(nom);
        flux.ecran(e);
    }
    flux.texte(&css());
    let graine = env::var("GRAINE")
        .ok()
        .and_then(|v| v.parse::<u32>().ok())
        .unwrap_or(0x2f6e2b1);
    let mut rng = Random(graine);
    let pas: [Option<f64>; 9] = [
        None,
        Some(0.),
        Some(1.),
        Some(2.),
        Some(5.),
        Some(9.),
        Some(10.),
        Some(3.5),
        Some(-1.),
    ];
    for _ in 0..6000 {
        let n = 1 + entier(&mut rng, 8);
        let pts: Vec<[f64; 2]> = (0..n).map(|_| [coord(&mut rng), coord(&mut rng)]).collect();
        let r = lisser(&pts, pas[entier(&mut rng, 9)]);
        flux.points(&r);
    }
    for _ in 0..4000 {
        let p = [coord(&mut rng), coord(&mut rng)];
        let r = Repere {
            x: coord(&mut rng),
            y: coord(&mut rng),
            e: rng.unit() * 2.5 - 1.,
        };
        let res = porter(p, &r);
        flux.sortie.extend(res);
    }
    for _ in 0..2000 {
        let vue = Vue {
            x: coord(&mut rng),
            y: coord(&mut rng),
            width: rng.unit() * 3000. - 500.,
            height: rng.unit() * 2000. - 200.,
        };
        let res = reperer(&vue);
        flux.sortie.extend([res.e, res.x, res.y]);
    }
    for _ in 0..3000 {
        let c: Vec<[f64; 2]> = (0..4).map(|_| [coord(&mut rng), coord(&mut rng)]).collect();
        flux.sortie.push(pente(&c));
    }
    for _ in 0..3000 {
        let etat = generer_etat(&mut rng);
        flux.texte(&cle(etat.as_ref()));
    }
    let mut pool: Vec<String> = Vec::new();
    for (_, e) in ecrans {
        for c in &e.commandes {
            pool.push(c.choix.clone());
        }
    }
    pool.extend(["#inconnu", "label", ""].iter().map(|s| s.to_string()));
    for _ in 0..3000 {
        let element = generer_element(&mut rng, &pool);
        let etat = generer_etat(&mut rng);
        let corr: Option<&dyn Fn(&str) -> bool> = match &element {
            Element::Ensemble(v) => Some(&|s: &str| v.iter().any(|x| x == s)),
            _ => None,
        };
        let res = coins(etat.as_ref(), corr);
        flux.presence(res.is_some());
        if let Some(res) = res {
            flux.presence(res.lame.is_some());
            flux.points(&res.coins);
            if let Some(lame) = &res.lame {
                flux.texte(lame);
            } else {
                flux.sortie.extend([
                    if res.posee { 1. } else { 0. },
                    if res.allume { 1. } else { 0. },
                ]);
                flux.opt_nombres(res.rayons.as_deref());
            }
        }
    }
    for _ in 0..1000 {
        let element = generer_element(&mut rng, &pool);
        let corr: Option<&dyn Fn(&str) -> bool> = match &element {
            Element::Ensemble(v) => Some(&|s: &str| v.iter().any(|x| x == s)),
            _ => None,
        };
        flux.sortie.push(if deja_devant(corr) { 1. } else { 0. });
    }
    for (nom, e) in ecrans {
        let mut morceaux = nom.split('/');
        let ecran = morceaux.next().unwrap_or("");
        let etape = morceaux.next().unwrap_or("");
        let mut etat = Etat {
            ecran: Some(ecran.to_string()),
            etape: Champ::Absent,
            page_titre: Champ::Absent,
            page_pause: Champ::Absent,
            onglet_reglages: Champ::Absent,
        };
        match ecran {
            "preparation" => {
                etat.etape = etape
                    .parse::<f64>()
                    .map(Champ::Nombre)
                    .unwrap_or(Champ::Absent);
            }
            "titre" => etat.page_titre = Champ::Texte(etape.to_string()),
            "pause" => etat.page_pause = Champ::Texte(etape.to_string()),
            _ => etat.onglet_reglages = Champ::Texte(etape.to_string()),
        }
        for c in &e.commandes {
            let corr: &dyn Fn(&str) -> bool = &|s: &str| s == c.choix;
            let res = coins(Some(&etat), Some(corr));
            flux.presence(res.is_some());
            if let Some(res) = res {
                flux.presence(res.lame.is_some());
                flux.points(&res.coins);
                if let Some(lame) = &res.lame {
                    flux.texte(lame);
                } else {
                    flux.sortie.extend([
                        if res.posee { 1. } else { 0. },
                        if res.allume { 1. } else { 0. },
                    ]);
                    flux.opt_nombres(res.rayons.as_deref());
                }
            }
        }
    }
    let octets: Vec<u8> = flux
        .sortie
        .iter()
        .flat_map(|x| if x.is_nan() { f64::NAN } else { *x }.to_le_bytes())
        .collect();
    fs::write(sortie, octets).unwrap();
    println!("Rust : {} nombres écrits", flux.sortie.len());
}
