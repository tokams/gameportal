// One worker and transferred canvas per invitation. No clock or network here.
import style from './portal-active.js';

let scene;
self.onmessage = ({data}) => {
  if (data.type === 'start') {
    if (scene) throw new Error('Invitation already started');
    if (!style.supports(data.matrix.length)) return self.postMessage({type:'unsupported'});
    scene = style.create(data.canvas, data.matrix);
    const time = style.settledAt;
    scene.draw(time);
    self.postMessage({
      type:'started', time, id:style.id, scale:style.lobbyScale, still:!!style.static,
      transparent:!!style.transparent
    });
  } else if (data.type === 'draw') {
    scene.draw(data.time);
    self.postMessage({type:'drawn'});
  } else if (data.type === 'dispose') {
    scene?.dispose();
    scene = null;
    self.postMessage({type:'disposed'});
    self.close();
  } else throw new Error('Unknown invitation command');
};
