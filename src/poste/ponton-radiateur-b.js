(function(B){'use strict';B.poste=B.poste||{};
  const NOM='ponton-radiateur-b', TAU=2*Math.PI;
  const palette={rouge:[16,[.42,.022,.016]],blanc:[16,[.82,.77,.68]],conduit:[7.125,[.023,.025,.027]],
    collecteurs:[1.125,[.24,.25,.255]],ailettes:[1.125,[.19,.20,.207]],ombre:[1.125,[.095,.103,.108]],
    tubes:[1.125,[.25,.25,.24]],cadre:[7,[.033,.036,.038]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const pow=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v)<1e-14?0:Math.abs(v),e);
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Pondération angulaire : la normale continue aussi à travers la frontière de peinture.
  function mesh(p,f,part,flat=false){
    const n=p.map(()=>[0,0,0]), fn=[];
    for(const [a,b,c] of f){const ids=[a,b,c],v=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));fn.push(v);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),w=sub(p[ids[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));for(let k=0;k<3;k++)n[i][k]+=v[k]*angle;}}
    const sn=n.map(unit);
    f.forEach(([a,b,c,m],i)=>{const d=fn[i];part(m).tri.push([p[a],p[b],p[c],...[a,b,c].map(k=>flat||dot(d,sn[k])<.025?d:sn[k])]);});
  }
  // Anneaux du ponton : x avant, y haut, z droite. Le retour intérieur
  // referme la peau sans disque occultant l'une ou l'autre bouche.
  // x, centre vertical, centre transversal, demi-hauteur, demi-largeur, balayage, exposant.
  const ext=[
    [.55,.219,.000,.132,.192,-.114,.70],
    [.541,.220,.000,.143,.202,-.113,.69],
    [.514,.220,.004,.157,.218,-.110,.67],
    [.445,.218,.010,.176,.231,-.083,.66],
    [.325,.214,.018,.193,.242,-.041,.67],
    [.165,.207,.023,.207,.245,-.018,.70],
    [.015,.209,.017,.202,.234,-.007,.74],
    [-.150,.205,.003,.184,.210,.010,.77],
    [-.300,.192,-.020,.159,.178,.024,.77],
    [-.425,.169,-.040,.129,.143,.034,.76],
    [-.515,.148,-.052,.105,.116,.039,.73],
    [-.550,.142,-.055,.095,.102,.040,.72]
  ];
  const interieur=[
    [-.550,.142,-.055,.077,.083,.040,.75],
    [-.530,.145,-.053,.075,.082,.038,.75],
    [-.425,.166,-.039,.105,.119,.030,.74],
    [-.275,.187,-.015,.131,.149,.018,.72],
    [-.080,.207,.012,.150,.178,.001,.71],
    [.125,.212,.021,.153,.188,-.008,.68],
    [.245,.215,.014,.148,.182,-.014,.66],
    [.365,.218,.009,.139,.174,-.024,.68],
    [.470,.219,.003,.119,.172,-.091,.69],
    [.530,.219,.000,.115,.171,-.112,.70],
    [.550,.219,.000,.114,.170,-.114,.70]
  ];
  // Milieux de Catmull-Rom bornés : courbure continue sans dépasser le plan du sol.
  function densifier(profil){
    const out=[];for(let i=0;i<profil.length-1;i++){const a=profil[Math.max(0,i-1)],b=profil[i],c=profil[i+1],d=profil[Math.min(profil.length-1,i+2)];
      out.push(b);const m=b.map((v,k)=>Math.max(Math.min(v,c[k]),Math.min(Math.max(v,c[k]),(-a[k]+9*v+9*c[k]-d[k])/16)));
      m[3]=Math.min(m[1],m[3]);out.push(m);}out.push(profil[profil.length-1]);return out;
  }
  function coque(part,loin,r){
    const n=loin?12:48, asym=.045+.035*r(), devers=.008*(r()-.5), galbe=.006*(r()-.5);
    const E=loin?[0,2,4,5,7,9,11].map(i=>ext[i]):densifier(ext);
    const I=loin?[0,2,4,6,8,10].map(i=>interieur[i]):interieur;
    const rings=E.concat(I), p=[],f=[];
    for(const [x,cy,cz,ry,rz,sweep,e] of rings){
      for(let j=0;j<n;j++){
        const t=TAU*j/n,wave=Math.sin(Math.PI*(x+.55)/1.1);
        const a=t+(.12+.15*x)*wave*Math.sin(2*t),s=Math.sin(a),c=Math.cos(a);
        const y=cy+ry*pow(c,e)+ry*asym*s*(1-Math.abs(c))+galbe*wave*(1-c*c);
        const z=cz+rz*pow(s,e)*(1-.085*c)+devers*wave*(1+c)*.5;
        p.push([x+sweep*(1+s)*.5,y,z]);
      }
    }
    for(let i=0;i<rings.length;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,k=((i+1)%rings.length)*n+j,l=((i+1)%rings.length)*n+(j+1)%n;
      const bouche=i===rings.length-1||i===E.length-1;
      const angle=(j+.5)/n;
      // Blanc chaud sur l'épaule, rouge dominant ; bas de caisse carbone.
      const m=i>=E.length&&!bouche?'conduit':(angle<.19||angle>.94?'blanc':'rouge');
      f.push([a,k,l,m],[a,l,b,m]);
    }
    mesh(p,f,part);
  }
  // Prismes orientés : section dans le plan x-z, extrudée suivant y.
  // Leur transformation incline le radiateur à l'intérieur du convergent.
  const incliner=(x,y,z)=>[x+.22*(z-.014)+.13*(y-.215),y,z];
  function barre(part,m,x,y0,y1,z,dx,dz,biseau=0,courbe=0){
    const h=dx/2,w=dz/2,b=Math.min(biseau,h*.45,w*.45);
    const contour=b? [[-h+b,-w],[h-b,-w],[h,-w+b],[h,w-b],[h-b,w],[-h+b,w],[-h,w-b],[-h,-w+b]]:
      [[-h,-w],[h,-w],[h,w],[-h,w]];
    const etages=courbe?[0,.29,.63,1]:[0,1],p=[],f=[],n=contour.length;
    for(const t of etages)for(const [u,v] of contour)p.push(incliner(x+u+courbe*Math.sin(t*7.1),y0+(y1-y0)*t,z+v+courbe*.24*Math.sin(t*10.3)));
    for(let i=0;i<etages.length-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,k=a+n,l=b+n;f.push([a,k,l,m],[a,l,b,m]);}
    const last=(etages.length-1)*n;
    for(let j=1;j<n-1;j++)f.push([0,j,j+1,m],[last,last+j+1,last+j,m]);
    mesh(p,f,part,!biseau);
  }
  function radiateur(part,loin,r){
    // Noyau décalé à droite ; collecteurs plus larges que les ailettes.
    const y0=.121,y1=.307,z0=-.132,z1=.143,x=.340;
    const n=loin?13:43;
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,z=z0+(z1-z0)*t+(r()-.5)*.0015;
      const d=(loin?.0041:.0017)*(.86+.28*r()),v=(r()-.5)*.0014;
      barre(part,j%5===1||j%7===4?'ombre':'ailettes',x+v,y0+.003,y1-.003,z,.036,d,0,loin?0:(.0012+.0004*r()));
    }
    for(const z of [z0-.008,z1+.009])barre(part,'collecteurs',x-.004,y0-.005,y1+.004,z,.052,.016,loin?0:.003);
    const count=loin?4:9;
    for(let j=0;j<count;j++){
      const y=y0+(y1-y0)*j/(count-1);
      barre(part,j===0||j===count-1?'cadre':'tubes',x-.004,y-.0018,y+.0018,(z0+z1)/2,.049,z1-z0+.012,0);
    }
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.10,souplesse:0,rayon:.61,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const pieces=[],par=Object.create(null);
      const part=m=>{if(!par[m]){const [mat,couleur]=palette[m];par[m]={nom:'poste-'+NOM+'-'+m,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[m]);}return par[m];};
      coque(part,loin,r);radiateur(part,loin,r);return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
