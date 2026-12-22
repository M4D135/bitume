//! Pots d'échappement du client natif : impulsions mises en table pour le
//! rendu et le mixeur. Par voiture, cinq valeurs pour le dernier son puis
//! huit pour la flamme de chacune des quatre sorties.
use crate::echappement::{
    Echappement, IMPULSIONS, Moteur, SORTIES, Sortie, VIE_BOUFFEE, enveloppe, min,
};

pub const TAILLE: usize = 5 + SORTIES * 8;

/// Table au départ d'une course : tout est éteint, hauteur du son à 1.
pub fn preparer(table: &mut [f64]) {
    table.fill(0.);
    for ligne in table.chunks_exact_mut(TAILLE) {
        ligne[4] = 1.;
    }
}

#[derive(Clone, Debug, Default)]
pub struct Pots {
    /// Numéro du dernier son. Comme le compteur de chocs, il survit au
    /// changement de course : le client joue un son quand il change.
    pub numero: u64,
}
impl Pots {
    /// Un pas de l'échappement, puis ses voitures écrites dans `table` à
    /// partir de `base`, rangées selon `ordre`.
    pub fn pas(
        &mut self,
        e: &mut Echappement,
        moteurs: &[Option<Moteur>],
        horloge: f64,
        ordre: &[usize],
        table: &mut [f64],
        base: usize,
    ) {
        let avant = e.sons.n;
        // Décider dans l'ordre de la simulation. L'ordre de l'invité
        // n'intervient qu'à la sortie.
        e.pas(moteurs, horloge);
        for son in e.sons.depuis(avant) {
            self.numero += 1;
            // Une voiture absente de l'ordre écrit dans la ligne précédente,
            // comme l'indice -1 d'origine.
            let ligne = match ordre.iter().position(|&k| k == son.voiture) {
                Some(i) => (base + TAILLE * i) as isize,
                None => base as isize - TAILLE as isize,
            };
            let valeurs = [
                self.numero as f64,
                f64::from(son.genre as u8),
                son.force,
                f64::from(son.variante),
                son.hauteur,
            ];
            ecrire(table, ligne, &valeurs);
        }
        for (i, &k) in ordre.iter().enumerate() {
            // Ne pas effacer l'impulsion sonore entre deux lectures du mixeur.
            let a = base + TAILLE * i + 5;
            let allumee = e.voitures.get(k).filter(|v| horloge < v.fin);
            for o in 0..SORTIES {
                let flamme = allumee.map_or([0.; 8], |v| {
                    sortie(e, &v.sorties[o], v.vitesse.into(), horloge)
                });
                ecrire(table, (a + 8 * o) as isize, &flamme);
            }
        }
    }
}
/// Avant ou après la table, une écriture est perdue, comme dans un
/// Float64Array.
fn ecrire(table: &mut [f64], a: isize, valeurs: &[f64]) {
    for (i, &v) in (a..).zip(valeurs) {
        if let Some(case) = usize::try_from(i).ok().and_then(|i| table.get_mut(i)) {
            *case = v;
        }
    }
}

/// Langue la plus vive et dernière bouffée encore en vol. Leurs impulsions
/// peuvent se chevaucher : l'âge est alors celui de la bouffée.
fn sortie(e: &Echappement, s: &Sortie, vitesse: f64, t: f64) -> [f64; 8] {
    let mut flamme = [0.; 8];
    let (mut langue, mut bouffee) = (None, None::<usize>);
    let (mut valeur, mut env) = (0.004, 0.);
    for i in 0..IMPULSIONS {
        let f = &s.impulsions[i];
        let age = t - f.t0;
        if age < 0. {
            continue;
        }
        let x = enveloppe(e.calcul, age, f.vie.into());
        let v = x * f64::from(f.force);
        if v > valeur {
            langue = Some(f);
            valeur = v;
            env = x;
        }
        if f.bouffee > 0. && age < VIE_BOUFFEE && bouffee.is_none_or(|b| f.t0 > s.impulsions[b].t0)
        {
            bouffee = Some(i);
        }
    }
    if let Some(f) = langue {
        let ph = f64::from(f.roulis);
        let sc =
            1. + 0.16 * e.calcul.sin(t * 97. + ph * 3.) + 0.10 * e.calcul.sin(t * 171. + ph * 7.);
        flamme[0] = min(1., valeur);
        flamme[1] = f64::from(f.long) * (0.35 + 0.65 * env) * sc * min(1.45, 1. + vitesse / 120.);
        flamme[2] = f64::from(f.large) * (0.55 + 0.45 * env) * (1.12 - 0.12 * sc);
        flamme[3] = f.teinte.into();
        flamme[5] = t - f.t0;
        flamme[6] = f.lacet.into();
        flamme[7] = f64::from(f.tangage) - 0.22 * (1. - min(1., vitesse / 25.));
    }
    if let Some(b) = bouffee {
        let f = &s.impulsions[b];
        flamme[4] = f.bouffee.into();
        flamme[5] = t - f.t0;
    }
    flamme
}

#[cfg(test)]
mod tests {
    use super::*;
    fn lancee(regime: f64) -> Vec<Option<Moteur>> {
        let m = Moteur {
            regime,
            gaz: 1.,
            rapport: 4,
            vitesse: 60.,
            ..Default::default()
        };
        vec![Some(m); 2]
    }
    #[test]
    fn numero_garde_entre_deux_courses_et_ordre_de_sortie() {
        let mut pots = Pots::default();
        let mut table = [0.; 2 * TAILLE];
        for course in 0..2 {
            let avant = pots.numero;
            let mut e = Echappement::creer(2, course);
            preparer(&mut table);
            assert_eq!((table[0], table[4]), (0., 1.));
            for i in 0..240 {
                let mut m = lancee(12800.);
                m[1] = None;
                pots.pas(&mut e, &m, f64::from(i) / 120., &[1, 0], &mut table, 0);
            }
            assert!(pots.numero > avant);
            assert_eq!(table[TAILLE], pots.numero as f64);
            assert_eq!(table[..TAILLE], [&[0.; 4][..], &[1.], &[0.; 32]].concat());
        }
    }
    #[test]
    fn table_courte_et_voiture_absente_sans_panique() {
        let mut e = Echappement::creer(2, 1);
        let mut table = [0.; 40];
        for i in 0..240 {
            let t = f64::from(i) / 120.;
            Pots::default().pas(&mut e, &lancee(12800.), t, &[7, 0], &mut table, 3);
        }
        assert_eq!(table[..3], [0.; 3]);
    }
    #[test]
    fn ligne_precedente_coupee_par_le_debut_de_la_table() {
        let mut e = Echappement::creer(2, 1);
        let mut table = [0.; 80];
        for i in 0..240 {
            let t = f64::from(i) / 120.;
            Pots::default().pas(&mut e, &lancee(12800.), t, &[0], &mut table, 35);
        }
        // Le numéro et le genre tombent avant la table ; la force reste.
        let son = e.sons.depuis(0).filter(|s| s.voiture == 1).last().unwrap();
        assert_eq!(table[..3], [son.force, son.variante.into(), son.hauteur]);
    }
}
