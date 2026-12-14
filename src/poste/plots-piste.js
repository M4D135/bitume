(function(B){'use strict';B.poste=B.poste||{};
  // Cinq objets indépendants, cinq lots de matière. X avant, Y haut, Z droite.
  const TAU=2*Math.PI;
  const palette={orange:[17,[.82,.13,.014]],rouge:[17,[.48,.027,.018]],jaune:[17,[.68,.46,.025]],blanc:[17,[.78,.78,.72]],gomme:[7.25,[.034,.029,.025]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 94;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const radial=(r,y,a)=>[r*Math.cos(a),y,r*Math.sin(a)];
  function face(p,a,b,c,na,nb,nc){p.push([a,b,c,na,nb,nc]);}
  // Profil de révolution fermé. Normales analytiques, plis conservés aux bouchons
  // et aux changements brusques de pente ; aucun sommet polaire dégénéré.
  function tour(p,profil,n,phase=0){
    const rings=profil.map(([y,r])=>Array.from({length:n},(_,i)=>radial(r,y,phase+i*TAU/n)));
    const dirs=profil.slice(1).map(([y,r],i)=>{const [py,pr]=profil[i],l=Math.hypot(y-py,r-pr);return [(y-py)/l,-(r-pr)/l];});
    const norm=(k,j,i)=>{let [r,y]=dirs[k];const d=dirs[j];if(d&&r*d[0]+y*d[1]>.62){r+=d[0];y+=d[1];const l=Math.hypot(r,y);r/=l;y/=l;}return radial(r,y,phase+i*TAU/n);};
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=rings[k][i],b=rings[k+1][i],c=rings[k+1][j],d=rings[k][j];
      const na=norm(k,k-1,i),nb=norm(k,k+1,i),nc=norm(k,k+1,j),nd=norm(k,k-1,j);
      face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);
    }
    const last=rings.length-1,up=[0,1,0],down=[0,-1,0];
    for(let i=0;i<n;i++){const j=(i+1)%n;face(p,[0,profil[0][0],0],rings[0][i],rings[0][j],down,down,down);face(p,[0,profil[last][0],0],rings[last][j],rings[last][i],up,up,up);}
  }
  // Semelle moulée carrée, coins coupés et biseau supérieur (LOD1 : carré).
  function semelle(p,w,h,loin){
    const r=w/2,k=.82;
    const shape=loin?[[-1,-1],[-1,1],[1,1],[1,-1]]:[[-k,-1],[-1,-k],[-1,k],[-k,1],[k,1],[1,k],[1,-k],[k,-1]];
    const prof=loin?[[0,1],[h,1]]:[[0,.96],[h*.19,1],[h*.74,1],[h,.91]];
    const rings=prof.map(([y,s])=>shape.map(([x,z])=>[x*r*s,y,z*r*s]));const n=shape.length;
    const plat=(a,b,c)=>{const u=unit(cross(sub(b,a),sub(c,a)));face(p,a,b,c,u,u,u);};
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n;plat(rings[k][i],rings[k][j],rings[k+1][j]);plat(rings[k][i],rings[k+1][j],rings[k+1][i]);}
    for(let i=1;i<n-1;i++){plat(rings[0][0],rings[0][i+1],rings[0][i]);const t=rings.at(-1);plat(t[0],t[i],t[i+1]);}
  }
  // Les bandes remplacent une section du profil, sans peau superposée.
  function rayon(profil,y){for(let i=1;i<profil.length;i++)if(y<=profil[i][0]){const [a,r]=profil[i-1],[b,s]=profil[i];return r+(s-r)*(y-a)/(b-a);}return profil.at(-1)[1];}
  function bicolore(p,blanc,profil,a,b,n){
    const A=[a,rayon(profil,a)],B=[b,rayon(profil,b)];
    tour(p,profil.filter(q=>q[0]<a).concat([A]),n);
    tour(blanc,[A,...profil.filter(q=>q[0]>a&&q[0]<b),B],n);
    tour(p,[B,...profil.filter(q=>q[0]>b)],n);
  }
  // Trace de pneu fermée : petit film de gomme irrégulier épousant la pente.
  // Surface à moins de 2 mm du support, jamais un pavé noir flottant.
  function trace(p,profil,y,a,h,w,loin,r,n){
    const outline=loin?[[-1,-.60],[.76,-1],[1,.55],[-.65,1]]:[[-1,-.45],[-.65,-.88],[.22,-1],[1,-.52],[.79,.32],[.36,1],[-.49,.77],[-.91,.28]];
    const secteur=TAU/n; a=(Math.floor(a/secteur)+.5)*secteur;w=Math.min(w,secteur*.84);
    const xy=outline.map(([u,v])=>[y+h*(v*.5+u*.16),a+w*u*.5*(.80+.20*r())]);
    const rp=(v,t)=>rayon(profil,v)*Math.cos(Math.PI/n)/Math.cos(((t%(TAU/n)+TAU/n)%(TAU/n))-Math.PI/n);
    const ring=offset=>xy.map(([v,t])=>radial(rp(v,t)+offset,v,t));
    const inner=ring(-.0025),outer=ring(.0017);const centre=radial(rp(y,a)+.002,y,a);
    const back=radial(rp(y,a)-.003,y,a);const m=xy.length;
    const plat=(a,b,c)=>{const u=unit(cross(sub(b,a),sub(c,a)));face(p,a,b,c,u,u,u);};
    for(let i=0;i<m;i++){const j=(i+1)%m;plat(centre,outer[j],outer[i]);plat(back,inner[i],inner[j]);plat(inner[i],outer[i],outer[j]);plat(inner[i],outer[j],inner[j]);}
  }
  B.poste['plots-piste']={placement:{recul:[.15,1.3],pas:7,souplesse:0,rayon:1.55,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,s=seed(o.graine),pose=rng(s^0x9e3779b9);
      let r=rng(s),indice=0;
      const pieces=Object.entries(palette).map(([nom,[mat,couleur]])=>({nom:'poste-plots-piste-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'plots-piste'}));
      const by=Object.fromEntries(pieces.map(p=>[p.nom.slice('poste-plots-piste-'.length),p.tri]));
      const n=loin?5:18;
      function objet(x,z,yaw,angle,construire){
        r=rng(s^Math.imul(++indice,0x85ebca6b));
        const local=Object.fromEntries(Object.keys(by).map(k=>[k,[]]));construire(local);
        // Le cône couché trouve sa tangente d'appui sur la semelle ET la pointe.
        if(angle){
          const base=local.gomme.flatMap(t=>t.slice(0,3)).filter(v=>v[1]<=.045),tip=local.orange.flatMap(t=>t.slice(0,3)).filter(v=>v[1]>.58);
          const bas=(vs,a)=>Math.min(...vs.map(v=>-Math.sin(a)*v[0]+Math.cos(a)*v[1]));
          let a=Math.PI/2,b=Math.PI*2/3;
          for(let j=0;j<40;j++){const m=(a+b)/2;if(bas(tip,m)>bas(base,m))a=m;else b=m;}
          angle=(a+b)/2;
        }
        const ca=Math.cos(angle),sa=Math.sin(angle),cy=Math.cos(yaw),sy=Math.sin(yaw);
        const rotation=([a,b,c])=>{const u=ca*a+sa*b;return [cy*u-sy*c,-sa*a+ca*b,sy*u+cy*c];};
        let sol=Infinity;for(const tris of Object.values(local))for(const t of tris)for(let i=0;i<3;i++)sol=Math.min(sol,rotation(t[i])[1]);
        for(const k of Object.keys(local))for(const t of local[k])by[k].push(t.map((v,i)=>{const q=rotation(v);return i<3?[q[0]+x,q[1]-sol,q[2]+z]:q;}));
      }
      function cone(local,h,w){
        const b=.045,rr=w*.37,tip=.028;
        semelle(local.gomme,w,b,loin);
        const profil=loin?[[b*.84,rr],[h,tip]]:[[b*.84,rr],[b+.012,rr],[b+.029,rr*.91],[h*.90,tip*1.24],[h-.008,tip],[h,tip*.85]];
        bicolore(local.orange,local.blanc,profil,h*.45,h*.63,n);
        // Marques concentrées sur le bas et la zone frappée par les pneus.
        const a=r()*TAU;
        if(loin)trace(local.gomme,profil,h*.27,a,.056,.47,true,r,n);
        else for(let j=0;j<7;j++)trace(local.gomme,profil,h*(.18+.16*r()),a+(j%4-1.5)*.43,.017+.027*r(),.28+.46*r(),false,r,n);
      }
      // Grand cône puis son voisin tombé, équilibré sur semelle et pointe.
      objet(-.69+.035*pose(),-.29,.26+pose()*.4,0,l=>cone(l,.69,.36));
      objet(.11,.40+.03*pose(),-.27+pose()*.20,1,l=>cone(l,.60,.34));
      // Quille souple rouge, bande réfléchissante, semelle noire ronde.
      objet(.64,-.33,.2+pose(),0,l=>{
        const h=.77,b=.039;const prof=loin?[[b,.056],[h,.045]]:[[b*.90,.077],[b+.021,.077],[.16,.055],[.65,.046],[.755,.044],[h,.035]];
        tour(l.gomme,loin?[[0,.121],[b,.121]]:[[0,.112],[.009,.127],[.028,.127],[b,.111]],n);
        bicolore(l.rouge,l.blanc,prof,.47,.59,n);
        if(!loin)for(let j=0;j<4;j++)trace(l.gomme,prof,.12+.14*r(),j*.36,.017+.028*r(),.28+.3*r(),false,r,n);
        // Déformation souple de la quille : normale transformée par l'inverse transposée.
        const flex=.045+.025*rng(s^0x1b873593)();
        for(const tris of Object.values(l))for(const t of tris)for(let i=0;i<3;i++){
          const [x,y,z]=t[i],v=Math.max(0,(y-b)/(h-b));
          t[i]=[x+flex*v*v,y,z];const [nx,ny,nz]=t[i+3];t[i+3]=unit([nx,ny-nx*2*flex*v/(h-b),nz]);
        }
      });
      // Deux plots écrasables de trajectoire, hauteur et profils distincts.
      objet(-.64,.52+pose()*.045,.4+pose(),0,l=>{
        const p=loin?[[0,.153],[.075,.066]]:[[0,.151],[.009,.16],[.021,.151],[.058,.083],[.075,.066],[.08,.053]];
        tour(l.jaune,p,n);if(!loin)for(let j=0;j<4;j++)trace(l.gomme,p,.032+.008*r(),j*.47,.019,.29+.3*r(),false,r,n);
      });
      objet(.80,.79,.6+pose(),0,l=>{
        const p=loin?[[0,.11],[.128,.040]]:[[0,.105],[.009,.12],[.024,.112],[.102,.045],[.125,.039],[.128,.028]];
        tour(l.orange,p,n);if(!loin)for(let j=0;j<3;j++)trace(l.gomme,p,.042+.025*r(),j*.61,.018,.32+.3*r(),false,r,n);
      });
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
