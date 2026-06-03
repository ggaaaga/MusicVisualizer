precision highp float;
#ifdef GL_ES
precision mediump float;
#endif

uniform vec2 u_resolution;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;
uniform float u_level;
uniform float u_time;
uniform float u_brightness;
uniform int u_fragment;

#define NUM_PARTICLES 10

uniform vec2 u_particles[NUM_PARTICLES];

/** functions **/

float julia(vec2 uv, int max_iter){ //not used but experimented with
 int j=0;
vec2 c=vec2(-0.185*6.0,-0.9*sin(u_time*u_bass)*cos(u_time));
// vec2 c=vec2(0.70176*cos(u_time),0.3842);
 for(int i=0;i<max_iter;i++){
  j++;
  uv=vec2(uv.x*uv.x-uv.y*uv.y,2.0*uv.x*uv.y)+c;
  // Check for divergence
  if(length(uv)>float(2)){
   break;
  }
 }
 return float(j)/float(max_iter);
}

vec2 random2(vec2 st)
{
    st = vec2( dot(st,vec2(127.1,311.7)), // byt till uniforms här
              dot(st,vec2(269.5,183.3)) );
    return -1.0 + 2.0*fract(sin(st)*43758.5453123);
}

vec2 rot2(vec2 v, float r) {  // for flow noise
    vec2 res; 
    res.x = cos(r)*v.x + sin(r)*v.y; 
    res.y = -sin(r)*v.x + cos(r)*v.y; 
    return res; 
}

float noiser(vec2 st, float r) {
        vec2 i = floor(st);    
        vec2 f = fract(st);    
        vec2 u = f*f*(3.0-2.0*f);  
        return mix( mix( dot( rot2(random2(i + vec2(0.0,0.0) ), r), f - vec2(0.0,0.0) ),                     
        dot( rot2(random2(i + vec2(1.0,0.0) ), r), f - vec2(1.0,0.0) ), u.x),                
        mix( dot( rot2(random2(i + vec2(0.0,1.0) ), r), f - vec2(0.0,1.0) ),                     
        dot( rot2(random2(i + vec2(1.0,1.0) ), r), f - vec2(1.0,1.0) ), u.x), u.y); 
}

vec3 palette(float t) {
    return vec3(0.5, 0.2, 0.4) + vec3(0.5, 0.4, 0.3) * cos(6.28318 * (vec3(1.0, 1.0, 0.8) * t + vec3(0.0, 0.2, 0.5)));
}

/********* MAIN ********/

void main() {
    
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float aspect = u_resolution.x / u_resolution.y;
    vec2 centered = uv - 0.5;
    centered.x *= aspect;
    uv.x *= aspect;

    int max_iter = int(abs(sin(u_time*0.05)) * 200.0);
    float w=julia((2.0*gl_FragCoord.xy-u_resolution.xy)/u_resolution.y, max_iter);  
        

    if(u_fragment == 1) {

        float scale = 5.0; 
        float r = radians(180.0*u_mid * u_time*u_brightness*0.009); 
        float bounce = scale * (1.0 +  exp(u_bass)); // bass creates pulse
        float n = noiser(centered  * bounce, r);
        n = n + n * u_treble; // treble increased contrast/intensity

        //color logic
        // vec3 col = vec3(1.0, 0.41, 0.71);
        // col *= vec3(n);

        // lava lamp effect
        vec3 col = palette(n + u_time *0.05);

        // treble makes colour warmer
        col += vec3(u_treble*0.8, u_treble*0.0, 0.0);

        // overall brightness depends on level
        col *= 1.0+u_level;

        gl_FragColor = vec4(col, 1.0);
    } 
    
    else if(u_fragment == 2) {

        float color = 0.0;

        for(int i = 0; i < NUM_PARTICLES ; i++) {
            vec2 particle = u_particles[i];
            particle.x *= aspect;
            float d = distance(uv, particle);
            float size = u_bass*0.06;
            color += size / d; 
        }
        float threshold = 1.0;
        //float softness = mix(0.25, 0.02, clamp(u_mid, 0.0, 1.0));
        //float finalMask = smoothstep(threshold - softness, threshold, color);
        
        float finalMask = smoothstep(max(0.85,2.0*u_treble), 1.0, color);
        
        gl_FragColor = vec4(vec3(finalMask)*vec3(u_mid*2.0,u_mid,1.0), 1.0);
    }
}

// void main(){
//  vec2 uv=(2.0*gl_FragCoord.xy-u_resolution.xy)/u_resolution.y;

//  int max_iter = int(abs(sin(u_time*0.05)) * 100.0);
//  float f=julia(uv, max_iter);

//  gl_FragColor=vec4(vec3(f),1.0);
// }
