// v17 dark palette generator: run in the browser on a live page (v16 rs-dark rules removed), as GEN(document).
// Output lines with url( were dropped; then EXTRA: html.rs-dark{color-scheme:dark} and a soft step-text line rule.
(function(doc){
function srgbToLin(x){return x<=0.04045?x/12.92:Math.pow((x+0.055)/1.055,2.4)}
function linToSrgb(x){return x<=0.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-0.055}
function toOk(r,g,b){r=srgbToLin(r);g=srgbToLin(g);b=srgbToLin(b);
var l=Math.cbrt(0.4122214708*r+0.5363325363*g+0.0514459929*b),m=Math.cbrt(0.2119034982*r+0.6806995451*g+0.1073969566*b),s=Math.cbrt(0.0883024619*r+0.2817188376*g+0.6299787005*b);
var L=0.2104542553*l+0.7936177850*m-0.0040720468*s,a=1.9779984951*l-2.4285922050*m+0.4505937099*s,bb=0.0259040371*l+0.7827717662*m-0.8086757660*s;
return [L,Math.hypot(a,bb),Math.atan2(bb,a)]}
function fromOk(L,C,h){var a=C*Math.cos(h),b=C*Math.sin(h);
var l=L+0.3963377774*a+0.2158037573*b,m=L-0.1055613458*a-0.0638541728*b,s=L-0.0894841775*a-1.2914855480*b;l=l*l*l;m=m*m*m;s=s*s*s;
return [4.0767416621*l-3.3077115913*m+0.2309699292*s,-1.2684380046*l+2.6097574011*m-0.3413193965*s,-0.0041960863*l-0.7034186147*m+1.7076147010*s].map(linToSrgb)}
function inG(c){return c.every(function(x){return x>=-0.001&&x<=1.001})}
function okToHex(L,C,h,a){var c=fromOk(L,C,h),n=0;while(!inG(c)&&n<30){C*=0.9;c=fromOk(L,C,h);n++}
c=c.map(function(x){return Math.round(Math.max(0,Math.min(1,x))*255)});
if(a!=null&&a<1)return 'rgba('+c.join(',')+','+(+a.toFixed(3))+')';
return '#'+c.map(function(x){return ('0'+x.toString(16)).slice(-2)}).join('').toUpperCase()}
function parse(t){t=t.trim().toLowerCase();var m;
if(t==='white')return [1,1,1,1];if(t==='black')return [0,0,0,1];
if((m=t.match(/^#([0-9a-f]{3,8})$/))){var h=m[1];if(h.length<=4)h=h.split('').map(function(x){return x+x}).join('');
return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255,h.length>6?parseInt(h.slice(6,8),16)/255:1]}
if((m=t.match(/^rgba?\(([^)]*)\)$/))){var p=m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);return [p[0]/255,p[1]/255,p[2]/255,p.length>3?p[3]:1]}
return null}
var PAGE={'#fff9f1':1,'#fbfaf7':1};
function map(tok,kind){var c=parse(tok);if(!c)return tok;var o=toOk(c[0],c[1],c[2]),L=o[0],C=o[1],h=o[2],a=c[3],nL=L,nC=C;
if(kind==='bg'){
 if(PAGE[tok.trim().toLowerCase()]){nL=0.255;nC=0.012;h=1.1}
 else if(L>=0.8){nL=0.24+(L-0.8)*0.42;nC=Math.max(Math.min(C*0.45,0.03),0.008);if(C<0.004)h=1.1}
 else if(L<0.45){nL=Math.max(L,0.2)} 
}else if(kind==='bd'){
 if(L>=0.8){nL=0.33+(1-L)*0.3;nC=Math.min(C*0.5,0.03)}
}else{
 if(L>=0.8){nL=Math.min(L,0.93)}
 else{nL=0.97-L*0.55;if(C<0.03)nC=Math.min(C,0.015)}
}
return okToHex(nL,nC,h,a)}
var COLRE=/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\bwhite\b|\bblack\b/g;
var root=getComputedStyle(doc.documentElement);
function resolveVars(v){var n=0;while(/var\(--/.test(v)&&n<5){v=v.replace(/var\((--[a-z0-9-]+)(?:,([^()]*))?\)/gi,function(_,nm,fb){var r=root.getPropertyValue(nm).trim();return r||fb||''});n++}return v}
var PROPS={color:'tx',fill:'tx',stroke:'tx','caret-color':'tx','text-decoration-color':'tx','-webkit-text-fill-color':'tx',
background:'bg','background-color':'bg','background-image':'bg',
border:'bd','border-color':'bd','border-top':'bd','border-bottom':'bd','border-left':'bd','border-right':'bd','border-top-color':'bd','border-bottom-color':'bd','border-left-color':'bd','border-right-color':'bd',outline:'bd','outline-color':'bd'};
function pre(sel){return sel.split(/,(?![^()]*\))/).map(function(s){s=s.trim();if(/rs-dark/.test(s))return null;
if(/^html\b/.test(s))return 'html.rs-dark'+s.slice(4);if(/^:root\b/.test(s))return null;return 'html.rs-dark '+s}).filter(Boolean).join(',')}
var SH=['background','border','border-top','border-bottom','border-left','border-right','outline'];
function doRule(r){var st=r.style,out=[],names=[];for(var j=0;j<st.length;j++)names.push(st[j]);SH.forEach(function(n){var v=st.getPropertyValue(n);if(v&&/var\(/.test(v))names.push(n)});
for(var i=0;i<names.length;i++){var p=names[i];if(p.indexOf('--')===0)continue;
var k=PROPS[p];if(!k)continue;var v=st.getPropertyValue(p);if(!v||!/(#|rgb|white|black|var\()/i.test(v))continue;
var rv=resolveVars(v);COLRE.lastIndex=0;if(!COLRE.test(rv)){COLRE.lastIndex=0;continue}COLRE.lastIndex=0;
var nv=rv.replace(COLRE,function(t){return map(t,k)});if(nv!==rv)out.push(p+':'+nv+(st.getPropertyPriority(p)?'!important':''))}
if(!out.length)return '';var s=pre(r.selectorText);if(!s)return '';return s+'{'+out.join(';')+'}'}
function walk(rules){var o=[];for(var i=0;i<rules.length;i++){var r=rules[i];
if(r.type===1){var x=doRule(r);if(x)o.push(x)}
else if(r.type===4){var inner=walk(r.cssRules);if(inner.length)o.push('@media '+r.conditionText+'{'+inner.join('\n')+'}')}}return o}
var all=[];for(var i=0;i<doc.styleSheets.length;i++){var sh=doc.styleSheets[i];if(sh.href||sh.disabled||(sh.ownerNode&&sh.ownerNode.id&&sh.ownerNode.id.indexOf('v17')===0))continue;try{all=all.concat(walk(sh.cssRules))}catch(e){}}
return all.join('\n')})
