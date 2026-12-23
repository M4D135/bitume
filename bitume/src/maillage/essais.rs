use super::tas::Tas;
use super::*;

/// Nappe plane de n × n cases, un sommet par nœud.
fn nappe(n: u32) -> (Vec<Sommet>, Vec<u32>) {
    let sommets = (0..=n)
        .flat_map(|j| (0..=n).map(move |i| (i, j)))
        .map(|(i, j)| Sommet {
            x: i as f32 * 0.05,
            z: j as f32 * 0.05,
            ny: 1.,
            a: 1.,
            ..Default::default()
        })
        .collect();
    let indices = (0..n)
        .flat_map(|j| (0..n).map(move |i| j * (n + 1) + i))
        .flat_map(|a| [a, a + n + 1, a + n + 2, a, a + n + 2, a + 1])
        .collect();
    (sommets, indices)
}

#[test]
fn une_nappe_plane_se_reduit_a_ses_coins() {
    let (s, i) = nappe(8);
    let e = alleger(&s, &i, &ETAGES_VOITURE, true, 0, SEMIS);
    assert_eq!(e.len(), 12);
    assert_eq!(e[0].indices.len(), 6);
    for coin in [0, 8, 72, 80] {
        assert!(e[0].indices.contains(&coin));
    }
    assert!(e[0].ecart <= 0.0003 && e[0].disparue == 0.);
}
#[test]
fn le_nombre_de_fils_ne_change_rien() {
    let (mut s, mut i) = nappe(6);
    for k in 1..5 {
        let (autres, triangles) = nappe(3 + k);
        let base = s.len() as u32;
        s.extend(autres.into_iter().map(|v| Sommet {
            y: k as f32 * 0.002,
            ..v
        }));
        i.extend(triangles.into_iter().map(|t| t + base));
    }
    let seul = alleger(&s, &i, &ETAGES_VOITURE, true, 1, SEMIS);
    for fils in [0, 2, 9] {
        assert_eq!(alleger(&s, &i, &ETAGES_VOITURE, true, fils, SEMIS), seul);
    }
}
#[test]
fn une_miette_disparait_et_le_dit() {
    let (mut s, i) = nappe(1);
    for v in &mut s {
        v.x *= 0.03;
        v.z *= 0.03;
    }
    let e = alleger(&s, &i, &ETAGES_OMBRE, false, 1, SEMIS);
    assert_eq!((e[0].indices.len(), e[0].disparue), (6, 0.));
    assert!(e[1].indices.is_empty() && e[1].disparue > 0.002);
}
#[test]
fn entrees_vides_ou_fausses() {
    let (s, _) = nappe(1);
    assert!(alleger(&s, &[0, 1, 2], &[], true, 1, SEMIS).is_empty());
    for i in [&[][..], &[0, 1], &[0, 1, 1], &[0, 1, 9]] {
        let e = alleger(&s, i, &ETAGES_OMBRE, true, 2, SEMIS);
        assert_eq!(e, vec![EtageAllege::default(); 2]);
    }
}
#[test]
fn un_indice_en_trop_est_ignore() {
    let (s, mut i) = nappe(3);
    let attendu = alleger(&s, &i, &ETAGES_VOITURE, true, 1, SEMIS);
    i.push(9999);
    assert_eq!(alleger(&s, &i, &ETAGES_VOITURE, true, 1, SEMIS), attendu);
}
#[test]
fn la_file_rend_le_moindre_cout() {
    let mut t = Tas::default();
    for k in 0..200u32 {
        t.poser(((k * 73 % 41) as f32, k % 7, k, 0));
    }
    let sortie: Vec<_> = std::iter::from_fn(|| t.tirer()).collect();
    assert_eq!(sortie.len(), 200);
    assert!(sortie.windows(2).all(|p| p[0] < p[1]));
}
