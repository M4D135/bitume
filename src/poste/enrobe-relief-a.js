(function(B){'use strict';B.poste=B.poste||{};
  // Enrobe compacte, dalle de 2 x 2 m. Cotes en metres, couleurs lineaires.
  const NOM='enrobe-relief-a', TAU=2*Math.PI, H=.014;
  const palette={
    liant:[23,[.075,.062,.055]],
    fissures:[7,[.025,.021,.018]],
    basalte:[23,[.068,.060,.055]],
    silex:[23,[.108,.091,.076]],
    granit:[23,[.120,.105,.087]],
    quartz:[23,[.163,.145,.119]],
    patine:[23,[.095,.079,.065]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 291;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales ponderees par angle, independantes entre les grains et le liant.
  function lisses(p,f){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){const face=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){const k=t[j],a=sub(p[t[(j+1)%3]],p[k]),b=sub(p[t[(j+2)%3]],p[k]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for(let i=0;i<3;i++)n[k][i]+=face[i]*angle;
      }
    }return n.map(a=>Math.hypot(...a)>0?unit(a):[0,1,0]);
  }
  function emet(piece,p,f,n,bordPlat=false){
    for(const t of f){const face=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      const ns=t.map(i=>bordPlat&&(Math.abs(p[i][0])===1||Math.abs(p[i][2])===1)?[0,1,0]:n&&dot(n[i],face)>1e-8?n[i]:face);
      piece.tri.push([p[t[0]],p[t[1]],p[t[2]],...ns]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:2,souplesse:0,rayon:Math.SQRT2,raccord:2},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const pieces=[], registre=Object.create(null);
      function piece(k){if(!registre[k]){const [mat,couleur]=palette[k];registre[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(registre[k]);}return registre[k];}
      const tirage=(fam,i)=>rng(s^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const r=tirage(1,0), phases=Array.from({length:8},()=>r()*TAU);
      const creux=Array.from({length:5},()=>[-.78+1.56*r(),-.78+1.56*r(),.09+.13*r(),.065+.10*r(),.0022+.0018*r()]);
      function hauteur(x,z){
        // Bords plats, meme cote et meme normale pour toute graine et tout LOD.
        const fade=smooth((1-Math.max(Math.abs(x),Math.abs(z)))/.14);
        let y=.0010*Math.sin(x*23+z*13+phases[0])+.0008*Math.sin(x*51-z*37+phases[1])+.00065*Math.sin(x*81+z*47+phases[2]);
        for(const [cx,cz,rx,rz,d] of creux){const v=((x-cx)/rx)**2+((z-cz)/rz)**2;y-=d*Math.exp(-v*1.7);}
        return H+fade*y;
      }
      function fissure(x,j){
        const a=j?-.43:-.82,b=j?.86:.55,t=(x-a)/(b-a), f=t>0&&t<1?Math.sin(Math.PI*t)**.72:0;
        const z=(j?.38:-.34)+(j?-.17:.26)*x+.047*Math.sin(7*x+phases[j+3])+.029*Math.sin(19*x+phases[j+5])+.013*Math.sin(37*x+phases[j+6]);
        const w=.0048+.0022*(.5+.5*Math.sin(29*x+phases[j]));
        return {z,w,c:.00018+f*(.00085+.0006*Math.sin(31*x+phases[j])**2),d:f*(.0032+.0010*Math.sin(21*x+phases[j])**2),f};
      }
      // Grille structuree avec quatre rails par fissure : deux levres et un fond.
      // Les bandes intermediaires sont irregulieres, pas de motif quadrille visible.
      const n=loin?8:22, nb=loin?[3,3,3]:[5,6,5], p=[], grille=[], xs=[], fiss=[];
      for(let i=0;i<=n;i++){
        const ri=tirage(2,i), x=-1+2*i/n+(i>0&&i<n?(ri()-.5)*.46/n:0), c=[fissure(x,0),fissure(x,1)];
        xs.push(x);fiss.push(c);const row=[];
        function point(z,y=hauteur(x,z)){row.push(p.length);p.push([x,y,z]);}
        function bande(a,b,compte,initial){for(let k=initial?0:1;k<compte;k++){let t=k/compte;if(k&&i&&i<n)t+=(ri()-.5)*.35/compte;point(lerp(a,b,t));}}
        function gorge(q){point(q.z-q.w);point(q.z-q.c,hauteur(x,q.z-q.c)-q.d);point(q.z+q.c,hauteur(x,q.z+q.c)-q.d);point(q.z+q.w);}
        bande(-1,c[0].z-c[0].w,nb[0],true);gorge(c[0]);
        bande(c[0].z+c[0].w,c[1].z-c[1].w,nb[1],false);gorge(c[1]);
        bande(c[1].z+c[1].w,1,nb[2],false);point(1);grille.push(row);
      }
      const m=grille[0].length-1, faces=[], gorges=[];
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){
        const [a,b,c,d]=[grille[i][j],grille[i+1][j],grille[i][j+1],grille[i+1][j+1]];
        const k=nb[0]+3+nb[1];
        (j>=nb[0]&&j<nb[0]+3||j>=k&&j<k+3?gorges:faces).push([a,c,b],[b,c,d]);
      }
      const liant=piece('liant'), normales=lisses(p,faces), perimetre=[];
      // Micro-pentes du mineral comprime, sans marches ni bruit aux raccords.
      for(let i=0;i<p.length;i++){const [x,y,z]=p[i],q=tirage(4,i),
        w=smooth((1-Math.max(Math.abs(x),Math.abs(z)))/.14)*(loin?.026:.067);
        normales[i]=unit([normales[i][0]+w*(2*q()-1),normales[i][1],normales[i][2]+w*(2*q()-1)]);
      }
      for(let j=0;j<m;j++)perimetre.push(grille[0][j]);
      for(let i=0;i<n;i++)perimetre.push(grille[i][m]);
      for(let j=m;j>0;j--)perimetre.push(grille[n][j]);
      for(let i=n;i>0;i--)perimetre.push(grille[i][0]);
      for(const i of perimetre)normales[i]=[0,1,0];
      emet(liant,p,faces,normales);
      // Rupture de normale seulement aux levres : pas de faux vallon autour.
      emet(liant,p,gorges,null,true);
      for(let i=0;i<perimetre.length;i++){
        const a=p[perimetre[i]],b=p[perimetre[(i+1)%perimetre.length]],aa=[a[0],0,a[2]],bb=[b[0],0,b[2]];
        emet(liant,[b,a,aa,bb,[0,0,0]],[[0,1,2],[0,2,3],[3,2,4]]);
      }
      // Fond noir affine, enfonce entre les levres : une lame de volume fermee.
      // Sa triangulation est exactement celle du fond, sans z-fighting.
      for(let j=0;j<2;j++){
        const k=j?nb[0]+3+nb[1]+1:nb[0]+1, actif=[];
        for(let i=0;i<=n;i++)if(fiss[i][j].f>0)actif.push(i);
        const debut=Math.max(1,actif[0]-1),fin=Math.min(n-1,actif[actif.length-1]+1), v=[],f=[];
        for(let i=debut;i<=fin;i++){
          for(const rail of [k,k+1]){const q=p[grille[i][rail]];v.push([q[0],q[1]+.00012,q[2]]);}
          for(const rail of [k,k+1]){const q=p[grille[i][rail]];v.push([q[0],q[1]-.00024,q[2]]);}
        }
        for(let i=0;i<fin-debut;i++){
          const a=4*i,b=a+4,c=a+1,d=b+1;
          f.push([a,c,b],[b,c,d],[a+2,b+2,c+2],[b+2,d+2,c+2],
            [a,b,b+2],[a,b+2,a+2],[c,d+2,d],[c,c+2,d+2]);
        }
        const e=v.length-4;f.push([0,2,1],[1,2,3],[e,e+1,e+2],[e+1,e+3,e+2]);
        emet(piece('fissures'),v,f);
      }
      // Hauteur exacte du triangle porteur, meme sur une diagonale de la grille.
      function surface(x,z){
        let i=0;while(i<n-1&&x>xs[i+1])i++;
        const t=(x-xs[i])/(xs[i+1]-xs[i]),a=grille[i],b=grille[i+1];let j=0;
        while(j<m-1&&z>lerp(p[a[j+1]][2],p[b[j+1]][2],t))j++;
        const A=p[a[j]],B=p[b[j]],C=p[a[j+1]],D=p[b[j+1]],diag=lerp(C[2],B[2],t);
        if(z<=diag){const v=(z-lerp(A[2],B[2],t))/(C[2]-A[2]);return A[1]+t*(B[1]-A[1])+v*(C[1]-A[1]);}
        const v=(z-lerp(C[2],B[2],t))/(D[2]-B[2]);return C[1]+t*(B[1]-C[1])+v*(D[1]-B[1]);
      }
      // Granulats roules et concasses : seulement les sommets qui affleurent.
      // Le volume complet a un diametre en plan de 8 a 14 mm ; 1 a 3 mm emergent.
      const budget=loin?700:5000, utilises=pieces.reduce((a,b)=>a+b.tri.length,0);
      const gros=loin?0:64, moyens=loin?12:190;
      const nombre=gros+moyens+Math.floor((budget-utilises-8*gros-6*moyens)/4);
      const teintes=['basalte','basalte','silex','silex','patine','patine','granit','granit','quartz'];
      for(let i=0;i<nombre;i++){
        const r=tirage(3,i), cotes=i<gros?4:3;let x,z;
        // Tirage sans grille : evite les fissures, les bords et les coutures.
        do{x=1.96*r()-.98;z=1.96*r()-.98;}while([0,1].some(j=>Math.abs(z-fissure(x,j).z)<.018));
        const d=.008+.006*r(),angle=TAU*r(),forme=.68+.30*r(),anneau=[];
        for(let j=0;j<cotes;j++){
          const a=angle+j*TAU/cotes+(r()-.5)*.32,k=.77+.23*r();
          anneau.push([Math.cos(a)*k,Math.sin(a)*k*forme]);
        }
        let diam=0;for(const a of anneau)for(const b of anneau)diam=Math.max(diam,Math.hypot(a[0]-b[0],a[1]-b[1]));
        const q=anneau.map(a=>[x+a[0]*d/diam,0,z+a[1]*d/diam]);
        // La base reste immergee, le sommet est decentre et tres bas.
        const h=.0009+.0017*r(), tx=lerp(x,q[0][0],.22*r()),tz=lerp(z,q[0][2],.22*r());
        const teinte=piece(teintes[Math.floor(r()*teintes.length)]);
        if(i>=gros+moyens){
          for(const a of q)a[1]=surface(a[0],a[2])+.00025+h*(.25+.60*r());
          q.push([x,surface(x,z)-.0032,z]);
          emet(teinte,q,[[0,2,1],[3,0,1],[3,1,2],[3,2,0]]);
          continue;
        }
        const v=[[tx,surface(tx,tz)+h,tz],[x,surface(x,z)-.0032,z]],f=[];
        for(const a of q){a[1]=surface(a[0],a[2])-.00015+.0004*r();v.push(a);}
        for(let j=0;j<cotes;j++){const a=j+2,b=(j+1)%cotes+2;f.push([0,b,a],[1,a,b]);}
        emet(teinte,v,f,lisses(v,f));
      }
      // Une route minerale ne change ni de teinte ni de forme avec la saison.
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
