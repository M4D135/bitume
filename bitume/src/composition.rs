//! Politique de composition, commune aux calculs de caméra et aux passes Metal.
use ferro_rendu::V4;
#[repr(C)]
#[derive(Debug, Clone, Copy)]
pub struct Vue {
    pub oeil: V4,
    pub axe: V4,
    pub droit: V4,
    pub haut: V4,
    pub soleil: V4,
    pub gazon: V4,
    pub cimes: V4,
    pub temps: V4,
    pub centre: V4,
    pub ombre_x: V4,
    pub ombre_y: V4,
    pub climat: V4,
    pub effets: V4,
    pub ambiance: V4,
    pub distances: V4,
    pub pluie: V4,
    pub matieres: [V4; 47],
    pub decalage: V4,
}
#[repr(C)]
#[derive(Debug, Default, Clone, Copy)]
pub struct Perspective {
    pub oeil: V4,
    pub axe: V4,
    pub droit: V4,
    pub haut: V4,
    pub projection: V4,
}
impl From<&Vue> for Perspective {
    fn from(v: &Vue) -> Self {
        Self {
            oeil: v.oeil,
            axe: v.axe,
            droit: v.droit,
            haut: v.haut,
            projection: V4([
                v.decalage.0[0],
                v.decalage.0[1],
                0.045 / (v.distances.0[2] + 32.),
                0.,
            ]),
        }
    }
}
impl Perspective {
    pub fn compatible(
        &self,
        avant: &Self,
        temps: f32,
        dernier: f32,
        plan: i32,
        ancien: i32,
    ) -> bool {
        if plan != ancien || dernier >= temps || temps - dernier >= 0.15 {
            return false;
        }
        let delta = |i: usize| self.oeil.0[i] - avant.oeil.0[i];
        let d = (delta(0) * delta(0) + delta(1) * delta(1) + delta(2) * delta(2)).sqrt();
        let v = |i: usize| self.axe.0[i] * avant.axe.0[i];
        d < 16. && v(0) + v(1) + v(2) > 0.93
    }
}
/// Huit positions de la séquence de Halton centrée de BITUME.
pub fn decalage(numero: u32, largeur: i32, hauteur: i32) -> V4 {
    const DX: [f32; 8] = [
        0.0546875, -0.1953125, 0.3046875, -0.3203125, 0.1796875, -0.0703125, 0.4296875, -0.3828125,
    ];
    const DY: [f32; 8] = [-3., 3., -7., -1., 5., -5., 1., 7.];
    let i = (numero % 8) as usize;
    V4([
        2. * DX[i] / largeur as f32,
        DY[i] / (9. * hauteur as f32),
        0.,
        0.,
    ])
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_decalage(n: u32, w: i32, h: i32, out: &mut V4) {
    *out = decalage(n, w, h)
}
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Format {
    pub largeur: i32,
    pub hauteur: i32,
    pub reflet_w: i32,
    pub reflet_h: i32,
    pub retro_w: i32,
    pub retro_h: i32,
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_dimensions(
    w: i32,
    h: i32,
    definition: i32,
    echelle: f32,
    reflet: i32,
    retro: i32,
) -> Format {
    let limite = match definition {
        1 => 720,
        2 => 1080,
        3 => 1440,
        _ => h,
    };
    let facteur = (limite as f32 / h as f32).min(1.) * echelle;
    let x = ((w as f32 * facteur).round() as i32).max(1);
    let y = ((h as f32 * facteur).round() as i32).max(1);
    let gw = ((x + 8) / 9).max(384) * (retro + 2) / 4;
    Format {
        largeur: x,
        hauteur: y,
        reflet_w: x * (reflet + 2) / 4,
        reflet_h: y * (reflet + 2) / 4,
        retro_w: gw,
        retro_h: (gw * 56 + 92) / 93,
    }
}
#[unsafe(no_mangle)]
extern "C" fn bitume_adaptation(echelle: f32, t: f32, cadence: i32) -> f32 {
    let cible = 1.
        / match cadence {
            2 => 120.,
            4 => 30.,
            _ => 60.,
        };
    if t > cible * 1.04 {
        (echelle - 0.0625).max(0.625)
    } else if t > 0. && t < cible * 0.74 {
        (echelle + 0.0625).min(1.)
    } else {
        echelle
    }
}
#[unsafe(no_mangle)]
extern "C" fn bitume_profil(memoire: u64, famille9: bool) -> i32 {
    if memoire < 2 << 30 {
        0
    } else if memoire < 5 << 30 {
        1
    } else if memoire < 12 << 30 || !famille9 {
        3
    } else {
        4
    }
}
#[repr(C)]
pub struct Passes {
    pub taa: bool,
    pub ssr: bool,
    pub contrejour: bool,
    pub composer: bool,
}
#[unsafe(no_mangle)]
extern "C" fn bitume_passes(
    aa: i32,
    pluie: f32,
    route: i32,
    plan: i32,
    halo: bool,
    penombre: bool,
    moment: i32,
    redimensionner: bool,
) -> Passes {
    let taa = aa == 3;
    let ssr = pluie > 0. && route == 2;
    let contrejour = plan == 2 && halo && penombre && moment != 3;
    Passes {
        taa,
        ssr,
        contrejour,
        composer: taa || ssr || contrejour || redimensionner,
    }
}
#[unsafe(no_mangle)]
extern "C" fn bitume_glaces(plan: i32, detail: i32, temps: f32, derniere: &mut f32) -> bool {
    let periode = if detail == 1 { 1. / 15. } else { 1. / 30. };
    let active = plan == 0
        && detail != 0
        && (detail == 3
            || *derniere < 0.
            || temps < *derniere
            || temps - *derniere >= periode - 0.0001);
    if plan != 0 {
        *derniere = -1.
    } else if active {
        *derniere = temps
    }
    active
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_perspective(v: &Vue, out: &mut Perspective) {
    *out = v.into()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn halton_et_dimensions() {
        assert_eq!(decalage(0, 1600, 900), decalage(8, 1600, 900));
        assert_eq!(
            bitume_dimensions(3840, 2160, 2, 1., 2, 2),
            Format {
                largeur: 1920,
                hauteur: 1080,
                reflet_w: 1920,
                reflet_h: 1080,
                retro_w: 384,
                retro_h: 232
            }
        );
        assert_eq!(bitume_adaptation(0.625, 0.5, 2), 0.625);
        assert_eq!(bitume_adaptation(0.9375, 0.001, 2), 1.);
        assert_eq!(bitume_profil(12 << 30, true), 4);
        assert_eq!(bitume_profil(12 << 30, false), 3);
    }
    #[test]
    fn raccords() {
        let p = Perspective {
            axe: V4([1., 0., 0., 0.]),
            ..Default::default()
        };
        assert!(p.compatible(&p, 0.149, 0., 0, 0));
        assert!(!p.compatible(&p, 0.15, 0., 0, 0));
        assert!(!p.compatible(&p, 0.1, 0., 1, 2));
        let mut q = p;
        q.oeil.0[0] = 16.;
        assert!(!q.compatible(&p, 0.1, 0., 0, 0));
        let mut derniere = -1.;
        assert!(bitume_glaces(0, 2, 0., &mut derniere));
        assert!(!bitume_glaces(0, 2, 1. / 60., &mut derniere));
        assert!(bitume_glaces(0, 2, 2. / 60., &mut derniere));
        assert!(!bitume_glaces(1, 2, 0.04, &mut derniere));
        assert_eq!(derniere, -1.);
        assert!(bitume_passes(1, 1., 2, 0, false, false, 1, false).ssr);
    }
}
