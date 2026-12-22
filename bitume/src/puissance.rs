//! Puissance 1,12 utilisée par le choc roue contre roue. Le paramètre est
//! une vitesse normalisée. Les deux composantes conservent les bits perdus
//! par la réduction d'argument avant l'arrondi final en binaire64.
#[derive(Clone, Copy)]
struct Double(f64, f64);
impl Double {
    fn scalaire(x: f64) -> Self {
        Self(x, 0.)
    }
    fn somme(a: f64, b: f64) -> Self {
        let h = a + b;
        let d = h - a;
        Self(h, (a - (h - d)) + (b - d))
    }
    fn add(self, b: Self) -> Self {
        let c = Self::somme(self.0, b.0);
        Self::somme(c.0, c.1 + (self.1 + b.1))
    }
    fn neg(self) -> Self {
        Self(-self.0, -self.1)
    }
    fn mul(self, b: Self) -> Self {
        let h = self.0 * b.0;
        let r = self.0.mul_add(b.0, -h);
        Self::somme(h, r + (self.0 * b.1 + self.1 * b.0))
    }
    fn div(self, b: Self) -> Self {
        let q = Self::scalaire(self.0 / b.0);
        let r = self.add(q.mul(b).neg());
        Self::somme(q.0, r.0 / b.0)
    }
}
pub fn choc(x: f64) -> f64 {
    if x == 0. || x == 1. {
        return x;
    }
    if !x.is_finite() || !(0. ..=1.).contains(&x) {
        return f64::NAN;
    }
    let c = Double::scalaire;
    let ln2 = Double(std::f64::consts::LN_2, 2.3190468138462996e-17);
    let e = ((x.to_bits() >> 52) as i32) - 1023;
    if e < -960 {
        return 0.;
    }
    let mut m = f64::from_bits((x.to_bits() & ((1u64 << 52) - 1)) | (1023u64 << 52));
    let mut k = e;
    if m > std::f64::consts::SQRT_2 {
        m *= 0.5;
        k += 1;
    }
    // ln(m) = 2 atanh((m-1)/(m+1)), |z| <= 0.172.
    let z = c(m - 1.).div(Double::somme(m, 1.));
    let z2 = z.mul(z);
    let mut p = c(0.);
    for n in (0..22).rev() {
        p = p.mul(z2).add(c(2.).div(c((2 * n + 1) as f64)));
    }
    let y = p.mul(z).add(ln2.mul(c(k as f64))).mul(c(1.12));
    let j = (y.0 / std::f64::consts::LN_2).round() as i32;
    let r = y.add(ln2.mul(c(-(j as f64))));
    let mut a = c(1.);
    for n in (1..=23).rev() {
        a = c(1.).add(a.mul(r).div(c(n as f64)));
    }
    if j < -1022 {
        return a.0
            * f64::from_bits(((j + 1023 + 64) as u64) << 52)
            * f64::from_bits((1023u64 - 64) << 52);
    }
    a.0 * f64::from_bits(((j + 1023) as u64) << 52)
}

#[test]
fn arrondi_des_impulsions() {
    assert_eq!(choc(0.), 0.);
    assert_eq!(choc(1.), 1.);
    let mut x = 1_u32;
    let (mut puissance, mut impulsion, mut simple) = (0, 0, 0);
    for _ in 0..100_000 {
        x = x.wrapping_mul(1664525).wrapping_add(1013904223);
        let u = x as f64 / 4294967296.;
        let a = choc(u);
        let b = u.powf(1.12);
        puissance += usize::from(a != b);
        assert!(a.to_bits().abs_diff(b.to_bits()) <= 1);
        let (p, q) = (3.2 + 6.2 * a, 3.2 + 6.2 * b);
        impulsion += usize::from(p != q);
        simple += usize::from(p as f32 != q as f32);
    }
    println!(
        "100000 valeurs face à powf, écarts de puissance {puissance}, impulsions f64 {impulsion}, f32 {simple}"
    );
    assert_eq!(simple, 0);
}
