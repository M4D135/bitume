(function(B){'use strict';B.poste=B.poste||{};
  // Deux lisses embouties de quatre mètres, courbées sur R=25 m.
  // L'amont recouvre l'aval côté chaussée (-z) : aucun chant ne fait face au trafic +x.
  const NOM='glissiere-courbe-e',R=25;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const pos=(s,y,d)=>{const a=s/R;return [(R-d)*Math.sin(a),y,R-(R-d)*Math.cos(a)];};
  const norm=(s,y,z)=>[-Math.sin(s/R)*z,y,Math.cos(s/R)*z];
  function face(p,a,b,c,ns){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,...(ns?ns.map(v=>dot(n,v)>1e-8?v:n):[n,n,n])]);
  }
  function quad(p,a,b,c,d,ns){face(p,a,b,c,ns&&[ns[0],ns[1],ns[2]]);face(p,a,c,d,ns&&[ns[0],ns[2],ns[3]]);}
  const DETAIL=[[.485,.013],[.491,.003],[.505,-.012],[.529,-.056],[.556,-.070],[.585,-.057],[.625,-.009],[.644,.008],[.656,.008],[.675,-.009],[.715,-.057],[.744,-.070],[.771,-.056],[.795,-.012],[.809,.003],[.815,.013]];
  const LOIN=[DETAIL[0],DETAIL[4],DETAIL[6],[.65,.008],DETAIL[9],DETAIL[11],DETAIL[15]];
  // Le LOD compense la flèche des cordes plus longues au recouvrement.
  const stationsLoin=[0,2.1,4.2],stationsPres=[0,.24,1.1,2.1,3.1,3.96,4.2];
  function decal(t,loin){return (loin ? .010 : .0045)*(Math.max(0,1-t/.24)-Math.max(0,1-(4.2-t)/.24));}
  // Intersection exacte de la corde avec le rayon du point de fixation.
  function offset(t,loin){const st=loin?stationsLoin:stationsPres;let i=1;while(i<st.length-1&&st[i]<t)i++;
    const a=(t-st[i-1])/R,b=(st[i]-t)/R,r0=R-decal(st[i-1],loin),r1=R-decal(st[i],loin);
    return R-r0*r1*Math.sin(a+b)/(r1*Math.sin(b)+r0*Math.sin(a));
  }
  function lisse(p,debut,loin){
    const profil=loin?LOIN:DETAIL,n=profil.length;
    const contour=profil.concat(profil.slice().reverse().map(([y,d])=>[y,d+.003]));
    const normals=contour.map((v,j)=>{
      const a=contour[(j+contour.length-1)%contour.length],b=contour[(j+1)%contour.length];
      const u=unit([v[1]-a[1],a[0]-v[0]]),w=unit([b[1]-v[1],v[0]-b[0]]);
      return unit([u[0]+w[0],u[1]+w[1]]);
    });
    const stations=loin?stationsLoin:stationsPres;
    const rings=stations.map(t=>contour.map(([y,d])=>pos(debut+t,y,d+decal(t,loin))));
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<2*n;j++){
      const k=(j+1)%(2*n),a=debut+stations[i],b=debut+stations[i+1];
      const na=norm(a,...normals[j]),nb=norm(a,...normals[k]),nc=norm(b,...normals[k]),nd=norm(b,...normals[j]);
      quad(p,rings[i][j],rings[i][k],rings[i+1][k],rings[i+1][j],[na,nb,nc,nd]);
    }
    const first=rings[0],last=rings[rings.length-1];
    for(let j=0;j<n-1;j++){
      const k=2*n-1-j;
      quad(p,first[j],first[k],first[k-1],first[j+1]);
      quad(p,last[j],last[j+1],last[k-1],last[k]);
    }
  }
  // Profil de montant en U plié, ouvert à l'opposé de la route.
  function montant(p,s,loin){
    const devant=loin?offset(s+(s<0?4.1:.1),true)+.014:.06;
    const c=loin?[[-.06,.17],[-.06,devant],[.06,devant],[.06,.17]]:
      [[-.06,.17],[-.06,.06],[.06,.06],[.06,.17],[.053,.17],[.053,.067],[-.053,.067],[-.053,.17]];
    const b=c.map(([x,z])=>pos(s+x,0,z)),t=c.map(([x,z])=>pos(s+x,.792,z));
    for(let i=0;i<c.length;i++){const j=(i+1)%c.length;quad(p,b[i],t[i],t[j],b[j]);}
    const f=loin?[[0,1,2],[0,2,3]]:[[0,1,6],[0,6,7],[1,2,5],[1,5,6],[2,3,4],[2,4,5]];
    for(const [i,j,k] of f){face(p,b[i],b[j],b[k]);face(p,t[k],t[j],t[i]);}
  }
  function boite(p,s,y,d,dx,dy,dz){
    const v=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(([x,h,z])=>pos(s+x*dx/2,y+h*dy/2,d+z*dz/2));
    for(const [a,b,c,e] of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])quad(p,v[a],v[b],v[c],v[e]);
  }
  function section(y,profil){
    let i=1;while(i<profil.length-1&&profil[i][0]<y)i++;
    const [a,b]=profil[i-1],[c,d]=profil[i],q=(d-b)/(c-a);
    return [b+(y-a)*q,1/Math.hypot(1,q),q/Math.hypot(1,q)];
  }
  // Tête bombée posée dans le plan tangent de l'embouti, sans trou ni texture.
  function boulon(p,s,y,d,loin,r){
    const [z,vy,vz]=section(y,loin?LOIN:DETAIL),n=loin?4:8;
    const point=(a,b,h)=>pos(s+a,y+b*vy+h*vz,z+d+b*vz-h*vy);
    const bas=[],haut=[];
    for(let i=0;i<n;i++){const a=i*2*Math.PI/n,c=Math.cos(a),e=Math.sin(a);bas.push(point(r*c,r*e,-.001));haut.push(point(r*.8*c,r*.8*e,.004));}
    const tip=point(0,0,.007);
    for(let i=1;i<n-1;i++)face(p,bas[0],bas[i],bas[i+1]);
    for(let i=0;i<n;i++){const j=(i+1)%n;if(loin)face(p,bas[i],tip,bas[j]);else {quad(p,bas[i],haut[i],haut[j],bas[j]);face(p,haut[i],tip,haut[j]);}}
  }
  function graine(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 661;}
  B.poste[NOM]={placement:{recul:[.55,1.1],pas:8,souplesse:0,rayon:4.15,raccord:8},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
    const h=graine(o.graine),v=((Math.imul(h^0x9e3779b9,0x85ebca6b)>>>0)/4294967296-.5)*.018;
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const a=piece('lisse-amont',1.125,[.34+v,.29+v,.25+v]),b=piece('lisse-aval',1.125,[.327+v,.279+v,.241+v]);
    lisse(a,-4.1,loin);lisse(b,-.1,loin);
    const m=piece('montants',1.125,[.19,.172,.151]),vis=piece('boulons',1.125,[.31,.285,.26]);
    const cales=loin?null:piece('entretoises',1.125,[.26,.23,.20]);
    for(const s of [-3,-1,1,3]){montant(m,s,loin);if(!loin){boite(cales,s,.65,.048,.125,.082,.076);boulon(vis,s,.65,0,false,.016);}}
    if(loin){for(const s of [.045,4.045])for(const y of [.556,.744])boulon(vis,s,y,offset(4.145,true),true,.014); }
    else for(const s of [-.045,.045,3.955,4.045])for(const y of [.541,.574,.726,.759]){
      // Deux colonnes par joint, toujours sur la lisse amont visible.
      const d=offset(s+(s<1?4.1:.1),false);
      boulon(vis,s,y,d,false,.012);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
