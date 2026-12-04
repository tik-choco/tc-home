import { render } from 'preact';
import { App } from './app';
import { getLocale } from './utils/locale';
import './styles.css';

document.documentElement.lang = getLocale();
render(<App />, document.getElementById('app') as HTMLElement);
document.getElementById('startup-fallback')?.remove();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
	window.addEventListener('load', () => {
		navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
		});
	});
}
