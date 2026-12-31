// Matières : peau (rougeurs, plis, grain), sequins, piste de danse, et l'éclairage d'ambiance.
import * as THREE from 'three';

const BRUIT = /* glsl */`
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float br(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
const BOSSE = /* glsl */`
vec3 bosse(vec3 pos, vec3 n, float h, float k){ vec3 dx=dFdx(pos),dy=dFdy(pos); float hx=dFdx(h),hy=dFdy(h); vec3 r1=cross(dy,n),r2=cross(n,dx); float d=dot(dx,r1);
  vec3 g=sign(d)*(hx*r1+hy*r2); return normalize(abs(d)*n-k*g); }`;

// plis : [{p, a}] articulations (position et axe du doigt, pose de repos) ; bouts : bouts de doigts.
// jointures : base des doigts ; poignet : départ des tendons.
export function peau(couleur, plis, bouts, jointures, poignet) {
  const m = new THREE.MeshPhysicalMaterial({ color: couleur, roughness: 0.5, sheen: 0.2, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ff7a5c'), clearcoat: 0.12, clearcoatRoughness: 0.45 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uPlis: { value: plis.map(q => q.p) }, uAxes: { value: plis.map(q => q.a) }, uBouts: { value: bouts }, uJoint: { value: jointures }, uPoignet: { value: poignet } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRepos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRepos = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRepos; uniform vec3 uPlis[${plis.length}]; uniform vec3 uAxes[${plis.length}]; uniform vec3 uBouts[${bouts.length}]; uniform vec3 uJoint[${jointures.length}]; uniform vec3 uPoignet; float gRouge, gPli; ${BRUIT} ${BOSSE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      gRouge=0.; gPli=0.;
      for(int i=0;i<${plis.length};i++){ vec3 d=vRepos-uPlis[i]; float r=dot(d,d); gRouge+=exp(-r/1.1e-4)*.55; float l=dot(d,uAxes[i])+(br(vRepos*420.)-.5)*.0012; gPli+=exp(-r/1.5e-4)*exp(-l*l/1.3e-5)*(.5+.5*cos(l*2100.)); }
      for(int i=0;i<${bouts.length};i++){ vec3 d=vRepos-uBouts[i]; gRouge+=exp(-dot(d,d)/1.6e-4)*.6; }
      float marb=br(vRepos*70.)*.6+br(vRepos*190.)*.4;
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.02,.84,.79),clamp(gRouge,0.,1.)); diffuseColor.rgb*=.90+.18*marb; diffuseColor.rgb*=1.-.22*gPli;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(br(vRepos*420.)-.5)*.14,.2,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float haut=br(vRepos*520.)*.00012+br(vRepos*150.)*.00040-gPli*.00016;
      for(int i=0;i<${jointures.length};i++){ vec3 d=vRepos-uJoint[i]; haut+=.0030*exp(-dot(d,d)/1.5e-4); vec3 ax=uJoint[i]-uPoignet; float k=clamp(dot(vRepos-uPoignet,ax)/dot(ax,ax),0.,1.); vec3 e=vRepos-uPoignet-ax*k; haut+=.0016*exp(-dot(e,e)/1.6e-4)*smoothstep(.15,.6,k); } normal=bosse(-vViewPosition,normal,haut,1.);`)
      // Lumière qui traverse un peu la peau sur les bords
      .replace('#include <opaque_fragment>', 'float bord=pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.5); outgoingLight+=diffuseColor.rgb*vec3(.9,.25,.15)*bord*.10;\n#include <opaque_fragment>');
  };
  return m;
}

export function sequins(c1, c2) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: 0.2, side: THREE.DoubleSide, envMapIntensity: 2.4 }); m.defines = { USE_UV: '' };
  m.onBeforeCompile = s => {
    s.uniforms.cA = { value: new THREE.Color(c1) }; s.uniforms.cB = { value: new THREE.Color(c2) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc; varying float vAng;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc=position; vAng=uv.x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLoc; varying float vAng; uniform vec3 cA,cB; vec2 gId; float gBord; ${BRUIT}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 q=vec2(vAng*46.,vLoc.y/.0048); q.x+=mod(floor(q.y),2.)*.5; gId=floor(q); vec2 f=fract(q)-.5; gBord=smoothstep(.50,.40,length(f));
      float a=h3(vec3(gId,3.)); diffuseColor.rgb=mix(cA,cB,smoothstep(.55,.95,a))*mix(.06,1.,gBord);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec3 inc=vec3(h3(vec3(gId,1.)),h3(vec3(gId,5.)),h3(vec3(gId,9.)))-.5; normal=normalize(normal+inc*.85);');
  };
  return m;
}

// Piste de danse : dalles lumineuses qui changent à chaque temps.
export function piste(theme) {
  return new THREE.ShaderMaterial({
    uniforms: { uTemps: { value: 0 }, uPouls: { value: 0 }, c1: { value: new THREE.Color(theme.D.base) }, c2: { value: new THREE.Color(theme.G.base) }, c3: { value: new THREE.Color(theme.ombre) } },
    vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 w; uniform float uTemps,uPouls; uniform vec3 c1,c2,c3; ${BRUIT}
      vec3 teinte(vec2 id,float k){ float a=h3(vec3(id,k)),b=h3(vec3(id.yx+7.,k)); vec3 c=a<.40?c1:a<.62?c2:c3; return c*(b<.45?.10:.30+.9*b*b); }
      void main(){ vec2 q=w.xz/.15; vec2 id=floor(q),f=abs(fract(q)-.5); float bord=smoothstep(.485,.40,max(f.x,f.y)), k=floor(uTemps); 
        vec3 c=mix(teinte(id,k-1.),teinte(id,k),smoothstep(0.,.22,fract(uTemps))); float centre=1.-.55*dot(f,f)*4.;
        c*=bord*centre*(.62+.5*uPouls); c+=vec3(.012,.006,.02);
        gl_FragColor=vec4(c*1.15,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// Boîte à lumières : ce que reflètent les touches, les sequins et la boule.
export function ambiance(theme, fort = 1, foule = 0) {
  const s = new THREE.Scene(); s.background = new THREE.Color(theme.nuit).multiplyScalar(foule ? 2.2 : 0.5);
  const lampe = (c, k, x, y, z, l, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k * fort), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  lampe('#fff0dc', 9, -2, 4.5, 1, 1.6, 1.1); lampe(theme.D.base, 7, -5, 1.6, -1, 1.2, 4); lampe(theme.G.base, 6, 5, 2, 0, 1.2, 4); lampe(theme.ombre, 7, 0, 2, -5, 5, 1); lampe('#ffffff', 12, 2.6, 4, 2.4, .5, .5); lampe(theme.D.base, 5, 2, 1, 5, 2, 1); lampe('#ffffff', 10, -3.4, 2.4, 3, .4, .4); lampe(theme.G.base, 5, -2.5, -2, 4, 2, 1);
  // Beaucoup de petites lampes, pour que presque chaque facette de la boule accroche une lumière.
  const h = i => { const v = Math.sin(i * 91.7) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < foule; i++) { const y = h(i) * 1.9 - 0.95, a = h(i + .3) * 6.283, q = Math.sqrt(1 - y * y), c = [theme.D.base, theme.ombre, '#ffffff', theme.G.base, theme.D.clair, theme.ombre][Math.floor(h(i + .6) * 6)]; lampe(c, 0.8 + 3.4 * h(i + .8) ** 3, q * Math.sin(a) * 7, y * 7, q * Math.cos(a) * 7, 0.7 + 1.5 * h(i + .1), 0.7 + 1.3 * h(i + .2)); }
  return s;
}
