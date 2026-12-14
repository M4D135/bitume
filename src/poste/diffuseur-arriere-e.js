(function(B){'use strict';B.poste=B.poste||{};
  const NOM='diffuseur-arriere-e';
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  // Anneaux convexes dans le plan yz, orientés vers -x. Le loft avance
  // vers l'arrière : normales continues en longueur, plis du composite nets.
  function anneau(x,y0,y1,z0,z1,b){
    if(!b)return [[x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0]];
    return [[x,y0+b,z0],[x,y0,z0+b],[x,y0,z1-b],[x,y0+b,z1],
      [x,y1-b,z1],[x,y1,z1-b],[x,y1,z0+b],[x,y1-b,z0]];
  }
  function loft(p,r,caps){
    const n=r[0].length,k=r.length-1;
    const tri=(a,b,c,na,nb,nc)=>p.tri.push([a,b,c,na,nb,nc]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      const normal=r.map((s,h)=>unit(cross(sub(s[j],s[i]),sub(r[Math.min(k,h+1)][i],r[Math.max(0,h-1)][i]))));
      for(let h=0;h<k;h++){
        const a=r[h][i],b=r[h][j],c=r[h+1][j],d=r[h+1][i];
        tri(a,b,c,normal[h],normal[h],normal[h+1]);tri(a,c,d,normal[h],normal[h+1],normal[h+1]);
      }
    }
    for(const [a,b,c] of caps||Array.from({length:n-2},(_,i)=>[0,i+1,i+2])){
      tri(r[0][a],r[0][c],r[0][b],[1,0,0],[1,0,0],[1,0,0]);
      tri(r[k][a],r[k][b],r[k][c],[-1,0,0],[-1,0,0],[-1,0,0]);
    }
  }
  function bloc(p,x0,x1,y0,y1,z0,z1,b=0){loft(p,[anneau(x0,y0,y1,z0,z1,b),anneau(x1,y0,y1,z0,z1,b)]);}
  B.poste[NOM]={
    placement:{recul:[0,0],pas:1,souplesse:0,rayon:.60,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      // Une variation de résine discrète, sans modifier la cote des fixations.
      let g=46;
      if(typeof o.graine==='number'&&Number.isFinite(o.graine))g=o.graine>>>0;
      else if(typeof o.graine==='string'){g=2166136261;for(let i=0;i<o.graine.length;i++)g=Math.imul(g^o.graine.charCodeAt(i),16777619)>>>0;}
      g=Math.imul(g^(g>>>16),0x45d9f3b)>>>0;
      const nuance=.97+.06*g/4294967295, carbone=c=>c.map(v=>v*nuance);
      const toit=piece('rampe-carbone',7.125,carbone([.036,.039,.042]));
      const cloisons=piece('six-cloisons',7.125,carbone([.026,.029,.032]));
      const boitier=piece('boitier-feu',7.375,[.018,.019,.021]);
      const lentille=piece('lentille-rouge',16,[.42,.022,.016]);
      const n=loin?3:10;
      const stations=Array.from({length:n+1},(_,i)=>{
        const t=i/n, x=.30-.60*t;
        return {t,x,y:.055+.145*t*t*(2.5-1.5*t),w:.39+.11*(t*t*(3-2*t))};
      });
      // Très léger bombé transversal, avec bouchons triangulés par bandes :
      // une fermeture en éventail traverserait la concavité du panneau mince.
      const profils=loin?[-1,0,1]:[-1,-.61,-.22,.22,.61,1];
      const m=profils.length, caps=[];
      const bombe=(t,z)=>.009*(1-z*z)*(.35+.65*t);
      for(let i=0;i<m-1;i++)caps.push([i,i+1,2*m-2-i],[i,2*m-2-i,2*m-1-i]);
      loft(toit,stations.map(({t,x,y,w})=>{
        const dessous=profils.map(z=>[x,y+bombe(t,z),z*w]);
        return dessous.concat(dessous.slice().reverse().map(([a,b,c])=>[a,b+.009,c]));
      }),caps);
      // Cinq veines réelles, six parois minces, expansion progressive en largeur
      // et en hauteur. Les cloisons extérieures restent dans le gabarit de 1 m.
      for(let i=0;i<6;i++){
        loft(cloisons,stations.map(({t,x,y,w})=>{
          const e=.004+.002*t, z=[-1,-.61,-.22,.22,.61,1][i]*(w-e/2);
          const bas=.036*(1-t)*(1-t)+.010*Math.sin(Math.PI*t)+(i>0&&i<5?.014*t*t:0);
          return anneau(x,bas,y+bombe(t,z/w)+.002,z-e/2,z+e/2,loin?0:.001);
        }));
      }
      bloc(boitier,-.254,-.312,.201,.262,-.061,.061,loin?0:.006);
      bloc(lentille,-.310,-.318,.211,.253,-.053,.053,loin?0:.004);
      if(!loin){
        const optique=piece('prismes-feu',17,[.65,.042,.026]);
        for(let i=0;i<6;i++)for(let j=0;j<3;j++){
          const z=(i-2.5)*.015,y=.232+(j-1)*.011;
          loft(optique,[anneau(-.3175,y-.0042,y+.0042,z-.0063,z+.0063,0),
            anneau(-.319,y-.0033,y+.0033,z-.0051,z+.0051,0)]);
        }
        const bride=piece('renfort-sortie',7.125,carbone([.045,.047,.050]));
        // Nervure très fine au dos du bord de fuite, sans obturer la sortie.
        bloc(bride,-.289,-.301,.201,.216,-.49,-.067,.002);
        bloc(bride,-.289,-.301,.201,.216,.067,.49,.002);
        const rivets=piece('fixations',1.125,[.17,.16,.15]);
        for(const z of [-.39,-.17,.17,.39]){
          const disque=(x,r)=>Array.from({length:8},(_,i)=>{
            const a=-i*Math.PI/4;return [x,.208+r*Math.cos(a),z+r*Math.sin(a)];
          });
          loft(rivets,[disque(-.3005,.0028),disque(-.303,.0023)]);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
