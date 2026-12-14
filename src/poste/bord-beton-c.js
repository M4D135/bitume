(function(B){'use strict';B.poste=B.poste||{};
  // Bord extérieur du vibreur de rayon 12 m : axe à 12 + .45 + .125 m.
  // Abscisse curviligne en mètres, route à gauche, herbe à droite.
  const NOM='bord-beton-c', R=12.575;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const mix=(a,b,t)=>a+(b-a)*t;
  function hash(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 473;let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function xyz(s,y,u){const a=s/R;return [(R+u)*Math.sin(a),y,(R+u)*Math.cos(a)-R];}
  // Normales par angle, avec pli aux semelles et aux faces de cassure.
  function maillage(piece,p,f){
    const adj=p.map(()=>[]), ns=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    f.forEach((t,k)=>t.forEach((i,j)=>{const a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);adj[i].push([k,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);}));
    f.forEach((t,k)=>{const normals=t.map(i=>{const v=[0,0,0];for(const [j,w] of adj[i])if(dot(ns[k],ns[j])>.57)for(let a=0;a<3;a++)v[a]+=ns[j][a]*w;return unit(v);});piece.tri.push([...t.map(i=>p[i]),...normals]);});
  }
  // Anneaux en sens direct dans le plan (y,u), bouchons compris.
  function bande(piece,anneaux){const n=anneaux[0].length,p=anneaux.flat(),f=[];
    for(let k=0;k<anneaux.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n,a=k*n,b=a+n;f.push([a+i,a+j,b+j],[a+i,b+j,b+i]);}
    for(let i=1;i<n-1;i++){f.push([0,i+1,i]);const a=p.length-n;f.push([a,a+i,a+i+1]);}maillage(piece,p,f);}
  // Petit éclat de granulat : disque anguleux à deux couronnes, sans texture.
  function eclat(piece,s,u,hauteur,rx,rz,r){const p=[],f=[],n=5,ang=r()*6.28318530718;
    const peri=Array.from({length:n},(_,i)=>{const a=ang+i*6.28318530718/n,k=.72+.28*r();return [Math.cos(a)*rx*k,Math.sin(a)*rz*k];});
    for(let j=0;j<2;j++)for(const [x,z] of peri){const a=s+x*(j?.78:1),b=u+z*(j?.78:1);p.push(xyz(a,hauteur(a,b)+(j?.0009:-.0015),b));}
    // Dans le plan (s,u), le sens direct donne une normale -y.
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,i+n,j+n],[i,j+n,j]);}
    for(let i=1;i<n-1;i++)f.push([0,i,i+1],[n,n+i+1,n+i]);maillage(piece,p,f);}
  function brin(piece,s,u,h,largeur,angle,vent,r){
    const d=[Math.cos(angle),Math.sin(angle)],v=[-d[1],d[0]],p=[],f=[];
    // Trois sections dont une pointe : nervure en V, épaisseur réelle.
    const flex=.035+.045*r(),x=.014*(r()-.5)+vent*.016;
    for(let k=0;k<2;k++){const t=k*.57,w=largeur*(1-.38*t),a=s+x*t+v[0]*flex*t*t,b=u+v[1]*flex*.38*t*t-.116*t*t,y=h*t;
      p.push(xyz(a+d[0]*w,y,b+d[1]*w),xyz(a+v[0]*.0014,y,b+v[1]*.0014),xyz(a-d[0]*w,y,b-d[1]*w));}
    p.push(xyz(s+x+v[0]*flex,h,u+v[1]*flex*.38-.116));
    // Anneaux en sens direct dans le plan (s,u), base orientée vers le sol.
    f.push([0,1,2]);for(let i=0;i<3;i++){const j=(i+1)%3;f.push([i,i+3,j+3],[i,j+3,j],[i+3,6,j+3]);}
    maillage(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[.9,1.15],pas:4,souplesse:.08,rayon:2.1,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=hash(o.graine);
      const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const saisons={printemps:[[.046,.090,.021],[.079,.122,.035]],ete:[[.043,.065,.014],[.102,.098,.032]],automne:[[.054,.070,.017],[.153,.101,.027]],hiver:[[.032,.037,.014],[.108,.075,.028]]};
      const saison=Object.hasOwn(saisons,o.saison)?o.saison:'automne',vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],table=Object.create(null),palette={blanc:[18.125,[.62,.59,.53]],patine:[18.125,[.54,.515,.465]],clair:[18.125,[.67,.635,.566]],joint:[23,[.077,.059,.044]],ciment:[23,[.29,.265,.225]],granulat:[23,[.40,.368,.315]],fissure:[23,[.10,.084,.067]],vert:[27,saisons[saison][0]],paille:[27,saisons[saison][1]]};
      function piece(n){if(!table[n]){const [mat,couleur]=palette[n];table[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[n]);}return table[n];}
      // 6 blocs, cinq joints irréguliers. Les deux extrémités gardent s=+-2.
      const joints=[-2];for(let i=1;i<6;i++)joints.push(-2+i*4/6+(tirage(1,i)()-.5)*.11);joints.push(2);
      const profil=loin?[[0,-.125],[.040,-.125],[.052,-.116],[.074,.116],[.062,.125],[0,.125]]:
        [[0,-.125],[.040,-.125],[.052,-.117],[.057,-.075],[.064,0],[.071,.075],[.074,.117],[.062,.125],[0,.125]];
      const n=profil.length,offset=joints.map((_,i)=>{const r=tirage(2,i);return profil.map((p,j)=>i===0||i===6?0:(r()-.5)*.018+.004*Math.sin(j*1.7+i));});
      const gap=joints.map((_,i)=>i===0||i===6?0:.002+.004*tirage(3,i)());
      const baseY=u=>.064+.087*u;
      for(let i=0;i<6;i++){
        const r=tirage(4,i),pas=loin?1:7,anneaux=[],gabarit=[];
        for(let k=0;k<=pas;k++){
          const t=k/pas,ligne=profil.map(([y,u],j)=>{
            const a=joints[i]+gap[i]+offset[i][j],b=joints[i+1]-gap[i+1]+offset[i+1][j];
            // Profil chanfreiné, dents érodées aux arêtes, micro-relief millimétrique.
            const haut=j>1&&j<n-2,interieur=k>0&&k<pas;
            const du=!loin&&interieur&&(j===2||j===n-3)?(j===2?1:-1)*r()*.013:0;
            const dy=!loin&&haut?(r()-.5)*.0042-(!interieur?.002*r():0):0;
            return [mix(a,b,t),Math.max(0,y+dy),u+du];
          });gabarit.push(ligne);anneaux.push(ligne.map(p=>xyz(...p)));
        }
        bande(piece(['blanc','patine','blanc','clair','blanc','patine'][i]),anneaux);
        if(i<5){const j=i+1,anneauxJoint=[-1,1].map(s=>profil.map(([y,u],k)=>xyz(joints[j]+offset[j][k]+s*gap[j]*.96,Math.max(0,y-.012),u*.994)));
          bande(piece('joint'),anneauxJoint);}
        if(loin)continue;
        // Interpolation barycentrique sur les véritables triangles de la face supérieure.
        function hauteur(s,u){for(let k=0;k<pas;k++)for(let j=2;j<n-3;j++){
          const a=gabarit[k][j],b=gabarit[k][j+1],c=gabarit[k+1][j+1],d=gabarit[k+1][j];
          for(const [p,q,v] of [[a,b,c],[a,c,d]]){const det=(q[0]-p[0])*(v[2]-p[2])-(v[0]-p[0])*(q[2]-p[2]);
            const x=((s-p[0])*(v[2]-p[2])-(u-p[2])*(v[0]-p[0]))/det,z=((q[0]-p[0])*(u-p[2])-(q[2]-p[2])*(s-p[0]))/det;
            if(x>=-1e-8&&z>=-1e-8&&x+z<=1+1e-8)return p[1]+x*(q[1]-p[1])+z*(v[1]-p[1]);}
        }return baseY(u);}
        // Usure en petits îlots, concentrée au bord de la piste.
        for(let k=0;k<7;k++){const s=k<2?joints[i+1]-.034-.064*r():mix(joints[i]+.045,joints[i+1]-.045,r()),u=k<4?-.109+.033*r():-.055+.15*r();
          eclat(piece(k%3?'ciment':'granulat'),s,u,hauteur,.006+.019*r(),.003+.010*r(),r);}
        // Quelques ramifications sombres, fines et irrégulières, dans le béton peint.
        if(i===1||i===4){const s0=mix(joints[i],joints[i+1],.43),anneaux=[];
          for(let j=0;j<6;j++){const u=-.108+.035*j,s=s0+.009*Math.sin(j*1.7+i),w=.001+.0012*r();
            anneaux.push([[-w,-.0017],[w,-.0017],[w,.0006],[-w,.0006]].map(([dx,dy])=>xyz(s+dx,hauteur(s+dx,u)+dy,u)));}
          bande(piece('fissure'),anneaux);} 
      }
      // Herbe en touffes discontinues, courbée vers le béton, pas de tapis uniforme.
      for(let i=0;i<(loin?7:41);i++){
        const r=tirage(5,i),k=i%7,centre=[-1.76,-1.23,-.88,-.20,.51,1.08,1.70][k]+.06*(tirage(6,k)()-.5),s=centre+(r()-.5)*.14;
        brin(piece(i%4?'vert':'paille'),s,.132+.027*r(),.125+.043*r(),.004+.003*r(),r()*6.28318530718,vent,r);
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
