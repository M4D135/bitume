(function(B){'use strict';B.poste=B.poste||{};
  const NOM='prise-air-haute-b', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;
  }
  function random(g){let s=seed(g);return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales pondérées par angle, sur la vraie topologie du conduit creux.
  function mesh(piece,p,faces){
    const n=p.map(()=>[0,0,0]);
    const fn=faces.map(f=>{
      const d=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));
      for(let k=0;k<3;k++){
        const i=f[k],u=sub(p[f[(k+1)%3]],p[i]),v=sub(p[f[(k+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let j=0;j<3;j++)n[i][j]+=w*d[j];
      }return d;
    });
    const smooth=n.map(unit);
    faces.forEach((f,i)=>piece.tri.push([...f.map(j=>p[j]),...f.map(j=>dot(smooth[j],fn[i])>1e-5?smooth[j]:fn[i])]));
  }
  function loft(piece,rings,closed){
    const p=rings.flat(),n=rings[0].length,f=[];
    for(let k=0;k<rings.length-(closed?0:1);k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=((k+1)%rings.length)*n+j,c=((k+1)%rings.length)*n+(j+1)%n,d=k*n+(j+1)%n;
      f.push([a,b,c],[a,c,d]);
    }
    if(!closed){
      const last=(rings.length-1)*n;
      for(let i=1;i<n-1;i++)f.push([0,i,i+1],[last,last+i+1,last+i]);
    }
    mesh(piece,p,f);
  }
  // Support en carbone moulé, bas plat au plan de montage, sommet arrondi.
  function pied(piece,loin,exterieur){
    const angles=loin?[0,Math.PI/2,Math.PI,3*Math.PI/2]:[0,.62,1.20,Math.PI/2,Math.PI,3*Math.PI/2,5.08,5.66];
    const rings=exterieur.slice(loin?2:4).map((ring,i,a)=>{
      const [x,y,z]=ring[ring.length/2];
      const t=i/(a.length-1),w=.013+.025*Math.sin(Math.PI*(.19+.73*t));
      return angles.map(a=>[x,(y+.0016)*(Math.cos(a)+1)/2,z+w*Math.sin(a)]);
    });
    loft(piece,rings,false);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.5,souplesse:0,rayon:.28,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=random(o.graine);
      const phase=r()*TAU,phase2=r()*TAU,shift=(r()-.5)*.021,tilt=(r()-.5)*.035;
      const pieces=[];
      function piece(n,mat,couleur){const p={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      // [x, centre y, demi-hauteur, demi-largeur, inclinaison longitudinale]
      // Le retour intérieur va jusqu'à la sortie : aucun disque noir factice.
      // La lèvre a un rayon réel de 2 mm, et non un bourrelet décoratif.
      const exterieur=[
        [.248,.127,.097,.123,0], [.237,.127,.099,.125,.005],
        [.215,.126,.101,.125,.010], [.175,.121,.100,.121,.014],
        [.122,.110,.093,.111,.015], [.060,.096,.083,.100,.013],
        [-.018,.079,.070,.088,.010], [-.096,.065,.057,.075,.007],
        [-.166,.053,.045,.063,.003], [-.222,.045,.035,.051,0],
        [-.250,.043,.031,.047,0]
      ];
      const interieur=[
        [-.250,.043,.027,.043,0],[-.222,.045,.031,.047,0],
        [-.166,.053,.041,.059,.003],[-.096,.065,.053,.071,.007],
        [-.018,.079,.066,.084,.010],[.060,.096,.079,.096,.013],
        [.122,.110,.089,.107,.015],[.175,.121,.096,.117,.014],
        [.215,.126,.097,.121,.010],[.237,.127,.095,.121,.005],
        [.248,.127,.093,.119,0]
      ];
      // Bord avant arrondi, asymétrie faible de stratification et forme non répétée.
      const levre=[[.249414,.127,.093586,.119586,0],[.250,.127,.095,.121,0],[.249414,.127,.096414,.122414,0]];
      const profil=loin?[exterieur[0],exterieur[2],exterieur[4],exterieur[6],exterieur[8],exterieur[10],interieur[0],interieur[2],interieur[4],interieur[6],interieur[8],interieur[10],levre[1]]:
        [...exterieur,...interieur,...levre];
      const n=loin?14:56;
      const rings=profil.map(([x,cy,ry,rz,sweep])=>Array.from({length:n},(_,i)=>{
        const a=i*TAU/n,c=Math.cos(a),s=Math.sin(a),t=(.25-x)/.5;
        const irr=1+.016*Math.sin(2*a+phase)+.009*Math.sin(3*a+phase2+.7*t)+.006*Math.sin(a+2.2*t+phase);
        // L'ovalisation est continue sur toute la peau, y compris au retour.
        const y=cy+ry*c*irr+tilt*rz*s*(1-.5*t);
        const z=shift*t+rz*s*irr*(1-.055*c+.012*Math.sin(a+phase)*t)+ry*c*.014*Math.sin(phase2+t);
        return [x-sweep*c,y,z];
      }));
      loft(piece('conduit',7.125,[.050,.053,.057]),rings,true);
      pied(piece('semelle',7.125,[.028,.031,.034]),loin,rings.slice(0,loin?6:11));
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
