/* Ancien point d'entrée de la tête seule pour les scripts d'analyse. */
(globalThis.FerroHuman || require('./world/ferro-human.js')).install(globalThis.RADE ||= {}, {body: false});
