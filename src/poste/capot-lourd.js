(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='capot-lourd', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(a,b,c)=>Math.min(c,Math.max(b,a));
  const face=(p,a,b,c,na,nb,nc)=>{const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na||n,nb||n,nc||n]);};
  function quad(p,a,b,c,d,na,nb,nc,nd){face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);}
  // Coque à double peau et deux bossages continus, sans intersection ni décalcomanie.
  const X=[-.9,-.84,-.74,-.48,-.26,-.06,.14,.34,.54,.78,.84,.9];
  const Z=[-1,-.82,-.66,-.46,-.23,0,.23,.46,.66,.82,1];
  function grille(noeuds,n){const a=[];for(let i=0;i<noeuds.length-1;i++)for(let j=0;j<n;j++)a.push(noeuds[i]+(noeuds[i+1]-noeuds[i])*j/n);a.push(noeuds.at(-1));return a;}
  function largeur(x){const t=clamp((Math.abs(x)-.84)/.06,0,1);return .55-.045*t*t;}
  function base(x,z){const u=z/largeur(x);return .016+.024*(1-u*u)+.011*(1-(x/.9)**2);}
  function sommet(x,z){let y=base(x,z);for(const s of [-1,1]){const r=((x-.14)/.48)**2+((z-s*.253)/.19)**2;if(r<1)y+=.1*(1-r)**2;}return y;}
  function point(x,u,bas){const z=u*largeur(x);return [x,bas?sommet(x,z)-.016:sommet(x,z),z];}
  function normale(x,u,bas){const h=1e-5,dx=sub(point(x+h,u,bas),point(x-h,u,bas)),dz=sub(point(x,u+h,bas),point(x,u-h,bas));return unit(bas?cross(dx,dz):cross(dz,dx));}
  function coque(p,bord,loin){
    const xs=loin?[-.9,-.72,-.34,-.10,.14,.38,.62,.82,.9]:grille(X,3);
    const us=loin?Z:grille(Z,2).concat([-.515,-.285,.285,.515]).sort((a,b)=>a-b);
    const nx=xs.length,nz=us.length;
    const couches=[false,true].map(bas=>xs.map(x=>us.map(u=>({v:point(x,u,bas),n:normale(x,u,bas)}))));
    for(let k=0;k<2;k++)for(let i=0;i<nx-1;i++)for(let j=0;j<nz-1;j++){
      const a=couches[k][i][j],b=couches[k][i][j+1],c=couches[k][i+1][j+1],d=couches[k][i+1][j];
      if(k===0)quad(p,a.v,b.v,c.v,d.v,a.n,b.n,c.n,d.n);else quad(p,d.v,c.v,b.v,a.v,d.n,c.n,b.n,a.n);
    }
    // Même sommets sur le chant, mais cassure normale nette au bord de la fibre.
    const contour=[];for(let i=0;i<nx;i++)contour.push([i,0]);for(let j=1;j<nz;j++)contour.push([nx-1,j]);for(let i=nx-2;i>=0;i--)contour.push([i,nz-1]);for(let j=nz-2;j>0;j--)contour.push([0,j]);
    for(let k=0;k<contour.length;k++){const [i,j]=contour[k],[l,m]=contour[(k+1)%contour.length];quad(bord,couches[0][i][j].v,couches[0][l][m].v,couches[1][l][m].v,couches[1][i][j].v);}
  }
  // Les accessoires sont des solides orientés, avec congés aux contours visibles.
  function bloc(p,x,y,z,l,h,w){const a=[x-l/2,y-h/2,z-w/2],b=[x+l/2,y-h/2,z-w/2],c=[x+l/2,y-h/2,z+w/2],d=[x-l/2,y-h/2,z+w/2];const up=v=>add(v,[0,h,0]);const A=up(a),B=up(b),C=up(c),D=up(d);quad(p,a,b,c,d);quad(p,A,D,C,B);quad(p,a,A,B,b);quad(p,b,B,C,c);quad(p,c,C,D,d);quad(p,d,D,A,a);}
  // Platine découpée aux quatre angles, profil réaliste de tôle usinée.
  function platine(p,x,y,z,l,h,w,c){
    const a=l/2,b=w/2,ring=[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]];
    const bas=ring.map(([u,v])=>[x+u,y-h/2,z+v]),haut=bas.map(v=>add(v,[0,h,0]));
    for(let i=1;i<7;i++){face(p,bas[0],bas[i],bas[i+1]);face(p,haut[0],haut[i+1],haut[i]);}
    for(let i=0;i<8;i++){const j=(i+1)%8;quad(p,bas[i],haut[i],haut[j],bas[j]);}
  }
  // Cylindre plein avec normales radiales et extrémités planes.
  function cyl(p,a,b,r,n){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);const rr=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(i*TAU/n)),mul(v,Math.sin(i*TAU/n))));for(let i=0;i<n;i++){const j=(i+1)%n,na=rr[i],nb=rr[j],A=add(a,mul(na,r)),D=add(a,mul(nb,r)),B=add(b,mul(na,r)),C=add(b,mul(nb,r));quad(p,A,D,C,B,na,nb,nb,na);face(p,a,D,A);face(p,b,B,C);}}
  function teinte(graine){
    let n=46;
    if(typeof graine==='number'&&Number.isFinite(graine))n=graine>>>0;
    else if(typeof graine==='string'){n=2166136261;for(let i=0;i<graine.length;i++)n=Math.imul(n^graine.charCodeAt(i),16777619);}
    n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);n=(n^(n>>>16))>>>0;
    return .97+.06*n/4294967295;
  }
  function creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const peau=piece('peau-carbone',7.125,[.023,.026,.029].map(v=>v*teinte(o.graine)));
    coque(peau,peau,loin);
    const inox=piece('charnieres-inox',1.125,[.48,.49,.50]);
    const axes=piece('axes-inox-poli',1.25,[.58,.60,.61]);
    const lev=piece('loquets-rapides',1.125,[.40,.42,.43]);
    const soc=piece('semelles-noires',7.375,[.018,.019,.020]);
    for(const z of [-.40,.40]){
      const x=.775,y=sommet(x,z);
      if(loin){bloc(inox,x,y+.006,z,.126,.014,.052);cyl(axes,[x,y+.018,z-.030],[x,y+.018,z+.030],.012,4);}
      else{
        bloc(soc,x,y+.001,z,.139,.005,.060);
        for(const s of [-1,1])platine(inox,x+s*.038,y+.007,z,.069,.010,.057,.006);
        for(const [a,b] of [[-.031,-.011],[-.009,.009],[.011,.031]])cyl(inox,[x,y+.021,z+a],[x,y+.021,z+b],.014,12);
        cyl(axes,[x,y+.021,z-.035],[x,y+.021,z+.035],.007,10);
        for(const s of [-1,1])for(const t of [-1,1])cyl(axes,[x+s*.051,y+.011,z+t*.017],[x+s*.051,y+.015,z+t*.017],.005,8);
      }
      const xr=-.77,yr=sommet(xr,z);
      if(loin)bloc(lev,xr,yr+.007,z,.120,.014,.038);else platine(lev,xr,yr+.007,z,.120,.014,.038,.006);
      if(loin){for(const s of [-1,1])bloc(lev,xr-.008,yr+.023,z+s*.012,.078,.012,.008);bloc(lev,xr+.028,yr+.023,z,.018,.012,.032);}
      else{
        bloc(soc,xr,yr+.001,z,.132,.005,.045);
        bloc(lev,xr-.045,yr+.016,z,.032,.018,.030);
        cyl(axes,[xr-.037,yr+.025,z-.020],[xr-.037,yr+.025,z+.020],.007,10);
        for(const s of [-1,1]){
          bloc(lev,xr-.005,yr+.027,z+s*.012,.065,.010,.008);
          cyl(axes,[xr+.018,yr+.027,z+s*.012],[xr+.048,yr+.013,z+s*.012],.0035,8);
        }
        bloc(lev,xr+.027,yr+.027,z,.016,.010,.032);
        bloc(lev,xr+.052,yr+.009,z,.012,.012,.018);
        cyl(axes,[xr+.048,yr+.013,z-.012],[xr+.048,yr+.013,z+.012],.0035,8);
        for(const s of [-1,1])cyl(axes,[xr+s*.048,yr+.013,z],[xr+s*.048,yr+.017,z],.005,8);
      }
    }
    return pieces.filter(p=>p.tri.length);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.8,souplesse:0,rayon:Math.hypot(.9,.55),raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
