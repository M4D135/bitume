(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI, nom='compass-needle';
  const unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l);};
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  function face(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  // Profil annulaire fermé (r,y), parcours antihoraire ; normales méridiennes lissées.
  function anneau(p,profil,n){
    const m=profil.length;
    const normals=profil.map(([r,y],j)=>{
      const a=profil[(j+m-1)%m],b=profil[(j+1)%m];
      const u=unit([y-a[1],a[0]-r]),v=unit([b[1]-y,r-b[0]]);
      return unit([u[0]+v[0],u[1]+v[1]]);
    });
    const points=[], ns=[];
    for(let i=0;i<n;i++){
      const t=TAU*i/n,c=Math.cos(t),s=Math.sin(t);
      points.push(profil.map(([r,y])=>[r*c,y,r*s]));
      ns.push(normals.map(([r,y])=>[r*c,y,r*s]));
    }
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const k=(i+1)%n,l=(j+1)%m;
      face(p,points[i][j],points[i][l],points[k][l],ns[i][j],ns[i][l],ns[k][l]);
      face(p,points[i][j],points[k][l],points[k][j],ns[i][j],ns[k][l],ns[k][j]);
    }
  }
  // Disque fermé, plis francs sur les faces planes et normale radiale sur le chant.
  function disque(p,r,y0,y1,n,rt=r){
    const a=[],b=[],ns=[];
    for(let i=0;i<n;i++){
      const t=TAU*i/n,c=Math.cos(t),s=Math.sin(t);
      a.push([r*c,y0,r*s]);b.push([rt*c,y1,rt*s]);ns.push(unit([c,(r-rt)/(y1-y0),s]));
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      face(p,[0,y0,0],a[i],a[j]);face(p,[0,y1,0],b[j],b[i]);
      face(p,a[i],b[i],b[j],ns[i],ns[i],ns[j]);
      face(p,a[i],b[j],a[j],ns[i],ns[j],ns[j]);
    }
  }
  // Petit volume facetté fermé : pointe gravée ou aiguille à arête de lumière.
  function prismePointe(p,t,base,bout,largeur,y,h,creux){
    const c=Math.cos(t),s=Math.sin(t),v=(x,z,Y)=>[x*c-z*s,Y,x*s+z*c];
    const a=v(base,-largeur,y),b=v(base,largeur,y),d=v(bout,0,y);
    const e=v(base+(bout-base)*creux,0,y+h);
    const points=[a,b,d,e],centre=points[0].map((_,i)=>points.reduce((s,q)=>s+q[i],0)/4);
    for(const f of [[0,1,2],[0,3,1],[1,3,2],[2,3,0]]){
      let [A,B,C]=f.map(i=>points[i]);
      if(dot(cross(sub(B,A),sub(C,A)),sub(A,centre))<0)[B,C]=[C,B];
      face(p,A,B,C);
    }
  }
  B.poste[nom]={
    placement:{recul:[0,0],pas:.045,souplesse:0,rayon:.02,raccord:0},
    // cap en radians, 0 = avant (+x), positif vers la droite (+z).
    // Le carter optique reste ajouré : les matières autorisées sont opaques.
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const cap=Number.isFinite(o.cap)?o.cap%TAU:0,n=loin?12:40;
      const pieces=[];
      function piece(s,mat,couleur){const p={nom:'poste-'+nom+'-'+s,tri:[],mat,couleur,groupe:nom};pieces.push(p);return p;}
      anneau(piece('carter',7.375,[.018,.021,.024]),loin?[[.0168,0],[.020,0],[.019,.0048]]:
        [[.0168,0],[.0192,0],[.020,.0007],[.020,.0036],[.0194,.0048],[.0179,.0048],[.0171,.0039],[.0168,.001]],n);
      disque(piece('cadran',7,[.009,.013,.017]),.0178,.0018,.00315,n);
      if(!loin)anneau(piece('lunette',1.125,[.19,.205,.215]),[[.0185,.00405],[.0195,.0039],[.0197,.0045],[.0189,.0051]],n);
      // Couronne du verre bombé, reflet poli sur le ménisque. Centre dégagé
      // pour préserver le cadran avec le pipeline sans transparence.
      anneau(piece('verre-bombe',1.25,[.15,.20,.24]),loin?[[.0169,.0047],[.019,.0047],[.0178,.0064]]:
        [[.0169,.0047],[.0184,.00455],[.019,.0047],[.0188,.00515],[.0178,.0064],[.0169,.00665]],n);
      const grands=piece('rose-cardinale',18.125,[.57,.60,.59]);
      const petits=piece('rose-intermediaire',18.125,[.20,.245,.26]);
      const k=loin?8:32;
      for(let i=0;i<k;i++){
        const majeur=i%(k/4)===0,diag=i%(k/8)===0;
        prismePointe(majeur?grands:petits,TAU*i/k,.01535,majeur?.0109:diag?.0125:.01405,
          majeur?.00067:diag?.00043:.00023,.00316,.00012,.14);
      }
      // Traits internes de la rose, plus discrets que les repères périphériques.
      if(!loin)for(let i=0;i<8;i++){
        prismePointe(petits,TAU*i/8,.0032,i%2?.0064:.0092,.00018,.00317,.000075,.12);
      }
      prismePointe(piece('aiguille-ambre',17,[.95,.36,.025]),cap,-.00065,.0142,.00125,.00355,.0009,.52);
      prismePointe(piece('contrepoids',1.125,[.12,.105,.075]),cap+Math.PI,-.00065,.0094,.00125,.00355,.00072,.48);
      disque(piece('pivot',1.25,[.27,.25,.20]),.00175,.00335,.0048,loin?4:20,.00135);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
