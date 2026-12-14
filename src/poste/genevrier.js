(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s),
    dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t)), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 36;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(a,b,phase=0){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    return [add(mul(u,Math.cos(phase)),mul(v,Math.sin(phase))),add(mul(v,Math.cos(phase)),mul(u,-Math.sin(phase)))];}
  const palettes={printemps:[[.049,.086,.057],[.081,.128,.088],[.124,.174,.127],[.175,.218,.173]],ete:[[.038,.073,.052],[.066,.108,.083],[.101,.145,.116],[.151,.189,.161]],automne:[[.048,.084,.063],[.080,.125,.095],[.120,.158,.131],[.177,.210,.184]],hiver:[[.046,.066,.054],[.077,.098,.084],[.114,.137,.121],[.158,.176,.164]]};
  B.poste['genevrier']={
    placement:{recul:[1.4,6],pas:3.6,souplesse:.23,rayon:1.75,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      // Sans variante explicite, le semis alterne les deux ports sans tirage global.
      const etale=o.variante==='etale'||o.variante==='étalé'||o.variante===1?true:o.variante==='colonne'||o.variante===0?false:!!(s&1);
      const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[], registre=Object.create(null);
      const tirage=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      function piece(n,mat,couleur){if(!registre[n]){registre[n]={nom:'poste-genevrier-'+n,tri:[],mat,couleur:couleur.slice(),groupe:'genevrier'};pieces.push(registre[n]);}return registre[n];}
      const bois=piece('tronc',26,[.083,.059,.041]), rameau=piece('rameaux',26,[.125,.091,.063]);
      const feu=i=>piece('aiguilles-'+i,27,palettes[saison][i]);
      const baie=i=>i===2?piece('baies-pruine',27,[.079,.115,.163]):i===3?piece('cones-pollen',27,[.158,.136,.065]):piece(i?'baies-mures':'baies-vertes',27,i?[.025,.039,.073]:saison==='printemps'?[.093,.138,.059]:[.061,.099,.071]);
      function mesh(p,pts,faces){
        pts=pts.map(([x,y,z])=>[x+vent*.075*(y/2.5)**2,y,z+vent*.023*(y/2.5)**2]);
        const centre=mul(pts.reduce(add,[0,0,0]),1/pts.length), normals=pts.map(()=>[0,0,0]);
        const fs=faces.map(f=>{let [i,j,k]=f,n=cross(sub(pts[j],pts[i]),sub(pts[k],pts[i]));
          if(dot(n,sub(pts[i],centre))<0){[j,k]=[k,j];n=mul(n,-1);}n=unit(n);const ids=[i,j,k];
          for(let t=0;t<3;t++){const a=ids[t],u=sub(pts[ids[(t+1)%3]],pts[a]),v=sub(pts[ids[(t+2)%3]],pts[a]);normals[a]=add(normals[a],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
          return [ids,n];});
        const ns=normals.map(unit);
        for(const [ids,n] of fs)p.tri.push([...ids.map(i=>pts[i]),...ids.map(i=>dot(ns[i],n)>1e-8?ns[i]:n)]);
      }
      // Petits volumes fermés : fuseau de brindille garni d'aiguilles,
      // avec une pointe décentrée et un profil aplati plutôt qu'une boule.
      function fuseau(p,a,b,largeur,epaisseur,n,phase=0,t=.48){const [u,v]=frame(a,b,phase), c=mix(a,b,t), pts=[a,b], f=[];
        for(let i=0;i<n;i++){const q=i*TAU/n;pts.push(add(c,add(mul(u,largeur*Math.cos(q)),mul(v,epaisseur*Math.sin(q)))));}
        for(let i=0;i<n;i++){const j=2+i,k=2+(i+1)%n;f.push([0,j,k],[1,k,j]);}mesh(p,pts,f);}
      function cone(p,a,b,r,n,phase=0){const [u,v]=frame(a,b,phase),pts=[b],f=[];
        for(let i=0;i<n;i++){const q=i*TAU/n;pts.push(add(a,add(mul(u,r*Math.cos(q)),mul(v,r*Math.sin(q)))));}
        for(let i=0;i<n;i++)f.push([0,1+i,1+(i+1)%n]);for(let i=2;i<n;i++)f.push([1,i,i+1]);mesh(p,pts,f);}
      function souche(p,a,b,r,rb,n){const pts=[],f=[];for(let k=0;k<2;k++)for(let i=0;i<n;i++){const q=i*TAU/n;pts.push(add(k?b:a,[(k?rb:r)*Math.cos(q),0,(k?rb:r)*Math.sin(q)]));}
        for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n],[i,j+n,i+n]);}for(let i=1;i<n-1;i++)f.push([0,i+1,i],[n,n+i,n+i+1]);mesh(p,pts,f);}
      const r0=tirage(1,0), az=r0()*TAU, direction=a=>[Math.cos(a),0,Math.sin(a)];
      const base=[0,0,0], collet=[0,.24,0];
      souche(bois,base,collet,.067,.049,loin?3:6);
      const tetes=[];
      for(let j=0;j<3;j++){
        const d=direction(az+j*TAU/3+.16*(r0()-.5)), a=add(collet,mul(d,.025)), h=j===0?2.36:etale?1.38+.37*r0():1.75+.3*r0();
        const m=add([0,h*.48,0],mul(d,etale?(j===0?.12:.37):.08+.07*r0()));
        const b=add([0,h,0],mul(d,etale?(j===0?.12:.69):.05+.075*r0()));
        // Deux fûts effilés se recouvrent légèrement au raccord.
        souche(bois,a,m,.037-j*.006,.023-j*.004,loin?3:5);
        cone(bois,m,b,.026-j*.004,loin?3:5,az);tetes.push({a,m,b});
      }
      function surTronc(h,stem=tetes[0]){if(h<stem.a[1])return [0,h,0];if(h<stem.m[1])return mix(stem.a,stem.m,(h-stem.a[1])/(stem.m[1]-stem.a[1]));return mix(stem.m,stem.b,clamp((h-stem.m[1])/(stem.b[1]-stem.m[1]),0,1));}
      for(let i=0;i<26;i++){
        // Les ancrages de 18 branches sont identiques aux deux niveaux.
        if(loin&&i%3===2&&i!==25)continue;
        const r=tirage(2,i), t=(i+.45)/26, a=az+i*2.39996323+.35*(r()-.5), d=direction(a), lat=direction(a+Math.PI/2);
        let depart,bout;
        if(etale){
          const haut=i>=19, stem=tetes[i%3];
          const y=haut?1.16+(i-19)*.165:.10+1.22*t;
          depart=haut?mix(stem.m,stem.b,.25+.56*r()):surTronc(y,i%4===0?tetes[1]:tetes[0]);
          const rayon=haut?.25+.28*r():.55+.87*r();
          bout=add([0,haut?Math.min(2.31,y+.24*r()):y+.13+.28*r(),0],mul(d,rayon));
        }else{
          const y=.11+2.03*t, rayon=(.35+.20*Math.pow(Math.sin(Math.PI*t),.50))*(1-.53*Math.max(0,(t-.73)/.27))*(.83+.24*r());
          depart=surTronc(y);
          bout=add([0,y+.13+.11*r(),0],mul(d,rayon));
        }
        const milieu=add(mix(depart,bout,.56),[0,-.045,0]);
        if(loin){if(i%4===0)cone(rameau,depart,bout,.012,3,a);}
        else{cone(rameau,depart,milieu,.014,4,a);cone(rameau,milieu,bout,.009,4,a);}
        const nb=loin?3:6;
        for(let j=0;j<nb;j++){
          const q=loin?j*2:j, rr=tirage(3,i*6+q), k=loin?.08+q*.19:.06+q*.17, rac=k<.56?mix(depart,milieu,k/.56):mix(milieu,bout,(k-.56)/.44);
          // Rameaux opposés puis extrémité libre, tous vers l'extérieur.
          const cote=((loin?j:q)%2?1:-1)*(.085+.12*rr()), radial=(loin?.22:.11)+.10*rr(), dy=(loin?.32:.16)+.16*rr();
          const fin=add(rac,add(mul(d,radial),add(mul(lat,cote),[0,dy,0])));
          fin[1]=Math.min(fin[1],loin?2.36:2.43);
          const teinte=(i+q+Math.floor(rr()*3))%3;
          if(loin)fuseau(feu(teinte),rac,fin,.19,.15,3,rr()*TAU,.32);
          else{
            // Un rameau feuillé et quatre aiguilles groupées, décalées en hélice.
            // Aucun grand losange de feuillage dans le niveau rapproché.
            cone(feu(teinte),rac,fin,.048+.012*rr(),3,rr()*TAU);
            for(let k=0;k<4;k++){
              const ph=a+k*2.39996323+.65*rr(), orig=mix(rac,fin,.08+.14*k), ext=direction(ph);
              const pointe=add(orig,add(mul(d,.045+.055*rr()),add(mul(ext,.08+.085*rr()),[0,.12+.12*rr(),0])));
              pointe[1]=Math.min(2.5,pointe[1]);
              cone(feu(k===1?3:(teinte+k)%3),orig,pointe,.018+.017*rr(),3,ph);
            }
          }
        }

        // Galbules bleu ardoise, à pruine, avec quelques fruits encore verts.
        if(loin?i%5===0:i%3===0){const n=loin?1:3;for(let j=0;j<n;j++){
          const rr=tirage(4,i*3+j), p=add(mix(milieu,bout,.84+.12*rr()),add(mul(d,.055),add(mul(lat,(rr()-.5)*.06),[0,.10+.035*rr(),0]))), rad=loin?.018:.0085+.0045*rr();
          const mature=saison==='printemps'?rr()>.68:saison==='ete'?rr()>.40:rr()>.17;
          const type=saison==='printemps'&&j===0&&!loin?3:mature?(j%2?2:1):0;
          fuseau(baie(type),add(p,[0,-rad,0]),add(p,[0,rad,0]),rad*(type===3?.65:1),rad,loin?4:6,rr()*TAU,.5);
        }}
      }
      // Bourgeon terminal indépendant, maintient la cote et la continuité du sommet.
      const sommet=tetes[0].b, apex=[sommet[0]+.018,2.5,sommet[2]-.01];
      fuseau(feu(2),mix(tetes[0].m,sommet,.87),apex,loin?.12:.045,loin?.085:.025,4,az,.53);
      if(loin)for(let i=0;i<3;i++){const a=mix(tetes[0].m,sommet,.57+i*.1), b=add(a,add(mul(direction(az+i*TAU/3),.15),[0,.39,0]));b[1]=Math.min(2.46,b[1]);fuseau(feu(i),a,b,.13,.105,3,az+i,.4);}
      if(!loin)for(let i=0;i<8;i++){const rr=tirage(5,i), d=direction(az+i*2.39996323), a=mix(tetes[0].m,sommet,.50+i*.055), b=add(a,add(mul(d,.12+.07*rr()),[0,.25+.07*rr(),0]));b[1]=Math.min(2.49,b[1]);fuseau(feu(i%3),a,b,.055,.028,3,i,.42);for(let j=0;j<3;j++){const c=mix(a,b,.2+j*.2), e=add(c,add(mul(direction(i+j*2.1),.065+.04*rr()),[0,.12,0]));e[1]=Math.min(e[1],2.5);cone(feu(1+j),c,e,.014,3,i+j);}}
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
