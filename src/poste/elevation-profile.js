(function(B){'use strict';B.poste=B.poste||{};
  // Profil vertical, face +x, largeur z, hauteur y, ancrage y=0.
  // altitudes : échantillons régulièrement espacés en distance ; position : [0,1].
  // Sans altitudes, aperçu synthétique déterministe, jamais un relief réel.
  const NOM='elevation-profile', W=.15,H=.05;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l);};
  const normal=(a,b,c)=>unit([(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])]);
  function triangle(p,a,b,c,na,nb,nc){const n=normal(a,b,c);p.tri.push([a,b,c,na||n,nb||n,nc||n]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){triangle(p,a,b,c,na,nb,nc);triangle(p,a,c,d,na,nc,nd);}
  // Contour horaire en coordonnées (z,y), donc normale de face +x.
  function contour(w,h,r,k){const v=[];for(let j=0;j<4;j++){
    const cy=j===0||j===3?r:h-r,cz=j<2?-w/2+r:w/2-r;
    for(let i=0;i<=k;i++){const a=-Math.PI/2-j*Math.PI/2-i*Math.PI/(2*k);v.push([cy+r*Math.sin(a),cz+r*Math.cos(a)]);}
  }return v;}
  function coque(p,k){
    const r=.003,b=.00085,d=.0032;
    const a=contour(W,H,r,k), c=contour(W-2*b,H-2*b,r-b,k).map(v=>[v[0]+b,v[1]]);
    const rings=[a.map(v=>[0,...v]),a.map(v=>[d-b,...v]),c.map(v=>[d,...v])];
    const n=a.length, side=a.map((v,i)=>{const j=Math.floor(i/(k+1)),t=-Math.PI/2-j*Math.PI/2-(i%(k+1))*Math.PI/(2*k);return [0,Math.sin(t),Math.cos(t)];});
    const bevel=side.map(v=>unit([1,v[1],v[2]]));
    for(let i=1;i<n-1;i++){triangle(p,rings[0][0],rings[0][i+1],rings[0][i]);triangle(p,rings[2][0],rings[2][i],rings[2][i+1]);}
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,rings[1][j],rings[1][i],rings[0][i],rings[0][j],side[j],side[i],side[i],side[j]);quad(p,rings[2][j],rings[2][i],rings[1][i],rings[1][j],bevel[j],bevel[i],bevel[i],bevel[j]);}
  }
  function prism(p,poly,x0,x1){const a=poly.map(v=>[x0,...v]),b=poly.map(v=>[x1,...v]),n=a.length;
    for(let i=1;i<n-1;i++){triangle(p,b[0],b[i],b[i+1]);triangle(p,a[0],a[i+1],a[i]);}
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,b[j],b[i],a[i],a[j]);}
  }
  function rect(p,z0,z1,y0,y1,x0,x1){prism(p,[[y0,z0],[y1,z0],[y1,z1],[y0,z1]],x0,x1);}
  // Ruban extrudé fermé : pas de faces intérieures entre les intervalles.
  function ribbon(p,z,lo,hi,x0,x1){
    const n=z.length,a=lo.map((y,i)=>[x0,y,z[i]]),b=hi.map((y,i)=>[x0,y,z[i]]),c=lo.map((y,i)=>[x1,y,z[i]]),d=hi.map((y,i)=>[x1,y,z[i]]);
    function smooth(y,s){const e=[];for(let i=0;i<n-1;i++)e.push(unit([0,s*(z[i+1]-z[i]),s*(y[i]-y[i+1])]));return y.map((_,i)=>i===0?e[0]:i===n-1?e[n-2]:unit(e[i-1].map((v,j)=>v+e[i][j])));}
    const nl=smooth(lo,-1),nh=smooth(hi,1);
    for(let i=0;i<n-1;i++){const j=i+1;quad(p,c[i],d[i],d[j],c[j]);quad(p,a[i],a[j],b[j],b[i]);quad(p,d[j],d[i],b[i],b[j],nh[j],nh[i],nh[i],nh[j]);quad(p,c[i],c[j],a[j],a[i],nl[i],nl[j],nl[j],nl[i]);}
    quad(p,d[0],c[0],a[0],b[0]);quad(p,c[n-1],d[n-1],b[n-1],a[n-1]);
  }
  function samples(o){
    const v=o.altitudes;
    if((Array.isArray(v)||ArrayBuffer.isView(v))&&Number.isInteger(v.length)&&v.length>=2){
      const a=Array.from(v);if(a.every(Number.isFinite)){
        let scale=1;for(const x of a)scale=Math.max(scale,Math.abs(x));
        let min=Infinity,max=-Infinity;for(let i=0;i<a.length;i++){a[i]/=scale;min=Math.min(min,a[i]);max=Math.max(max,a[i]);}
        return a.map(x=>max>min?(x-min)/(max-min):.5);
      }
    }
    let h=2166136261;const g=typeof o.graine==='string'||Number.isFinite(o.graine)?String(o.graine):'46';
    for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    const k=((h>>>0)/4294967296-.5)*.11;
    const a=[.24,.46+k,.89,.73,.32,.11,.39,.61-k,1,.71,.43,.24];
    // Hermite monotone : tangentes nulles aux extrema, sans dépassement.
    const d=a.slice(1).map((v,i)=>v-a[i]),m=a.map((_,i)=>i===0?d[0]:i===a.length-1?d[i-1]:d[i-1]*d[i]>0?2*d[i-1]*d[i]/(d[i-1]+d[i]):0);
    return Array.from({length:89},(_,j)=>{const i=Math.min(a.length-2,Math.floor(j/8)),t=j/8-i,t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*a[i]+(t3-2*t2+t)*m[i]+(-2*t3+3*t2)*a[i+1]+(t3-t2)*m[i+1];});
  }
  function interp(a,t){const p=clamp(t,0,1)*(a.length-1),i=Math.min(a.length-2,Math.floor(p)),f=p-i;return a[i]*(1-f)+a[i+1]*f;}
  // Simplification adaptative : conserve les extrêmes plutôt que de sauter un pic.
  function noeuds(a,n){const p=[0,1],last=a.length-1;while(p.length<n+1){let best=-1,at=0,t=0;
    for(let i=0;i<p.length-1;i++){const l=p[i],r=p[i+1],u=interp(a,l),v=interp(a,r);
      const score=(r-l)*1e-8;if(score>best){best=score;at=i;t=(l+r)/2;}
      for(let j=Math.floor(l*last)+1;j<r*last-1e-10;j++){const q=j/last;if(q<=l+1e-10)continue;const err=Math.abs(a[j]-(u+(v-u)*(q-l)/(r-l)));if(err>best){best=err;at=i;t=q;}}
    }p.splice(at+1,0,t);
  }return p;}
  B.poste[NOM]={placement:{recul:[0,0],pas:.15,souplesse:0,rayon:.08,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      coque(piece('coque',7.375,[.012,.015,.018]),loin?1:5);
      const z0=-.067,z1=.067,y0=.007,y1=.043;
      const grille=piece('grille',7,[.055,.052,.044]);
      for(let j=0;j<(loin?2:4);j++){const y=y0+(y1-y0)*j/(loin?2:4);rect(grille,z0,z1,y,y+.00022,.00321,.0033);}
      if(!loin)for(let j=1;j<5;j++){const z=z0+(z1-z0)*j/5;rect(grille,z-.00011,z+.00011,y0+.0004,y1,.00321,.00329);}
      const a=samples(o),n=loin?9:50,times=noeuds(a,n),z=[],low=[],haut=[],mid=[],upper=[];
      for(let i=0;i<=n;i++){const t=times[i];z.push(z0+(z1-z0)*t);low.push(y0+.0005);const y=.010+.031*clamp(interp(a,t),0,1);haut.push(y);mid.push(y0+.0005+(y-y0-.0005)*.43);upper.push(y0+.0005+(y-y0-.0005)*.78);}
      ribbon(piece('aire',17,loin?[.15,.063,.012]:[.095,.039,.009]),z,low,haut,.00331,.00348);
      if(!loin){ribbon(piece('ambre-profond',17,[.145,.057,.010]),z,mid,haut,.00349,.00353);ribbon(piece('ambre-haut',17,[.22,.087,.013]),z,upper,haut,.00354,.00359);}
      ribbon(piece('courbe',16,[.94,.37,.025]),z,haut.map(y=>y-(loin?.00076:.00062)),haut.map(y=>y+(loin?.00076:.00062)),.00361,.00385);
      const t=Number.isFinite(o.position)?clamp(o.position,0,1):.56,cz=z0+(z1-z0)*t;
      const cursor=piece('curseur',16,[.82,.52,.13]);
      rect(cursor,cz-.00033,cz+.00033,y0-.001,y1+.001,.00388,.00405);
      let i=0;while(i<n-1&&times[i+1]<t)i++;const f=(t-times[i])/(times[i+1]-times[i]),cy=haut[i]*(1-f)+haut[i+1]*f;
      prism(piece('repere',16,[1,.83,.48]),[[cy-.00145,cz],[cy,cz-.00145],[cy+.00145,cz],[cy,cz+.00145]],.00406,.00432);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
