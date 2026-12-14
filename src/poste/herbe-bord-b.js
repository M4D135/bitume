(function(B){'use strict';B.poste=B.poste||{};
  const NOM='herbe-bord-b', TAU=2*Math.PI;
  const palettes={
    printemps:[ [.030,.065,.014],[.047,.096,.018],[.071,.127,.025],[.069,.113,.020],[.105,.153,.030],[.135,.174,.039],[.115,.151,.031],[.175,.181,.044],[.222,.199,.065] ],
    ete:[ [.026,.047,.009],[.042,.070,.013],[.057,.087,.018],[.072,.088,.015],[.104,.115,.023],[.138,.137,.032],[.174,.143,.044],[.246,.200,.071],[.310,.254,.103] ],
    automne:[ [.022,.031,.007],[.035,.051,.011],[.051,.066,.016],[.063,.078,.016],[.092,.101,.024],[.137,.128,.034],[.168,.111,.023],[.248,.180,.054],[.340,.246,.093] ],
    hiver:[ [.026,.035,.012],[.035,.043,.015],[.051,.058,.021],[.066,.062,.025],[.092,.082,.038],[.129,.108,.051],[.168,.136,.073],[.230,.190,.114],[.305,.263,.167] ]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const limite=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 369;
  }
  function tirage(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque brin est une lame fermée, à section triangulaire très aplatie.
  // La nervure n'est pas une texture : elle suit la torsion de la lame.
  function lame(pieces, points, ts, t2, ton){
    const anneaux=ts.length;
    const faces=[];
    function face(a,b,c,zone,cote){faces.push({ids:[a,b,c],zone,cote,n:unit(cross(sub(points[b],points[a]),sub(points[c],points[a])))});}
    face(0,2,1,0,3);
    for(let i=0;i<anneaux-1;i++)for(let j=0;j<3;j++){
      const a=i*3+j,b=i*3+(j+1)%3,c=b+3,d=a+3,zone=i===0?0:ts[i]<t2?1:2;
      face(a,b,c,zone,j);face(a,c,d,zone,j);
    }
    for(let j=0;j<3;j++)face((anneaux-1)*3+j,(anneaux-1)*3+(j+1)%3,anneaux*3,2,j);
    // Normales par face de lame : continuité longitudinale, arêtes fines
    // conservées au bord et à la nervure. Pas de lissage entre brins.
    const sums=new Map();
    for(const f of faces)for(const id of f.ids){const k=id*4+f.cote;sums.set(k,add(sums.get(k)||[0,0,0],f.n));}
    for(const f of faces){
      const normales=f.ids.map(id=>{const n=unit(sums.get(id*4+f.cote));return dot(n,f.n)>1e-6?n:f.n;});
      pieces[f.zone*3+ton].tri.push([...f.ids.map(id=>points[id]),...normales]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[.08,.75],pas:.31,souplesse:.86,rayon:.34,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const palette=Object.prototype.hasOwnProperty.call(palettes,o.saison)?palettes[o.saison]:palettes.automne;
      const pieces=palette.map((couleur,i)=>({nom:'poste-'+NOM+'-'+['pied','transition','paille'][Math.floor(i/3)]+'-'+i%3,tri:[],mat:27,couleur:couleur.slice(),groupe:NOM}));
      let wx=.35,wz=.08;
      if(Number.isFinite(o.vent)){wx=limite(o.vent,-1,1);wz=0;}
      else if(Array.isArray(o.vent)&&o.vent.length>=2){wx=Number.isFinite(o.vent[0])?limite(o.vent[0],-1,1):0;const z=o.vent.length>=3?o.vent[2]:o.vent[1];wz=Number.isFinite(z)?limite(z,-1,1):0;}
      const r=tirage(s^0x8ddda5b3), phase=r()*TAU;
      // Sept petits pieds irréguliers : les espaces entre eux restent ouverts.
      const centres=[[0,0,17],[-.037,.022,14],[.034,-.012,19],[-.058,-.025,9],[.014,.042,12],[.063,.028,8],[-.008,-.052,11]];
      let indice=0;
      for(const [cx,cz,n] of centres){
        const x0=cx*Math.cos(phase)-cz*Math.sin(phase),z0=cx*Math.sin(phase)+cz*Math.cos(phase);
        for(let j=0;j<n;j++,indice++){
          const g=tirage(s^Math.imul(indice+1,0x9e3779b1)), a=g()*TAU, rr=.016*Math.sqrt(g());
          const x=.82*x0+rr*Math.cos(a),z=.84*z0+rr*Math.sin(a);
          const radial=Math.atan2(z,x), az=radial+(g()-.5)*3.2;
          const periph=limite(Math.hypot(x,z)/.09,0,1), vieux=g();
          const hauteur=g();
          const H=indice===0?.300:hauteur<.27?.058+.09*hauteur/.27:.13+.153*Math.pow((hauteur-.27)/.73,.75)*(1-.18*periph);
          const theta=1.13+.84*g()+.15*periph;
          const amplitude=.022+.13*Math.pow(g(),.75)*(.58+.62*periph)*(H<.14?1.12:.9);
          const dx=Math.cos(az)*amplitude,dz=Math.sin(az)*amplitude;
          const torsion=(g()-.5)*.32, orientation=az+(g()-.5)*1.5;
          const w=.0011+.00215*Math.pow(g(),1.05);
          const t1=.24+.16*g(),t2=.47+.22*g()+.06*vieux;
          const ton=vieux<.28?0:vieux<.72?1:2;
          // LOD stable : 30 brins pris parmi les 90, avec les mêmes racines.
          if(loin&&Math.floor(indice*30/90)===Math.floor((indice-1)*30/90))continue;
          const h=H/Math.sin(Math.min(theta,Math.PI/2));
          function centre(t){return [x+dx*Math.pow(t,1.35)+wx*.065*t*t,h*Math.sin(theta*t),z+dz*Math.pow(t,1.35)+wz*.065*t*t];}
          const supple=Math.floor((indice+1)*36/90)>Math.floor(indice*36/90);
          const points=[], ts=loin?[0,t2]:supple?[0,t1,(t1+t2)*.5,t2,.84]:[0,t1,t2,.84];
          for(const t of ts){
            const c=centre(t), tang=t===0?[0,1,0]:unit(sub(centre(Math.min(1,t+.002)),centre(t-.002)));
            const angle=orientation+torsion*t;
            const u0=[-Math.sin(angle),0,Math.cos(angle)],u=unit(sub(u0,mul(tang,dot(u0,tang)))),v=cross(tang,u);
            const largeur=w*(1-.68*t)*(loin?1.25:1), relief=largeur*(.23+.05*Math.sin(t*3+orientation));
            points.push(add(c,mul(u,largeur)),add(c,mul(v,relief)),add(c,mul(u,-largeur)));
          }
          points.push(centre(1));lame(pieces,points,ts,t2,ton);
        }
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
