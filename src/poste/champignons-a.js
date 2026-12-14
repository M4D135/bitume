(function(B){'use strict';B.poste=B.poste||{};
  // Petite colonie de sous-bois. Dimensions en mètres, y vertical.
  const NOM='champignons-a', TAU=2*Math.PI;
  const PALETTE={
    chapeau0:[17,[.139,.061,.027]], chapeau1:[17,[.104,.043,.018]],
    chapeau2:[17,[.192,.093,.037]], pied0:[18.125,[.44,.32,.20]],
    pied1:[18.125,[.32,.22,.13]], lamelles:[18.125,[.234,.137,.070]]
  };
  const LITIERE={
    printemps:[[.079,.054,.024],[.137,.085,.032],[.040,.055,.018]],
    ete:[[.102,.067,.027],[.178,.114,.044],[.054,.064,.021]],
    automne:[[.205,.123,.023],[.185,.092,.039],[.078,.043,.022]],
    hiver:[[.073,.046,.026],[.105,.068,.035],[.049,.035,.024]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales pondérées par angle, avec séparation aux plis trop aigus.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]), faces=f.map(t=>{
      const a=p[t[0]],b=p[t[1]],c=p[t[2]],v=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),w=sub(p[t[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));
        for(let k=0;k<3;k++)n[i][k]+=v[k]*angle;
      }return v;
    });
    const sm=n.map(unit);
    f.forEach((t,i)=>{const v=faces[i];piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(sm[j],v)>.015?sm[j]:v)]);});
  }
  // Surface fermée de révolution déformée. Les anneaux vont du dessous au dessus.
  // La topologie fixe garde l'orientation même au creux des lamelles.
  function anneaux(piece,bas,haut,profils,n,point){
    const p=[bas,haut],f=[];
    profils.forEach((q,k)=>{for(let i=0;i<n;i++)p.push(point(q,i*TAU/n,k,i));});
    for(let i=0;i<n;i++){
      const j=(i+1)%n;f.push([0,2+i,2+j]);
      for(let k=0;k<profils.length-1;k++){
        const a=2+k*n+i,b=2+k*n+j;f.push([a,a+n,b+n],[a,b+n,b]);
      }
      const a=2+(profils.length-1)*n+i,b=2+(profils.length-1)*n+j;f.push([a,1,b]);
    }mesh(piece,p,f);
  }
  // Prisme triangulaire à huit faces pour les pieds éloignés.
  function piedLoin(piece,p){mesh(piece,p,[[0,1,2],[3,5,4],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]]);}
  // Une lame fermée, presque sans épaisseur, sous le chapeau.
  function tetra(piece,p){
    const c=[0,1,2].map(k=>p.reduce((s,v)=>s+v[k],0)/4);
    const f=[[0,1,2],[0,3,1],[1,3,2],[2,3,0]].map(t=>{
      if(dot(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])),sub(p[t[0]],c))<0)[t[1],t[2]]=[t[2],t[1]];return t;
    });mesh(piece,p,f);
  }
  // Ancrages asymétriques : neuf individus, jeunes boutons et sujets ouverts.
  // x,z, hauteur, diamètre du chapeau, maturité (0 = convexe, 1 = ouvert).
  const COLONIE=[[-.083,.020,.069,.049,.65],[-.043,-.055,.090,.061,.85],
    [.021,-.074,.100,.067,.96],[.078,-.027,.058,.039,.30],
    [.010,.017,.081,.057,.79],[-.048,.070,.040,.026,.13],
    [.067,.067,.052,.034,.22],[.113,.039,.072,.052,.72],[-.114,-.049,.047,.031,.18]];
  B.poste[NOM]={placement:{recul:[1.1,7.5],pas:7,souplesse:0,rayon:.22,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const saison=Object.hasOwn(LITIERE,o.saison)?o.saison:'automne';
      const pieces=[],index=Object.create(null);
      const piece=nom=>{
        if(!index[nom]){const [mat,couleur]=PALETTE[nom]||[27,LITIERE[saison][+nom.slice(-1)]];
          index[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[nom]);}
        return index[nom];
      };
      const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      COLONIE.forEach(([px,pz,h,d,m],i)=>{
        const r=tirage(1,i),x=px+.006*(r()-.5),z=pz+.006*(r()-.5),phase=TAU*r();
        const R=d/2,elong=.91+.13*r(),az=TAU*r(),dx=.024*(r()-.5),dz=.024*(r()-.5);
        const cx=x+dx,cz=z+dz,profondeur=R*(.91-.49*m),base=h-profondeur;
        const sr=.0032+.054*d, s=loin?6:12;
        const radial=(a)=>1+.036*Math.cos(3*a+phase)+.022*Math.sin(5*a-phase);
        const coord=(rr,y,a,relief=0)=>{
          const u=rr*Math.cos(a)*elong,v=rr*Math.sin(a),w=radial(a);
          return [cx+w*(u*Math.cos(az)-v*Math.sin(az)),y+relief,cz+w*(u*Math.sin(az)+v*Math.cos(az))];
        };
        const teinte=piece('chapeau'+(i%3)),tige=piece('pied'+(i%2));
        // Le bord descend légèrement chez les jeunes ; les adultes s'ouvrent.
        const bord=base+profondeur*(.08+.21*m);
        const profil=loin?[[1,bord],[.67,base+profondeur*.80]]:
          [[.40,base-.0007],[.88,bord-.0014],[1,bord],[.87-m*.11,base+profondeur*.65],[.46-m*.08,base+profondeur*.91]];
        anneaux(teinte,[cx,base,cz],[cx,h,cz],profil,s,([rr,y],a,k)=>{
          const ondulation=(k===2||loin&&k===0)?.00165*Math.sin(4*a+phase)+.00065*Math.sin(2*a-phase):.0008*Math.sin(3*a-phase);
          return coord(R*rr,y,a,ondulation);
        });
        const sommet=base+.0015;
        const axe=t=>[x+dx*t*t+.0045*Math.sin(Math.PI*t)*Math.cos(phase),z+dz*t*t+.0045*Math.sin(Math.PI*t)*Math.sin(phase)];
        const pPied=(rr,t,a)=>{const [u,v]=axe(t);return [u+sr*rr*Math.cos(a+phase),sommet*t,v+sr*rr*Math.sin(a+phase)];};
        if(loin){const p=[];for(const [rr,t] of [[.98,0],[.69,1]])for(let j=0;j<3;j++)p.push(pPied(rr,t,j*TAU/3));piedLoin(tige,p);}
        else{
          anneaux(tige,[x,0,z],[cx,sommet,cz],[[1.18,0],[.72,.35],[.75,1]],7,([rr,t],a)=>pPied(rr,t,a));
          for(let j=0;j<9;j++){
            const a=(j+.17)*TAU/9,inner=coord(R*.23,base-.0011,a),outer=coord(R*.81,bord-.0017,a);
            const mid=coord(R*.51,base-.0032,a),flanc=coord(R*.51,base-.0019,a+.022);
            tetra(piece('lamelles'),[inner,outer,mid,flanc]);
          }
        }
      });
      // Feuilles isolées, non pas un disque de sol : arêtes cassées et nervure pliée.
      // 18 feuilles à six points de contour (12 triangles), ou trois très loin.
      const nb=loin?3:18;
      for(let i=0;i<nb;i++){
        const r=tirage(2,i),angle=i*2.39996323+.48*r(),rayon=.018+.124*Math.sqrt((i+.4)/nb);
        const x=rayon*Math.cos(angle)*1.12,z=rayon*Math.sin(angle)*.87,a=angle+2*r();
        const l=.034+.028*r(),w=l*(.26+.14*r()),y=.0014+.0014*r();
        const pos=(u,v,h)=>[x+l*u*Math.cos(a)-w*v*Math.sin(a),y+h,z+l*u*Math.sin(a)+w*v*Math.cos(a)];
        const p=piece('feuille'+i%3);
        if(loin){tetra(p,[pos(-.5,0,0),pos(.5,-.35,0),pos(.32,.65,0),pos(.02,0,.003)]);continue;}
        const contour=[pos(-.5,0,0),pos(-.27,-.67,.0006),pos(.12,-.98,.0011),pos(.55,.04,.0003),pos(.17,.79,.0021),pos(-.22,.55,.0002)];
        // Le contour est dans le sens trigonométrique x,z ; dessus en sens inverse.
        const pts=[pos(-.04,0,-.0007),pos(.01,-.12,.0019),...contour],f=[];
        for(let j=0;j<6;j++){const a=2+j,b=2+(j+1)%6;f.push([0,a,b],[a,1,b]);}
        mesh(p,pts,f);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
