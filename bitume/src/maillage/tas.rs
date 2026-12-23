//! File de priorité de libc++ (`push_heap`, `pop_heap`) : même ordre de sortie,
//! y compris quand un coût NaN rend la comparaison incohérente.

/// Coût, nœud replié, nœud d'arrivée, version du nœud replié.
pub(super) type Entree = (f32, u32, u32, u32);

/// Le plus petit en tête.
#[derive(Default)]
pub(super) struct Tas(Vec<Entree>);
impl Tas {
    pub fn poser(&mut self, e: Entree) {
        self.0.push(e);
        self.monter(self.0.len() - 1);
    }
    pub fn tirer(&mut self) -> Option<Entree> {
        let dernier = self.0.pop()?;
        let Some(&tete) = self.0.first() else {
            return Some(dernier);
        };
        // Le trou descend jusqu'à une feuille, le dernier élément l'y remplace
        // puis remonte. La feuille se cherche dans le tas d'avant le retrait.
        self.0.push(dernier);
        let n = self.0.len();
        let mut trou = 0;
        while trou <= (n - 2) / 2 {
            let mut fils = 2 * trou + 1;
            if fils + 1 < n && self.0[fils] > self.0[fils + 1] {
                fils += 1;
            }
            self.0[trou] = self.0[fils];
            trou = fils;
        }
        self.0.pop();
        if trou < n - 1 {
            self.0[trou] = dernier;
            self.monter(trou);
        }
        Some(tete)
    }
    fn monter(&mut self, mut i: usize) {
        let e = self.0[i];
        while i > 0 {
            let parent = (i - 1) / 2;
            // Écrit comme l'original : un NaN ne monte pas.
            if self.0[parent] > e {
                self.0[i] = self.0[parent];
                i = parent;
            } else {
                break;
            }
        }
        self.0[i] = e;
    }
}
