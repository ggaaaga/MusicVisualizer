import * as THREE from 'three'
import vertexShader from './shaders/vertex.glsl?raw';
import fragmentShader from './shaders/fragment.glsl?raw';
import { uniform } from 'three/src/nodes/core/UniformNode';

const canvas = document.querySelector('#canvas');

const renderer = new THREE.WebGLRenderer({ canvas });
renderer.setSize(window.innerWidth, window.innerHeight, false);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const numParticles = 10;
const particles = Array.from({length: numParticles}, () => ({
  pos: new THREE.Vector2(Math.random(), Math.random()),
  vel: new THREE.Vector2(Math.random()*0.01, Math.random()*0.01)
}));

const uniforms = {
  u_time: { value: 0 },
  u_resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  u_bass: { value: 0 },
  u_mid: { value: 0 },
  u_treble: { value: 0 },
  u_level: { value: 0 },
  u_brightness: { value: 0 },
  u_fragment: { value: 0 },
  u_particles: { value: particles.map(p => p.pos) }
};

let smoothBass = 0, smoothMid = 0, smoothTreble = 0, smoothLevel = 0;
const SMOOTH = 0.75;

// Material that uses shaders (visualization!)
const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
});

// mesh with the material on it
const visual = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  material
);
scene.add(visual);

// resize handler
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  uniforms.u_resolution.value.set(window.innerWidth, window.innerHeight);

  console.log(`Resized to ${window.innerWidth}x${window.innerHeight}`);
});

// audio state
let audioContext = null; // stores audiocontext
let analyser = null; // holds analysernode
let freqBins = null;
let sourceNode = null;

const audioElement = document.querySelector('#audio');
const fileElement = document.querySelector('#file');
const playBtn = document.querySelector('#play');

function initAudio() {
  if (audioContext) return;
  audioContext = new (window.AudioContext)();

  analyser = audioContext.createAnalyser();
  analyser.fftSize = 2048;
  freqBins = new Uint8Array(analyser.frequencyBinCount);

  sourceNode = audioContext.createMediaElementSource(audioElement); // creates eb audio node with input=audio element from html

  sourceNode.connect(analyser); // connect source into analyzer
  analyser.connect(audioContext.destination); // connect analyzer into speaker
}

fileElement.addEventListener('change', () => {
  const file = fileElement.files[0];
  if (!file) return;

  const url = URL.createObjectURL(file);
  audioElement.src = url;
  audioElement.load();
});

playBtn.addEventListener('click', async () => {
  initAudio();
  if (audioContext.state !== 'running') await audioContext.resume();
  await audioElement.play();

});

// Get average of each frequency region bass, mid, treble
function bandAverage(data, fromFrac, toFrac) {
  const n = data.length;
  const a = Math.floor(n * fromFrac);
  const b = Math.max(a + 1, Math.floor(n * toFrac));
  let sum = 0;
  for (let i = a; i < b; i++) sum += data[i];
  return (sum / (b - a)) / 255.0;
}

let outB = document.getElementById("bss");
let outM = document.getElementById("mid");
let outT = document.getElementById("treb");
let outL = document.getElementById("loud");
let bright = document.getElementById("brightness");
let fs = document.getElementById("switch");
uniforms.u_fragment.value = fs.checked ? 2 : 1;

function normalizer(value){
  return value;
  0.2 + value* (1.0 - 0.2);
}
function animate(ms) {
  requestAnimationFrame(animate);
  uniforms.u_time.value = ms * 0.001;
  if (analyser && freqBins) {
    analyser.getByteFrequencyData(freqBins);

    smoothBass   = SMOOTH * smoothBass   + (1 - SMOOTH) * normalizer(bandAverage(freqBins, 0.00, 0.04));
    smoothMid    = SMOOTH * smoothMid    + (1 - SMOOTH) * normalizer(bandAverage(freqBins, 0.04, 0.18));
    smoothTreble = SMOOTH * smoothTreble + (1 - SMOOTH) * normalizer(bandAverage(freqBins, 0.18, 0.45));
    smoothLevel  = SMOOTH * smoothLevel  + (1 - SMOOTH) * normalizer(bandAverage(freqBins, 0.00, 0.45));

    uniforms.u_bass.value   = smoothBass;
    uniforms.u_mid.value    = smoothMid;
    uniforms.u_treble.value = smoothTreble;
    uniforms.u_level.value  = smoothLevel;
    uniforms.u_brightness.value = bright.value;
    uniforms.u_fragment.value = fs.checked ? 2 : 1; // fragment shader 1 (flow noise) or 2 (metaballs)?
    uniforms.u_particles.value = particles.map(p => p.pos);
  
    outB.textContent = (smoothBass).toFixed(5);
    outM.textContent = (smoothMid).toFixed(5);
    outT.textContent = (smoothTreble).toFixed(5);
    outL.textContent = (smoothLevel).toFixed(5);

    const aspect = uniforms.u_resolution.value.x / uniforms.u_resolution.value.y;
    const metaballRadius = smoothBass * 0.05;
    const xMargin = metaballRadius / aspect;
    const yMargin = metaballRadius;

    particles.forEach(p => {
      p.pos.x += p.vel.x * smoothLevel*(uniforms.u_brightness.value*uniforms.u_bass.value/5.0);
      p.pos.y += p.vel.y * smoothLevel*(uniforms.u_brightness.value*uniforms.u_bass.value/5.0);

      if (p.pos.x < xMargin) {
        p.pos.x = xMargin;
        p.vel.x *= -1;
      } else if (p.pos.x > 1 - xMargin) {
        p.pos.x = 1 - xMargin;
        p.vel.x *= -1;
      }

      if (p.pos.y < yMargin) {
        p.pos.y = yMargin;
        p.vel.y *= -1;
      } else if (p.pos.y > 1 - yMargin) {
        p.pos.y = 1 - yMargin;
        p.vel.y *= -1;
      }
    });

  } else {
    // inits
    uniforms.u_bass.value = 0.8;
    uniforms.u_mid.value = 0.2;
    uniforms.u_treble.value = 0.0;
    uniforms.u_level.value = 0.5;
  }

  renderer.render(scene, camera);

}
requestAnimationFrame(animate);
