//! Compression des archives, octet pour octet comme `zlib.deflateRawSync` de Node 24 sur ce Mac.
//!
//! Node embarque la zlib de Chromium (ici 1.3.1-e00f703, arm64) : l'algorithme de zlib (recherche paresseuse, arbres
//! de Huffman par bloc de 16 383 symboles), mais les chaînes de la fenêtre y sont rangées par un produit de leurs
//! quatre premiers octets, et non par le hachage glissant de trois octets d'origine. Les correspondances trouvées,
//! donc les octets écrits, en dépendent : une répétition de trois octets seulement n'y est presque jamais vue.
//! La constante de ce produit ne vient pas des sources de Chromium, absentes ici : elle est établie par le banc,
//! contre Node. La variante d'origine se contrôle contre la zlib du système.

const MIN_MATCH: usize = 3;
const MAX_MATCH: usize = 258;
const MIN_LOOKAHEAD: usize = MAX_MATCH + MIN_MATCH + 1;
/// Une correspondance de trois octets ne vaut rien au-delà de cette distance.
const TROP_LOIN: usize = 4096;
const FENETRE: usize = 1 << 15;
const MAX_DIST: usize = FENETRE - MIN_LOOKAHEAD;
const BITS_HACHAGE: u32 = 15;
/// Symboles d'un bloc : un de moins que le tampon de zlib au niveau de mémoire 8.
const SYMBOLES: usize = (1 << 14) - 1;

const LITERAUX: usize = 256;
const FIN_DE_BLOC: usize = 256;
const CODES_L: usize = 286;
const CODES_D: usize = 30;
const CODES_BL: usize = 19;
const TAS: usize = 2 * CODES_L + 1;
const BITS_MAX: usize = 15;
const BITS_BL_MAX: usize = 7;
const REP_3_6: usize = 16;
const REPZ_3_10: usize = 17;
const REPZ_11_138: usize = 18;

const SUPPLEMENT_L: [u8; 29] = [
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const SUPPLEMENT_D: [u8; 30] = [
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
    13,
];
const SUPPLEMENT_BL: [u8; 19] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 7];
/// Ordre d'envoi des longueurs de l'arbre des longueurs.
const ORDRE_BL: [usize; 19] = [
    16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15,
];

/// Rangement des chaînes de trois octets dans la table de hachage.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Hachage {
    /// Produit des quatre premiers octets par un nombre premier : la zlib de Chromium.
    Chromium,
    /// Hachage glissant de la zlib d'origine.
    Glissant,
}
/// Bonne longueur, paresse, longueur suffisante et longueur de chaîne d'un niveau de compression.
fn reglages(niveau: u8) -> Option<[usize; 4]> {
    Some(match niveau {
        4 => [4, 4, 16, 16],
        5 => [8, 16, 32, 32],
        6 => [8, 16, 128, 128],
        7 => [8, 32, 128, 256],
        8 => [32, 128, 258, 1024],
        9 => [32, 258, 258, 4096],
        _ => return None,
    })
}

/// Tables fixes de zlib : codes de longueur et de distance, arbres statiques.
struct Tables {
    base_longueur: [u16; 29],
    code_longueur: [u8; 256],
    base_distance: [u16; 30],
    code_distance: [u8; 512],
    statique_l: Arbre,
    statique_d: Arbre,
}
impl Tables {
    fn nouvelles() -> Self {
        let mut t = Self {
            base_longueur: [0; 29],
            code_longueur: [0; 256],
            base_distance: [0; 30],
            code_distance: [0; 512],
            statique_l: Arbre::vide(CODES_L + 2),
            statique_d: Arbre::vide(CODES_D),
        };
        let mut longueur = 0;
        for (code, supplement) in SUPPLEMENT_L.iter().enumerate().take(28) {
            t.base_longueur[code] = longueur as u16;
            for _ in 0..1 << supplement {
                t.code_longueur[longueur] = code as u8;
                longueur += 1;
            }
        }
        t.code_longueur[longueur - 1] = 28;
        let mut distance = 0;
        for (code, supplement) in SUPPLEMENT_D.iter().enumerate() {
            if code == 16 {
                distance >>= 7;
            }
            // Au-delà de 256, les distances se rangent par paquets de 128.
            let (pas, depart) = if code < 16 { (0, 0) } else { (7, 256) };
            t.base_distance[code] = (distance << pas) as u16;
            for _ in 0..1 << (supplement - pas) {
                t.code_distance[depart + distance] = code as u8;
                distance += 1;
            }
        }
        let mut compte = [0_u16; BITS_MAX + 1];
        for n in 0..CODES_L + 2 {
            let bits = match n {
                0..=143 => 8,
                144..=255 => 9,
                256..=279 => 7,
                _ => 8,
            };
            t.statique_l.len[n] = bits;
            compte[bits as usize] += 1;
        }
        t.statique_l.coder(CODES_L + 1, &compte);
        for n in 0..CODES_D {
            t.statique_d.len[n] = 5;
            t.statique_d.code[n] = renverser(n as u32, 5) as u16;
        }
        t
    }
    fn code_d(&self, distance: usize) -> usize {
        usize::from(if distance < 256 {
            self.code_distance[distance]
        } else {
            self.code_distance[256 + (distance >> 7)]
        })
    }
}
fn renverser(mut code: u32, mut len: u32) -> u32 {
    let mut r = 0;
    while len > 0 {
        r = r << 1 | code & 1;
        code >>= 1;
        len -= 1;
    }
    r
}
/// Arbre de Huffman : fréquence, puis code et longueur de chaque symbole ; les nœuds internes suivent les feuilles.
#[derive(Clone)]
struct Arbre {
    freq: Vec<u16>,
    code: Vec<u16>,
    pere: Vec<u16>,
    len: Vec<u16>,
}
impl Arbre {
    fn vide(n: usize) -> Self {
        Self {
            freq: vec![0; n],
            code: vec![0; n],
            pere: vec![0; n],
            len: vec![0; n],
        }
    }
    /// Codes canoniques des longueurs déjà posées.
    fn coder(&mut self, dernier: usize, compte: &[u16; BITS_MAX + 1]) {
        let mut suivant = [0_u32; BITS_MAX + 1];
        let mut code = 0_u32;
        for bits in 1..=BITS_MAX {
            code = (code + u32::from(compte[bits - 1])) << 1;
            suivant[bits] = code;
        }
        for n in 0..=dernier {
            let len = usize::from(self.len[n]);
            if len != 0 {
                self.code[n] = renverser(suivant[len], len as u32) as u16;
                suivant[len] += 1;
            }
        }
    }
}
/// Ce qui distingue les trois arbres d'un bloc.
struct Genre<'a> {
    statique: Option<&'a Arbre>,
    supplement: &'a [u8],
    base: usize,
    elements: usize,
    longueur_max: usize,
}

struct Blocs<'a> {
    tables: &'a Tables,
    arbre_l: Arbre,
    arbre_d: Arbre,
    arbre_bl: Arbre,
    dernier_l: usize,
    dernier_d: usize,
    tas: [usize; TAS],
    taille_tas: usize,
    haut_tas: usize,
    profondeur: [u8; TAS],
    compte: [u16; BITS_MAX + 1],
    /// Distance (0 pour un littéral) et longueur moins trois, ou octet.
    symboles: Vec<(u16, u8)>,
    opt_len: u64,
    static_len: u64,
    sortie: Vec<u8>,
    tampon: u64,
    bits: u32,
}
impl Blocs<'_> {
    fn envoyer(&mut self, valeur: u32, longueur: u32) {
        self.tampon |= u64::from(valeur) << self.bits;
        self.bits += longueur;
        while self.bits >= 8 {
            self.sortie.push(self.tampon as u8);
            self.tampon >>= 8;
            self.bits -= 8;
        }
    }
    fn aligner(&mut self) {
        if self.bits > 0 {
            self.sortie.push(self.tampon as u8);
        }
        (self.tampon, self.bits) = (0, 0);
    }
    fn initialiser(&mut self) {
        self.arbre_l.freq.fill(0);
        self.arbre_d.freq.fill(0);
        self.arbre_bl.freq.fill(0);
        self.arbre_l.freq[FIN_DE_BLOC] = 1;
        (self.opt_len, self.static_len) = (0, 0);
        self.symboles.clear();
    }
    /// Vrai quand le bloc est plein.
    fn litteral(&mut self, octet: u8) -> bool {
        self.symboles.push((0, octet));
        self.arbre_l.freq[usize::from(octet)] += 1;
        self.symboles.len() == SYMBOLES
    }
    fn correspondance(&mut self, distance: usize, longueur: usize) -> bool {
        let lc = (longueur - MIN_MATCH) as u8;
        self.symboles.push((distance as u16, lc));
        self.arbre_l.freq
            [usize::from(self.tables.code_longueur[usize::from(lc)]) + LITERAUX + 1] += 1;
        self.arbre_d.freq[self.tables.code_d(distance - 1)] += 1;
        self.symboles.len() == SYMBOLES
    }
    fn plus_petit(arbre: &Arbre, profondeur: &[u8; TAS], n: usize, m: usize) -> bool {
        arbre.freq[n] < arbre.freq[m]
            || (arbre.freq[n] == arbre.freq[m] && profondeur[n] <= profondeur[m])
    }
    fn descendre(&mut self, arbre: &Arbre, mut k: usize) {
        let v = self.tas[k];
        let mut j = k << 1;
        while j <= self.taille_tas {
            if j < self.taille_tas
                && Self::plus_petit(arbre, &self.profondeur, self.tas[j + 1], self.tas[j])
            {
                j += 1;
            }
            if Self::plus_petit(arbre, &self.profondeur, v, self.tas[j]) {
                break;
            }
            self.tas[k] = self.tas[j];
            k = j;
            j <<= 1;
        }
        self.tas[k] = v;
    }
    /// Longueurs optimales, ramenées sous la longueur maximale du genre.
    fn longueurs(&mut self, arbre: &mut Arbre, dernier: usize, g: &Genre) {
        self.compte = [0; BITS_MAX + 1];
        arbre.len[self.tas[self.haut_tas]] = 0;
        let mut debordement = 0_i32;
        for h in self.haut_tas + 1..TAS {
            let n = self.tas[h];
            let mut bits = usize::from(arbre.len[usize::from(arbre.pere[n])]) + 1;
            if bits > g.longueur_max {
                bits = g.longueur_max;
                debordement += 1;
            }
            arbre.len[n] = bits as u16;
            if n > dernier {
                continue;
            }
            self.compte[bits] += 1;
            let supplement = if n >= g.base {
                usize::from(g.supplement[n - g.base])
            } else {
                0
            };
            let f = u64::from(arbre.freq[n]);
            self.opt_len += f * (bits + supplement) as u64;
            if let Some(s) = g.statique {
                self.static_len += f * (usize::from(s.len[n]) + supplement) as u64;
            }
        }
        if debordement == 0 {
            return;
        }
        loop {
            let mut bits = g.longueur_max - 1;
            while self.compte[bits] == 0 {
                bits -= 1;
            }
            self.compte[bits] -= 1;
            self.compte[bits + 1] += 2;
            self.compte[g.longueur_max] -= 1;
            debordement -= 2;
            if debordement <= 0 {
                break;
            }
        }
        let mut h = TAS;
        for bits in (1..=g.longueur_max).rev() {
            let mut n = self.compte[bits];
            while n != 0 {
                h -= 1;
                let m = self.tas[h];
                if m > dernier {
                    continue;
                }
                if usize::from(arbre.len[m]) != bits {
                    let ecart = bits as i64 - i64::from(arbre.len[m]);
                    self.opt_len = (self.opt_len as i64 + ecart * i64::from(arbre.freq[m])) as u64;
                    arbre.len[m] = bits as u16;
                }
                n -= 1;
            }
        }
    }
    /// Construit l'arbre d'un genre et rend son dernier symbole de fréquence non nulle.
    fn construire(&mut self, arbre: &mut Arbre, g: &Genre) -> usize {
        (self.taille_tas, self.haut_tas) = (0, TAS);
        let mut dernier: i32 = -1;
        for n in 0..g.elements {
            if arbre.freq[n] != 0 {
                self.taille_tas += 1;
                self.tas[self.taille_tas] = n;
                dernier = n as i32;
                self.profondeur[n] = 0;
            } else {
                arbre.len[n] = 0;
            }
        }
        // Au moins deux codes de fréquence non nulle, pour qu'un bit au moins soit envoyé.
        let mut bits_fictifs = 0;
        let mut bits_statiques_fictifs = 0;
        while self.taille_tas < 2 {
            let noeud = if dernier < 2 {
                dernier += 1;
                dernier as usize
            } else {
                0
            };
            self.taille_tas += 1;
            self.tas[self.taille_tas] = noeud;
            arbre.freq[noeud] = 1;
            self.profondeur[noeud] = 0;
            bits_fictifs += 1;
            if let Some(s) = g.statique {
                bits_statiques_fictifs += u64::from(s.len[noeud]);
            }
        }
        let dernier = dernier as usize;
        for n in (1..=self.taille_tas / 2).rev() {
            self.descendre(arbre, n);
        }
        let mut noeud = g.elements;
        loop {
            let n = self.tas[1];
            self.tas[1] = self.tas[self.taille_tas];
            self.taille_tas -= 1;
            self.descendre(arbre, 1);
            let m = self.tas[1];
            self.haut_tas -= 1;
            self.tas[self.haut_tas] = n;
            self.haut_tas -= 1;
            self.tas[self.haut_tas] = m;
            arbre.freq[noeud] = arbre.freq[n].wrapping_add(arbre.freq[m]);
            self.profondeur[noeud] = self.profondeur[n].max(self.profondeur[m]) + 1;
            (arbre.pere[n], arbre.pere[m]) = (noeud as u16, noeud as u16);
            self.tas[1] = noeud;
            noeud += 1;
            self.descendre(arbre, 1);
            if self.taille_tas < 2 {
                break;
            }
        }
        self.haut_tas -= 1;
        self.tas[self.haut_tas] = self.tas[1];
        self.longueurs(arbre, dernier, g);
        // Les symboles fictifs ont maintenant été comptés. Les déduire avant
        // le calcul des longueurs ferait déborder les compteurs d’un bloc vide.
        self.opt_len -= bits_fictifs;
        self.static_len -= bits_statiques_fictifs;
        let compte = self.compte;
        arbre.coder(dernier, &compte);
        dernier
    }
    /// Parcourt les longueurs d'un arbre par répétitions : `voir` reçoit le code de longueur, le nombre de fois où
    /// l'envoyer, puis les bits de répétition.
    fn repetitions(
        arbre: &mut Arbre,
        dernier: usize,
        mut voir: impl FnMut(usize, usize, Option<(u32, u32)>),
    ) {
        let mut precedente = usize::MAX;
        let mut suivante = usize::from(arbre.len[0]);
        let (mut nombre, mut max, mut min) = (0, 7, 4);
        if suivante == 0 {
            (max, min) = (138, 3);
        }
        // Garde : une longueur impossible après le dernier symbole.
        arbre.len[dernier + 1] = 0xffff;
        for n in 0..=dernier {
            let courante = suivante;
            suivante = usize::from(arbre.len[n + 1]);
            nombre += 1;
            if nombre < max && courante == suivante {
                continue;
            } else if nombre < min {
                voir(courante, nombre, None);
            } else if courante != 0 {
                if courante != precedente {
                    voir(courante, 1, None);
                    nombre -= 1;
                }
                voir(REP_3_6, 1, Some((nombre as u32 - 3, 2)));
            } else if nombre <= 10 {
                voir(REPZ_3_10, 1, Some((nombre as u32 - 3, 3)));
            } else {
                voir(REPZ_11_138, 1, Some((nombre as u32 - 11, 7)));
            }
            nombre = 0;
            precedente = courante;
            (max, min) = if suivante == 0 {
                (138, 3)
            } else if courante == suivante {
                (6, 3)
            } else {
                (7, 4)
            };
        }
    }
    fn compter(&mut self, arbre: &mut Arbre, dernier: usize) {
        let freq = &mut self.arbre_bl.freq;
        Self::repetitions(arbre, dernier, |code, fois, _| freq[code] += fois as u16);
    }
    fn envoyer_arbre(&mut self, arbre: &mut Arbre, dernier: usize) {
        let mut envois = Vec::new();
        Self::repetitions(arbre, dernier, |code, fois, bits| {
            envois.push((code, fois, bits))
        });
        for (code, fois, bits) in envois {
            for _ in 0..fois {
                self.envoyer(
                    self.arbre_bl.code[code].into(),
                    self.arbre_bl.len[code].into(),
                );
            }
            if let Some((valeur, longueur)) = bits {
                self.envoyer(valeur, longueur);
            }
        }
    }
    fn compresser(&mut self, statique: bool) {
        let t = self.tables;
        let symboles = std::mem::take(&mut self.symboles);
        let (l, d) = if statique {
            (t.statique_l.clone(), t.statique_d.clone())
        } else {
            (self.arbre_l.clone(), self.arbre_d.clone())
        };
        for &(distance, lc) in &symboles {
            let lc = usize::from(lc);
            if distance == 0 {
                self.envoyer(l.code[lc].into(), l.len[lc].into());
                continue;
            }
            let code = usize::from(t.code_longueur[lc]);
            self.envoyer(
                l.code[code + LITERAUX + 1].into(),
                l.len[code + LITERAUX + 1].into(),
            );
            if SUPPLEMENT_L[code] != 0 {
                self.envoyer(
                    (lc - usize::from(t.base_longueur[code])) as u32,
                    SUPPLEMENT_L[code].into(),
                );
            }
            let distance = usize::from(distance) - 1;
            let code = t.code_d(distance);
            self.envoyer(d.code[code].into(), d.len[code].into());
            if SUPPLEMENT_D[code] != 0 {
                self.envoyer(
                    (distance - usize::from(t.base_distance[code])) as u32,
                    SUPPLEMENT_D[code].into(),
                );
            }
        }
        self.envoyer(l.code[FIN_DE_BLOC].into(), l.len[FIN_DE_BLOC].into());
        self.symboles = symboles;
    }
    /// Écrit le bloc sous sa forme la plus courte : recopié, arbres statiques ou arbres propres. `octets` : le
    /// contenu du bloc, s'il est encore tout entier dans la fenêtre.
    fn vider(&mut self, octets: Option<&[u8]>, dernier: bool) {
        let t = self.tables;
        let (mut l, mut d, mut bl) = (
            std::mem::replace(&mut self.arbre_l, Arbre::vide(0)),
            std::mem::replace(&mut self.arbre_d, Arbre::vide(0)),
            std::mem::replace(&mut self.arbre_bl, Arbre::vide(0)),
        );
        self.dernier_l = self.construire(
            &mut l,
            &Genre {
                statique: Some(&t.statique_l),
                supplement: &SUPPLEMENT_L,
                base: LITERAUX + 1,
                elements: CODES_L,
                longueur_max: BITS_MAX,
            },
        );
        self.dernier_d = self.construire(
            &mut d,
            &Genre {
                statique: Some(&t.statique_d),
                supplement: &SUPPLEMENT_D,
                base: 0,
                elements: CODES_D,
                longueur_max: BITS_MAX,
            },
        );
        self.arbre_bl = bl;
        self.compter(&mut l, self.dernier_l);
        self.compter(&mut d, self.dernier_d);
        bl = std::mem::replace(&mut self.arbre_bl, Arbre::vide(0));
        self.construire(
            &mut bl,
            &Genre {
                statique: None,
                supplement: &SUPPLEMENT_BL,
                base: 0,
                elements: CODES_BL,
                longueur_max: BITS_BL_MAX,
            },
        );
        let mut dernier_bl = CODES_BL - 1;
        while dernier_bl >= 3 && bl.len[ORDRE_BL[dernier_bl]] == 0 {
            dernier_bl -= 1;
        }
        self.opt_len = self
            .opt_len
            .wrapping_add(3 * (dernier_bl as u64 + 1) + 5 + 5 + 4);
        (self.arbre_l, self.arbre_d, self.arbre_bl) = (l, d, bl);
        let statique = (self.static_len.wrapping_add(3 + 7)) >> 3;
        let mut optimal = (self.opt_len.wrapping_add(3 + 7)) >> 3;
        if statique <= optimal {
            optimal = statique;
        }
        let fin = u32::from(dernier);
        if let Some(octets) = octets.filter(|o| o.len() as u64 + 4 <= optimal) {
            self.envoyer(fin, 3);
            self.aligner();
            let n = octets.len() as u16;
            self.sortie.extend(n.to_le_bytes());
            self.sortie.extend((!n).to_le_bytes());
            self.sortie.extend(octets);
        } else if statique == optimal {
            self.envoyer(2 + fin, 3);
            self.compresser(true);
        } else {
            self.envoyer(4 + fin, 3);
            let (lcodes, dcodes, blcodes) =
                (self.dernier_l + 1, self.dernier_d + 1, dernier_bl + 1);
            self.envoyer(lcodes as u32 - 257, 5);
            self.envoyer(dcodes as u32 - 1, 5);
            self.envoyer(blcodes as u32 - 4, 4);
            for rang in ORDRE_BL.iter().take(blcodes) {
                self.envoyer(self.arbre_bl.len[*rang].into(), 3);
            }
            let (mut l, mut d) = (
                std::mem::replace(&mut self.arbre_l, Arbre::vide(0)),
                std::mem::replace(&mut self.arbre_d, Arbre::vide(0)),
            );
            self.envoyer_arbre(&mut l, lcodes - 1);
            self.envoyer_arbre(&mut d, dcodes - 1);
            (self.arbre_l, self.arbre_d) = (l, d);
            self.compresser(false);
        }
        self.initialiser();
        if dernier {
            self.aligner();
        }
    }
}

/// Fenêtre glissante de 64 Ko et chaînes de hachage.
struct Fenetre<'a> {
    entree: &'a [u8],
    lu: usize,
    octets: Vec<u8>,
    tete: Vec<u16>,
    precedent: Vec<u16>,
    debut: usize,
    avance: usize,
    /// Début du bloc en cours ; négatif quand la fenêtre a glissé au-delà.
    debut_bloc: isize,
    /// Début de la dernière correspondance trouvée. Il glisse avec la fenêtre, quitte à passer sous zéro.
    trouvee: isize,
    hachage: Hachage,
}
impl Fenetre<'_> {
    fn remplir(&mut self) {
        loop {
            let mut place = 2 * FENETRE - self.avance - self.debut;
            if self.debut >= FENETRE + MAX_DIST {
                self.octets.copy_within(FENETRE..2 * FENETRE - place, 0);
                self.debut -= FENETRE;
                self.debut_bloc -= FENETRE as isize;
                self.trouvee -= FENETRE as isize;
                for v in self.tete.iter_mut().chain(&mut self.precedent) {
                    *v = v.saturating_sub(FENETRE as u16);
                }
                place += FENETRE;
            }
            if self.lu == self.entree.len() {
                break;
            }
            let n = place.min(self.entree.len() - self.lu);
            let ou = self.debut + self.avance;
            self.octets[ou..ou + n].copy_from_slice(&self.entree[self.lu..self.lu + n]);
            self.lu += n;
            self.avance += n;
            if self.avance >= MIN_LOOKAHEAD || self.lu == self.entree.len() {
                break;
            }
        }
    }
    /// Range la chaîne qui commence en `ou` et rend la précédente de même hachage.
    fn inserer(&mut self, ou: usize) -> usize {
        let h = match self.hachage {
            Hachage::Chromium => {
                let v = [0, 1, 2, 3].map(|k| self.octets[ou + k]);
                let h = u32::from_le_bytes(v)
                    .wrapping_mul(66521)
                    .wrapping_add(66521)
                    >> 16;
                h as usize & ((1 << BITS_HACHAGE) - 1)
            }
            // Trois décalages de cinq bits : le hachage ne dépend que des trois octets.
            Hachage::Glissant => {
                let [a, b, c] = [0, 1, 2].map(|k| usize::from(self.octets[ou + k]));
                (a << 10 ^ b << 5 ^ c) & ((1 << BITS_HACHAGE) - 1)
            }
        };
        let tete = self.tete[h];
        self.precedent[ou & (FENETRE - 1)] = tete;
        self.tete[h] = ou as u16;
        tete.into()
    }
    /// Plus longue correspondance en remontant la chaîne depuis `candidat`, si elle dépasse la longueur `acquise`.
    fn chercher(
        &mut self,
        mut candidat: usize,
        acquise: usize,
        [bonne, _, suffisante, chaine]: [usize; 4],
    ) -> usize {
        let limite = self.debut.saturating_sub(MAX_DIST);
        let mut reste = if acquise >= bonne {
            chaine >> 2
        } else {
            chaine
        };
        let suffisante = suffisante.min(self.avance);
        let ici = &self.octets[self.debut..self.debut + MAX_MATCH.min(self.avance)];
        let mut meilleure = acquise;
        loop {
            let la = &self.octets[candidat..];
            let len = ici.iter().zip(la).take_while(|(a, b)| a == b).count();
            if len > meilleure {
                (self.trouvee, meilleure) = (candidat as isize, len);
                if len >= suffisante {
                    break;
                }
            }
            candidat = self.precedent[candidat & (FENETRE - 1)].into();
            reste -= 1;
            if candidat <= limite || reste == 0 {
                break;
            }
        }
        meilleure.min(self.avance)
    }
}

/// Flux deflate brut de `brut` aux niveaux 4 à 9 de zlib, fenêtre de 32 Ko, tel que Node l'écrit sur ce Mac.
pub fn deflater(brut: &[u8], niveau: u8) -> Vec<u8> {
    deflater_comme(brut, niveau, Hachage::Chromium)
}
/// Le même flux, avec le hachage demandé. Les niveaux 0 à 3, que zlib traite par d'autres algorithmes, ne sont pas
/// traduits : ils prennent ici les réglages du niveau 6, comme tout niveau inconnu.
pub fn deflater_comme(brut: &[u8], niveau: u8, hachage: Hachage) -> Vec<u8> {
    let regles = reglages(niveau)
        .or(reglages(6))
        .unwrap_or([8, 16, 128, 128]);
    let paresse = regles[1];
    let tables = Tables::nouvelles();
    let mut b = Blocs {
        tables: &tables,
        arbre_l: Arbre::vide(TAS),
        arbre_d: Arbre::vide(2 * CODES_D + 1),
        arbre_bl: Arbre::vide(2 * CODES_BL + 1),
        dernier_l: 0,
        dernier_d: 0,
        tas: [0; TAS],
        taille_tas: 0,
        haut_tas: 0,
        profondeur: [0; TAS],
        compte: [0; BITS_MAX + 1],
        symboles: Vec::with_capacity(SYMBOLES),
        opt_len: 0,
        static_len: 0,
        sortie: Vec::with_capacity(brut.len() / 2 + 64),
        tampon: 0,
        bits: 0,
    };
    b.initialiser();
    let mut f = Fenetre {
        entree: brut,
        lu: 0,
        // Quelques octets nuls après la fenêtre : zlib y lit sans jamais s'en servir.
        octets: vec![0; 2 * FENETRE + MAX_MATCH + 8],
        tete: vec![0; 1 << BITS_HACHAGE],
        precedent: vec![0; FENETRE],
        debut: 0,
        avance: 0,
        debut_bloc: 0,
        trouvee: 0,
        hachage,
    };
    let mut longueur = MIN_MATCH - 1;
    let mut en_attente = false;
    let vider = |b: &mut Blocs, f: &mut Fenetre, dernier: bool| {
        // Un bloc dont le début a quitté la fenêtre ne peut plus être recopié tel quel.
        let octets = usize::try_from(f.debut_bloc)
            .ok()
            .map(|debut| &f.octets[debut..f.debut]);
        b.vider(octets, dernier);
        f.debut_bloc = f.debut as isize;
    };
    loop {
        if f.avance < MIN_LOOKAHEAD {
            f.remplir();
            if f.avance == 0 {
                break;
            }
        }
        let tete = if f.avance >= MIN_MATCH {
            f.inserer(f.debut)
        } else {
            0
        };
        let (acquise, avant) = (longueur, f.trouvee);
        longueur = MIN_MATCH - 1;
        if tete != 0 && acquise < paresse && f.debut - tete <= MAX_DIST {
            longueur = f.chercher(tete, acquise, regles);
            if longueur == MIN_MATCH && f.debut as isize - f.trouvee > TROP_LOIN as isize {
                longueur = MIN_MATCH - 1;
            }
        }
        if acquise >= MIN_MATCH && longueur <= acquise {
            // La correspondance d'avant n'est pas battue : on l'écrit, et ses chaînes rejoignent la table.
            let dernier_insere = (f.debut + f.avance).saturating_sub(MIN_MATCH);
            let plein = b.correspondance((f.debut as isize - 1 - avant) as usize, acquise);
            f.avance -= acquise - 1;
            for _ in 0..acquise - 2 {
                f.debut += 1;
                if f.debut <= dernier_insere {
                    f.inserer(f.debut);
                }
            }
            en_attente = false;
            longueur = MIN_MATCH - 1;
            f.debut += 1;
            if plein {
                vider(&mut b, &mut f, false);
            }
        } else if en_attente {
            let plein = b.litteral(f.octets[f.debut - 1]);
            if plein {
                vider(&mut b, &mut f, false);
            }
            f.debut += 1;
            f.avance -= 1;
        } else {
            en_attente = true;
            f.debut += 1;
            f.avance -= 1;
        }
    }
    if en_attente {
        b.litteral(f.octets[f.debut - 1]);
    }
    vider(&mut b, &mut f, true);
    b.sortie
}
