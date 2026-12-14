(function(B){'use strict';B.poste=B.poste||{};
  // Deux conduits arrière creux, x avant, y haut, z droite. Teintes linéaires.
  const NOM='echappement-chrome-c', TAU=2*Math.PI;
  const palette={chrome:[1.25,[.60,.62,.65]],bleu:[1.25,[.19,.28,.46]],
    violet:[1.25,[.34,.25,.35]],paille:[1.25,[.48,.35,.21]],
    soudure:[1.125,[.34,.29,.26]],collier:[1.125,[.38,.40,.42]],
    vis:[1.25,[.48,.49,.51]],suie:[7,[.012,.010,.008]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 507;}
  // Anneau fermé : profil extérieur parcouru vers +x, intérieur vers -x.
  // Les groupes séparent les plis internes invisibles des peaux polies.
  function anneau(piece,n,profil,point,groupes){
    const p=[],f=[],m=profil.length;
    for(let i=0;i<m;i++)for(let j=0;j<n;j++)p.push(point(profil[i],TAU*j/n,i));
    for(let i=0;i<m;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=((i+1)%m)*n+(j+1)%n,d=((i+1)%m)*n+j;
      const g=groupes?groupes[i]:0;f.push([a,b,c,g],[a,c,d,g]);
    }
    maillage(piece,p,f);
  }
  function maillage(piece,p,f){
    const normales=new Map(), faces=[];
    for(const [a,b,c,g] of f){
      const ids=[a,b,c],normal=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      faces.push({ids,g,normal});
      for(let j=0;j<3;j++){
        const id=ids[j],u=sub(p[ids[(j+1)%3]],p[id]),v=sub(p[ids[(j+2)%3]],p[id]);
        const poids=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)),cle=id+':'+g;
        let s=normales.get(cle);if(!s){s=[0,0,0];normales.set(cle,s);}
        for(let k=0;k<3;k++)s[k]+=normal[k]*poids;
      }
    }
    for(const [k,v] of normales)normales.set(k,unit(v));
    for(const {ids,g,normal} of faces){
      const ns=ids.map(i=>{const v=normales.get(i+':'+g);return dot(v,normal)>1e-6?v:normal;});
      piece.tri.push([...ids.map(i=>p[i]),...ns]);
    }
  }
  // Petit prisme octogonal chanfreiné, axe vertical : patte de serrage.
  function patte(piece,x,z,y0,y1,rx,rz){
    const p=[],f=[],c=.27;
    const contour=[[-1,-1+c],[-1+c,-1],[1-c,-1],[1,-1+c],[1,1-c],[1-c,1],[-1+c,1],[-1,1-c]];
    for(const [y,s] of [[y0,.84],[y0+.001,1],[y1-.001,1],[y1,.84]])
      for(const [u,v] of contour)p.push([x+u*rx*s,y,z+v*rz*s]);
    // Le contour est antihoraire dans x,z ; son produit vectoriel pointe -y.
    for(let i=0;i<3;i++)for(let j=0;j<8;j++){
      const a=i*8+j,b=i*8+(j+1)%8,d=(i+1)*8+j,c=d-j+(j+1)%8;
      f.push([a,d,c,0],[a,c,b,0]);
    }
    for(let j=1;j<7;j++)f.push([0,j,j+1,1],[24,24+j+1,24+j,2]);
    maillage(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.65,souplesse:0,rayon:.34,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,n=loin?8:22;
      const h=seed(o.graine),pieces=[],parNom=Object.create(null);
      const piece=nom=>{if(!parNom[nom]){const [mat,couleur]=palette[nom];
        parNom[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(parNom[nom]);}return parNom[nom];};
      for(const signe of [-1,1]){
        const phase=TAU*((Math.imul(h^(signe<0?0x9e3779b9:0x85ebca6b),0x45d9f3b)>>>0)/4294967296);
        // Le coude s'abaisse et se resserre vers le moteur ; partie droite à l'avant.
        const centre=x=>{let t=smooth((x+.24)/.36);
          if(loin){const a=smooth(.10/.36);t=x<=-.24?0:x<-.14?a*(x+.24)/.10:a+(1-a)*(x+.14)/.44;}
          return [.076-.032*t,signe*(.101-.028*t)];};
        const point=([x,r],a)=>{
          // Les limites de revenu suivent les petites irrégularités du front de chaleur.
          const enveloppe=loin?0:Math.max(0,1-Math.abs(x+.19)/.075);
          x+=enveloppe*(.0022*Math.sin(3*a+phase)+.001*Math.sin(5*a-phase));
          const [y,z]=centre(x);return [x,y+r*Math.cos(a),z+r*Math.sin(a)];};
        const fond=(x,r)=>{
          const p=[point([x-.002,0],0),point([x+.002,0],0)],f=[];
          for(let j=0;j<n;j++)p.push(point([x,r],TAU*j/n));
          for(let j=0;j<n;j++){const a=j+2,b=(j+1)%n+2;f.push([0,b,a,1],[1,a,b,2]);}
          maillage(piece('suie'),p,f);
        };
        const tube=(nom,profil,groupes)=>anneau(piece(nom),n,profil,point,groupes);
        if(loin){
          tube('chrome',[[-.3,.038],[-.24,.038],[-.24,.0325],[-.3,.0325]],[0,1,2,3]);
          tube('bleu',[[-.24,.038],[-.14,.037],[-.14,.0325],[-.24,.0325]],[0,1,2,3]);
          tube('chrome',[[-.14,.037],[.3,.03],[.3,.026],[-.14,.0325]],[0,1,2,3]);
          tube('collier',[[.108,.042],[.134,.042],[.134,.032],[.108,.032]],[0,1,2,3]);
          tube('suie',[[-.296,.0328],[-.24,.033],[-.24,.029],[-.296,.029]],[0,1,2,3]);
          fond(-.245,.0317);
        }else{
          // Lèvre retournée : épaisseur réelle et arrondi de 3 mm, sans disque à l'orifice.
          tube('chrome',[[-.3,.036],[-.298,.039],[-.292,.040],[-.283,.0388],[-.24,.038],
            [-.24,.0325],[-.289,.0325],[-.298,.0335]],[0,0,0,0,1,0,0,0]);
          // Trois températures de revenu ; limites sur des anneaux jointifs, sans texture.
          tube('bleu',[[-.24,.038],[-.205,.0378],[-.205,.0325],[-.24,.0325]],[0,1,2,3]);
          tube('violet',[[-.205,.0378],[-.177,.0374],[-.177,.0325],[-.205,.0325]],[0,1,2,3]);
          tube('paille',[[-.177,.0374],[-.14,.037],[-.14,.0325],[-.177,.0325]],[0,1,2,3]);
          tube('chrome',[[-.14,.037],[-.045,.0365],[.055,.033],[.12,.031],[.3,.030],
            [.3,.026],[.12,.027],[.055,.029],[-.045,.032],[-.14,.0325]],[0,0,0,0,1,2,2,2,2,3]);
          // Cordon TIG bombé et ondulé, enterré dans la paroi à sa racine.
          const soudure=[[-.146,.0365],[-.145,.039],[-.140,.0400],[-.135,.0389],[-.134,.0361]];
          anneau(piece('soudure'),n,soudure,([x,r],a,i)=>{
            const onde=5*a+phase,ond=.78*Math.sin(onde)+.22*Math.sin(2*onde+.6),asym=Math.sin(3*a-phase);
            return point([x+.0017*ond+.00045*asym,r+(i===2?.00145*ond:i===1?.00045*asym:i===3?.00035*ond:0)],a);
          });
          // Collier à deux épaules biseautées ; le pied est porté par une patte.
          tube('collier',[[.108,.034],[.111,.039],[.131,.039],[.134,.034],[.134,.0295],[.108,.0295]],[0,0,0,1,2,3]);
          // Douille noircie : laisse le bord intérieur poli sur les premiers millimètres.
          tube('suie',[[-.289,.0329],[-.24,.033],[-.14,.033],[-.14,.030],[-.24,.030],[-.289,.0305]],[0,0,1,2,2,3]);
          fond(-.15,.0317);
          const z=centre(.121)[1];
          patte(piece('collier'),.121,z,0,.012,.013,.012);
          patte(piece('vis'),.121,z+signe*.032,.049,.062,.007,.008);
        }
        if(loin){const z=centre(.121)[1];
          // Pied simplifié : la bague touche le sol à y=0 avec ce sabot bas.
          const p=[[.108,0,z-.01],[.134,0,z-.01],[.134,0,z+.01],[.108,0,z+.01],
            [.108,.016,z-.01],[.134,.016,z-.01],[.134,.016,z+.01],[.108,.016,z+.01]];
          maillage(piece('collier'),p,[[0,1,2,1],[0,2,3,1],[4,6,5,2],[4,7,6,2],
            [0,4,5,3],[0,5,1,3],[1,5,6,4],[1,6,2,4],[2,6,7,5],[2,7,3,5],[3,7,4,6],[3,4,0,6]]);
        }
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
