(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'collecteur-echap', TAU = 2 * Math.PI;
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return l ? a.map(v=>v/l) : [1,0,0]; };
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 46;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const loin = o.niveau === 1, n = loin ? 6 : 16, h = n/2;
    let s = seed(o.graine);
    const rnd = () => { s=(Math.imul(s,1664525)+1013904223)>>>0; return s/4294967296; };
    const teinte = .94+.12*rnd();
    const palette = {
      bride:[1.125,[.45,.46,.47]], soudure:[1.125,[.29,.24,.19]],
      paille:[1.25,[.49,.42,.31]], bronze:[1.25,[.44,.35,.29]],
      violet:[1.25,[.37,.32,.39]], bleu:[1.25,[.31,.36,.43]],
      acier:[1.125,[.49,.49,.48]], interieur:[1.125,[.065,.053,.044]],
      levre:[1.125,[.48,.46,.41]]
    };
    const pieces = [], parNom = Object.create(null);
    function piece(k) {
      if (!parNom[k]) {
        const [mat,c] = palette[k];
        parNom[k] = {nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:c.map(v=>v*teinte),groupe:NOM};
        pieces.push(parNom[k]);
      }
      return parNom[k];
    }
    // Deux Y indépendants : le profil D de chaque primaire partage exactement
    // la corde de l'autre. Après cette selle, seul le périmètre externe subsiste.
    // Même topologie à l'intérieur : épaisseur 2,5 mm et six véritables bouches.
    for (const zc of [-.096,.096]) {
      const p=[], faces=[], sommes=[];
      const y0=.106+.004*(rnd()-.5), y1=.069+.004*(rnd()-.5);
      const delta=.004*(rnd()-.5);
      const pt = (x,y,z) => { p.push([x,y,z]); sommes.push([0,0,0]); return p.length-1; };
      function face(a,b,c,k,flip,plat=false) {
        if (flip) [b,c]=[c,b];
        const v=cross(sub(p[b],p[a]),sub(p[c],p[a]));
        faces.push({ids:[a,b,c],k,v,plat});
        if (!plat) for (const i of [a,b,c]) for(let j=0;j<3;j++) sommes[i][j]+=v[j];
      }
      function joindre(a,b,k,flip,plat=false) {
        for (let i=0;i<n;i++) {
          const j=(i+1)%n;
          face(a[i],a[j],b[j],k,flip,plat);
          face(a[i],b[j],b[i],k,flip,plat);
        }
      }
      function cercle(x,y,z,r,phase=0,ondulation=0) {
        return Array.from({length:n},(_,i)=>{
          const a=phase+TAU*i/n;
          return pt(x+ondulation*Math.sin(3*a+delta*350),y+r*Math.cos(a),z+r*Math.sin(a));
        });
      }
      function coque(interne) {
        const t=interne?.0025:0, r=.030-t, R=.040-t;
        const flip=interne, col=k=>interne?'interieur':k;
        const jonction=cercle(.085,y1,zc,R);
        const corde=[jonction[0]];
        for(let i=1;i<h;i++) {
          const f=i/h;
          corde.push(pt(.085-(interne?.020:.025)*Math.sin(Math.PI*f),y1+R*(1-2*f),zc));
        }
        corde.push(jonction[h]);
        const entrees=[];
        for(const signe of [1,-1]) {
          const phase=signe===1?0:Math.PI;
          const D=signe===1
            ? jonction.slice(0,h+1).concat(corde.slice(1,h).reverse())
            : jonction.slice(h).concat(jonction[0],corde.slice(1,h));
          // x, altitude, déport latéral, rayon extérieur, nuance du tronçon.
          const profils=loin?[
            [-.20,y0,.048,.030,'paille'],[-.035,.104+delta,.045,.030,'paille']
          ]:[
            [-.20,y0,.048,.0375,'bride'],[-.195,y0,.048,.0375,'bride'],
            [-.188,y0,.048,.0315,'soudure'],
            ...(!interne?[[-.183,y0,.048,.030,'soudure']]:[]),[-.148,y0-.003,.048,.030,'paille'],
            [-.075,.111+delta+signe*.003,.047,.030,'bronze'],[-.008,.095+delta+signe*.002,.043,.030,'violet'],
            [.037,.077+delta,.035,.030,'bleu']
          ];
          let precedent;
          for (const [x,y,d,ray,k] of profils) {
            const anneau=cercle(x,y,zc+signe*d,interne?r:ray,phase,!loin&&x>-.18&&x<.04?.002:0);
            if(precedent) joindre(precedent,anneau,col(k),flip);
            else entrees.push(anneau);
            precedent=anneau;
          }
          joindre(precedent,D,col(loin?'bleu':'violet'),flip);
        }
        let precedent=jonction;
        for(const [x,y,k] of (loin?[[.20,.040,'acier']]:[[.115,.058,'bleu'],...(!interne?[[.122,.055,'soudure']]:[]),[.165,.043,'paille'],[.20,.040,'acier']])) {
          const anneau=cercle(x,y,zc,R+(!loin&&!interne&&x===.115?.0015:0));
          joindre(precedent,anneau,col(k),flip); precedent=anneau;
        }
        return {entrees,sortie:precedent};
      }
      const ext=coque(false), int=coque(true);
      for(let i=0;i<2;i++) joindre(int.entrees[i],ext.entrees[i],'levre',false,true);
      joindre(ext.sortie,int.sortie,'levre',false,true);
      const normales=sommes.map(unit);
      for(const {ids,k,v,plat} of faces) {
        const f=unit(v);
        // À la lèvre et à la selle concave, ne jamais rabattre une normale
        // interpolée derrière sa face. Les autres anneaux restent lissés.
        const ns=ids.map(i=>plat||dot(normales[i],f)<.05?f:normales[i]);
        piece(k).tri.push([...ids.map(i=>p[i]),...ns]);
      }
    }
    return pieces;
  }
  B.poste[NOM] = {placement:{recul:[1,3],pas:2,souplesse:0,rayon:.28,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
