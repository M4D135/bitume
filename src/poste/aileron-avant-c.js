(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='aileron-avant-c';
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  // Profil fermé, du nez arrondi vers l'extrados, puis retour par l'intrados.
  // Abscisses en fraction de corde, ordonnées en fraction d'épaisseur.
  const profil=[[0,.52],[.002,.68],[.008,.83],[.02,.93],[.045,.985],[.09,1],
    [.16,1],[.28,.985],[.42,.96],[.58,.91],[.74,.78],[.88,.60],[.96,.43],
    [.99,.29],[1,.20],[.99,.11],[.96,.07],[.88,.035],[.74,.012],[.58,0],
    [.42,0],[.28,.025],[.16,.06],[.09,.12],[.045,.19],[.02,.28],[.008,.37],[.002,.44]];
  const simplifie=[0,2,4,6,9,12,14,16,19,21,24,26];
  function phase(g){
    let h=typeof g==='number'&&Number.isFinite(g)?g>>>0:2166136261;
    if(typeof g==='string')for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return (h>>>0)/4294967296*Math.PI*2;
  }
  function maillage(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    const directions=f.map(t=>{
      const d=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
      return d;
    });
    const l=n.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(l[j],directions[i])>1e-6?l[j]:directions[i])]));
  }
  function plan(piece,flap,loin,ph){
    const c=flap?.17:.30, avant=flap?-.160:.15, e=flap?.022:.03;
    const contour=loin?simplifie.map(i=>profil[i]):profil;
    const demi=loin?[0,.48,.89,.94,.95]:[0,.095,.19,.285,.38,.475,.57,.665,.76,.84,.89,.92,.94,.947,.949,.95];
    const zs=demi.slice(1).reverse().map(v=>-v).concat(demi);
    const p=[],f=[],m=contour.length;
    for(const z of zs){
      const s=Math.abs(z)/.95, bord=Math.max(0,(Math.abs(z)-.94)/.01);
      // Congé d'extrémité elliptique ; le profil garde une section fermée.
      const retrait=1-Math.sqrt(Math.max(0,1-bord*bord));
      const corde=c-.008*retrait;
      const ep=e-.006*retrait;
      const fleche=.004*s**4;
      const relief=.00042*s*s*(.55+.45*Math.sin(z*21+ph)**2);
      for(const [u,v] of contour){
        const x=avant-fleche-.004*retrait-corde*u;
        // Le volet remonte légèrement vers son bord de fuite, sans rejoindre le plan.
        const y=(flap?.017+.015*u:0)+.002*s*s+relief+.003*retrait+ep*v+.0006*s*s*Math.sin(Math.PI*u)**2*Math.sin(z*19+ph)*(v-.5);
        p.push([x,y,z]);
      }
    }
    for(let k=0;k<zs.length-1;k++)for(let j=0;j<m;j++){
      const a=k*m+j,b=k*m+(j+1)%m;
      f.push([a,b,b+m],[a,b+m,a+m]);
    }
    // Les bouchons ont leur propre normale : le congé est porté par les anneaux.
    for(const cote of [-1,1]){
      const k=cote<0?0:zs.length-1;
      const ring=p.slice(k*m,(k+1)*m),centre=mul(ring.reduce(add,[0,0,0]),1/m);
      const normale=[0,0,cote];
      for(let j=0;j<m;j++){
        const a=ring[j],b=ring[(j+1)%m];
        piece.tri.push(cote<0?[centre,b,a,normale,normale,normale]:[centre,a,b,normale,normale,normale]);
      }
    }
    maillage(piece,p,f);
  }
  // Petites têtes de fixation bombées, intégrées à la surface du volet.
  function rivet(piece,x,y,z,n,r0=.0038,h0=.00065){
    const p=[],f=[];
    for(const [r,h] of [[r0,-h0],[r0,0],[r0*.76,h0]])for(let j=0;j<n;j++){
      const a=j*2*Math.PI/n;p.push([x+r*Math.cos(a),y+h,z+r*Math.sin(a)]);
    }
    for(let k=0;k<2;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n;f.push([a,a+n,b+n],[a,b+n,b]);
    }
    const bas=p.push([x,y-h0,z])-1,haut=p.push([x,y+h0,z])-1;
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([bas,j,k],[haut,2*n+k,2*n+j]);}
    maillage(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:2,souplesse:0,rayon:.99,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,ph=phase(o.graine);
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      plan(piece('plan-principal',16,[.73,.69,.63]),false,loin,ph);
      plan(piece('volet',16,[.73,.69,.63]),true,loin,ph);
      if(!loin){
        const fix=piece('fixations',1.125,[.32,.30,.27]);
        for(const z of [-.84,-.35,.35,.84]){
          const s=Math.abs(z)/.95,u=.28;
          const x=-.160-.004*s**4-.17*u;
          const y=.017+.015*u+.002*s*s+.00042*s*s*(.55+.45*Math.sin(z*21+ph)**2)+.022*.985+.0006*s*s*Math.sin(Math.PI*u)**2*Math.sin(z*19+ph)*(.985-.5);
          rivet(fix,x,y,z,10);
        }
        // Quelques inclusions de poussière et de gomme, en relief submillimétrique.
        const poussiere=piece('depots',18.125,[.19,.15,.11]);
        for(let i=0;i<18;i++){
          const flap=i%3===0, signe=i%2?1:-1;
          const z=signe*(.095+((i*7+Math.floor(ph*11))%9)*.095), s=Math.abs(z)/.95;
          const [u,v]=profil[4+(i*3%7)], e=flap?.022:.03;
          const x=(flap?-.160:.15)-.004*s**4-(flap?.17:.30)*u;
          const y=(flap?.017+.015*u:0)+.002*s*s+.00042*s*s*(.55+.45*Math.sin(z*21+ph)**2)+e*v
            +.0006*s*s*Math.sin(Math.PI*u)**2*Math.sin(z*19+ph)*(v-.5);
          rivet(poussiere,x,y,z,6,.0012+.0011*Math.sin(i*2.7+ph)**2,.00022);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
