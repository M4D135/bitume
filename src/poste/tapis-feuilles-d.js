(function(B){'use strict';B.poste=B.poste||{};
  const NOM='tapis-feuilles-d', TAU=2*Math.PI;
  const teintes=[
    [.095,.047,.021],[.151,.075,.026],[.225,.112,.037],[.317,.165,.053],
    [.118,.084,.043],[.203,.145,.069],[.352,.229,.082],[.49,.29,.066],
    [.069,.047,.029],[.101,.073,.035],[.157,.112,.045],[.235,.163,.072],
    [.087,.043,.019]
  ];
  const saisons={printemps:[.69,.75,.80],ete:[.86,.91,.94],automne:[1,1,1],hiver:[.62,.75,.90]};
  const contours=[
    [[-.50,0],[-.26,-.36],[.10,-.49],[.50,.035],[.15,.44],[-.24,.32]],
    [[-.50,0],[-.32,-.44],[-.08,-.24],[.18,-.49],[.50,.02],[.12,.49],[-.25,.32]],
    [[-.50,0],[-.30,-.36],[-.14,-.24],[.09,-.60],[.50,.01],[.13,.58],[-.12,.24],[-.30,.35]]
  ];
  const simplifie=[[-.50,0],[-.18,-.43],[.50,0],[.11,.47],[-.30,.28]];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 553;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Deux éventails fermés, distincts aux arêtes de papier. Normales lissées
  // sur chaque face du limbe ; le pli au pourtour reste volontairement vif.
  function limbe(piece, bord, dessus, dessous){
    for(const haut of [true,false]){
      const p=[haut?dessus:dessous,...bord], faces=[], n=p.map(()=>[0,0,0]);
      for(let i=1;i<p.length;i++){
        const j=i===p.length-1?1:i+1, f=haut?[0,j,i]:[0,i,j];
        const v=cross(sub(p[f[1]],p[0]),sub(p[f[2]],p[0]));
        faces.push(f);for(const k of f)for(let a=0;a<3;a++)n[k][a]+=v[a];
      }
      const l=n.map(unit);
      for(const f of faces)piece.tri.push([...f.map(i=>p[i]),...f.map(i=>l[i])]);
    }
  }
  function petiole(piece,base,c,s,longueur){
    const fin=[Math.max(-1,Math.min(1,base[0]-c*longueur*.17)),Math.max(.0008,base[1]-.004),Math.max(-1,Math.min(1,base[2]-s*longueur*.17))];
    const rx=-s*.00085,rz=c*.00085;
    const p=[[Math.max(-1,Math.min(1,base[0]+rx)),base[1],Math.max(-1,Math.min(1,base[2]+rz))],
      [Math.max(-1,Math.min(1,base[0]-rx)),base[1],Math.max(-1,Math.min(1,base[2]-rz))],
      [base[0],base[1]+.0014,base[2]],fin];
    const milieu=[0,1,2].map(a=>p.reduce((v,q)=>v+q[a],0)/4);
    for(const f of [[0,1,2],[0,3,1],[1,3,2],[2,3,0]]){
      let v=cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]));
      if(v.reduce((a,x,i)=>a+x*(p[f[0]][i]-milieu[i]),0)<0){[f[1],f[2]]=[f[2],f[1]];v=v.map(x=>-x);}
      const n=unit(v);piece.tri.push([...f.map(i=>p[i]),n,n,n]);
    }
  }
  function feuille(piece,r,x,z,forme,loin,ancre,tige){
    const outline=loin?simplifie:contours[forme];
    const longueur=(.086+.112*r())*(loin?1.80:1), largeur=longueur*(forme===2?.96:.50+.23*r());
    const angle=r()*TAU, c=Math.cos(angle), s=Math.sin(angle);
    const torsion=(r()-.5)*.20, creux=r()<.29, leve=creux?.14+.13*r():.018+.067*r();
    const biais=(r()-.5)*.16, pli=(r()-.5)*.11;
    const p=outline.map(([u,v],i)=>{
      const us=u*(.91+.15*r()), vs=v*(.88+.22*r());
      const y=longueur*(leve*Math.pow(Math.abs(us)*2,2)+torsion*vs+biais*us+pli*us*vs+(r()-.5)*.028);
      return [c*us*longueur-s*vs*largeur,y,s*us*longueur+c*vs*largeur];
    });
    const haut=[c*.025*longueur,longueur*(.022+.045*r()),s*.025*longueur], bas=[haut[0],haut[1]-.00065,haut[2]];
    const tous=[...p,haut,bas];
    const min=[0,1,2].map(a=>Math.min(...tous.map(v=>v[a]))),max=[0,1,2].map(a=>Math.max(...tous.map(v=>v[a])));
    x=Math.max(-1-min[0],Math.min(1-max[0],x));z=Math.max(-1-min[2],Math.min(1-max[2],z));
    if(ancre===0)x=-1-min[0];if(ancre===1)x=1-max[0];if(ancre===2)z=-1-min[2];if(ancre===3)z=1-max[2];
    for(const v of tous){v[0]+=x;v[1]+=.0004-min[1];v[2]+=z;}
    limbe(piece,p,haut,bas);
    if(tige)petiole(tige,p[0],c,s,longueur);
  }
  B.poste[NOM]={
    placement:{recul:[.12,3.8],pas:2,souplesse:0,rayon:Math.SQRT2,raccord:2},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, g=seed(o.graine), loin=o.niveau===1;
      const saison=Object.prototype.hasOwnProperty.call(saisons,o.saison)?o.saison:'automne';
      const pieces=[], index=[], centres=[];
      function piece(i){if(!index[i]){index[i]={nom:'poste-'+NOM+'-litiere-'+i,tri:[],mat:i===12?26:i===8||i===9?18.125:27,couleur:teintes[i].map((v,a)=>v*saisons[saison][a]),groupe:NOM};pieces.push(index[i]);}return index[i];}
      // 25 secteurs irréguliers : les poches de litière alternent avec la terre.
      // Le LOD garde deux feuilles représentatives par secteur et leur ancrage.
      for(let cell=0;cell<25;cell++){
        const rc=alea(g^Math.imul(cell+1,0x9e3779b1));
        const cx=-.8+.4*(cell%5)+(rc()-.5)*.20, cz=-.8+.4*Math.floor(cell/5)+(rc()-.5)*.20;
        for(let j=0;j<(loin?2:10);j++){
          const i=cell*10+j, r=alea(g^Math.imul(i+1,0x85ebca6b));
          const dispersion=j%3===0?.34:.24;
          let x=0,z=0,best=-1;
          for(let essai=0;essai<4;essai++){
            const xx=Math.max(-.94,Math.min(.94,cx+(r()-.5)*dispersion*2)),zz=Math.max(-.94,Math.min(.94,cz+(r()-.5)*dispersion*2));
            const d=centres.reduce((m,p)=>Math.min(m,(xx-p[0])**2+(zz-p[1])**2),.025);
            const score=d*(.75+.25*r());if(score>best){best=score;x=xx;z=zz;}
          }
          centres.push([x,z]);
          const type=i%25,forme=type<12?0:type<19?1:2;
          const color=Math.min(11,Math.floor(r()*12));
          const ancre=j===0?({10:0,14:1,2:2,22:3}[cell]??-1):-1;
          feuille(piece(color),r,x,z,forme,loin,ancre,!loin&&i<240&&i%8===5?piece(12):null);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
