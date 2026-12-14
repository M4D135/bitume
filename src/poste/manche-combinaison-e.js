(function(B){'use strict';B.poste=B.poste||{};
  // Manche creuse : coude x=0, poignet x=.32 en sortie ; y haut, z droite.
  // Construction interne du poignet au coude ; rotation finale de 180° sur y.
  const NOM='manche-combinaison-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const gauss=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  // Normales par groupe de lissage ; les lèvres ne rabattent pas le tissu.
  function surface(piece,p,faces){
    const n=p.map(()=>[0,0,0]);
    const fs=faces.map(f=>{
      const a=p[f[0]],b=p[f[1]],c=p[f[2]],v=unit(cross(sub(b,a),sub(c,a)));
      f.forEach((id,j)=>{const u=sub(p[f[(j+1)%3]],p[id]),w=sub(p[f[(j+2)%3]],p[id]);n[id]=add(n[id],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));});
      return v;
    });
    const ns=n.map(v=>Math.hypot(...v)>1e-12?unit(v):[1,0,0]);
    faces.forEach((f,i)=>piece.tri.push([...f.map(j=>p[j]),...f.map(j=>dot(ns[j],fs[i])>1e-6?ns[j]:fs[i])]));
  }
  // Anneaux positifs dans le plan yz ; le parcours intérieur est inversé.
  function anneaux(piece,rings,ferme,ruptures=[]){
    const n=rings[0].length,p=rings.flat(),groups=[[]];let g=groups[0];
    for(let i=0;i<rings.length-(ferme?0:1);i++){
      if(ruptures.includes(i)){g=[];groups.push(g);}
      const k=(i+1)%rings.length;
      for(let j=0;j<n;j++){const h=(j+1)%n,a=i*n+j,b=i*n+h,c=k*n+h,d=k*n+j;g.push([a,b,c],[a,c,d]);}
    }
    for(const f of groups)if(f.length)surface(piece,p,f);
    if(!ferme){const f=[],b=(rings.length-1)*n;for(let j=1;j<n-1;j++)f.push([0,j+1,j],[b,b+j,b+j+1]);surface(piece,p,f);}
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.32,souplesse:0,rayon:.34,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const s=seed(o.graine),phase=(s/4294967296)*TAU,variation=((s^s>>>16)&255)/255-.5;
      const n=loin?8:20, xs=loin?[0,.014,.037,.073,.19,.29,.32]:[0,.006,.014,.022,.031,.040,.049,.060,.071,.084,.104,.128,.15,.178,.204,.229,.249,.261,.271,.281,.291,.301,.311,.32];
      const pieces=[],piece=(suffix,couleur)=>{const p={nom:'poste-'+NOM+'-'+suffix,tri:[],mat:29.125,couleur,groupe:NOM};pieces.push(p);return p;};
      function centre(x){const t=x/.32;return [x,.041+.016*t+.010*Math.sin(Math.PI*t),.008*Math.sin(Math.PI*t)+.004*t];}
      function ring(x,scale=1){
        const t=x/.32,c=centre(x),ry=.033+.015*t+.003*Math.sin(Math.PI*t),rz=.035+.018*t;
        return Array.from({length:n},(_,j)=>{
          const a=j*TAU/n,co=Math.cos(a),si=Math.sin(a),q=Math.cos(a-.7),sh=.0025*Math.sin(a+phase*.28);
          // Plis non concentriques : compression à l'intérieur du coude,
          // évasements asymétriques et plis plus courts au poignet.
          const w=.0060*gauss(x,.028+sh+.006*si,.010)-.0047*gauss(x,.043+sh+.005*si,.009)
            +.0056*gauss(x,.060-sh+.009*co,.011)-.0036*gauss(x,.077+sh+.006*co,.011);
          const e=(.005+.006*(1-q)/2)*(gauss(x,.262+.013*si+sh,.015)-.68*gauss(x,.280+.010*si,.011)
            +.85*gauss(x,.301-.009*co+sh,.013));
          const irr=.0012*Math.sin(3*a+phase*.23+5*t)*Math.sin(Math.PI*t)+.0007*variation*Math.sin(2*a+4*t);
          const milieu=(.0036*gauss(x,.122+.026*si,.016)-.0022*gauss(x,.143+.026*si,.013))*(.5+.5*si)
            +(.0034*gauss(x,.210-.027*si,.021)-.0025*gauss(x,.231-.027*si,.014))*(.5-.5*si);
          const travers=.0032*Math.max(0,co)*(gauss(x,.234+.026*si,.018)-.66*gauss(x,.248+.026*si,.012));
          const r=w*(.68+.32*Math.cos(a+.6)**2)+e+irr+milieu+travers+.0013*gauss(x,.006,.004);
          return [x,c[1]+scale*(ry+r)*co,c[2]+scale*(rz+r)*si];
        });
      }
      let outer=xs.map(x=>ring(x));
      // Origine au sol, sans socle ; pièce entièrement repositionnable.
      const ymin=Math.min(...outer.flat().map(p=>p[1]));
      const lever=r=>r.map(p=>[p[0],p[1]-ymin,p[2]]);
      outer=outer.map(lever);
      const inside=(loin?[[.32,.83],[.19,.60],[0,.84]]:[[.32,.94],[.301,.61],[.15,.62],[.022,.69],[0,.94]]).map(([x,k])=>lever(ring(x,k)));
      anneaux(piece('tissu-creme',[.65,.53,.40]),[...outer,...inside],true,[outer.length-1,outer.length,outer.length+inside.length-1]);
      // Galon rouge en tissu, épaisseur réelle, suit exactement les plis.
      const ids=loin?[1,2]:[2,3,4,5];
      function decale(r,x,d){const c=centre(x);c[1]-=ymin;return r.map(p=>{const v=sub(p,c);return add(p,mul(unit(v),d));});}
      const bande=ids.map((i,j)=>decale(outer[i],xs[i],j>0&&j<ids.length-1?.0010:.00065));
      const dos=ids.slice().reverse().map(i=>decale(outer[i],xs[i],-.0006));
      anneaux(piece('galon-rouge',[.30,.035,.027]),[...bande,...dos],true,[bande.length-1,bande.length,bande.length+dos.length-1]);
      // Couture longitudinale : cordon écrasé de 2 mm, posé sur les mêmes
      // anneaux (pas de ruban flottant ni texture). Les extrémités sont fermées.
      const indices=loin?[2,3,4,5,6]:xs.map((_,i)=>i).slice(5);
      const couture=indices.map(i=>{
        const r=outer[i],c=centre(xs[i]);c[1]-=ymin;
        const a=r[0],v=unit(sub(a,c)),f=loin?.043:.10,left=mix(a,r[n-1],f),right=mix(a,r[1],f);
        if(loin)return [add(left,mul(v,-.00045)),add(a,mul(v,.0012)),add(right,mul(v,-.00045))];
        return [add(left,mul(v,-.00045)),add(mix(left,a,.4),mul(v,.00085)),add(mix(right,a,.4),mul(v,.00085)),add(right,mul(v,-.00045))];
      });
      anneaux(piece('couture',[.47,.36,.25]),couture,false);
      if(!loin){
        const fil=piece('points-de-couture',[.68,.54,.39]);
        for(let i=0;i<couture.length-1;i++){if(i%3===2)continue;
          const a=couture[i],b=couture[i+1];
          const section=t=>{const p=mix(a[2],b[2],t),q=mix(a[3],b[3],t);
            return [mix(p,q,.28),add(p,[0,.00048,.00025]),mix(p,q,.72)];};
          anneaux(fil,[section(.23),section(.54)],false);
        }
      }
      // Rotation propre, donc normales et orientation des faces conservées.
      for(const p of pieces)for(const t of p.tri)for(let i=0;i<6;i++)t[i]=[i<3?.32-t[i][0]:-t[i][0],t[i][1],-t[i][2]];
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
