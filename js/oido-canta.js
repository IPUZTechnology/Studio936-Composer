// Cántalo en segundo plano, para que la pantalla no se trabe. Recibe lo cantado y devuelve las notas (o los golpes, si es batería con la boca).
importScripts('../cantalo/detector.js?v=8');
onmessage = ({ data: d }) => { try { const D = self.CantaloDetector, r = d.drums ? D.drums(d.x, d.rate) : D.analyze(d.x, d.rate, { split: .5 }); postMessage({ id: d.id, notes: r.notes.map((n) => ({ start: n.start, dur: n.dur, pitch: n.pitch, vel: n.vel })) }); } catch (e) { postMessage({ id: d.id, error: String(e && e.message || e) }); } };
