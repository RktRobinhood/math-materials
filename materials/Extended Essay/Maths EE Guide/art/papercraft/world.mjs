
import * as T from '../../vendor/three/three.module.min.js';
import {createCurves} from './reference-curves.js';

// The source camera curves are Andrew Woan's MIT-licensed work.
// Scenic geometry credited in AIMEE-MIT.txt and CREDITS.md; the materials and sets below are original.
export async function mountPaperWorld(canvas,trail,chapter){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.07,60);
  const engine=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  engine.outputColorSpace=T.SRGBColorSpace;engine.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
  engine.setClearColor(0xa19a94);
  scene.add(new T.HemisphereLight(0xfff2db,0xaea3bc,2.09));scene.add(new T.AmbientLight(0xffedda,.41));
  const key=new T.DirectionalLight(0xffead6,1.13);key.position.set(-6,11,-5);scene.add(key);
  const fill=new T.DirectionalLight(0xc0caf6,.57);fill.position.set(6,4,8);scene.add(fill);
  const noMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const dark=matchMedia('(prefers-color-scheme: dark)');
  const raw=await fetch(new URL('reference-props.json',import.meta.url)).then(r=>r.ok?r.json():{}).catch(()=>({}));
  const paletteBank=[
    ['#91a8d6','#beccec','#ede6ef','#6f87b3','#d2dbec','#d28d80','#f6cb82','#587765'],
    ['#9bb582','#bcc795','#e8ddb2','#729765','#d5deb1','#d37a75','#f0ce87','#55795c'],
    ['#9bb582','#bcc795','#e8ddb2','#729765','#d5deb1','#d37a75','#f0ce87','#55795c'],
    ['#9bb582','#bcc795','#e8ddb2','#729765','#d5deb1','#d37a75','#f0ce87','#55795c'],
    ['#83b6c9','#acd1d7','#f0d6a4','#699da8','#d1e4da','#cc8061','#f5ce71','#56877a'],
    ['#cd8c76','#d79f81','#ead0a7','#ac655c','#edb199','#ad6854','#f5ca77','#9c8058']
  ];
  const season=[1,2,2,2,3,0], palettes=season.map(k=>paletteBank[k===0?0:k===1?1:k===2?4:5]);
  const stops=[.062,.215,.374,.54,.707,.877];
  const curves=createCurves(),vector=new T.Vector3(),aim=new T.Vector3(),actual=new T.Vector3(),target=new T.Vector3();
  const angles=stops.map((p)=>{curves.cameraLookAtCurve.getPointAt(p, vector);return Math.atan2(vector.x,vector.z);});
  const tau=2*Math.PI;
  const rng=(seed)=>{let a=seed;return()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296}};
  const fresh=rng(56067);
  function paperTexture(seed){
    const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),r=rng(seed);
    x.fillStyle='#dbd7cd';x.fillRect(0,0,256,256);
    const image=x.getImageData(0,0,256,256);
    for(let i=0;i<image.data.length;i+=4){
      const variation=(r()-.5)*37+(r()<.058?-23:0);
      image.data[i]=223+variation;image.data[i+1]=220+variation;image.data[i+2]=213+variation;image.data[i+3]=255;
    }
    x.putImageData(image,0,0);
    for(let i=0;i<2900;i++){
      const px=r()*256,py=r()*256;x.lineWidth=.23+r()*.3;x.strokeStyle=r()>.52?'#44302142':'#fff8e46e';
      x.beginPath();x.moveTo(px,py);x.quadraticCurveTo(px+r()*2,py+r()*3,px-4+r()*8,py-3+r()*6);x.stroke();
    }
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex;
  }
  const paper=paperTexture(6056);
  const wallPaper=paper.clone();wallPaper.repeat.set(3.4,5);wallPaper.needsUpdate=true;
  const floorPaper=paper.clone();floorPaper.repeat.set(12,12);floorPaper.needsUpdate=true;
  const mats=new Map(), tweens=[];
  function mat(tint,kind='paper'){
    const id=tint+kind;if(mats.has(id))return mats.get(id);
    const m=new T.MeshStandardMaterial({color:tint,map:kind==='wall'?wallPaper:kind==='floor'?floorPaper:paper,roughness:1,metalness:0,emissive:tint,emissiveIntensity:kind==='wall'?.17:.065,side:T.DoubleSide});
    mats.set(id,m);return m;
  }
  const tint=(c,m=.22)=>new T.Color(c).lerp(new T.Color('#403345'),m).getHexString();
  const cut=(p)=>{const s=new T.Shape();p.forEach(([x,y],j)=>j?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s};
  const ellipse=(x,y,r,s)=>{const sh=new T.Shape();sh.absellipse(x,y,r,s,0,tau,false,0);return sh};
  const ring=(r,w)=>{const sh=ellipse(0,0,r,r);const hole=new T.Path();hole.absellipse(0,0,r-w,r-w,0,tau,true,0);sh.holes.push(hole);return sh;}
  function tile(parent,shape,c,x=0,y=0,z=0,d=.043){
    const g=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:true,bevelThickness:.006,bevelSize:.009,bevelSegments:1,steps:1,curveSegments:23});
    const obj=new T.Mesh(g,[mat(c),mat('#'+tint(c,.23))]);obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  const stick=(host,x1,y1,x2,y2,z,th,c)=>{
    const a=Math.atan2(y2-y1,x2-x1),w=Math.hypot(x2-x1,y2-y1), obj=tile(host,cut([[-w/2,-th/2],[w/2,-th/2],[w/2,th/2],[-w/2,th/2]]),c,(x1+x2)/2,(y1+y2)/2,z,.017);
    obj.rotation.z=a;return obj;
  };
  const piece=(parent,name,c,x,y,z,scale=1)=>{
    if(!raw[name])return null;
    const shape=raw[name],g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(shape.v.map(n=>n/32767),3));
    if(shape.i)g.setIndex(shape.i);g.computeVertexNormals();
    const o=new T.Mesh(g,mat(c));o.position.set(x,y,z);o.scale.setScalar(scale);parent.add(o);return o;
  };
  const softShadow=(()=>{
    const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),m=g.createRadialGradient(32,32,1,32,32,29);
    m.addColorStop(0,'#2b213979');m.addColorStop(.48,'#34223546');m.addColorStop(1,'#38243900');g.fillStyle=m;g.fillRect(0,0,64,64);
    return new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false});
  })();
  function shadow(parent,x,z,sx,sz){
    const o=new T.Mesh(new T.PlaneGeometry(sx,sz),softShadow);o.rotation.x=-Math.PI/2;o.position.set(x,.031,z);parent.add(o);return o;
  }
  function foldedTree(g,x,z,h,c,trunk,leafy=false){
    const o=new T.Group();o.position.set(x,.02,z);o.rotation.y=(fresh()-.5)*.45;g.add(o);
    shadow(g,x,z+.2,h*.78,h*.45);
    tile(o,cut([[-.046*h,0],[.035*h,0],[.011*h,h*.89],[-.022*h,h*.89]]),trunk,0,0,.12,.052);
    for(let j=0;j<(leafy?4:5);j++){
      const ly=h*(.28+j*.129), sx=h*(.35-j*.045), hy=h*(.32-j*.025);
      if(leafy){
        const l=tile(o,ellipse(0,0,sx*.76,hy*.61),j%2?c:'#'+tint(c,.14), (j%2?.15:-.12)*h,ly,.045+j*.02,.019);
        l.rotation.z=(j%2?-.22:.24);
      }else{
        const a=tile(o,cut([[0,ly+hy],[sx,ly-.105*h],[sx*.42,ly-.068*h],[.24*sx,ly-.131*h],[0,ly-.087*h]]),c,0,0,.19,.026);
        const b=tile(o,cut([[0,ly+hy],[-sx,ly-.105*h],[-sx*.37,ly-.073*h],[-.2*sx,ly-.123*h],[0,ly-.087*h]]),'#'+tint(c,.16),0,0,.19,.026);
        a.rotation.y=-.15;b.rotation.y=.15;
      }
    }
    return o;
  }
  function foldHouse(g,x,z,s,wall,roof,snow){
    const b=new T.Group();b.position.set(x,0,z);b.scale.setScalar(s);b.rotation.y=-.24;g.add(b);
    shadow(g,x+.08,z,2.2*s,1.6*s);
    const body=new T.Mesh(new T.BoxGeometry(1.45,1.06,.95),mat(wall));body.position.y=.61;b.add(body);
    tile(b,cut([[-.723,1.139],[0,1.68],[.723,1.139]]),wall,0,0,.464);
    tile(b,cut([[-.3,0],[.02,0],[.02,.56],[-.3,.56]]),'#624c54',0,.09,.481);
    for(const x2 of [-.63,.35]){
      tile(b,cut([[0,0],[.27,0],[.27,.31],[0,.31]]),'#f2ce8b',x2,.49,.486,.024);
      stick(b,x2+.135,.49,x2+.135,.8,.522,.025,wall);stick(b,x2,.65,x2+.27,.65,.522,.025,wall);
    }
    for(const dir of [-1,1]){
      const o=new T.Mesh(new T.BoxGeometry(.958,.09,1.18),mat(roof));
      o.rotation.z=dir*-.61;o.position.set(dir*.394,1.447,0);b.add(o);
      if(snow){
        const s2=o.clone();s2.scale.set(1.03,.51,1.045);s2.material=mat('#eee9e2');s2.position.y+=.067;b.add(s2);
      }
    }
    const chimney=new T.Mesh(new T.BoxGeometry(.19,.44,.21),mat('#8d6a62'));chimney.position.set(.33,1.65,-.15);b.add(chimney);
    return b;
  }
  function cloud(g,x,y,z,c,scale){
    const outline=new T.Shape();outline.moveTo(-.95,0);outline.bezierCurveTo(-1.02,.27,-.8,.47,-.5,.37);outline.bezierCurveTo(-.58,.85,.04,1,.34,.6);outline.bezierCurveTo(.55,.78,.91,.6,.92,.24);outline.bezierCurveTo(1.21,.15,1.17,-.12,.89,-.14);outline.lineTo(-.95,-.14);outline.closePath();
    const holder=new T.Group();g.add(holder);holder.position.set(x,y,z);holder.scale.setScalar(scale);
    tile(holder,outline,c,0,0,0,.024);
    return holder;
  }
  function snowflake(g,x,y,z,r,col){
    for(let j=0;j<6;j++){
      const ang=j*tau/6,s=Math.sin(ang),c=Math.cos(ang);
      stick(g,x,y,x+r*c,y+r*s,z,.024,col);
      for(const d of [-1,1]){
        const angle=ang+d*.79;
        stick(g,x+r*.68*c,y+r*.68*s,x+r*.68*c-Math.cos(angle)*r*.26,y+r*.68*s-Math.sin(angle)*r*.26,z,.018,col);
      }
    }
  }
  function strings(g,p,pattern){
    let old=null;
    for(let j=0;j<=17;j++){
      const x=-5.8+j*.68,y=5.1-.6*Math.sin(j/17*Math.PI),z=.4+Math.sin(j*.23)*.66;
      if(old)stick(g,old.x,old.y,x,y,z,.016,'#ddc2ac');old={x,y};
      if(j%2!==0){
        if(pattern==='flags'){
          const flag=tile(g,cut([[-.22,0],[.22,0],[.01,-.44]]),[p[5],p[6],p[2],p[4]][(j>>1)%4],x,y-.024,z+.013,.012);flag.rotation.y=Math.sin(j)*.2;tweens.push([flag,flag.rotation.y,.07,j]);
        }else{
          const fl=tile(g,ellipse(0,0,.19,.265),j%3===0?p[6]:p[4],x,y-.26,z+.025,.026);fl.rotation.z=Math.sin(j)*.15;
          stick(g,x-.13,y-.12,x+.12,y-.12,z+.07,.038,p[5]);
          stick(g,x-.12,y-.39,x+.11,y-.39,z+.072,.035,p[5]);
          for(let k=-2;k<=2;k++)stick(g,x+k*.027,y-.49,x+k*.032,y-.57,z+.058,.012,p[6]);
          tweens.push([fl,fl.rotation.y,.13,j]);
        }
      }
    }
  }
  function emblem(g,x,y,z,p,type){
    const badge=new T.Group();g.add(badge);badge.position.set(x,y,z);
    const backdrop=tile(badge,ellipse(0,0,1.43,1.43),'#'+tint(p[3],.15),0,0,0,.041);
    tile(badge,ring(1.48,.066),p[2],0,0,.061,.04);
    tile(badge,ring(1.34,.021),p[6],0,0,.072,.016);
    if(type===0){
      for(let i=0;i<6;i++){
        const a=i*tau/6;
        const b=tile(badge,cut([[0,0],[.19,.65],[0,1.04],[-.19,.65]]),i%2?p[6]:p[4],0,0,.1,.024);
        b.rotation.z=a;
      }
    }else if(type===1){
      let prev=null;
      for(let i=0;i<=46;i++){
        const t=i/46*tau*1.82,r=.09+.09*t,px=Math.cos(t)*r,py=Math.sin(t)*r;
        if(prev)stick(badge,prev[0],prev[1],px,py,.09,.036,p[6]);
        prev=[px,py];
      }
    }else if(type===2){
      for(let j=0;j<6;j++){
        const hh=.25+j*.155;
        tile(badge,cut([[-.73,hh],[.73,hh],[-.35,-hh],[.35,-hh]]),j%2?p[2]:p[6],0,-.035,.09+j*.004,.018).rotation.z=j*Math.PI/9;
      }
    }else{
      for(let j=0;j<3;j++){
        const y=-.57+j*.36;
        tile(badge,cut([[-.92,y],[.9,y+.065],[.63,y+.25],[-.72,y+.19]]),[p[6],p[4],p[5]][j],0,0,.09+j*.008,.022);
      }
    }
    return backdrop;
  }
  function platform(g,p){
    const ridge=(offset,shade,height)=>{
      const nodes=[[-7.5,-.5],[7.5,-.5],[7.5,2.6+offset],[6,2.95+offset],[4.3,2.4+offset],[2.8,2.75+offset],[1.4,2.45+offset],[-.4,2.91+offset],[-2.3,2.42+offset],[-4,2.87+offset],[-5.7,2.52+offset],[-7.5,2.82+offset]];
      const o=tile(g,cut(nodes),shade,0,height,0,.075);o.rotation.x=Math.PI/2;
      return o;
    };
    ridge(3.4,p[3],.015);ridge(2.75,p[2],.065);ridge(1.9,p[4],.15);ridge(.75,p[1],.22);
  }
  const terrain=new T.Group();scene.add(terrain);
  for(let i=0;i<6;i++){
    const p=palettes[i],ang=angles[i];
    const wrap=a=>((a+Math.PI)%tau+tau)%tau-Math.PI;
    const left=wrap(angles[(i+1)%6]-ang)*.5,right=wrap(angles[(i+5)%6]-ang)*.5;
    const start=ang+left-.001, extent=right-left+.002;
    const wall=new T.Mesh(new T.CylinderGeometry(14.7,14.7,7.4,48,1,true,start,extent),mat(p[0],'wall'));
    wall.position.y=3.6;terrain.add(wall);
    const trim=new T.Mesh(new T.CylinderGeometry(14.64,14.66,.31,35,1,true,start,extent),mat(p[3],'wall'));trim.position.y=5.45;terrain.add(trim);
    const base=new T.Mesh(new T.CylinderGeometry(14.66,14.69,.245,35,1,true,start,extent),mat(p[3],'wall'));base.position.y=.16;terrain.add(base);
    const floor=new T.Mesh(new T.RingGeometry(4.8,14.66,42,1,Math.PI/2-start-extent,extent),mat(p[2],'floor'));floor.rotation.x=-Math.PI/2;terrain.add(floor);
    const canopy=new T.Mesh(new T.CircleGeometry(14.68,64,Math.PI/2-start-extent,extent),mat(p[3],'wall'));canopy.rotation.x=-Math.PI/2;canopy.position.y=6.82;terrain.add(canopy);
    const g=new T.Group();g.position.set(Math.sin(ang)*13.72,0,Math.cos(ang)*13.72);g.rotation.y=ang+Math.PI;terrain.add(g);
    platform(g,p);
    const phase=season[i];
    if(phase===0){
      strings(g,p,'lanterns');emblem(g,2.37,3.55,.22,p,0);
      foldHouse(g,2.95,3.1,1.38,'#977a73','#70627e',true);
      foldedTree(g,4.9,3.2,2.82,p[7],'#8e6d67');foldedTree(g,5.82,2.25,3.25,'#58766e','#a07c70');
      foldedTree(g,-4,2.76,2.71,p[7],'#8a6f68');foldedTree(g,-5.6,3.37,2.12,'#628b83','#9c7672');
      for(const [x,y,z,r] of [[5.2,4.46,.2,.43],[4.1,4.85,.41,.25],[-3,3.3,.21,.42],[-4.8,3.62,.25,.34],[.2,4.56,.13,.22]])snowflake(g,x,y,z,r,'#eae3dd');
      const stack=shadow(g,4.24,5.45,1.3,1);
      for(const [yy,s] of [[.48,.435],[1.02,.34],[1.44,.25]])tile(g,ellipse(0,0,s,s*.97),'#e7dedc',4.23,yy,5.32,.11);
      for(let j=0;j<2;j++)tile(g,ellipse(0,0,.026,.028),'#5c5158',4.14+j*.14,1.49,5.45,.02);
      tile(g,cut([[0,0],[.2,.035],[0,.06]]),'#cf885d',4.2,1.43,5.49);
      const winterBird=piece(g,'bird','#eac69a',-1.8,.63,4.54,.42);if(winterBird)winterBird.rotation.y=.28;
      piece(g,'mailbox','#a0645b',-2.1,.83,4.1,.56);piece(g,'mailpost','#96705e',-2.1,.39,4.1,.75);piece(g,'mailflag','#dc855d',-1.98,.96,4.24,.31);
    }else if(phase===1){
      strings(g,p,'flags');emblem(g,2.12,3.42,.3,p,1);
      foldHouse(g,4.48,2.3,1.07,'#b5906a','#ab655d',false);
      for(const [x,z,h,c] of [[-5,2.6,3.3,'#a3b77c'],[-3.5,2.2,2.8,'#d4af74'],[5.35,3.3,2.58,'#aab57b'],[6.1,2.6,2.8,'#c89572']])foldedTree(g,x,z,h,c,'#785b56',true);
      for(let j=0;j<8;j++){
        const x=-5.2+j*1.46,z=4.04+Math.sin(j*.52)*.98;
        const flower=piece(g,j%3===0?'flower':'grass',j%3===0?p[6]:'#829266',x,.35,z,.54+j*.018);
        if(flower){flower.rotation.y=j*.19;tweens.push([flower,flower.rotation.y,.09,j]);}
      }
      const left=piece(g,'gateLeft','#e9dab0',2.3,.72,4.84,1.55),right=piece(g,'gateRight','#e9dab0',3.28,.72,4.85,1.55);
      if(left)left.rotation.y=-.37;if(right)right.rotation.y=.32;
      const fly=piece(g,'butterfly','#f2bc9b',4.84,2.55,4.3,.62);if(fly)tweens.push([fly,fly.rotation.y,.68,i]);
      cloud(g,-1.3,4.14,.47,'#e9e3c6',.7);cloud(g,4.98,4.31,.35,'#ede2c4',.75);
      for(let k=0;k<7;k++){const x=4.6+(k%3)*.75+Math.sin(k)*.34;const y=2.78+(k%3)*.37+Math.sin(k*1.8)*.3;const flower=new T.Group();flower.position.set(x,y,1.47);g.add(flower);if(k%2===0)for(let j=0;j<5;j++){const a=j*tau/5;tile(flower,ellipse(Math.cos(a)*.15,Math.sin(a)*.15,.132,.132),j%2?'#e8bc9f':'#e8a5a5',0,0,.03,.024);}tile(flower,ellipse(0,0,.09,.09),'#f1cf8a',0,0,.074,.022);}
      for(let j=0;j<5;j++){const yy=.32+j*.24;for(let k=0;k<3;k++){const xx=6.05+k*.35-j*.12;tile(g,ellipse(0,0,.15,.13),['#dad39c','#e3ae8c','#c4c784'][j%3],xx,yy,3.88,.038);}}
      const ribbon=tile(g,ring(.57,.065),'#ebd8a5',4.74,2.42,.84,.023);ribbon.rotation.z=.23;
    }else if(phase===2){
      strings(g,p,'flags');emblem(g,2.25,3.56,.25,p,2);
      cloud(g,4.7,4.3,.82,'#f4e4bf',1.02);cloud(g,-4.7,4.03,.48,'#f1e3c3',.91);
      const sun=tile(g,ellipse(0,0,.73,.73),'#f3c669',5.23,3.92,.35,.052);
      for(let k=0;k<10;k++){const t=k*tau/10;stick(g,5.23+Math.cos(t)*.82,3.92+Math.sin(t)*.82,5.23+Math.cos(t)*.96,3.92+Math.sin(t)*.96,.38,.027,'#f3cc86');}
      foldHouse(g,5.04,3.21,1.33,'#cb9879','#b4776b',false);
      foldedTree(g,-5.93,4.32,3.14,'#9ab98a','#8d705a',true);
      const sail=tile(g,cut([[-.5,0],[.12,1.37],[.26,0]]),'#f1d696',4.16,.49,5.77,.034);sail.rotation.y=-.14;
      tile(g,cut([[-.63,.05],[.6,.05],[.33,-.13],[-.35,-.13]]),'#b57260',4.16,.48,5.82,.05);
      for(let j=0;j<9;j++){const xx=4.55+j*.32;stick(g,xx,.62,xx,1.08,4.62,.036,'#d7bd93');if(j>0)stick(g,xx-.32,.94,xx,.94,4.62,.04,'#dec7a5');}
      for(let j=0;j<4;j++){
        const c=tile(g,ellipse(0,0,1.65-j*.16,.59-j*.044),[p[3],p[0],p[1],p[4]][j],3.3+j*.32,.29+j*.028,4.1,.039);
        c.rotation.x=-Math.PI/2;
      }
      for(const [name,x,y,z,s,c] of [['fish',3.32,.5,4.03,.6,'#eec572'],['starfish',3.65,.56,5.82,.52,'#ba7b63'],['seahorse',4.9,.82,3.8,.68,'#dfb984']])piece(g,name,c,x,y,z,s);
      for(const [x,z,s] of [[-4.9,2.54,2.5],[5.93,3.06,3.05]])foldedTree(g,x,z,s,'#9cac81','#927761',true);
    }else{
      strings(g,p,'lanterns');emblem(g,2.27,3.49,.27,p,3);
      for(const [x,z,h,c] of [[-5.4,3,3,'#b27b64'],[-3.8,2.4,2.8,'#dbaf72'],[4.9,3.3,3.05,'#ba785e'],[6,2.6,3,'#cd9a69']])foldedTree(g,x,z,h,c,'#785655',true);
      for(let j=0;j<8;j++){const x=1.9+Math.sin(j*.4)*.35,y=.23+j*.135;const o=new T.Mesh(new T.BoxGeometry(1.65-j*.067,.12,.94),mat([p[5],p[6],p[7],p[1]][j%4]));o.position.set(x,y,4.4);o.rotation.y=Math.sin(j)*.085;g.add(o);}
      cloud(g,4.8,4.05,.63,'#edcdb3',.61);
    }
    for(let j=0;j<32;j++){
      const x=(fresh()-.5)*13,z=3.5+fresh()*2.72,leaf=tile(g,ellipse(0,0,.037+fresh()*.06,.023+fresh()*.039),[p[6],p[5],p[4],p[7]][j%4],x,.30+fresh()*.017,z,.015);
      leaf.rotation.x=-Math.PI/2;leaf.rotation.z=fresh()*tau;
    }
  }
  const center=new T.Mesh(new T.CircleGeometry(4.84,96),mat('#d5b487','floor'));center.rotation.x=-Math.PI/2;center.position.y=-.002;terrain.add(center);
  const flyer=new T.Group(),wingA=new T.Group(),wingB=new T.Group();
  scene.add(flyer); flyer.add(wingA,wingB);
  tile(flyer,cut([[-.60,.04],[.05,-.25],[.41,.06],[.83,.01],[.48,.33],[.31,.47],[.02,.25],[-.15,.24]]),'#f0be7b',0,0,0,.035);
  tile(flyer,cut([[.38,.33],[.7,.42],[.9,.27],[.66,.18]]),'#f4d8a5',0,0,.008,.029);
  tile(flyer,ellipse(.635,.324,.031,.037),'#605061',0,0,.051,.01);
  tile(wingA,cut([[.25,.07],[-.67,.74],[-.93,1.28],[-.16,1.01],[.45,.44]]),'#f7e0aa',0,.04,.09,.026);
  tile(wingB,cut([[.19,.1],[-.37,.52],[-.62,.77],[.08,.64],[.48,.38]]),'#d99079',0,0,-.028,.026);
  const flyShadow=shadow(scene,0,0,1.5,.68);
  const pos=new T.Vector3(), side=new T.Vector3(), down=new T.Vector3();
  let origin=chapter(),period=stops[origin],from=period,to=period,frame=0,start=0,active=false,w=1,h=1,px=0,py=0,last=0,worldVisible=true,raf=0;
  const smooth=(u)=>u*u*(3-2*u), loop=(n)=>((n%1)+1)%1;
  function travel(i,dir=0,instant=false){
    const dest=stops[i];
    origin=i;
    if(instant||noMotion.matches){period=dest;from=dest;to=dest;active=false;paint(performance.now());return;}
    start=performance.now(); from=period;
    const shift=loop(dest-period+.5)-.5;
    to=period+(dir&&Math.sign(shift)!==dir?shift+dir:shift);active=true;
    wake();
  }
  function resize(){
    const p=canvas.parentElement.getBoundingClientRect();w=p.width;h=p.height;
    if(!w||!h)return;
    engine.setSize(w,h,false);camera.aspect=w/h;camera.fov=w<620?57:46;camera.updateProjectionMatrix();
    paint(performance.now());
  }
  function frameAt(t){
    curves.cameraPathCurve.getPointAt(loop(period),actual);
    curves.cameraLookAtCurve.getPointAt(loop(period),target);
    target.y=0;target.normalize();
    const strength=w<620?.39:.46, v=noMotion.matches?0:1;
    pos.set(actual.x*strength,2.12+(actual.y-1.66)*.18,actual.z*strength);
    pos.addScaledVector(target,w<620?4.78:5.95); side.set(target.z,0,-target.x);
    pos.addScaledVector(side,px*.29*v);
    camera.position.copy(pos);
    aim.copy(target).multiplyScalar(12);
    aim.addScaledVector(side,(w<620?.3:-.51)+px*.8*v);
    aim.y=(w<620?2.33:2.84)+py*.39*v;
    camera.lookAt(aim);
  }
  function paint(now){
    const shade=(document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&dark.matches))?.78:1;
    key.intensity=1.13*shade;fill.intensity=.57*shade;
    const u=active?Math.min(1,(now-start)/930):1;
    if(active){period=from+(to-from)*smooth(u);if(u===1){period=loop(to);active=false;}}
    frameAt(now);
    const unit=(w<620?.47:.59), t=now*.001;
    flyer.scale.setScalar(unit);
    const movement=active?Math.sin(Math.PI*u):0;
    const across=active?(u-.5)*(to>=from?1:-1)*6:(w<620?.56:1.58);
    const x=active?across:(w<620?.83:1.62);
    const y=active?-.25+movement*.48:(w<620?.38:.38)+Math.sin(t*2)*.09;
    down.set(0,1,0).applyQuaternion(camera.quaternion);
    side.set(1,0,0).applyQuaternion(camera.quaternion);
    camera.getWorldDirection(vector);
    flyer.position.copy(camera.position).addScaledVector(vector,w<620?5.45:5.15).addScaledVector(side,x).addScaledVector(down,y);
    flyer.quaternion.copy(camera.quaternion);flyer.rotateZ(active?(to>=from?1:-1)*(.18-.43*u):.03);
    wingA.rotation.y=noMotion.matches?.15:Math.sin(t*(active?15:4.4))*.55;
    wingB.rotation.y=-wingA.rotation.y*.73;
    flyer.visible=true;flyShadow.visible=false;
    if(!noMotion.matches)for(const [o,b,s,i] of tweens)o.rotation.y=b+Math.sin(t*1.5+i)*s;
    engine.render(scene,camera);
    canvas.dataset.ready='true';
  }
  function tick(time){
    raf=0;if(document.hidden||(!worldVisible&&!active))return;
    if(time-last>34||active){paint(time);last=time;}
    if((!noMotion.matches&&worldVisible)||active)wake();
  }
  function wake(){if(!raf)raf=requestAnimationFrame(tick);}
  window.addEventListener('resize',resize,{passive:true});
  trail.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||noMotion.matches)return;
    const rect=canvas.getBoundingClientRect();px=(e.clientX-rect.left)/w-.5;py=.5-(e.clientY-rect.top)/h;wake();
  },{passive:true});
  trail.addEventListener('scroll',()=>{
    worldVisible=trail.scrollTop<trail.clientHeight*.93;
    if(worldVisible)wake();
  },{passive:true});
  addEventListener('visibilitychange',wake);
  new MutationObserver(()=>{paint(performance.now());wake();}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  noMotion.addEventListener('change',()=>travel(origin,0,true));
  dark.addEventListener('change',()=>paint(performance.now()));
  const box=new ResizeObserver(resize);box.observe(canvas.parentElement);
  canvas.addEventListener('webglcontextlost',()=>{cancelAnimationFrame(raf);canvas.removeAttribute('data-ready');},{once:true});
  resize();wake();
  return {travel};
}
