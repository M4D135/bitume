(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, NOM='rocher-mousse-d';
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 563;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales pondérées par angle, adoucies aux arêtes de fracture. Aucun
  // mélange entre deux îlots distincts; un coin concave garde sa normale locale.
  function maille(piece,p,f,pli=.16){
    const ns=p.map(()=>[0,0,0]), fn=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    f.forEach((t,k)=>t.forEach((i,j)=>{
      const a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
      ns[i]=add(ns[i],mul(fn[k],Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
    }));
    const l=ns.map(unit);
    f.forEach((t,k)=>piece.tri.push([...t.map(i=>p[i]),...t.map(i=>{
      const n=l[i],d=dot(n,fn[k]);
      return unit(add(mul(n,d>.18?1-pli:.35),mul(fn[k],d>.18?pli:.65)));
    })]));
  }
  B.poste[NOM]={
    placement:{recul:[2.2,9],pas:8.5,souplesse:0,rayon:.81,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1,g=seed(o.graine);
      const tir=(i)=>rng(g^Math.imul(i+1,0x9e3779b1));
      const r=tir(0),phase=r()*TAU,p0=r()*TAU,p1=r()*TAU;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const verts={printemps:[[.034,.058,.013],[.057,.087,.019],[.083,.112,.027]],ete:[[.032,.043,.012],[.051,.065,.016],[.077,.083,.024]],automne:[[.028,.037,.010],[.047,.063,.015],[.090,.105,.032]],hiver:[[.030,.034,.017],[.047,.049,.024],[.063,.065,.031]]}[saison];
      const palette={pierre:[23,[.115,.103,.086]],patine:[23,[.099,.089,.076]],mineral:[23,[.132,.119,.101]],fissures:[23,[.047,.039,.030]],mousse0:[27,verts[0]],mousse1:[27,verts[1]],mousse2:[27,verts[2]]};
      const pieces=[],table=Object.create(null);
      function piece(k){if(!table[k]){const [mat,couleur]=palette[k];table[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[k]);}return table[k];}
      // Bloc de grès altéré, bancs obliques et épaulements arrondis. Le volume
      // sous le plan du sol est conservé : il ne s'agit pas d'un socle plat.
      const n=loin?12:36;
      const profils=[[-.39,.42,-.07,.04],[-.30,.79,-.025,.025],[-.09,1,0,0],[.09,.96,.035,-.035],[.26,.82,-.020,-.065],[.37,.56,-.075,-.075],[.425,.26,-.10,-.08]];
      const rangs=loin?[0,2,3,5,6]:[0,1,2,3,4,5,6];
      const p=[],f=[];
      const forme=(a,k)=>{
        const [h,rad,cx,cz]=profils[k], ca=Math.cos(a),sa=Math.sin(a);
        const q=1+.138*Math.cos(3*a+p0)+.073*Math.sin(5*a+p1)+.024*Math.sin(9*a+.61*k+p0)+.013*Math.sin(17*a+2.7*k+p1);
        const strates=.070*Math.sin(2*a+p1)+.030*Math.cos(3*a-.45*k+p0)+.014*Math.sin(13*a+.77*k);
        const dent=.045*Math.pow(Math.max(0,Math.cos(2*(a-phase))),32)*Math.sin(Math.PI*k/6);
        return [cx+.64*rad*(q-dent)*Math.sign(ca)*Math.pow(Math.abs(ca),.84),h+rad*strates+.022*rad*ca,cz+.46*rad*(q-dent)*Math.sign(sa)*Math.pow(Math.abs(sa),.87)];
      };
      for(const k of rangs)for(let i=0;i<n;i++)p.push(forme(phase+i*TAU/n,k));
      const bas=p.push([-.07,-.43,.04])-1,haut=p.push([-.13,.458,-.09])-1;
      for(let j=0;j<n;j++){
        const k=(j+1)%n;f.push([bas,j,k]);
        for(let i=0;i<rangs.length-1;i++){const a=i*n+j,b=i*n+k,c=a+n,d=b+n;f.push([a,c,b],[b,c,d]);}
        const a=(rangs.length-1)*n+j,b=(rangs.length-1)*n+k;f.push([haut,b,a]);
      }
      // Même encombrement pour chaque graine et chaque LOD.
      for(const [axe,largeur] of [[0,1.4],[2,1.02]]){
        const lo=Math.min(...p.map(v=>v[axe])),hi=Math.max(...p.map(v=>v[axe]));
        p.forEach(v=>v[axe]=((v[axe]-lo)/(hi-lo)-.5)*largeur);
      }
      maille(piece('pierre'),p,f,.18);
      // Projection verticale exacte sur les triangles supérieurs du bloc.
      // Les couches de patine, fissures et mousses épousent cette surface.
      const surf=f.map(t=>t.map(i=>p[i])).filter(([a,b,c])=>cross(sub(b,a),sub(c,a))[1]>1e-10);
      function ysol(x,z){let y=-Infinity;for(const [a,b,c] of surf){
        const u=sub(b,a),v=sub(c,a),dx=x-a[0],dz=z-a[2],d=u[0]*v[2]-u[2]*v[0];
        const s=(dx*v[2]-dz*v[0])/d,t=(u[0]*dz-u[2]*dx)/d;
        if(s>=-1e-8&&t>=-1e-8&&s+t<=1+1e-8)y=Math.max(y,a[1]+s*u[1]+t*v[1]);
      }return y;}
      // Îlot fermé : un bord festonné, une couronne basse et un coeur bombé.
      // Le dessous pénètre la roche, sans socle visible ni plan flottant.
      function ilot(k,x,z,rx,rz,h,N,rr,leve=0,detail=true){
        const a0=rr()*TAU,co=Math.cos(a0),si=Math.sin(a0),v=[],faces=[];
        const cy=ysol(x,z);if(!Number.isFinite(cy)||cy<.045)return false;
        const anneau=[];
        for(let i=0;i<N;i++){
          const a=i*TAU/N,rad=.65+.35*rr(),u=rx*rad*Math.cos(a),w=rz*rad*Math.sin(a);
          const xx=x+co*u-si*w,zz=z+si*u+co*w,y=ysol(xx,zz);
          if(!Number.isFinite(y)||y<.025)return false;
          anneau.push([xx,y,zz]);
        }
        v.push([x,cy+h+leve,z],[x,cy-.012,z]);
        if(detail){for(const a of anneau){const xx=x+.48*(a[0]-x),zz=z+.48*(a[2]-z),y=ysol(xx,zz);v.push([xx,y+leve+h*(.62+.31*rr()),zz]);}}
        const bord=v.length;for(const a of anneau)v.push([a[0],a[1]+leve+h*.40,a[2]]);
        if(leve>0&&!detail){
          for(let i=0;i<N;i++){const j=(i+1)%N;faces.push([0,bord+j,bord+i],[1,bord+i,bord+j]);}
          maille(piece(k),v,faces,.10);return true;
        }
        const fond=v.length;for(const a of anneau)v.push([a[0],a[1]-.010,a[2]]);
        for(let i=0;i<N;i++){
          const j=(i+1)%N,b=bord+i,c=bord+j,d=fond+i,e=fond+j;
          if(detail){faces.push([0,2+j,2+i],[2+i,2+j,b],[2+j,c,b]);}else faces.push([0,c,b]);
          faces.push([b,c,d],[c,e,d],[1,d,e]);
        }
        maille(piece(k),v,faces,.17);return true;
      }
      // Fissures fines et délavées, trois parcours irréguliers. Le ruban a
      // une épaisseur enterrée, ses lèvres s'effilent au lieu de finir net.
      function fissure(a,rr,branche=false){
        const N=loin?3:6,v=[],faces=[];
        for(let i=0;i<N;i++){
          const t=i/(N-1),rad=branche?.42+.28*t:.23+.62*t;
          const az=a+.18*Math.sin(t*5+rr()*.8)+(branche?.3*t:0);
          const x=.66*rad*Math.cos(az),z=.45*rad*Math.sin(az);
          const w=(.0017+.0031*Math.sin(Math.PI*t))*(.8+.4*rr());
          for(const s of [-1,1]){
            const xx=x+s*w*Math.sin(az),zz=z-s*w*Math.cos(az),y=ysol(xx,zz);
            if(!Number.isFinite(y)||y<.02)return;
            v.push([xx,y+.0022,zz],[xx,y-.006,zz]);
          }
        }
        // Sections quadrilatères, orientation topologique du prisme.
        for(let i=0;i<N-1;i++){
          const a=4*i,b=a+4;
          faces.push([a,b,a+2],[a+2,b,b+2],[a+1,a+3,b+1],[a+3,b+3,b+1],
            [a,a+1,b],[a+1,b+1,b],[a+2,b+2,a+3],[a+3,b+2,b+3]);
        }
        const q=(N-1)*4;faces.push([0,2,1],[1,2,3],[q,q+1,q+2],[q+1,q+3,q+2]);
        // La trajectoire croît radialement : vérifie le sens par volume signé.
        const volume=faces.reduce((s,t)=>s+dot(v[t[0]],cross(v[t[1]],v[t[2]])),0);
        if(volume<0)faces.forEach(t=>{[t[1],t[2]]=[t[2],t[1]];});
        maille(piece('fissures'),v,faces,.45);
      }
      fissure(phase+.15,tir(20));fissure(phase+2.55,tir(21));
      if(!loin){fissure(phase+4.55,tir(22));fissure(phase+.15,tir(23),true);}
      // Veines minérales et plages de poussière incrustées, couleurs proches
      // de la roche et géométrie à peine émergente (pas de texture externe).
      if(!loin)for(let i=0;i<6;i++){
        const rr=tir(30+i),a=rr()*TAU,d=.25+.60*rr();
        ilot(i%3?'patine':'mineral',.57*d*Math.cos(a),.40*d*Math.sin(a),.025+.055*rr(),.018+.035*rr(),.0025,5,rr,0,false);
      }
      // Micro-écailles de grès, enfoncées dans leur triangle porteur : la
      // face reste continue même sur les pentes raides. Les éclats ne sont
      // pas des cailloux posés sur le bloc et n'en changent pas la cote.
      if(!loin){
        const facesHautes=piece('pierre').tri.filter(t=>t.slice(0,3).every(v=>v[1]>.005));
        for(let i=0;i<120;i++){
          const rr=tir(150+i),t=facesHautes[Math.floor(rr()*facesHautes.length)],
            [a,b,c]=t,nn=unit(cross(sub(b,a),sub(c,a)));
          let u=.14+.58*rr(),w=.12+.60*rr();if(u+w>.88){u*=.88/(u+w);w=.88-u;}
          const q=add(a,add(mul(sub(b,a),u),mul(sub(c,a),w))),
            fac=.15+.40*rr(),points=t.slice(0,3).map(v=>add(add(q,mul(sub(v,q),fac)),mul(nn,.0004+.0006*rr())));
          points.push(add(q,mul(nn,-.003)));
          const peau=piece(i%4===0?'mineral':'patine'),index=peau.tri.length;
          maille(peau,points,[[0,1,2],[0,3,1],[1,3,2],[2,3,0]],.48);
          const nq=add(t[3],add(mul(sub(t[4],t[3]),u),mul(sub(t[5],t[3]),w)));
          // Même normale que le grès porteur : la patine ne scintille pas.
          for(let k=0;k<3;k++)peau.tri[index][3+k]=unit(add(nq,mul(sub(t[k+3],nq),fac)));
        }
      }
      // Mousse en colonies disjointes sur la face haute, comme une couverture
      // qui a poussé dans les creux et laisse les zones d'arrachement visibles.
      const centres=[[-.34,-.16,.15,.11],[-.20,-.17,.17,.13],[-.045,-.14,.16,.12],[.15,-.18,.15,.095],[-.33,-.02,.15,.105],[-.16,-.015,.15,.11],[.03,.005,.13,.10],[.25,.045,.13,.085],[-.27,.14,.12,.085],[-.035,.15,.13,.10],[.15,.18,.09,.07]];
      const rot=.45*Math.sin(p0),cc=Math.cos(rot),ss=Math.sin(rot);
      const ids=loin?[0,1,2,3,5,6,7,9]:centres.map((_,i)=>i);
      for(const i of ids){
        const rr=tir(60+i),[cx,cz,rx,rz]=centres[i],x=cc*cx-ss*cz+.035*(rr()-.5),z=ss*cx+cc*cz+.035*(rr()-.5);
        const h=.015+.009*rr();
        if(!ilot('mousse'+(i%3===0?0:1),x,z,rx*(loin?1.13:1),rz*(loin?1.17:1),h,loin?6:8,rr,0,!loin))continue;
        if(!loin)for(let j=0;j<9;j++){
          const a=rr()*TAU,d=.85*Math.sqrt(rr()),xx=x+rx*d*Math.cos(a),zz=z+rz*d*Math.sin(a);
          ilot('mousse'+(j%3===0?2:j%3===1?1:0),xx,zz,.007+.015*rr(),.006+.012*rr(),.004+.005*rr(),4,rr,h*(d>.55?.40:.90),false);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
