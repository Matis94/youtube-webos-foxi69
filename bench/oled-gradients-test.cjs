/**
 * oled-gradients.js: with OLED-Care Mode, the channel page's fades and fills
 * that YouTube leaves grey drawn in black.
 *
 * Usage: node bench/oled-gradients-test.cjs [dist/webOSUserScripts/userScript.js] [legacy|modern]
 */
const { createReporter, bootPage, wait, UA } = require('./harness.cjs');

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

const { t, run } = createReporter();

run(async () => {
  const { win, errors } = boot({});
  await wait(50);
  const style = win.document.getElementById('ytaf-oled-gradients');
  const css = style ? style.textContent : '';
  t('the black fades are in the page', !!style);
  t('...only under OLED-Care Mode', css.length > 0 && css.split('\n').filter((l) => /\{/.test(l))
    .every((l) => /^html\.oled-theme-active /.test(l) || /\{ background-(?:image|color)/.test(l)), css.slice(0, 80));
  t('...for the channel backdrop (.Vdm04 :before)', /html\.oled-theme-active \.Vdm04\.\w+:before/.test(css));
  t('...with no grey left in them', !/15,\s*15,\s*15|#0f0f0f/i.test(css));
  t('...the scrolled backdrop, posts and thumbnails with a picture filled black',
    /html\.oled-theme-active \.Vdm04\.fB5tAb:before,/.test(css) && /html\.oled-theme-active \.IF1t9e,/.test(css) &&
    /html\.oled-theme-active ytlr-thumbnail-details\[style\*="url\("\] \{ background-color: #000 !important; \}/.test(css));
  t('...the loading skeleton left grey', !/gQqvS/.test(css));
  t('...with no page error', errors.length === 0, errors[0]);
});
