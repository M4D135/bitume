(function(B){'use strict';
  B.poste=B.poste||{};
  // Arc de 4 m à rayon 12 m, côté route z négatif. Béton, peinture et
  // végétation en volumes fermés ; aucune texture, aucun socle.
  const NOM='bord-beton-e', R=12, H=.064;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Orientation par le centre pour les petits volumes convexes, ou par les
  // indices explicites pour le long ruban. Normales lissées aux plis modérés.
  function mesh(piece,p,f,convexe=true){
    const c=p.reduce((s,v)=>s.map((w,i)=>w+v[i]/p.length),[0,0,0]);
    const adj=p.map(()=>[]), faces=f.map(t=>t.slice());
    const ns=faces.map((t,k)=>{let n=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(convexe&&dot(n,sub(p[t[0]],c))<0){[t[1],t[2]]=[t[2],t[1]];n=n.map(v=>-v);}
      n=unit(n);t.forEach((v,j)=>{const a=sub(p[t[(j+1)%3]],p[v]),b=sub(p[t[(j+2)%3]],p[v]);adj[v].push([k,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);});return n;});
    faces.forEach((t,k)=>{const normal=v=>unit(adj[v].reduce((s,[j,w])=>dot(ns[k],ns[j])>.45?s.map((a,i)=>a+w*ns[j][i]):s,[0,0,0]));
      piece.tri.push([...t.map(v=>p[v]),...t.map(normal)]);});
  }
  B.poste[NOM]={placement:{recul:[.9,1.15],pas:4,souplesse:.04,rayon:2.05,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const s=seed(o.graine), r=rng(s), detail=rng(s^0x9e3779b9), n=loin?5:20;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const verts={printemps:[[.078,.119,.021],[.14,.185,.035]],ete:[[.047,.082,.016],[.105,.125,.027]],automne:[[.040,.054,.013],[.176,.126,.035]],hiver:[[.041,.046,.017],[.113,.088,.038]]}[saison];
      const pieces=[], piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(p);return p;};
      const beton=piece('peinture',18.125,[.60,.56,.49]), brut=piece('eclats',23,[.22,.205,.18]), voile=piece('usure',23,[.43,.39,.33]), fissure=piece('fissures',7,[.047,.040,.032]), herbe=piece('herbe',27,verts[0]), paille=piece('pointes',27,verts[1]);
      function arc(t,z,y){const a=t/R;return [(R+z)*Math.sin(a),y,(R+z)*Math.cos(a)-R*Math.cos(2/R)];}
      // Projection sur les cordes exactes du LOD : les décors suivent le béton.
      function surf(t,z,y){const q=Math.max(0,Math.min(n,(t+2)*n/4)),i=Math.min(n-1,Math.floor(q)),w=q-i;
        const a=arc(-2+4*i/n,z,y),b=arc(-2+4*(i+1)/n,z,y);return a.map((v,j)=>v+(b[j]-v)*w);}
      const p=[], f=[];
      for(let i=0;i<=n;i++){
        const t=-2+4*i/n, d=r(),e=r();
        const section=[[-.125,0],[-.125,.025+.018*d],[-.110+.011*d,H],[.110-.011*e,H],[.125,.026+.020*e],[.125,0]];
        section.forEach(([z,y])=>p.push(arc(t,z,y)));
      }
      for(let i=0;i<n;i++)for(let j=0;j<6;j++){const a=i*6+j,b=i*6+(j+1)%6;f.push([a,b,a+6],[b,b+6,a+6]);}
      for(let j=1;j<5;j++)f.push([0,j+1,j],[n*6,n*6+j,n*6+j+1]);
      mesh(beton,p,f,false);
      // Ecailles minces, avec fond enfoui dans la surface, pas de faces en conflit.
      function eclat(piece,t,z,rx,rz,k){const a=detail()*6.283185307,p=[surf(t,z,H+.0008),surf(t,z,H-.002)],f=[];
        for(let i=0;i<k;i++){const ang=a+i*6.283185307/k,rr=.68+.32*detail();p.push(surf(t+rx*Math.cos(ang)*rr,z+rz*Math.sin(ang)*rr,H+.00025));}
        for(let i=0;i<k;i++){const j=2+i,b=2+(i+1)%k;f.push([0,j,b],[1,b,j]);}mesh(piece,p,f);
      }
      // Ruban noir à section triangulaire : fissure brisée, parfois ramifiée.
      function trait(points,w){const p=[],f=[];points.forEach(([t,z],i)=>{const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),v=w*(i===points.length-1?.48:1),u=-dz/l*v,q=dx/l*v;
        p.push(surf(t+u,z+q,H+.0010),surf(t-u,z-q,H+.0010),surf(t,z,H-.0017));});
        const k=points.length-1;for(let i=0;i<k;i++)for(let j=0;j<3;j++){const a=i*3+j,b=i*3+(j+1)%3;f.push([a,b,a+3],[b,b+3,a+3]);}
        f.push([0,2,1],[k*3,k*3+1,k*3+2]);
        // Le repère du profil est inversé par rapport au ruban béton.
        mesh(fissure,p,f.map(t=>[t[0],t[2],t[1]]),false);
      }
      const cracks=loin?2:5;
      for(let i=0;i<cracks;i++){
        const t=-1.60+3.20*(i+.22)/(cracks-.35)+.12*(detail()-.5), dir=i%2?1:-1;
        const v=.025+.035*detail(), pts=[[t,-.093*dir],[t+v,.018*dir],[t+v+.027+.018*detail(),.091*dir]];
        if(!loin)pts.splice(1,0,[t-.017-.035*detail(),-.044*dir]);
        trait(pts,.0016+.0017*detail());
        if(!loin)trait([[t+v,.018*dir],[t+v+.045,.004*dir],[t+v+.087,-.036*dir]],.0012);
      }
      const chips=loin?2:36;
      for(let i=0;i<chips;i++){
        const t=-1.88+3.76*detail(),z=(i%2?1:-1)*(.051+.025*detail());
        eclat(i%3===0?brut:voile,t,z,.015+.072*detail(),.007+.013*detail(),loin?4:5);
      }
      if(!loin)for(let i=0;i<6;i++){
        const t=-1.6+i*.60+.10*(detail()-.5),z=(i%2?1:-1)*(.030+.018*detail());
        eclat(voile,t,z,.065+.035*detail(),.024+.012*detail(),6);
      }
      // Les touffes poussent à l'extérieur ; les pointes débordent sur le béton.
      const wind=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const clusters=loin?2:5, blades=loin?3:8;
      for(let i=0;i<clusters;i++){
        const t=-1.65+3.3*(i+.15)/(clusters-.7)+.30*(detail()-.5), ample=.65+.5*detail();
        for(let j=0;j<blades;j++){
          const x=t+.20*(detail()-.5),z=.132+.032*detail(), dx=.20*(detail()-.5)+.028*wind, dz=-.035-.18*detail(), h=(.065+.13*detail())*ample, w=.0035+.006*detail();
          const a=surf(x,z,0),b=surf(x+dx,z+dz,Math.max(h,H+.009)),u=surf(x+dx*.42+w,z+dz*.40+.003,h*.69),v=surf(x+dx*.42-w,z+dz*.40-.003,h*.69),q=surf(x+dx*.42,z+dz*.40+.005,h*.69);
          mesh(j%4===0?paille:herbe,[a,b,u,v,q],[[0,3,2],[0,4,3],[0,2,4],[1,2,3],[1,3,4],[1,4,2]],false);
        }
      }
      return pieces.filter(p=>p.tri.length);
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
