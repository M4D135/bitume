/* Le pilote et le public utilisent les mêmes profils, une seule fois par page. */
globalThis.FerroHuman.install(globalThis.RADE ||= {}, {body: true});
