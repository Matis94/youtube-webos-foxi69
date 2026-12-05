/**
 * subtitle-look.js: subtitle text colour, Nuvio's two outlines (Outline and
 * Outline (Sharp)), outline colour and background, as classes on <html> read
 * by one stylesheet; oled-gradients.js: YouTube's fades into grey (the channel
 * page under the uploads) drawn into black with OLED Care.
 *
 * Usage: node bench/subtitle-look-test.cjs [dist/webOSUserScripts/userScript.js] [legacy|modern]
 */
const { createReporter, bootPage, trustedKey, wait, until, UA } = require('./harness.cjs');

function boot(config) {
  return bootPage({
    bodyClass: 'WEB_PAGE_TYPE_BROWSE',
    userAgent: UA.webos23,
    launchParams: '{}',
    raf: 'timer',
    config: Object.assign({ enableSponsorBlock: false, enableAutoLogin: false }, config),
    consoleErrors: false,
    restoreRemove: false,
    fetch: () => Promise.reject(new Error('offline'))
  });
}

const subsClasses = (win) => [...win.document.documentElement.classList]
  .filter((c) => c.startsWith('ytaf-subs-')).sort().join(' ');
// The shadows of a text-shadow list (commas inside rgb() kept).
const shadows = (value) => value.split(/, (?=-?[0-9.]+px )/);

const { t, run } = createReporter();

run(async () => {
  // ---- All YouTube's: nothing added ----
  {
    const { win, errors } = boot({});
    await wait(50);
    t('defaults: no subtitle class and no stylesheet', subsClasses(win) === '' &&
      !win.document.getElementById('ytaf-subtitle-look'), subsClasses(win));
    t('...with no page error', errors.length === 0, errors[0]);
  }

  // ---- Light Grey text, Outline (Sharp) in Black, no background ----
  {
    const { win, errors } = boot({
      subtitleTextColor: 'lightGrey', subtitleOutline: 'sharp', subtitleOutlineColor: 'black', subtitleBackground: 'none'
    });
    await wait(50);
    t('the settings put their classes on <html>',
      subsClasses(win) === 'ytaf-subs-bg-none ytaf-subs-color-lightGrey ytaf-subs-edge-sharp-black', subsClasses(win));
    const style = win.document.getElementById('ytaf-subtitle-look');
    t('...and the stylesheet is in the page', !!style);
    const css = style ? style.textContent : '';
    t('Light Grey is Nuvio\'s #d9d9d9', /html\.ytaf-subs-color-lightGrey \.ytp-caption-segment \{ color: #d9d9d9 !important; \}/.test(css));
    t('Nuvio\'s palette is there (Orange #ffa500, Cyan #00ffff, Magenta #ff00ff)',
      /ytaf-subs-color-orange \.ytp-caption-segment \{ color: #ffa500/.test(css) &&
      /ytaf-subs-color-cyan \.ytp-caption-segment \{ color: #00ffff/.test(css) &&
      /ytaf-subs-color-magenta \.ytp-caption-segment \{ color: #ff00ff/.test(css));
    const sharp = (/html\.ytaf-subs-edge-sharp-black \.ytp-caption-segment \{ text-shadow: ([^!]+) !important; \}/.exec(css) || [])[1] || '';
    const parts = shadows(sharp.trim());
    t('Outline (Sharp): a 2 px disk of whole-pixel copies (24), no blur', parts.length === 24 &&
      parts.every((p) => / 0 rgba?\(/.test(p)), String(parts.length));
    t('...pure black, round corners at partial coverage', parts.includes('2px 0px 0 rgb(0, 0, 0)') &&
      parts.includes('2px 1px 0 rgba(0, 0, 0, 0.76)') && parts.includes('2px 2px 0 rgba(0, 0, 0, 0.17)'));
    t('None: no box behind the lines nor the caption window',
      /html\.ytaf-subs-bg-none \.ytp-caption-segment \{ background-color: transparent !important; \}/.test(css) &&
      /html\.ytaf-subs-bg-none \.ytp-caption-window-container \.caption-window \{ background-color: transparent !important; \}/.test(css));
    t('...with no page error', errors.length === 0, errors[0]);
  }

  // ---- Outline (soft): Stremio's ring, Black is #222222 ----
  {
    const { win } = boot({ subtitleOutline: 'soft' });
    await wait(50);
    const css = (win.document.getElementById('ytaf-subtitle-look') || {}).textContent || '';
    const soft = (/html\.ytaf-subs-edge-soft-black \.ytp-caption-segment \{ text-shadow: ([^!]+) !important; \}/.exec(css) || [])[1] || '';
    const parts = shadows(soft.trim());
    t('Outline: 8 shadows of 2.25 px, blurred 2.25 px, in #222222', parts.length === 8 &&
      parts.includes('2.25px 2.25px 2.25px rgb(34, 34, 34)'), soft.slice(0, 80));
    t('...with Black as the outline colour by default', subsClasses(win) === 'ytaf-subs-edge-soft-black', subsClasses(win));
  }

  // ---- Changed in the panel ----
  {
    const { win, errors } = boot({});
    trustedKey(win, 404);
    await until(() => win.document.querySelector('.ytaf-ui-container'));
    const panel = win.document.querySelector('.ytaf-ui-container');
    for (let i = 0; i < 20; i++) panel.ensurePage(i);
    const rowOf = (label) => [...panel.querySelectorAll('.shortcut-control-row')]
      .find((r) => (r.querySelector('.shortcut-label') || {}).textContent.trim() === label);
    const outline = rowOf('Subtitle Outline');
    const color = rowOf('Subtitle Outline Colour');
    t('the panel has the four subtitle look rows', !!rowOf('Subtitle Text Colour') && !!outline && !!color &&
      !!rowOf('Subtitle Background'));
    if (!outline || !color) return;
    t('Outline Colour is greyed out while the outline is YouTube\'s', color.style.opacity === '0.5', color.style.opacity);
    outline.click();
    outline.click();
    t('Subtitle Outline on to Outline (Sharp)', outline.querySelector('.current-value').textContent === 'Outline (Sharp)' &&
      subsClasses(win) === 'ytaf-subs-edge-sharp-black', subsClasses(win));
    t('...and Outline Colour is live', color.style.opacity === '1', color.style.opacity);
    color.click();
    t('Outline Colour has Black only', color.querySelector('.current-value').textContent === 'Black' &&
      subsClasses(win) === 'ytaf-subs-edge-sharp-black', subsClasses(win));
    const opacity = rowOf('Subtitle Opacity');
    t('Subtitle Opacity starts at 100% (Nuvio\'s 20 levels)', !!opacity &&
      opacity.querySelector('.current-value').textContent === '100%');
    if (opacity) {
      opacity.click();
      opacity.click();
      const css = (win.document.getElementById('ytaf-subtitle-look') || {}).textContent || '';
      t('...on to 90%: the lines are dimmed', opacity.querySelector('.current-value').textContent === '90%' &&
        subsClasses(win) === 'ytaf-subs-edge-sharp-black ytaf-subs-opacity-p90' &&
        /html\.ytaf-subs-opacity-p90 \.ytp-caption-segment \{ opacity: 0\.9 !important; \}/.test(css), subsClasses(win));
    }
    t('...with no page error', errors.length === 0, errors[0]);
  }

  // ---- OLED Care: the channel page's fade into grey, black ----
  {
    const { win, errors } = boot({});
    await wait(50);
    const style = win.document.getElementById('ytaf-oled-gradients');
    const css = style ? style.textContent : '';
    t('the black fades are in the page', !!style);
    t('...only under OLED Care', css.length > 0 && css.split('\n').filter((l) => /\{/.test(l))
      .every((l) => /^html\.oled-theme-active /.test(l) || /\{ background-image/.test(l)), css.slice(0, 80));
    t('...for the channel backdrop (.Vdm04 :before)', /html\.oled-theme-active \.Vdm04\.\w+:before/.test(css));
    t('...with no grey left in them', !/15,\s*15,\s*15|#0f0f0f/i.test(css));
    t('...and the scrolled backdrop, posts and thumbnails black, the skeleton black with an edge',
      /html\.oled-theme-active \.Vdm04\.fB5tAb:before,/.test(css) && /html\.oled-theme-active \.gQqvS \{ background-color: #000 !important; box-shadow: inset 0 0 0 2px #2a2a2a !important; \}/.test(css) &&
      /html\.oled-theme-active ytlr-thumbnail-details \{ background-color: #000 !important; \}/.test(css));
    t('...with no page error', errors.length === 0, errors[0]);
  }
});
