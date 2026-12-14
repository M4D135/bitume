(function(B){'use strict';
  B.poste=B.poste||{};
  const nom='prise-air-haute-e', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  // Normales par angle de coin, sans biais dû à la diagonale des quadrilatères.
  function maillage(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){
      const d=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const a=t[j],u=sub(p[t[(j+1)%3]],p[a]),v=sub(p[t[(j+2)%3]],p[a]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let k=0;k<3;k++)n[a][k]+=d[k]*w;
      }
    }
    const l=n.map(unit);
    for(const [a,b,c] of f)piece.tri.push([p[a],p[b],p[c],l[a],l[b],l[c]]);
  }
  // Profil fermé de la paroi : extérieur de l'avant vers l'arrière,
  // puis retour par l'intérieur. Aucun disque n'obstrue les deux bouches.
  // x, axe vertical, demi-hauteur, demi-largeur, inclinaison longitudinale.
  const fin=[
    [.238,.190,.088,.128,.012], [.233,.190,.093,.133,.012],
    [.208,.188,.098,.139,.010], [.155,.180,.100,.140,.001],
    [.075,.163,.098,.132,0],[-.015,.141,.090,.119,0],
    [-.105,.111,.077,.100,0],[-.185,.083,.061,.079,0],
    [-.238,.066,.052,.064,0],[-.250,.063,.050,.060,0],
    [-.250,.063,.045,.055,0],[-.238,.066,.047,.059,0],
    [-.185,.083,.055,.073,0],[-.105,.111,.071,.094,0],
    [-.015,.141,.084,.113,0],[.075,.163,.092,.126,0],
    [.155,.180,.094,.134,.001],[.208,.188,.092,.133,.010],
    [.233,.190,.085,.125,.012],[.238,.190,.083,.123,.012]
  ];
  const simple=[0,3,6,9,10,13,16,19];
  function anneaux(piece,profil,n){
    const p=[],f=[];
    for(const [x,y,h,w,b] of profil)for(let i=0;i<n;i++){
      const a=i*TAU/n,c=Math.cos(a),s=Math.sin(a);
      p.push([x+b*c,y+h*c,w*s]);
    }
    for(let k=0;k<profil.length;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=k*n+i,b=((k+1)%profil.length)*n+i;
      const c=((k+1)%profil.length)*n+j,d=k*n+j;
      f.push([a,b,c],[a,c,d]);
    }
    maillage(piece,p,f);
  }
  // Pied caréné à embase plane, épousant la pente de la tubulure.
  function pied(piece,n,profil){
    const p=[],f=[],exterieur=profil.slice(0,profil.length/2);
    function plafond(x,z){
      let i=1;while(i<exterieur.length-1&&x<exterieur[i][0])i++;
      const a=exterieur[i-1],b=exterieur[i],t=(x-a[0])/(b[0]-a[0]);
      const y=a[1]+t*(b[1]-a[1]),h=a[2]+t*(b[2]-a[2]),w=a[3]+t*(b[3]-a[3]);
      return y-h*Math.sqrt(1-(z/w)**2)+.002;
    }
    const rangs=n>8?3:2;
    for(let k=0;k<rangs;k++)for(let i=0;i<n;i++){
      const a=i*TAU/n,c=Math.cos(a),s=Math.sin(a),haut=k===rangs-1;
      const x=-.085+(haut?.115:k?.116:.113)*c,z=(haut?.029:k?.047:.044)*s;
      p.push([x,haut?plafond(x,z):k?.003:0,z]);
    }
    const dernier=(rangs-1)*n;
    p.push([-.085,0,0],[-.085,plafond(-.085,0),0]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      for(let k=0;k<rangs-1;k++){
        const a=k*n+i,b=k*n+j,c=(k+1)*n+j,d=(k+1)*n+i;
        f.push([a,c,b],[a,d,c]);
      }
      f.push([rangs*n,i,j],[rangs*n+1,dernier+j,dernier+i]);
    }
    maillage(piece,p,f);
  }
  B.poste[nom]={
    placement:{recul:[0,0],pas:.5,souplesse:0,rayon:.28,raccord:0},
    creer(options){
      const loin=options?.niveau===1,pieces=[];
      const piece=(suffixe,mat,couleur)=>{const p={nom:'poste-'+nom+'-'+suffixe,tri:[],mat,couleur,groupe:nom};pieces.push(p);return p;};
      const profil=loin?simple.map(i=>fin[i]):fin;
      anneaux(piece('conduit',7.125,[.030,.032,.035]),profil,loin?12:32);
      pied(piece('embase',7.125,[.024,.026,.029]),loin?8:16,profil);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
