//! Traduction des passes Metal de Rendu.hpp, Composition.hpp et Affichage.hpp.
//! Les structures partagées sont contrôlées des deux côtés de l'interface.
use crate::composition::{Passes, Perspective, Vue};
use ferro_rendu::{
    PLEIN_ECRAN, V4,
    metal::{api::*, *},
};
use std::mem::size_of;

#[repr(C)]
struct Cibles<'a> {
    cmd: Commande<'a>,
    ombre: Image<'a>,
    reflet_z: Image<'a>,
    arriere_z: Image<'a>,
    z: Image<'a>,
    profondeur_lue: Image<'a>,
    couleur: Image<'a>,
    destination: Image<'a>,
    reflet: Image<'a>,
    gauche: Image<'a>,
    droite: Image<'a>,
    n: i32,
    mode: i32,
    lire: bool,
    controle: bool,
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_passe(p: &Cibles<'_>) -> Brut {
    let Some(cmd) = p.cmd.get() else {
        return std::ptr::null_mut();
    };
    let d = MTLRenderPassDescriptor::renderPassDescriptor();
    let dep = d.depthAttachment();
    let ombre = p.mode == 1;
    let principale = p.mode == 0;
    let z = match p.mode {
        1 => p.ombre,
        2 => p.reflet_z,
        3 | 4 => p.arriere_z,
        _ => p.z,
    };
    dep.setTexture(z.get());
    dep.setLoadAction(MTLLoadAction::Clear);
    dep.setClearDepth(if ombre { 1. } else { 0. });
    dep.setStoreAction(if ombre {
        MTLStoreAction::Store
    } else {
        MTLStoreAction::DontCare
    });
    if principale && p.lire {
        if p.n == 1 {
            dep.setTexture(p.profondeur_lue.get());
            dep.setStoreAction(MTLStoreAction::Store)
        } else {
            dep.setResolveTexture(p.profondeur_lue.get());
            dep.setStoreAction(MTLStoreAction::MultisampleResolve);
            dep.setDepthResolveFilter(MTLMultisampleDepthResolveFilter::Sample0);
        }
    }
    if !ombre {
        let c = couleur(&d);
        let cible = match p.mode {
            2 => p.reflet,
            3 => p.gauche,
            4 => p.droite,
            _ if p.n > 1 => p.couleur,
            _ => p.destination,
        };
        c.setTexture(cible.get());
        if p.controle && p.mode == 2 {
            c.setLoadAction(MTLLoadAction::Clear);
            c.setClearColor(MTLClearColor {
                red: 1.,
                green: 0.,
                blue: 1.,
                alpha: 1.,
            });
        } else {
            c.setLoadAction(MTLLoadAction::DontCare)
        }
        if principale && p.n > 1 {
            c.setStoreAction(MTLStoreAction::MultisampleResolve);
            c.setResolveTexture(p.destination.get())
        } else {
            c.setStoreAction(MTLStoreAction::Store)
        }
    }
    transferer(cmd.renderCommandEncoderWithDescriptor(&d))
}
#[repr(C)]
struct Carte<'a> {
    image: Image<'a>,
    rect: V4,
}
#[repr(C)]
struct Raccord {
    vue: Perspective,
    avant: Perspective,
    effets: V4,
}
#[repr(C)]
struct Composition<'a> {
    cmd: Commande<'a>,
    sortie: Image<'a>,
    scene: Image<'a>,
    lecture: Image<'a>,
    ombre: Image<'a>,
    intermediaire: Image<'a>,
    precedente: Image<'a>,
    vitrine: Programme<'a>,
    composite: Programme<'a>,
    copie: Programme<'a>,
    panneaux: Programme<'a>,
    plan: i32,
    avant: i32,
    dernier: f32,
    sol: f32,
    options: Passes,
}
const _: () = {
    assert!(size_of::<Carte>() == 32);
    assert!(size_of::<Vue>() == 1024);
    assert!(size_of::<Perspective>() == 80);
    assert!(size_of::<Raccord>() == 176);
    assert!(size_of::<Composition>() == 112);
    assert!(size_of::<Cibles>() == 104);
};
unsafe fn panneaux(enc: &Encodeur, data: *const Carte<'_>, n: usize) -> bool {
    if n == 0 {
        return true;
    }
    if data.is_null() || n > isize::MAX as usize / size_of::<Carte>() {
        return false;
    }
    // L'hôte maintient les cartes dans l'ordre de la liste de dessin.
    for q in unsafe { std::slice::from_raw_parts(data, n) } {
        let Some(t) = q.image.get() else { return false };
        unsafe { carte(enc, t, &q.rect) }
    }
    true
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_panneaux(enc: Passe<'_>, data: *const Carte<'_>, n: usize) -> bool {
    let Some(e) = enc.get() else { return false };
    unsafe { panneaux(e, data, n) }
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_composer(
    c: &Composition<'_>,
    v: &Vue,
    avant: &mut Perspective,
    data: *const Carte<'_>,
    n: usize,
) -> bool {
    let Some(scene) = c.scene.get() else {
        return false;
    };
    let Some(sortie) = c.sortie.get() else {
        return false;
    };
    let vue = Perspective::from(v);
    let maintenant = v.temps.0[2];
    let taa = c.options.taa;
    let history = c
        .precedente
        .get()
        .filter(|_| taa && vue.compatible(avant, maintenant, c.dernier, c.plan, c.avant));
    let mut raccord = Raccord {
        vue,
        avant: *avant,
        effets: V4([0., f32::from(history.is_some()), c.sol, 0.]),
    };
    if c.options.ssr {
        raccord.effets.0[0] = v.temps.0[3]
    }
    let Some(dst) = (if taa {
        c.intermediaire.get()
    } else {
        Some(sortie)
    }) else {
        return false;
    };
    let Some(mut enc) = Dessin::ouvrir(c.cmd, &cible_simple(dst)) else {
        return false;
    };
    if taa || c.options.ssr || c.options.contrejour {
        let Some(p) = (if c.options.contrejour {
            c.vitrine
        } else {
            c.composite
        })
        .get() else {
            return false;
        };
        enc.setRenderPipelineState(p);
        let Some(depth) = c.lecture.get() else {
            return false;
        };
        // La vue occupe 1 024 octets et le raccord 176, comme dans Composition.metal.
        unsafe {
            if c.options.contrejour {
                constantes(&enc, false, 1, v);
                enc.setFragmentTexture_atIndex(c.ombre.get(), 3)
            }
            constantes(&enc, false, 0, &raccord);
            ecran(&enc, &[scene, depth, history.unwrap_or(scene)], 3);
        }
    } else {
        let Some(p) = c.copie.get() else { return false };
        enc.setRenderPipelineState(p);
        unsafe { carte(&enc, scene, &PLEIN_ECRAN) }
    }
    if taa {
        drop(enc);
        let Some(next) = Dessin::ouvrir(c.cmd, &cible_simple(sortie)) else {
            return false;
        };
        enc = next;
        let Some(p) = c.copie.get() else { return false };
        enc.setRenderPipelineState(p);
        unsafe { carte(&enc, dst, &PLEIN_ECRAN) }
        *avant = vue;
    }
    let Some(p) = c.panneaux.get() else {
        return false;
    };
    enc.setRenderPipelineState(p);
    unsafe { panneaux(&enc, data, n) }
}
#[repr(C)]
struct Partage<'a> {
    cmd: Commande<'a>,
    sortie: Image<'a>,
    fond: Image<'a>,
    programme: Programme<'a>,
    profondeur: Profondeur<'a>,
    ecrans: [Image<'a>; 4],
    joueurs: usize,
    colonnes: usize,
    lignes: usize,
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_assembler(c: &Partage<'_>, data: *const Carte<'_>, n: usize) -> bool {
    let Some(sortie) = c.sortie.get() else {
        return false;
    };
    if !(2..=4).contains(&c.joueurs) || c.colonnes == 0 || c.lignes == 0 {
        return false;
    }
    let d = cible_simple(sortie);
    let col = couleur(&d);
    col.setLoadAction(MTLLoadAction::Clear);
    col.setClearColor(MTLClearColor {
        red: 0.022,
        green: 0.016,
        blue: 0.012,
        alpha: 1.,
    });
    let z = d.depthAttachment();
    z.setTexture(c.fond.get());
    z.setLoadAction(MTLLoadAction::DontCare);
    z.setStoreAction(MTLStoreAction::DontCare);
    let Some(enc) = Dessin::ouvrir(c.cmd, &d) else {
        return false;
    };
    let Some(p) = c.programme.get() else {
        return false;
    };
    enc.setRenderPipelineState(p);
    enc.setDepthStencilState(c.profondeur.get());
    for (i, image) in c.ecrans[..c.joueurs].iter().enumerate() {
        let Some(t) = image.get() else { return false };
        unsafe { carte(&enc, t, &ferro_rendu::rectangle(i, c.colonnes, c.lignes)) }
    }
    unsafe { panneaux(&enc, data, n) }
}
#[repr(C)]
struct Chargement {
    points: Brut,
    indices: Brut,
    contour: Brut,
    triangles: Brut,
    opaques: usize,
    courts: bool,
    contour_court: bool,
    geste: bool,
}
fn charger(gpu: Gpu<'_>, data: &[[u32; 12]], cockpit: bool) -> Option<Chargement> {
    let m = crate::modele::Modele::lire(data, cockpit)?;
    let (p, i, courts) = indexer(gpu, &m.matiere)?;
    let (contour, triangles, contour_court) = if let Some(c) = &m.contour {
        let (a, b, c) = indexer(gpu, c)?;
        (Some(a), Some(b), c)
    } else {
        (None, None, false)
    };
    Some(Chargement {
        points: transferer(Some(p)),
        indices: transferer(Some(i)),
        contour: transferer(contour),
        triangles: transferer(triangles),
        opaques: m.opaques,
        courts,
        contour_court,
        geste: m.geste,
    })
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_modele(
    gpu: Gpu<'_>,
    data: *const [u32; 12],
    n: usize,
    cockpit: bool,
    out: &mut Chargement,
) -> bool {
    if data.is_null() || n > u32::MAX as usize {
        return false;
    }
    // Le vecteur de Sommet reste vivant jusqu'au retour. Alignement de 4 octets.
    let Some(m) = charger(gpu, unsafe { std::slice::from_raw_parts(data, n) }, cockpit) else {
        return false;
    };
    *out = m;
    true
}
#[repr(C)]
struct Vehicule<'a> {
    points: Tampon<'a>,
    indices: Tampon<'a>,
    contour: Tampon<'a>,
    triangles: Tampon<'a>,
    n: usize,
    opaques: usize,
    courts: bool,
    contour_court: bool,
}
const _: () = {
    assert!(size_of::<Chargement>() == 48);
    assert!(size_of::<Vehicule>() == 56);
};
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_vehicule(
    p: Passe<'_>,
    m: &Vehicule<'_>,
    objet: &[V4; 7],
    ombre: bool,
    verre: bool,
) -> bool {
    let Some(enc) = p.get() else { return false };
    if m.opaques > m.n {
        return false;
    }
    let (v, i, court, n, offset) = if ombre {
        (m.contour, m.triangles, m.contour_court, m.opaques, 0)
    } else if verre {
        (
            m.points,
            m.indices,
            m.courts,
            m.n - m.opaques,
            m.opaques * if m.courts { 2 } else { 4 },
        )
    } else {
        (m.points, m.indices, m.courts, m.opaques, 0)
    };
    if n == 0 {
        return true;
    }
    let (Some(v), Some(i)) = (v.get(), i.get()) else {
        return false;
    };
    let ty = if court {
        MTLIndexType::UInt16
    } else {
        MTLIndexType::UInt32
    };
    // Tampons de même modèle produits par bitume_modele. Les attributs du
    // sommet 1 sont distincts pour le contour et la carrosserie complète.
    unsafe {
        constantes(enc, true, 2, objet);
        enc.setVertexBuffer_offset_atIndex(Some(v), 0, 1);
        if !ombre {
            constantes(enc, false, 2, objet)
        }
        enc.drawIndexedPrimitives_indexCount_indexType_indexBuffer_indexBufferOffset(
            MTLPrimitiveType::Triangle,
            n,
            ty,
            i,
            offset,
        )
    }
    true
}
type Filtre<'a> = Id<'a, ferro_rendu::metal::Echantillonneur>;
#[repr(C)]
struct Materiaux<'a> {
    textures: [Image<'a>; 6],
    filtres: [Filtre<'a>; 2],
    z: Profondeur<'a>,
    inverse: bool,
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_materiaux(p: Passe<'_>, vue: &Vue, m: &Materiaux<'_>) {
    let Some(enc) = p.get() else { return };
    unsafe {
        constantes(enc, true, 0, vue);
        constantes(enc, false, 0, vue);
        for (i, t) in [0, 1, 3, 4, 5, 6].into_iter().zip(m.textures) {
            if let Some(t) = t.get() {
                enc.setFragmentTexture_atIndex(Some(t), i)
            }
        }
        for (i, f) in m.filtres.iter().enumerate() {
            enc.setFragmentSamplerState_atIndex(f.get(), i)
        }
    }
    enc.setDepthStencilState(m.z.get());
    enc.setFrontFacingWinding(if m.inverse {
        MTLWinding::Clockwise
    } else {
        MTLWinding::CounterClockwise
    })
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_bati(
    p: Passe<'_>,
    indices: Tampon<'_>,
    debut: usize,
    n: usize,
    portee: u32,
) {
    let (Some(e), Some(b)) = (p.get(), indices.get()) else {
        return;
    };
    unsafe {
        constantes(e, true, 3, &portee);
        e.drawIndexedPrimitives_indexCount_indexType_indexBuffer_indexBufferOffset(
            MTLPrimitiveType::Triangle,
            n,
            MTLIndexType::UInt32,
            b,
            debut * 4,
        )
    }
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_sol(p: Passe<'_>, debut: usize, n: usize) {
    if let Some(e) = p.get() {
        unsafe { e.drawPrimitives_vertexStart_vertexCount(MTLPrimitiveType::Triangle, debut, n) }
    }
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_vegetation(p: Passe<'_>, herbe: bool, debut: usize, n: usize) {
    let Some(e) = p.get() else { return };
    let (primitive, sommets) = if herbe {
        (MTLPrimitiveType::Triangle, 3 * 234)
    } else {
        (MTLPrimitiveType::TriangleStrip, 10)
    };
    unsafe {
        e.drawPrimitives_vertexStart_vertexCount_instanceCount_baseInstance(
            primitive, 0, sommets, n, debut,
        )
    }
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_lot(
    p: Passe<'_>,
    programme: Programme<'_>,
    mode: u32,
    v: *const std::ffi::c_void,
    n: usize,
) -> bool {
    let Some(e) = p.get() else { return false };
    if n == 0 {
        return true;
    }
    let (primitive, sommets, instances, pas, slot) = match mode {
        0 => (MTLPrimitiveType::Triangle, n, 1, 16, 1), // masque du miroir
        1 => (MTLPrimitiveType::TriangleStrip, 10, n, 32, 1), // arbres proches
        2 => (MTLPrimitiveType::Triangle, 6, n, 64, 1), // flammes
        3 => (MTLPrimitiveType::Triangle, 12, n, 64, 1), // traces
        4 => (MTLPrimitiveType::Triangle, 6, 1, 112, 2), // contact véhicule/sol
        _ => return false,
    };
    if n > 4096 / pas {
        return false;
    }
    let Some(ptr) = std::ptr::NonNull::new(v.cast_mut()) else {
        return false;
    };
    if let Some(prog) = programme.get() {
        e.setRenderPipelineState(prog)
    }
    if matches!(mode, 0 | 2) {
        e.setCullMode(MTLCullMode::None)
    }
    unsafe {
        e.setVertexBytes_length_atIndex(ptr, n * pas, slot);
        e.drawPrimitives_vertexStart_vertexCount_instanceCount(primitive, 0, sommets, instances)
    }
    true
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_ciel(p: Passe<'_>, z: Profondeur<'_>, programme: Programme<'_>) {
    let Some(e) = p.get() else { return };
    e.setDepthStencilState(z.get());
    if let Some(prog) = programme.get() {
        e.setRenderPipelineState(prog);
        unsafe { e.drawPrimitives_vertexStart_vertexCount(MTLPrimitiveType::Triangle, 0, 3) }
    }
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_gerbes(
    p: Passe<'_>,
    prog: Programme<'_>,
    tampon: Tampon<'_>,
    tranche: usize,
    n: usize,
) {
    let (Some(e), Some(prog)) = (p.get(), prog.get()) else {
        return;
    };
    e.setRenderPipelineState(prog);
    unsafe {
        e.setVertexBuffer_offset_atIndex(tampon.get(), tranche, 1);
        e.drawPrimitives_vertexStart_vertexCount_instanceCount(MTLPrimitiveType::Triangle, 0, 6, n)
    }
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_pluie(
    p: Passe<'_>,
    prog: Programme<'_>,
    visiere: Programme<'_>,
    z: Profondeur<'_>,
    detail: usize,
    pluie: usize,
) {
    let (Some(e), Some(prog)) = (p.get(), prog.get()) else {
        return;
    };
    e.setRenderPipelineState(prog);
    unsafe {
        e.drawPrimitives_vertexStart_vertexCount(
            MTLPrimitiveType::Triangle,
            0,
            6 * (23970 * (2 + detail) * (2 + pluie) / 16),
        )
    }
    if let Some(v) = visiere.get() {
        e.setRenderPipelineState(v);
        e.setDepthStencilState(z.get());
        unsafe {
            e.drawPrimitives_vertexStart_vertexCount(
                MTLPrimitiveType::Triangle,
                0,
                6 * 152 * (2 + detail),
            )
        }
    }
}

/// Bibliothèque complète de la piste, de la pluie et de la composition.
#[unsafe(no_mangle)]
pub extern "C" fn bitume_bibliotheque(gpu: Gpu<'_>) -> Compilation {
    compiler(gpu, &ferro_nuanceurs::bitume_metal(), None)
}
