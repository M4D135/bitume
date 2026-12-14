(function(B){'use strict';B.poste=B.poste||{};
  // Instrument ovale, face visible vers -x (pilote), y haut, z droite.
  const NOM='indicateur-batterie', TAU=2*Math.PI, CY=.020, PIV=.0145;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function graine(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 245;
  }
  function tri(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  // Profil de révolution elliptique, du dos vers la face puis vers le centre.
  // Normales analytiques moyennées aux raccords; plis des fonds conservés.
  function ovale(p,n,rz,ry,cy,cz,prof,anneau=false){
    const m=prof.length, pts=[], ns=[];
    for(let k=0;k<m;k++){
      const [x,s]=prof[k];pts[k]=[];ns[k]=[];
      for(let j=0;j<n;j++){
        const t=TAU*j/n,c=Math.cos(t),d=Math.sin(t);
        pts[k][j]=[x,cy+ry*s*d,cz+rz*s*c];
        const normal=(a,b)=>unit(cross([0,ry*c,-rz*d],[b[0]-a[0],ry*(b[1]-a[1])*d,rz*(b[1]-a[1])*c]));
        const a=k>0||anneau?normal(prof[(k+m-1)%m],prof[k]):null;
        const b=k<m-1||anneau?normal(prof[k],prof[(k+1)%m]):null;
        ns[k][j]=a&&b?unit(add(a,b)):a||b;
      }
    }
    for(let k=0;k<(anneau?m:m-1);k++)for(let j=0;j<n;j++){
      const l=(k+1)%m,h=(j+1)%n;
      quad(p,pts[k][j],pts[k][h],pts[l][h],pts[l][j],ns[k][j],ns[k][h],ns[l][h],ns[l][j]);
    }
    if(!anneau)for(let j=0;j<n;j++){
      const h=(j+1)%n;
      tri(p,[prof[0][0],cy,cz],pts[0][h],pts[0][j]);
      tri(p,[prof[m-1][0],cy,cz],pts[m-1][j],pts[m-1][h]);
    }
  }
  // Contours (z,y) anti-horaires, étoilés autour de leur barycentre.
  function prisme(p,cont,dos,face,convexe=false){
    const a=cont.map(([z,y])=>[dos,y,z]),b=cont.map(([z,y])=>[face,y,z]);
    const c=mul(a.reduce(add,[0,0,0]),1/a.length),d=[face,c[1],c[2]];
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;
      quad(p,a[i],a[j],b[j],b[i]);
      if(!convexe){tri(p,c,a[j],a[i]);tri(p,d,b[i],b[j]);}
      else if(i>0&&i<a.length-1){tri(p,a[0],a[j],a[i]);tri(p,b[0],b[i],b[j]);}
    }
  }
  // Biseau de l'aiguille : corps plein, face plus étroite et flancs inclinés.
  function biseau(p,cont,dos,face){
    const c=cont.reduce((a,b)=>a.map((v,i)=>v+b[i]),[0,0]).map(v=>v/cont.length);
    const rings=[[dos,.90],[face+.00024,1],[face,.76]].map(([x,s])=>cont.map(([z,y])=>[x,c[1]+(y-c[1])*s,c[0]+(z-c[0])*s]));
    for(let i=0;i<cont.length;i++){
      const j=(i+1)%cont.length;
      quad(p,rings[0][i],rings[0][j],rings[1][j],rings[1][i]);
      quad(p,rings[1][i],rings[1][j],rings[2][j],rings[2][i]);
      tri(p,[dos,c[1],c[0]],rings[0][j],rings[0][i]);
      tri(p,[face,c[1],c[0]],rings[2][i],rings[2][j]);
    }
  }
  const rect=(z,y,w,h)=>[[z-w,y-h],[z+w,y-h],[z+w,y+h],[z-w,y+h]];
  const plus=(z,y,r,w)=>[[-w,-r],[w,-r],[w,-w],[r,-w],[r,w],[w,w],[w,r],[-w,r],[-w,w],[-r,w],[-r,-w],[-w,-w]].map(([u,v])=>[z+u,y+v]);
  // Plaquette réellement creusée : parois du sillon, fond et dos fermés.
  // La forme en croix est étoilée; les rayons vers le rectangle ne se croisent pas.
  function gravure(p,incrust,cont,z,y,largeur,hauteur){
    const ext=cont.map(([u,v])=>{const a=u-z,b=v-y,k=1/Math.max(Math.abs(a)/largeur,Math.abs(b)/hauteur);return [z+a*k,y+b*k];});
    const profil=[[ -.00468,ext],[-.00510,ext],[-.00510,cont],[-.00487,cont]];
    const pts=profil.map(([x,c])=>c.map(([u,v])=>[x,v,u]));
    for(let i=0;i<cont.length;i++){
      const j=(i+1)%cont.length;
      for(let k=0;k<3;k++)quad(p,pts[k][i],pts[k][j],pts[k+1][j],pts[k+1][i]);
      tri(p,[profil[0][0],y,z],pts[0][j],pts[0][i]);
      tri(p,[profil[3][0],y,z],pts[3][i],pts[3][j]);
    }
    prisme(incrust,cont.map(([u,v])=>[z+(u-z)*.85,y+(v-y)*.85]),-.00489,-.00494);
  }
  function distance(a){
    // Intersection du rayon issu de l'axe avec l'ellipse des graduations.
    const s=Math.sin(a),c=Math.cos(a),r=.025,h=.016,dy=PIV-CY;
    const A=s*s/(r*r)+c*c/(h*h),B=2*dy*c/(h*h),C=dy*dy/(h*h)-1;
    return (-B+Math.sqrt(B*B-4*A*C))/(2*A);
  }
  const point=(a,r,t=0)=>[r*Math.sin(a)+t*Math.cos(a),PIV+r*Math.cos(a)-t*Math.sin(a)];
  function creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const n=loin?12:64,seed=graine(o.graine),charge=Number.isFinite(o.charge)?clamp(o.charge,0,1):.62;
    const phase=Number.isFinite(o.temps)?(o.temps%1000):0;
    const decal=(seed/4294967296)*TAU;
    const angle=clamp((charge*2-1)*1.12+(.016+.035*(1-charge))*Math.sin(phase*9+decal),-1.12,1.12);
    const pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const corps=piece('corps',7.375,[.018,.016,.014]);
    ovale(corps,n,.030,.020,CY,0,loin?[[.006,1],[-.003,1]]:[[.006,.94],[.0054,.985],[.0038,1],[-.0025,1],[-.0037,.975]]);
    const cadre=piece('cerclage',1.125,[.065,.047,.034]);
    ovale(cadre,n,.030,.020,CY,0,loin?[[-.003,.98],[-.007,.98],[-.007,.86],[-.003,.86]]:[[-.003,.965],[-.004,.995],[-.0058,1],[-.0068,.988],[-.0072,.953],[-.0072,.893],[-.00665,.86],[-.0041,.85]],true);
    if(!loin){
      const filet=piece('filet-usine',1.125,[.105,.082,.061]);
      ovale(filet,64,.030,.020,CY,0,[[-.00719,.946],[-.00736,.946],[-.00736,.935],[-.00719,.935]],true);
    }
    const fond=piece('fond',7.375,[.023,.018,.013]);
    ovale(fond,n,.026,.0173,CY,0,[[ -.0039,1],[-.0047,1]]);
    const diffuseur=piece('diffuseur-ambre',18.125,[.46,.145,.016]);
    ovale(diffuseur,n,.026,.0173,CY,0,[[ -.00465,.98],[-.00545,.98],[-.00545,.965],[-.00465,.965]],true);
    const marques=piece('graduations',18.125,[.76,.36,.078]);
    const nb=loin?7:25;
    for(let i=0;i<nb;i++){
      const a=-1.12+2.24*i/(nb-1),r=distance(a),grand=loin||i%4===0,w=grand?.00037:.00019;
      const bas=r-(grand?.0041:.00235),haut=r-.0015;
      // Orientation dans le plan (z,y), capot fermé.
      prisme(marques,[point(a,bas,w),point(a,haut,w),point(a,haut,-w),point(a,bas,-w)],-.00469,-.00488,loin);
    }
    if(!loin){
      // Arc discret de repère, sans nombres ni inscription.
      const arc=piece('arc-grave',18.125,[.19,.079,.023]);
      const rings=[];
      for(let i=0;i<=32;i++){
        const a=-1.12+2.24*i/32,r=distance(a)-.00105;
        rings.push([[-.00469,r-.00010],[-.00486,r-.00010],[-.00486,r+.00010],[-.00469,r+.00010]].map(([x,s])=>{const [z,y]=point(a,s);return [x,y,z];}));
      }
      for(let i=0;i<32;i++)for(let j=0;j<4;j++){
        const k=(j+1)%4;quad(arc,rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k]);
      }
      quad(arc,rings[0][0],rings[0][1],rings[0][2],rings[0][3]);
      quad(arc,rings[32][3],rings[32][2],rings[32][1],rings[32][0]);
    }
    const signe=piece('incrustations-ambre',18.125,[.53,.205,.032]);
    const moins=rect(-.0145,.0095,.0018,.00038),addition=plus(.0145,.0095,.0018,.00038);
    if(loin){prisme(signe,moins,-.00469,-.00491,true);prisme(signe,addition,-.00469,-.00491);}
    else{const plaque=piece('plaquettes-gravees',7,[.022,.017,.013]);
      gravure(plaque,signe,moins,-.0145,.0095,.0026,.00115);
      gravure(plaque,signe,addition,.0145,.0095,.0026,.0026);
    }
    const aiguille=piece('aiguille-cuivre',1.125,[.51,.18,.057]);
    const contour=[[-.0042,.00052],[.006,.00087],[.0168,.00014],[.0168,-.00014],[.006,-.00087],[-.0042,-.00052]].map(([r,t])=>point(angle,r,t));
    (loin?prisme:biseau)(aiguille,contour,-.0052,-.00615,loin);
    const moyeu=piece('moyeu',1.25,[.19,.102,.056]);
    ovale(moyeu,loin?8:24,.00215,.00215,PIV,0,loin?[[-.00485,1],[-.0067,1]]:[[-.00485,.87],[-.0053,1],[-.00625,1],[-.00675,.75]]);
    if(!loin){
      const cap=piece('capuchon-axe',7,[.027,.023,.019]);
      ovale(cap,20,.00146,.00146,PIV,0,[[-.00670,.95],[-.00684,1],[-.00698,.87]]);
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.075,souplesse:0,rayon:.034,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
