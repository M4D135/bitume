//! Adaptateur du contexte JavaScriptCore déjà ouvert par le client Mac.
//! Lumière et coefficients des filtres de la chaîne de traction.
use std::ffi::{c_char, c_void};
use std::ptr::null_mut;
type Objet = *mut c_void;
type Appel = unsafe extern "C" fn(Objet, Objet, Objet, usize, *const Objet, *mut Objet) -> Objet;
#[link(name = "JavaScriptCore", kind = "framework")]
unsafe extern "C" {
    fn JSContextGetGlobalObject(ctx: Objet) -> Objet;
    fn JSStringCreateWithUTF8CString(texte: *const c_char) -> Objet;
    fn JSStringRelease(s: Objet);
    fn JSObjectMakeFunctionWithCallback(ctx: Objet, nom: Objet, fonction: Appel) -> Objet;
    fn JSObjectSetProperty(
        ctx: Objet,
        objet: Objet,
        nom: Objet,
        valeur: Objet,
        options: u32,
        erreur: *mut Objet,
    );
    fn JSValueIsNumber(ctx: Objet, valeur: Objet) -> bool;
    fn JSValueToNumber(ctx: Objet, valeur: Objet, erreur: *mut Objet) -> f64;
    fn JSValueMakeNumber(ctx: Objet, valeur: f64) -> Objet;
    fn JSValueMakeUndefined(ctx: Objet) -> Objet;
    fn JSObjectMakeArray(ctx: Objet, n: usize, valeurs: *const Objet, erreur: *mut Objet) -> Objet;
}
unsafe extern "C" fn astre(
    ctx: Objet,
    _fonction: Objet,
    _this: Objet,
    n: usize,
    args: *const Objet,
    erreur: *mut Objet,
) -> Objet {
    // JavaScriptCore garantit le contexte et les n valeurs pour la durée de l'appel.
    unsafe {
        if n != 8 || args.is_null() {
            return JSValueMakeUndefined(ctx);
        }
        let arguments = std::slice::from_raw_parts(args, n);
        let mut nombres = [f64::NAN; 8];
        for (sortie, &valeur) in nombres.iter_mut().zip(arguments) {
            if JSValueIsNumber(ctx, valeur) {
                *sortie = JSValueToNumber(ctx, valeur, null_mut());
            }
        }
        let [op, a, b, c, x, y, z, w] = nombres;
        let mut donnees = [0.; 10];
        donnees[..4].copy_from_slice(&[x, y, z, w]);
        super::soleil::commande(op as u32, a, b, c, &mut donnees);
        let resultat = donnees.map(|v| JSValueMakeNumber(ctx, v));
        JSObjectMakeArray(ctx, resultat.len(), resultat.as_ptr(), erreur)
    }
}
unsafe extern "C" fn amortissement(
    ctx: Objet,
    _fonction: Objet,
    _this: Objet,
    n: usize,
    args: *const Objet,
    erreur: *mut Objet,
) -> Objet {
    // La valeur d'entrée n'est lue que pendant l'appel synchrone.
    unsafe {
        if n != 1 || args.is_null() || !JSValueIsNumber(ctx, *args) {
            return JSValueMakeUndefined(ctx);
        }
        let dt = JSValueToNumber(ctx, *args, null_mut());
        let coefficients = super::conduite::Filtres::calculer(dt);
        let valeurs = coefficients.0.map(|x| JSValueMakeNumber(ctx, x));
        JSObjectMakeArray(ctx, valeurs.len(), valeurs.as_ptr(), erreur)
    }
}
/// # Safety
/// Le contexte doit être celui de l'hôte p65, vivant et sur son propre thread.
/// Aucune référence au contexte n'est conservée après le retour.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn bitume_lumiere(ctx: Objet) -> bool {
    if ctx.is_null() {
        return false;
    }
    unsafe {
        let global = JSContextGetGlobalObject(ctx);
        for (nom, fonction) in [
            (c"ferroSoleil", astre as Appel),
            (c"ferroAmortissement", amortissement as Appel),
        ] {
            let nom = JSStringCreateWithUTF8CString(nom.as_ptr());
            let appel = JSObjectMakeFunctionWithCallback(ctx, nom, fonction);
            let mut erreur = null_mut();
            if !appel.is_null() {
                JSObjectSetProperty(ctx, global, nom, appel, 0, &mut erreur);
            }
            JSStringRelease(nom);
            if appel.is_null() || !erreur.is_null() {
                return false;
            }
        }
        true
    }
}
