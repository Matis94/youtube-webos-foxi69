/**
 * subtitle-look.js: subtitle text colour, outlines, outline colour and
 * background, as classes on <html> read by one stylesheet.
 *
 * Usage: node bench/subtitle-look-test.cjs [dist/webOSUserScripts/userScript.js] [legacy|modern]
 */
const { createReporter, bootPage, trustedKey, wait, until, UA } = require('./harness.cjs');

function boot(config, beforeEval) {
  return bootPage({
    bodyClass: 'WEB_PAGE_TYPE_BROWSE',
    userAgent: UA.webos23,
    launchParams: '{}',
    raf: 'timer',
    config: Object.assign({ enableSponsorBlock: false, enableAutoLogin: false }, config),
    beforeEval,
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
    t('Orange, Red and Light Red are there, and no other Nuvio colour',
      /ytaf-subs-color-orange \.ytp-caption-segment \{ color: #ffa500/.test(css) &&
      /ytaf-subs-color-red \.ytp-caption-segment \{ color: #ff5050/.test(css) &&
      /ytaf-subs-color-lightRed \.ytp-caption-segment \{ color: #ff6b6b/.test(css) &&
      (css.match(/ytaf-subs-color-/g) || []).length === 8);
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
    outline.click();
    t('Subtitle Outline on to Outline (bold)', outline.querySelector('.current-value').textContent === 'Outline (bold)' &&
      subsClasses(win).includes('ytaf-subs-edge-bold-black') && !subsClasses(win).includes('ytaf-subs-edge-sharp-black'));
    outline.click();
    t('Subtitle Outline wraps from bold to YouTube\'s Default',
      outline.querySelector('.current-value').textContent === 'YouTube\'s Default' && !subsClasses(win).includes('ytaf-subs-edge-'));
    t('...with no page error', errors.length === 0, errors[0]);
  }

  // ---- Bold uses the font size and enforces a 2 px minimum ----
  const expectedShadows = (negative, positive) => {
    const offsets = [negative, '0', positive];
    return offsets.flatMap(x => offsets.filter(y => x !== '0' || y !== '0')
      .map(y => `${x} ${y} 0 rgba(0, 0, 0, 0.92)`)).sort().join('|');
  };
  const cssShadows = (css, selector) => css.split('\n')
    .find(rule => rule.startsWith(`${selector} { text-shadow: `))?.split('text-shadow: ')[1].split(' !important')[0];
  const sortedShadows = value => value?.split(/, (?![^()]*\))/).sort().join('|');
  const boldSelector = 'html.ytaf-subs-edge-bold-black .ytp-caption-segment';
  {
    const { win, errors } = boot({ subtitleOutline: 'bold' }, (window) => {
      window.CSS = { supports: (property) => property === 'text-shadow' };
    });
    const css = win.document.getElementById('ytaf-subtitle-look').textContent;
    const actual = sortedShadows(cssShadows(css, boldSelector));
    t('bold with CSS max(): all eight black 92% shadows use max(2 px, font size / 16), without blur',
      actual === expectedShadows('calc(-1 * max(2px, 0.0625em))', 'max(2px, 0.0625em)'), actual);
    t('...no page error with CSS max()', errors.length === 0, errors[0]);
  }
  {
    const { win, errors } = boot({ subtitleOutline: 'bold' }, (window) => {
      window.CSS = { supports: () => false };
    });
    const { document } = win;
    const css = document.getElementById('ytaf-subtitle-look').textContent;
    const proportional = sortedShadows(cssShadows(css, boldSelector));
    const minimum = sortedShadows(cssShadows(css, `${boldSelector}.ytaf-subs-bold-min`));
    t('bold without CSS max(): uses eight font-relative shadows',
      proportional === expectedShadows('-0.0625em', '0.0625em'), proportional);
    t('...and eight 2 px shadows for small text', minimum === expectedShadows('-2px', '2px'), minimum);

    const captions = document.createElement('div');
    captions.className = 'ytp-caption-window-container';
    const addLine = (size) => {
      const line = document.createElement('span');
      line.className = 'ytp-caption-segment';
      line.style.fontSize = `${size}px`;
      line.style.textShadow = 'none';
      line.textContent = 'A caption line';
      captions.appendChild(line);
      return line;
    };
    const small = addLine(24);
    const normal = addLine(44);
    document.body.appendChild(captions);
    await until(() => small.classList.contains('ytaf-subs-bold-min'));
    t('...uses the 2 px floor for 24 px text and proportional sizing at 44 px',
      small.classList.contains('ytaf-subs-bold-min') && !normal.classList.contains('ytaf-subs-bold-min'));
    t('...overrides the player\'s inline shadow in both cases',
      win.getComputedStyle(small).textShadow.includes('2px') && win.getComputedStyle(normal).textShadow.includes('0.0625em'));
    small.style.fontSize = '72px';
    normal.style.fontSize = '31px';
    await until(() => normal.classList.contains('ytaf-subs-bold-min'));
    t('...tracks changes to an existing caption line', !small.classList.contains('ytaf-subs-bold-min') &&
      normal.classList.contains('ytaf-subs-bold-min'));
    const exact = addLine(32);
    await wait(50);
    t('...new lines at 32 px use the proportional rule', !exact.classList.contains('ytaf-subs-bold-min'));
    t('...no page error without CSS max()', errors.length === 0, errors[0]);
  }
});
