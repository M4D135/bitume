//! Compression des archives.
pub fn deflater(brut: &[u8], niveau: u8) -> Vec<u8> {
    miniz_oxide::deflate::compress_to_vec(brut, niveau)
}
