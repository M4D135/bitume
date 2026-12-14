(function(B){'use strict';B.poste=B.poste||{};
  // Dérive de monoplace, finition crème vieillie. x avant, y haut, z droite.
  const NOM='derive-avant-d', TAU=2*Math.PI;
  const palette={
    laque:[16,[.72,.62,.50]], apprêt:[17,[.40,.35,.29]],
    poussiere:[18.125,[.38,.29,.21]], projection:[18.125,[.17,.125,.088]],
    gomme:[7,[.065,.053,.043]], rondelle:[1.125,[.19,.17,.15]],
    boulon:[1.125,[.50,.46,.39]], trace:[17,[.55,.49,.40]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function rng(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Polygone convexe CCW dans xy. Les angles sont tronqués de quelques mm,
  // sans faire disparaître les cotes nominales ni le profil de fuite.
  function contour(){
    const c=[[-.26,0],[.26,0],[.105,.32],[-.229,.32]], d=[.008,.012,.010,.008];
    const q=c.flatMap((p,i)=>{const a=c[(i+3)%4], b=c[(i+1)%4];return [mix(p,a,d[i]/Math.hypot(...sub(a,p))),mix(p,b,d[i]/Math.hypot(...sub(b,p)))];});
    const min=Math.min(...q.map(v=>v[0])),max=Math.max(...q.map(v=>v[0]));
    return q.map(([x,y])=>[-.26+.52*(x-min)/(max-min),y]);
  }
  function exterieur(a,b){const d=sub(b,a);return unit([d[1],-d[0]]);}
  // Décalage métrique exact des droites du contour (et non une mise à l'échelle).
  function retrait(p,d){return p.map((v,i)=>{const a=exterieur(p[(i+p.length-1)%p.length],v),b=exterieur(v,p[(i+1)%p.length]);const k=d/(1+dot(a,b));return [v[0]-k*(a[0]+b[0]),v[1]-k*(a[1]+b[1])];});}
  function interieur(p,v,m){return p.every((a,i)=>dot(exterieur(a,p[(i+1)%p.length]),sub(v,a))<=-m);}
  const ring=(p,z)=>p.map(v=>[v[0],v[1],z]);
  // Pile de contours convexes, de z bas en z haut. Les grandes faces restent
  // planes, les chants et chanfreins ont des normales interpolées. Les faces
  // des têtes hexagonales sont volontairement séparées aux arêtes de l'outil.
  function empiler(piece,anneaux,lisse,transformation){
    const n=anneaux[0].length, k=anneaux.length, faces=[], p=anneaux.flat();
    for(let i=1;i<n-1;i++){faces.push({ids:[0,i+1,i],cap:-1});faces.push({ids:[(k-1)*n,(k-1)*n+i,(k-1)*n+i+1],cap:1});}
    for(let j=0;j<k-1;j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n,c=b+n,d=a+n;
      faces.push({ids:[a,b,c],cap:0},{ids:[a,c,d],cap:0});
    }
    const sommes=p.map(()=>[0,0,0]);
    for(const f of faces){
      const [a,b,c]=f.ids.map(i=>p[i]);f.norm=unit(cross(sub(b,a),sub(c,a)));
      if(!lisse)continue;
      for(let j=0;j<3;j++){
        const i=f.ids[j],u=sub(p[f.ids[(j+1)%3]],p[i]),v=sub(p[f.ids[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        sommes[i]=sommes[i].map((x,t)=>x+angle*f.norm[t]);
      }
    }
    for(const f of faces){
      const normals=f.ids.map(i=>{
        if(f.cap||!lisse)return f.norm.slice();
        const s=unit(sommes[i]);return dot(s,f.norm)>1e-6?s:f.norm.slice();
      });
      const tri=[...f.ids.map(i=>p[i]),...normals];
      piece.tri.push(transformation?tri.map((v,i)=>transformation(v,i<3)):tri);
    }
  }
  function cercle(x,y,r,n,a){return Array.from({length:n},(_,i)=>{const t=a+i*TAU/n;return [x+r*Math.cos(t),y+r*Math.sin(t)];});}
  function cylindre(piece,x,y,s,n,a,profil,lisse){
    const rings=profil.map(([r,z])=>ring(cercle(x,y,r,n,a),s*z));if(s<0)rings.reverse();empiler(piece,rings,lisse);
  }
  // Un dépôt mince et fermé, orienté dans le flux. La face de contact est
  // enterrée de 40 microns dans la laque; ni z-fighting ni carte flottante.
  function tache(piece,x,y,s,rx,ry,angle,n,r,haut){
    const c=Math.cos(angle),d=Math.sin(angle),p=[];
    for(let i=0;i<n;i++){
      const a=i*TAU/n, q=.88+.12*r(),u=rx*q*Math.cos(a),v=ry*q*Math.sin(a);
      p.push([x+c*u-d*v,y+d*u+c*v]);
    }
    const rings=[ring(p,s*.00596),ring(p,s*(.006+haut))];if(s<0)rings.reverse();empiler(piece,rings,false);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.52,souplesse:0,rayon:.27,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[],parNom=Object.create(null);
      const piece=nom=>{if(!parNom[nom]){const [mat,couleur]=palette[nom];const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};parNom[nom]=p;pieces.push(p);}return parNom[nom];};
      const p=contour(), a=retrait(p,.0021), b=retrait(p,.00065);
      const profil=loin?[[a,-.006],[p,-.0039],[p,.0039],[a,.006]]:
        [[a,-.006],[b,-.00535],[p,-.0039],[p,.0039],[b,.00535],[a,.006]];
      empiler(piece('laque'),profil.map(([v,z])=>ring(v,z)),true);
      // Deux assemblages traversants, rondelles affleurantes et têtes hex.
      // La fixation reste lisible sur les deux faces, même au LOD 1.
      for(const [x,y] of [[-.157,.058],[.137,.064]]){
        const phase=r()*TAU;
        for(const s of [-1,1]){
          cylindre(piece('rondelle'),x,y,s,loin?8:12,phase,loin?[[.0105,.00598],[.0105,.0071]]:
            [[.0098,.00598],[.011,.00625],[.011,.0069],[.0098,.00725]],true);
          cylindre(piece('boulon'),x,y,s,6,phase+(s>0?0:.19),loin?[[.0067,.007],[.0067,.0102]]:
            [[.0061,.0071],[.007,.0076],[.007,.00945],[.0057,.01025]],false);
        }
      }
      // Une majorité de petits impacts au ras de la route; quelques grains
      // plus haut. La face reste crème et les zones de fixation dégagées.
      const libre=(x,y,m)=>interieur(a,[x,y],m)&&Math.hypot(x+.157,y-.058)>.013+m&&Math.hypot(x-.137,y-.064)>.013+m;
      const point=(bas,m)=>{for(let k=0;k<200;k++){const x=-.25+.49*r(),y=.005+.30*(bas?r()**2.5:r());if(libre(x,y,m))return [x,y];}return [-.07,.035];};
      const depots=loin?4:66;
      for(let i=0;i<depots;i++){
        const s=i%2?1:-1, taille=.00075+.0038*r()**1.5;
        const [x,y]=point(i%5!==0,taille*1.6);
        const nom=i%11===0?'gomme':i%3===0?'projection':'poussiere';
        tache(piece(nom),x,y,s,taille*(.9+.5*r()),taille*(.45+.53*r()),.40*(r()-.5),loin?3:i%7===0?3:i%5===0?5:4,r,.000035+.000045*r());
      }
      if(!loin){
        // Égrenures du bord inférieur et de l'arête avant, irrégulières et
        // non continues : seulement l'apprêt mat apparaît sous le brillant.
        for(let i=0;i<14;i++){
          const s=i%2?1:-1,t=(i+.45+.3*r())/14;
          const y=i<8?.0047+.0018*r():.035+.22*t;
          const x=i<8?-.24+.47*t:.26-.155*y/.32-.0075-.002*r();
          const rx=.002+.004*r(),ry=.00065+.0009*r();
          if(libre(x,y,i<8?ry+.0006:rx+.0001))tache(piece('apprêt'),x,y,s,rx,ry,i<8?.12:2.02,4,r,.000025);
        }
        // Deux frottements près du sol et deux sur le chant avant lui-même.
        for(let i=0;i<2;i++){
          const x=-.17+i*.27+.012*(r()-.5),y=.0065+.001*r();
          tache(piece('trace'),x,y,i?1:-1,.012+.009*r(),.0012+.0005*r(),.03*(r()-.5),4,r,.000018);
          const t=unit(sub(p[4],p[3])),n=[t[1],-t[0]],u=.045+i*.074+.012*r(),l=.005+.005*r();
          const q=[[u-l,-.0006],[u-.002,-.0023],[u+l,.0004],[u+.001,.0018]];
          empiler(piece('apprêt'),[ring(q,-.000045),ring(q,.00003)],false,([a,b,c],pos)=>[
            (pos?p[3][0]:0)+a*t[0]+c*n[0],(pos?p[3][1]:0)+a*t[1]+c*n[1],b]);
        }
        // Fines rayures horizontales et dépôts étirés par la vitesse.
        for(let i=0;i<12;i++){
          const [x,y]=point(true,.011),s=i%2?1:-1;
          tache(piece(i%4===0?'apprêt':'trace'),x,y,s,.003+.007*r(),.00018+.0004*r(),.14*(r()-.5),4,r,.000025);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
