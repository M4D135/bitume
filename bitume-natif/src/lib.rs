//! Applications BITUME pour Mac et Windows.

pub mod commun;
#[cfg(target_os = "macos")]
pub mod mac;
pub mod win;
