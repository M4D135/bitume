(function(B){'use strict';B.poste=B.poste||{};
  // Saule pleureur : charpente ascendante, rameaux pendants et feuilles lancéolées.
  const TAU=2*Math.PI, add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]),
    mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),
    cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t)),
    clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 88;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  const palette={
    printemps:[[.048,.108,.022],[.084,.176,.032],[.139,.238,.053],[.073,.123,.048]],
    ete:[[.037,.091,.017],[.075,.151,.032],[.114,.193,.052],[.066,.122,.043]],
    automne:[[.102,.125,.018],[.196,.237,.035],[.356,.291,.045],[.125,.094,.021]]
  };
  function face(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a))),fix=v=>dot(n,v)>.025?v:unit(add(v,mul(n,.26-dot(n,v))));
    p.tri.push([a,b,c,fix(na),fix(nb),fix(nc)]);
  }
  // Anneaux continus, normales radiales partagées, bouchons à normales propres.
  function tube(p,pts,radii,n,ref,phase=0,flute=0,base=false){
    const rings=[],norm=[],tang=[];
    for(let k=0;k<pts.length;k++){
      const t=base&&k===0?[0,1,0]:unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));
      const u=unit(cross(ref,t)),v=cross(t,u);tang.push(t);rings.push([]);norm.push([]);
      for(let j=0;j<n;j++){
        const a=phase+j*TAU/n,d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        const r=radii[k]*(1+flute*(.55*Math.cos(5*a+.28*k)+.45*Math.sin(3*a-.16*k)));
        rings[k].push(add(pts[k],mul(d,r)));norm[k].push(d);
      }
    }
    for(let k=0;k<pts.length-1;k++)for(let j=0;j<n;j++){
      const l=(j+1)%n,a=rings[k],b=rings[k+1],an=norm[k],bn=norm[k+1];
      face(p,a[j],a[l],b[l],an[j],an[l],bn[l]);face(p,a[j],b[l],b[j],an[j],bn[l],bn[j]);
    }
    const end=pts.length-1, down=mul(tang[0],-1),up=tang[end];
    for(let j=0;j<n;j++){const l=(j+1)%n;face(p,pts[0],rings[0][l],rings[0][j],down,down,down);face(p,pts[end],rings[end][j],rings[end][l],up,up,up);}
  }
  // Fuseau fermé à section triangulaire : limbe allongé, nervure bombée.
  function limbe(p,a,b,w,h,ref,ventre=.43){
    const t=unit(sub(b,a)),u=unit(cross(ref,t)),v=cross(t,u),m=mix(a,b,ventre);
    const ring=[add(m,mul(u,h)),add(m,add(mul(u,-h*.5),mul(v,w))),add(m,add(mul(u,-h*.5),mul(v,-w)))];
    // Normales elliptiques : deux flancs larges et un dos à nervure.
    for(let j=0;j<3;j++){const l=(j+1)%3,x=ring[j],y=ring[l];
      const n0=unit(cross(sub(y,a),sub(x,a))),n1=unit(cross(sub(x,b),sub(y,b))),nn=unit(add(n0,n1));
      face(p,a,y,x,unit(add(n0,mul(t,-.12))),nn,nn);face(p,b,x,y,unit(add(n1,mul(t,.12))),nn,nn);
    }
  }
  B.poste['saule']={placement:{recul:[10.5,26],pas:21,souplesse:.88,rayon:10.4,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne',hiver=saison==='hiver';
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[],bank=Object.create(null);
      const part=(name,mat,couleur)=>bank[name]||(pieces.push(bank[name]={nom:'poste-saule-'+name,tri:[],mat,couleur:couleur.slice(),groupe:'saule'}),bank[name]);
      const rand=(i,j=0)=>rng(s^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b));
      const r=rand(100),phase=r()*TAU,lean=[.28*(r()-.5),0,.45*(r()-.5)];
      const centre=y=>[lean[0]*y/3+.16*Math.sin(y*.62+phase)-.16*Math.sin(phase),y,lean[2]*y/3+.16*Math.sin(y*.78)];
      const trunk=part('tronc',26,[.104,.078,.050]),bois=part('charpente',26,[.123,.096,.053]);
      const twig=part('rameaux',26,[.134,.124,.054]);
      const ys=lod===0?[0,.40,1.3,2.4,3.7,5.1,6.45,7.65,8.85,9.998]:lod===1?[0,.4,2.4,4.1,6.45,8.85,9.998]:[0,2.4,6.45,9.998];
      const radius=y=>.52*Math.pow(1-y/10.03,1.55)+.23*Math.exp(-y*3.4)+.007;
      tube(trunk,ys.map(centre),ys.map(radius),[12,7,5][lod],[1,0,0],phase,.16,true);
      // Contreforts racinaires et fissures saillantes, dans la même matière.
      if(lod<2)for(let i=0;i<(lod===0?7:4);i++){
        const q=rand(110,i),a=phase+i*TAU/(lod===0?7:4),d=[Math.cos(a),0,Math.sin(a)],ref=[-d[2],0,d[0]];
        const p=[add(centre(.48),mul(d,.28)),add(centre(.21),mul(d,.66)),add(centre(.075),mul(d,1.05+.28*q()))];
        tube(trunk,p,[.19,.13,.025],lod===0?5:3,ref);
      }
      if(lod===0)for(let i=0;i<8;i++){
        const a=phase+i*TAU/8,q=rand(111,i),d=[Math.cos(a),0,Math.sin(a)],ref=[-d[2],0,d[0]],h=1.5+2*q();
        const p=[.09,.5,1.1,h].map((y,k)=>add(centre(y),mul(d,radius(y)*(.94+.05*Math.sin(k+i)))));
        tube(part('tronc-cretes',26,[.075,.054,.032]),p,[.028,.026,.016,.005],3,ref);
      }
      // Couronne en éventail irrégulier. Les mêmes axes sont conservés à chaque LOD.
      for(let i=0;i<12;i++){
        if(lod===2&&i%3===2)continue;
        const q=rand(i),a=phase+i*2.39996323+.38*(q()-.5),d=[Math.cos(a),0,Math.sin(a)],side=[-d[2],0,d[0]];
        const haut=i>=8,origin=(haut?4.7:1.9)+(haut?1.3:2.1)*q(),reach=(haut?2.45:4.15)+(haut?1.0:1.28)*q(),peak=(haut?8.85:7.45)+(haut?.55:1.08)*q(),bend=.9*(q()-.5);
        const root=centre(origin),axis=t=>add(root,add(mul(d,reach*t),add(mul(side,bend*Math.sin(t*Math.PI)),[0,(peak-origin)*Math.sin(t*2.10),0])));
        const ts=lod===0?[0,.2,.4,.6,.8,1]:lod===1?[0,.5,1]:[0,.62,1];
        const onAxis=t=>{let k=1;while(k<ts.length-1&&t>ts[k])k++;return mix(axis(ts[k-1]),axis(ts[k]),(t-ts[k-1])/(ts[k]-ts[k-1]));};
        const br=.17*(haut?.70:1)*(.78+.36*q());
        tube(bois,ts.map(axis),ts.map(t=>br*Math.pow(1-t,1.25)+.012),[7,4,3][lod],side);
        // Bouquets courts sur les arches, orientés vers la lumière au sommet.
        if(!hiver&&lod<2)for(let k=0;k<(lod===0?7:1);k++){
          const f=rand(i,k+501),t=.30+.68*(k+.3+.4*f())/(lod===0?7:1),at=onAxis(t);
          for(let j=0;j<2;j++){
            const az=a+(j?1:-1)*(.45+.85*f()),d0=[Math.cos(az),0,Math.sin(az)],l=.47+.32*f();
            const end=add(at,add(mul(d0,l),[0,(haut?.06:.16)+.40*f(),0]));
            end[1]=Math.min(9.92,end[1]);
            const key=(i+k+j)%4;
            limbe(part('feuilles-'+key,27,palette[saison][key]),at,end,l*.13,l*.016,[0,1,0]);
          }
        }
        for(let j=0;j<9;j++){
          if(lod===1&&j%4!==0||lod===2&&j!==4&&j!==8)continue;
          const f=rand(i,j+1),t=.28+.083*j+.035*f(),start=onAxis(t),az=a+(j%2===0?1:-1)*(.20+.65*f()),out=[Math.cos(az),0,Math.sin(az)],lateral=[-out[2],0,out[0]];
          const spread=(haut?.45:.60)+.65*f(), rise=(haut?.22:.32)+.32*f(),
            shoulder=add(start,add(mul(out,spread),[0,rise,0]));
          shoulder[1]=Math.min(shoulder[1],9.47);
          if(lod<2)limbe(bois,start,shoulder,.028,.025,lateral);
          // En hiver on conserve les longs fils d'un an ; les extrémités atteignent le sol.
          const low=(j>=6&&!haut)?(.10+.38*f()):(.85+3.35*f()),bottom=Math.min(low,shoulder[1]-.65),drop=shoulder[1]-bottom;
          const sway=(f()-.5)*1.15,drift=.31+.72*f(),wiggle=f()*TAU;
          const path=u=>add(shoulder,add(mul(out,drift*Math.sin(u*1.85)),add(mul(lateral,sway*u*u+.13*Math.sin(u*5+wiggle)*u),[vent*.63*u*u,-drop*u*u*(2-u),vent*.16*u*u])));
          const ps=lod===0?[0,.26,.59,1]:lod===1?[0,.48,1]:[0,.48,1];
          if(lod===2){
            limbe(twig,start,path(1),.012,.011,lateral);
          }else tube(twig,ps.map(path),ps.map(u=>.0105*(1-u)+.0023),3,lateral);
          if(hiver)continue;
          const count=lod===0?6:lod===1?(j===8?4:3):2;
          const anchor=u=>{if(lod===2)return mix(start,path(1),u);let k=1;while(k<ps.length-1&&u>ps[k])k++;return mix(path(ps[k-1]),path(ps[k]),(u-ps[k-1])/(ps[k]-ps[k-1]));};
          for(let k=0;k<count;k++){
            const leafR=rand(i*17+j,k+301),u=lod===2?(k===0?.26:.88):Math.pow((k+.22+.55*leafR())/count,1.18),at=anchor(u);
            for(let z=0;z<(lod===2?1:2);z++){
              const sign=z?1:-1,ang=az+sign*(.62+leafR()*1.08),dir=[Math.cos(ang),0,Math.sin(ang)];
              const base=at;
              const len=(lod===0?.78:lod===1?.94:1.75)*(.68+.62*leafR())*(1-.33*u);
              const b=add(base,add(mul(dir,len*(.67+.22*leafR())),[0,-len*(.24+.63*leafR()),0]));
              b[1]=Math.max(.035,b[1]);
              const width=len*(lod===0?.145:lod===1?.18:.22),thick=width*.10;
              const key=(i+j+k+z+Math.floor(leafR()*3))%4;
              const ref=unit(add([0,1,0],mul(lateral,(leafR()-.5)*1.6)));
              limbe(part('feuilles-'+key,27,palette[saison][key]),base,b,width,thick,ref);
            }
          }
          if(lod===0&&j%3===0&&(saison==='printemps'||saison==='ete')){
            const p=anchor(.18),q=add(p,[.035,-.14,.015]);
            limbe(part(saison==='printemps'?'chatons':'capsules',27,saison==='printemps'?[.36,.30,.065]:[.16,.19,.075]),p,q,.032,.023,lateral);
          }
        }
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
