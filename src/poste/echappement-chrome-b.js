(function(B){'use strict';B.poste=B.poste||{};
  // Deux conduits de monoplace, ouverts aux deux bouts, x avant / y haut.
  const NOM='echappement-chrome-b', TAU=2*Math.PI;
  const palette={chrome:[1.25,[.64,.65,.67]],paille:[1.25,[.55,.43,.28]],transition:[1.25,[.59,.52,.43]],
    violet:[1.25,[.39,.31,.43]],bleu:[1.25,[.25,.36,.53]],indigo:[1.25,[.32,.32,.49]],
    levre:[1.25,[.55,.57,.60]],suie:[7,[.014,.016,.019]],
    interieur:[7,[.035,.039,.043]],soudure:[1.125,[.44,.39,.35]],
    collier:[1.125,[.42,.40,.37]],fixation:[1.125,[.29,.28,.26]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const smooth=t=>t*t*(3-2*t);
  // Profil de révolution transporté le long d'une fibre courbe. Le contour
  // tourne du dehors vers l'alésage, puis revient : pas de disque au fond.
  // Les normales traversent les frontières de teinte, sans cassure artificielle.
  function anneaux(profil,n,point,piece){
    const m=profil.length, p=profil.map(r=>Array.from({length:n},(_,j)=>point(r,j*TAU/n)));
    const normals=p.map((ring,i)=>ring.map((v,j)=>{
      const a=unit(sub(v,p[(i+m-1)%m][j])),b=unit(sub(p[(i+1)%m][j],v));
      const theta=sub(ring[(j+1)%n],ring[(j+n-1)%n]);
      return unit(cross(theta,add(a,b)));
    }));
    for(let i=0;i<m;i++)for(let j=0;j<n;j++){
      const k=(i+1)%m,l=(j+1)%n,q=piece(profil[i][2]);
      const a=p[i][j],b=p[i][l],c=p[k][l],d=p[k][j];
      const na=normals[i][j],nb=normals[i][l],nc=normals[k][l],nd=normals[k][j];
      // Aux plis aigus du dessous des cordons, garder la normale
      // interpolée dans l'hémisphère de sa face (sans changer la topologie).
      const emet=(a,b,c,ns)=>{const f=unit(cross(sub(b,a),sub(c,a)));
        q.tri.push([a,b,c,...ns.map(n=>{const d=dot(f,n);return d<.06?unit(add(n,mul(f,.06-d))):n;})]);};
      emet(a,b,c,[na,nb,nc]);emet(a,c,d,[na,nc,nd]);
    }
  }
  // Tête hexagonale, chanfreinée en haut ; cassure franche sur les pans.
  function vis(piece,c,axe,u,v,r,h){
    const bas=[],haut=[];for(let j=0;j<6;j++){const a=j*TAU/6;
      const d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
      bas.push(add(c,mul(d,r)));haut.push(add(add(c,mul(axe,h)),mul(d,r*.86)));}
    for(let j=0;j<6;j++){const k=(j+1)%6,a=bas[j],b=bas[k],d=haut[j],e=haut[k];
      const n=unit(cross(sub(b,a),sub(e,a)));piece.tri.push([a,b,e,n,n,n],[a,e,d,n,n,n]);}
    for(let j=1;j<5;j++){const n=mul(axe,-1);piece.tri.push([bas[0],bas[j+1],bas[j],n,n,n],[haut[0],haut[j],haut[j+1],axe,axe,axe]);}
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.68,souplesse:0,rayon:.34,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const pieces=[],table=Object.create(null);
      const piece=k=>{if(!table[k]){const [mat,couleur]=palette[k];table[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[k]);}return table[k];};
      for(let i=0;i<2;i++){
        const rand=rng(g^Math.imul(i+1,0x9e3779b1)),s=i?1:-1;
        const phase=TAU*rand(),phase2=TAU*rand(),decal=(rand()-.5)*.003;
        const longueur=i?.585:.596,rayon=(i?.035:.038)*(1+.025*(rand()-.5));
        const fibre=t=>[.296-longueur*t+(i?.004:0),.104+(i?.013:0)+.034*Math.sin(Math.PI*t)+.014*t+decal,
          s*(.091+.031*smooth(t))+(i?.026:-.011)*Math.sin(Math.PI*t)+.004*Math.sin(2*Math.PI*t+phase)];
        const repere=t=>{const c=fibre(t),w=unit(sub(fibre(t+.0001),fibre(t-.0001))),
          u=unit(sub([0,1,0],mul(w,w[1]))),v=cross(w,u);return [c,w,u,v];};
        const rad=t=>rayon*(.83+.14*smooth(t)+.10*smooth(Math.max(0,Math.min(1,(t-.67)/.33))));
        const point=(r,a)=>{const [t,f,,vague=0]=r;
          const bord=smooth(Math.max(0,Math.min(1,(t-.86)/.14)));
          const tv=t+vague*(.58*Math.sin(3*a+phase+t*8)+.31*Math.sin(5*a+phase2)+.11*Math.sin(9*a+phase))
            +(vague?(i?.012:-.008)*Math.sin(Math.PI*t):0)+bord*(i?.008:-.004)*Math.cos(a+.25*phase);
          const [c,,u,v]=repere(tv),rr=rad(tv)*f*(1+.012*Math.sin(2*a+phase+tv*4)+.007*Math.cos(3*a+phase2-tv*6));
          return add(c,add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a))));};
        // Des bandes de revenu irrégulières et resserrées près de la sortie.
        const profil=loin?[
          [0,1,'chrome'],[.25,1,'chrome'],[.52,1,'chrome'],[.71,1,'paille',.012],
          [.83,1,'violet',.011],[.94,1,'bleu',.008],[.994,1,'levre'],[1,.925,'interieur'],
          [.987,.85,'suie'],[.8,.85,'suie'],[.42,.85,'suie'],[.005,.85,'suie'],[0,.925,'chrome']
        ]:[
          [0,1,'chrome'],[.035,1,'chrome'],[.13,1,'chrome'],[.25,1,'chrome'],[.36,1,'chrome'],
          [.48,1,'chrome'],[.59,1,'chrome'],[.66,1,'transition',.021],[.705,1,'paille',.020],[.76,1,'violet',.017],
          [.80,1,'indigo',.015],[.85,1,'bleu',.011],[.91,1,'bleu',.009],[.967,1,'bleu',.005],[.994,1,'levre'],
          [1,.975,'levre'],[1.001,.912,'interieur'],[.995,.855,'interieur'],[.968,.85,'suie'],
          [.89,.85,'suie'],[.67,.85,'suie'],[.42,.85,'suie'],[.19,.85,'suie'],[.006,.85,'suie'],
          [0,.88,'chrome'],[-.001,.955,'chrome']
        ];
        anneaux(profil,loin?10:28,point,piece);
        // Cordon TIG : la crête oscille en axe ET en hauteur, sans rangée
        // d'écailles identiques. La bande de serrage est un anneau chanfreiné.
        if(!loin)for(const t0 of [i?.31:.265,i?.72:.69]){
          const p=[[t0-.009,.985,'soudure'],[t0-.006,1.038,'soudure'],[t0,1.071,'soudure'],
            [t0+.006,1.035,'soudure'],[t0+.009,.985,'soudure']];
          anneaux(p,24,(r,a)=>{const wave=.0024*(Math.sin(7*a+phase+t0*9)+.43*Math.sin(13*a+phase2));
            const f=r[1]+(r[1]>1?.018*(Math.sin(9*a+phase2)+.5*Math.cos(17*a+phase)):0);
            return point([r[0]+wave,f],a);},piece);
        }
        const t=i?.455:.415;
        const collier=loin?[[t-.019,.985,'collier'],[t-.019,1.095,'collier'],[t+.019,1.095,'collier'],[t+.019,.985,'collier']]:
          [[t-.020,.985,'collier'],[t-.020,1.065,'collier'],[t-.015,1.103,'collier'],
            [t+.015,1.103,'collier'],[t+.020,1.065,'collier'],[t+.020,.985,'collier']];
        anneaux(collier,loin?8:20,point,piece);
        const [c,w,u,v]=repere(t),angle=i?-.48:-.82,axe=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle))),
          side=cross(axe,w),base=add(c,mul(axe,rad(t)*1.07));
        vis(piece('fixation'),base,axe,w,side,loin?.007:.0078,.007);
        if(!loin)vis(piece('fixation'),add(base,mul(axe,-.003)),axe,w,side,.0105,.004);
      }
      // Calage du point le plus bas sur y=0 sans modifier la fibre ni le LOD.
      let min=Infinity;const vus=new Set();for(const p of pieces)for(const tri of p.tri)for(let j=0;j<3;j++){
        const v=tri[j];if(!vus.has(v)){vus.add(v);min=Math.min(min,v[1]);}}
      for(const v of vus)v[1]-=min;
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
