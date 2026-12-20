/* QuitarFondo — saca el fondo de una foto de ropa 100% en el navegador, gratis.
   Modelo: U²-Netp (Apache-2.0, 4.6 MB) corriendo con onnxruntime-web (MIT) en WebAssembly.
   MatIAs Soluciones Inteligentes */
(function(){
"use strict";
var BASE=new URL("bg/",document.baseURI).href;
var S=320, MAXSIDE=1024;
var sessP=null;

function loadScript(src){return new Promise(function(ok,ko){
  if(window.ort)return ok();
  var s=document.createElement("script");s.src=src;s.async=true;s.onload=function(){ok()};s.onerror=function(){ko(new Error("script"))};document.head.appendChild(s)})}

function fetchProgress(url,onp){
  return fetch(url).then(function(r){
    if(!r.ok)throw new Error("http "+r.status);
    var tot=+r.headers.get("content-length")||4574861;
    if(!r.body||!r.body.getReader)return r.arrayBuffer();
    var rd=r.body.getReader(),got=0,parts=[];
    function pump(){return rd.read().then(function(x){
      if(x.done){var b=new Uint8Array(got),o=0;parts.forEach(function(p){b.set(p,o);o+=p.length});return b.buffer}
      parts.push(x.value);got+=x.value.length;if(onp)onp(Math.min(1,got/tot));return pump()})}
    return pump();
  });
}

/* Precarga el motor + modelo (se llama al abrir la hoja, así al elegir la foto ya está listo) */
function warm(onp){
  if(sessP)return sessP;
  sessP=loadScript(BASE+"ort.wasm.min.js").then(function(){
    var ort=window.ort;
    ort.env.wasm.wasmPaths=BASE;
    // con COOP/COEP (vercel.json) Chrome habilita hilos: 2-4x más rápido; si no, 1 hilo
    ort.env.wasm.numThreads=window.crossOriginIsolated?Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2))):1;
    ort.env.wasm.proxy=false;
    return fetchProgress(BASE+"u2netp.onnx",onp).then(function(buf){
      return ort.InferenceSession.create(buf,{executionProviders:["wasm"],graphOptimizationLevel:"all"});
    });
  });
  sessP.catch(function(){sessP=null});
  return sessP;
}

function toCanvas(file){
  var drawIt=function(src,w,h){
    var k=Math.min(1,MAXSIDE/Math.max(w,h)),c=document.createElement("canvas");
    c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
    var x=c.getContext("2d");x.imageSmoothingQuality="high";x.drawImage(src,0,0,c.width,c.height);return c};
  if(window.createImageBitmap){
    return createImageBitmap(file,{imageOrientation:"from-image"}).then(function(b){var c=drawIt(b,b.width,b.height);b.close&&b.close();return c})
      .catch(function(){return viaImg()});
  }
  return viaImg();
  function viaImg(){return new Promise(function(ok,ko){var u=URL.createObjectURL(file),im=new Image();
    im.onload=function(){var c=drawIt(im,im.naturalWidth,im.naturalHeight);URL.revokeObjectURL(u);ok(c)};
    im.onerror=function(){URL.revokeObjectURL(u);ko(new Error("decode"))};im.src=u})}
}

/* deja solo las manchas grandes (saca clavos, enchufes, pelusas) */
function cleanMask(m){
  var n=S*S,lab=new Int32Array(n),areas=[0],st=new Int32Array(n),cur=0;
  for(var i=0;i<n;i++){
    if(m[i]<.5||lab[i])continue;
    cur++;var top=0,a=0;st[top++]=i;lab[i]=cur;
    while(top){var p=st[--top];a++;var x=p%S,y=(p/S)|0;
      if(x>0&&!lab[p-1]&&m[p-1]>=.5){lab[p-1]=cur;st[top++]=p-1}
      if(x<S-1&&!lab[p+1]&&m[p+1]>=.5){lab[p+1]=cur;st[top++]=p+1}
      if(y>0&&!lab[p-S]&&m[p-S]>=.5){lab[p-S]=cur;st[top++]=p-S}
      if(y<S-1&&!lab[p+S]&&m[p+S]>=.5){lab[p+S]=cur;st[top++]=p+S}}
    areas.push(a);
  }
  var big=0;for(var k=1;k<areas.length;k++)if(areas[k]>big)big=areas[k];
  if(!big)return 0;
  // dilata la etiqueta "buena" 4px para conservar el borde suave
  var keep=new Uint8Array(n);for(i=0;i<n;i++)if(lab[i]&&areas[lab[i]]>=big*.06)keep[i]=1;
  for(var r=0;r<4;r++){var nk=keep.slice();for(i=0;i<n;i++){if(keep[i])continue;var x2=i%S;
    if((x2>0&&keep[i-1])||(x2<S-1&&keep[i+1])||(i>=S&&keep[i-S])||(i<n-S&&keep[i+S]))nk[i]=1}keep=nk}
  for(i=0;i<n;i++)if(!keep[i])m[i]=0;
  return big/n;
}

function run(file,onp){
  var t0=performance.now();
  return Promise.all([toCanvas(file),warm(onp)]).then(function(r){
    var src=r[0],sess=r[1],ort=window.ort,W=src.width,H=src.height;
    // entrada 320x320 normalizada como en U²-Net
    var c=document.createElement("canvas");c.width=c.height=S;var cx=c.getContext("2d");cx.drawImage(src,0,0,S,S);
    var d=cx.getImageData(0,0,S,S).data,mx=1;for(var i=0;i<d.length;i+=4){if(d[i]>mx)mx=d[i];if(d[i+1]>mx)mx=d[i+1];if(d[i+2]>mx)mx=d[i+2]}
    var f=new Float32Array(3*S*S),mean=[.485,.456,.406],sd=[.229,.224,.225];
    for(var p=0,j=0;p<S*S;p++,j+=4){for(var ch=0;ch<3;ch++)f[ch*S*S+p]=(d[j+ch]/mx-mean[ch])/sd[ch]}
    var feeds={};feeds[sess.inputNames[0]]=new ort.Tensor("float32",f,[1,3,S,S]);
    return sess.run(feeds).then(function(out){
      var o=out[sess.outputNames[0]].data,lo=Infinity,hi=-Infinity;
      for(i=0;i<o.length;i++){if(o[i]<lo)lo=o[i];if(o[i]>hi)hi=o[i]}
      var m=new Float32Array(S*S);for(i=0;i<S*S;i++)m[i]=(o[i]-lo)/((hi-lo)||1);
      var cov=cleanMask(m);
      if(cov<.015||cov>.96)throw new Error("mask");
      // máscara -> alfa a tamaño real (escalado suave) + curva para borde nítido sin halo
      var mc=document.createElement("canvas");mc.width=mc.height=S;var mcx=mc.getContext("2d"),md=mcx.createImageData(S,S);
      for(i=0;i<S*S;i++){md.data[i*4+3]=Math.round(m[i]*255)}mcx.putImageData(md,0,0);
      var ac=document.createElement("canvas");ac.width=W;ac.height=H;var acx=ac.getContext("2d");acx.imageSmoothingQuality="high";acx.drawImage(mc,0,0,W,H);
      var A=acx.getImageData(0,0,W,H).data,sx=src.getContext("2d"),img=sx.getImageData(0,0,W,H),px=img.data;
      var x0=W,y0=H,x1=-1,y1=-1;
      for(var y=0;y<H;y++)for(var x=0;x<W;x++){var q=(y*W+x)*4,a=A[q+3]/255;
        if(a<=.3)a=0;else if(a>=.7)a=1;else{a=(a-.3)/.4;a=a*a*(3-2*a)}
        var v=Math.round(a*255);px[q+3]=v;
        if(v>24){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
      if(x1<0)throw new Error("empty");
      sx.putImageData(img,0,0);
      var cw=x1-x0+1,chh=y1-y0+1,cut=document.createElement("canvas");cut.width=cw;cut.height=chh;
      cut.getContext("2d").drawImage(src,x0,y0,cw,chh,0,0,cw,chh);
      return {canvas:cut,ms:Math.round(performance.now()-t0)};
    });
  });
}

window.QuitarFondo={warm:warm,run:run};
})();
