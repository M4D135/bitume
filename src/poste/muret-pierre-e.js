(function(B){'use strict';B.poste=B.poste||{};
  // Calcaire sec, pierres traversantes et fruit du mur. x longitudinal, z transversal.
  const NOM='muret-pierre-e', HAUTEURS=[0,.205,.384,.572,.742,.9], EFFECTIFS=[5,6,5,6,5];
  const PALETTE=[[.185,.169,.145],[.239,.216,.177],[.151,.155,.143],
    [.300,.271,.221],[.211,.188,.150],[.128,.112,.094],[.079,.070,.056]];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 668;
  }
  function random(g){let s=g>>>0;return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Même topologie fermée pour les pierres fines, les blocs lointains et le cœur.
  // Moyenne locale des normales dans un cône : les éclats francs restent lisibles.
  function volume(piece,anneaux){
    const n=anneaux[0].length,k=anneaux.length,p=anneaux.flat(),f=[];
    for(let i=1;i<n-1;i++){f.push([0,i,i+1]);const a=(k-1)*n;f.push([a,a+i+1,a+i]);}
    for(let r=0;r<k-1;r++)for(let i=0;i<n;i++){
      const a=r*n+i,b=r*n+(i+1)%n,c=a+n,d=b+n;
      f.push([a,c,d],[a,d,b]);
    }
    const ns=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    const adj=p.map(()=>[]);
    f.forEach((t,i)=>t.forEach((v,j)=>{
      const u=sub(p[t[(j+1)%3]],p[v]),w=sub(p[t[(j+2)%3]],p[v]);
      adj[v].push([i,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))]);
    }));
    f.forEach((t,i)=>{
      const normals=t.map(v=>{
        const a=[0,0,0];for(const [j,w] of adj[v])if(dot(ns[i],ns[j])>.38)for(let l=0;l<3;l++)a[l]+=ns[j][l]*w;
        return unit(a);
      });
      piece.tri.push([...t.map(v=>p[v]),...normals]);
    });
  }
  const rect=(a,b,z0,z1)=>[[a,z0],[b,z0],[b,z1],[a,z1]];
  const largeur=y=>.305-.090*y/.9;
  function construire(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const pieces=[],groupes=new Map();
    function piece(nom,c){
      if(!groupes.has(nom)){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat:23,couleur:PALETTE[c].slice(),groupe:NOM};groupes.set(nom,p);pieces.push(p);}
      return groupes.get(nom);
    }
    const tirage=(r,i)=>random(g^Math.imul(r+1,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const phases=HAUTEURS.map((_,i)=>tirage(8,i)()*Math.PI*2);
    function joint(r,x){
      const u=(x+1.5)/3,env=Math.sin(Math.PI*u);
      if(r===0)return 0;
      if(r===5)return .9-.027*env*(.5+.5*Math.sin(10*u+phases[r]));
      return HAUTEURS[r]+env*(.037*Math.sin(u*11+phases[r])+.019*Math.sin(u*21-phases[r]));
    }
    // Le cœur sombre, en retrait, évite les trous de jour sans simuler du mortier.
    volume(piece('fond-joints',6),[rect(-1.482,1.482,-.226,.226).map(([x,z])=>[x,0,z]),
      rect(-1.482,1.482,-.155,.155).map(([x,z])=>[x,.853,z])]);
    function pierre(r,i,a,b,teinte){
      const R=tirage(r,i),debut=a===-1.5,fin=b===1.5;
      const gap=.0025+.0045*R(),x0=a+(debut?0:gap),x1=b-(fin?0:gap),w=x1-x0;
      const centre=(x0+x1)/2;
      const dz=(R()-.5)*.043,prof=(R()-.5)*.055;
      const variation=Array.from({length:8},()=>R()-.5);
      const eclats=Array.from({length:8},()=>R()-.5);
      const bas=r===0?0:.0015+R()*.0025,haut=r===4?0:.0015+R()*.0025;
      const cc=.045+.16*R(),cd=.045+.13*R();
      const ta=(debut||fin) ? .14 : .09+.12*R(),tb=(debut||fin) ? .82 : .73+.18*R();
      const yN=(x,t)=>{const u=joint(r,x)+bas,v=joint(r+1,x)-haut;return u+(v-u)*t;};
      const anneaux=[];
      for(const [t,retrait] of (loin?[[0,0],[1,0]]:[[0,1],[ta,0],[tb,0],[1,1]])){
        const rx=retrait*Math.min(.014+.024*Math.abs(variation[2]),w*.09),rz=retrait*(.014+.018*Math.abs(variation[4]));
        const l=x0+(debut?0:rx),h=x1-(fin?0:rx);
        const ymid=yN(centre,t),d=largeur(ymid)+prof-rz;
        const z0=dz-d,z1=dz+d;
        const pts=loin?rect(l,h,z0,z1):debut||fin?[
          [l+w*cc,z0],[h-w*cd,z0],[h,z0+.05],[h,z1-.06],
          [h-w*cc,z1],[l+w*cd,z1],[l,z1-.05],[l,z0+.06]]:[
          [l,z0+.034],[l+w*cc,z0-.006],
          [centre+w*.13*variation[2],z0-.021+eclats[2]*.023],[h,z0+.022],
          [h,z1-.035],[h-w*cd,z1+.006],
          [centre+w*.16*variation[6],z1+.019+eclats[6]*.024],[l,z1-.023]];
        anneaux.push(pts.map(([x,z],j)=>{
          const bord=x===-1.5||x===1.5;
          const v=loin?0:variation[j],q=loin?0:eclats[j]*(t<.5?1:-1);
          const bruitZ=(debut||fin) ? .045 : .025;
          const xx=bord?x:Math.max(l+(debut ? .001 : 0),Math.min(h-(fin ? .001 : 0),x+(v*.043+q*.029)*(1-retrait*.4)));
          const yy=bord?HAUTEURS[r]+(r===0?0:.002)*(1-t)+(HAUTEURS[r+1]-HAUTEURS[r]-(r===4?0:.002))*t:Math.max(0,Math.min(.9,yN(xx,t)+(loin||r===0&&t===0||r===4&&t===1?0:v*.012)));
          const zz=bord?Math.sign(z)*(largeur(yy)-retrait*.018):z+(v*bruitZ+q*.025)*(1-retrait*.25);
          return [xx,yy,zz];
        }));
      }
      volume(piece('calcaire-'+teinte,teinte),anneaux);
    }
    for(let r=0;r<5;r++){
      const n=EFFECTIFS[r],R=tirage(10,r),poids=Array.from({length:n},()=>.39+R()*1.25);
      const somme=poids.reduce((a,b)=>a+b,0),bords=[-1.5];
      for(let i=0;i<n-1;i++)bords.push(bords[i]+3*poids[i]/somme);
      bords.push(1.5);
      const couleurs=poids.map((_,i)=>{const v=tirage(20+r,i)();return v<.07?5:v<.25?2:v<.49?0:v<.72?4:v<.92?1:3;});
      const indices=loin?(n===5?[0,2,3,5]:[0,1,3,4,6]):Array.from({length:n+1},(_,i)=>i);
      for(let j=0;j<indices.length-1;j++){
        const i=indices[j];pierre(r,i,bords[i],bords[indices[j+1]],couleurs[i]);
      }
    }
    // Deux blocs éboulés du parement côté route, posés à plat sur y=0.
    for(let i=0;i<2;i++){
      const R=tirage(30,i),cx=(i? .81:-.58)+(R()-.5)*.20,cz=-.48-i*.10;
      const rx=(i ? .19 : .115)+.06*R(),rz=.085+.04*R(),h=(i ? .07 : .105)+.045*R(),a=(R()-.5)*1.3;
      const ca=Math.cos(a),sa=Math.sin(a),n=loin?4:8,forme=[];
      if(loin)forme.push(...rect(-1,1,-1,1));
      else forme.push([-.7,-1],[.65,-1],[1,-.60],[1,.54],[.62,1],[-.65,1],[-1,.61],[-1,-.54]);
      const irr=forme.map(()=>.87+.13*R());
      const anneaux=(loin?[[0,.86],[1,1]]:[[0,.82],[.28,1],[1,.63]]).map(([t,s])=>forme.map(([x,z],j)=>{
        const u=x*rx*s*irr[j],v=z*rz*s*irr[j];
        return [cx+u*ca-v*sa,h*t*(.87+.13*irr[j]),cz+u*sa+v*ca];
      }));
      volume(piece('tombee-'+(i+1),i?2:1),anneaux);
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[.9,1.7],pas:3,souplesse:0,rayon:1.65,raccord:3},creer:construire};
})(globalThis.BITUME=globalThis.BITUME||{});
