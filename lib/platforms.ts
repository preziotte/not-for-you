import type { Browser } from 'wxt/browser';

export type PlatformId =
  | 'youtube'
  | 'instagram'
  | 'threads'
  | 'tiktok'
  | 'twitter'
  | 'reddit'
  | 'facebook'
  | 'linkedin'
  | 'patreon';

export interface PlatformOption {
  /** Settings key; content scripts read this flag by name. */
  key: string;
  /** Popup checkbox label. */
  label: string;
  /**
   * Options ship on. Set this false for the ones opinionated enough that
   * turning them on has to be the user's own decision.
   */
  defaultOn?: boolean;
  /**
   * declarativeNetRequest rules installed while this option is on, for the
   * options that are themselves a redirect. Ids are assigned from the
   * option's id block at registration time, so leave `id` set to 0 here.
   */
  dnrRules?: Browser.declarativeNetRequest.Rule[];
}

export interface Platform {
  id: PlatformId;
  label: string;
  /** Popup checkbox label describing the platform's core behavior. */
  enabledLabel: string;
  /** True while the platform has no behavior built yet. */
  comingSoon?: boolean;
  /** Match patterns for host_permissions and content script injection. */
  matches: string[];
  /**
   * declarativeNetRequest redirect rules for this platform. Rule ids are
   * assigned from the platform's id block at registration time, so leave
   * `id` set to 0 here.
   */
  dnrRules: Browser.declarativeNetRequest.Rule[];
  /**
   * Additional independent toggles rendered under the enabled checkbox.
   * Each defaults to on and is independent of `enabled` (only the global
   * disable overrides everything).
   */
  options: PlatformOption[];
}

/**
 * Each platform owns a block of 100 DNR rule ids, starting at
 * (index + 1) * 100, so rules can be added or removed per platform without
 * colliding. Inside that block the platform's own rules take the first ten
 * ids and each option takes the ten after that, so an option's rules keep
 * their ids when a rule is added to the platform above them.
 */
export const RULE_ID_BLOCK = 100;
export const OPTION_ID_BLOCK = 10;

/**
 * Appended to every feed redirect so the content script on the far side
 * knows the page load was ours and can show the reminder (lib/notice.ts).
 * A fragment never reaches the server, and the script strips it at
 * document_start, before the site's own code runs.
 */
export const NOTICE_MARK = '#nfy';

/**
 * TikTok paths that serve the For You feed: "/", the legacy /foryou alias,
 * and the locale-prefixed home pages (/en/, /de-DE/, /zh-Hant-TW/, about 56
 * of them, which is where search results and hreflang links land). Matched
 * by shape rather than by list; a short path that is not a locale is a 404
 * on TikTok anyway. Shared by the DNR rule and the content script, so it
 * has to stay valid in both RE2 and JS.
 */
export const TIKTOK_HOME_PATH =
  '/(foryou/?|[a-z]{2,3}(-[A-Za-z0-9]{2,4}){0,2}/?)?';

export const PLATFORMS: Platform[] = [
  {
    id: 'youtube',
    enabledLabel: 'Show Subscriptions, not the Home feed',
    label: 'YouTube',
    matches: ['*://www.youtube.com/*', '*://youtube.com/*'],
    options: [
      { key: 'autoplayOff', label: 'Turn off autoplay' },
      { key: 'hideShorts', label: 'Hide Shorts row' },
      { key: 'hideRelated', label: 'Hide what to watch next' },
    ],
    dnrRules: [
      {
        id: 0,
        priority: 1,
        action: {
          type: 'redirect',
          redirect: {
            regexSubstitution: `https://www.youtube.com/feed/subscriptions${NOTICE_MARK}`,
          },
        },
        condition: {
          // Home page only, with or without query params.
          regexFilter: '^https?://(www\\.)?youtube\\.com/(\\?.*)?$',
          resourceTypes: ['main_frame'],
        },
      },
    ],
  },
  {
    id: 'instagram',
    enabledLabel: 'Show Following, not the Home feed',
    label: 'Instagram',
    matches: ['*://www.instagram.com/*', '*://instagram.com/*'],
    options: [{ key: 'hideRails', label: 'Hide suggestions sidebar' }],
    dnrRules: [
      {
        id: 0,
        priority: 1,
        action: {
          type: 'redirect',
          redirect: {
            regexSubstitution: `https://www.instagram.com/?variant=following${NOTICE_MARK}`,
          },
        },
        condition: {
          // Bare home page only. The redirect target has a query string, so
          // it cannot match this condition and loop (RE2 has no lookaheads,
          // hence no `?variant=` exclusion).
          regexFilter: '^https?://(www\\.)?instagram\\.com/$',
          resourceTypes: ['main_frame'],
        },
      },
    ],
  },
  {
    id: 'twitter',
    enabledLabel: 'Show Following, not the “For You” feed',
    label: 'X / Twitter',
    matches: ['*://x.com/*', '*://twitter.com/*'],
    dnrRules: [],
    options: [{ key: 'hideRails', label: 'Hide trends & suggestions' }],
  },
  {
    id: 'tiktok',
    enabledLabel: 'Show Following, not the “For You” feed',
    label: 'TikTok',
    matches: ['*://www.tiktok.com/*', '*://tiktok.com/*'],
    options: [{ key: 'hideRails', label: 'Hide header bar' }],
    dnrRules: [
      {
        id: 0,
        priority: 1,
        action: {
          type: 'redirect',
          redirect: {
            regexSubstitution: `https://www.tiktok.com/following${NOTICE_MARK}`,
          },
        },
        condition: {
          regexFilter: `^https?://(www\\.)?tiktok\\.com${TIKTOK_HOME_PATH}(\\?.*)?$`,
          resourceTypes: ['main_frame'],
        },
      },
    ],
  },
  {
    id: 'facebook',
    enabledLabel: 'Show the Feeds view, not Home',
    label: 'Facebook',
    matches: ['*://www.facebook.com/*', '*://facebook.com/*'],
    options: [{ key: 'hideReels', label: 'Hide the Reels tab' }],
    dnrRules: [
      {
        id: 0,
        priority: 1,
        action: {
          type: 'redirect',
          redirect: {
            regexSubstitution: `https://www.facebook.com/?filter=all&sk=h_chr${NOTICE_MARK}`,
          },
        },
        condition: {
          // Bare home page only. The redirect target carries a query
          // string, so it cannot match this condition and loop; home URLs
          // that arrive with tracking params are left to the content
          // script (same tradeoff as Instagram).
          regexFilter: '^https?://(www\\.)?facebook\\.com/$',
          resourceTypes: ['main_frame'],
        },
      },
    ],
  },
  /*
   * Reddit got a recommendation feed in its 2026-10-28 redesign: the home
   * page now opens on "Discover" (communities you joined mixed with ones
   * Reddit picks for you), with "Following" beside it. Before that, home
   * was subscribed-only (measured 2026-08-05: 400 posts, all from joined
   * subreddits), which is why this platform used to be cleanup only.
   *
   * Following has no URL of its own (the page stays at "/"), so there is no
   * redirect; the content script clicks the tab, like X. Reddit stores the
   * choice on the account, so one click usually settles it for good.
   *
   * Ranking inside Following is still left alone: Best is community votes
   * on posts from communities you joined, not a model of you.
   */
  {
    id: 'reddit',
    enabledLabel: 'Show Following, not the “Discover” feed',
    label: 'Reddit',
    matches: ['*://www.reddit.com/*', '*://reddit.com/*'],
    dnrRules: [],
    options: [
      { key: 'hidePromoted', label: 'Hide promoted posts and ads' },
      { key: 'hideRecommendations', label: 'Hide Reddit’s recommendations' },
      {
        key: 'oldReddit',
        label: 'Use old Reddit',
        // Off by default: it is the most complete answer available on this
        // platform and also the most opinionated, so it stays a choice.
        defaultOn: false,
        dnrRules: [
          {
            id: 0,
            priority: 1,
            action: {
              type: 'redirect',
              redirect: { regexSubstitution: 'https://old.reddit.com/\\1' },
            },
            condition: {
              // Whole host, path and query preserved. old.reddit.com does
              // not match the pattern (the optional group covers "www."
              // only), so the target cannot loop back through this rule.
              regexFilter: '^https?://(?:www\\.)?reddit\\.com/(.*)',
              resourceTypes: ['main_frame'],
            },
          },
        ],
      },
    ],
  },
  {
    id: 'linkedin',
    enabledLabel: 'Show Network, not the “For You” feed',
    label: 'LinkedIn',
    matches: ['*://www.linkedin.com/*', '*://linkedin.com/*'],
    dnrRules: [
      {
        id: 0,
        priority: 1,
        action: {
          type: 'redirect',
          redirect: {
            regexSubstitution: `https://www.linkedin.com/feed/network/${NOTICE_MARK}`,
          },
        },
        condition: {
          // Only the For you tab's own URL. Bare /feed/ is left alone: on
          // accounts still on the older single-feed layout it is the feed,
          // and /feed/network/ may not exist there. On the new layout it
          // is rewritten to /feed/foryou/ in-app, where the content script
          // clicks the Network tab.
          regexFilter:
            '^https?://(www\\.)?linkedin\\.com/feed/foryou/?(\\?.*)?$',
          resourceTypes: ['main_frame'],
        },
      },
    ],
    options: [
      { key: 'hidePromoted', label: 'Hide promoted & suggested posts' },
      { key: 'hideRails', label: 'Hide news sidebar' },
    ],
  },
  {
    id: 'threads',
    options: [],
    enabledLabel: 'Show Following, not the “For You” feed',
    label: 'Threads',
    matches: [
      '*://www.threads.com/*',
      '*://threads.com/*',
      '*://www.threads.net/*',
      '*://threads.net/*',
    ],
    dnrRules: [
      {
        id: 0,
        priority: 1,
        action: {
          type: 'redirect',
          redirect: {
            regexSubstitution: `https://www.threads.com/following${NOTICE_MARK}`,
          },
        },
        condition: {
          // Home page only; /following is a distinct path, so no loop.
          regexFilter: '^https?://(www\\.)?threads\\.(com|net)/(\\?.*)?$',
          resourceTypes: ['main_frame'],
        },
      },
    ],
  },
  /*
   * Patreon's feed has two tabs (seen live 2026-12-06): "Home" at /feed,
   * the default, and "Memberships" at /feed/membership, posts from the
   * creators you are a member of. /home is included on the word of issue
   * #6, which reports it as another address for the Home feed.
   */
  {
    id: 'patreon',
    options: [{ key: 'hideRails', label: 'Hide suggested creators' }],
    enabledLabel: 'Show Memberships, not the Home feed',
    label: 'Patreon',
    matches: ['*://www.patreon.com/*', '*://patreon.com/*'],
    dnrRules: [
      {
        id: 0,
        priority: 1,
        action: {
          type: 'redirect',
          redirect: {
            regexSubstitution: `https://www.patreon.com/feed/membership${NOTICE_MARK}`,
          },
        },
        condition: {
          // /home and /feed only. Bare "/" is left alone: logged out it is
          // the marketing page, and logged in Patreon itself redirects it
          // to /feed, which this rule then catches.
          regexFilter:
            '^https?://(www\\.)?patreon\\.com/(home|feed)/?(\\?.*)?$',
          resourceTypes: ['main_frame'],
        },
      },
    ],
  },
];

/**
 * Match patterns for a platform's content script. Content scripts read this
 * rather than repeating their patterns, so a host added here is always both
 * requested in host_permissions and actually injected into; the two drifting
 * apart means asking for a permission we never use.
 */
export function matchesFor(id: PlatformId): string[] {
  return PLATFORMS.find((p) => p.id === id)!.matches;
}

/**
 * The DNR rules a platform wants installed given its current flags, with
 * concrete ids assigned from its id block. Takes plain flags rather than
 * PlatformSettings so that settings.ts can keep depending on this module
 * and not the other way around.
 */
export function rulesFor(
  platform: Platform,
  flags: Record<string, boolean>,
): Browser.declarativeNetRequest.Rule[] {
  const base = (PLATFORMS.indexOf(platform) + 1) * RULE_ID_BLOCK;
  const rules = flags.enabled
    ? platform.dnrRules.map((rule, i) => ({ ...rule, id: base + i }))
    : [];
  platform.options.forEach((option, index) => {
    if (!option.dnrRules || !flags[option.key]) return;
    const optionBase = base + (index + 1) * OPTION_ID_BLOCK;
    rules.push(
      ...option.dnrRules.map((rule, i) => ({ ...rule, id: optionBase + i })),
    );
  });
  return rules;
}
