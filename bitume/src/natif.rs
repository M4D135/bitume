//! Traduction du calcul de pose commun à Metal et Direct3D.
//! La précision simple et l'ordre des opérations sont ceux de Pilotage.hpp.
#[repr(C)]
#[derive(Default, Debug, Clone, Copy)]
pub struct Point {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub demi_largeur: f32,
    pub droit_x: f32,
    pub droit_y: f32,
    pub droit_z: f32,
    pub distance: f32,
}
#[repr(C)]
pub struct Intervalle {
    pub a: usize,
    pub b: usize,
    pub t: f32,
}
#[repr(C)]
pub struct Boite {
    pub rapport: i32,
    pub precedent: i32,
    pub passage: f32,
}
#[repr(C)]
pub struct Moteur {
    pub vitesse: f32,
    pub regime: f32,
    pub coupure: f32,
    pub rapport: i32,
    pub acceleration: f32,
}

#[inline]
fn add_product(a: f32, b: f32, c: f32) -> f32 {
    // Apple Clang contracte le produit et l'addition dans une expression.
    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    {
        a.mul_add(b, c)
    }
    #[cfg(not(all(target_os = "macos", target_arch = "aarch64")))]
    {
        a * b + c
    }
}
fn mix(a: f32, b: f32, t: f32) -> f32 {
    add_product(b - a, t, a)
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_ramener(s: f32, l: f32, open: bool) -> f32 {
    if open {
        return s.max(0.).min(l);
    }
    if s >= 0. && s < l {
        return s;
    }
    add_product(-(s / l).floor(), l, s)
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_ecart(mut ds: f32, l: f32, open: bool) -> f32 {
    if !open {
        if ds > l * 0.5 {
            ds -= l
        }
        if ds < -l * 0.5 {
            ds += l
        }
    }
    ds
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_intervalle(s: f32, l: f32, n: usize, open: bool) -> Intervalle {
    if n == 0 {
        return Intervalle { a: 0, b: 0, t: 0. };
    }
    let f = bitume_ramener(s, l, open) * (n - open as usize) as f32 / l;
    let a = (f.max(0.) as usize).min(n - 1);
    let b = if a == n - 1 {
        if open { a } else { 0 }
    } else {
        a + 1
    };
    Intervalle {
        a,
        b,
        t: (f - a as f32).clamp(0., 1.),
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_point(a: Point, b: Point, t: f32, distance: f32) -> Point {
    let m = |x, y| mix(x, y, t);
    let x = m(a.droit_x, b.droit_x);
    let y = m(a.droit_y, b.droit_y);
    let z = m(a.droit_z, b.droit_z);
    let inv = 1. / add_product(z, z, add_product(x, x, y * y)).sqrt();
    Point {
        x: m(a.x, b.x),
        y: m(a.y, b.y),
        z: m(a.z, b.z),
        demi_largeur: m(a.demi_largeur, b.demi_largeur),
        droit_x: x * inv,
        droit_y: y * inv,
        droit_z: z * inv,
        distance,
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_boite(mut state: Boite, next: i32, alive: bool) -> Boite {
    if alive && state.passage < 1. {
        state.passage = (state.passage + (1_f32 / 120.) / 0.36).min(1.);
    }
    if next != state.rapport {
        if alive && state.passage >= 1. {
            state.precedent = state.rapport;
            state.passage = 0.
        }
        state.rapport = next
    }
    state
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_couple(rpm: f32) -> f32 {
    if rpm < 7000. {
        mix(0.62, 0.86, (rpm - 4000.) / 3000.)
    } else if rpm < 10500. {
        mix(0.86, 1., (rpm - 7000.) / 3500.)
    } else {
        mix(1., 0.88, ((rpm - 10500.) / 2300.).clamp(0., 1.))
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_moteur(mut p: Moteur, gaz: f32, dt: f32) -> Moteur {
    let pointe = [27., 40., 52., 63., 75., 86.];
    let tours = |gear: i32| 4000. + 8800. * p.vitesse / pointe[(gear - 1) as usize];
    p.rapport = p.rapport.clamp(1, 6);
    p.coupure = (p.coupure - dt).max(0.);
    if p.coupure == 0. {
        let old = p.rapport;
        if old < 6 && tours(old) >= 12300. {
            p.rapport += 1
        } else if old > 1 && tours(old - 1) < 11000. {
            p.rapport -= 1
        }
        if p.rapport != old {
            p.coupure = 0.08
        }
    }
    let lie = tours(p.rapport);
    let depart = if p.rapport == 1 {
        add_product(6300., gaz, 4000.)
    } else {
        0.
    };
    let goal = lie.max(depart).clamp(4000., 13000.);
    let tau = if depart > lie { 0.09 } else { 0.05 };
    p.regime = add_product(goal - p.regime, 1. - (-dt / tau).exp(), p.regime);
    p.acceleration = if p.coupure > 0. || lie >= 12800. {
        0.
    } else {
        gaz * 13. * (27. / pointe[(p.rapport - 1) as usize]).powf(0.8) * bitume_couple(p.regime)
    };
    p
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_pas_communs(screen: i32, due: i32, started: bool) -> i32 {
    let diff = due as i64 - screen as i64;
    if diff.abs() > 4 || due <= 0 && !started {
        return due.max(0);
    }
    if diff.abs() > 1 {
        screen.saturating_add(diff.signum() as i32).max(0)
    } else {
        screen
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_echeance(start: f64, target: f64, hz: i64) -> f64 {
    if hz < 1 || !target.is_finite() || target <= start {
        start
    } else {
        target.min(start + 0.75 / hz as f64)
    }
}
