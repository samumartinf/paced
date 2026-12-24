import type { Preview } from '@storybook/svelte';
// Tailwind + the app's CSS tokens: stories that rely on utility classes (HabitArcTile)
// only lay out correctly with the real stylesheet loaded.
import '../src/app.css';

const preview: Preview = {
	parameters: {
		controls: {
			matchers: {
				color: /(background|color)$/i,
				date: /Date$/i
			}
		}
	}
};

export default preview;
