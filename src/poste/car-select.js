(function(B){'use strict';
  B.poste=B.poste||{};
  // Vue de dessus, x avant / y haut / z droite. Unités publiques : mètres,
  // secondes et indices de cran (0..7). Aucun accès à l'horloge.
  const PAS=.042, N=8, DUREE=.28;
  const fini=(v,d)=>Number.isFinite(v)?v:d;
  const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
  const cran=v=>borne(Math.round(fini(v,0)),0,N-1);
  const position=v=>borne(fini(v,0),0,N-1);
  // Projection courte du geste, puis amortissement critique normalisé.
  function cible(p,v=0){return cran(position(p)+.12*borne(fini(v,0),-12,12));}
  function aimant(depart,selection,temps){
    const a=position(depart), b=cran(selection), t=borne(fini(temps,0)/DUREE,0,1);
    if(t===0)return a;if(t===1)return b;
    const fin=1-7*Math.exp(-6), e=(1-(1+6*t)*Math.exp(-6*t))/fin;
    return a+(b-a)*e;
  }
  const decalage=p=>-PAS*position(p);
  // Avant/arrière, épaules, cabine, essieux (mm). Huit architectures fictives.
  const MODELES=[
    [13,24,-23,14,9,-7,4.7,19,-20], // monoplace
    [11,22,-26,14,16,-15,10.7,17,-18], // compacte
    [7,17,-24,11,6,-17,9,18,-19], // coupé
    [13,26,-23,12,13,-12,10.5,19,-19], // tourisme
    [4.8,16,-20,13,8,-13,8.2,18,-19], // grand tourisme
    [9,22,-13,5.5,5,-12,6.4,20,-20], // prototype
    [13,26,-25,14,14,-15,11.1,18,-18], // rallye
    [5.5,16,-18,6.5,7,-9,7.5,17,-17] // classique
  ];
  const PALETTE={
    fond:[7.375,[.043,.033,.026],0],
    fondActif:[17,[.092,.047,.018],0],
    trace:[17,[.43,.30,.19],.04],
    traceActive:[17,[1,.17,.006],2.4],
    details:[1.125,[.25,.18,.12],.02],
    detailsActifs:[17,[.85,.29,.06],.65],
    vitrage:[16,[.068,.048,.033],0]
  };
  const unit=(x,z)=>{const l=Math.hypot(x,z);return [x/l,z/l];};
  function contour(a,b,c,d,w=15){return [[30,-a],[30,a],[b,w],[c,w],[-30,d],[-30,-d],[c,-w],[b,-w]];}
  function cabine(m){const [f,r,w]=m.slice(4,7);return [[f,-.71*w],[f,.71*w],[f-3,w],[r+3,w],[r,.81*w],[r,-.81*w],[r+3,-w],[f-3,-w]];}
  const rect=(x,z,l,w)=>[[x+l/2,z-w/2],[x+l/2,z+w/2],[x-l/2,z+w/2],[x-l/2,z-w/2]];
  function arrondir(p,ratio,fin=true){
    const q=[];for(let i=0;i<p.length;i++){
      const a=p[(i+p.length-1)%p.length], b=p[i], c=p[(i+1)%p.length];
      const u=[b[0]+(a[0]-b[0])*ratio,b[1]+(a[1]-b[1])*ratio];
      const v=[b[0]+(c[0]-b[0])*ratio,b[1]+(c[1]-b[1])*ratio];
      q.push(u);if(fin)q.push([(u[0]+2*b[0]+v[0])/4,(u[1]+2*b[1]+v[1])/4]);q.push(v);
    }return q;
  }
  const sommet=(p,y,z)=>[p[0]*.001,y*.001,p[1]*.001+z];
  function normales(p){return p.map((a,i)=>{
    const b=p[(i+p.length-1)%p.length],c=p[(i+1)%p.length];
    const u=unit(a[1]-b[1],b[0]-a[0]),v=unit(c[1]-a[1],a[0]-c[0]);
    const n=unit(u[0]+v[0],u[1]+v[1]);return [n[0],0,n[1]];
  });}
  const haut=[0,1,0], bas=[0,-1,0];
  function tri(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na.slice(),nb.slice(),nc.slice()]);}
  // Ruban fermé à section triangulaire : 6 triangles par segment.
  // Arête inférieure franche, sommet et flancs lissés, tracé sans texture.
  function ruban(piece,p,z,y,h,ratio,cx=0,cz=0){
    const n=p.length, nor=normales(p), o=[],r=[],s=[],int=[];
    const reduire=(v,k)=>[cx+(v[0]-cx)*k,cz+(v[1]-cz)*k];
    for(let i=0;i<n;i++){
      o.push(sommet(p[i],y,z));r.push(sommet(reduire(p[i],1-ratio/2),y+h,z));
      s.push(sommet(reduire(p[i],1-ratio),y,z));int.push(nor[i].map(v=>-v));
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      tri(piece,o[i],o[j],s[j],bas,bas,bas);tri(piece,o[i],s[j],s[i],bas,bas,bas);
      tri(piece,o[i],r[i],r[j],nor[i],haut,haut);tri(piece,o[i],r[j],o[j],nor[i],haut,nor[j]);
      tri(piece,r[i],s[i],s[j],haut,int[i],int[j]);tri(piece,r[i],s[j],r[j],haut,int[j],haut);
    }
  }
  // Prisme convexe, caps plats et flancs aux normales interpolées.
  function plaque(piece,p,z,y0,y1){
    const n=p.length, nor=normales(p), a=p.map(v=>sommet(v,y0,z)), b=p.map(v=>sommet(v,y1,z));
    for(let i=1;i<n-1;i++){
      tri(piece,a[0],a[i],a[i+1],bas,bas,bas);tri(piece,b[0],b[i+1],b[i],haut,haut,haut);
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      tri(piece,a[i],b[i],b[j],nor[i],nor[i],nor[j]);tri(piece,a[i],b[j],a[j],nor[i],nor[j],nor[j]);
    }
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
    const sel=cran(o.selection), pos=position(fini(o.position,sel));
    const pieces=[], registre=Object.create(null);
    const piece=nom=>{
      if(!registre[nom]){const [mat,couleur,emissive]=PALETTE[nom];
        registre[nom]={nom:'poste-car-select-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'car-select',emissive};pieces.push(registre[nom]);}
      return registre[nom];
    };
    MODELES.forEach((m,i)=>{
      const z=PAS*(i-pos), actif=i===sel, t=piece(actif?'traceActive':'trace');
      const p=contour(...m.slice(0,4));
      if(loin){
        if(i===0){
          ruban(t,rect(0,0,47.8,13),z,0,1.15,.17);
          for(const x of [27,-27])plaque(t,rect(x,0,6,30),z,0,1.15);
        }else{
          const e=i===2||i===4?m[2]+3:i===5?m[1]-3:(m[1]+m[2])/2;
          const h=[[30,-m[0]],[30,m[0]],[e,15],[-30,m[3]],[-30,-m[3]],[e,-15]];
          ruban(t,h,z,0,1.15,.105);
          plaque(piece(actif?'detailsActifs':'details'),rect((m[4]+m[5])/2,0,(m[4]-m[5])*.56,1.4*m[6]),z,.05,.38);
        }return;
      }
      const d=piece(actif?'detailsActifs':'details');
      const corps=i===0?contour(2.4,20,-21,5.8,7.4):p;
      const q=arrondir(corps,i===7?.34:i===6?.10:.18);
      plaque(piece(actif?'fondActif':'fond'),corps.map(([x,z])=>[x*.965,z*.94]),z,0,.65);
      ruban(t,q,z,.68,1.05,.085);
      const c=cabine(m), cx=(m[4]+m[5])/2;
      plaque(piece('vitrage'),c.map(([x,z])=>[cx+(x-cx)*.9,z*.9]),z,.66,.82);
      ruban(d,arrondir(c,.17,false),z,.83,.62,.12,cx);
      // Essieux et feux en relief, trait longitudinal propre à chaque silhouette.
      for(const x of [m[7],m[8]])for(const s of [-1,1]){
        const l=i===0?9.5:6.5,w=i===0?6.4:2.1;
        if(i===0){
          ruban(d,rect(x,s*11.8,l,w),z,.2,.85,.29,x,s*11.8);
          plaque(d,rect(x,s*8.15,1.25,4.2),z,.28,.66);
        }else{
          const largeur=u=>u>m[1]?15+(m[0]-15)*(u-m[1])/(30-m[1]):u<m[2]?15+(m[3]-15)*(m[2]-u)/(30+m[2]):15;
          const cote=Math.min(11,Math.min(largeur(x-l/2),largeur(x+l/2))-w/2-1.6);
          plaque(d,rect(x,s*cote,l,w),z,.69,1.14);
        }
      }
      if(i===0){
        for(const x of [27,-27]){const aile=rect(x,0,6,30);plaque(piece(actif?'fondActif':'fond'),aile,z,0,.65);ruban(t,aile,z,.68,1.05,.12,x);}
      }else{
        for(const x of [26,-26])plaque(d,rect(x,0,1.2,Math.min(m[0],m[3])*1.3),z,.69,1.25);
        plaque(d,rect(m[4]-4,0,1.1,m[6]*1.45),z,.83,1.35);
      }
    });
    // Repère fixe sur la voiture retenue, hors de sa silhouette de 60 mm.
    plaque(piece('traceActive'),rect(-34,0,1.5,18),PAS*(sel-pos),0,1);
    return pieces;
  }
  B.poste['car-select']={placement:{recul:[0,0],pas:.35,souplesse:0,rayon:.315,raccord:0},
    pas:PAS,nombre:N,duree:DUREE,cible,aimant,decalage,creer};
})(globalThis.BITUME=globalThis.BITUME||{});
