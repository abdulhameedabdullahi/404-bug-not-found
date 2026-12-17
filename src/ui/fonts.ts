/** Loads the bundled JetBrains Mono weights before the game draws any text. */
import { THEME } from '../theme';

export async function loadFonts(): Promise<void> {
  const { face, files, loadTimeoutMs } = THEME.font;
  const base = import.meta.env.BASE_URL;
  const loads = files.map(async ({ weight, path }) => {
    const font = new FontFace(face, `url(${base}${path})`, { weight });
    await font.load();
    document.fonts.add(font);
  });
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, loadTimeoutMs));
  try {
    await Promise.race([Promise.all(loads).then(() => undefined), timeout]);
  } catch (err) {
    // Never block the booth on a font: fall back to the system monospace.
    console.warn('Font load failed, using fallback monospace', err);
  }
}
