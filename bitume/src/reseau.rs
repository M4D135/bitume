//! Jeu en ligne, traduit de `src/reseau.js` : de deux à quatre machines, une ou deux voitures humaines chacune.
//!
//! Chaque machine conduit ses voitures sans attendre le réseau. L'état d'une voiture part à chaque image ; une voiture
//! distante est prolongée jusqu'à l'instant du pas par la cinématique de la conduite.
pub mod course;
pub mod liaison;
pub mod paquets;
pub mod stands;
pub mod valeurs;

/// Adresse du salon public.
pub const ADRESSE: &str = "wss://bitume.estrasse.fr/salon";
