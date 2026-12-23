//! Banc de l'assemblage du décor : bâtit les mêmes cas que `controles/decor-noyau-ref.js` et écrit le même flux.
//!   decor node|systeme SORTIE CAS…
//! Les cas sont décrits dans `controles/decor-noyau-cas.mjs`.
use bitume::circuit::{CATALOGUE, Definition, Maths, Parcours, ReglagesSaut, fabriquer};
use bitume::decor::noyau::*;
use bitume::decor::{Marqueur, Masque, Nappe, Objet, ovale};
use bitume::export::vegetation::Richesse;
use std::cell::Cell;
use std::collections::HashMap;

/// Suite d'éléments étiquetés : genre, nombre, valeurs. Tout NaN prend la même forme.
#[derive(Default)]
struct Flot {
    octets: Vec<u8>,
    valeurs: usize,
    /// Numéro de chaque objet déjà écrit, dans l'ordre de première rencontre.
    rangs: HashMap<u32, usize>,
}
fn ou(v: Option<f64>) -> f64 {
    v.unwrap_or(f64::NAN)
}
fn oui(v: bool) -> f64 {
    f64::from(u8::from(v))
}
impl Flot {
    fn tete(&mut self, genre: u8, n: usize) {
        self.octets.push(genre);
        self.octets.extend((n as u32).to_le_bytes());
        self.valeurs += n;
    }
    fn num(&mut self, v: impl IntoIterator<Item = f64>) {
        let v: Vec<f64> = v.into_iter().collect();
        self.tete(b'D', v.len());
        for v in v {
            let v = if v.is_nan() { f64::NAN } else { v };
            self.octets.extend(v.to_le_bytes());
        }
    }
    fn n(&mut self, v: usize) {
        self.num([v as f64]);
    }
    fn texte(&mut self, t: &str) {
        self.tete(b'T', t.len());
        self.octets.extend(t.as_bytes());
    }
    fn f32(&mut self, v: &[f32]) {
        self.tete(b'F', v.len());
        self.octets.extend(v.iter().flat_map(|v| v.to_le_bytes()));
    }
    fn u32(&mut self, v: &[u32]) {
        self.tete(b'U', v.len());
        self.octets.extend(v.iter().flat_map(|v| v.to_le_bytes()));
    }
    fn u8(&mut self, v: &[u8]) {
        self.tete(b'O', v.len());
        self.octets.extend(v);
    }

    /// Pigments de saison de toutes les familles, dans tous les paysages.
    fn teintes(&mut self) {
        self.texte("teintes");
        let u = |i: u32| f64::from((i + 1).wrapping_mul(0x9e37_79b1)) / 4294967296.;
        let familles = [
            Famille::Sol,
            Famille::Pierre,
            Famille::Feuillage,
            Famille::Caduc,
            Famille::Persistant,
            Famille::Fleurs,
        ];
        let mut releve = Vec::new();
        for saison in ["printemps", "ete", "automne", "hiver"] {
            for theme in THEMES_SAISON
                .into_iter()
                .chain(["corail", "ovale", "inconnu"])
            {
                let profil = Profil::nouveau(Periode::lire(saison), theme);
                for (f, famille) in familles.into_iter().enumerate() {
                    for k in 0..24 {
                        let i = 7 * (k + 24 * f as u32);
                        let (x, z) = ((u(i) - 0.5) * 4000., (u(i + 1) - 0.5) * 4000.);
                        let habitat = Richesse {
                            herbe: u(i + 5),
                            fleurs: u(i + 6),
                            boisement: 0.,
                        };
                        let habitat = (k % 3 != 0).then_some(&habitat);
                        let base = [u(i + 2), u(i + 3), u(i + 4)];
                        releve.extend(profil.teinte(famille, base, x, z, habitat));
                    }
                }
            }
        }
        self.num(releve);
    }

    fn objet(&mut self, rang: u32, reserve: &[Objet]) {
        if let Some(&vu) = self.rangs.get(&rang) {
            return self.n(vu);
        }
        self.n(self.rangs.len());
        self.rangs.insert(rang, self.rangs.len());
        let o = &reserve[rang as usize];
        self.texte(&o.forme);
        let masque = match o.masque_herbier {
            None => 0.,
            Some(Masque::Objet) => 1.,
            Some(Masque::Cylindre) => 2.,
        };
        self.num(
            [&o.p[..], &o.s, &o.r, &[o.mat], &o.couleur]
                .concat()
                .into_iter()
                .chain([
                    ou(o.emission),
                    ou(o.detail),
                    ou(o.dehors.map(oui)),
                    ou(o.bois_arbre.map(oui)),
                    ou(o.hauteur_arbre),
                    oui(o.fondation),
                    masque,
                ]),
        );
        for t in [
            o.collision,
            o.surface,
            o.architecture,
            o.partie,
            o.lieu,
            o.lieu_cimes,
            o.ovale_forges,
            o.essence_alpine,
            o.espece_marseille,
            o.symbole_virage,
            o.symbole_saut,
            o.arbre.map(|a| a.essence),
            o.arbre.map(|a| a.partie),
            o.essence_baikal,
            o.arbre_ville,
        ] {
            self.texte(t.unwrap_or_default());
        }
        let e = o.emprise_stand;
        self.num([
            oui(e.is_some()),
            ou(e.map(|e| e.angle)),
            ou(e.map(|e| e.ymin)),
            ou(e.map(|e| e.ymax)),
        ]);
        self.num([oui(o.emprise_faune.is_some())]);
        if let Some(e) = o.emprise_faune {
            self.num([e.p, e.s, e.r].concat());
        }
        self.num([oui(o.mobile.is_some())]);
        if let Some(m) = o.mobile {
            self.texte(m.genre);
            self.num([m.masse]);
        }
        self.num([oui(o.repere.is_some())]);
        if let Some(v) = o.repere {
            self.texte(v.genre);
            self.num([v.virage, v.s, v.sens, v.metres, v.cote, v.sommet]);
        }
        self.num([oui(o.solide.is_some())]);
        if let Some(s) = &o.solide {
            self.texte(s.genre);
            self.n(s.groupe as usize);
            self.texte(s.surface.unwrap_or_default());
            self.num([oui(s.maillage.is_some())]);
            if let Some(m) = &s.maillage {
                self.num(m.sommets.iter().map(|&v| f64::from(v)));
                self.u32(&m.indices);
            }
        }
        let masque = o.triangles_masque.as_deref();
        self.num([masque.map_or(-1., |m| m.len() as f64)]);
        for t in masque.unwrap_or_default() {
            self.num(t.concat());
        }
    }
    fn objets(&mut self, rangs: &[u32], reserve: &[Objet]) {
        self.n(rangs.len());
        for &i in rangs {
            self.objet(i, reserve);
        }
    }
    fn nappe(&mut self, n: &Nappe) {
        self.texte("nappe");
        self.texte(n.genre);
        self.f32(&n.sommets);
        self.u32(&n.indices);
        let reste = [n.rayon, oui(n.teinte_lisse), oui(n.horizon)];
        self.num(n.centre.into_iter().chain(reste));
        self.u32(&n.herbe);
        self.u8(&n.surfaces);
        // Seuls les soutènements déclarent leurs cellules d'herbe : aucune.
        self.num([if n.genre == "soutenement" {
            0.
        } else {
            f64::NAN
        }]);
        self.n(n.soutenements.len());
        for p in &n.soutenements {
            self.num([p.debut, p.fin, p.cote]);
        }
        self.num([oui(n.coefficients_saison.is_some())]);
        if let Some(k) = &n.coefficients_saison {
            self.u8(k);
        }
    }
    fn lots(&mut self, lots: &[LotImage], reserve: &[Objet]) {
        self.n(lots.len());
        for l in lots {
            self.texte("lot");
            self.objets(&l.objets, reserve);
            self.objets(&l.loin, reserve);
            let mesure = l.arbres.is_some() || l.saison.is_some();
            let reference = REFERENCE_BASCULE.map(|v| if mesure { v } else { f64::NAN });
            let arbres = oui(l.arbres.is_some());
            self.num(l.centre.into_iter().chain([
                l.rayon,
                l.bascule,
                arbres,
                arbres,
                ou(l.arbres.map(|a| a.hauteur)),
                ou(l.arbres.map(|a| a.seuil)),
                reference[0],
                reference[1],
                oui(l.saison.is_some()),
            ]));
            self.texte(l.saison.map_or("", Periode::nom));
        }
    }
    fn atmosphere(&mut self, a: &Atmosphere) {
        let couleurs = [
            a.ciel_haut,
            a.ciel_bas,
            a.brume,
            a.direction_soleil,
            a.couleur_soleil,
            a.ambiance,
        ];
        self.num((couleurs.concat().into_iter()).chain([a.densite_brume, a.vent]));
        self.texte(a.biome);
        let zones = a.zones_exterieures.iter();
        self.num(zones.flat_map(|z| [z.x, z.z, z.w, z.d]));
    }
    fn theme(&mut self, t: &Theme) {
        self.atmosphere(&t.atmosphere);
        for c in [
            Some(t.herbe),
            Some(t.herbe_claire),
            Some(t.terre),
            t.roche,
            t.sable,
            t.neige,
        ] {
            self.num(c.unwrap_or([f64::NAN; 3]));
        }
        self.num([
            t.couvert,
            t.relief,
            t.echelle,
            t.densite,
            t.marge,
            ou(t.eau),
            t.asphalte,
            oui(t.matieres),
            oui(t.montagnes),
            oui(t.volcanique),
            oui(t.aride),
            oui(t.karstique),
            oui(t.baikal),
            oui(t.pacifique),
            oui(t.alizes),
        ]);
        self.texte(t.essence.unwrap_or_default());
    }
    fn tribune(&mut self, t: &ovale::Tribune) {
        self.num([
            t.s,
            t.x,
            t.y,
            t.z,
            t.a,
            t.cote,
            t.recul,
            t.longueur,
            f64::from(t.marches),
            t.profondeur,
            t.haut,
            t.toit[0],
            t.toit[1],
            t.toit[2],
            oui(t.couvert),
            ou(t.socle),
        ]);
    }
    fn obstacle(&mut self, o: &Obstacle) {
        let genre = match o.contour {
            Contour::Prisme { .. } => "prism",
            Contour::Cercle { .. } => "circle",
            Contour::Boite { .. } => "box",
        };
        self.texte(genre);
        self.texte(o.genre);
        const N: f64 = f64::NAN;
        match o.contour {
            Contour::Prisme { p, s, r } => {
                let cotes = f64::from(Obstacle::COTES_PRISME);
                self.num([p, s, r].concat().into_iter().chain([cotes]));
            }
            Contour::Cercle { x, z, bas, haut, r } => {
                self.num([x, z, bas, haut, r, N, N, N]);
            }
            Contour::Boite {
                x,
                z,
                bas,
                haut,
                angle,
                hx,
                hz,
            } => self.num([x, z, bas, haut, N, angle, hx, hz]),
        }
    }
    fn marqueurs(&mut self, marqueurs: Option<&[Marqueur]>) {
        self.num([marqueurs.map_or(-1., |m| m.len() as f64)]);
        for q in marqueurs.into_iter().flatten() {
            self.texte(&q.nom);
            self.texte(q.genre);
            self.num([q.p[0], q.p[1], q.p[2], q.rayon, q.hauteur]);
        }
    }

    fn decor(&mut self, c: &Parcours, d: &Decor) {
        let reserve = &d.objets;
        self.texte("atmosphère");
        self.atmosphere(&d.atmosphere);
        self.texte("thème");
        self.theme(&d.theme);
        self.texte("soleil");
        let s = d.soleil;
        self.num([1.]);
        self.num(
            [s.jour, s.soir]
                .concat()
                .into_iter()
                .chain([s.lieu.latitude, s.lieu.nord]),
        );
        self.texte("limites");
        for k in &d.limites {
            self.num(k.iter().copied());
        }
        self.texte("nappes");
        self.n(d.nappes.len());
        d.nappes.iter().for_each(|n| self.nappe(n));
        self.texte("sol");
        let locale = d.terrain.niveau_eau_local(0., 0.).is_some();
        let lagon = d.terrain.lagon.is_some();
        self.num([ou(d.terrain.niveau_eau), oui(locale), oui(lagon)]);
        let grille = d.terrain.grille();
        self.num([oui(grille.is_some())]);
        if let Some(g) = grille {
            self.num([g.x0, g.z0, g.nx as f64, g.nz as f64, g.pas, oui(g.alterne)]);
            self.f32(&g.hauteurs);
        }
        let releve: Vec<_> = (sondes(c).into_iter())
            .flat_map(|[x, z]| {
                let s = d.saison_a(x, z);
                let eau = ou(d.terrain.niveau_eau_local(x, z));
                [
                    d.terrain.sol(x, z),
                    eau,
                    f64::from(s.id as u8) * 10. + f64::from(rang_theme(s.theme)),
                ]
            })
            .collect();
        self.num(releve);
        self.texte("lots");
        self.lots(&d.lots, reserve);
        self.texte("lots herbier");
        self.lots(&d.lots_herbier, reserve);
        self.texte("mobiles");
        self.objets(&d.mobiles, reserve);
        self.texte("rails");
        self.n(d.rails.len());
        for r in &d.rails {
            self.objet(r.rail, reserve);
            self.num(r.haut.into_iter().chain([r.s, r.cote, r.longueur]));
        }
        self.texte("portique");
        let feux = &d.portique.feux;
        self.num(
            [d.portique.cap, feux.len() as f64]
                .into_iter()
                .chain(feux.concat()),
        );
        self.texte("obstacles");
        self.n(d.obstacles.len());
        d.obstacles.iter().for_each(|o| self.obstacle(o));
        self.texte("arbres");
        self.num([d.arbres.len() as f64].into_iter().chain(d.arbres.concat()));
        self.texte("enceinte");
        self.num([d.enceinte.debut, d.enceinte.fin]);
        self.texte("lampes");
        let lampes = d.lampes.as_deref();
        let nombre = lampes.map_or(-1., |l| l.len() as f64);
        self.num(
            [nombre]
                .into_iter()
                .chain(lampes.unwrap_or_default().concat()),
        );
        self.texte("feuilles");
        self.n(d.feuilles.len());
        for f in &d.feuilles {
            self.num([f.x, f.y, f.z, f.rayon, f.sol]);
        }
        self.texte("divers");
        self.num([d.tonte]);
        self.texte(["low", "medium", "high"][d.qualite as usize]);
        self.texte(d.saison.id.nom());
        self.texte(d.saison.theme);
        let s = &d.saison;
        let lumiere = [oui(s.neige), oui(s.feuilles), s.faune, s.soleil];
        self.num(lumiere.into_iter().chain(s.teinte_soleil));
        self.num([oui(d.gradins.is_some())]);
        if let Some(g) = &d.gradins {
            let nombre = g.tribunes.len() as f64;
            self.num([g.enceinte.debut, g.enceinte.fin, nombre]);
            g.tribunes.iter().for_each(|t| self.tribune(t));
            self.n(g.stands.len());
            for s in &g.stands {
                self.num([s.s, s.cote, s.longueur]);
            }
        }
        self.texte("architecture");
        self.num([oui(d.architecture.is_some())]);
        if let Some(a) = &d.architecture {
            self.architecture(a);
        }
        self.texte("lieux");
        self.marqueurs(d.lieux.as_deref());
        self.texte("baikal");
        self.num([oui(d.baikal.is_some())]);
        if let Some(b) = &d.baikal {
            self.n(b.maisons.len());
            for (nom, p) in &b.lieux {
                self.texte(nom);
                self.num(*p);
            }
        }
        self.axe(c);
    }
    /// Index de l'axe : hauteur pondérée, plus proche échantillon, puis recherches bornées à leur rayon.
    fn axe(&mut self, c: &Parcours) {
        self.texte("axe");
        let index = Index::nouveau(c);
        let rang = |i: Option<usize>| i.map_or(-1., |i| i as f64);
        let releve: Vec<_> = (sondes(c).into_iter())
            .flat_map(|[x, z]| {
                let s = index.sonder(x, z, 120.);
                let q = index.interroger(x, z, 45.);
                let (a, b) = (index.dans_rayon(x, z, 70.), index.dans_rayon(x, z, 9.3));
                // Un rayon égal à la distance trouvée, puis à peine plus court.
                let juste = index.dans_rayon(x, z, s.d);
                let court = index.dans_rayon(x, z, s.d - 4e-8);
                [s.d, s.y, q.d, a.d, b.d, juste.d, court.d]
                    .into_iter()
                    .chain([s.i, q.i, a.i, b.i, juste.i, court.i].map(rang))
            })
            .collect();
        self.num(releve);
    }
    fn architecture(&mut self, a: &Architecture) {
        self.n(a.maisons.len());
        for q in &a.maisons {
            let s = q.site;
            let enduit = q.enduit.unwrap_or([f64::NAN; 3]);
            self.num(
                [s.x, s.z, s.sol, s.a, q.l, q.w, q.h]
                    .into_iter()
                    .chain(enduit)
                    .chain([
                        f64::from(s.graine),
                        oui(q.cabane),
                        oui(q.baikal.is_some()),
                        ou(q.bas),
                        ou(q.baikal.map(|v| v as f64)),
                    ]),
            );
            self.texte(q.theme);
        }
        self.n(a.stands.len());
        for (q, s) in &a.stands {
            let t = q.site;
            self.num([
                t.x,
                t.z,
                t.sol,
                t.a,
                q.demi_route,
                q.longueur,
                f64::from(t.graine),
                *s,
            ]);
        }
    }
    /// Une vue qui parcourt le tour, deux vues qui sautent, puis deux vues immobiles jusqu'à vider la file.
    /// L'horloge avance à chaque lot préparé.
    fn flux(&mut self, c: &Parcours, lots: &[LotImage], flux: &mut Flux) {
        self.texte("flux");
        let horloge = Cell::new(0.);
        let mut appels = Vec::new();
        let vue = |s: f64| {
            let e = c.echantillon(s);
            [e.x, e.y + 2., e.z]
        };
        for k in 0..400 {
            let s = f64::from(k);
            let vues = if k < 100 {
                vec![vue(s * 9.)]
            } else if k < 160 {
                vec![vue(s * 53.), vue(s * 131. + 400.)]
            } else {
                vec![vue(137.), vue(c.longueur / 2.)]
            };
            if k == 130 {
                flux.reinitialiser();
            }
            let dt = if k % 5 != 0 { 1. / 60. } else { 1. / 30. };
            flux.approcher(
                lots,
                &vues,
                dt,
                || horloge.get(),
                |i, loin| {
                    appels.extend([i as f64, oui(loin)]);
                    horloge.set(horloge.get() + if i % 7 == 0 { 0.9 } else { 0.12 });
                    i % 3 != 0
                },
            );
            appels.push(-1.);
        }
        self.num(appels);
    }
    fn herbier(&mut self, c: &Parcours, d: &Decor, h: &Herbier) {
        self.texte("herbier");
        self.texte(&h.empreinte);
        self.num([
            h.triangles.len() as f64,
            h.aire_brute,
            h.aire,
            h.aire_accotements,
            h.aire_terrain,
            h.sources as f64,
            h.masques as f64,
        ]);
        let sources: Vec<_> = h.triangles.iter().map(|t| t.source).collect();
        self.u32(&sources);
        let genre = |g: &str| match g {
            "accotement" => 1.,
            "terrain" => 2.,
            _ => 3.,
        };
        self.num(h.triangles.iter().flat_map(|t| {
            let p = t.plan;
            [
                &t.points.concat()[..],
                &p.normale,
                &t.couleur,
                &[genre(t.genre), t.aire, p.dx, p.dz, p.h, p.longueur],
                &t.boite,
            ]
            .concat()
        }));
        let releve: Vec<_> = (sondes(c).into_iter())
            .flat_map(|[x, z]| match d.surface_herbe(h, x, z) {
                Some(s) => [
                    &[s.y][..],
                    &s.normale,
                    &s.couleur,
                    &[genre(s.genre), s.rayon_pied],
                ]
                .concat(),
                None => vec![-1.],
            })
            .collect();
        self.texte("surface");
        self.num(releve);
    }
    /// Réglage des bascules, puis lots d'un second moteur.
    fn copies(&mut self, m: Maths, d: &mut Decor) {
        self.texte("bascule");
        let nombre = basculer_arbres(m, &mut d.lots, 55.);
        self.n(nombre);
        self.lots(&d.lots, &d.objets);
        for (arbres_lointains, glaces) in [(false, false), (true, false), (true, true)] {
            let copie = lots_second_moteur(&d.lots, arbres_lointains, glaces);
            self.texte("second moteur");
            self.n(copie.len());
            for l in &copie {
                self.objets(&l.objets, &d.objets);
                self.objets(&l.loin, &d.objets);
                self.num(l.centre.into_iter().chain([l.rayon, l.bascule]));
            }
        }
    }
}
const THEMES_SAISON: [&str; 8] = [
    "foret",
    "cote",
    "montagne",
    "islande",
    "desert",
    "asie",
    "pacifique",
    "baikal",
];
fn rang_theme(theme: &str) -> u8 {
    THEMES_SAISON
        .iter()
        .position(|&t| t == theme)
        .expect("saison connue") as u8
}
/// Points réguliers sur tout le terrain, puis aux abords de l'axe.
fn sondes(c: &Parcours) -> Vec<[f64; 2]> {
    let bornes = |v: &[f64]| {
        let bas = v.iter().copied().fold(f64::INFINITY, f64::min);
        let haut = v.iter().copied().fold(f64::NEG_INFINITY, f64::max);
        [bas - 1300., haut + 1300.]
    };
    let ([x0, x1], [z0, z1]) = (bornes(&c.x), bornes(&c.z));
    let mut points = Vec::new();
    for j in 0..60 {
        for i in 0..60 {
            points.push([
                x0 + (x1 - x0) * (f64::from(i) + 0.37) / 60.,
                z0 + (z1 - z0) * (f64::from(j) + 0.61) / 60.,
            ]);
        }
    }
    for i in (0..c.n).step_by(7) {
        for e in [-41.3, -13.7, 8.9, 23.1, 77.7] {
            let (si, co) = (c.maths.sin(c.cap[i]), c.maths.cos(c.cap[i]));
            points.push([c.x[i] - si * e, c.z[i] + co * e]);
        }
    }
    points
}

/// Circuit du catalogue, ou `graine:THÈME:GRAINE:LONGUEUR[:SAUTS]`.
fn circuit(nom: &str, m: Maths, limites: Option<&str>, stands: Option<&str>) -> Parcours {
    let mut c = if let Some(libre) = nom.strip_prefix("graine:") {
        let k: Vec<_> = libre.split(':').collect();
        let nombre = k.get(3).map_or(0, |s| s.parse().expect("sauts"));
        let def = Definition {
            id: "essai",
            nom: "essai",
            theme: k[0].to_owned().leak(),
            graine: k[1].parse().expect("graine"),
            longueur: Some(k[2].parse().expect("longueur")),
            partition: None,
            sauts: (nombre > 0).then_some(ReglagesSaut {
                nombre,
                ..ReglagesSaut::JEU
            }),
            troncons: &[],
        };
        fabriquer(&def, m)
    } else {
        let def = CATALOGUE.iter().find(|d| d.id == nom);
        fabriquer(def.expect("circuit du catalogue"), m)
    }
    .expect("circuit");
    if !c.ouvert && limites.is_none() {
        limiter(&mut c);
    }
    // Stands passés de l'autre côté (G ou D), ce qu'aucun tracé du jeu ne fait : la voie se prépare de nouveau de ce côté.
    if let (Some(cote), Some(v)) = (stands, &mut c.stands) {
        (v.cote, v.d_box) = (if cote == "G" { -1. } else { 1. }, f64::NAN);
        c.preparer_stands();
    }
    // Circuit sans limites, comme un tracé venu d'ailleurs : le décor calcule alors les siennes.
    if limites == Some("2") {
        (c.limite_g, c.limite_d) = (Vec::new().into(), Vec::new().into());
    }
    if c.stands.is_some() {
        c.preparer_stands();
    }
    c
}
fn options(regles: &HashMap<&str, &str>) -> Options {
    let oui = |cle: &str, defaut: bool| regles.get(cle).map_or(defaut, |&v| v == "1");
    let nombre = |cle: &str| regles.get(cle).map(|v| v.parse::<f64>().expect("nombre"));
    let palier = |v: &str| match v {
        "low" => Some(Qualite::Basse),
        "medium" => Some(Qualite::Moyenne),
        "high" | "ultra" => Some(Qualite::Haute),
        _ => None,
    };
    Options {
        // « ultra » n'est un palier que pour les arbres.
        qualite: (regles.get("qualite").filter(|&&q| q != "ultra"))
            .and_then(|q| palier(q))
            .unwrap_or_default(),
        // Sans palier d'arbres reconnu, l'original lit le palier du décor tel qu'il est écrit : « ultra » y vaut « high ».
        qualite_arbres: (regles.get("vegetationQualite"))
            .filter(|q| ["low", "medium", "high", "ultra"].contains(q))
            .or(regles.get("qualite"))
            .and_then(|q| palier(q)),
        organique: oui("organique", false),
        matieres: oui("matieres", true),
        sols_proceduraux: oui("solsProceduraux", false),
        pierres_procedurales: oui("pierresProcedurales", false),
        vegetation: oui("vegetation", false),
        decor_cinema: oui("decorCinema", false),
        neige_volume: oui("neigeVolume", false),
        progressif: oui("decorProgressif", false),
        batiments: oui("batiments", true),
        reperes_virages: oui("reperesVirages", true),
        public: oui("public", false),
        saison: regles.get("saison").map(|s| Periode::lire(s)),
        soleil: regles.get("soleil").map(|s| {
            let v: Vec<f64> = s.split(',').map(|v| v.parse().expect("soleil")).collect();
            [v[0], v[1], v[2]]
        }),
        horizon: regles.get("horizon").map(|h| match *h {
            "etendu" => Horizon::Etendu,
            "couloir" => Horizon::Couloir,
            _ => Horizon::Complet,
        }),
        arbres: nombre("arbres"),
        echelle_bascule: nombre("echelleBascule").unwrap_or(1.),
        arbres_releves: oui("releve", false),
    }
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let [mode, sortie, cas @ ..] = &args[..] else {
        panic!("decor node|systeme SORTIE CAS…");
    };
    let m = match mode.as_str() {
        "node" => Maths::V8,
        "systeme" => Maths::Systeme,
        _ => panic!("moteur inconnu"),
    };
    let ressources = Ressources::charger(m);
    let mut circuits: HashMap<&str, &'static Parcours> = HashMap::new();
    let mut herbiers: HashMap<&str, Herbiers> = HashMap::new();
    let mut f = Flot::default();
    f.teintes();
    for cas in cas {
        let mut mots = cas.split(' ');
        let nom = mots.next().expect("circuit");
        let regles: HashMap<_, _> = mots
            .map(|r| r.split_once('=').expect("clé=valeur"))
            .collect();
        if !regles.contains_key("garder") {
            let limites = regles.get("sansLimites").copied();
            let stands = regles.get("stands").copied();
            circuits.insert(nom, Box::leak(Box::new(circuit(nom, m, limites, stands))));
            herbiers.remove(nom);
        }
        let c = circuits[nom];
        f.rangs.clear();
        f.texte(&format!("cas {cas}"));
        let options = options(&regles);
        let mut d = construire(c, &ressources, &options);
        f.decor(c, &d);
        if let Some(mut flux) = d.flux.take() {
            f.flux(c, &d.lots, &mut flux);
        }
        if regles.contains_key("herbier") {
            let h = d.herbier(herbiers.entry(nom).or_default());
            f.herbier(c, &d, &h);
        }
        if regles.contains_key("lots") {
            f.copies(m, &mut d);
        }
    }
    println!("{} valeurs", f.valeurs);
    std::fs::write(sortie, f.octets).expect("sortie");
}
