(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='prise-vent-naze';
  const PALETTE={
    inox:[1.125,[.34,.36,.38]],
    arete:[1.25,[.64,.66,.68]],
    carbone:[7.125,[.032,.035,.038]],
    conduit:[7,[.021,.024,.027]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const add=(a,b,s)=>{for(let i=0;i<3;i++)a[i]+=b[i]*s;};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  // Chaque section est un rectangle à coins coupés (ou quatre coins au LOD).
  // u suit la largeur oblique, v sa hauteur. x=0 correspond à la face avant.
  function anneau(section,signe,loin,decalage){
    const [x,w,h,t]=section;
    const a=signe*(17-13*t)*Math.PI/180, c=Math.cos(a),s=Math.sin(a);
    const z=signe*(.208+.112*t+decalage*t),y=.09-.012*t;
    const u=w/2,v=h/2,k=Math.min(.0018,v*.2);
    const contour=loin?[[-u,-v],[u,-v],[u,v],[-u,v]]:[[-u+k,-v],[u-k,-v],[u,-v+k],[u,v-k],[u-k,v],[-u+k,v],[-u,v-k],[-u,-v+k]];
    return contour.map(([U,V])=>[x,y+U*s+V*c,z+U*c-V*s]);
  }
  // Anneaux parcourus de l'extérieur avant vers l'arrière, puis retour dans
  // le conduit. Le dernier raccord ferme la lèvre, pas la bouche d'air.
  // Le métal, le carbone et la paroi interne se partagent les mêmes arêtes.
  function coque(anneaux,types,pieces){
    const n=anneaux[0].length,L=anneaux.length,p=anneaux.flat(),f=[];
    for(let i=0;i<L;i++){
      const j=(i+1)%L,[nom,groupe]=types[i];
      for(let k=0;k<n;k++){
        const l=(k+1)%n,a=i*n+k,b=i*n+l,c=j*n+l,d=j*n+k;
        // Les plis longitudinaux restent nets; la courbure du coude est lissée.
        const lissage=groupe==='ext'||groupe==='int'?groupe+':'+k:groupe;
        f.push({ids:[a,b,c],nom,groupe:lissage},{ids:[a,c,d],nom,groupe:lissage});
      }
    }
    const norm=new Map();
    const cle=(f,i)=>f.groupe+':'+i;
    for(const face of f){
      const [a,b,c]=face.ids.map(i=>p[i]);
      const normale=unit(cross(sub(b,a),sub(c,a)));
      face.normale=normale;
      for(let j=0;j<3;j++){
        const i=face.ids[j],u=sub(p[face.ids[(j+1)%3]],p[i]),v=sub(p[face.ids[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        const k=cle(face,i);if(!norm.has(k))norm.set(k,[0,0,0]);add(norm.get(k),normale,angle);
      }
    }
    for(const face of f){
      const ns=face.ids.map(i=>{const n=unit(norm.get(cle(face,i)));return dot(n,face.normale)>1e-8?n:face.normale;});
      pieces(face.nom).tri.push([...face.ids.map(i=>p[i]),...ns]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.90,souplesse:0,rayon:.45,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      let g=seed(o.graine);g=Math.imul(g^(g>>>16),0x45d9f3b);g=Math.imul(g^(g>>>16),0x45d9f3b);g=(g^(g>>>16))>>>0;
      const decalage=(g/4294967295-.5)*.006;
      // Dimensions utiles de la fente à la face polie : 300 × 40 mm.
      // La sortie se resserre et s'écarte vers chaque frein avant.
      const sections=loin?[
        [.004,.314,.054,0],[-.07,.244,.056,.16],[-.22,.090,.072,1],
        [-.22,.082,.064,1],[-.07,.236,.048,.16],[.004,.300,.040,0]
      ]:[
        [.004,.310,.050,0],[.001,.314,.054,0],[-.004,.314,.054,0],[-.012,.302,.044,0],
        [-.035,.291,.051,.035],[-.052,.270,.053,.085],[-.07,.244,.056,.16],[-.115,.180,.065,.47],
        [-.14,.146,.068,.62],[-.165,.115,.071,.76],[-.193,.098,.072,.89],[-.22,.090,.072,1],
        [-.22,.082,.064,1],[-.193,.090,.064,.89],[-.165,.107,.063,.76],[-.14,.138,.060,.62],
        [-.115,.172,.057,.47],[-.07,.236,.048,.16],[-.052,.262,.045,.085],[-.035,.283,.043,.035],
        [-.012,.294,.036,0],[0,.296,.036,0],[.004,.300,.040,0]
      ];
      const types=loin?[
        ['carbone','ext'],['carbone','ext'],['conduit','sortie'],['conduit','int'],['conduit','int'],['inox','face']
      ]:[
        ['arete','biseau-ext'],['inox','chant'],['inox','retour'],
        ...Array.from({length:8},()=>['carbone','ext']),
        ['conduit','sortie'],...Array.from({length:8},()=>['conduit','int']),
        ['inox','gorge'],['arete','biseau-int'],['inox','face']
      ];
      const pieces=[],parNom=Object.create(null);
      const piece=nom=>{
        if(!parNom[nom]){const [mat,couleur]=PALETTE[nom];parNom[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(parNom[nom]);}
        return parNom[nom];
      };
      const geometries=[-1,1].map(s=>sections.map(section=>anneau(section,s,loin,decalage)));
      const sol=Math.min(...geometries.flat(2).map(p=>p[1]));
      for(const anneaux of geometries){for(const p of anneaux.flat())p[1]-=sol;coque(anneaux,types,piece);}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
