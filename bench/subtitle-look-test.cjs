/**
 * subtitle-look.js: subtitle text colour, outlines, outline colour, background
 * and opacity, as classes on <html> read by one stylesheet.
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

// A caption line as the player writes it: its look in an inline style.
function addCaption(win) {
  const doc = win.document;
  const container = doc.createElement('div');
  container.className = 'ytp-caption-window-container';
  const windowEl = doc.createElement('div');
  windowEl.className = 'caption-window';
  const line = doc.createElement('span');
  line.className = 'ytp-caption-segment';
  line.setAttribute('style', 'color: rgb(255, 255, 255); background-color: rgba(8, 8, 8, 0.75); opacity: 1; text-shadow: none;');
  line.textContent = 'A caption line';
  windowEl.appendChild(line);
  container.appendChild(windowEl);
  doc.body.appendChild(container);
  return line;
}
// What the line looks like now.
const lookOf = (win, line) => {
  const c = win.getComputedStyle(line);
  return { color: c.color, background: c.backgroundColor, opacity: c.opacity, shadow: c.textShadow };
};
const sameLook = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const { t, run } = createReporter();

run(async () => {
  // ---- All YouTube's: nothing added ----
  {
    const { win, errors } = boot({});
    await wait(50);
    t('defaults: no subtitle class and no stylesheet', subsClasses(win) === '' &&
      !win.document.getElementById('ytaf-subtitle-look'), subsClasses(win));
    const line = addCaption(win);
    const look = lookOf(win, line);
    t('...a caption line keeps the player\'s own look', look.color === 'rgb(255, 255, 255)' &&
      look.background === 'rgba(8, 8, 8, 0.75)' && look.opacity === '1', JSON.stringify(look));
    t('...with no page error', errors.length === 0, errors[0]);
  }

  // ---- The look on a caption line: set, then back to YouTube's ----
  {
    const { win, errors } = boot({
      subtitleTextColor: 'orange', subtitleOutline: 'sharp', subtitleBackground: 'black75', subtitleOpacity: 'p50'
    });
    const line = addCaption(win);
    const theirs = { color: 'rgb(255, 255, 255)', background: 'rgba(8, 8, 8, 0.75)', opacity: '1' };
    await wait(50);
    const look = lookOf(win, line);
    t('a caption line: Orange text over the player\'s white', look.color === 'rgb(255, 165, 0)', look.color);
    t('...Black 75% behind it', look.background === 'rgba(0, 0, 0, 0.75)', look.background);
    t('...dimmed to 50%', look.opacity === '0.5', look.opacity);
    // 24 shadows at 1080p; in a 720p window (ytaf-vp-720) the 2/3-size disk has 12.
    const small = win.document.documentElement.classList.contains('ytaf-vp-720');
    t('...with the sharp outline (no blur, black)', shadows(look.shadow).length === (small ? 12 : 24) &&
      shadows(look.shadow).every((x) => / 0 rgba?\(0, 0, 0[,)]/.test(x)), look.shadow);

    trustedKey(win, 404);
    await until(() => win.document.querySelector('.ytaf-ui-container'));
    const panel = win.document.querySelector('.ytaf-ui-container');
    for (let i = 0; i < 20; i++) panel.ensurePage(i);
    const rowOf = (label) => [...panel.querySelectorAll('.shortcut-control-row')]
      .find((r) => (r.querySelector('.shortcut-label') || {}).textContent.trim() === label);
    // Clicks a row on until it shows the value (at most once round).
    const cycleTo = (label, value) => {
      const row = rowOf(label);
      if (!row) return false;
      const shown = () => row.querySelector('.current-value').textContent;
      for (let i = 0; i < 25 && shown() !== value; i++) row.click();
      return shown() === value;
    };
    const back = cycleTo('Subtitle Text Colour', 'YouTube\'s Default') &&
      cycleTo('Subtitle Outline', 'YouTube\'s Default') && cycleTo('Subtitle Background', 'YouTube\'s Default') &&
      cycleTo('Subtitle Opacity', '100%');
    await wait(50);
    const after = lookOf(win, line);
    t('...back to YouTube\'s Default in the panel: the player\'s look again', back && sameLook(
      { color: after.color, background: after.background, opacity: after.opacity }, theirs) &&
      shadows(after.shadow).length < 2, JSON.stringify(after));
    t('...with no page error', errors.length === 0, errors[0]);
  }

  // ---- Light Grey text, Outline (sharp) in Black, no background ----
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
    t('Light Grey is #d9d9d9', /html\.ytaf-subs-color-lightGrey \.ytp-caption-segment \{ color: #d9d9d9 !important; \}/.test(css));
    t('Orange, Red and Light Red are there, 8 colours in all',
      /ytaf-subs-color-orange \.ytp-caption-segment \{ color: #ffa500/.test(css) &&
      /ytaf-subs-color-red \.ytp-caption-segment \{ color: #ff5050/.test(css) &&
      /ytaf-subs-color-lightRed \.ytp-caption-segment \{ color: #ff6b6b/.test(css) &&
      (css.match(/ytaf-subs-color-/g) || []).length === 8);
    const sharp = (/html\.ytaf-subs-edge-sharp-black \.ytp-caption-segment \{ text-shadow: ([^!]+) !important; \}/.exec(css) || [])[1] || '';
    const parts = shadows(sharp.trim());
    t('Outline (sharp): a 2 px disk of whole-pixel copies (24), no blur', parts.length === 24 &&
      parts.every((p) => / 0 rgba?\(/.test(p)), String(parts.length));
    t('...pure black, round corners at partial coverage', parts.includes('2px 0px 0 rgb(0, 0, 0)') &&
      parts.includes('2px 1px 0 rgba(0, 0, 0, 0.76)') && parts.includes('2px 2px 0 rgba(0, 0, 0, 0.17)'));
    t('None: no box behind the lines nor the caption window',
      /html\.ytaf-subs-bg-none \.ytp-caption-segment \{ background-color: transparent !important; \}/.test(css) &&
      /html\.ytaf-subs-bg-none \.ytp-caption-window-container \.caption-window \{ background-color: transparent !important; \}/.test(css));
    t('...with no page error', errors.length === 0, errors[0]);
  }

  // ---- Outline (soft): a blurred ring, Black is #222222 ----
  {
    const { win } = boot({ subtitleOutline: 'soft' });
    await wait(50);
    const css = (win.document.getElementById('ytaf-subtitle-look') || {}).textContent || '';
    const soft = (/html\.ytaf-subs-edge-soft-black \.ytp-caption-segment \{ text-shadow: ([^!]+) !important; \}/.exec(css) || [])[1] || '';
    const parts = shadows(soft.trim());
    t('Outline (soft): 8 shadows of 2.25 px, blurred 2.25 px, in #222222', parts.length === 8 &&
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
    t('Subtitle Outline on to Outline (soft)', outline.querySelector('.current-value').textContent === 'Outline (soft)' &&
      subsClasses(win) === 'ytaf-subs-edge-soft-black', subsClasses(win));
    outline.click();
    t('Subtitle Outline on to Outline (sharp)', outline.querySelector('.current-value').textContent === 'Outline (sharp)' &&
      subsClasses(win) === 'ytaf-subs-edge-sharp-black', subsClasses(win));
    t('...and Outline Colour is live', color.style.opacity === '1', color.style.opacity);
    color.click();
    t('Outline Colour has Black only', color.querySelector('.current-value').textContent === 'Black' &&
      subsClasses(win) === 'ytaf-subs-edge-sharp-black', subsClasses(win));
    outline.click();
    t('Subtitle Outline on to Outline (bold)', outline.querySelector('.current-value').textContent === 'Outline (bold)' &&
      subsClasses(win) === 'ytaf-subs-edge-bold-black', subsClasses(win));
    outline.click();
    t('Subtitle Outline wraps from bold to YouTube\'s Default',
      outline.querySelector('.current-value').textContent === 'YouTube\'s Default' && subsClasses(win) === '', subsClasses(win));
    const opacity = rowOf('Subtitle Opacity');
    t('Subtitle Opacity starts at 100% (20 levels)', !!opacity &&
      opacity.querySelector('.current-value').textContent === '100%');
    if (opacity) {
      opacity.click();
      opacity.click();
      const css = (win.document.getElementById('ytaf-subtitle-look') || {}).textContent || '';
      t('...on to 90%: the lines are dimmed', opacity.querySelector('.current-value').textContent === '90%' &&
        subsClasses(win) === 'ytaf-subs-opacity-p90' &&
        /html\.ytaf-subs-opacity-p90 \.ytp-caption-segment \{ opacity: 0\.9 !important; \}/.test(css), subsClasses(win));
    }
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
