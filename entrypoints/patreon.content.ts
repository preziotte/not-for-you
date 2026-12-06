import { defineContentScript } from '#imports';
import { matchesFor } from '../lib/platforms';
import { getEffective, watchSettings } from '../lib/settings';
import { watchSpaNavigation } from '../lib/spa';

/**
 * "Creators for you", the sidebar beside the feed (markup from the
 * Memberships tab, 2026-12-06): main > ... > div (sticky, fixed width) > aside > section,
 * and the section's heading links to /explore/creators with
 * type=suggested-campaigns. Class names are build hashes, so that link is
 * the handle. The section goes, and the fixed-width column around it goes
 * too when that section is all the aside holds, so nothing unrelated is
 * hidden and no empty column is left behind.
 */
const LINK = 'a[href*="type=suggested-campaigns"]';
const ON = 'html[data-nfy-pt-rails] main';
// :only-child rather than a "no other section" test, because :has() cannot
// be nested inside :has().
const RAIL_CSS = `
${ON} aside > section:has(${LINK}),
${ON} div:has(> aside > section:only-child ${LINK}) {
  display: none !important;
}`;

export default defineContentScript({
  matches: matchesFor('patreon'),
  runAt: 'document_start',
  main() {
    watchSpaNavigation('patreon', (url) =>
      /^\/(home|feed)\/?$/.test(url.pathname) ? '/feed/membership' : null,
    );

    const railStyle = document.createElement('style');
    railStyle.textContent = RAIL_CSS;
    (document.head ?? document.documentElement).append(railStyle);

    const syncRails = async () => {
      const patreon = await getEffective('patreon');
      document.documentElement.toggleAttribute(
        'data-nfy-pt-rails',
        patreon.hideRails,
      );
    };
    void syncRails();
    watchSettings(() => void syncRails());
  },
});
