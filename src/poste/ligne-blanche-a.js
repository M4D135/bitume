(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='ligne-blanche-a';
  const PALETTE={peinture:[18.125,[.71,.70,.65]],silex:[23,[.115,.106,.094]],
    basalte:[23,[.071,.065,.060]],calcaire:[23,[.184,.168,.143]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Un caillou affleurant dans une lacune réelle, jamais une pastille sur la peinture.
  function granulat(piece,contour,r){
    const c=contour.reduce((a,p)=>a.map((v,i)=>v+p[i]/4),[0,0,0]);
    const p=[[c[0],0,c[2]],[c[0]+.0005*(r()-.5),.0025+.0004*r(),c[2]+.0005*(r()-.5)]];
    const n=[[0,-1,0],[0,1,0]];
    for(const q of contour){const v=mix(c,q,.64+.13*r());v[1]=.0007+.00035*r();p.push(v);n.push(unit([v[0]-c[0],0,v[2]-c[2]]));}
    const centre=[c[0],.001,c[2]];
    for(let i=0;i<4;i++)for(const f of [[0,2+i,2+(i+1)%4],[1,2+(i+1)%4,2+i]]){
      let d=cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]));
      if(dot(d,sub(p[f[0]],centre))<0){[f[1],f[2]]=[f[2],f[1]];d=d.map(v=>-v);}
      const face=unit(d);piece.tri.push([...f.map(j=>p[j]),...f.map(j=>dot(face,n[j])>1e-8?n[j]:face)]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:4,souplesse:0,rayon:2.002,raccord:4},
    creer(options){
      const o=options&&typeof options==='object'?options:{};
      const loin=o.niveau===1, r=alea(seed(o.graine)), N=loin?16:64;
      const pieces=[], registre=Object.create(null);
      function piece(k){if(!registre[k]){const [mat,couleur]=PALETTE[k];registre[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(registre[k]);}return registre[k];}
      const p=[], faces=[], bord=new Map(), trous=[];
      const ajouter=v=>(p.push(v),p.length-1);
      function triangle(a,b,c){faces.push([a,b,c]);for(const [u,v] of [[a,b],[b,c],[c,a]]){const k=Math.min(u,v)+','+Math.max(u,v);if(bord.has(k))bord.delete(k);else bord.set(k,[u,v]);}}
      function quad(a,b,c,d){
        const aire=(i,j,k)=>cross(sub(p[j],p[i]),sub(p[k],p[i]))[1];
        // La meilleure diagonale évite les replis des quadrilatères concaves.
        if(Math.min(aire(a,b,c),aire(a,c,d))>=Math.min(aire(a,b,d),aire(b,c,d))){triangle(a,b,c);triangle(a,c,d);}
        else{triangle(a,b,d);triangle(b,c,d);}
      }
      // Les deux extrémités ont la même section, indépendamment de la graine et du LOD.
      // Les stations proches des joints ont une surface parfaitement horizontale.
      for(let i=0;i<=N;i++){
        const joint=i<=1||i>=N-1;
        const x=-2+4*i/N+(joint?0:(r()-.5)*.032);
        const erosion=()=>.0003+.0095*Math.pow(r(),2.4)+.0018*Math.pow(Math.sin(i*.39),4);
        const z0=-.075+(joint?0:erosion()),z2=.075-(joint?0:erosion());
        const z1=joint?0:(r()-.5)*.025;
        for(const [k,z] of [z0,z1,z2].entries()){
          const usure=k===1?0:Math.min(.0011,(.075-Math.abs(z))*.12);
          ajouter([x,joint?.003:.00255+.00045*r()-usure,z]);
        }
      }
      // Lacunes dispersées, une au plus par cellule. Les anneaux sont triangulés
      // jusqu'au plan du sol : l'enrobé reste vraiment visible entre les pierres.
      const candidats=[];
      for(let i=2;i<N-2;i++)for(let j=0;j<2;j++)candidats.push(i*2+j);
      for(let i=candidats.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[candidats[i],candidats[j]]=[candidats[j],candidats[i]];}
      const selection=new Set(candidats.slice(0,loin?2:40));
      for(let i=0;i<N;i++)for(let j=0;j<2;j++){
        const q=[3*i+j,3*i+j+1,3*(i+1)+j+1,3*(i+1)+j];
        if(!selection.has(i*2+j)){quad(...q);continue;}
        const u=.28+.44*r(),v=.24+.52*r();
        const hx=Math.min(.19,(.0035+.0045*r())/(p[q[3]][0]-p[q[0]][0]));
        const hz=Math.min(.19,(.0035+.0045*r())/(p[q[1]][2]-p[q[0]][2]));
        const h=[],su=.32*(r()-.5),sv=.32*(r()-.5);
        for(const [sx,sz] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
          const a=u+hx*(sx*(.65+.35*r())+sz*su),b=v+hz*(sz*(.65+.35*r())+sx*sv);
          const point=mix(mix(p[q[0]],p[q[3]],a),mix(p[q[1]],p[q[2]],a),b);
          point[1]-=.00015+.00022*r();h.push(ajouter(point));
        }
        for(let k=0;k<4;k++)quad(q[k],q[(k+1)%4],h[(k+1)%4],h[k]);
        trous.push(h.map(k=>p[k]));
      }
      // Normales interpolées sur la surface, pli net sur les chants de 3 mm.
      const somme=p.map(()=>[0,0,0]);
      for(const [a,b,c] of faces){const d=cross(sub(p[b],p[a]),sub(p[c],p[a]));for(const k of [a,b,c])for(let j=0;j<3;j++)somme[k][j]+=d[j];}
      const normales=somme.map(unit), bas=p.map(v=>[v[0],0,v[2]]), peinture=piece('peinture');
      const down=[0,-1,0];
      for(const [a,b,c] of faces){peinture.tri.push([p[a],p[b],p[c],normales[a],normales[b],normales[c]],
        [bas[c],bas[b],bas[a],down,down,down]);}
      for(const [a,b] of bord.values()){
        const d=unit(cross(sub(p[a],p[b]),sub(bas[a],p[b])));
        peinture.tri.push([p[b],p[a],bas[a],d,d,d],[p[b],bas[a],bas[b],d,d,d]);
      }
      const teintes=['silex','basalte','calcaire'];
      trous.slice(0,loin?1:24).forEach((h,i)=>granulat(piece(teintes[i%3]),h,r));
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
