//! Branchement de la radio et de la sortie du jeu sur la synthèse FERRO.
pub use ferro_route::son_direct::*;
#[cfg(test)]
mod essais;
pub mod interface;
pub mod pupitre;
pub mod radio;

pub mod moteur {
    pub use ferro_route::son_direct::moteur::*;
    pub type Synthese<P> = ferro_route::son_direct::moteur::Synthese<P, super::radio::Radio<P>>;
}

impl<P: Plateforme> moteur::Source for radio::Radio<P> {
    fn melanger(&mut self, stereo: &mut [f32], station: i32, volume: f32) {
        radio::Radio::melanger(self, stereo, station, volume);
    }
}
