(function(B){'use strict';B.poste=B.poste||{};
  const NOM='arbre-penche-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return h>1e-12?mul(a,1/h):[0,1,0];};
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 545;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palette={
    printemps:[[.065,.105,.018],[.126,.196,.035],[.228,.300,.060],[.042,.065,.014],[.31,.23,.065]],
    ete:[[.040,.071,.011],[.090,.145,.018],[.172,.235,.034],[.022,.031,.007],[.135,.098,.021]],
    automne:[[.150,.096,.016],[.36,.205,.030],[.62,.36,.06],[.022,.031,.007],[.224,.108,.028]],
    hiver:[[.105,.064,.022],[.178,.093,.027],[.24,.13,.04],[.022,.031,.007],[.13,.061,.018]]};
  // Triangles indexés, normales moyennées par angle, discontinuité seulement aux plis aigus.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]), fn=[];
    for(const t of f){const face=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));fn.push(face);
      for(let j=0;j<3;j++){const a=t[j],u=sub(p[t[(j+1)%3]],p[a]),v=sub(p[t[(j+2)%3]],p[a]);
        n[a]=add(n[a],mul(face,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=n.map(unit);
    f.forEach((t,i)=>{const a=fn[i];piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(smooth[j],a)>.015?smooth[j]:unit(add(smooth[j],mul(a,1.05))))]);});
  }
  function frame(w){const u=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0]));return [u,cross(w,u)];}
  // Fût continu à anneaux irréguliers : les crêtes longitudinales tournent légèrement.
  function tube(piece,path,rad,sides,phase,relief=.08,sol=false){
    const p=[],f=[],len=path.length;
    let last;
    for(let i=0;i<len;i++){
      const w=sol&&i===0?[0,1,0]:unit(sub(path[Math.min(i+1,len-1)],path[Math.max(0,i-1)]));
      const u=last?unit(sub(last,mul(w,dot(last,w)))):frame(w)[0], v=cross(w,u);last=u;
      for(let j=0;j<sides;j++){
        const a=j*TAU/sides+phase;
        const r=rad[i]*(1+relief*(.70*Math.cos(5*a+.28*i)+.30*Math.sin(3*a-.45*i)));
        p.push(add(path[i],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));
      }
    }
    for(let i=0;i<len-1;i++)for(let j=0;j<sides;j++){
      const a=i*sides+j,b=i*sides+(j+1)%sides,c=a+sides,d=b+sides;
      f.push([a,b,c],[b,d,c]);
    }
    const lo=p.push(path[0])-1,hi=p.push(path[len-1])-1,k=(len-1)*sides;
    for(let j=0;j<sides;j++){const q=(j+1)%sides;f.push([lo,q,j],[hi,k+j,k+q]);}
    mesh(piece,p,f);
  }
  // Feuille fermée à nervure bombée, bords courbes, pli et asymétrie ; pas de billboard.
  function leaf(piece,base,dir,w,thick,length,roll,r,detail){
    const axis=unit(dir), [u0,v0]=frame(axis);
    const u=add(mul(u0,Math.cos(roll)),mul(v0,Math.sin(roll))),v=cross(axis,u);
    const pt=(t,s,h)=>add(base,add(mul(axis,t*length),add(mul(u,s*w),mul(v,h*thick))));
    const p=[base,pt(.46,1,.05),pt(1,.13*(r()-.5),-.7),pt(.56,-.88,-.15),pt(.51,0,1),pt(.51,0,-.55)];
    if(detail){
      // Contour denté à l'épaule, deux flancs irréguliers et une pointe recourbée.
      p.splice(1,1,pt(.24,.56,-.14),pt(.52,1,.05));p.splice(4,1,pt(.73,-.60,-.48),pt(.43,-.91,-.12));
      // Six sommets de bord, deux sommets de nervure.
      const f=[];for(let i=0;i<6;i++){const j=(i+1)%6;f.push([6,j,i],[7,i,j]);}mesh(piece,p,f);
    }else{
      const f=[];for(let i=0;i<4;i++){const j=(i+1)%4;f.push([4,j,i],[5,i,j]);}mesh(piece,p,f);
    }
  }
  // Le proxy lointain est un petit fuseau volumique, orienté comme les feuilles du bouquet.
  function wedge(piece,base,dir,length,w,roll){
    const a=unit(dir),[u0,v0]=frame(a),u=add(mul(u0,Math.cos(roll)),mul(v0,Math.sin(roll))),v=cross(a,u);
    const mid=add(base,mul(a,length*.45)),tip=add(base,mul(a,length));
    mesh(piece,[base,tip,add(mid,mul(u,w)),add(mid,add(mul(u,-w*.7),mul(v,w*.46)))],[[0,2,1],[0,1,3],[0,3,2],[1,2,3]]);
  }
  // X suit la route ; -Z surplombe la chaussée depuis l'accotement droit.
  const axes=[[0,0,0],[.03,1.3,-.12],[.12,2.7,-.42],[.22,4.2,-.94],[.17,5.6,-1.57],[-.04,7,-2.36],[-.26,8.35,-3.18],[-.37,9.65,-3.72],[-.24,10.75,-4.05],[-.12,11.71,-4.22]];
  // Départs étagés, branches inégales, deux longues branches en surplomb bas.
  const bras=[
    [3,.146,[.65,5.25,-2.45],[1.05,5.67,-4.16],[1.22,5.24,-5.75]],
    [4,.134,[-.76,6.62,-3.06],[-1.60,6.71,-4.93],[-1.90,5.72,-6.24]],
    [5,.108,[1.15,7.76,-3.60],[2.43,8.06,-4.55],[3.25,7.37,-5.61]],
    [5,.101,[-1.40,8.05,-2.55],[-2.40,8.45,-2.05],[-3.13,8.35,-1.81]],
    [4,.097,[1.00,6.72,-1.15],[2.22,7.41,-.70],[2.62,7.52,.36]],
    [6,.086,[-1.51,9.12,-4.25],[-2.51,9.61,-5.05],[-2.78,9.42,-6.01]],
    [6,.081,[.93,9.30,-3.10],[2.25,9.97,-3.63],[2.82,9.42,-4.33]],
    [7,.066,[.65,10.51,-4.90],[1.30,10.94,-5.70],[1.65,10.43,-6.10]],
    [7,.062,[-1.15,10.43,-3.30],[-2.03,10.95,-2.60],[-2.43,10.48,-2.31]],
    [8,.046,[.65,11.31,-3.40],[1.05,11.56,-2.80],[1.20,11.45,-2.20]],
    [8,.042,[-.70,11.42,-4.70],[-1.25,11.60,-5.05],[-1.45,11.30,-5.50]],
    [6,.066,[.02,9.02,-1.85],[-.45,9.80,-.92],[-.89,9.50,-.40]]];
  B.poste[NOM]={placement:{recul:[1.1,2.5],pas:10.5,souplesse:.24,rayon:9.0,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine),lod=o.niveau===2?2:o.niveau===1?1:0;
      const saison=typeof o.saison==='string'&&Object.hasOwn(palette,o.saison)?o.saison:'automne';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],by=Object.create(null), r=rng(s^0x417bf321);
      const piece=(nom,mat,couleur)=>{if(!by[nom]){by[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(by[nom]);}return by[nom];};
      const tronc=piece('tronc',26,[.050,.036,.026]), branche=piece('charpente',26,[.063,.044,.029]);
      const feu=i=>piece('feuille-'+i,27,palette[saison][i]);
      const sx=.90+.18*r(),sz=.94+.12*r(),phase=r()*TAU;
      const world=p=>[p[0]*sx+.11*vent*(p[1]/12)**2,p[1],p[2]*sz+.15*vent*(p[1]/12)**2];
      const jitter=(p,amp)=>[p[0]+(r()-.5)*amp,p[1]+(r()-.5)*amp*.55,p[2]+(r()-.5)*amp];
      const trunk=axes.map((p,i)=>world(i===0||i===axes.length-1?p:jitter(p,.12)));
      const radius=[.36,.268,.239,.201,.166,.131,.098,.068,.04,.013];
      const ids=lod===2?[0,2,4,6,8,9]:lod===1?[0,1,3,5,7,9]:axes.map((_,i)=>i);
      if(lod===0){const p=[],rr=[];for(let i=0;i<9;i++){p.push(trunk[i],mix(trunk[i],trunk[i+1],.47));rr.push(radius[i],(radius[i]*.53+radius[i+1]*.47)*(1+.035*Math.sin(i*2.7)));}p.push(trunk[9]);rr.push(radius[9]);tube(tronc,p,rr,16,phase,.16,true);}
      else tube(tronc,ids.map(i=>trunk[i]),ids.map(i=>radius[i]),[16,8,5][lod],phase,.05,true);
      const plans=bras.map((b,i)=>({i,idx:b[0],rad:b[1],path:[trunk[b[0]],...b.slice(2).map(p=>world(jitter(p,.28)))]}));
      // Leader : une poignée de bouquets réels au sommet, pas de cône.
      plans.push({i:12,idx:8,rad:.035,path:[trunk[8],mix(trunk[8],trunk[9],.35),mix(trunk[8],trunk[9],.70),trunk[9]]});
      // Racines buttantes, pied évasé, cicatrice de branche et bois mis à nu.
      if(lod<2){const rac=piece('racines',26,[.042,.032,.022]);
        for(let i=0;i<(lod===0?7:4);i++){const a=phase+i*TAU/7, d=[Math.cos(a),0,Math.sin(a)],l=.48+.35*r();
          tube(rac,[[0,.20,0],add(mul(d,l*.54),[0,.13,0]),add(mul(d,l),[0,.04,0])],[.13,.092,.019],lod===0?6:4,a,.12);}}
      if(lod===0){const ride=piece('ecorce-fendue',26,[.028,.020,.014]), clair=piece('bois-use',26,[.115,.078,.043]);
        for(let i=0;i<10;i++){const a=phase+i*TAU/10,idx=1+i%3,t=.13+.63*r(),p=mix(trunk[idx-1],trunk[idx],t),rr=radius[idx-1]*(1-t)+radius[idx]*t;
          const d=[Math.cos(a),0,Math.sin(a)],base=add(p,mul(d,rr*.94));
          tube(ride,[base,add(base,[.012,.23,-.025]),add(base,[.008,.43,-.06])],[.015,.023,.005],4,a,.1);}
        const p=trunk[2],q=add(p,[-.31,.22,.11]),end=add(q,[-.13,.025,.02]);
        tube(branche,[p,q],[.087,.058],8,phase,.16);tube(clair,[q,end],[.051,.032],7,phase,.18);
      }
      const rameau=lod<2?piece('rameaux',26,[.079,.054,.032]):branche;
      // Les mêmes axes et points de départ persistent d'un LOD à l'autre.
      for(const plan of plans){const {i,path,rad,idx}=plan;
        // Le tronc simplifié doit rester raccordé au départ de la charpentière.
        const lower=ids.filter(k=>k<=idx).pop(),upper=ids.find(k=>k>=idx);
        const root=lower===upper?trunk[idx]:mix(trunk[lower],trunk[upper],(trunk[idx][1]-trunk[lower][1])/(trunk[upper][1]-trunk[lower][1]));
        if(i!==12){if(lod===2){if(i<8)tube(branche,[root,path[2],path[3]],[rad,rad*.48,.009],3,i,.02);else tube(branche,[root,path[3]],[rad,.009],3,i,.02);}
          else if(lod===0){const p=[root],r=[rad];for(let k=1;k<3;k++){
            p.push(mix(path[k-1],path[k],.78),mix(path[k],path[k+1],.22));
            const z=[rad,rad*.72,rad*.41,.009];r.push(z[k]*1.07,z[k]*.90);}
            p.push(path[3]);r.push(.009);tube(branche,p,r,6,i,.09);
          }else tube(branche,[root,...path.slice(1)],[rad,rad*.72,rad*.41,.009],4,i,.09);}
        // Rameaux décalés latéralement et pendants ; petits bouquets aux extrémités.
        const count=lod===2?3:5;
        for(let j=0;j<count;j++){
          const rank=lod===2?j*2:j, rand=rng(s^Math.imul(i+1,0x9e3779b1)^Math.imul(rank+1,0x85ebca6b)),t=.22+.184*rank,pos=t*3,k=Math.min(2,Math.floor(pos));
          const a=mix(path[k],path[k+1],pos-k), axis=unit(sub(path[k+1],path[k]));
          const side=unit(cross([0,1,0],axis)),sign=(rank+i)%2?1:-1;
          const extent=i>=9?.64+.32*rand():.91+.58*rand();
          const b=add(a,add(mul(side,sign*extent*.52),add(mul(axis,extent*.43),[0,.05+.59*rand(),0])));
          const c=add(b,add(mul(side,sign*extent*.44),add(mul(axis,extent*.23),[0,-.20-.46*rand(),0])));
          const clampY=p=>{p[1]=Math.min(11.9,Math.max(i<2?5.12:5.25,p[1]));return p;};clampY(b);clampY(c);
          if(lod===0)tube(rameau,[a,mix(a,b,.72),mix(b,c,.22),c],[.020,.014,.010,.0035],4,rand()*TAU,.04);
          else if(lod===1&&rank%2===0)tube(rameau,[a,b,c],[.021,.012,.0035],3,rand()*TAU,.04);
          else if(lod===1)wedge(rameau,a,sub(c,a),Math.hypot(...sub(c,a)),.014,i+rank);
          if(lod===0&&rank===2&&saison!=='hiver'){
            const fleur=saison==='printemps',fruit=piece(fleur?'chatons':'fructifications',27,fleur?[.235,.187,.052]:[.12,.075,.025]);
            wedge(fruit,b,[.13,-1,.12],fleur?.12:.065,fleur?.014:.022,i);
          }
          const num=lod===0?3:lod===1?2:1;
          for(let h=0;h<num;h++){
            const anchor=lod===0?mix(b,c,h*.48):h===0?mix(b,c,.22):c, dir=unit(add(mul(axis,.55),add(mul(side,sign*.64),[0,-.22,0])));
            if(lod===0&&h===1&&rank%2===0)wedge(rameau,anchor,dir,.26,.009,i+rank);
            const leaves=lod===0?6:lod===1?3:(rank===2?2:1);
            for(let l=0;l<leaves;l++){
              const lr=rng(s^Math.imul(i+1,0xc2b2ae35)^Math.imul(rank+1,0x27d4eb2f)^Math.imul(h*17+l+1,0x165667b1));
              const az=lr()*TAU, rr=.08+.27*lr(), [u,v]=frame(dir);
              const off=add(mul(u,Math.cos(az)*rr),mul(v,Math.sin(az)*rr));
              const d=unit(add(dir,add(mul(unit(off),.76),[0,-.11-.32*lr(),0])));
              const p=clampY(add(anchor,mul(off,.62))),roll=(lr()-.5)*2.65;
              const tint=lr(),type=tint<.22?0:tint<.57?1:tint<.82?2:tint<.9?3:4;
              const len=(.22+.16*lr())*[1,1.62,2.35][lod],w=len*(.35+.14*lr());
              const keep=lr();
              if(saison==='hiver'&&keep>.045)continue;
              const p2=add(p,mul(d,len)), margin=w+.07;
              p[1]+=Math.min(0,12.08-Math.max(p[1],p2[1])-margin);
              if(i<2)p[1]+=Math.max(0,4.96-Math.min(p[1],p[1]+d[1]*len)+margin);
              if(lod===2){
                // Bouquet lointain accroché à la branche, fuselé et non sphérique.
                const root2=i<8?mix(root,path[2],Math.min(1,t*1.5)):mix(root,path[3],t);
                const start=i===12?a:(rank===4?mix(path[2],path[3],.70):mix(root2,a,.35));
                const end=add(c,mul(d,.40+.20*l));end[1]=Math.min(11.62,Math.max(5.18,end[1]));const v=sub(end,start),long=Math.hypot(...v);
                wedge(feu(type),start,v,Math.min(2.0,long),.37+.20*lr(),roll);
              }else if(lod===1)wedge(feu(type),p,d,len,w,roll);
              else leaf(feu(type),p,d,w,len*.055,len,roll,lr,l===0&&h===0);
            }
          }
        }
      }
      return pieces.filter(p=>p.tri.length);
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
