// How long one picture takes, computer and graphics card together: await cost() gives milliseconds. Works on the TV page and the phone page.
window.cost = (n = 16) => { const o = window.phone || window.game, r = o.r || o.stage.r, gl = r.getContext(), px = new Uint8Array(4), one = () => { o.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; for (let i = 0; i < 4; i++) one(); const t = performance.now(); for (let i = 0; i < n; i++) one(); return +((performance.now() - t) / n).toFixed(2); };
// The same picture with and without the finishing pass
window.both = async (label = '') => { const L = (window.phone || window.game.stage).look; L.off = true; snap(label + ' before', 640); L.off = false; snap(label + ' after', 640); };
