import './style.css';
import { Game } from './Game';
import { Loading } from './ui/Loading';
import { CAR_IDS, type CarId } from './vehicle/CarSpec';

const query = new URLSearchParams(location.search), asked = query.get('car') as CarId;
try {
  const game = new Game(document.getElementById('view') as HTMLCanvasElement, CAR_IDS.includes(asked) ? asked : 'porsche');
  await game.start(query.has('empty'));
  // Tools start on the road, under a sky that stands still; `?dev&home` shows them the first screen.
  if (query.has('dev')) game.clock.freeTime = game.clock.freeWeather = false;
  if (!query.has('dev') || query.has('home')) game.home(); else game.mouse.use(true);
  // Used by tools/drive-check.mjs; harmless for players.
  if (query.has('dev')) Object.assign(window, { game, readyAfter: performance.now() });
} catch (error) {
  console.error(error);
  new Loading().fail('Không mở được game. Trình duyệt cần hỗ trợ WebGL 2; hãy tải lại trang.');
}
