import * as THREE from 'three';

/*
  A procedural "studio in space" used as the reflection environment for every
  metal and glass surface. Two long light strips — warm amber and ocean blue —
  are the two of us, quietly reflected in every surface of the gate.
*/
export function createEnvironment(renderer) {
  const scene = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec3 vP; void main(){
        float y = vP.y;
        vec3 c = mix(vec3(0.004,0.004,0.01), vec3(0.03,0.03,0.06), smoothstep(-0.4, 0.9, y));
        c += vec3(0.05,0.045,0.06) * smoothstep(0.65, 1.0, y);
        gl_FragColor = vec4(c, 1.0);
      }`,
    }),
  );
  scene.add(sky);
  const strip = (color, intensity, w, h, pos, rotY) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.copy(pos); m.lookAt(0, 0, 0); if (rotY) m.rotateZ(rotY);
    scene.add(m);
  };
  strip('#ffb36a', 6, 3, 40, new THREE.Vector3(-30, 6, 18), 0.25);     // amber, left
  strip('#6cc6ff', 5, 3, 40, new THREE.Vector3(30, -4, 16), -0.2);     // ocean, right
  strip('#fff4e6', 3.5, 40, 4, new THREE.Vector3(0, 32, -10), 0);      // soft key from above
  strip('#e8d2a2', 1.2, 30, 6, new THREE.Vector3(0, -30, 20), 0);      // champagne bounce
  strip('#9aa8ff', 0.8, 10, 10, new THREE.Vector3(0, 0, -40), 0);      // faint back
  // the viewer's side: what flat metal faces see when she looks straight at them
  strip('#f2e4cf', 0.9, 34, 22, new THREE.Vector3(4, 14, 40), 0);       // broad soft ivory, above-front
  strip('#ffb36a', 3.2, 2.2, 36, new THREE.Vector3(-14, 0, 38), 0.35);   // amber blade, front-left
  strip('#6cc6ff', 2.6, 2.2, 36, new THREE.Vector3(15, -2, 37), -0.3);   // ocean blade, front-right
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(scene, 0.03);
  pmrem.dispose();
  return rt.texture;
}
