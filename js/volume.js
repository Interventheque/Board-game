// The volume of the sounds, the same five steps in every game. It acts on gain nodes: Safari on iPad ignores the volume of audio elements.
export const STEPS = [0, 25, 50, 75, 100];
// A volume that was kept. The older choice was on (true) or off (false): off stays silent, on takes the volume of the game.
export const level = (kept, usual = 100) => STEPS.includes(kept) ? kept : kept === false ? 0 : usual;
// The ear hears half as loud well below half the signal.
export const gain = v => (v / 100) ** 1.5;
// A sound made right after a touch may start the audio at once.
export const touched = () => globalThis.navigator?.userActivation?.isActive === true;
