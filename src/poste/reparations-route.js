(function(B){'use strict';B.poste=B.poste||{};
  // Pansements sur chaussée, x avant, z droite. Tous les dessus à 2 mm.
  const H=.002;
  // Contours étoilés CCW : coupe rectangulaire, nid de poule, saignée,
  // deux lobes réunis et reprise oblique. Les deux LOD partagent leurs sommets.
  const FORMES=[
    [[.86,.27],[.78,.44],[.12,.46],[-.73,.42],[-.86,.29],[-.87,-.31],[-.73,-.44],[.10,-.43],[.81,-.40],[.89,-.21]],
    [[.54,.06],[.42,.31],[.17,.40],[-.13,.36],[-.40,.26],[-.53,.04],[-.43,-.23],[-.22,-.38],[.14,-.34],[.39,-.25]],
    [[1.24,.08],[1.16,.19],[.48,.21],[-.35,.17],[-1.16,.22],[-1.24,.09],[-1.19,-.16],[-.42,-.19],[.46,-.14],[1.20,-.17]],
    [[.82,.13],[.67,.34],[.32,.37],[.02,.24],[-.27,.50],[-.65,.42],[-.80,.08],[-.68,-.32],[-.34,-.46],[-.02,-.26],[.46,-.31],[.73,-.19]],
    [[.97,.09],[.62,.35],[.13,.49],[-.62,.52],[-.83,.24],[-.72,-.09],[-.94,-.36],[-.49,-.50],[.29,-.35],[.73,-.26]]
  ];
  const PALETTE={enrobe:[7,[.052,.049,.046]],joint:[16,[.012,.011,.010]],granulat0:[23,[.088,.080,.072]],granulat1:[23,[.027,.025,.023]],granulat2:[23,[.066,.061,.054]]};
  function entier(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 99;}
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const det=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const v=(p,y)=>[p[0],y,p[1]];
  const unit=(x,z)=>{const l=Math.hypot(x,z);return [x/l,0,z/l];};
  function surface(p,a,b,c){if(det(a,b,c)<0)[b,c]=[c,b];const u=[0,1,0],d=[0,-1,0];p.tri.push([v(a,H),v(c,H),v(b,H),u.slice(),u.slice(),u.slice()],[v(a,0),v(b,0),v(c,0),d.slice(),d.slice(),d.slice()]);}
  // Pli physique entre plateau et chant, lissage seulement le long du chant.
  function murs(p,q){const n=q.length, ns=q.map((a,i)=>{const b=q[(i+1)%n];return unit(b[1]-a[1],a[0]-b[0]);});const sm=ns.map((a,i)=>{const b=ns[(i+n-1)%n];return unit(a[0]+b[0],a[2]+b[2]);});for(let i=0;i<n;i++){const j=(i+1)%n,a=q[i],b=q[j],u=sm[i],w=sm[j];p.tri.push([v(a,0),v(b,H),v(b,0),u.slice(),w.slice(),w.slice()],[v(a,0),v(a,H),v(b,H),u.slice(),u.slice(),w.slice()]);}}
  function anneau(p,a,b){for(let i=0;i<a.length;i++){const j=(i+1)%a.length;surface(p,a[i],b[i],b[j]);surface(p,a[i],b[j],a[j]);}}
  function fleck(p,g,face,r){const [a,b,c]=face;
    // Une inclusion minérale dans le plan, jamais une décalcomanie superposée.
    const u=.12+.57*r(),w=.12+(.76-u)*r(),centre=[a[0]*(1-u-w)+b[0]*u+c[0]*w,a[1]*(1-u-w)+b[1]*u+c[1]*w];
    const limite=Math.min(...face.map((x,i)=>Math.abs(det(x,face[(i+1)%3],centre))/Math.hypot(x[0]-face[(i+1)%3][0],x[1]-face[(i+1)%3][1])));
    const rayon=Math.min(limite*.78,.006+.019*r());
    const q=face.map(x=>{const a=Math.atan2(x[1]-centre[1],x[0]-centre[0]),d=rayon*(.55+.45*r());return [centre[0]+d*Math.cos(a),centre[1]+d*Math.sin(a)];});
    for(let i=0;i<3;i++){const j=(i+1)%3;surface(p,face[i],face[j],q[j]);surface(p,face[i],q[j],q[i]);}
    murs(p,q.slice().reverse());surface(g,q[0],q[1],q[2]);murs(g,q);
  }
  B.poste['reparations-route']={
    // Recul signé : négatif du côté chaussée. Un pansement indépendant.
    placement:{recul:[-2.0,-.8],pas:18,souplesse:0,rayon:1.35,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},g=entier(o.graine),r=alea(g),loin=o.niveau===1;
      const hasard=r(),forme=Number.isInteger(o.variante)&&o.variante>=0&&o.variante<5?o.variante:Math.floor(hasard*5);
      const pieces=[],table=Object.create(null),piece=nom=>{if(!table[nom]){const [mat,couleur]=PALETTE[nom];table[nom]={nom:'poste-reparations-route-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'reparations-route'};pieces.push(table[nom]);}return table[nom];};
      const contour=FORMES[forme].map(p=>[p[0]*(.98+.04*r()),p[1]*(.96+.08*r())]);
      const angle=(r()-.5)*.12,ca=Math.cos(angle),sa=Math.sin(angle),a=[],b=[];
      const tourner=p=>[p[0]*ca-p[1]*sa,p[0]*sa+p[1]*ca];
      for(let i=0;i<contour.length;i++)for(let k=0;k<3;k++){
        const p=mix(contour[i],contour[(i+1)%contour.length],k/3),l=Math.hypot(...p),dent=k?(r()-.5)*.025:0;
        const x=p[0]/l,z=p[1]/l;
        const suivant=contour[(i+1)%contour.length],prec=contour[(i+contour.length-1)%contour.length],courant=contour[i];
        const n=unit(suivant[1]-courant[1],courant[0]-suivant[0]),np=unit(courant[1]-prec[1],prec[0]-courant[0]);
        const proj=k?n[0]*x+n[2]*z:((n[0]+np[0])*x+(n[2]+np[2])*z)/2;
        const largeur=(.009+.022*r())/Math.max(.40,proj);
        if(!loin||k===0){a.push(tourner([p[0]+x*dent,p[1]+z*dent]));b.push(tourner([p[0]+x*(dent+largeur),p[1]+z*(dent+largeur)]));}
      }
      const enrobe=piece('enrobe'),joint=piece('joint');
      enrobe.couleur=enrobe.couleur.map(c=>c*(.92+.16*hasard));
      anneau(joint,a,b);murs(joint,b);murs(joint,a.slice().reverse());murs(enrobe,a);
      if(loin){for(let i=0;i<a.length;i++)surface(enrobe,[0,0],a[i],a[(i+1)%a.length]);return pieces;}
      const m=a.map(p=>mix([0,0],p,.35+.38*r())),faces=[];
      for(let i=0;i<a.length;i++){const j=(i+1)%a.length;faces.push([[0,0],m[i],m[j]],[m[i],a[i],a[j]],[m[i],a[j],m[j]]);}
      const indices=faces.map((_,i)=>i);for(let i=indices.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[indices[i],indices[j]]=[indices[j],indices[i]];}
      const compte=Math.min(faces.length,Math.floor((1600-16*a.length)/24)),choix=new Set(indices.slice(0,compte));
      for(let i=0;i<faces.length;i++){const f=faces[i];if(choix.has(i))fleck(enrobe,piece('granulat'+Math.floor(r()*3)),f,r);else surface(enrobe,...f);}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
