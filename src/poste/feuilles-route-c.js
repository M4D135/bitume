(function(B){'use strict';B.poste=B.poste||{};
  const NOM='feuilles-route-c';
  // Limbe palmé : cinq lobes, sinus, dents secondaires et pétiole indépendant.
  // Coordonnées longitudinales/transversales relatives à la nervure centrale.
  const contour=[[-.39,0],[-.44,-.14],[-.32,-.44],[-.17,-.27],[.12,-.57],[.14,-.36],[.29,-.34],[.18,-.18],[.56,0],[.18,.18],[.29,.34],[.14,.36],[.12,.57],[-.17,.27],[-.32,.44],[-.44,.14]];
  const tips=new Set([2,4,8,12,14]),lod=[0,4,7,8,9,12];
  const ancrages=[[-.53,-.25],[-.31,-.34],[-.03,-.28],[.20,-.35],[.48,-.23],[-.43,-.04],[-.12,-.06],[.12,.02],[.34,-.03],[.52,.12],[-.52,.26],[-.24,.19],[.04,.29],[.32,.27]];
  const palettes={
    printemps:[[.075,.115,.025],[.12,.17,.036],[.17,.23,.044]],
    ete:[[.036,.064,.012],[.056,.095,.017],[.09,.135,.025]],
    automne:[[.42,.22,.031],[.62,.36,.06],[.24,.083,.023],[.32,.128,.024],[.15,.096,.016],[.10,.041,.016]],
    hiver:[[.105,.056,.025],[.15,.082,.038],[.075,.039,.020]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 461;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par famille de faces : le bord épais ne rabat pas le limbe.
  function mesh(piece,p,faces){
    const accum=new Map(), ns=[];
    for(const [a,b,c,k] of faces){
      const n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));ns.push(n);
      const ids=[a,b,c];
      for(let j=0;j<3;j++){
        const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)),key=k+':'+i;
        const old=accum.get(key)||[0,0,0];accum.set(key,old.map((x,h)=>x+n[h]*w));
      }
    }
    faces.forEach(([a,b,c,k],j)=>{const ids=[a,b,c],n=ns[j];piece.tri.push([...ids.map(i=>p[i]),...ids.map(i=>{const v=unit(accum.get(k+':'+i));return dot(v,n)>.04?v:n.slice();})]);});
  }
  B.poste[NOM]={placement:{recul:[-.95,-.12],pas:1.55,souplesse:.04,rayon:.75,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const palette=Object.prototype.hasOwnProperty.call(palettes,o.saison)?palettes[o.saison]:palettes.automne;
      const g=seed(o.graine),pieces=[];
      for(let i=0;i<14;i++){
        const r=rng(g^Math.imul(i+1,0x9e3779b1)),taille=.097+.034*r(),az=r()*Math.PI*2;
        const cx=ancrages[i][0]+.072*(r()-.5),cz=ancrages[i][1]+.076*(r()-.5);
        const co=Math.cos(az),si=Math.sin(az),ond=.004+.010*r(),curl=.005+.012*r(),twist=(r()-.5)*.016;
        const ep=.00065+.00040*r(),asym=.9+.2*r(),teinte=palette[Math.floor(r()*palette.length)],nuance=.86+.22*r();
        const shape=contour.map(([x,z],j)=>{
          const d=.91+.18*r();return [x*d,z*d*(z>0?asym:1/asym),j];
        });
        const stem=[[-.39,0],[-.64,.045*(r()-.5)]];
        const all=shape.concat(stem),diam=Math.max(...all.flatMap(a=>all.map(b=>Math.hypot(a[0]-b[0],a[1]-b[1]))));
        const s=taille/diam,points=[],faces=[];
        const height=(x,z,j)=>{
          // Courbure en gouttière et torsion ; les pointes sèches se décollent.
          const pointe=tips.has(j)?1:0;
          return curl*(.65*x*x+1.9*z*z)+twist*z+ond*(.4*pointe+.22*Math.sin(13*x+8*z+i))-.003*Math.abs(z);
        };
        const point=(x,y,z)=>[cx+s*(co*x-si*z),y,cz+s*(si*x+co*z)];
        const bord=loin?lod.map(j=>shape[j]):shape,n=bord.length;
        const hauts=bord.map(([x,z,j])=>height(x,z,j));
        // Le fond du LOD est un éventail depuis le creux du pétiole ; le dessus
        // conserve le relief de la nervure, même sans les petites dents.
        if(loin){
          for(let j=0;j<n;j++)points.push(point(bord[j][0],hauts[j],bord[j][1]));
          points.push(point(-.08,Math.max(...hauts)+.0025,0));
          for(let j=0;j<n;j++)faces.push([n,(j+1)%n,j,'haut']);
          for(let j=1;j<n-1;j++)faces.push([0,j,j+1,'bas']);
        }else{
          for(let j=0;j<n;j++)points.push(point(bord[j][0],hauts[j]+ep,bord[j][1]));
          const bas=[];
          for(let j=0;j<n;j++){
            if(tips.has(j)){bas.push(j);continue;}
            bas.push(points.length);points.push(point(bord[j][0]*.987,hauts[j],bord[j][1]*.987));
          }
          const ridge=Math.max(...hauts)*.32+.0025,centre=points.length;
          points.push(point(-.07,ridge+ep,0),point(-.07,ridge,0));
          for(let j=0;j<n;j++){
            const k=(j+1)%n;faces.push([centre,k,j,'haut'],[centre+1,bas[j],bas[k],'bas']);
            if(k!==bas[k])faces.push([j,k,bas[k],'bord']);
            if(j!==bas[j])faces.push([j,bas[k],bas[j],'bord']);
          }
          // Trois plis palpables sur les nervures maîtresses, prolongés vers
          // les lobes ; les centres ne sont pas tous à la même altitude.
          for(const j of [4,8,12]){
            const idx=faces.findIndex(f=>f[3]==='haut'&&f[2]===j),f=faces[idx];
            const a=points[f[0]],b=points[f[1]],c=points[f[2]],m=points.length;
            points.push(a.map((v,k)=>.39*v+.16*b[k]+.45*c[k]+(k===1?.0008+.0004*r():0)));
            faces.splice(idx,1,[f[0],f[1],m,'haut'],[f[1],f[2],m,'haut'],[f[2],f[0],m,'haut']);
          }
          // Pétiole effilé à section triangulaire : 4 triangles fermés.
          const k=points.length,base=height(-.39,0,0)+ep*.5;
          points.push(point(-.39,base+.001,0),point(-.39,base-.0004,-.011),point(-.39,base-.0004,.011),point(stem[1][0],base+.003,stem[1][1]));
          faces.push([k,k+2,k+1,'tige'],[k,k+1,k+3,'tige'],[k+1,k+2,k+3,'tige'],[k+2,k,k+3,'tige']);
        }
        const min=Math.min(...points.map(p=>p[1]));for(const p of points)p[1]-=min;
        const piece={nom:'poste-'+NOM+'-'+String(i+1).padStart(2,'0'),tri:[],mat:27,couleur:teinte.map(v=>v*nuance),groupe:NOM};
        mesh(piece,points,faces);pieces.push(piece);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
