'use strict';
// Bird-flock renderer adapted from the public "偶然之鱼" reference by 王志铭.
// The original contour is only a sampling field. No part of it is painted into the scene.
const leviathan='M51 154 C104 179 175 130 230 223 Q248 261 274 279 C339 289 417 245 462 214 Q482 198 506 186 C520 169 510 162 499 153 Q526 150 546 166 C674 111 751 84 850 93 C929 90 972 54 1092 60 Q1174 59 1165 88 C1161 116 1127 170 1091 196 C1023 257 902 292 822 304 Q796 312 780 315 Q755 339 685 371 C634 392 599 434 531 474 C519 478 504 480 489 487 C481 485 482 478 490 461 Q508 393 605 331 C528 338 498 327 453 325 Q336 306 278 315 C240 326 235 389 176 410 Q98 429 45 475 Q55 416 85 376 Q117 329 178 315 Q214 307 232 293 C133 292 85 227 51 154Z';
function murmur(canvas){
 let seed=8716;const rnd=()=>(seed=seed*16807%2147483647)/2147483647, bell=()=>rnd()+rnd()+rnd()+rnd()-2;
 const {min,max,sin,cos,PI,sqrt,pow,exp,abs,floor}=Math;
 const field=document.createElement('canvas');field.width=1200;field.height=530;
 const g=field.getContext('2d',{willReadFrequently:true}),p=new Path2D(leviathan);
 g.fillStyle='#fff';g.fill(p);g.save();g.clip(p);
 function pen(s,width,colour){g.lineWidth=width;g.strokeStyle=colour;g.stroke(new Path2D(s))}
 pen('M857 197 C932 183 1036 145 1159 74',9,'#0e0e0e');
 pen('M815 289 C891 290 1106 184 1138 121',25,'#727272');
 for(let i=0;i<11;i++)pen('M'+(747+i*11)+' '+(289+i*3)+' Q995 '+(240+i*3)+' '+(1116+i*4)+' '+(101+i*2),3,'#191919');
 pen('M508 477 Q641 302 776 275 M622 334 Q713 277 791 263',8,'#464646');
 pen('M110 188 Q194 195 252 293 M98 415 Q155 333 247 308',5,'#222');
 g.fillStyle='#111';g.beginPath();g.ellipse(900,194,15,9,-.4,0,PI*2);g.fill();
 g.restore();const data=g.getImageData(0,0,1200,530).data;
 const flock=[],foreign=[];
 function add(x,y,z,w,k,f){flock.push(x,y,z,w,k,rnd()*6.28,rnd(),f)}
 const total=15500;
 for(let n=0;n<total;){
  let x=rnd()*1200,y=rnd()*530,i=(floor(x)+1200*floor(y))*4;
  const a=data[i]/255;
  if(a===0||rnd()>a)continue;
  const sh=sin(x*.023+y*.026+sin(y*.083)*.5)+sin(x*.008+y*.025)+.55*cos(x*.009-y*.034);
  if(sh<-.55&&rnd()<.46)continue;
  let z=bell()*.55,slip=rnd(),j=slip<.68?2.6:slip<.95?10:28;
  const w=(4.22+rnd()**1.8*8.6+z*1.9)*(1+.14*Math.exp(-((x-710)**2/155000+(y-201)**2/5800)));
  add(x+bell()*j,y+bell()*j,z,w,slip<.81?0:1,rnd());n++
 }
 for(let i=0;i<1320;i++){
  const u=rnd(),t=rnd(),r=sin(u*PI*2);
  const x=u*1610-230, y=245-150*u+98*r+sin(9*u)*71+bell()*(77+118*t);
  add(x,y,bell(),2+14*rnd()**3,2,t);
 }
 for(let i=0;i<76;i++){
  const up=i%2===0;
  add(rnd()*1780-310,up?rnd()*212-74:385+190*rnd(),1.1+rnd()*.8,11+18*rnd()**2,3,rnd());
 }
 for(let i=0;i<14;i++)add(0,0,1.7,22+(i%3)*20,4,(i+.5)/14);
 const attrs=new Float32Array(flock),num=attrs.length/8;
 // Move the school in two slipping streams along the gesture. Each bird samples
 // the same short path at its own delay. Calculate once per instance (not per
 // wing vertex), so the 2D and instanced versions share the same turning field.
 const drift=new Float32Array(num*3);
 let fx=.966,fy=-.259,stirring=false;
 function slipstream(W,H,s,center,t,rot,x,y,near,trail){
  const live=near>.001;
  if(!live){
   if(!stirring)return false;
   stirring=false;drift.fill(0);return true
  }
  const A=trail?.[0]||[x,y,1],B=trail?.[1]||A,C=trail?.[2]||B;
  const ax=A[0]*W,ay=A[1]*H,bx=B[0]*W,by=B[1]*H,cx=C[0]*W,cy=C[1]*H;
  const width=min(185,max(48,s*125)),tx=ax-.62*bx-.38*cx,ty=ay-.62*by-.38*cy;
  const len=sqrt(tx*tx+ty*ty),speed=min(1,len/width);
  // Keep the tangent at the end of a stroke; drifting to the default axis
  // as the pen stops would turn the eddy in place.
  if(len>width*.035){fx=tx/len;fy=ty/len}
  else if(!stirring){fx=.966;fy=-.259}
  stirring=true;
  const gx=bx-cx,gy=by-cy,old=sqrt(gx*gx+gy*gy);
  const bend=old>width*.04?max(-.8,min(.8,(fx*gy-fy*gx)/old)):0;
  const rx=cos(rot)*s,ry=sin(rot)*s,ox=.5*W,oy=H*center;
  const left=min(ax,bx,cx)-3*width,right=max(ax,bx,cx)+3*width,
        top=min(ay,by,cy)-3*width,bottom=max(ay,by,cy)+3*width;
  drift.fill(0);
  for(let i=0,j=0;i<attrs.length;i+=8,j+=3){
   const k=attrs[i+4];if(k>1.5)continue;
   const X=attrs[i],Y=attrs[i+1],z=attrs[i+2],a=attrs[i+5],b=attrs[i+6],d=attrs[i+7];
   const tail=max(0,(440-X)/370),bodyY=Y-252+tail*tail*47*sin(t*.76-X*.005);
   const u=(X-600)*rx-bodyY*ry+ox-44*(x-.5)*z,v=(X-600)*ry+bodyY*rx+oy-30*(y-.5)*z;
   if(u<left||u>right||v<top||v>bottom)continue;
   // A small school overshoots the turn. Some stragglers pass right through.
   const lag=min(1,max(0,.065+.86*d*d-.11*z)),lo=1-lag;
   const w0=lo*lo,w1=2*lag*lo,w2=lag*lag;
   const dx=(u-w0*ax-w1*bx-w2*cx)/width,dy=(v-w0*ay-w1*by-w2*cy)/width;
   const warp=bend*lag;
   const rx1=fx-warp*fy,ry1=fy+warp*fx;
   const along=dx*rx1+dy*ry1,across=dy*rx1-dx*ry1;
   if(abs(along)>2.8||abs(across)>1.75)continue;
   const ripple=sin(3.7*along-.91*t+z*.76),side=across+.15*ripple+.16*z+.09*sin(a+t*.68)-.09;
   const reach=along*(along<0?.68:.97)-.14*z+.13*ripple,flank=side*(1.46-.34*b);
   const pressure=near*(.47+.53*(w0*A[2]+w1*B[2]+w2*C[2]))*exp(-reach*reach-flank*flank);
   if(pressure<.006)continue;
   const split=side/(abs(side)+.09),drive=pressure*(.63+.31*speed)*(.47+.9*b)*(d<.105?.19:1);
   const bank=drive*(split+.28*ripple+.16*sin(6.1*along+3*t+a)-.14);
   const slip=drive*(.22+.49*speed-.48*side+.27*cos(t*1.35+along*3.2+a)-.41*lag);
   drift[j]=width*(rx1*slip-ry1*bank);
   drift[j+1]=width*(ry1*slip+rx1*bank);
   drift[j+2]=.75*bank+.22*drive*sin(a);
  }
  return true
 }
 // Individual folded wings. x points along the flight path, y is the span.
 const tris=[];
 function poly(a,b,c){tris.push(...a,...b,...c)}
 for(const s of [-1,1]){
  const head=[.38,0,.035],tail=[-.36,0,-.024],belly=[-.02,.096*s,0],root=[.092,0,0],joint=[.11,.48*s,.13],elbow=[-.16,.43*s,.092],tip=[-.24,s,-.059];
  poly(head,tail,belly);poly(tail,root,[-.51,.13*s,-.01]);
  poly([-.18,0,0],root,joint);poly([-.18,0,0],joint,elbow);poly(elbow,joint,tip);
  poly(tip,[-.2,.59*s,.04],elbow)
 }
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:false,stencil:false,preserveDrawingBuffer:true});
 const inst=gl&&gl.getExtension('ANGLE_instanced_arrays');
 let prog,uni={},draw;
 if(inst)try{
  const VS='precision highp float;\n'+
  'attribute vec3 wing;attribute vec3 drift;attribute vec4 pos;attribute vec4 state;uniform vec4 screen;uniform vec4 play;uniform vec4 hand;uniform vec2 blast;varying mediump vec4 shade;\n'+
  'void main(){\n'+
  'float t=play.x, e=play.y, r=play.z;float k=state.x,a=state.y,b=state.z,d=state.w;float z=pos.z;vec2 m=pos.xy;float tail=clamp((440.-m.x)/370.,0.,1.);\n'+
  'float sway=sin(t*.76-m.x*.005);float phase=t*(.65+b*.8)+a;float v=sin(phase);float longwave=cos(m.x*.009+m.y*.011-t*.62);float bend=sin(t*.85+m.y*.012+m.x*.006);\n'+
  'm.y+=tail*tail*(47.*sway+11.*(m.y-290.)*.01*sin(.9*t))+9.*longwave+6.*sin(.56*t)+bend*5.;\n'+
  'm.x+=longwave*8.+10.*sin(.42*t+a*.08)+22.*tail*sin(t*.79);m+=vec2(v,cos(phase))*(k<.5?5.5:13.);float aBird=1.;\n'+
  'if(k>1.5){m.x=mod(pos.x+330.+t*(19.+b*46.),1900.)-330.;m.y+=sin(t*.49+a)*37.+z*19.;aBird=.59+b*.41;}\n'+
  'if(k>3.5){float q=fract(t*.038+d);m.x=q*2170.-491.;m.y=243.+(b-.49)*704.+sin(q*5.3+a)*117.;aBird=smoothstep(.0,.12,q)*(1.-smoothstep(.88,1.,q));}\n'+
  'm+=vec2(-44.*(hand.x-.5),-30.*(hand.y-.5))*z;\n'+
  'vec2 point=(m-vec2(600.,252.))*screen.z;float rot=play.w;mat2 turn=mat2(cos(rot),sin(rot),-sin(rot),cos(rot));point=turn*point;\n'+
  'point+=vec2(screen.x*.5,screen.y*screen.w)+drift.xy;\n'+
  "float w=pos.w;\nfloat wave=max(-e,0.)*(1.55-.68*b);\nfloat burst=clamp(wave+.86*r,0.,1.3);\nvec2 away=point-screen.xy*blast;\npoint+=burst*(vec2(cos(a+t*.47),sin(a+t*.47))*sqrt(d)*.31*screen.xy+vec2(.05,-.19)*screen.yy+away*vec2(.67,.58));\nfloat fold=smoothstep(.15*b,.78+.18*b,e);\nfloat crosswind=sin(fold*3.14159);\nif(e>0.){\n bool tall=screen.x<screen.y;\n float u=min(screen.x/(tall?1580.:1910.),screen.y/1390.);\n vec2 samplePoint=mat2(.996304,-.085894,.085894,.996304)*pos.xy-vec2(630.,290.);\n vec2 anchor=mat2(.999388,-.034993,.034993,.999388)*samplePoint*u+screen.xy*(tall?vec2(.47,.55):vec2(.54,.509));\n vec2 curl=vec2(40.+cos(a)*55.+32.*sin(pos.y*.025+8.*e),-47.+40.*sin(a)+27.*sin(pos.x*.015+4.*e));\n if(k<1.5){point=mix(point,anchor,fold)+u*crosswind*curl;}\n else{point+=screen.xy*fold*vec2((b-.34)*1.3,-.77-d*.42);}\n}\nw*=1.+min(1.,-min(e,0.))*(.61+d*1.8)+r*d*.61;\nw*=1.+.12*crosswind-.91*fold;\n\n"+
  'float bank=-.23+.37*sin(a+phase*.43)-.25*tail+drift.z+burst*.68*cos(a);float beat=sin(t*(4.6+4.5*b)+a);float reach=abs(wing.y);\n'+
  'float c=cos(bank),s=sin(bank);float lift=wing.z+beat*(reach*.49+reach*reach*.59);float cant=sin(phase*.39)*.43+z*.28;\n'+
  'vec2 form=vec2(wing.x+wing.y*(.68+.19*cant)-.23*reach*beat,-lift+cant*wing.y);form=mat2(c,s,-s,c)*form;\n'+
  'point+=form*max(1.4,w*max(screen.z,.426))*.75;\n'+
  'float fade=(1.-smoothstep(.46+.32*b,.99,abs(e)))*mix(1.,.18,fold*fold)*mix(smoothstep(.035,.175,point.y/screen.y),1.,smoothstep(1.,1.9,3.-k)+0.);shade=vec4(.026+.04*b,.019+.016*b,.018+.019*b,(.83+.16*d)*aBird*fade);\n'+
  'gl_Position=vec4(point/screen.xy*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}';
  const FS='precision mediump float;varying mediump vec4 shade;void main(){gl_FragColor=vec4(shade.rgb*shade.a,shade.a);}';
  const shader=(type,s)=>{const x=gl.createShader(type);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x};
  prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,VS));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
  function attribute(key,len,stride,off,rate){const a=gl.getAttribLocation(prog,key);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,len,gl.FLOAT,false,stride,off);inst.vertexAttribDivisorANGLE(a,rate)}
  function bind(d){const q=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,q);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW)}
  bind(new Float32Array(tris));attribute('wing',3,12,0,0);bind(attrs);attribute('pos',4,32,0,1);attribute('state',4,32,16,1);
  const stream=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,stream);gl.bufferData(gl.ARRAY_BUFFER,drift,gl.DYNAMIC_DRAW);attribute('drift',3,12,0,1);
  for(const k of ['screen','play','hand','blast'])uni[k]=gl.getUniformLocation(prog,k);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  draw=(W,H,s,center,t,e,hit,rot,x,y,near,bx,by,changed)=>{
    if(changed){gl.bindBuffer(gl.ARRAY_BUFFER,stream);gl.bufferSubData(gl.ARRAY_BUFFER,0,drift)}
    gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform4f(uni.screen,W,H,s,center);gl.uniform4f(uni.play,t,e,hit,rot);gl.uniform4f(uni.hand,x,y,near,0);gl.uniform2f(uni.blast,bx,by);
    inst.drawArraysInstancedANGLE(gl.TRIANGLES,0,tris.length/3,num)
  }
 }catch(error){console.warn('Canvas flock',error.message)}
 if(!draw){
  if(gl){const copy=document.createElement('canvas');copy.className=canvas.className;canvas.replaceWith(copy);canvas=copy}
  const c=canvas.getContext('2d');
  draw=(W,H,s,center,t,e,hit,rot,x,y,near,bx,by)=>{
   c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);c.clearRect(0,0,W,H);
   c.fillStyle='#100803';c.globalAlpha=1-max(0,(abs(e)-.51)/.49);c.beginPath();
   for(let i=0;i<attrs.length;i+=8){
    let X=attrs[i],Y=attrs[i+1],Z=attrs[i+2],L=attrs[i+3],k=attrs[i+4],a=attrs[i+5],b=attrs[i+6];
    if(k>3)continue;
    Y+=sin(t*.69-X*.005)*max(0,1-X/440)*35+sin(X*.009+Y*.015-t*.52)*10;
    X=k<2?X+cos(t+a)*8:(X+330+t*(16+b*38))%1900-330;
    const xx=(X-600)*s,yy=(Y-252)*s;
    let u=xx*cos(rot)-yy*sin(rot)+W*.5,v=yy*cos(rot)+xx*sin(rot)+H*center;
    const h=hit+max(0,-e),j=(i>>3)*3;u+=drift[j];v+=drift[j+1];
    u+=h*((u-bx*W)*.85+cos(a+t*.47)*W*.31);
    v+=h*((v-by*H)*.73+sin(a+t*.47)*H*.31-H*.21);
    const phase=min(1,max(0,(e-.12*b)/.79)),morph=phase*phase*(3-2*phase);
    if(morph>0){
      const ds=min(W/(W<H?1580:1910),H/1390),B=attrs[i]*.9963+attrs[i+1]*.0859-630,C=attrs[i+1]*.9963-attrs[i]*.0859-290;
      const tu=W*(W<H?.47:.54)+ds*(.99939*B+.03499*C),tv=H*(W<H?.55:.509)+ds*(-.03499*B+.99939*C);
      const up=sin(morph*PI);
      if(k<2){u+=(tu-u)*morph+ds*up*(55*sin(a)+39);v+=(tv-v)*morph+ds*up*(41*cos(a)-53)}
      else {u+=morph*W*(b-.44);v-=morph*H*.84}
    }
    const size=L*max(.38,s)*.65*(1-.87*morph),fl=sin(t*(4+b*5)+a)*size;
    const lean=drift[j+2]*size;c.moveTo(u-size*.83,v-fl-.83*lean);c.lineTo(u+.24*size,v);c.lineTo(u+.5*size,v-fl*.88+.5*lean);c.lineTo(u,v+.31*size);
   }c.fill()
  }
 }
 const run=(W,H,dpr,t,e,hit,x,y,near,bx,by,trail)=>{
  const w=round(W*dpr),h=round(H*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const slim=W/H<.92,s=min(W/(slim?1195:1470),H/850),center=slim?.422:.405,rot=slim?-.30:-.061;
  const changed=slipstream(W,H,s,center,t,rot,x,y,near,trail);
  draw(W,H,s,center,t,e,hit,rot,x,y,near,bx,by,changed)
 };
 function round(x){return Math.max(1,Math.round(x))}
 run.element=canvas;return run
}
