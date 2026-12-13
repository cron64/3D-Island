import * as THREE from 'three';

/**
 * Cielo + sol + niebla. También ofrece `envScene` (solo el cielo) para que
 * el agua capture su cubemap de reflexión y para scene.environment.
 */
export class Environment {
  constructor(renderer, scene, {
    sunDirection = new THREE.Vector3(0.42, 0.78, 0.32),
    zenith = '#6CB2DF',
    horizon = '#DCEFEC',
    sunColor = '#FFF1DC',
    sunIntensity = 2.6,
  } = {}) {
    this.sunDirection = sunDirection.clone().normalize();
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uSun: { value: this.sunDirection },
        uZenith: { value: new THREE.Color(zenith) },
        uHorizon: { value: new THREE.Color(horizon) },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`,
      fragmentShader: `
        uniform vec3 uSun, uZenith, uHorizon; varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          float y = max(d.y, 0.0);
          vec3 c = mix(uHorizon, uZenith, pow(y, 0.5));
          float s = max(dot(d, uSun), 0.0);
          c += vec3(1.0, 0.92, 0.78) * (pow(s, 1200.0) * 30.0 + pow(s, 16.0) * 0.25);
          c = mix(c, uHorizon * 0.9, smoothstep(0.0, -0.2, d.y));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 16), skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -100;
    scene.add(this.sky);

    this.envScene = new THREE.Scene();
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));

    this.sun = new THREE.DirectionalLight(sunColor, sunIntensity);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 400 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.3;
    this.sun.shadow.radius = 3;
    this.sun.position.copy(this.sunDirection).multiplyScalar(150);
    scene.add(this.sun, this.sun.target);

    this.hemi = new THREE.HemisphereLight('#D6EEF2', '#E4D8BC', 0.9);
    scene.add(this.hemi);

    scene.fog = new THREE.Fog(new THREE.Color(horizon), 260, 1700);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(this.envScene, 0.02).texture;
    scene.environmentIntensity = 0.35;
    pmrem.dispose();

    this.sunColor = new THREE.Color(sunColor);
    this.sunIntensity = sunIntensity;
  }

  /** Mantiene el cielo y la sombra alrededor del foco (open world). */
  update(camera, focus) {
    this.sky.position.copy(camera.position);
    if (focus) {
      this.sun.target.position.set(focus.x, 0, focus.z);
      this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDirection, 150);
    }
  }
}
