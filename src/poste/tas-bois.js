(function(B){'use strict';B.poste=B.poste||{};
  // Deux piles de débardage : quartiers de bois et grumes, axes vers z.
  const TAU=2*Math.PI;
  const palette={
    ecorce:[26,[.105,.075,.048]], gris:[26,[.135,.112,.081]],
    brun:[26,[.086,.058,.035]], crevasse:[26,[.043,.029,.018]],
    fente:[26,[.37,.239,.116]], coeur:[26,[.42,.273,.139]],
    aubier:[26,[.58,.405,.218]], cerne:[26,[.205,.118,.053]],
    clair:[26,[.49,.332,.171]], vieux:[26,[.34,.257,.16]], fibre:[26,[.19,.137,.086]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 111;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  B.poste['tas-bois']={placement:{recul:[2.5,9],pas:13,souplesse:0,rayon:3.4,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const pieces=[],par=Object.create(null),logs=[];
      function piece(k){if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-tas-bois-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'tas-bois'};pieces.push(par[k]);}return par[k];}
      function tri(k,a,b,c,na,nb,nc){const n=unit(cross(sub(b,a),sub(c,a)));piece(k).tri.push([a,b,c,na||n,nb||n,nc||n]);}
      // Microfissure en triangle mince, cousue au maillage (pas de surface superposée).
      function strie(k,dk,a,b,c,na,nb,nc,relief){
        const d=unit(add(add(na,nb),nc)),m=add(add(mul(a,.48),mul(b,.47)),mul(c,.05));
        const q=add(m,mul(d,relief));
        for(const [key,u,v,nu,nv] of [[dk,a,b,na,nb],[k,b,c,nb,nc],[k,c,a,nc,na]]){
          const f=unit(cross(sub(v,u),sub(q,u)));
          tri(key,u,v,q,dot(f,nu)>.03?nu:f,dot(f,nv)>.03?nv:f,dot(f,d)>.03?d:f);
        }
      }
      // Les rangs supérieurs s'appuient sur les rondins du rang précédent.
      function pile(grumes,x0,z0,counts){let prev=[];
        for(let row=0;row<counts.length;row++){
          const count=counts[row],next=[],r=rng(g^Math.imul(grumes?17:9,0x9e3779b1)^Math.imul(row+1,0x85ebca6b));
          for(let j=0;j<count;j++){
            const rad=(grumes?.32:.202)*(.91+.18*r());
            const x=row===0?x0+(j-(count-1)/2)*(grumes?.655:.414):
              count===1?(prev[1].x+prev[2].x)/2+.11*(r()-.5):(prev[j].x+prev[j+1].x)/2+.036*(r()-.5);
            const l={x,y:0,z:z0+(r()-.5)*(grumes?.47:.28),rad,grumes,row,split:!grumes&&((j+row*2)%3!==0),
              len:grumes?1.86+.58*r():.78+.38*r(),yaw:(r()-.5)*(grumes?.12:.17),id:logs.length,prev};
            logs.push(l);next.push(l);
          }prev=next;
        }
      }
      pile(false,-1.47,.34,[7,6,5]);pile(true,1.57,-.04,[4,3,1]);
      // Appui par enveloppes des sections, même pour les quartiers asymétriques.
      function enveloppe(poly,x,haut){let y=haut?-Infinity:Infinity;
        for(let i=0;i<poly.length;i++){
          const a=poly[i],b=poly[(i+1)%poly.length];
          if(x<Math.min(a[0],b[0])-1e-10||x>Math.max(a[0],b[0])+1e-10)continue;
          if(Math.abs(b[0]-a[0])<1e-10){y=haut?Math.max(y,a[1],b[1]):Math.min(y,a[1],b[1]);continue;}
          const q=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);y=haut?Math.max(y,q):Math.min(y,q);
        }return y;
      }
      for(const l of logs){
        const r=rng(g^Math.imul(l.id+1,0x27d4eb2d)),n=loin?6:l.grumes?12:10;
        const phase=r()*TAU,rotation=r()*TAU,asym=.91+.13*r(),age=r();
        const contour=[],milieu=[];
        // Un quartier fendu conserve une portion arrondie et un pan scié à la hache.
        for(let i=0;i<n;i++){
          const a=phase+i*TAU/n,k=1+.09*(r()-.5),f=l.split&&Math.cos(a)<-.28;
          let u=Math.cos(a)*k,v=Math.sin(a)*k*asym;if(l.split)u=Math.max(-.30,u);
          contour.push([l.rad*(u*Math.cos(rotation)-v*Math.sin(rotation)),l.rad*(u*Math.sin(rotation)+v*Math.cos(rotation)),f]);
          milieu.push(1+.09*(r()-.5));
        }
        const profil=contour.map(([u,v],i)=>[l.x+u*(loin?1:milieu[i]),v*(loin?1:milieu[i])]);
        let y=-Math.min(...profil.map(q=>q[1]));
        for(const support of l.prev){
          const dessous=support.profil;
          for(const [x] of profil.concat(dessous)){
            const a=enveloppe(dessous,x,true),b=enveloppe(profil,x,false);
            if(Number.isFinite(a)&&Number.isFinite(b))y=Math.max(y,a-b-.009);
          }
        }
        l.y=y;
        const lev=loin?[-1,1]:[-1,0,1],p=[];
        const coupeX=(r()-.5)*.11,coupeY=(r()-.5)*.09;
        for(const t of lev)for(let i=0;i<n;i++){
          const [u,v]=contour[i],k=t===0?milieu[i]:1;
          p.push([l.x+u*k+t*l.len*.5*l.yaw,l.y+v*k,l.z+t*l.len*.5+(t===0?0:coupeX*u+coupeY*v)]);
        }
        // Les rondins de base reposent réellement sur leur contour inférieur.
        if(!l.row){let low=Infinity;for(const q of p)low=Math.min(low,q[1]);for(const q of p)q[1]-=low;l.y-=low;}
        l.profil=profil.map(q=>[q[0],q[1]+l.y]);
        const faces=[],norm=p.map(()=>[0,0,0]),teintes=contour.map(()=>r());
        for(let j=0;j<lev.length-1;j++)for(let i=0;i<n;i++){
          const a=j*n+i,b=j*n+(i+1)%n,c=b+n,d=a+n;
          const plat=l.split&&contour[i][2]&&contour[(i+1)%n][2];
          const u=teintes[i]+.16*(r()-.5),k=plat?'fente':u<.12?'crevasse':u<.39?'brun':u<.66?'gris':'ecorce';
          for(const f of [[a,b,c],[a,c,d]]){
            const v=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));
            faces.push({f,v,k,plat,detail:!loin&&!plat&&i===(l.id+j*3)%n&&f[0]===a&&f[1]===b});if(!plat)for(const h of f)norm[h]=add(norm[h],v);
          }
        }
        for(const {f,v,k,plat,detail} of faces){const ns=f.map(i=>{if(plat)return v;const w=unit(norm[i]);return dot(w,v)>.05?w:v;});
          if(detail)strie(k,k==='crevasse'?'fibre':'crevasse',p[f[1]],p[f[2]],p[f[0]],ns[1],ns[2],ns[0],.0012);
          else tri(k,...f.map(i=>p[i]),...ns);
        }
        // Anneaux irréguliers intégrés aux faces, aucun décalque ni z-fighting.
        for(const s of [-1,1]){
          const edge=p.slice(s<0?0:p.length-n,s<0?n:p.length);
          const centre=mul(edge.reduce(add,[0,0,0]),1/n);
          const cut=(a,b,c,k,crack=false)=>{
            if(s<0){tri(k,a,c,b);return;}
            if(crack){const v=unit(cross(sub(b,a),sub(c,a)));strie(k,'crevasse',a,b,c,v,v,v,0);}
            else tri(k,a,b,c);
          };
          if(loin){const k=age>.78?'vieux':'aubier';
            // Les pans fendus ont des points colinéaires : éventail intérieur.
            if(l.split)for(let i=0;i<n;i++)cut(centre,edge[i],edge[(i+1)%n],k);
            else for(let i=1;i<n-1;i++)cut(edge[0],edge[i],edge[i+1],k);
            continue;
          }
          const pith=add(mul(centre,.69),mul(edge[Math.floor(r()*n)],.31));
          const fractions=s<0?[.49,1]:l.grumes?[.19,.215,.43,.455,.70,.725,.94,1]:[.30,.335,.65,.685,.93,1];
          const tint=age>.78?'vieux':'aubier';
          let last=null;
          for(let j=0;j<fractions.length;j++){
            const f=fractions[j],ring=f===1?edge:edge.map((q,i)=>{
              const a=i*TAU/n,ff=f*(1+.022*Math.sin(a*3+phase)+.013*Math.cos(a*2+rotation));
              return add(pith,mul(sub(q,pith),ff));
            });
            const k=j===0?'coeur':s<0?tint:j===fractions.length-1?'ecorce':j%2?'cerne':j===fractions.length-2?tint:'clair';
            for(let i=0;i<n;i++){
              const h=(i+1)%n;if(!last)cut(pith,ring[i],ring[h],k);
              else{const ton=s>0&&j===fractions.length-1&&l.split&&contour[i][2]&&contour[h][2]?'fente':k;
                cut(last[i],ring[i],ring[h],ton,s>0&&j===fractions.length-2&&i===l.id%n);cut(last[i],ring[h],last[h],ton);}
            }last=ring;
          }
        }
      }
      // Calage métrique identique dans les deux LOD ; correction inverse des normales.
      let min=Infinity,max=-Infinity,sol=Infinity;
      for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){min=Math.min(min,t[i][0]);max=Math.max(max,t[i][0]);sol=Math.min(sol,t[i][1]);}
      const sx=6/(max-min),mx=(min+max)/2;
      for(const p of pieces)p.tri=p.tri.map(t=>t.map((v,i)=>i<3?[(v[0]-mx)*sx,v[1]-sol,v[2]]:unit([v[0]/sx,v[1],v[2]])));
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
