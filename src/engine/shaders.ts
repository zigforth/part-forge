/** GLSL shaders for Part Forge — ported from InfraGalaxy with CAD-specific additions */

// Simplex noise
export const NOISE_GLSL = `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0,.5,1,2);
vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=mod289(i);
vec4 p=permute(permute(permute(i.z+vec4(0,i1.z,i2.z,1))+i.y+vec4(0,i1.y,i2.y,1))+i.x+vec4(0,i1.x,i2.x,1));
float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;
vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;
vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;
vec4 sh=-step(h,vec4(0));
vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}
`;

// Fresnel glow for selected/active parts in assembly mode
export const PART_GLOW_VERTEX = `
varying vec3 vNormal;
varying vec3 vViewPos;
void main() {
  vNormal = normalize(normalMatrix * normal);
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mvPos.xyz;
  gl_Position = projectionMatrix * mvPos;
}
`;

export const PART_GLOW_FRAGMENT = `
uniform vec3 uColor;
uniform float uTime;
uniform float uIntensity;
uniform float uBreathRate;
varying vec3 vNormal;
varying vec3 vViewPos;
void main() {
  vec3 viewDir = normalize(-vViewPos);
  float NdV = dot(vNormal, viewDir);
  float fresnel = pow(1.0 - max(NdV, 0.0), 2.5);
  float breath = 1.0 + sin(uTime * uBreathRate) * 0.03;

  // Light direction for specular
  vec3 lightDir = normalize(vec3(0.3, 0.8, 0.5));
  vec3 halfDir = normalize(viewDir + lightDir);
  float spec = pow(max(dot(vNormal, halfDir), 0.0), 48.0);

  vec3 core = uColor * (0.5 + max(NdV, 0.0) * 0.5) * breath;
  vec3 rim = uColor * fresnel * 1.2;
  vec3 col = (core + rim + vec3(1.0) * spec * 0.2) * uIntensity;
  float alpha = (0.8 + fresnel * 0.2) * uIntensity;
  gl_FragColor = vec4(col, alpha);
}
`;

// Halo / atmosphere for active parts
export const PART_HALO_VERTEX = `
varying vec3 vNormal;
varying vec3 vViewPos;
void main() {
  vNormal = normalize(normalMatrix * normal);
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mvPos.xyz;
  gl_Position = projectionMatrix * mvPos;
}
`;

export const PART_HALO_FRAGMENT = `
uniform vec3 uColor;
uniform float uTime;
uniform float uPower;
uniform float uAlpha;
void main() {
  vec3 viewDir = normalize(-vViewPos);
  float rim = 1.0 - max(dot(vNormal, viewDir), 0.0);
  float glow = pow(rim, uPower);
  float pulse = 1.0 + sin(uTime * 0.8) * 0.04;
  gl_FragColor = vec4(uColor * glow * pulse, glow * uAlpha);
}
`;

// Join point glow — small spheres at connection interfaces
export const JOIN_VERTEX = `
varying vec3 vNormal;
varying vec3 vViewPos;
void main() {
  vNormal = normalize(normalMatrix * normal);
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mvPos.xyz;
  gl_Position = projectionMatrix * mvPos;
}
`;

export const JOIN_FRAGMENT = `
uniform vec3 uColor;
uniform float uTime;
void main() {
  vec3 viewDir = normalize(-vViewPos);
  float NdV = max(dot(vNormal, viewDir), 0.0);
  float pulse = 1.0 + sin(uTime * 2.0) * 0.15;
  float core = pow(NdV, 0.6) * pulse;
  float rim = pow(1.0 - NdV, 2.0) * 0.6;
  gl_FragColor = vec4(uColor * (core + rim), 0.8);
}
`;

// Starfield — ported directly from InfraGalaxy
export const STAR_VERTEX = `
attribute float aSeed;
attribute float aSize;
uniform float uTime;
uniform float uPixelRatio;
uniform float uSizeMult;
uniform float uTwinkleSpeed;
uniform float uTwinkleAmount;
varying float vSeed;
void main() {
  vSeed = aSeed;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  float twinkle = (1.0 - uTwinkleAmount) + sin(uTime * (0.5 + aSeed * 0.8) * uTwinkleSpeed + aSeed * 100.0) * uTwinkleAmount;
  gl_PointSize = aSize * uSizeMult * uPixelRatio * twinkle * (200.0 / -mvPos.z);
  gl_Position = projectionMatrix * mvPos;
}
`;

export const STAR_FRAGMENT = `
uniform float uOpacity;
uniform float uWarmth;
varying float vSeed;
void main() {
  float dist = length(gl_PointCoord - 0.5) * 2.0;
  if (dist > 1.0) discard;
  float alpha = 1.0 - dist * dist;
  float warmth = vSeed * uWarmth;
  vec3 cool = vec3(0.7, 0.8, 1.0);
  vec3 warm = vec3(1.0, 0.9, 0.7);
  vec3 color = mix(cool, warm, warmth);
  gl_FragColor = vec4(color, alpha * uOpacity);
}
`;
