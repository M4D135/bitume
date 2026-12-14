(function(B){
  'use strict';
  B.poste=B.poste||{};
  const NOM='manche-combinaison-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const G=(x,w)=>Math.exp(-((x/w)**2));
  function phase(graine){
    let h=46;
    if(typeof graine==='number'&&Number.isFinite(graine)) h=graine>>>0;
    else if(typeof graine==='string'){
      h=2166136261;
      for(let i=0;i<graine.length;i++)h=Math.imul(h^graine.charCodeAt(i),16777619);
    }
    h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
    return ((h^(h>>>16))>>>0)/4294967296*TAU;
  }
  // Sommets partages, normales ponderees par angle ; un pli tres ferme conserve
  // son hemisphere de face plutot que de retourner une normale interpolee.
  function maille(piece,p,f){
    const n=p.map(()=>[0,0,0]), fn=[];
    for(const ids of f){
      const a=p[ids[0]],b=p[ids[1]],c=p[ids[2]], d=unit(cross(sub(b,a),sub(c,a)));
      fn.push(d);
      for(let k=0;k<3;k++){
        const i=ids[k],u=sub(p[ids[(k+1)%3]],p[i]),v=sub(p[ids[(k+2)%3]],p[i]);
        n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const l=n.map(unit);
    f.forEach((ids,i)=>piece.tri.push([...ids.map(j=>p[j]),...ids.map(j=>dot(l[j],fn[i])>.015?l[j]:fn[i])]));
  }
  function anneaux(piece,r,ferme){
    const n=r[0].length,p=r.flat(),f=[];
    for(let i=0;i<(ferme?r.length:r.length-1);i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=((i+1)%r.length)*n+(j+1)%n,d=((i+1)%r.length)*n+j;
      f.push([a,b,c],[a,c,d]);
    }
    if(!ferme){
      const k=(r.length-1)*n;
      for(let j=1;j<n-1;j++)f.push([0,j+1,j],[k,k+j,k+j+1]);
    }
    maille(piece,p,f);
  }
  B.poste[NOM]={
    // Accessoire cockpit, jamais une plantation de bord de route.
    placement:{recul:[0,0],pas:.32,souplesse:0,rayon:.19,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, ph=phase(o.graine);
      const pieces=[];
      function piece(nom,couleur){
        const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat:29.125,couleur,groupe:NOM};pieces.push(p);return p;
      }
      // Coude a x=-.16 ; poignet a x=.16. L'avant-bras remonte vers le volant.
      // La section elliptique s'affine, et les plis obliques s'amortissent
      // vers le milieu plutot que de former des anneaux concentriques.
      function rayon(t){return .038+.028*(1-t)+.0045*Math.sin(Math.PI*t)-.004*G(t-.98,.075);}
      function pli(t,a,c,w,h,ob,dir){
        const u=t-c-ob*Math.sin(a+dir+.15*Math.sin(ph));
        const masque=.19+.81*(.5+.5*Math.cos(a-dir));
        return h*masque*(G(u,w)-.64*G(u-w*1.35,w*.85));
      }
      function point(t,a,retrait=0){
        const r=rayon(t);
        const ond=pli(t,a,.072,.031,.009,.052,1.3)+pli(t,a,.157,.034,.0075,.067,3.8)
          +pli(t,a,.256,.049,.0046,.071,2.1)+pli(t,a,.44,.066,.0041,.12,5.1)+pli(t,a,.61,.061,.0031,.089,2.9)+pli(t,a,.79,.029,.0043,.039,4.7)
          +pli(t,a,.875,.027,.0062,.043,1.6)+pli(t,a,.94,.020,.0042,.026,3.2);
        const dr=ond+.0032*Math.sin(3*a+ph+1.6*t)*Math.sin(Math.PI*t)+.00165*Math.sin(5*a-3*t+ph)
          +.0015*G(t-.992,.012)
          -.0027*G(t-.48,.26)*Math.cos(2*a+.42)
          +.0019*G(t-.58,.19)*Math.sin(4*a+2.7*t+ph);
        const cy=.068+.044*t+.012*Math.sin(Math.PI*t),cz=.017*Math.sin(Math.PI*t)-.021*t;
        return [-.16+.32*t,cy+(r*.93+dr-retrait)*Math.cos(a),cz+(r+dr-retrait)*Math.sin(a)];
      }
      const ts=loin?[0,.07,.15,.25,.42,.60,.77,.86,.95,1]:[0,.013,.028,.046,.066,.088,.112,.14,.168,.196,.225,.255,.29,.325,.36,.395,.43,.465,.50,.535,.57,.605,.64,.675,.71,.745,.775,.80,.825,.845,.863,.88,.895,.91,.925,.94,.953,.965,.977,.986,.994,1];
      const n=loin?14:26;
      function angles(t){
        const a=.82+.17*Math.sin(Math.PI*t)-.22*t+.045*Math.sin(3*Math.PI*t+ph)*Math.sin(Math.PI*t),h=.0042/rayon(t),s=.0011/rayon(t),out=[a-h,a,a+h,a+.25-s,a+.25,a+.25+s];
        for(let j=6;j<n;j++)out.push(out[5]+(a-h+TAU-out[5])*(j-5)/(n-5));
        return out;
      }
      const tissu=piece('tissu-creme',[.72,.62,.50]);
      const ext=ts.map(t=>angles(t).map(a=>point(t,a)));
      // Manche ouverte, retour de tissu a chaque extremite. Le volume est
      // topologiquement ferme sans opercule qui masquerait l'ouverture.
      const ti=loin?[1,.5,0]:[1,.92,.08,0];
      const interieur=ti.map(t=>angles(t).map(a=>point(t,a,t===0||t===1?.0032:.012)));
      anneaux(tissu,ext.concat(interieur),true);
      function ruban(nom,couleur,debut,hauteur){
        const p=piece(nom,couleur);
        const r=ts.map(t=>{
          const a=angles(t).slice(debut,debut+3),[g,m,d]=a;
          return loin?[point(t,g,-hauteur*.65),point(t,d,-hauteur*.65),point(t,m,.0011)]:
            [point(t,g,-hauteur*.32),point(t,m,-hauteur),point(t,d,-hauteur*.32),point(t,d,.0008),point(t,g,.0008)];
        });
        anneaux(p,r,false);
      }
      ruban('lisere-rouge',[.42,.022,.016],0,.00060);
      ruban('couture-longitudinale',[.59,.48,.36],3,.00072);
      if(!loin){
        // Le petit ourlet est un repli cousu, presque affleurant au tissu.
        const ourlet=piece('ourlet-poignet',[.69,.583,.466]);
        anneaux(ourlet,[[.965,-.00042],[.977,-.00042],[.971,.0015]].map(([t,d])=>angles(t).map(a=>point(t,a,d))),true);
        const fil=piece('points-de-couture',[.69,.58,.45]);
        // Petits points de fil en volume, poses sur la ligne de couture
        // interpolee du maillage et non sur une courbe analytique flottante.
        for(let k=0;k<14;k++){
          const t=.04+k*.92/13;
          let i=0;while(ts[i+1]<t)i++;
          const q=point(ts[i],angles(ts[i])[4],-.00072),v=point(ts[i+1],angles(ts[i+1])[4],-.00072);
          const c=mix(q,v,(t-ts[i])/(ts[i+1]-ts[i])), w=unit(sub(v,q));
          const a=angles(t)[4], out=[0,Math.cos(a),Math.sin(a)],u=unit(cross(out,w)),h=unit(cross(w,u));
          const p=[add(c,mul(w,-.0022)),add(c,mul(w,.0022)),add(c,mul(u,.00046)),add(c,mul(h,.00052)),add(c,mul(u,-.00046)),add(c,mul(h,-.00024))];
          const f=[];
          for(let j=0;j<4;j++){
            const b=2+j,d=2+(j+1)%4;f.push([0,d,b],[1,b,d]);
          }
          maille(fil,p,f);
        }
      }
      // Ancrage au sol exact pour un affichage isole, sans changer l'axe x.
      const points=new Set();for(const p of pieces)for(const tr of p.tri)for(let i=0;i<3;i++)points.add(tr[i]);
      let min=Infinity;for(const p of points)min=Math.min(min,p[1]);
      for(const p of points)p[1]-=min;
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
