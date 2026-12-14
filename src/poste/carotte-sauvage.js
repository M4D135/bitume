(function(B){'use strict';B.poste=B.poste||{};
  // Daucus carota et Heracleum sphondylium : lisiere claire, sans socle.
  const N='carotte-sauvage', T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 71;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  // Chaque primitive convexe fermee : normales angle-ponderees, pli au besoin.
  function mesh(p,V,F){const c=mul(V.reduce(add,[0,0,0]),1/V.length), S=V.map(()=>[0,0,0]), faces=[];
    for(const f of F){let [a,b,d]=f;let n=cross(sub(V[b],V[a]),sub(V[d],V[a]));if(dot(n,sub(V[a],c))<0){[b,d]=[d,b];n=mul(n,-1);}n=unit(n);const ids=[a,b,d];faces.push([ids,n]);for(let i=0;i<3;i++){const j=ids[i],u=sub(V[ids[(i+1)%3]],V[j]),v=sub(V[ids[(i+2)%3]],V[j]);S[j]=add(S[j],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const normals=S.map(unit);for(const [ids,n] of faces)p.tri.push(ids.map(i=>V[i]).concat(ids.map(i=>dot(normals[i],n)>1e-8?normals[i]:n)));
  }
  function frame(a,b,phase){const w=unit(sub(b,a)), u=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0])),v=cross(w,u);return [add(mul(u,Math.cos(phase)),mul(v,Math.sin(phase))),add(mul(v,Math.cos(phase)),mul(u,-Math.sin(phase)))];}
  // Tetraedre effile : rayon triangulaire, base horizontale au sol.
  function tip(p,a,b,r,phase,sol=false){const [u,v]=sol?[[1,0,0],[0,0,1]]:frame(a,b,phase);const V=[b];for(let j=0;j<3;j++){const t=phase+j*T/3;V.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}mesh(p,V,[[0,1,2],[0,2,3],[0,3,1],[1,3,2]]);}
  function tube(p,a,b,r,q,phase,sol=false){const [u,v]=sol?[[1,0,0],[0,0,1]]:frame(a,b,phase);const V=[],F=[[0,2,1],[3,4,5]];for(let k=0;k<2;k++)for(let j=0;j<3;j++){const t=j*T/3;V.push(add(k?b:a,add(mul(u,(k?q:r)*Math.cos(t)),mul(v,(k?q:r)*Math.sin(t)))));}for(let j=0;j<3;j++){let l=(j+1)%3;F.push([j,l,l+3],[j,l+3,j+3]);}mesh(p,V,F);}
  // Pennes tres minces, face superieure legerement carenee.
  function leaf(p,a,b,w,h,phase,n=4){const [u,v]=frame(a,b,phase),m=mix(a,b,.44),V=[a,b],F=[];for(let i=0;i<n;i++){const t=T*(i+.25)/n;V.push(add(m,add(mul(u,w*Math.cos(t)),mul(v,h*Math.sin(t)))));}for(let i=0;i<n;i++){let j=2+i,k=2+(i+1)%n;F.push([0,j,k],[1,k,j]);}mesh(p,V,F);}
  function floret(p,c,r,h,phase,n=4){const V=[add(c,[0,h,0]),add(c,[0,-h,0])],F=[];for(let j=0;j<n;j++){let a=phase+j*T/n;V.push(add(c,[r*Math.cos(a),0,r*Math.sin(a)]));}for(let j=0;j<n;j++){let k=2+(j+1)%n;F.push([0,2+j,k],[1,k,2+j]);}mesh(p,V,F);}
  const placement={recul:[.55,3.8],pas:1.55,souplesse:.76,rayon:1.18,raccord:0};
  B.poste[N]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{}, s=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne', loin=o.niveau===1, dry=s==='automne'||s==='hiver', winter=s==='hiver';
    const wind=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0, g=seed(o.graine), P=[], lookup=Object.create(null);
    function piece(k,c,mat=27){if(!lookup[k]){lookup[k]={nom:'poste-'+N+'-'+k,tri:[],mat,couleur:c.slice(),groupe:N};P.push(lookup[k]);}return lookup[k];}
    const stem=dry?[.155,.095,.044]:s==='printemps'?[.084,.188,.041]:[.065,.16,.031], pale=dry?[.244,.165,.079]:[.093,.204,.044], fern=dry?[.166,.091,.028]:s==='printemps'?[.073,.199,.037]:[.055,.165,.029], broad=dry?[.217,.124,.044]:[.083,.185,.037];
    const anchors=[[-.62,-.25],[-.25,.25],[.10,-.32],[.56,.31],[.40,-.18],[-.48,.39]];
    for(let i=0;i<6;i++){
      const R=rng(g^Math.imul(i+1,0x9e3779b1)), berce=i>=4, phase=R()*T, base=[anchors[i][0]+.10*(R()-.5),0,anchors[i][1]+.10*(R()-.5)];
      const H=(i===4?1.125:.72+.29*R())*(s==='printemps'?.87:winter?.94:1), lean=[.095*Math.cos(phase)+.095*wind,0,.085*Math.sin(phase)];
      const point=t=>add(base,add([0,H*t,0],mul(lean,t*t)));
      const hub=point(1), st=piece(berce?'tiges-berces':'tiges-carottes',berce?pale:stem), ra=piece(dry?'rayons-secs':'rayons-verts',dry?[.27,.17,.077]:[.115,.222,.056]);
      const br=berce?.009:.0048;
      if(loin)tube(st,base,hub,br,br*.45,phase,true);else for(let j=0;j<3;j++)tube(st,point(Math.max(0,j/3-.004)),point(Math.min(1,(j+1)/3+.004)),br*(1-.18*j),br*(.83-.18*j),phase+j*.13,j===0);
      // Berce : larges folioles palmees ; carotte : pennes fines et alternees.
      if(!winter){const lp=piece(berce?'feuilles-berces':'feuilles-carottes',berce?broad:fern);
        for(let l=0;l<(loin?1:3);l++){const a=phase+l*2.39, d=[Math.cos(a),0,Math.sin(a)], side=[-d[2],0,d[0]], p=point(.13+.16*l), len=(berce?.25:.19)*(1-.18*l), q=add(p,add(mul(d,len),[0,.066-.022*l,0]));
          if(loin){tip(lp,p,q,berce?.044:.025,a);continue;}
          tip(lp,p,q,.0025,a);
          for(let k=0;k<(berce?5:6);k++){const t=berce?.30+.12*k:.15+.115*k, origin=mix(p,q,t), sign=k%2?1:-1, span=(berce?.105:.071)*(1-.43*t), dest=add(origin,add(mul(side,sign*span),add(mul(d,.047),[0,.039-.078*t,0])));
            if(berce)leaf(lp,origin,dest,.032*(1-.30*t),.0025,0,4);else tip(lp,origin,dest,.008*(1-.35*t),a);
          }
        }
      }
      // Ombelle composee : rayons radiaux, ombellules et involucre sous le plateau.
      const radius=(berce?.143:.113)*(.86+.24*R()), nr=loin?(dry?(berce?3:4):5):berce?9:8;
      const heads=piece(dry?'graines-ocres':'fleurs-ivoire',dry?[.39,.268,.123]:s==='printemps'?[.80,.84,.64]:[.84,.85,.70]);
      const alt=loin?heads:piece(dry?'graines-brunes':'fleurs-claires',dry?[.205,.133,.058]:[.96,.94,.84]);
      if(!loin&&!berce){for(let j=0;j<4;j++){let a=phase+j*T/4;tip(ra,hub,add(hub,[.037*Math.cos(a),-.035,.037*Math.sin(a)]),.002,a);}}
      for(let j=0;j<nr;j++){
        const a=phase+j*T/nr+.18*(R()-.5), d=[Math.cos(a),0,Math.sin(a)], t=[-d[2],0,d[0]], r=radius*(.86+.25*R())*(dry?1:j===0?.12:!loin&&(j===1||j===2)?.55:1), rise=.029+.014*R();
        // Le nid de Daucus se resserre en sechant ; la berce garde son parasol.
        const nest=dry&&!berce, end=add(hub,add(mul(d,r*(nest?.34+.20*R():1)),[0,nest?.066+.025*R():rise+(1-r/radius)*.015,0]));
        const bend=add(hub,add(mul(d,r*(nest?.80+.14*R():.48)),[0,nest?.022+.017*R():rise*.56,0]));
        if(loin){if(nest){tip(ra,hub,bend,.002,a);tip(ra,bend,end,.0016,a+.3);}else tip(ra,hub,end,berce?.003:.002,a);tip(heads,end,add(end,[.003,.009,.002]),dry?.009:.027,a);continue;}
        tip(ra,hub,bend,berce?.003:.002,a);tip(ra,bend,end,berce?.002:.0015,a+.3);
        for(let k=0;k<3;k++){
          const ang=a+k*2.399963, spread=(dry?.010:.019)*(k===0?.18:1), c=add(end,add(mul(d,spread*Math.cos(ang)),add(mul(t,spread*Math.sin(ang)),[0,.004+.005*R(),0])));
          if(k===0)tip(ra,end,c,.0008,ang);
          floret(k%2?alt:heads,c,(dry?.0085:.018)*(.82+.34*R()),dry?.0035:.0016,ang,k===2?4:5);
        }
      }
      if(!loin&&(i===0||i===2||i===4)){
        const a=phase+1.6, root=point(.57), fork=add(root,[.10*Math.cos(a),.12,.10*Math.sin(a)]), top=add(root,[.15*Math.cos(a),.25,.15*Math.sin(a)]);
        tip(st,root,fork,br*.52,a);tip(st,fork,top,br*.34,a);
        for(let j=0;j<3;j++){const az=a+j*T/3, end=add(top,[(dry?.024:.05)*Math.cos(az),.024+.008*R(),(dry?.024:.05)*Math.sin(az)]);tip(ra,top,end,.0014,az);floret(j%2?alt:heads,add(end,[0,.004,0]),dry?.006:.014,.002,az);}
      }
      if(!loin&&!dry&&!berce){const dark=piece('fleur-pourpre',[.19,.052,.075]);floret(dark,add(hub,[0,.046,0]),.004,.002,phase);}
    }
    return P;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
