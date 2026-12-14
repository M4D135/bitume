(function(B){'use strict';B.poste=B.poste||{};
  const NOM='panneau-demontable', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 214;}
  function random(g){let s=seed(g);return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Contours anti-horaires vus du côté extérieur (+z). Les sommets de chaque
  // quart de rayon sont communs aux raccords. Cotes hors tout x=.8, y=.5.
  function rect(cx,cy,w,h,r,z,k){const p=[],n=[];
    for(let q=0;q<4;q++){const sx=q===0||q===3?1:-1,sy=q<2?1:-1;
      for(let j=0;j<k;j++){const a=q*Math.PI/2+(k===1?Math.PI/4:j*Math.PI/2/(k-1));
        const u=Math.cos(a),v=Math.sin(a);
        p.push([cx+sx*(w-r)+r*u,cy+sy*(h-r)+r*v,z]);n.push([u,v,0]);}}
    return {p,n};}
  function cercle(x,y,z,rx,ry,n,angle){const p=[],norm=[];
    for(let i=0;i<n;i++){const t=TAU*i/n,u=Math.cos(t),v=Math.sin(t),a=Math.cos(angle),b=Math.sin(angle);
      p.push([x+rx*u*a-ry*v*b,y+rx*u*b+ry*v*a,z]);norm.push(unit([u*a/rx-v*b/ry,u*b/rx+v*a/ry,0]));}return {p,n:norm};}
  // Normales par bande : lissage du rayon et des chanfreins, plis nets aux
  // plans de tôle. Le test de demi-espace protège les angles du petit LOD.
  function tri(piece,a,b,c,na,nb,nc){const f=unit(cross(sub(b,a),sub(c,a)));
    piece.tri.push([a,b,c,...[na,nb,nc].map(n=>n&&dot(n,f)>1e-6?n:f)]);}
  const normals=(ring,r,z)=>ring.n.map(n=>unit([n[0]*r,n[1]*r,z]));
  function bande(piece,a,b,r1,z1,r2,z2){const n=a.p.length,na=normals(a,r1,z1),nb=normals(b,r2,z2);
    for(let i=0;i<n;i++){const j=(i+1)%n;tri(piece,a.p[i],a.p[j],b.p[j],na[i],na[j],nb[j]);tri(piece,a.p[i],b.p[j],b.p[i],na[i],nb[j],nb[i]);}}
  function disque(piece,r,haut){const p=r.p,n=[0,0,haut?1:-1];for(let i=1;i<p.length-1;i++){
    const b=haut?p[i]:p[i+1],c=haut?p[i+1]:p[i];tri(piece,p[0],b,c,n,n,n);}}
  function volume(piece,a,b){bande(piece,a,b,1,0,1,0);disque(piece,a,false);disque(piece,b,true);}
  function anneau(piece,rings,coeff){for(let i=0;i<rings.length;i++)bande(piece,rings[i],rings[(i+1)%rings.length],...coeff[i]);}
  B.poste[NOM]={placement:{recul:[.4,1.2],pas:1,souplesse:0,rayon:.41,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=random(o.graine),k=loin?1:4,pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const teinte=.145+.017*r(),tole=piece('tole-satinee',17,[teinte,teinte*1.08,teinte*1.15]);
      const ext=(w,h,ray,z)=>rect(0,.25,w,h,ray,z,k),int=(w,h,ray,z)=>rect(.115,.294,w,h,ray,z,k);
      // Tôle à retour périphérique, ouverture traversante et lèvre emboutie.
      if(loin){anneau(tole,[ext(.4,.25,0,-.008),ext(.4,.25,0,.014),int(.076,.036,0,.014),int(.076,.036,0,-.008)],
        [[1,0,1,0],[0,1,0,1],[-1,0,-1,0],[0,-1,0,-1]]);}
      else{anneau(tole,[ext(.394,.244,.025,.002),ext(.4,.25,.031,.004),ext(.4,.25,.031,.009),ext(.394,.244,.025,.014),
        int(.081,.041,.016,.014),int(.073,.033,.012,.009),int(.073,.033,.012,.002)],
        [[.8,-.6,1,0],[1,0,1,0],[1,0,.65,.76],[0,1,0,1],[-.65,.76,-1,0],[-1,0,-1,0],[0,-1,0,-1]]);}
      // Joint EPDM fermé, aplati dans l'axe z entre panneau et châssis.
      const mousse=piece('joint-mousse-comprime',7.25,[.018,.019,.018]);
      if(loin){anneau(mousse,[ext(.383,.233,0,-.019),ext(.389,.239,0,-.009),ext(.369,.219,0,-.011)],
        [[.7,-.7,1,0],[0,1,0,1],[-.7,-.7,0,-1]]);}
      else{const j=(w,h,ray,z)=>rect(0,.25,w,h,ray,z,3);
        anneau(mousse,[j(.384,.234,.024,-.011),j(.389,.239,.027,-.004),j(.386,.236,.024,.003),j(.370,.220,.018,.003),j(.365,.215,.015,-.003),j(.370,.220,.018,-.011)],
        [[.7,-.7,1,0],[1,0,.7,.7],[0,1,0,1],[-.7,.7,-1,0],[-1,0,-.7,-.7],[0,-1,0,-1]]);}
      // Cuvette fermée derrière le trou. Sa face extérieure est le fond réel
      // de la poignée, 27 mm sous la face de la tôle, non un aplat de peinture.
      const cuvette=piece('cuvette-encastree',7.375,[.022,.025,.028]);
      const kc=loin?1:2,cr=(w,h,rad,z)=>rect(.115,.294,w,h,rad,z,kc);
      if(loin)volume(cuvette,cr(.086,.045,0,-.031),cr(.079,.039,0,-.007));
      else{const a=cr(.081,.040,.012,-.031),b=cr(.087,.046,.015,.003),c=cr(.074,.034,.012,.003),d=cr(.064,.025,.010,-.014);
        bande(cuvette,a,b,1,0,1,0);bande(cuvette,b,c,0,1,0,1);bande(cuvette,c,d,-1,0,-.8,.6);disque(cuvette,a,false);disque(cuvette,d,true);}
      const prise=piece('poignee-encastree',7.375,[.067,.073,.080]);
      const pr=(w,h,rad,z)=>rect(.115,.301,w,h,rad,z,kc);
      if(loin)volume(prise,pr(.064,.009,0,-.018),pr(.068,.010,0,.003));
      else{const a=pr(.066,.010,.005,-.018),b=pr(.069,.012,.007,-.004),c=pr(.064,.009,.006,.003);
        bande(prise,a,b,1,0,1,0);bande(prise,b,c,1,0,.6,.8);disque(prise,a,false);disque(prise,c,true);}
      // Huit vis captives : fente réellement creusée et collerette retenue
      // sous la tôle, avec phase indépendante de la tête pour chaque vis.
      const vis=piece('vis-captives-inox',1.25,[.51,.54,.56]);
      const bague=loin?null:piece('retenues-inox-brosse',1.125,[.26,.28,.29]);
      const points=[[-.34,.052],[0,.052],[.34,.052],[-.35,.25],[.35,.25],[-.34,.448],[0,.448],[.34,.448]];
      for(const [x,y] of points){const angle=TAU*r();
        if(loin){const a=cercle(x,y,.019,.010,.010,4,angle),bas=[x,y,.013],haut=[x,y,.023];
          for(let i=0;i<4;i++){const j=(i+1)%4;tri(vis,bas,a.p[j],a.p[i]);tri(vis,haut,a.p[i],a.p[j]);}continue;}
        const c=(z,rx,ry)=>cercle(x,y,z,rx,ry,8,angle);
        const a=c(.013,.0095,.0095),b=c(.019,.0095,.0095),d=c(.022,.0082,.0082),e=c(.022,.0059,.0020),f=c(.0165,.0059,.0020);
        bande(vis,a,b,1,0,1,0);bande(vis,b,d,1,0,.7,.7);bande(vis,d,e,0,1,0,1);bande(vis,e,f,-1,0,-1,0);disque(vis,a,false);disque(vis,f,true);
        volume(bague,cercle(x,y,-.006,.007,.007,4,angle+Math.PI/4),cercle(x,y,.003,.007,.007,4,angle+Math.PI/4));
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
