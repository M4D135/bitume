//! Même banc que soleil-ref.mjs avec le moteur JavaScriptCore du client Mac.
#[cfg(not(target_os = "macos"))]
fn main() {
    eprintln!("JavaScriptCore de macOS requis");
    std::process::exit(2)
}
#[cfg(target_os = "macos")]
fn main() {
    mac::comparer()
}
#[cfg(target_os = "macos")]
mod mac {
    use std::{
        ffi::{CString, c_char, c_void},
        fs,
        path::Path,
        ptr::null_mut,
    };
    type Objet = *mut c_void;
    #[link(name = "JavaScriptCore", kind = "framework")]
    unsafe extern "C" {
        fn JSGlobalContextCreate(classe: Objet) -> Objet;
        fn JSGlobalContextRelease(contexte: Objet);
        fn JSStringCreateWithUTF8CString(texte: *const c_char) -> Objet;
        fn JSStringRelease(chaine: Objet);
        fn JSEvaluateScript(
            contexte: Objet,
            source: Objet,
            this: Objet,
            url: Objet,
            ligne: i32,
            exception: *mut Objet,
        ) -> Objet;
        fn JSObjectGetTypedArrayByteLength(
            contexte: Objet,
            obj: Objet,
            exception: *mut Objet,
        ) -> usize;
        fn JSObjectGetTypedArrayBytesPtr(
            contexte: Objet,
            obj: Objet,
            exception: *mut Objet,
        ) -> *const u8;
    }
    fn mesurer(module: &str, banc: &str, natif: bool) -> Vec<u8> {
        let src = CString::new(format!(
            r#"
    function atob(s){{
        const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
        let sortie='',reste=0,bits=0;
        for(const c of s){{
            if(c==='=')break;
            reste=(reste<<6)|alphabet.indexOf(c);bits+=6;
            if(bits>=8){{bits-=8;sortie+=String.fromCharCode((reste>>>bits)&255);}}
        }}
        return sortie;
    }}
    {module}
    {banc}
    new Float64Array(mesures)
    "#
        ))
        .unwrap();
        // L'évaluation est synchrone. La vue est copiée avant tout autre appel
        // JavaScriptCore et avant de libérer son contexte.
        unsafe {
            let ctx = JSGlobalContextCreate(null_mut());
            assert!(!ctx.is_null());
            if natif {
                assert!(bitume::soleil_jsc::bitume_lumiere(ctx));
            }
            let mut erreur = null_mut();
            let texte = JSStringCreateWithUTF8CString(src.as_ptr());
            let v = JSEvaluateScript(ctx, texte, null_mut(), null_mut(), 1, &mut erreur);
            assert!(!v.is_null() && erreur.is_null(), "Échec de l'évaluation");
            let n = JSObjectGetTypedArrayByteLength(ctx, v, &mut erreur);
            assert!(n > 0 && n.is_multiple_of(8));
            let octets = JSObjectGetTypedArrayBytesPtr(ctx, v, &mut erreur);
            assert!(erreur.is_null() && !octets.is_null());
            let copie = std::slice::from_raw_parts(octets, n).to_vec();
            JSStringRelease(texte);
            JSGlobalContextRelease(ctx);
            copie
        }
    }
    pub fn comparer() {
        let args: Vec<_> = std::env::args_os().collect();
        if args[1] == "--traction" || args[1] == "--essieux" {
            let (cas, taille) = if args[1] == "--traction" {
                ("traction et adhérence", 60)
            } else {
                ("charges, forces, glisse, gomme, usure et direction", 30)
            };
            let fichier = |nom: &str| fs::read_to_string(Path::new(&args[2]).join(nom)).unwrap();
            let a = mesurer(&fichier("temoin.js"), "", false);
            let b = mesurer(&fichier("rust.js"), "", true);
            assert_eq!(a.len(), 16384 * taille * 8);
            assert_eq!(b.len(), a.len());
            let mut n = 0;
            let mut champs = vec![0usize; taille];
            for (i, (x, y)) in a.chunks_exact(8).zip(b.chunks_exact(8)).enumerate() {
                if x != y {
                    if n < 4 {
                        println!(
                            "pas {}, champ {}, {} contre {}",
                            i / taille,
                            i % taille,
                            f64::from_le_bytes(x.try_into().unwrap()),
                            f64::from_le_bytes(y.try_into().unwrap())
                        );
                    }
                    champs[i % taille] += 1;
                    n += 1;
                }
            }
            println!(
                "BITUME {cas}, JavaScriptCore, 16 384 pas, {} valeurs, {n} différences",
                a.len() / 8
            );
            assert_eq!(n, 0, "par champ {champs:?}");
            return;
        }
        let source = include_str!("../../controles/soleil-ref.mjs");
        let banc = &source
            [source.find("const s=BITUME").unwrap()..source.find("writeFileSync(process").unwrap()];
        let a = mesurer(
            &fs::read_to_string(Path::new(&args[1]).join("src/soleil.js")).unwrap(),
            banc,
            false,
        );
        let b = mesurer(&fs::read_to_string(&args[2]).unwrap(), banc, true);
        assert_eq!(a.len(), 334080 * 8);
        assert_eq!(b.len(), a.len());
        let mut ecarts = [0; 20];
        let mut max = 0_f64;
        let mut f32 = 0;
        for (i, (x, y)) in a.chunks_exact(8).zip(b.chunks_exact(8)).enumerate() {
            let x = f64::from_le_bytes(x.try_into().unwrap());
            let y = f64::from_le_bytes(y.try_into().unwrap());
            if x.to_bits() != y.to_bits() {
                let j = i % 1044;
                ecarts[if j < 12 { j } else { 12 + (j - 12) % 8 }] += 1;
                max = max.max((x - y).abs());
                f32 += usize::from(x as f32 != y as f32);
            }
        }
        let n: usize = ecarts.iter().sum();
        println!(
            "BITUME lumière sous JavaScriptCore, {n} écarts f64 sur 334080, {f32} écarts f32, maximum absolu {max:e}"
        );
        println!("Distribution par champ {ecarts:?}");
        if n != 0 {
            std::process::exit(1);
        }
    }
}
