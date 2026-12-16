/* BITUME — réglages des 46 couches de la bibliothèque WebGPU.
   Chaque famille choisit son niveau le plus fin et son échelle dans le monde.
   0.2.512 (15/12/2026) : FERRO 0.3.91 range les couches en groupes de résolution, trois définitions au plus ; une
   matière réduite n'occupe plus que sa définition. Au réglage par défaut, un seul groupe, comme avant. */
(function(B){
  'use strict';
  const groupes = [
    ['piste','Asphalte et gravier',[43]], // seconde lecture du gravier dans la chaussée
    ['terrain','Sol, roche et neige',[0,1,2,3,4,5,14,44,45,46]],
    ['bois','Feuilles et écorces',[6,7,8,9,41,42]],
    ['roues','Pneus et plastiques',[15,16]],
    ['tissu','Cuir et textiles',[19,20,21,34,35,36,37]],
    ['metal','Métaux et carbone',[17,18,22,23,31,32,33]],
    ['decor','Façades, dalles et bois',[10,11,12,13,24,25,26,27,28,29,30,38,39,40]]
  ];
  // Clés persistées des profils de BITUME. La clé 43 appartient au granulat depuis
  // la première version du panneau. Elle doit rester indépendante de la litière.
  const noms = ['Sable','Terre','Roche','Prairie','Gravier','Neige','Écorce en plaques','Écorce fissurée',
    'Feuilles','Aiguilles de pin','Enduit','Moellons','Pierre de taille','Tuiles canal','Calcaire',
    'Gomme des pneus','Plastique grainé','Acier galvanisé','Fibre de carbone','Suédine','Harnais',
    'Combinaison','Inox brossé','Inox poli','Béton','Dalles calcaires','Pavés','Brique','Bois grisé',
    'Planches','Bois peint','Aluminium brossé','Acier rouillé','Tôle peinte','Denim','Jersey','Laine',
    'Cuir grainé','Zinc','Ardoise','Tuiles de Marseille','Palmier','Olivier','Granulat du bitume',
    'Litière forestière','Argile ocre','Sable corallien'];
  // FERRO place le granulat virtuel après toutes les vraies couches, dont les
  // trois nouvelles (43 à 45). Seuls le plan GPU et les motifs utilisent cet ordre.
  const couchesGPU=noms.length-1;
  const lecture=i=>i===43?couchesGPU:i>43?i-1:i;
  const borner=(v,d,min,max)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):d;
  const taille=v=>Number.isSafeInteger(v)&&v>=64&&Number.isInteger(Math.log2(v))?v:0;
  // Deux tableaux RGBA8 avec tous leurs niveaux : le catalogue entier à une seule définition.
  function octets(n){
    return couchesGPU*8*(4*n*n-1)/3;
  }
  // 0.2.512 (15/12/2026) : octets d'un groupe de couches à une définition (couleur et détail, tous leurs niveaux).
  // Une couche de chaque, cuite à la source, est aussi la mémoire temporaire d'un changement.
  function octetsGroupe(n,couches){
    return couches*8*(4*n*n-1)/3;
  }
  // 0.2.512 (15/12/2026) : plan de résidence de FERRO 0.3.91 (FRenderWebGPU.materialResidence) quand le moteur WebGPU
  // est chargé ; sinon la même règle, recopiée ici (verifications/textures.test.mjs compare les deux). Chaque couche
  // réside à la puissance de deux qui contient sa limite (16 à la source), la couche 4 au moins à celle du granulat.
  // Au-delà de trois définitions, la source reste et deux autres sont choisies au moindre total d'octets.
  function residence(layers,size,limite=8192){
    const moteur=globalThis.FRenderWebGPU?.materialResidence;
    if(moteur){
      const p=moteur({size,layers},Math.max(size,limite));
      return {definitions:p.groups.map(g=>({taille:g.size,couches:g.layers.slice(),octets:g.bytes})),octets:p.bytes,residentes:Array.from(p.resident)};
    }
    const ajuste=v=>Math.min(size,Math.max(16,2**Math.ceil(Math.log2(v)))),borne=v=>Number.isFinite(v)?Math.max(1,Math.min(size,v)):size;
    const voulu=Array.from({length:couchesGPU},(_,i)=>ajuste(borne(layers[i]?.size)));
    voulu[4]=Math.max(voulu[4],ajuste(borne(layers[couchesGPU]?.size)));
    const tailles=[...new Set(voulu)].sort((a,b)=>b-a),nombre=n=>voulu.filter(w=>w===n).length;
    const cout=choix=>tailles.reduce((somme,n)=>somme+octetsGroupe(Math.min(...choix.filter(c=>c>=n)),nombre(n)),0);
    let choix=tailles.slice(0,3),meilleur=cout(choix);
    if(tailles.length>3)for(let a=1;a<tailles.length;a++)for(let b=a+1;b<tailles.length;b++){
      const essai=[tailles[0],tailles[a],tailles[b]],o=cout(essai);
      if(o<meilleur){meilleur=o;choix=essai;}
    }
    const residentes=voulu.map(n=>Math.min(...choix.filter(c=>c>=n)));
    const definitions=choix.map(n=>{const couches=[];residentes.forEach((r,i)=>{if(r===n)couches.push(i);});return {taille:n,couches,octets:octetsGroupe(n,couches.length)};});
    return {definitions,octets:definitions.reduce((somme,d)=>somme+d.octets,0),residentes};
  }
  function normaliser(v){
    const t=v||{}, proche=borner(t.proche,5,0,500);
    const r={source:taille(t.source),filtre:[1,2,4,8,16].includes(t.filtre)?t.filtre:0,
      budget:t.budget===-1?-1:t.budget>=128&&t.budget<=8192?taille(t.budget):0,proche,loin:borner(t.loin,Math.max(proche+1,120),proche+1,5000),familles:{},couches:{}};
    const detail=f=>({taille:taille(f.taille),motif:borner(f.motif,100,25,400),
        pres:borner(f.pres,0,-2,3),loin:borner(f.loin,0,-2,3)});
    for(const [cle] of groupes){
      const f=t.familles?.[cle]||{};
      r.familles[cle]=detail(f);
    }
    for(let i=0;i<noms.length;i++)if(t.couches?.[i])r.couches[i]=detail(t.couches[i]);
    return r;
  }
  function machine(rendu,modeste,mobile){
    const nav=globalThis.navigator||{};
    mobile=mobile||!!nav.userAgentData?.mobile||/Android|iPhone|iPad/i.test(nav.userAgent||'');
    const memoire=nav.deviceMemory||(mobile?3:nav.hardwareConcurrency>=8?8:4);
    return {limite:rendu?.gpu?.device?.limits?.maxTextureDimension2D||8192,modeste:modeste||mobile,mobile,memoire};
  }
  function calculer(v,qualite,max,m){
    const r=normaliser(v);
    // Budget de travail estimé (le navigateur ne donne pas la VRAM libre).
    // Inclure le tableau précédent, la cible et l'intermédiaire de cuisson.
    const budget=(r.budget>0?r.budget:m.memoire*256)*1048576;
    let estime=64;
    while(estime*2<=m.limite && octets(estime*2)*2.5<=budget)estime*=2;
    // Sans plafond logiciel, la taille choisie explicitement peut exploiter tout
    // le GPU. « Selon le profil » ne commande jamais à l'aveugle un atlas de 100 Gio.
    const libre=r.budget===-1||(max&&r.budget===0);
    const plafond=libre?2**Math.floor(Math.log2(m.limite)):estime;
    const leger=qualite==='low'||qualite==='auto'&&m.modeste;
    const auto=max?estime:leger?256:512;
    const souhaite=r.source||Math.max(auto,...Object.values(r.familles).map(f=>f.taille),...Object.values(r.couches).map(f=>f.taille));
    const size=Math.min(plafond,souhaite);
    const anisotropy=r.filtre||(max?16:leger?4:8);
    const layers=[];
    for(const [cle,,indices] of groupes){
      // Sans limite manuelle, suivre la définition de la source. À distance
      // le GPU choisit toujours le mip selon la surface projetée du pixel.
      // 0.2.512 (15/12/2026) : source « Selon le profil » : une matière sans définition propre garde celle du profil
      // au lieu de suivre la plus grande demandée par une autre famille ; seule celle-ci occupe la mémoire de sa
      // définition. Une source explicite reste suivie par toutes les matières sans définition propre.
      for(const i of indices){
        const f=r.couches[i]||r.familles[cle],base=!r.source&&!f.taille?Math.min(size,auto):size;
        layers[lecture(i)]={size:Math.min(base,f.taille||base),tile:f.motif/100,near:2**f.pres,far:2**f.loin};
      }
    }
    const plan=residence(layers,size,m.limite);
    return {size,anisotropy,near:r.proche,far:r.loin,layers,plafond,estime,souhaite,definitions:plan.definitions,octets:plan.octets,mio:Math.round(plan.octets/1048576)};
  }

  function installer({champ,reglages,materiel,moteur,sauver}){
    if(!champ)return null;
    const el=nom=>champ.querySelector('#tx-'+nom);
    const valeurs=(nom,options)=>{
      const s=el(nom);s.replaceChildren();
      for(const [v,t] of options){const o=champ.ownerDocument.createElement('option');o.value=v;o.textContent=t;s.appendChild(o);}
    };
    valeurs('groupe',groupes.map(([k,t])=>[k,t]));
    const budgets=[[0,'Selon le profil'],[-1,'Limite du GPU']];
    for(let n=128;n<=8192;n*=2)budgets.push([n,n>=1024?n/1024+' Gio':n+' Mio']);
    valeurs('budget',budgets);
    valeurs('filtre',[[0,'Selon le profil'],...[1,2,4,8,16].map(v=>[v,v+'×'])]);
    const max=()=>reglages.sansReduction==='oui'&&reglages.qualite==='high';
    const cle=()=>max()?'texturesMax':'textures';
    const v=()=>reglages[cle()];
    const config=()=>calculer(v(),reglages.qualite,max(),materiel());
    const famille=()=>v().couches[el('couche').value]||v().familles[el('groupe').value];
    const choisirGroupe=()=>{
      const indices=groupes.find(([k])=>k===el('groupe').value)[2];
      valeurs('couche',[['toutes','Toute la famille'],...indices.map(i=>[i,noms[i]])]);
    };
    choisirGroupe();
    // 0.2.512 (15/12/2026) : dernier réglage appliqué par profil, rétabli si le suivant est refusé.
    let dimensions=0,revision=0,signature='',info='',precedent=null;const appliques={};
    // Pic de mémoire du prochain changement, donné par le moteur depuis son catalogue résident : ancien catalogue, groupes
    // neufs et deux couches temporaires à la source (FERRO 0.3.91). Sans ce calcul, la même somme estimée ici.
    const picPrevu=(r,c)=>{
      try{const t=r?.materialPlan?.(c)?.transition;if(t)return t;}catch{}
      const actuel=r?.stats?.bootBake?.bytes?.ground||0,change=actuel!==c.octets;
      return {peak:actuel+(change?c.octets+octetsGroupe(c.size,1):0),fresh:change?c.octets:0};
    };
    const statut=()=>{
      const c=config(),r=moteur(),dispo=!!r?.setMaterialSampling;
      el('budget').options[0].textContent=max()?'Maximale · GPU':'Automatique';
      const limite=c.souhaite>c.plafond?' · limite atteinte':c.size>c.estime?' · hors estimation':'';
      const pic=dispo?picPrevu(r,c).peak:c.octets,alloue=r?.stats?.bootBake?.residence?.peak;
      el('etat').title='Pic de mémoire du prochain changement ≈ '+Math.ceil(pic/1048576)+' Mio'+
        (alloue?' · dernier changement : '+Math.ceil(alloue/1048576)+' Mio':'')+'. La mémoire libre du GPU est inconnue.';
      const definitions=c.definitions.length>1?' en '+c.definitions.map(d=>d.taille).join(' + ')+' px':'';
      el('etat').textContent=!dispo?'Bibliothèque indisponible sur ce moteur. Les préférences sont conservées.':
        info||('Source '+c.size+' px · '+c.mio+' Mio'+definitions+' · filtrage '+c.anisotropy+'×'+limite);
      const choix=el('couche').value,specifique=!!v().couches[choix];
      const indice=choix==='toutes'?groupes.find(([k])=>k===el('groupe').value)[2][0]:Number(choix);
      el('effective').textContent=(specifique?'Personnalisé':'Détail maximal')+' · '+c.layers[lecture(indice)].size+' px';
      el('suivre').disabled=!specifique;
    };
    function afficher(){
      const c=config();
      if(dimensions!==c.plafond){
        dimensions=c.plafond;
        const liste=[];for(let n=64;n<=dimensions;n*=2)liste.push([n,n+' px'+(n>1024?' · '+(octets(n)/1073741824).toFixed(1).replace('.',',')+' Gio':'')]);
        valeurs('source',[[0,'Selon le profil'],...liste]);
        valeurs('taille',[[0,'Automatique'],...liste.map(([n])=>[n,n+' px'])]);
      }
      for(const nom of ['budget','source','filtre','proche','loin','taille','motif','pres','biais']){
        const f=famille(),a=el(nom);
        const x=nom==='biais'?f.loin:nom in f&&nom!=='loin'?f[nom]:v()[nom];
        a.value=nom==='source'||nom==='taille'?Math.min(dimensions,x):x;
        if(el(nom+'-val'))actualiserCurseur(a,el(nom+'-val'),nom);
      }
      statut();
    }
    function actualiserCurseur(a,sortie,nom){
      const x=Number(a.value);
      sortie.textContent=unite(nom,x);
      a.style.setProperty('--progression',(x-Number(a.min))*100/(Number(a.max)-Number(a.min))+'%');
    }
    function unite(n,x){
      if(n==='motif'){
        const m=B.catalogueFerro?.motifs[lecture(Number(el('couche').value))];
        return x+' %'+(m?' · '+(m*x/100).toLocaleString('fr-FR',{maximumFractionDigits:3})+' m':'');
      }
      if(n==='proche'||n==='loin')return x+' m';
      return x===0?'Neutre':(2**(-x)).toLocaleString('fr-FR',{maximumFractionDigits:2})+'×';
    }
    async function appliquer(){
      const r=moteur(),c=config(),s=JSON.stringify(c);
      if(!r?.setMaterialSampling||r===precedent&&s===signature){statut();return;}
      signature=s;precedent=r;
      const id=++revision,profil=cle(),voulu=JSON.stringify(reglages[profil]),t=picPrevu(r,c);
      info=t.fresh>0?'Préparation des textures en '+c.size+' px · pic '+Math.ceil(t.peak/1048576)+' Mio…':'';statut();
      try{
        const ok=await r.setMaterialSampling(c);
        if(id===revision){info=ok?'':'Changement interrompu';if(!ok)signature='';else appliques[profil]=voulu;}
      }catch(e){
        if(id===revision){
          // 0.2.512 (15/12/2026) : le moteur garde son catalogue. Rétablir le dernier réglage appliqué de ce profil ; à
          // défaut, la source résidente. Ne pas retenter une allocation refusée à chaque démarrage.
          const residence=r.stats.bootBake.residence,taille=residence?.source||r.stats.bootBake.groundSize;
          signature='';
          if(appliques[profil]&&appliques[profil]!==voulu){
            reglages[profil]=normaliser(JSON.parse(appliques[profil]));sauver();afficher();
            info='Réglage impossible · réglage précédent rétabli ('+Math.round((residence?.bytes||0)/1048576)+' Mio)';
          }else{
            info='Réglage impossible · source conservée à '+(taille||0)+' px';
            if(taille&&taille!==c.size){reglages[profil].source=taille;sauver();afficher();}
          }
        }
      }
      if(id===revision)statut();
    }
    function changer(e){
      if(e.target===el('groupe')){choisirGroupe();afficher();return;}
      if(e.target===el('couche')){afficher();return;}
      const n=e.target.id.slice(3),x=Number(e.target.value);
      if(['budget','source','filtre','proche','loin'].includes(n))v()[n]=x;
      else if(['taille','motif','pres','biais'].includes(n)){
        const i=el('couche').value;
        if(i!=='toutes'&&!v().couches[i])v().couches[i]={...famille()};
        famille()[n==='biais'?'loin':n]=x;
      }
      else return;
      reglages[cle()]=normaliser(v());afficher();sauver();appliquer();
    }
    champ.addEventListener('change',changer);
    champ.addEventListener('input',e=>{
      const n=e.target.id.slice(3),sortie=el(n+'-val');
      if(sortie)actualiserCurseur(e.target,sortie,n);
    });
    el('reset').addEventListener('click',()=>{reglages[cle()]=normaliser();afficher();sauver();appliquer();});
    el('suivre').addEventListener('click',()=>{delete v().couches[el('couche').value];afficher();sauver();appliquer();});
    // Créer directement l'atlas uniforme d'un petit profil. Sinon la cuisson
    // de toutes les couches en 512 puis en 256 bloque deux fois le premier écran.
    // Les grands atlas et les tailles mixtes gardent la base de secours du moteur.
    // appliquer() arbitre toujours la définition finale après la détection réelle.
    function tailleInitiale(logiciel=false){
      const m=materiel();
      const c=calculer(v(),reglages.qualite,max(),logiciel?{...m,modeste:true}:m);
      return c.size<=512&&c.layers.every(l=>l.size===c.size)?c.size:512;
    }
    return {afficher,appliquer,tailleInitiale};
  }
  B.textures=Object.freeze({normaliser,calculer,installer,machine,groupes,noms,lecture,octets,octetsGroupe,residence});
})(globalThis.BITUME=globalThis.BITUME||{});
