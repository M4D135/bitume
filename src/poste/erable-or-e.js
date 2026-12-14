(function(B){'use strict';B.poste=B.poste||{};
  // Erable mature : fût continu, bifurcations lisibles, feuilles en bouquets.
  const NOM='erable-or-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(Math.abs(w[1])>.94?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  function face(p,a,b,c,na,nb,nc){const n=unit(cross(sub(b,a),sub(c,a)));
    // Au pli d'un collet très courbe, conserver le côté visible de la face.
    const ok=v=>dot(v,n)>1e-5?v:unit(add(v,mul(n,1.01-dot(v,n))));
    p.tri.push([a,b,c,ok(na),ok(nb),ok(nc)]);
  }
  function tube(p,pts,rs,n,phase,sol=false){
    const rings=[], normals=[]; let u0;
    for(let k=0;k<pts.length;k++){
      const a=pts[Math.max(0,k-1)], b=pts[Math.min(pts.length-1,k+1)];
      const w=sol&&k===0?[0,1,0]:unit(sub(b,a));
      const u=u0?unit(sub(u0,mul(w,dot(w,u0)))):frame(w)[0], v=cross(w,u);u0=u;
      const row=[], nr=[];
      const dr=(rs[Math.max(0,k-1)]-rs[Math.min(rs.length-1,k+1)])/Math.hypot(...sub(b,a));
      for(let j=0;j<n;j++){
        const th=phase+j*TAU/n, radial=add(mul(u,Math.cos(th)),mul(v,Math.sin(th)));
        const rib=1+.09*Math.sin(j*TAU*3/n+phase)+.045*Math.sin(j*TAU*5/n+2*phase);
        row.push(add(pts[k],mul(radial,rs[k]*rib)));nr.push(unit(add(radial,mul(w,dr))));
      }rings.push(row);normals.push(nr);
    }
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
      const l=(j+1)%n,a=rings[k],b=rings[k+1],na=normals[k],nb=normals[k+1];
      face(p,a[j],a[l],b[l],na[j],na[l],nb[l]);face(p,a[j],b[l],b[j],na[j],nb[l],nb[j]);
    }
    for(const k of [0,rings.length-1])for(let j=0;j<n;j++){
      const l=(j+1)%n,a=rings[k][j],b=rings[k][l];
      const q=k===0?b:a,t=k===0?a:b,nc=unit(cross(sub(q,pts[k]),sub(t,pts[k])));
      face(p,pts[k],q,t,nc,nc,nc);
    }
  }
  const LIMBE=[[0,-.62],[-.48,-.30],[-.25,-.04],[-.62,.26],[-.19,.30],[0,.84],[.19,.30],[.62,.26],[.25,-.04],[.48,-.30]];
  const SIMPLE=[[0,-.60],[-.57,.14],[-.20,.26],[0,.78],[.20,.26],[.57,.14]];
  const LOIN=[[0,-.60],[-.57,.02],[0,.78],[.57,.02]];
  // Mince volume nervuré : pas de carte alpha. Bord commun, deux faces.
  function feuille(p,c,dir,taille,angle,detail){
    const w=unit(dir), [u0,v0]=frame(w),u=add(mul(u0,Math.cos(angle)),mul(v0,Math.sin(angle))),v=cross(w,u);
    const forme=detail===2?LIMBE:detail===1?SIMPLE:LOIN;
    const points=forme.map(([x,y])=>add(c,mul(add(add(mul(u,x),mul(w,y)),mul(v,-.19*x*x-.10*y*y)),taille)));
    const top=add(c,mul(v,.065*taille)), bot=add(c,mul(v,.032*taille));
    // u x w = -v ; le contour est horaire dans (u,w), donc côté +v.
    const nt=v, nb=mul(v,-1);
    const ns=forme.map(([x,y])=>unit(add(v,add(mul(u,.38*x),mul(w,.20*y)))));
    for(let i=0;i<points.length;i++){const j=(i+1)%points.length;
      face(p,top,points[i],points[j],nt,ns[i],ns[j]);face(p,bot,points[j],points[i],nb,mul(ns[j],-1),mul(ns[i],-1));
    }
  }
  // Une petite pointe à quatre faces remplace un bouquet au dernier LOD.
  function bouquetLoin(p,c,dir,s,angle){const w=unit(dir),[u0,v0]=frame(w),u=add(mul(u0,Math.cos(angle)),mul(v0,Math.sin(angle))),v=cross(w,u);
    const a=add(c,mul(w,s*.65)),b=add(c,add(mul(w,-s*.35),mul(u,s*.48))),d=add(c,add(mul(w,-s*.35),mul(u,-s*.48))),e=add(c,mul(v,s*.28));
    const pts=[a,b,d,e],centre=mul(pts.reduce(add,[0,0,0]),.25);
    for(const ids of [[0,1,2],[0,3,1],[0,2,3],[1,3,2]]){let [x,y,z]=ids.map(i=>pts[i]);let n=unit(cross(sub(y,x),sub(z,x)));if(dot(n,sub(x,centre))<0){[y,z]=[z,y];n=mul(n,-1);}face(p,x,y,z,n,n,n);}
  }
  const palettes={automne:[[.62,.36,.06],[.35,.20,.027],[.15,.096,.016],[.045,.060,.012]],
    printemps:[[.19,.28,.045],[.10,.19,.024],[.072,.125,.018],[.19,.26,.055]],
    ete:[[.10,.18,.025],[.052,.105,.014],[.022,.031,.007],[.12,.16,.026]],
    hiver:[[.19,.10,.028],[.14,.074,.022],[.093,.052,.019],[.073,.043,.018]]};
  const placement={recul:[2.8,8.5],pas:7.6,souplesse:.37,rayon:6.0,raccord:0};
  function creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),r=rng(g),L=o.niveau===1?1:o.niveau===2?2:0;
    const saison=Object.hasOwn(palettes,o.saison)?o.saison:'automne', hiver=saison==='hiver';
    const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[], by=Object.create(null);
    const part=(n,mat,col)=>by[n]||(by[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:col.slice(),groupe:NOM},pieces.push(by[n]),by[n]);
    const wood=part('tronc',26,[.050,.036,.026]), branche=part('charpente',26,[.067,.048,.032]);
    const phi=r()*TAU, direction=[Math.cos(phi),0,Math.sin(phi)], autre=[-direction[2],0,direction[0]];
    const point=(y,x,z)=>add([0,y,0],add(mul(direction,x),mul(autre,z)));
    const skew=.86+.28*r();
    const trunk=[point(0,0,0),point(.38,.01,0),point(1.7,.015,0),point(3,.05,.01),point(4.8,.38*skew,-.17),point(7.0,.94*skew,-.38),point(9.4,1.18*skew,.10),point(11.6,.88*skew,.34),point(13.72,.64*skew,.25)];
    const radii=[.57,.36,.29,.255,.208,.155,.105,.057,.013];
    const ids=L===0?[0,1,2,3,4,5,6,7,8]:L===1?[0,1,3,5,6,8]:[0,3,5,8];
    tube(wood,ids.map(i=>trunk[i]),ids.map(i=>radii[i]),L===0?10:L===1?6:5,phi,true);
    if(L===0)for(let k=0;k<5;k++){
      const a=phi+k*TAU/5+.14*Math.sin(k*2),d=[Math.cos(a),0,Math.sin(a)];
      tube(wood,[add([0,.42,0],mul(d,.15)),add([0,.17,0],mul(d,.40)),add([0,.035,0],mul(d,.78+.07*Math.sin(a)))],[.15,.095,.023],5,a);
    }
    function surTronc(y){for(let k=1;k<trunk.length;k++)if(y<=trunk[k][1])return mix(trunk[k-1],trunk[k],(y-trunk[k-1][1])/(trunk[k][1]-trunk[k-1][1]));return trunk.at(-1);}
    const bouquets=[];
    // Les directions sont réparties en spirale, mais les altitudes et longueurs cassent la symétrie.
    for(let i=0;i<9;i++){
      const q=rng(g^Math.imul(i+1,0x9e3779b1)), a=phi+i*2.39996323+(q()-.5)*.51;
      const h=[4.25,5.35,6.05,7.05,7.6,8.85,9.45,10.55,11.1][i]+(q()-.5)*.50, base=surTronc(h), radial=[Math.cos(a),0,Math.sin(a)], side=[-radial[2],0,radial[0]];
      const reach=([3.85,4.55,4.65,4.25,3.8,3.3,2.95,2.3,1.8][i])*(.86+.24*q()), rise=(1.7+1.9*q())*(1-.18*i/8);
      const elbow=add(base,add(mul(radial,reach*.29),[0,rise*.62,0]));
      const tip=add(base,add(mul(radial,reach),add(mul(side,(q()-.5)*.85),[0,Math.min(13.05-h,rise),0])));
      const mid=add(mix(elbow,tip,.55),add(mul(side,(q()-.5)*.30),[0,.21,0]));
      const rr=.145*(1-.65*i/8)*(.85+.2*q());
      if(L!==2||i!==8)tube(branche,L===0?[base,elbow,mid,tip]:L===1?[base,elbow,tip]:[base,tip],L===0?[rr,rr*.72,rr*.39,.018]:L===1?[rr,rr*.69,.016]:[rr,.016],L===0?6:L===1?4:3,a);
      for(let j=0;j<4;j++){
        const b=mix(elbow,tip,.17+j*.22),sg=j%2?1:-1;
        const end=add(b,add(mul(side,sg*(.63+.58*q())),add(mul(radial,.20+.39*q()),[0,.48+.65*q(),0])));
        const kink=add(mix(b,end,.52),[0,.11,0]);
        if(L===0)tube(branche,[b,kink,end],[rr*.35,rr*.22,.006],3,a+j);
        if(L===1&&j===2)tube(branche,[b,end],[rr*.32,.006],3,a+j);
        for(let k=0;k<2;k++){
          const c=add(mix(kink,end,.58+k*.42),add(mul(side,(q()-.5)*.54),[0,(q()-.5)*.46,0]));
          c[1]=Math.min(13.75,c[1]);
          if(L===0&&k===1&&j%2===0){const bout=add(c,add(mul(radial,.23),[0,.13,0]));tube(branche,[mix(kink,end,.58),bout],[.012,.003],3,a+j+k);}
          bouquets.push({c,radial,side,i,j,k});
        }
      }
    }
    // L'apex reste ouvert et ne devient pas une boule.
    for(let i=0;i<8;i++){const a=phi+i*2.39996323,radial=[Math.cos(a),0,Math.sin(a)],side=[-radial[2],0,radial[0]];
      bouquets.push({c:add(trunk[8],add(mul(radial,.27+.12*(i%3)),[0,-.15-.15*(i%2),0])),radial,side,i:9,j:i,k:0});}
    for(let id=0;id<bouquets.length;id++){
      const {c,radial,side,i,j,k}=bouquets[id],q=rng(g^Math.imul(id+101,0x85ebca6b));
      if(hiver){if(L!==2&&id%11===0){const p=part('samares',27,palettes.hiver[1]);feuille(p,c,[radial[0],-.9,radial[2]],.115,q()*TAU,false);}continue;}
      if(L===2&&id%3!==0)continue;
      if(L!==2&&id%13===5)continue; // trous de ciel entre les nappes
      const n=L===0?5:L===1?(id%4===0?1:2):1;
      for(let l=0;l<n;l++){
        const t=q()*TAU, offset=add(mul(radial,(q()-.25)*.64),add(mul(side,Math.cos(t)*.50),[0,Math.sin(t)*.32,0]));
        const centre=add(c,offset);centre[0]+=vent*.10*(centre[1]/14)**2;centre[1]=Math.min(13.78,centre[1]);
        const dir=add(mul(radial,.55+.55*q()),add(mul(side,(q()-.5)*1.8),[0,-.62+.80*q(),0]));
        const tint=q(), index=tint<.44?0:tint<.75?1:tint<.92?2:3;
        const p=part('feuille-'+index,27,palettes[saison][index]), size=(L===0?.43:L===1?.63:1.04)*(.65+.57*q())*(i===9?.83:1);
        if(L===2)bouquetLoin(p,centre,dir,size,q()*TAU);else feuille(p,centre,dir,size,q()*TAU,L===0?(l===0?2:1):0);
      }
      if(L===0&&id%9===1&&saison!=='automne'){
        const p=part(saison==='printemps'?'fleurs':'samares',27,saison==='printemps'?[.24,.32,.073]:[.30,.20,.055]);
        feuille(p,c,[radial[0],-.85,radial[2]],.075,q()*TAU,false);
      }else if(L===0&&id%17===2&&saison==='automne'){
        const p=part('samares',27,[.24,.12,.028]);feuille(p,c,[radial[0],-.85,radial[2]],.10,q()*TAU,false);
      }
    }
    return pieces;
  }
  B.poste[NOM]={placement,creer};
})(globalThis.BITUME=globalThis.BITUME||{});
