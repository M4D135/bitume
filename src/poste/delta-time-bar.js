(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Comparateur 120 x 6 mm, façade vers +x, z positif à droite.
  const NOM = 'delta-time-bar';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };
  // Contour convexe en (z,y), coins à rayon constant, sans sommets doubles.
  function rect(z, y, w, h, r, n) {
    if (!n) return [[z+w/2,y+h/2],[z-w/2,y+h/2],[z-w/2,y-h/2],[z+w/2,y-h/2]];
    const p = [];
    for (let k=0;k<4;k++) {
      const cz=z+(k===0||k===3?1:-1)*(w/2-r), cy=y+(k<2?1:-1)*(h/2-r);
      for (let j=0;j<=n;j++) {
        const a=(k+j/n)*Math.PI/2;
        p.push([cz+r*Math.cos(a),cy+r*Math.sin(a)]);
      }
    }
    return p;
  }
  // Volumes étanches. Normales pondérées par angle, lissées sur les biseaux
  // et séparées des faces planes aux plis francs.
  function volume(piece, rings) {
    const n=rings[0].p.length, v=[], f=[], cap=[];
    for (const ring of rings) for(const [z,y] of ring.p) v.push([ring.x,y,z]);
    const c=[0,0,0]; for(const p of v) for(let j=0;j<3;j++) c[j]+=p[j]/v.length;
    const add=(a,b,d,plat=false)=>{ let ids=[a,b,d];
      let g=cross(sub(v[b],v[a]),sub(v[d],v[a]));
      if(dot(g,sub(v[a],c))<0){ids=[a,d,b];g=g.map(t=>-t);}
      f.push({ids,n:unit(g)});cap.push(plat);
    };
    for(let i=1;i<n-1;i++){add(0,i,i+1,true);const a=(rings.length-1)*n;add(a,a+i,a+i+1,true);}
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n;add(a,b,b+n);add(a,b+n,a+n);
    }
    const adj=v.map(()=>[]);
    f.forEach((face,i)=>face.ids.forEach((a,j)=>{
      const u=sub(v[face.ids[(j+1)%3]],v[a]),w=sub(v[face.ids[(j+2)%3]],v[a]);
      adj[a].push([i,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))]);
    }));
    f.forEach((face,i)=>{
      const normals=face.ids.map(a=>{
        if(cap[i])return face.n.slice();
        const s=[0,0,0];for(const [j,w] of adj[a])if(!cap[j]&&dot(face.n,f[j].n)>.15)for(let k=0;k<3;k++)s[k]+=w*f[j].n[k];
        return unit(s);
      });
      piece.tri.push([...face.ids.map(a=>v[a]),...normals]);
    });
  }
  function creer(options) {
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    // Ecart en secondes (négatif = avance à gauche), saturation à ±2 s.
    const ecart=Number.isFinite(o.ecart)?clamp(o.ecart,-2,2):0;
    const z=ecart*.0265;
    function boite(p,cz,cy,w,h,r,x0,x1,b=0){
      const n=loin?(p.nom.endsWith('carter')||p.nom.endsWith('fond')?1:0):3;
      const profil=(x,i)=>({x,p:rect(cz,cy,w-2*i,h-2*i,Math.max(0,r-i),n)});
      volume(p,loin||!b?[profil(x0,0),profil(x1,0)]:[profil(x0,b),profil(x0+b,0),profil(x1-b,0),profil(x1,b)]);
    }
    boite(piece('carter',1.125,[.063,.073,.085]),0,.003,.12,.006,.00085,-.0012,.00115,.00018);
    boite(piece('fond',7,[.012,.016,.020]),0,.003,.118,.0048,.00065,.00116,.00145,.00007);
    boite(piece('rail',17,[.045,.051,.058]),0,.00185,.111,.00024,.00009,.00146,.00154);
    const graduations=piece('reperes',1.125,[.24,.26,.28]);
    for(let i=-5;i<=5;i++){
      if(loin&&i!==-5&&i!==-2&&i!==0&&i!==2&&i!==5)continue;
      const h=i===0?.00088:i%5===0?.00066:.00043;
      boite(graduations,i*.0106,.00116,i%5===0?.00034:.00024,h,.00009,.00146,.00157);
    }
    // Le gris, repère fixe, dépasse sous la flèche ambre au point zéro.
    // Les deux curseurs occupent des plans distincts, sans z-fighting.
    function fleche(p,cz,cy,w,h,x0,x1){
      const profil=(x,s)=>({x,p:[[cz-w*s/2,cy+h*s/3],[cz,cy-2*h*s/3],[cz+w*s/2,cy+h*s/3]]});
      volume(p,loin?[profil(x0,1),profil(x1,1)]:[profil(x0,.88),profil(x0+.00012,1),profil(x1-.00012,1),profil(x1,.82)]);
    }
    fleche(piece('reference-grise',1.125,[.26,.29,.32]),0,.00345,.0071,.00420,.00159,.00202);
    fleche(piece('curseur-ambre',17,[.92,.31,.022]),z,.00348,.0057,.00360,.00208,.00255);
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.061,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
