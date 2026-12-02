# Essais intermédiaires

La branche de réception 0.2.404 portait le commit `db1dfd0`. La météo dans un banc isolé tentait de lire un masque absent, le décor froid a pris 150,1 ms pour un budget de 150 ms et le démarrage WebGPU a atteint la limite de durée du job. Les autres doubles incomplets relevés pendant les modifications locales ont été corrigés. Les seuils restent identiques. Les sorties de GitHub précisent chaque échec. [Première qualification](github-404.json).

La comparaison des fenêtres de Route sans fin avec le témoin a trouvé deux effectifs d’insectes juste sous ×100. La 0.2.405 ajoute une bande de réserve aux habitats actifs de ces fenêtres. Le reçu faune conserve les deux populations initiales et la relecture. [Réception faune](../faune/RECEPTION.md).

La réception des images a écarté les couronnes à facettes pleines, les traits d'ombre des brins et les contacts entre les pneus et le corps du porteur. Les [captures de l’herbe](../peuplements/PRAIRIE-OMBRES.json) et les [contrôles du stand](../atelier/RECEPTION.md) donnent les conditions de reproduction.

[Candidat aux couronnes pleines](foret-aplats.jpg) · [Candidat aux ombres de brins étirées](prairie-ombres-dynamiques.jpg) · [Même vue en 0.2.405](prairie-ombres-statiques.jpg).

## Première qualification 0.2.405 sur main

Le lot 2 de main a mesuré 152,0 ms sur les Cimes et 154 ms au Val-Brûlé pour un budget de 150 ms. Ces deux tests construisent le décor en processus Node avec les seuls modules carène, circuit et décor. La même paire de tests avait réussi sur la branche candidate au même commit. Sur main, le démarrage logiciel WebGPU a atteint la fin des commandes GPU en 285 s avec 12 voitures. La branche candidate avait terminé cette étape en 33,4 s au même commit. Le temps de départ sur ces runners demeure variable. Le relevé informatif sur le runner de Chrome a donné 145,8 ms au Val-Brûlé et 168,9 ms sur les Cimes. Ces nombres proviennent d’un autre processus que les deux tests à seuil. [Chronologie et relevé du runner](../bilan-github.log). [Cimes sur main](main-essai-1-decor-allocation.log) · [Val-Brûlé sur main](main-essai-1-decor.log) · [Cimes sur la candidate](candidate-decor-allocation.log) · [Val-Brûlé sur la candidate](candidate-decor.log).

La reprise ciblée a validé le lot de 73 suites et le bilan de 290 suites au même commit. Le départ WebGPU et les trois autres lots restent ceux de la première tentative. [Premier passage sur main](github-main-405-tentative-1.json) · [Qualification complète](../GITHUB.json).
