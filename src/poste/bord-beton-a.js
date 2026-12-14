(function(B){'use strict';B.poste=B.poste||{};
  // Bordure de circuit, x avant, y haut, z vers le bas-côté. 4 m d'arc,
  // rayon 12 m commun au vibreur ; la peinture est un pigment mat linéaire.
  const NOM='bord-beton-a', R=12;
  const profil=[[-.125,0],[-.125,.022],[-.110,.044],[-.086,.045],[0,.047],[.084,.043],[.108,.041],[.125,.019],[.125,0]];
  const couleurs={blanc:[18.125,[.54,.505,.448]],patine:[18.125,[.505,.467,.408]],
    mineral:[23,[.31,.278,.235]],poussiere:[23,[.43,.388,.327]],
    piqure:[23,[.19,.166,.139]],fissure:[23,[.105,.085,.064]]};
  const saisons={printemps:[[.064,.104,.025],[.095,.141,.032],[.038,.063,.016]],
    ete:[[.043,.065,.016],[.071,.090,.019],[.099,.080,.027]],
    automne:[[.039,.053,.013],[.076,.071,.022],[.145,.093,.027]],
    hiver:[[.030,.037,.011],[.082,.065,.025],[.151,.105,.044]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  function xyz(s,w,y){const a=s/R;return[(R-w)*Math.sin(a),y,R-(R-w)*Math.cos(a)];}
  // Normales pondérées par angle, indépendantes de la diagonale des quads.
  function mesh(piece,p,f){const sums=p.map(()=>[0,0,0]);const faces=f.map(t=>{
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){const a=t[j],u=sub(p[t[(j+1)%3]],p[a]),v=sub(p[t[(j+2)%3]],p[a]);
        const k=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));for(let d=0;d<3;d++)sums[a][d]+=n[d]*k;}
      return n;});
    const normals=sums.map(unit);f.forEach((t,i)=>{const n=faces[i];piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(normals[j],n)>1e-5?normals[j]:n)]);});}
  // Anneaux de même orientation, fermés par des éventails convexes.
  function tube(piece,p,n,k,pointe=false){const f=[];
    for(let i=1;i<n-1;i++)f.push([0,i+1,i]);
    for(let j=0;j<k-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const a=(k-1)*n;
    if(pointe){for(let i=0;i<n;i++)f.push([a+i,a+(i+1)%n,k*n]);}
    else for(let i=1;i<n-1;i++)f.push([a,a+i,a+i+1]);
    mesh(piece,p,f);}
  B.poste[NOM]={placement:{recul:[1.025,1.025],pas:4,souplesse:0,rayon:2.08,raccord:4},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.hasOwn(saisons,o.saison)?o.saison:'automne';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],map=Object.create(null),piece=(nom)=>{if(!map[nom]){const [mat,couleur]=nom.startsWith('herbe')?[27,saisons[saison][+nom.slice(-1)]]:couleurs[nom];
        map[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(map[nom]);}return map[nom];};
      const r=rng(g),phase=r()*6.28318530718;
      function facteur(s){return 1+.023*Math.sin(s*9+phase)+.008*Math.sin(s*23-phase);}
      function hauteur(s,w){for(let i=1;i<profil.length-1;i++){const [a,h]=profil[i],[b,k]=profil[i+1];
        if(w<=b&&b>a)return(h+(k-h)*(w-a)/(b-a))*facteur(s);}return .019*facteur(s);}
      const joints=Array.from({length:6},(_,i)=>({s:-2+i*.8,angle:(r()-.5)*.045,phase:r()*6.28,gap:.004+r()*.004}));
      function joint(i,w,cote){const j=joints[i];if(i===0||i===5)return i===0?-2:2;
        return j.s+j.angle*w/.25+.004*Math.sin(41*w+j.phase)+cote*j.gap/2;}
      const pas=loin?2:6,section=loin?profil.filter((_,i)=>i!==3&&i!==5):profil;
      for(let i=0;i<5;i++){const p=[];for(let k=0;k<=pas;k++)for(const [w,h] of section){const a=joint(i,w,1),b=joint(i+1,w,-1),s=a+(b-a)*k/pas;p.push(xyz(s,w,h*facteur(s)));}
        tube(piece(i===1||i===4?'patine':'blanc'),p,section.length,pas+1);}
      // Pelade, grains et anciens éclats : volumes très fins enchâssés dans
      // la peau du béton. Les couronnes irrégulières ne portent aucun motif.
      function tache(nom,contour,relief=.0008){const p=[];
        // Dans le plan s,w le sens horaire donne la normale +y.
        for(const h of [-.0023,relief])for(const [s,w] of contour)p.push(xyz(s,w,hauteur(s,w)+h));
        tube(piece(nom),p,contour.length,2);}
      const usure=rng(g^0xc59d4e21);
      if(!loin)for(let i=0;i<66;i++){let s=-1.96+3.92*usure();
        const centre=Math.round((s+2)/.8)*.8-2;if(Math.abs(s-centre)<.048)s+=s<centre?-.046:.046;
        s=Math.max(-1.95,Math.min(1.95,s));
        const signe=usure()<.48?-1:1, bord=i%3!==0;
        const w=bord?signe*(.059+.039*usure()):(.5-usure())*.164;
        const a=.003+.027*usure()**2,b=.002+.014*usure()**2;
        const nom=i%7===0?'piqure':i%3===0?'mineral':'poussiere';
        tache(nom,[[s-a,w-.22*b],[s-(.1+.4*usure())*a,w+b],[s+a,w+(.5-usure())*b],[s+(.1+.5*usure())*a,w-b]],.0012+usure()*.0009);}
      // Fissures courtes et ramifiées, fines et inégalement oxydées.
      const fiss=rng(g^0x4af02037);
      for(let i=0;i<(loin?2:4);i++){const s=-1.7+i*(loin?2.36:.97)+(fiss()-.5)*.09;
        const p=[s,-.103],q=[s+.045*(fiss()-.5),-.035],a=[s+.07*(fiss()-.5),.05],b=[s+.075*(fiss()-.5),.103];
        const ligne=loin?[p,a]:[p,q,a,b];
        for(let j=0;j<ligne.length-1;j++){const [x,z]=ligne[j],[u,v]=ligne[j+1],e=.0008+fiss()*.0012;
          tache('fissure',[[x+e,z],[x-e,z],[u,v]],.0015);}}
      // Herbes en touffes, racines sur la terre et pointes débordant sur la
      // peinture. Les brins ont une section pleine, effilée et nervurée.
      const herbe=rng(g^0x9b816728),hiver=saison==='hiver';
      const groupes=loin?10:13,brins=loin?2:5;
      for(let i=0;i<groupes;i++){const s=-1.87+3.74*(i+.08+.84*herbe())/groupes;
        for(let j=0;j<brins;j++){const x=s+(herbe()-.5)*.085,w=.129+.026*herbe();
          const h=(.050+.080*herbe())*(hiver?.65:1),l=.040+.110*herbe(),dx=(herbe()-.5)*.122+vent*.016;
          const largeur=.003+.006*herbe(),a=(herbe()-.5)*2.1,ux=Math.cos(a),uz=Math.sin(a),vx=Math.sin(a),vz=-Math.cos(a);
          const p=[];function anneau(t,y,k){const X=x+dx*t,W=w-l*t;
            for(const [u,v] of [[largeur*k,0],[0,.0013*k],[-largeur*k,0]])p.push(xyz(X+u*ux+v*vx,W+u*uz+v*vz,y));}
          anneau(0,0,.7);if(!loin)anneau(.42,h*.79,1);
          p.push(xyz(x+dx,w-l,h*.93));tube(piece('herbe'+(j+i)%3),p,3,loin?1:2,true);}}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
