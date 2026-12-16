/* Ancien point d'entrée du corps pour les scripts d'analyse. */
(globalThis.FerroHuman || require('./world/ferro-human.js')).install(globalThis.RADE ||= {}, {body: true});
