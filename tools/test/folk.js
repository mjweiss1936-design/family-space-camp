// A line-up of people on plain ground, on the TV page: await import('/test/folk.js'); lineup([...], {p, l, fov, pose})
import * as THREE from 'three';
const { Person, okafor, SLOT_COLORS } = await import('/js/people.js'), { indoors } = await import('/js/look.js');
window.lineup = (who, { p = [0, 1.5, 3], l = [0, 1.4, 0], fov = 30, pose = {}, gap = .6, turn = Math.PI, wear, tool, secs = 1, w = 900, label = '', bg = '#8a97a8' } = {}) => {
  const S = new THREE.Scene(), r = game.stage.r, t0 = performance.now(); S.background = new THREE.Color(bg); S.environment = indoors(r); S.environmentIntensity = .7;
  const k = new THREE.DirectionalLight('#fff2e0', 2.4), f = new THREE.DirectionalLight('#bcd4ff', .9); k.position.set(2, 3.4, 3); f.position.set(-3, 2, 2); S.add(k, f, new THREE.HemisphereLight('#dfe8ff', '#6b6055', .7)); const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6c7580' })); S.add(floor);
  who.forEach((a, i) => { const q = a === 'okafor' ? okafor() : new Person(a.look || a, a.color || SLOT_COLORS[i % 4]); q.root.position.x = (i - (who.length - 1) / 2) * gap; q.root.rotation.y = turn; if (wear) q.wear(wear); if (tool) q.hold(tool); for (let n = 0; n < secs * 60; n++) q.pose(1 / 60, pose); q.blink = 1; q.lids.visible = !!pose.sleep; S.add(q.root); });
  const ms = performance.now() - t0, c = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, .05, 60); c.position.set(...p); c.lookAt(...l); const keep = game.draw; game.draw = () => { r.setRenderTarget(null); r.render(S, c); }; const T = r.toneMapping; r.toneMapping = THREE.ACESFilmicToneMapping; snap(label, w); r.toneMapping = T; game.draw = keep; return ms | 0;
};
