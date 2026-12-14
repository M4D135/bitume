(function(B){'use strict';
  B.poste=B.poste||{};
  // Cadran vertical, face vers +x, centre à 50 mm du sol.
  const TAU=2*Math.PI, DEBUT=-3*Math.PI/4, COURSE=3*Math.PI/2;
  const palette={
    carter:[7.375,[.018,.021,.024]],
    lunette:[1.125,[.13,.15,.17]],
    fond:[7,[.012,.015,.019]],
    filet:[1.25,[.13,.15,.17]],
    cercle:[7,[.034,.039,.043]],
    longs:[18.125,[.66,.68,.67]],
    courts:[18.125,[.28,.31,.32]],
    ambre:[17,[.88,.32,.025]],
    rouge:[17,[.68,.024,.016]],
    aiguille:[16,[.91,.37,.041]],
    moyeu:[1.125,[.095,.105,.115]]
  };
  const angle=t=>DEBUT+COURSE*t;
  const p=(r,x,a)=>[x,.05+r*Math.cos(a),r*Math.sin(a)];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function tri(m,a,b,c,na,nb,nc){
    if(dot(cross(sub(b,a),sub(c,a)),na)<0)m.tri.push([a,c,b,na,nc,nb]);
    else m.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(m,a,b,c,d,na,nb,nc,nd){
    tri(m,a,b,c,na,nb,nc);tri(m,a,c,d,na,nc,nd);
  }
  // Profil fermé dans (rayon, profondeur), parcouru dans le sens positif.
  // Normales analytiques : continuité autour du cercle, plis usinés conservés.
  function tour(m,profil,n){
    const anneaux=profil.map(([r,x])=>Array.from({length:n},(_,i)=>p(r,x,TAU*i/n)));
    for(let k=0;k<profil.length;k++){
      const l=(k+1)%profil.length,[ra,xa]=profil[k],[rb,xb]=profil[l];
      if(ra===0&&rb===0)continue;
      const dr=rb-ra,dx=xb-xa,h=Math.hypot(dr,dx);
      const normales=Array.from({length:n},(_,i)=>[-dr/h,dx/h*Math.cos(TAU*i/n),dx/h*Math.sin(TAU*i/n)]);
      for(let i=0;i<n;i++){
        const j=(i+1)%n,a=anneaux[k][i],b=anneaux[k][j],c=anneaux[l][j],d=anneaux[l][i],ni=normales[i],nj=normales[j];
        if(ra===0)tri(m,a,c,d,ni,nj,ni);
        else if(rb===0)tri(m,a,b,c,ni,nj,nj);
        else quad(m,a,b,c,d,ni,nj,nj,ni);
      }
    }
  }
  // Secteur annulaire continu, y compris les quatre parois et les extrémités.
  function secteur(m,r0,r1,x0,x1,t0,t1,n){
    const angles=Array.from({length:n+1},(_,i)=>angle(t0+(t1-t0)*i/n));
    const pts=angles.map(a=>[p(r0,x0,a),p(r1,x0,a),p(r1,x1,a),p(r0,x1,a)]);
    const avant=[1,0,0],arriere=[-1,0,0];
    const radial=(a,s)=>[0,s*Math.cos(a),s*Math.sin(a)];
    for(let i=0;i<n;i++){
      const a=pts[i],b=pts[i+1],u=angles[i],v=angles[i+1];
      quad(m,a[3],a[2],b[2],b[3],avant,avant,avant,avant);
      quad(m,a[0],a[1],b[1],b[0],arriere,arriere,arriere,arriere);
      quad(m,a[1],b[1],b[2],a[2],radial(u,1),radial(v,1),radial(v,1),radial(u,1));
      quad(m,a[0],b[0],b[3],a[3],radial(u,-1),radial(v,-1),radial(v,-1),radial(u,-1));
    }
    for(const i of [0,n]){
      const a=angles[i],s=i===0?-1:1,normal=[0,-s*Math.sin(a),s*Math.cos(a)];
      quad(m,...pts[i],normal,normal,normal,normal);
    }
  }
  // Petits solides convexes : normales planes des faces et arêtes franches.
  function solide(m,pts,faces){
    const centre=[0,1,2].map(j=>pts.reduce((s,p)=>s+p[j],0)/pts.length);
    for(const f of faces){
      const a=pts[f[0]],b=pts[f[1]],c=pts[f[2]];
      let n=unit(cross(sub(b,a),sub(c,a)));
      if(dot(n,sub(a,centre))<0)n=n.map(v=>-v);
      for(let i=1;i<f.length-1;i++)tri(m,a,pts[f[i]],pts[f[i+1]],n,n,n);
    }
  }
  const local=(r,w,x,a)=>[x,.05+r*Math.cos(a)-w*Math.sin(a),r*Math.sin(a)+w*Math.cos(a)];
  function trait(m,r0,r1,w,a){
    // Section triangulaire, face supérieure rectangulaire surélevée.
    solide(m,[local(r0,-w,.0049,a),local(r0,w,.0049,a),local(r0,0,.00425,a),
      local(r1,-w,.0049,a),local(r1,w,.0049,a),local(r1,0,.00425,a)],
      [[0,1,2],[3,4,5],[0,3,4,1],[1,4,5,2],[2,5,3,0]]);
  }
  function fleche(m,a,loin){
    const forme=[[-.009,0],[.002,-.00165],[.0315,0],[.002,.00165]];
    const pts=[.00545,.00725].flatMap(x=>forme.map(([r,w])=>local(r,w,x,a)));
    const faces=[[0,1,2,3],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
    if(loin)faces.push([4,5,6,7]);
    else{pts.push(local(.002,0,.00805,a));for(let i=0;i<4;i++)faces.push([4+i,4+(i+1)%4,8]);}
    solide(m,pts,faces);
  }
  B.poste['speedometer']={
    placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.05,raccord:0},
    // vitesse et vitesseMax en km/h ; fraction permet une commande normalisée.
    // Cadran mécanique : indépendant de la saison, de la graine et du vent.
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const max=Number.isFinite(o.vitesseMax)&&o.vitesseMax>0?o.vitesseMax:240;
      const valeur=Number.isFinite(o.fraction)?o.fraction:Number.isFinite(o.vitesse)?o.vitesse/max:0;
      const t=Math.max(0,Math.min(1,valeur)),n=loin?20:64;
      const pieces=[];
      const piece=nom=>{const [mat,couleur]=palette[nom],m={nom:'poste-speedometer-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'speedometer'};pieces.push(m);return m;};
      const carter=piece('carter'),lunette=piece('lunette');
      if(loin){
        tour(carter,[[0,-.013],[.05,-.013],[.05,.0042],[0,.0042]],n);
        tour(lunette,[[.0435,.003],[.05,.0025],[.048,.009]],n);
      }else{
        tour(carter,[[0,-.013],[.047,-.013],[.05,-.010],[.05,.0015],[.047,.003],[0,.003]],n);
        tour(lunette,[[.0435,.003],[.0495,.0016],[.05,.003],[.05,.0056],[.0497,.0068],[.0484,.009],[.045,.009],[.0435,.0067]],n);
        tour(piece('fond'),[[0,.00305],[.0433,.00305],[.0433,.0042],[0,.0042]],n);
        tour(piece('filet'),[[.0428,.00425],[.04345,.00425],[.04345,.0052],[.04295,.0055]],n);
        tour(piece('cercle'),[[.0274,.00421],[.02815,.00421],[.02785,.00438]],48);
      }
      const longs=piece('longs'),courts=piece('courts');
      const divisions=loin?10:40;
      for(let i=0;i<=divisions;i++){
        const majeur=i%(loin?2:4)===0;
        trait(majeur?longs:courts,majeur?.0361:.0392,.04225,majeur?.00065:.00035,angle(i/divisions));
      }
      secteur(piece('ambre'),.0329,.0352,.00425,.00495,.6,.8,loin?3:12);
      secteur(piece('rouge'),.0329,.0352,.00425,.00495,.9,1,loin?2:6);
      fleche(piece('aiguille'),angle(t),loin);
      tour(piece('moyeu'),loin?[[0,.00425],[.0042,.00425],[.0042,.0092],[0,.0092]]:
        [[0,.00425],[.0046,.00425],[.0046,.008],[.0035,.0095],[.0029,.00975],[0,.00975]],loin?8:24);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
