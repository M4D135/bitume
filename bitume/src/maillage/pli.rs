//! Pliage : retrait des sommets un à un, sous le contrôle de témoins.
//!
//! L'écart est mesuré, pas estimé. Un témoin garde ce que montrait le modèle
//! d'origine à un endroit : place, normale, teinte, matière. Il reste attaché au
//! triangle qui le représente et il est remesuré à chaque retrait voisin. Un
//! retrait n'a lieu que si tous les témoins touchés s'y retrouvent.
use super::calcul::*;
use super::pieces::{Couches, Pieces, Table, numeroter, table};
use super::tas::Tas;
use super::{Etage, Sommet};
use std::collections::hash_map::Entry;

type Triple = [u32; 3];

/// Triangles gardés à un étage : rang d'origine et sommets.
#[derive(Default)]
pub(super) struct Pli {
    pub gardes: Vec<(u32, Triple)>,
    pub ecart: f32,
    pub disparue: f32,
}

/// Allège les triangles `sujets`, un étage après l'autre, chacun partant du
/// précédent. `semis` : espacement des témoins le long des arêtes.
pub(super) fn plier(
    sommets: &[Sommet],
    indices: &[u32],
    modele: &Pieces,
    couches: Option<&Couches>,
    sujets: &[u32],
    etages: &[Etage],
    semis: f32,
) -> Vec<Pli> {
    let mut f = Feuille::new(sommets, indices, modele, couches, sujets);
    f.semer(semis);
    etages
        .iter()
        .map(|e| {
            f.permis = e.erreur;
            f.cosinus = e.normale;
            f.jeter_les_miettes();
            f.descendre();
            Pli {
                gardes: (0..sujets.len())
                    .filter(|&t| f.vif[t])
                    .map(|t| (sujets[t], f.tri[t]))
                    .collect(),
                ecart: f.atteint,
                disparue: f.disparue,
            }
        })
        .collect()
}

struct Temoin {
    p: P,
    n: P,
    rgb: [f32; 3],
    matiere: f32,
    /// Écart que lui laisse la couche voisine.
    marge: f32,
    abri: f32,
}
struct Piece {
    debut: f64,
    reste: f64,
    bas: P,
    haut: P,
    diagonale: f32,
}

struct Feuille<'a> {
    sommets: &'a [Sommet],
    modele: &'a Pieces,
    couches: Option<&'a Couches>,
    sujets: &'a [u32],
    pos: Vec<P>,
    /// Sommets et nœuds de chaque triangle.
    tri: Vec<Triple>,
    nd: Vec<Triple>,
    vif: Vec<bool>,
    /// Nœud -> triangles vifs.
    anneau: Vec<Vec<u32>>,
    pieces: Vec<Piece>,
    piece: Vec<u32>,
    temoins: Vec<Temoin>,
    /// Triangle -> témoins.
    attaches: Vec<Vec<u32>>,
    marges: Table<u32, f32>,
    permis: f32,
    cosinus: f32,
    atteint: f32,
    disparue: f32,
    version: Vec<u32>,
    marque: Vec<u32>,
    tampon: u32,
    /// Écart déjà pris par une lisière repliée.
    rives: Table<u64, f32>,
    file: Tas,
    // Dernier pli essayé : sommet de u -> sommet de v, triangles repliés,
    // triangles qui restent ou disparaissent.
    carte: Vec<(u32, u32)>,
    neufs: Vec<Triple>,
    neufs_nd: Vec<Triple>,
    restes: Vec<u32>,
    morts: Vec<u32>,
    // Alentours du dernier nœud examiné.
    voisins: Vec<u32>,
    lisiere: Vec<u32>,
    propres: Vec<u32>,
    faces: Vec<P>,
}

fn arete(a: u32, b: u32) -> u64 {
    u64::from(a.min(b)) << 32 | u64::from(a.max(b))
}
fn ajouter(v: &mut Vec<u32>, n: u32) {
    if !v.contains(&n) {
        v.push(n);
    }
}
fn retirer(v: &mut Vec<u32>, n: u32) {
    if let Some(i) = v.iter().position(|&x| x == n) {
        v.remove(i);
    }
}
fn places(pos: &[P], n: Triple) -> [P; 3] {
    n.map(|i| pos[i as usize])
}
fn normale_de_face([a, b, c]: [P; 3]) -> P {
    vectoriel(b - a, c - a)
}
fn aire(pos: &[P], n: Triple) -> f64 {
    0.5 * f64::from(longueur(normale_de_face(places(pos, n))))
}

impl<'a> Feuille<'a> {
    fn new(
        sommets: &'a [Sommet],
        indices: &[u32],
        modele: &'a Pieces,
        couches: Option<&'a Couches>,
        sujets: &'a [u32],
    ) -> Self {
        let mut pos = Vec::new();
        let mut local = table(sujets.len());
        let tri: Vec<Triple> = sujets
            .iter()
            .map(|&t| std::array::from_fn(|k| indices[3 * t as usize + k]))
            .collect();
        let nd: Vec<Triple> = tri
            .iter()
            .map(|t| {
                t.map(|s| {
                    let g = modele.noeud[s as usize];
                    numeroter(&mut local, g, || pos.push(modele.pos[g as usize]))
                })
            })
            .collect();
        let mut anneau = vec![Vec::new(); pos.len()];
        for (t, n) in nd.iter().enumerate() {
            for &n in n {
                anneau[n as usize].push(t as u32);
            }
        }
        let mut pieces: Vec<Piece> = Vec::new();
        let mut rang = table(0);
        let piece = sujets
            .iter()
            .zip(&nd)
            .map(|(&t, &n)| {
                let r = numeroter(&mut rang, modele.piece[t as usize], || {
                    pieces.push(Piece {
                        debut: 0.,
                        reste: 0.,
                        bas: p(1e9, 1e9, 1e9),
                        haut: p(-1e9, -1e9, -1e9),
                        diagonale: 0.,
                    });
                });
                let q = &mut pieces[r as usize];
                q.debut += aire(&pos, n);
                for v in places(&pos, n) {
                    q.bas = p(min(q.bas.x, v.x), min(q.bas.y, v.y), min(q.bas.z, v.z));
                    q.haut = p(max(q.haut.x, v.x), max(q.haut.y, v.y), max(q.haut.z, v.z));
                }
                r
            })
            .collect();
        for q in &mut pieces {
            q.reste = q.debut;
            q.diagonale = longueur(q.haut - q.bas);
        }
        Self {
            sommets,
            modele,
            couches,
            sujets,
            vif: vec![true; tri.len()],
            attaches: vec![Vec::new(); tri.len()],
            version: vec![0; pos.len()],
            marque: vec![0; pos.len()],
            pos,
            tri,
            nd,
            anneau,
            pieces,
            piece,
            temoins: Vec::new(),
            marges: table(0),
            permis: 0.,
            cosinus: 1.,
            atteint: 0.,
            disparue: 0.,
            tampon: 0,
            rives: table(0),
            file: Tas::default(),
            carte: Vec::new(),
            neufs: Vec::new(),
            neufs_nd: Vec::new(),
            restes: Vec::new(),
            morts: Vec::new(),
            voisins: Vec::new(),
            lisiere: Vec::new(),
            propres: Vec::new(),
            faces: Vec::new(),
        }
    }
    fn sommet(&self, s: u32) -> &'a Sommet {
        &self.sommets[s as usize]
    }
    fn place(&self, n: u32) -> P {
        self.pos[n as usize]
    }

    /// Écart permis à un témoin du triangle `t` par la couche voisine.
    fn marger(&self, p: P, n: P, t: usize) -> f32 {
        let Some(couches) = self.couches else {
            return 1e9;
        };
        // Le nuanceur lit le relief au millimètre : bombé des feux stop, de 1 à
        // 11 mm, et retrait de l'épaule des pneus, à partir de 2 mm. Un pneu aux
        // cordes plus creuses s'éclairerait par taches tournantes.
        let s = self.sommet(self.tri[t][0]);
        let lu = if entier(s.groupe) == 7 {
            1e-5
        } else if s.matiere == 7.25 && (1. ..5.).contains(&s.groupe) {
            0.0015
        } else {
            1e9
        };
        let piece = self.modele.piece[self.sujets[t] as usize];
        min(lu, max(1e-5, 0.45 * couches.jeu(p, n, piece)))
    }
    /// Les sommets deviennent témoins en partant. Les arêtes et le centre de
    /// chaque triangle en portent d'avance : deux nappes qui partagent leurs
    /// sommets peuvent s'écarter au milieu d'un panneau vrillé.
    fn semer(&mut self, semis: f32) {
        if self.couches.is_some() {
            let mut marges = table(2 * self.tri.len());
            for (t, (tri, nd)) in self.tri.iter().zip(&self.nd).enumerate() {
                for (&s, &n) in tri.iter().zip(nd) {
                    if let Entry::Vacant(e) = marges.entry(s) {
                        e.insert(self.marger(self.place(n), self.sommet(s).normale(), t));
                    }
                }
            }
            self.marges = marges;
        }
        for t in 0..self.tri.len() {
            let (tri, nd) = (self.tri[t], self.nd[t]);
            for k in 0..3 {
                let l = (k + 1) % 3;
                // Une arête partagée n'est semée que d'un côté.
                if tri[k] > tri[l]
                    && self.anneau[nd[k] as usize].iter().any(|&q| {
                        let q = self.tri[q as usize];
                        (0..3).any(|i| q[i] == tri[l] && q[(i + 1) % 3] == tri[k])
                    })
                {
                    continue;
                }
                let long = longueur(self.place(nd[l]) - self.place(nd[k]));
                let m = entier(long / semis).min(16);
                for i in 1..=m {
                    let mut w = [0.; 3];
                    w[l] = i as f32 / (m + 1) as f32;
                    w[k] = 1. - w[l];
                    self.poser_temoin(t, &w);
                }
            }
            self.poser_temoin(t, &[1. / 3.; 3]);
        }
    }
    fn poser_temoin(&mut self, t: usize, w: &[f32; 3]) {
        let [a, b, c] = self.tri[t].map(|s| self.sommet(s));
        let [pa, pb, pc] = places(&self.pos, self.nd[t]);
        let p = melange(pa, pb, pc, w);
        let n = melange(a.normale(), b.normale(), c.normale(), w);
        self.attaches[t].push(self.temoins.len() as u32);
        self.temoins.push(Temoin {
            p,
            n,
            rgb: [
                dose(a.r, b.r, c.r, w),
                dose(a.g, b.g, c.g, w),
                dose(a.b, b.b, c.b, w),
            ],
            matiere: a.matiere,
            marge: self.marger(p, n, t),
            abri: dose(a.abri(), b.abri(), c.abri(), w),
        });
    }
    /// Témoin que devient le sommet `s` quand le nœud `u` s'en va.
    fn temoigner(&self, s: u32, u: u32) -> Temoin {
        let v = self.sommet(s);
        Temoin {
            p: self.place(u),
            n: v.normale(),
            rgb: [v.r, v.g, v.b],
            matiere: v.matiere,
            marge: self.marges.get(&s).copied().unwrap_or(1e9),
            abri: v.abri(),
        }
    }

    /// Voisins de `u`, et parmi eux ceux que joint une lisière : une arête où un
    /// triangle n'a pas de suite du même côté, bord d'une tôle ou d'un trou, que
    /// la tôle ait une face ou deux. Une lisière ne se plie que sur elle-même,
    /// sinon un trou pourrait se reboucher sans qu'aucun témoin ne le voie.
    fn entourer(&mut self, u: u32) {
        self.lisiere.clear();
        self.voisins.clear();
        self.faces.clear();
        let anneau = &self.anneau[u as usize];
        for &t in anneau {
            let nd = self.nd[t as usize];
            let f = normale_de_face(places(&self.pos, nd));
            let l = longueur(f);
            self.faces.push(if l > 1e-12 {
                f * (1. / l)
            } else {
                P::default()
            });
            for n in nd.into_iter().filter(|&n| n != u) {
                ajouter(&mut self.voisins, n);
            }
        }
        let faces = &self.faces;
        for &n in &self.voisins {
            let porteuses =
                || (0..faces.len()).filter(|&i| self.nd[anneau[i] as usize].contains(&n));
            let seule =
                porteuses().any(|i| !porteuses().any(|j| j != i && prod(faces[i], faces[j]) >= 0.));
            if seule {
                self.lisiere.push(n);
            }
        }
    }
    /// Autre bout de la lisière qui passe par le nœud entouré.
    fn autre_bout(&self, v: u32) -> u32 {
        self.lisiere[usize::from(self.lisiere[0] == v)]
    }
    /// Sommets du nœud `u`.
    fn relever(&mut self, u: u32) {
        self.propres.clear();
        for &t in &self.anneau[u as usize] {
            for (&s, &n) in self.tri[t as usize].iter().zip(&self.nd[t as usize]) {
                if n == u {
                    ajouter(&mut self.propres, s);
                }
            }
        }
    }

    /// Replie `u` sur `v`. Faux si la couture, la topologie ou l'orientation
    /// d'un triangle l'interdit.
    fn replier(&mut self, u: u32, v: u32) -> bool {
        self.carte.clear();
        self.neufs.clear();
        self.neufs_nd.clear();
        self.restes.clear();
        self.morts.clear();
        self.tampon = self.tampon.wrapping_add(2);
        let sommets = self.sommets;
        let sommet = |s: u32| &sommets[s as usize];
        for &t in &self.anneau[u as usize] {
            let (tri, nd) = (self.tri[t as usize], self.nd[t as usize]);
            let coin = |n| nd.iter().position(|&x| x == n);
            let (Some(iu), Some(iv)) = (coin(u), coin(v)) else {
                self.restes.push(t);
                continue;
            };
            self.morts.push(t);
            self.marque[nd[3 - iu - iv] as usize] = self.tampon;
            let (a, b) = (tri[iu], tri[iv]);
            if !sommet(a).pareil(sommet(b)) {
                return false;
            }
            match self.carte.iter().find(|c| c.0 == a) {
                Some(c) if c.1 != b => return false,
                Some(_) => {}
                None => self.carte.push((a, b)),
            }
        }
        if self.morts.is_empty() || self.restes.is_empty() {
            return false;
        }
        // Un voisin commun hors des triangles qui disparaissent : pli interdit.
        let interdit = self.tampon.wrapping_add(1);
        for &t in &self.anneau[v as usize] {
            for n in self.nd[t as usize] {
                let marque = &mut self.marque[n as usize];
                if n != u && n != v && *marque != self.tampon {
                    *marque = interdit;
                }
            }
        }
        for &t in &self.restes {
            for n in self.nd[t as usize] {
                if n != u && self.marque[n as usize] == interdit {
                    return false;
                }
            }
        }
        for &t in &self.restes {
            let (mut q, mut m) = (self.tri[t as usize], self.nd[t as usize]);
            let Some(iu) = m.iter().position(|&n| n == u) else {
                return false;
            };
            let vers = self.carte.iter().find(|c| c.0 == q[iu]).or_else(|| {
                let s = sommet(q[iu]);
                self.carte.iter().find(|c| {
                    let x = sommet(c.0);
                    x.pareil(s) && prod(x.normale(), s.normale()) > 0.9995
                })
            });
            let Some(&(_, vers)) = vers else {
                return false;
            };
            let avant = normale_de_face(places(&self.pos, m));
            q[iu] = vers;
            m[iu] = v;
            let apres = normale_de_face(places(&self.pos, m));
            let (la, lb) = (longueur(avant), longueur(apres));
            let ecrase = lb.is_nan() || lb <= 1e-10;
            if ecrase || (la > 1e-10 && prod(avant, apres) < 0.5 * la * lb) {
                return false;
            }
            self.neufs.push(q);
            self.neufs_nd.push(m);
        }
        true
    }
    /// Distance d'un témoin au triangle replié qui le représente, et son rang.
    /// Rien si aucun ne convient.
    fn mesurer(&self, v: &Temoin) -> Option<(f32, u32)> {
        let mut mieux = 1e9;
        let mut rang = None;
        let ln = longueur(v.n);
        let seuil = if brillante(v.matiere) {
            0.75 + 0.25 * self.cosinus
        } else {
            self.cosinus
        };
        for (k, (&q, &m)) in self.neufs.iter().zip(&self.neufs_nd).enumerate() {
            let [a, b, c] = q.map(|s| self.sommet(s));
            if a.matiere != v.matiere {
                continue;
            }
            let [pa, pb, pc] = places(&self.pos, m);
            let w = proche(v.p, pa, pb, pc);
            let e = v.p - melange(pa, pb, pc, &w);
            let d = prod(e, e);
            if d >= mieux {
                continue;
            }
            let r = melange(a.normale(), b.normale(), c.normale(), &w);
            let l = longueur(r);
            if l.is_nan() || l <= 1e-6 || prod(r, v.n) < seuil * l * ln {
                continue;
            }
            let teinte = [
                dose(a.r, b.r, c.r, &w),
                dose(a.g, b.g, c.g, &w),
                dose(a.b, b.b, c.b, &w),
            ];
            if teinte
                .iter()
                .zip(&v.rgb)
                .any(|(x, y)| (x - y).abs() > 0.004)
            {
                continue;
            }
            // Un douzième de la lumière du ciel ne se voit pas d'un étage à
            // l'autre. Au loin la tolérance suit l'écart permis.
            let abri = dose(a.abri(), b.abri(), c.abri(), &w);
            if (abri - v.abri).abs() > 0.08 + 10. * self.permis {
                continue;
            }
            mieux = d;
            rang = Some(k as u32);
        }
        let mieux = mieux.sqrt();
        if mieux > min(self.permis, v.marge) {
            return None;
        }
        rang.map(|k| (mieux, k))
    }

    /// Range dans la file les plis possibles du nœud `u`.
    fn evaluer(&mut self, u: u32) {
        let version = &mut self.version[u as usize];
        *version = version.wrapping_add(1);
        let version = *version;
        if self.anneau[u as usize].is_empty() {
            return;
        }
        self.entourer(u);
        if !self.lisiere.is_empty() && self.lisiere.len() != 2 {
            return;
        }
        let au_bord = !self.lisiere.is_empty();
        self.relever(u);
        let candidats = if au_bord {
            &self.lisiere
        } else {
            &self.voisins
        }
        .clone();
        for v in candidats {
            let mut d = 0.;
            if au_bord {
                let autre = self.autre_bout(v);
                d = distance_segment(self.place(u), self.place(v), self.place(autre));
                if d > self.permis {
                    continue;
                }
            }
            if !self.replier(u, v) {
                continue;
            }
            let pire = self.propres.iter().try_fold(d, |d, &s| {
                let (e, _) = self.mesurer(&self.temoigner(s, u))?;
                Some(max(d, e))
            });
            // À écart égal, replier sur le plus proche : triangles moins étirés.
            if let Some(d) = pire {
                let cout = d + longueur(self.place(u) - self.place(v)) * 1e-3;
                self.file.poser((cout, u, v, version));
            }
        }
    }
    /// Une pièce plus petite que la moitié de l'écart permis disparaît.
    fn jeter_les_miettes(&mut self) {
        for t in 0..self.tri.len() {
            let diagonale = self.pieces[self.piece[t] as usize].diagonale;
            if self.vif[t] && diagonale < 0.5 * self.permis {
                self.disparue = max(self.disparue, diagonale);
                self.vif[t] = false;
                self.attaches[t].clear();
                for n in self.nd[t] {
                    retirer(&mut self.anneau[n as usize], t as u32);
                }
            }
        }
    }
    /// Plie tant qu'un sommet peut partir, du moindre coût au plus grand.
    fn descendre(&mut self) {
        for u in 0..self.pos.len() as u32 {
            self.evaluer(u);
        }
        let mut touches = Vec::new();
        let mut concernes = Vec::new();
        let mut rangs = Vec::new();
        while let Some((_, u, v, version)) = self.file.tirer() {
            if version != self.version[u as usize] || !self.replier(u, v) {
                continue;
            }
            // Une pièce garde neuf dixièmes de sa surface : un tube reste au
            // moins un prisme, une tôle ne se réduit pas à une arête.
            let piece = self.piece[self.restes[0] as usize] as usize;
            let mut delta = 0.;
            for &t in self.morts.iter().chain(&self.restes) {
                delta -= aire(&self.pos, self.nd[t as usize]);
            }
            for &q in &self.neufs_nd {
                delta += aire(&self.pos, q);
            }
            if self.pieces[piece].reste + delta < 0.9 * self.pieces[piece].debut {
                continue;
            }
            self.entourer(u);
            let mut pris = 0.;
            let autre = (!self.lisiere.is_empty()).then(|| self.autre_bout(v));
            if let Some(autre) = autre {
                let deja = |n| self.rives.get(&arete(u, n)).copied().unwrap_or(0.);
                pris = distance_segment(self.place(u), self.place(v), self.place(autre))
                    + max(deja(v), deja(autre));
                if pris > self.permis {
                    continue;
                }
            }
            // Mesure complète : les sommets de u et tous les témoins alentour.
            self.relever(u);
            let debut = self.temoins.len();
            concernes.clear();
            rangs.clear();
            for &s in &self.propres {
                concernes.push(self.temoins.len() as u32);
                self.temoins.push(self.temoigner(s, u));
            }
            for &t in self.morts.iter().chain(&self.restes) {
                concernes.extend_from_slice(&self.attaches[t as usize]);
            }
            let pire = concernes.iter().try_fold(pris, |pire, &c| {
                let (d, k) = self.mesurer(&self.temoins[c as usize])?;
                rangs.push(k);
                Some(max(pire, d))
            });
            let Some(pire) = pire else {
                self.temoins.truncate(debut);
                continue;
            };
            self.atteint = max(self.atteint, pire);
            self.pieces[piece].reste += delta;
            if let Some(autre) = autre {
                self.rives.remove(&arete(u, v));
                self.rives.remove(&arete(u, autre));
                self.rives.insert(arete(v, autre), pris);
            }
            touches.clear();
            for &t in &self.morts {
                self.vif[t as usize] = false;
                self.attaches[t as usize].clear();
                for n in self.nd[t as usize].into_iter().filter(|&n| n != u) {
                    retirer(&mut self.anneau[n as usize], t);
                    ajouter(&mut touches, n);
                }
            }
            for (k, &t) in self.restes.iter().enumerate() {
                self.tri[t as usize] = self.neufs[k];
                self.nd[t as usize] = self.neufs_nd[k];
                self.attaches[t as usize].clear();
                self.anneau[v as usize].push(t);
                for n in self.neufs_nd[k] {
                    ajouter(&mut touches, n);
                }
            }
            for (&c, &k) in concernes.iter().zip(&rangs) {
                self.attaches[self.restes[k as usize] as usize].push(c);
            }
            self.anneau[u as usize].clear();
            self.version[u as usize] = self.version[u as usize].wrapping_add(1);
            for &n in &touches {
                self.evaluer(n);
            }
        }
    }
}
