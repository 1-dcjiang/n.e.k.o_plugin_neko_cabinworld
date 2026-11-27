import * as THREE from "./vendor/three.module.js";

const FULLSCREEN_VERTEX = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BLOOM_DOWN_FRAGMENT = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D source;
  uniform vec2 texel;
  uniform float threshold;

  vec3 prefilter(vec3 color) {
    color = max(color, vec3(0.0));
    float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
    float knee = max(luminance - threshold, 0.0);
    float soft = knee * knee / (knee + 0.55);
    return color * (soft / max(luminance, 0.0001)) + color * 0.035;
  }

  void main() {
    vec2 t = texel;
    vec3 color = prefilter(texture2D(source, vUv).rgb) * 0.25;
    color += prefilter(texture2D(source, vUv + vec2(t.x, 0.0)).rgb) * 0.125;
    color += prefilter(texture2D(source, vUv - vec2(t.x, 0.0)).rgb) * 0.125;
    color += prefilter(texture2D(source, vUv + vec2(0.0, t.y)).rgb) * 0.125;
    color += prefilter(texture2D(source, vUv - vec2(0.0, t.y)).rgb) * 0.125;
    color += prefilter(texture2D(source, vUv + t).rgb) * 0.0625;
    color += prefilter(texture2D(source, vUv - t).rgb) * 0.0625;
    color += prefilter(texture2D(source, vUv + vec2(t.x, -t.y)).rgb) * 0.0625;
    color += prefilter(texture2D(source, vUv + vec2(-t.x, t.y)).rgb) * 0.0625;
    gl_FragColor = vec4(color, 1.0);
  }
`;

const BLOOM_UP_FRAGMENT = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D source;
  uniform sampler2D previous;
  uniform vec2 texel;

  void main() {
    vec2 t = texel * 1.5;
    vec3 blur = texture2D(source, vUv).rgb * 4.0;
    blur += texture2D(source, vUv + vec2(t.x, 0.0)).rgb * 2.0;
    blur += texture2D(source, vUv - vec2(t.x, 0.0)).rgb * 2.0;
    blur += texture2D(source, vUv + vec2(0.0, t.y)).rgb * 2.0;
    blur += texture2D(source, vUv - vec2(0.0, t.y)).rgb * 2.0;
    blur += texture2D(source, vUv + t).rgb;
    blur += texture2D(source, vUv - t).rgb;
    blur += texture2D(source, vUv + vec2(t.x, -t.y)).rgb;
    blur += texture2D(source, vUv + vec2(-t.x, t.y)).rgb;
    gl_FragColor = vec4(texture2D(previous, vUv).rgb + blur / 16.0, 1.0);
  }
`;

const FINAL_FRAGMENT = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D source;
  uniform sampler2D bloom;
  uniform float bloomStrength;
  uniform float exposure;
  uniform float aspect;
  uniform float night;

  vec3 aces(vec3 color) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((color * (a * color + b)) / (color * (c * color + d) + e), 0.0, 1.0);
  }

  vec3 toSrgb(vec3 color) {
    return mix(
      color * 12.92,
      1.055 * pow(max(color, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055,
      step(vec3(0.0031308), color)
    );
  }

  float noise(vec2 point) {
    return fract(52.9829189 * fract(dot(point, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    vec4 base = texture2D(source, vUv);
    vec3 glow = texture2D(bloom, vUv).rgb;
    vec3 color = base.rgb + glow * bloomStrength;
    color *= exposure;
    color = aces(color);

    float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = mix(vec3(luminance), color, 1.08);
    color = (color - 0.5) * 1.015 + 0.5;
    color += (luminance - 0.5) * mix(vec3(0.01, 0.004, -0.012), vec3(-0.008, 0.0, 0.012), night);

    vec2 p = vUv - 0.5;
    p.x *= aspect;
    float vignette = 1.0 - smoothstep(0.43, 0.86, length(p)) * 0.1;
    color *= vignette;
    color = toSrgb(clamp(color, 0.0, 1.0));
    color += (noise(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(color, base.a);
  }
`;

function fullscreenGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.BufferAttribute(
      new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]),
      3,
    ),
  );
  return geometry;
}
function passMaterial(fragmentShader, uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: FULLSCREEN_VERTEX,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

export class HousePostPipeline {
  constructor(renderer, { enabled = true } = {}) {
    this.renderer = renderer;
    this.enabled = enabled && renderer.capabilities.isWebGL2;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(fullscreenGeometry(), null);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.downMaterial = passMaterial(BLOOM_DOWN_FRAGMENT, {
      source: { value: null },
      texel: { value: new THREE.Vector2() },
      threshold: { value: 0.72 },
    });
    this.upMaterial = passMaterial(BLOOM_UP_FRAGMENT, {
      source: { value: null },
      previous: { value: null },
      texel: { value: new THREE.Vector2() },
    });
    this.finalMaterial = passMaterial(FINAL_FRAGMENT, {
      source: { value: null },
      bloom: { value: null },
      bloomStrength: { value: 0.17 },
      exposure: { value: 1.16 },
      aspect: { value: 1 },
      night: { value: 0 },
    });
    this.targets = [];
    this.width = 1;
    this.height = 1;
  }

  setSize(width, height, pixelRatio = 1) {
    if (!this.enabled) return;
    const targetWidth = Math.max(8, Math.round(width * pixelRatio));
    const targetHeight = Math.max(8, Math.round(height * pixelRatio));
    if (targetWidth === this.width && targetHeight === this.height) return;
    this.disposeTargets();
    this.width = targetWidth;
    this.height = targetHeight;
    const options = {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      generateMipmaps: false,
    };
    this.sceneTarget = new THREE.WebGLRenderTarget(
      targetWidth,
      targetHeight,
      {
        ...options,
        samples: Math.min(4, this.renderer.capabilities.maxSamples || 0),
      },
    );
    this.targets.push(this.sceneTarget);
    let bloomWidth = targetWidth >> 1;
    let bloomHeight = targetHeight >> 1;
    this.bloomDown = [];
    for (let index = 0; index < 4 && bloomWidth > 4 && bloomHeight > 4; index += 1) {
      const target = new THREE.WebGLRenderTarget(
        bloomWidth,
        bloomHeight,
        { ...options, depthBuffer: false },
      );
      this.targets.push(target);
      this.bloomDown.push(target);
      bloomWidth >>= 1;
      bloomHeight >>= 1;
    }
    this.bloomUp = this.bloomDown
      .slice(0, -1)
      .map((target) => {
        const next = new THREE.WebGLRenderTarget(
          target.width,
          target.height,
          { ...options, depthBuffer: false },
        );
        this.targets.push(next);
        return next;
      });
    this.finalMaterial.uniforms.aspect.value = targetWidth / targetHeight;
  }

  disposeTargets() {
    for (const target of this.targets) target.dispose();
    this.targets = [];
    this.bloomDown = [];
    this.bloomUp = [];
  }

  blit(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }

  render(scene, camera, night = false) {
    if (!this.enabled || !this.sceneTarget) {
      this.renderer.setRenderTarget(null);
      this.renderer.render(scene, camera);
      return;
    }
    const previousTarget = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.clear();
    this.renderer.render(scene, camera);

    let source = this.sceneTarget.texture;
    for (let index = 0; index < this.bloomDown.length; index += 1) {
      const target = this.bloomDown[index];
      this.downMaterial.uniforms.source.value = source;
      this.downMaterial.uniforms.texel.value.set(
        1 / Math.max(1, target.width * 2),
        1 / Math.max(1, target.height * 2),
      );
      this.blit(this.downMaterial, target);
      source = target.texture;
    }
    for (let index = this.bloomUp.length - 1; index >= 0; index -= 1) {
      const target = this.bloomUp[index];
      this.upMaterial.uniforms.source.value = source;
      this.upMaterial.uniforms.previous.value = this.bloomDown[index].texture;
      this.upMaterial.uniforms.texel.value.set(
        1 / Math.max(1, target.width),
        1 / Math.max(1, target.height),
      );
      this.blit(this.upMaterial, target);
      source = target.texture;
    }
    this.finalMaterial.uniforms.source.value = this.sceneTarget.texture;
    this.finalMaterial.uniforms.bloom.value = source;
    this.finalMaterial.uniforms.night.value = night ? 1 : 0;
    this.renderer.setRenderTarget(previousTarget || null);
    this.blit(this.finalMaterial, null);
  }
}
