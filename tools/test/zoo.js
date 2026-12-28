// Every creature in a photo studio, three quarters from the front.
//   await import('/test/zoo.js'); await zoo(['puff', 'bunny'], { a: .5, secs: 1.2, st: { s: 1 } })     then take a screenshot
import * as THREE from 'three';
const { skyEnv, Day } = await import('/js/sky.js').catch(() => ({}));
let R, box;
window.zoo = async (kinds, { a = .55, secs = 1.3, st = { s: 1, v: 0 }, cols = 4, w = 400, up = .32, mod = '/js/critters.js' } = {}) => {
  const { CRITTERS } = await import(mod); box?.remove(); box = document.createElement('div'); box.style.cssText = `position:fixed;inset:0;z-index:99999;background:#222;display:grid;grid-template-columns:repeat(${cols},${w}px);align-content:start`; document.body.append(box); R ||= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.toneMapping = THREE.ACESFilmicToneMapping; const h = Math.round(w * .92); R.setSize(w, h);
  const out = []; const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js').catch(() => ({})); let env = null; try { if (RoomEnvironment) env = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture; } catch {}
  for (const k of kinds) {
    const t0 = performance.now(), c = new CRITTERS[k](), ms = performance.now() - t0, s = new THREE.Scene(); s.background = new THREE.Color('#8fa3b5'); s.environment = env || game.scene?.k?.world?.sc?.environment || null; s.environmentIntensity = .5; s.add(c.root, new THREE.HemisphereLight('#dfefff', '#8a7a6a', 1.1)); const L = new THREE.DirectionalLight('#fff2dd', 2.6); L.position.set(-3, 5, -4); s.add(L); const f = new THREE.Mesh(new THREE.CircleGeometry(4, 40), new THREE.MeshStandardMaterial({ color: '#7f8f9f', roughness: 1 })); f.rotation.x = -Math.PI / 2; s.add(f);
    for (let i = 0; i < secs * 60; i++) c.tick(1 / 60, st); const b = new THREE.Box3(); c.root.updateMatrixWorld(true); let tris = 0; c.root.traverse(o => { if (o.isMesh && o.visible) { b.expandByObject(o); tris += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3; } }); const m = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() * .5, cam = new THREE.PerspectiveCamera(28, w / h, .05, 60), d = r / Math.sin(.245) * .86; cam.position.set(m.x - Math.sin(a) * d, m.y + d * up, m.z - Math.cos(a) * d); cam.lookAt(m); R.render(s, cam);
    const i = new Image(); i.src = R.domElement.toDataURL('image/jpeg', .9); i.width = w; const q = document.createElement('div'); q.style.cssText = 'position:relative;color:#fff;font:14px sans-serif'; q.append(i); const l = document.createElement('div'); l.textContent = `${k} ${Math.round(tris)} tris, ${ms.toFixed(0)} ms`; l.style.cssText = 'position:absolute;left:4px;top:4px;background:#0009;padding:2px 6px'; q.append(l); box.append(q); out.push([k, Math.round(tris), Math.round(ms), b.min.y.toFixed(2), b.max.y.toFixed(2)]); await i.decode();
  }
  return out;
};
window.unzoo = () => { box?.remove(); box = null; };
