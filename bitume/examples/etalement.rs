//! Écrit le flux de controles/etalement.cpp avec bitume_filtre_reflet.
use bitume::reflet::bitume_filtre_reflet;
use std::io::{BufWriter, Write, stdout};

fn main() -> std::io::Result<()> {
    let mut sortie = BufWriter::with_capacity(1 << 18, stdout().lock());
    let images = 32_f32.to_bits()..16777216_f32.to_bits();
    for bits in images.chain((0..=u32::MAX).step_by(1009)) {
        let filtre = bitume_filtre_reflet(f32::from_bits(bits));
        sortie.write_all(&filtre.to_le_bytes())?;
    }
    sortie.flush()
}
