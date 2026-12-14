(function(B){'use strict';B.poste=B.poste||{};
  // Coiffe d'allumage moulée, 200 × 120 mm. Axes x avant, y haut, z droite.
  const NOM='coiffe-allumage', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const normal=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 193;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Anneaux horizontaux, sens trigonométrique dans x/z, du bas vers le haut.
  // Faces extérieures et bouchons fermés ; gaines lissées sans arrondir les coupes.
  function loft(p,rings,smooth){
    const n=rings[0].length, m=rings.length, v=rings.flat(), f=[];
    const ns=v.map(()=>[0,0,0]);
    for(let k=0;k<m-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=a+n,d=b+n;
      f.push([a,c,d],[a,d,b]);
      const q=normal(v[a],v[c],v[d]);
      for(const i of [a,b,c,d])for(let k=0;k<3;k++)ns[i][k]+=q[k];
    }
    const s=ns.map(unit);
    for(const t of f){const q=normal(...t.map(i=>v[i]));p.tri.push([...t.map(i=>v[i]),...t.map(i=>smooth?s[i]:q)]);}
    const bas=[0,-1,0],haut=[0,1,0],o=(m-1)*n;
    for(let j=1;j<n-1;j++){
      p.tri.push([v[0],v[j],v[j+1],bas,bas,bas]);
      p.tri.push([v[o],v[o+j+1],v[o+j],haut,haut,haut]);
    }
  }
  function rect(x,y,z,hx,hz,c){
    const p=c?[[-hx+c,-hz],[hx-c,-hz],[hx,-hz+c],[hx,hz-c],[hx-c,hz],[-hx+c,hz],[-hx,hz-c],[-hx,-hz+c]]:[[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]];
    return p.map(([a,b])=>[x+a,y,z+b]);
  }
  function ring(x,y,z,r,n,phase=0){return Array.from({length:n},(_,i)=>{const a=phase+TAU*i/n;return [x+r*Math.cos(a),y,z+r*Math.sin(a)];});}
  // Tête de vis avec vraie fente ouverte sur les deux bords (pas de décalque).
  function visFendue(p,x,angle){
    const a=.0057,b=.0041,w=.00085;
    const contour=[[a,-w],[a,w],[b,b],[-b,b],[-a,w],[-a,-w],[-b,-b],[b,-b]];
    const anneau=y=>contour.map(([u,v])=>[x+u*Math.cos(angle)-v*Math.sin(angle),y,u*Math.sin(angle)+v*Math.cos(angle)]);
    const base=anneau(.162),haut=anneau(.171),fond=anneau(.167),bord=new Set([0,1,4,5]);
    const tri=(a,b,c)=>{const n=normal(a,b,c);p.tri.push([a,b,c,n,n,n]);};
    const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
    for(let i=1;i<7;i++)tri(base[0],base[i],base[i+1]);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      if(i===0||i===4){quad(base[i],fond[i],fond[j],base[j]);continue;}
      if(bord.has(i)){tri(base[i],fond[i],haut[j]);tri(fond[i],haut[i],haut[j]);}
      else tri(base[i],haut[i],haut[j]);
      if(bord.has(j)){tri(base[i],haut[j],fond[j]);tri(base[i],fond[j],base[j]);}
      else tri(base[i],haut[j],base[j]);
    }
    quad(haut[4],haut[3],haut[2],haut[1]);
    quad(haut[0],haut[7],haut[6],haut[5]);
    quad(fond[5],fond[4],fond[1],fond[0]);
    quad(fond[1],fond[4],haut[4],haut[1]);
    quad(fond[5],fond[0],haut[0],haut[5]);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.25,souplesse:0,rayon:.14,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[];
    function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
    const corps=piece('corps',7.375,[.026,.028,.030]);
    if(loin)loft(corps,[rect(0,.110,0,.1,.06,0),rect(0,.169,0,.1,.06,0)],false);
    else{
      loft(corps,[rect(0,.110,0,.094,.054,.008),rect(0,.116,0,.1,.06,.008),rect(0,.158,0,.1,.06,.008),rect(0,.165,0,.093,.053,.008)],false);
      const joint=piece('joint',7.25,[.012,.011,.010]);
      loft(joint,[rect(0,.110,0,.096,.056,.008),rect(0,.114,0,.099,.059,.008)],false);
      const capot=piece('plaque',7.375,[.035,.037,.039]);
      loft(capot,[rect(0,.164,0,.077,.045,.009),rect(0,.169,0,.073,.041,.009)],false);
    }
    const cables=piece('cables',7.25,[.012,.013,.014]);
    const boots=loin?null:piece('manchons',7.375,[.023,.024,.025]);
    for(let i=0;i<8;i++){
      const cote=i<4?-1:1, x=((i%4)-1.5)*.045+cote*.004,z=cote*.029;
      const dx=((i%4)-1.5)*.006+(r()-.5)*.006,dz=cote*(.015+.004*r()),rr=.0044+.0006*r();
      const fin=x+dx,lat=z+dz;
      if(loin)loft(cables,[ring(fin,0,lat,rr,3),ring(x,.111,z,rr,3)],true);
      else{
        loft(cables,[ring(fin,0,lat,rr,6),ring(x+dx*.94,.031,z+dz*.98,rr,6),ring(x+dx*.50,.063,z+dz*.63,rr,6),ring(x+dx*.09,.087,z+dz*.10,rr,6),ring(x,.107,z,rr,6)],true);
        loft(boots,[ring(x,.084,z,.0063,6),ring(x,.114,z,.0085,6)],true);
      }
    }
    const vis=piece('vis',1.125,[.37,.35,.32]);
    for(const x of [-.087,.087]){
      if(loin)loft(vis,[ring(x,.168,0,.0055,3),ring(x,.171,0,.0055,3)],true);
      else visFendue(vis,x,(r()-.5)*.8);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
