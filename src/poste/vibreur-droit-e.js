(function(B){'use strict';B.poste=B.poste||{};
  const NOM='vibreur-droit-e';
  const palette={terre:[7,[.055,.035,.021]],rouge:[18.125,[.32,.031,.023]],creme:[18.125,[.55,.48,.37]],rougeUse:[18.125,[.29,.061,.041]],cremeUse:[18.125,[.42,.37,.29]],beton:[23,[.22,.19,.15]],granulat:[23,[.10,.087,.071]],gomme:[7,[.056,.060,.068]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function rng(g){let s=typeof g==='number'&&Number.isFinite(g)?g>>>0:2166136261;if(typeof g==='string')for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Faces orientées explicitement; lissage seulement entre faces non opposées.
  function mesh(piece,p,f,crete){
    const n=f.map(([a,b,c])=>unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))));
    const adj=p.map(()=>[]);f.forEach((face,i)=>face.forEach(j=>adj[j].push(i)));
    f.forEach((face,i)=>{const ns=face.map(j=>{const sum=[0,0,0];for(const k of adj[j])if(dot(n[k],n[i])>.44&&!(p[j][0]===crete&&n[k][1]>.6&&n[i][1]>.6&&n[k][0]*n[i][0]<-.001)){for(let a=0;a<3;a++)sum[a]+=n[k][a];}return unit(sum);});piece.tri.push([...face.map(j=>p[j]),...ns]);});
  }
  // Section parcourue dans le plan yz: dessous, flanc route, dessus, flanc extérieur.
  // Les anneaux sont ordonnés sur x; les extrémités ont la même phase de dent.
  function anneaux(piece,rings,crete){const p=rings.flat(),m=rings[0].length,f=[];
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m,c=b+m,d=a+m;f.push([a,b,c],[a,c,d]);}
    const e=(rings.length-1)*m;for(let j=1;j<m-1;j++)f.push([0,j+1,j],[e,e+j,e+j+1]);mesh(piece,p,f,crete);
  }
  function boite(piece,a,b){const section=x=>[[x,a[1],a[2]],[x,b[1],a[2]],[x,b[1],b[2]],[x,a[1],b[2]]];anneaux(piece,[section(a[0]),section(b[0])]);}
  B.poste[NOM]={placement:{recul:[0,0],pas:4,souplesse:0,rayon:Math.hypot(2,.45),raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,initial=rng(o.graine),pieces=[],par={};
    function piece(k){if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[k]);}return par[k];}
    boite(piece('terre'),[-2,0,-.45],[2,.007,.45]);
    for(let i=0;i<8;i++){
      const r=rng(initial()*4294967296),x=-2+i*.5, debut=x+.009, fin=x+.491;
      const haut=.024, pente=.045, dent=.023+.009*r(), crete=x+.32+.035*r();
      const profil=loin?[[debut,0],[crete,dent],[fin,0]]:[[debut,0],[debut+.014,.002],[crete,dent],[fin-.014,.002],[fin,0]];
      const section=([xx,h])=>loin?[[xx,.007,-.45],[xx,haut+h,-.45],[xx,haut+pente+h,.45],[xx,.007,.45]]:[[xx,.007,-.45],[xx,haut+h-.008,-.45],[xx,haut+h,-.435],[xx,haut+pente+h,.435],[xx,haut+pente+h-.008,.45],[xx,.007,.45]];
      const base=i%2?'creme':'rouge';anneaux(piece(base),profil.map(section),crete);
      function hauteur(px,pz){let j=0;while(j<profil.length-2&&px>profil[j+1][0])j++;const [a,h]=profil[j],[b,k]=profil[j+1];return haut+h+(k-h)*(px-a)/(b-a)+pente*(pz+(loin?.45:.435))/(loin?.9:.87);}
      // Eclats polygonaux peu saillants, projetés sur le plan local de la dent.
      // Les petits prismes fermés ont un dessus irrégulier, pas de texture ni decal.
      if(!loin)for(let k=0;k<10;k++){
        const j=k%2?2:1, a=profil[j][0],b=profil[j+1][0];
        const cx=a+(b-a)*(.18+.64*r()),cz=k===7?-.397:k<4?-.24+.14*(r()-.5):(r()-.5)*.76;
        const rx=Math.min(.016+(k<4?.075:.032)*r(),(cx-a)*.8,(b-cx)*.8),rz=k===7?.019+.013*r():.008+(k<4?.055:.029)*r();
        const m=k%3===0?5:4,phase=r()*Math.PI*2,p=[],f=[];
        for(let l=0;l<m;l++){const angle=phase+l*2*Math.PI/m,s=.68+.32*r();const px=cx+rx*s*Math.cos(angle),pz=cz+rz*s*Math.sin(angle);p.push([px,hauteur(px,pz)-.00035,pz]);}
        for(let l=0;l<m;l++){const [px,,pz]=p[l];p.push([px,hauteur(px,pz)+.00065+.00035*r(),pz]);}
        // Le contour dans xz est antihoraire: sa normale est -y.
        for(let l=1;l<m-1;l++)f.push([0,l,l+1],[m,m+l+1,m+l]);
        for(let l=0;l<m;l++){const j=(l+1)%m;f.push([l,l+m,j+m],[l,j+m,j]);}
        mesh(piece(k===0?'gomme':k===2?'granulat':k===3||k===7?'beton':base+'Use'),p,f);
      }
      if(loin){ // Une trace d'usure fermée par dent, sur la rampe longue.
        const cx=x+.11+.12*r(),cz=(r()-.5)*.3,w=.035+.02*r(),d=.035;
        const p=[[cx-w,0,cz-d],[cx+w,0,cz-d*.5],[cx,0,cz+d]].map(([px,,pz])=>[px,hauteur(px,pz)-.0005,pz]);
        p.push([cx,hauteur(cx,cz)+.0015,cz]);mesh(piece(base+'Use'),p,[[0,1,2],[0,3,1],[1,3,2],[2,3,0]]);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
