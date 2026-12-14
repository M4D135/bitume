(function(B){'use strict';
  B.poste=B.poste||{};
  // Erable sec, limbes gaufrés à cinq lobes et pétioles desséchés. Mètres, RGB linéaire.
  const NOM='feuilles-route-d', TAU=2*Math.PI;
  const CONTOUR=[[0,0],[.08,.14],[.05,.34],[.19,.32],[.27,.20],[.32,.42],[.51,.59],[.52,.40],[.59,.43],[.56,.19],[.82,.20],[1,0],[.81,-.19],[.56,-.19],[.59,-.43],[.52,-.40],[.51,-.59],[.32,-.42],[.27,-.20],[.19,-.32],[.05,-.34],[.08,-.14]];
  const ANCRAGES=[[-.77,-.27],[-.64,.01],[-.49,.28],[-.38,-.19],[-.22,-.03],[-.12,.34],[.04,-.32],[.14,-.10],[.29,.17],[.43,-.29],[.49,.04],[.58,.33],[.73,-.14],[.80,.08]];
  const PALETTE={
    automne:[[.24,.115,.025],[.32,.155,.029],[.16,.075,.025],[.25,.127,.046],[.12,.060,.024],[.145,.108,.037]],
    hiver:[[.105,.056,.025],[.18,.098,.038],[.087,.047,.024],[.15,.095,.044],[.074,.042,.022],[.13,.115,.041]],
    printemps:[[.18,.106,.039],[.25,.164,.063],[.13,.075,.034],[.21,.138,.065],[.11,.062,.032],[.10,.135,.036]],
    ete:[[.22,.13,.041],[.32,.19,.047],[.15,.079,.031],[.25,.155,.065],[.12,.066,.029],[.14,.16,.038]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 554;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales séparées aux bords du papier, lissées par angle sur chaque peau.
  function emettre(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){
      const a=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),v=sub(p[t[(j+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let k=0;k<3;k++)n[i][k]+=a[k]*w;
      }
    }
    for(const t of f){
      const a=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      piece.tri.push([...t.map(i=>p[i]),...t.map(i=>{const v=unit(n[i]);return dot(v,a)>1e-6?v:a;})]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[-1.20,-.25],pas:5.2,souplesse:0,rayon:1.04,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.hasOwn(PALETTE,o.saison)?o.saison:'automne';
      const pieces=[], parNom=Object.create(null), g=seed(o.graine);
      function piece(nom,couleur,mat=27){
        if(!parNom[nom]){parNom[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(parNom[nom]);}
        return parNom[nom];
      }
      ANCRAGES.forEach(([ax,az],i)=>{
        const r=rng(g^Math.imul(i+1,0x9e3779b1)), taille=.100+.039*r(), angle=TAU*r();
        const cx=ax+.055*(r()-.5),cz=az+.055*(r()-.5), c=Math.cos(angle),s=Math.sin(angle);
        const largeur=.72+.26*r(), torsion=(r()-.5)*.48, pli=.06+.30*r(), retrousse=.12+.48*r();
        const phase=r()*TAU, asym=(r()-.5)*.28, couleur=(i+Math.floor(r()*6))%6;
        const courbe=(u,v)=>retrousse*(u-.34)**2+pli*v*v+torsion*(u-.28)*v+.085*Math.sin(8*u+phase+5*v)*Math.abs(v)+.040*Math.exp(-35*v*v);
        const points=CONTOUR.map(([u,v],j)=>{
          const usure=(j!==0&&j!==11&&r()<.18)?(.74+.16*r()):(.94+.12*r());
          return [.36+(u-.36)*usure,v*usure*largeur*(1+asym*Math.sign(v))];
        });
        const tige=[-.18-.055*r(),(r()-.5)*.13];
        const plan=points.concat([tige]);let diam=0;
        for(const a of plan)for(const b of plan)diam=Math.max(diam,Math.hypot(a[0]-b[0],a[1]-b[1]));
        const e=taille/diam, origine=[.36,0];
        const uv=loin?[points[0],points[6],points[9],points[11],points[16]]:points;
        // Deux faces jointives sur le bord, faible épaisseur au centre, sans cartes planes.
        const contour=uv.map(([u,v])=>[u,courbe(u,v),v]);
        const haut=contour.concat([[origine[0],courbe(...origine)+.0025,0]]);
        const bas=contour.concat([[origine[0],courbe(...origine)-.0025,0]]);
        const n=uv.length, fh=[],fb=[];
        for(let j=0;j<n;j++){fh.push([n,j,(j+1)%n]);fb.push([n,(j+1)%n,j]);}
        if(!loin){
          // Deux nervures principales : insertions sur les rayons, communes aux deux peaux.
          for(const j of [11,i%2?6:16]){
            const [u,v]=uv[j], x=.36+.55*(u-.36),z=.55*v, h=courbe(x,z)+.010;
            const k=haut.length;haut.push([x,h+.0025,z]);bas.push([x,h-.0025,z]);
            for(const f of [fh,fb]){
              const voisins=f.filter(t=>t.includes(n)&&t.includes(j));
              for(const t of voisins){
                const pos=f.indexOf(t),a=t.indexOf(n),b=t.indexOf(j), autre=t.find(v=>v!==n&&v!==j);
                f.splice(pos,1,...( (a+1)%3===b ? [[n,k,autre],[k,j,autre]] : [[j,k,autre],[k,n,autre]] ));
              }
            }
          }
        }
        // Pétiole triangulaire effilé, légèrement tordu et non posé à plat.
        const pet=[];if(!loin){
          for(const [u,v,w] of [[.012,0,.009],[tige[0],tige[1],.004]]){
            const h=u>0?contour[0][1]-.003:courbe(u,v)*.55+.015;
            for(let k=0;k<3;k++){const a=TAU*k/3;pet.push([u,h+w*Math.sin(a),v+w*Math.cos(a)]);}
          }
        }
        const min=Math.min(...haut.concat(bas).map(p=>p[1]));
        if(pet.length){const d=Math.max(0,min-Math.min(...pet.map(p=>p[1])));for(const p of pet)p[1]+=d;}
        const monde=p=>{const u=(p[0]-.36)*e,v=p[2]*e;return [cx+c*u-s*v,.0005+(p[1]-min)*e,cz+s*u+c*v];};
        const limbe=piece('limbe-'+couleur,PALETTE[saison][couleur]);
        emettre(limbe,haut.map(monde),fh);emettre(limbe,bas.map(monde),fb);
        if(pet.length){
          const t=piece('petiole', [.095,.052,.022],26), f=[[0,2,1],[3,4,5]];
          for(let k=0;k<3;k++){const j=(k+1)%3;f.push([k,j,j+3],[k,j+3,k+3]);}
          // Le tube va vers -x, inverser si nécessaire en fonction du volume signé.
          const p=pet.map(monde),v=f.reduce((a,t)=>a+dot(sub(p[t[0]],p[0]),cross(sub(p[t[1]],p[0]),sub(p[t[2]],p[0]))),0);
          if(v<0)for(const t of f)[t[1],t[2]]=[t[2],t[1]];
          emettre(t,p,f);
          // Nervure sèche sur le segment central : relief de moins d’un millimètre.
          const a=haut[n],b=haut[n+1],m=a.map((v,j)=>(v+b[j])*.5), h=.004;
          const q=[[a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],
            [m[0],m[1]+.011,m[2]+.006],[m[0],m[1]+.002,m[2]-.006]].map(monde);
          const nf=[[0,1,2],[0,3,1],[0,2,3],[1,3,2]];
          if(dot(sub(q[1],q[0]),cross(sub(q[2],q[0]),sub(q[3],q[0])))>0)for(const t of nf)[t[1],t[2]]=[t[2],t[1]];
          const claire=couleur===1||couleur===3;
          emettre(piece(claire?'nervure-or':'nervure-brune',claire?[.29,.15,.045]:[.16,.078,.026]),q,nf);
        }
      });
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
