(function(B){'use strict';B.poste=B.poste||{};
  // Pédalier suspendu de compétition, x avant, y haut, z droite, mètres.
  const TAU=2*Math.PI, I=p=>p, X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), neg=a=>mul(a,-1);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=v=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
  function quad(p,a,b,c,d,na,nb=na,nc=na,nd=na){p.tri.push([a,b,c,na,nb,nc],[a,c,d,na,nc,nd]);}
  // Les plis de tôle gardent leurs normales distinctes des surfaces cylindriques.
  function boite(p,c,s,T=I,R=I){
    const v=[];for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])v.push(T(add(c,[x*s[0]/2,y*s[1]/2,z*s[2]/2])));
    for(const [a,b,d,e,n] of [[0,1,3,2,neg(X)],[4,6,7,5,X],[0,4,5,1,neg(Y)],[2,3,7,6,Y],[0,2,6,4,neg(Z)],[1,5,7,3,Z]])quad(p,v[a],v[b],v[d],v[e],R(n));
  }
  function gousset(p,a,b,c,z,ep){
    const v=[a,b,c].map(q=>[q[0],q[1],z-ep/2]),w=v.map(q=>[q[0],q[1],z+ep/2]);
    p.tri.push([v[0],v[2],v[1],neg(Z),neg(Z),neg(Z)],[w[0],w[1],w[2],Z,Z,Z]);
    for(let i=0;i<3;i++){const j=(i+1)%3,d=sub(v[j],v[i]),n=unit([d[1],-d[0],0]);quad(p,v[i],v[j],w[j],w[i],n);}
  }
  function tube(p,chemin,r,n){
    const anneaux=[],normales=[],axes=[];
    for(let k=0;k<chemin.length;k++){
      const a=unit(sub(chemin[Math.min(k+1,chemin.length-1)],chemin[Math.max(0,k-1)]));
      const u=unit(cross(a,Math.abs(a[2])<.9?Z:Y)),v=cross(a,u);axes.push(a);
      const ns=[],ps=[];
      for(let j=0;j<n;j++){const t=TAU*j/n,rad=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));ns.push(rad);ps.push(add(chemin[k],mul(rad,r)));}
      anneaux.push(ps);normales.push(ns);
    }
    const m=chemin.length-1;
    for(let j=0;j<n;j++){
      const h=(j+1)%n;
      p.tri.push([chemin[0],anneaux[0][h],anneaux[0][j],neg(axes[0]),neg(axes[0]),neg(axes[0])]);
      p.tri.push([chemin[m],anneaux[m][j],anneaux[m][h],axes[m],axes[m],axes[m]]);
      for(let k=0;k<m;k++)quad(p,anneaux[k][j],anneaux[k][h],anneaux[k+1][h],anneaux[k+1][j],normales[k][j],normales[k][h],normales[k+1][h],normales[k+1][j]);
    }
  }
  // Tôle réellement ajourée, sans disque noir simulant un trou. Une grille
  // continue partage les sommets de ses cellules ; seules ses rives sont fermées.
  function plaque(p,c,w,h,ny,nz,ep,loin,T=I,R=I){
    const n=loin?4:8, r=.29*Math.min(h/ny,w/nz), b=loin?0:.0012;
    const ys=Array.from({length:ny+1},(_,i)=>c[1]+h*(i/ny-.5));
    const zs=Array.from({length:nz+1},(_,i)=>c[2]+w*(i/nz-.5));
    const f=c[0]-ep/2,g=c[0]+ep/2;
    const dirs=loin?[[1,1],[-1,1],[-1,-1],[1,-1]]:[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
    const nf=R(neg(X)),ng=R(X);
    for(let i=0;i<ny;i++)for(let j=0;j<nz;j++){
      const cy=(ys[i]+ys[i+1])/2,cz=(zs[j]+zs[j+1])/2;
      const points=(x,rayon)=>dirs.map(([u,v])=>{
        let y=rayon===null?(u===0?cy:ys[i+(u>0?1:0)]):cy+rayon*u/Math.hypot(u,v);
        let z=rayon===null?(v===0?cz:zs[j+(v>0?1:0)]):cz+rayon*v/Math.hypot(u,v);
        // Coins cassés de la tôle, en conservant les jonctions communes.
        if(!loin&&rayon===null&&u&&v&&(y===ys[0]||y===ys[ny])&&(z===zs[0]||z===zs[nz])){y-=u*.003;z-=v*.003;}
        return T([x,y,z]);
      });
      const of=points(f,null),og=points(g,null),hf=points(f,r+b),hg=points(g,r+b),ifn=b?points(f+b,r):hf,ign=b?points(g-b,r):hg;
      const rad=dirs.map(([u,v])=>unit([0,-u,-v]));
      const ns=rad.map(R),bf=rad.map(v=>R(unit(add(v,neg(X))))),bg=rad.map(v=>R(unit(add(v,X))));
      for(let k=0;k<n;k++){
        const l=(k+1)%n;
        quad(p,of[k],hf[k],hf[l],of[l],nf);
        quad(p,og[k],og[l],hg[l],hg[k],ng);
        if(b){quad(p,hf[k],ifn[k],ifn[l],hf[l],bf[k],bf[k],bf[l],bf[l]);quad(p,ign[k],hg[k],hg[l],ign[l],bg[k],bg[k],bg[l],bg[l]);}
        quad(p,ifn[k],ign[k],ign[l],ifn[l],ns[k],ns[k],ns[l],ns[l]);
        const [u,v]=dirs[k],[U,V]=dirs[l];let norm;
        if(u===U&&u===-1&&i===0)norm=neg(Y);
        if(u===U&&u===1&&i===ny-1)norm=Y;
        if(v===V&&v===-1&&j===0)norm=neg(Z);
        if(v===V&&v===1&&j===nz-1)norm=Z;
        if(norm)quad(p,of[k],of[l],og[l],og[k],R(norm));
      }
    }
  }
  B.poste['pedalier']={placement:{recul:[0,0],pas:.65,souplesse:0,rayon:.42,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-pedalier-'+nom,tri:[],mat,couleur,groupe:'pedalier'};pieces.push(p);return p;}
      const bati=piece('bati',7.125,[.043,.047,.051]), alu=piece('repose-pied',1.125,[.47,.49,.50]), acier=piece('axes',1.25,[.28,.30,.32]), cable=piece('gaines',7.25,[.021,.024,.027]);
      const n=loin?4:10;
      boite(bati,[.025,.004,0],[.47,.008,.49]);
      boite(bati,[.229,.045,0],[.036,.072,.46]);
      boite(bati,[.217,.164,-.218],[.037,.30,.034]);
      boite(bati,[.217,.164,.218],[.037,.30,.034]);
      boite(bati,[.217,.308,0],[.040,.033,.46]);
      // Repose-pied gauche, incliné, indépendant des trois commandes.
      const A=-.28, C=Math.cos(A), S=Math.sin(A), RR=p=>[C*p[0]-S*p[1],S*p[0]+C*p[1],p[2]], TT=p=>add([-.039,.112,-.177],RR(p));
      plaque(alu,[0,0,0],.071,.184,loin?1:5,loin?1:2,.009,loin,TT,RR);
      gousset(bati,[-.049,.008],[.115,.008],[.008,.185],-.177,.028);
      const talon=piece('talonniere',1.125,[.19,.21,.23]);
      boite(talon,[-.130,.011,.036],[.134,.006,.37]);
      if(!loin){
        for(let i=0;i<8;i++)boite(talon,[-.185+i*.015,.016,.036],[.004,.004,.35]);
        for(const z of [-.227,.227])boite(bati,[.022,.015,z],[.44,.014,.025]);
        for(const z of [-.205,.205])for(const x of [-.174,.187]){
          tube(acier,[[x,.018,z],[x,.026,z]],.010,6);tube(acier,[[x,.026,z],[x,.031,z]],.006,6);
        }
        for(const z of [-.218,.218])gousset(bati,[.094,.008],[.205,.008],[.205,.245],z,.011);
      }
      const specs=[['embrayage',-.083,.083,.105,.36],['frein',.026,.082,.099,.23],['gaz',.139,.058,.143,.43]];
      for(const [nom,z,w,h,course] of specs){
        const a=clamp(o[nom])*course,c=Math.cos(a),s=Math.sin(a),pivot=[.175,.299,z];
        const R=p=>[c*p[0]-s*p[1],s*p[0]+c*p[1],p[2]], T=p=>add(pivot,R(p));
        const patin=piece(nom,1.125,[.54,.56,.58]);
        const bras=piece(nom+'-bras',17,[.091,.103,.112]);
        const py=nom==='gaz'?-.174:-.158, px=-.121;
        // Le levier et sa platine tournent ensemble autour d'un axe transversal.
        boite(bras,[-.021,-.054,0],[.026,.118,.026],T,R);
        const ang=-.92,cc=Math.cos(ang),ss=Math.sin(ang),Q=p=>[cc*p[0]-ss*p[1],ss*p[0]+cc*p[1],p[2]];
        boite(bras,[0,0,0],[.022,.100,.024],p=>T(add([-.065,-.136,0],Q(p))),p=>R(Q(p)));
        plaque(patin,[px,py,0],w,h,loin?1:(nom==='gaz'?5:3),loin?1:(nom==='gaz'?1:2),.010,loin,T,R);
        boite(bati,[.197,.299,z],[.045,.027,.039]);
        tube(acier,[[pivot[0],pivot[1],z-.023],[pivot[0],pivot[1],z+.023]],.013,n);
        boite(bras,[px+.017,py,0],[.024,.072,.029],T,R);
        const depart=T([-.021,-.031,0]);
        const trajet=loin?[depart,[.270,.255,z]]:[depart,[.225,.266,z],[.247,.274,z],[.267,.294,z+.004],[.289,.309,z+.010]];
        tube(cable,trajet,.0045,loin?3:8);
        if(!loin){
          // Ressort de rappel hélicoïdal autour de l'axe, fil d'acier.
          const ressort=[];
          for(let k=0;k<=18;k++){const t=k/18,ang=TAU*2.25*t;ressort.push([pivot[0]+.018*Math.cos(ang),pivot[1]+.018*Math.sin(ang),z+.014+.022*t]);}
          tube(acier,ressort,.0017,4);
          for(const d of [-1,1])tube(acier,[T([px-.004,py+d*h*.40,0]),T([px-.009,py+d*h*.40,0])],.0042,8);
          for(const dz of [-.024,.024])tube(acier,[[pivot[0],pivot[1],z+dz-.004],[pivot[0],pivot[1],z+dz+.004]],.009,6);
          const debut=T([-.021,-.031,0]),fin=add(debut,[.021,0,0]);tube(acier,[debut,fin],.006,8);
          // Manchons sertis, pas de texture ou de lettrage.
          tube(acier,[[.267,.294,z+.004],[.283,.305,z+.008]],.006,8);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
