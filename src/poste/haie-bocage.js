(function(B){'use strict';
B.poste=B.poste||{};
const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t)), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function rng(g){let s=2166136261;if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;else if(typeof g==='string')for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);return()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
function frame(d){const u=unit(cross(d,Math.abs(d[1])<.9?[0,1,0]:[1,0,0]));return[u,cross(d,u)];}
// Convex primitives: outward winding, angle-weighted normals, sharp cut faces only at seams.
function mesh(p,v,f,ns,flat){const c=mul(v.reduce(add,[0,0,0]),1/v.length), sums=v.map(()=>[0,0,0]), fs=[];
 for(const a of f){let [i,j,k]=a;let n=cross(sub(v[j],v[i]),sub(v[k],v[i]));if(dot(n,sub(v[i],c))<0){[j,k]=[k,j];n=mul(n,-1);}n=unit(n);const ids=[i,j,k];fs.push([ids,n]);for(let q=0;q<3;q++){const l=ids[q],u=sub(v[ids[(q+1)%3]],v[l]),w=sub(v[ids[(q+2)%3]],v[l]);sums[l]=add(sums[l],mul(n,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}}
 const smooth=sums.map((n,i)=>ns&&ns[i]?ns[i]:unit(n));for(let j=0;j<fs.length;j++){const [ids,n]=fs[j];p.tri.push([...ids.map(i=>v[i]),...ids.map(i=>flat&&flat(j)||dot(smooth[i],n)<=1e-8?n:smooth[i])]);}}
function tube(p,a,b,r0,r1){const d=unit(sub(b,a)),[u,v]=frame(d),vs=[],f=[[0,1,2],[3,4,5]];for(let k=0;k<2;k++)for(let i=0;i<3;i++){const t=TAU*i/3,r=k?r1:r0;vs.push(add(k?b:a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}for(let i=0;i<3;i++){let j=(i+1)%3;f.push([i,j,j+3],[i,j+3,i+3]);}mesh(p,vs,f);}
// Pointed, irregular volume with horizontal ring; not a billboard.
function lobe(p,c,rx,ry,rz,n,phase,r){const v=[add(c,[0,ry,0]),add(c,[0,-ry,0])],f=[];for(let i=0;i<n;i++){const t=TAU*i/n+phase,k=.87+.13*r();v.push(add(c,[rx*k*Math.cos(t),ry*.14*(r()-.5),rz*k*Math.sin(t)]));}for(let i=0;i<n;i++){const j=2+(i+1)%n;f.push([0,2+i,j],[1,2+i,j]);}mesh(p,v,f);}
// Fixed half-ellipsoids. Both boundary rings use exactly the same coordinates,
// normals, material and triangulation in either seed/LOD; the planar caps are internal.
function seam(p,s,y,z,dx,ry,rz,loin){const n=6,v=[[s*3,y,z],[s*(3-dx),y,z]],ns=[null,[-s,0,0]],f=[];for(let k=0;k<(loin?1:2);k++)for(let i=0;i<n;i++){const t=TAU*i/n,a=Math.cos(t),b=Math.sin(t),q=k?Math.SQRT1_2:1;v.push([s*(3-(k?dx*Math.SQRT1_2:0)),y+ry*q*a,z+rz*q*b]);ns.push(unit([k?-s*Math.SQRT1_2/dx:0,q*a/ry,q*b/rz]));}for(let i=0;i<n;i++){const j=(i+1)%n,a=2+i,b=2+j,c=2+n+i,d=2+n+j;if(loin)f.push([0,a,b],[1,a,b]);else f.push([0,a,b],[a,b,d],[a,d,c],[1,c,d]);}mesh(p,v,f,ns,j=>j%(loin?2:4)===0);}
// Thin closed folded blades: lobed hawthorn, elongated blackthorn, broad hazel.
function leaf(p,c,normal,sp,size,r){const [a,b]=frame(normal),t=r()*TAU,d=unit(add(mul(a,Math.cos(t)),mul(b,Math.sin(t)))),u=unit(add(cross(normal,d),mul(normal,.26*(r()-.5)))),v=cross(d,u),w=size*[.62,.49,.80][sp];const outline=sp===0?[[-1,0],[-.29,.89],[.17,.43],[1,0],[.17,-.43],[-.29,-.89]]:sp===1?[[-1,0],[0,.85],[1,0],[0,-.85]]:[[-1,0],[-.46,.86],[.27,1],[1,0],[.27,-1],[-.46,-.86]];
 const vs=[add(c,mul(v,size*.075)),add(c,mul(v,-size*.045))],f=[];for(const [a,b] of outline)vs.push(add(c,add(mul(d,a*size),mul(u,b*w))));for(let i=0;i<outline.length;i++){let j=2+(i+1)%outline.length;f.push([0,2+i,j],[1,2+i,j]);}mesh(p,vs,f);}
const couleurs={printemps:[[.072,.19,.026],[.105,.255,.041],[.088,.22,.038]],ete:[[.038,.108,.021],[.055,.16,.031],[.043,.136,.026]],automne:[[.116,.123,.036],[.061,.105,.032],[.193,.136,.047]],hiver:[[.11,.064,.023],[.08,.044,.019],[.17,.095,.028]]};
B.poste['haie-bocage']={placement:{recul:[.8,2.2],pas:6,souplesse:.32,rayon:3.06,raccord:6},creer(options){
 const o=options&&typeof options==='object'?options:{},r=rng(o.graine),loin=o.niveau===1,saison=Object.hasOwn(couleurs,o.saison)?o.saison:'automne',hiver=saison==='hiver',printemps=saison==='printemps',automne=saison==='automne',vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[],dict=Object.create(null);
 function piece(n,mat,couleur){if(!dict[n]){dict[n]={nom:'poste-haie-bocage-'+n,tri:[],mat,couleur:couleur.slice(),groupe:'haie-bocage'};pieces.push(dict[n]);}return dict[n];}
 const bois=piece('bois',26,[.083,.055,.032]),rameau=piece('rameaux',26,[.14,.095,.052]),noms=['aubepine','prunellier','noisetier'],feu=(sp,k)=>piece(noms[sp]+'-'+k,27,couleurs[saison][sp].map(x=>clamp(x*(k===0?.64:k===1?1:1.48),0,1))),fruit=sp=>piece(sp===0?'cenelles':'prunelles',sp===0?17:27,sp===0?[.32,.018,.012]:[.052,.065,.115]),fleur=()=>piece('fleurs',27,[.68,.64,.48]);
 // The seam does not depend on wind, seed or LOD; all x=+/-3 vertices match.
 const joints=[[.61,-.04,.16,.17],[1.04,-.23,.20,.19],[1.12,.22,.21,.19],[1.46,-.17,.22,.19],[1.57,.20,.20,.18],[1.77,.01,.14,.15]];
 for(const s of [-1,1]){seam(bois,s,.44,0,.46,.021,.022,loin);if(!hiver)for(let i=0;i<joints.length;i++){const [y,z,ry,rz]=joints[i],sp=i%3;seam(feu(sp,0),s,y,z,.40,ry,rz,loin);if(!loin){const q=rng(521+i);for(let k=0;k<2;k++){const a=q()*TAU;leaf(feu(sp,1+k),[s*(2.76-.10*k),y+.10*Math.cos(a),z+.12*Math.sin(a)],unit([-s*.18,Math.cos(a),Math.sin(a)]),sp,.104,q);}}}}
 const bend=(x,y,z)=>[clamp(x+.07*vent*y*(1-Math.abs(x)/3),-2.85,2.85),y,clamp(z+.055*vent*y*(1-Math.abs(x)/3),-.43,.43)];
 const stations=[-2.53,-1.82,-1.10,-.39,.38,1.12,1.84,2.53];
 for(let i=0;i<stations.length;i++){
  const x=stations[i]+.25*(r()-.5),sp=i%3,root=[x,0,.19*(r()-.5)],fork=bend(x+.10*(r()-.5),.55+.10*r(),root[2]);tube(bois,root,[x,.28,root[2]],.036,.025);tube(bois,[x,.28,root[2]],fork,.025,.014);if(!loin){for(const side of [i%2?1:-1]){const a=[x+.19*(r()-.5),0,side*(.06+.10*r())],b=bend(x+.20*side,.60+.18*r(),side*.20);tube(rameau,a,[a[0],.17,a[2]],.012,.009);tube(rameau,[a[0],.17,a[2]],b,.009,.002);if(!hiver&&i%2===0)for(let k=0;k<3;k++){const q=mix(a,b,.55+.13*k);leaf(feu(sp,1),q,unit([r()-.5,.2+r(),side]),sp,.09,r);}}}
  const centres=[[x+.35*(r()-.5),.49+.22*r(),.02],[x-.19,.94+.25*r(),-.22],[x+.16,1.12+.20*r(),.20],[x+.20*(r()-.5),1.48+.19*r(),.03]];
  for(let j=0;j<centres.length;j++){
   if(j===0&&(i===2||i===5))continue;let c=bend(...centres[j]);c[0]=clamp(c[0],-2.53,2.53);const s= j===1?(sp+1)%3:sp,anchor=[c[0]+.09*(r()-.5),c[1]+.09,c[2]],base=j===0?mix(root,fork,.8):fork;
   if(!loin||j===3)tube(j===3?bois:rameau,base,anchor,j===3?.014:.009,.003);
   // Retain a sparse structure and a few fallen-colour leaves in winter.
   if(hiver){if(!loin){for(let k=0;k<3;k++){const a=TAU*r(),e=add(anchor,[.17*Math.cos(a),.10+.08*r(),.14*Math.sin(a)]);e[1]=Math.min(1.997,e[1]);tube(rameau,mix(base,anchor,.70),e,.0035,.0009);}if(s===2&&j%2===0)for(let k=0;k<3;k++)leaf(feu(s,k),add(c,[.06*(r()-.5),.05*r(),.07*(r()-.5)]),unit([r()-.5,.2+r(),r()-.5]),s,.065,r);}continue;}
   const rx=Math.min((j===0?.47:.55)*(.90+.17*r()),3-Math.abs(c[0])),ry=Math.min((j===0?.29:j===3?.36:.37)*(.90+.15*r()),2-c[1]),rz=(j===0?.37:.40)*(.90+.14*r());
   // Dark interior clump supports separated sprays; leave the bottom gaps unfilled.
   if(loin)lobe(feu(s,0),c,rx,ry,Math.min(rz,.6-Math.abs(c[2])),5,r()*TAU,r);else for(let k=0;k<3;k++){const a=k*2.39996+r()*.7,q=add(c,[.19*Math.cos(a),.13*Math.sin(a),.06*(r()-.5)]);lobe(feu(s,k===2?1:0),q,Math.min(rx*.42,3-Math.abs(q[0])),Math.min(ry*.48,2-q[1],q[1]),Math.min(rz*.47,.6-Math.abs(q[2])),4,r()*TAU,r);}
   if(!loin)for(let k=0;k<15;k++){
    const a=TAU*(k*.381966+r()*.10),h=k<13?(k%2?1:-1)*(.46+.43*r()):.10*(r()-.5),d=unit([Math.cos(a)*Math.sqrt(1-h*h),Math.sin(a)*Math.sqrt(1-h*h),h]),m=.40+.63*r(),p=add(c,[rx*d[0]*m,ry*d[1]*m,rz*d[2]*m]);p[0]=clamp(p[0],-2.83,2.83);p[1]=clamp(p[1],.18,1.83);p[2]=clamp(p[2],-.43,.43);
    const dir=unit(add(d,[.23*(r()-.5),.32*(r()-.5),.23*(r()-.5)]));leaf(feu(s,1+(k%4===0?1:0)),p,dir,s,(.110+.044*r())*(s===2?1.07:1),r);
   }
   if((automne||saison==='ete')&&s!==2&&j%2===1){const count=loin?1:3;for(let k=0;k<count;k++){const q=[clamp(c[0]+.13*(r()-.5),-2.92,2.92),c[1]-.08+.09*r(),clamp(c[2]+(j===1?-.32:.32)+.04*(r()-.5),-.56,.56)],a=s===0?.010:.015;lobe(fruit(s),q,a,a*1.1,a,loin?3:5,r()*TAU,r);}}
   if(printemps&&s!==2&&j%2===1){for(let k=0;k<(loin?1:3);k++){const p=[c[0]+.14*(r()-.5),c[1]+.14+.07*r(),clamp(c[2]+(j===1?-.19:.19),-.54,.54)];lobe(fleur(),p,.026,.014,.025,loin?3:5,r()*TAU,r);}}
  }
 }
 // Three fine terminal shoots fix the exact 2 m height and 1.2 m depth in all seasons.
 tube(rameau,[-.39,1.55,0],[-.30,1.999,0],.006,.001);tube(rameau,[-.30,1.999,0],[-.30,2,0],.001,.0002);
 tube(rameau,[-1.82,1.03,-.21],[-1.77,1.15,-.599],.006,.001);tube(rameau,[-1.77,1.15,-.599],[-1.77,1.15,-.6],.001,.0002);
 tube(rameau,[1.12,1.12,.23],[1.17,1.25,.599],.006,.001);tube(rameau,[1.17,1.25,.599],[1.17,1.25,.6],.001,.0002);
 return pieces;
}};
})(globalThis.BITUME=globalThis.BITUME||{});
