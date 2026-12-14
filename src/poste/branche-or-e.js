(function(B){'use strict';B.poste=B.poste||{};
  // Branche locale en mètres, x vers l'avant ; bois et limbes réellement fermés.
  const NOM='branche-or-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function rng(g){
    let s=typeof g==='number'&&Number.isFinite(g)?g>>>0:2166136261;
    if(typeof g==='string')for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Lissage indépendant par surface : pas de normale moyenne entre les deux
  // faces d'une feuille mince, ni entre un bouchon et l'écorce longitudinale.
  function surface(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    for(const [a,b,c] of f){const v=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));for(const i of [a,b,c])n[i]=add(n[i],v);}
    for(const [a,b,c] of f){
      const v=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      const lisse=i=>{const q=unit(n[i]),d=dot(q,v);return d>.08?q:unit(add(q,mul(v,.12-d)));};
      piece.tri.push([p[a],p[b],p[c],lisse(a),lisse(b),lisse(c)]);
    }
  }
  function tube(piece,pts,rs,k,phase){
    const p=[],f=[];
    for(let i=0;i<pts.length;i++){
      const w=unit(sub(pts[Math.min(i+1,pts.length-1)],pts[Math.max(i-1,0)]));
      const u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
      for(let j=0;j<k;j++){const a=j*TAU/k+phase+.12*i,r=rs[i]*(1+.12*Math.sin(3*a+i*.8));p.push(add(pts[i],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));}
    }
    for(let i=0;i<pts.length-1;i++)for(let j=0;j<k;j++){
      const a=i*k+j,b=i*k+(j+1)%k;f.push([a,b,a+k],[b,b+k,a+k]);
    }
    surface(piece,p,f);
    for(const end of [0,pts.length-1]){
      const q=p.slice(end*k,end*k+k).concat([pts[end]]),cap=[];
      for(let j=0;j<k;j++)cap.push(end?[k,j,(j+1)%k]:[k,(j+1)%k,j]);
      surface(piece,q,cap);
    }
  }
  function pointe(piece,a,b,r,phase){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u),p=[b];
    for(let j=0;j<3;j++){const t=phase+j*TAU/3;p.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}
    surface(piece,p,[[1,2,0],[2,3,0],[3,1,0]]);surface(piece,p,[[1,3,2]]);
  }
  const PALETTES={
    automne:[[.150,.096,.016],[.34,.19,.025],[.62,.36,.06],[.045,.060,.012]],
    printemps:[[.14,.20,.034],[.24,.32,.055],[.36,.40,.080],[.075,.115,.019]],
    ete:[[.045,.085,.014],[.080,.15,.023],[.14,.22,.038],[.022,.031,.007]],
    hiver:[[.10,.052,.022],[.13,.068,.025],[.17,.085,.029],[.067,.044,.017]]
  };
  // Cinq pointes principales, quatre sinus profonds et deux épaules latérales.
  const contour=[[0,0],[.46,.24],[.28,.35],[.53,.52],[.66,.69],[.24,.56],[0,1.08],[-.24,.56],[-.66,.69],[-.53,.52],[-.28,.35],[-.46,.24]];
  function feuille(piece,base,dir,len,roll,r,loin){
    const d=unit(dir),lat=unit(cross(d,[0,1,0])),up=cross(lat,d);
    const u=add(mul(lat,Math.cos(roll)),mul(up,Math.sin(roll))),n=cross(u,d);
    const p=[],f=[],asym=.14*(r()-.5),curl=.13+.12*r();
    for(let j=0;j<contour.length;j++){
      if(loin&&(j===3||j===9))continue;
      const [x,y]=contour[j], k=j===0||j===6?1:.88+.24*r();
      const xx=x*(1+(x>0?asym:-asym))*k, yy=.40+(y-.40)*k;
      const z=-(curl*yy*yy+.10*Math.abs(xx))+.055*Math.sin(2.4*yy+xx*3);
      p.push(add(base,add(mul(u,xx*len),add(mul(d,yy*len),mul(n,z*len)))));
    }
    const k=p.length,co=add(base,add(mul(d,.40*len),mul(n,.034*len)));
    // La tranche est un bord commun ; deux éventails bombés très minces.
    const top=p.concat([add(co,mul(n,.003*len))]),bot=p.concat([add(co,mul(n,-.003*len))]);
    for(let i=0;i<k;i++)f.push([k,i,(i+1)%k]);
    surface(piece,top,f);surface(piece,bot,f.map(([a,b,c])=>[a,c,b]));
  }
  B.poste[NOM]={placement:{recul:[1.2,3.8],pas:4.7,souplesse:.52,rayon:1.55,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const saison=Object.hasOwn(PALETTES,o.saison)?o.saison:'automne',r=rng(o.graine);
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],table=new Map();
      const piece=(nom,mat,couleur)=>{if(!table.has(nom)){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};table.set(nom,p);pieces.push(p);}return table.get(nom);};
      const bois=piece('bois',26,[.050,.036,.026]),ram=piece('rameaux',26,[.070,.044,.025]);
      const pts=[[0,.046,0],[.28,.19,.075],[.66,.35,-.025],[.97,.45,-.08],[1.43,.49,.11],[1.86,.46,.05],[2.17,.48,.13],[2.49,.41,.035]];
      for(let i=1;i<pts.length;i++){pts[i][1]+=.035*(r()-.5);pts[i][2]+=.08*(r()-.5)+vent*.04*i/7;}
      const rs=[.046,.048,.036,.034,.025,.023,.012,.0025];
      const select=loin?[0,2,4,6,7]:[0,1,2,3,4,5,6,7];
      tube(bois,select.map(i=>pts[i]),select.map(i=>rs[i]),loin?4:6,.32);
      // Sept bouquets décalés, une grande trouée vers le milieu ; pas de grille.
      const groupes=[[1,.36,-1,5],[1,.85,1,7],[2,.72,-1,6],[4,.52,1,8],[4,.95,-1,7],[5,.65,1,6],[6,.58,-1,6]];
      for(let g=0;g<groupes.length;g++){
        const [i,t,signe,nb]=groupes[g];
        let a=mix(pts[i],pts[i+1],t);
        if(loin){const k=select.findIndex(v=>v>i),l=select[k-1],h=select[k];a=mix(pts[l],pts[h],(i+t-l)/(h-l));}
        const b=add(a,[(g===1||g===5?-.03:.10)+.17*r(),.015+.11*r(),signe*(.12+.14*r())]);
        const c=add(b,[.09+.18*r(),-.06-.09*r(),signe*(.11+.15*r())+vent*.035]);
        if(loin)pointe(ram,a,c,.010*(1-g*.065),g*.7);else tube(ram,[a,b,c],[.012*(1-g*.065),.007,.0016],3,g*.7);
        for(let j=0;j<nb;j++){
          const q=.16+.84*(j+.55)/nb,ancre=loin?mix(a,c,q):q<.48?mix(a,b,q/.48):mix(b,c,(q-.48)/.52);
          const az=Math.atan2(c[2]-a[2],c[0]-a[0])+(j%2?1:-1)*(.72+.75*r())+.35*(r()-.5);
          const dir=[Math.cos(az),-.35-.65*r(),Math.sin(az)];
          const pet=.029+.045*r(),base=add(ancre,mul(unit(dir),pet));
          const len=(.110+.092*r())*(saison==='printemps'?.76:1),roll=1.90*(r()-.5)+vent*.22;
          const teinte=r()<.12?3:(g+j)%3,rf=rng(Math.floor(r()*4294967296));
          const garder=loin?(j===nb-1||((g===1||g===3)&&j===2)):true;
          if(saison==='hiver'||!garder)continue;
          if(!loin)pointe(ram,ancre,base,.0014,j*.7);
          feuille(piece('limbe-'+teinte,27,PALETTES[saison][teinte]),loin?ancre:base,dir,len*(loin?1.18:1),roll,rf,loin);
        }
        if(!loin&&saison==='printemps'&&g%2===0){
          pointe(piece('fleurs',27,[.24,.26,.055]),c,add(c,[.010,-.019,.008]),.005,g);
        }else if(!loin&&saison==='hiver'){
          pointe(piece('bourgeons',26,[.10,.045,.025]),c,add(c,[.020,-.006,.008]),.004,g);
        }else if(!loin&&(saison==='ete'||saison==='automne')&&(g===2||g===5)){
          const fruit=piece('samares',27,saison==='ete'?[.22,.26,.047]:[.22,.105,.026]);
          for(const s of [-1,1])pointe(fruit,c,add(c,[.019,-.027,s*.016]),.004,g+s);
        }
      }
      // Origine au sol, sans déformation des normales ; longueur projetée 2,6 m.
      let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];const vus=new Set();
      for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){const v=t[i];if(vus.has(v))continue;vus.add(v);for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}
      const echelle=2.6/(max[0]-min[0]);
      for(const v of vus){v[0]=(v[0]-min[0])*echelle;v[1]=(v[1]-min[1])*echelle;v[2]*=echelle;}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
