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
  // Every selector of every rule, one per line or several before a "{".
  const rules = css.split('}').map((r) => r.trim()).filter(Boolean).map((r) => {
    const open = r.indexOf('{');
    return { selectors: r.slice(0, open).split(',').map((sel) => sel.trim()), body: r.slice(open + 1).trim() };
  });
  const ungated = rules.flatMap((r) => r.selectors).filter((sel) => !/^html\.oled-theme-active \S/.test(sel));
  t('...every selector of every rule only under OLED-Care Mode', rules.length > 0 && ungated.length === 0, ungated[0]);
  const notBackground = rules.find((r) => !/^background-(?:image|color): [^;]+ !important;$/.test(r.body));
  t('...each rule one background declaration, nothing else', !notBackground,
    notBackground && notBackground.selectors[0] + ' { ' + notBackground.body.slice(0, 120));
  t('...for the channel backdrop (.Vdm04 :before)', /html\.oled-theme-active \.Vdm04\.\w+:before/.test(css));
  t('...with no grey left in them', !/15,\s*15,\s*15|#0f0f0f/i.test(css));
  t('...the scrolled backdrop, posts and thumbnails with a picture filled black',
    /html\.oled-theme-active \.Vdm04\.fB5tAb:before,/.test(css) && /html\.oled-theme-active \.IF1t9e,/.test(css) &&
    /html\.oled-theme-active ytlr-thumbnail-details\[style\*="url\("\] \{ background-color: #000 !important; \}/.test(css));
  t('...the loading skeleton left grey', !/gQqvS/.test(css));
  t('...with no page error', errors.length === 0, errors[0]);
});
