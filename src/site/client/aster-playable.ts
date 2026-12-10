// Starts and closes the inline Aster Strike demo on its game page (AsterPlayable.astro's script).
export function initAsterPlayable() {
	const start = document.querySelector<HTMLButtonElement>('#aster-playable-start');
	const close = document.querySelector<HTMLButtonElement>('#aster-playable-close');
	const frame = document.querySelector('#aster-playable-frame');
	const template = document.querySelector<HTMLTemplateElement>('#aster-playable-template');
	if (!start || !close || !frame || !template) return;

	start.hidden = false;
	start.addEventListener('click', () => {
		frame.replaceChildren(template.content.cloneNode(true));
		(frame as HTMLElement).hidden = false;
		start.hidden = true;
		close.hidden = false;
		close.focus({ preventScroll: true });
		frame.scrollIntoView({ block: 'nearest' });
	});

	close.addEventListener('click', () => {
		frame.replaceChildren();
		(frame as HTMLElement).hidden = true;
		close.hidden = true;
		start.hidden = false;
		start.focus();
	});
}
