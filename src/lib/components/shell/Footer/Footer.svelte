<script lang="ts">
  // Use the global version variable injected by Vite
  const version = __APP_VERSION__;

  /**
   * Where the catalogue comes from. MangaUpdates' and MangaDex's API terms
   * require a credit and TheTVDB's require attribution; the rest are credited
   * because the data is theirs. The credit is site-wide on purpose: fields are
   * merged downstream and no longer know which source they came from, so
   * there are no per-page or per-title credits. Add a source here, not a
   * second credit elsewhere.
   */
  const sources = [
    { name: 'MyAnimeList', href: 'https://myanimelist.net' },
    { name: 'AniList', href: 'https://anilist.co' },
    { name: 'TheTVDB', href: 'https://thetvdb.com' },
    { name: 'MangaUpdates', href: 'https://www.mangaupdates.com' },
    { name: 'MangaDex', href: 'https://mangadex.org' },
  ] as const;
</script>

<footer class="footer">
  <div class="footer-main">
    <span>&copy; {new Date().getFullYear()} weeb.vip</span>
    <div class="footer-links">
      <a href="/about">About</a>
      <a href="https://gateway.weeb.vip/graphql">API</a>
      <a href="https://github.com/weeb-vip">GitHub</a>
      <span class="version">v{version}</span>
    </div>
  </div>
  <p class="footer-credits">
    weeb.vip compiles anime and manga information from several sources, including
    {#each sources as source, i (source.name)}<a href={source.href} rel="noopener"
        >{source.name}</a
      >{i < sources.length - 2 ? ', ' : i === sources.length - 2 ? ' and ' : '.'}{/each}
  </p>
</footer>

<style>
  .footer {
    padding: var(--weeb-section-py, 40px) var(--weeb-section-px, 48px);
    margin-top: 40px;
    border-top: 1px solid var(--weeb-border);
    font-size: 12px;
    color: var(--weeb-fg-muted);
  }
  .footer-main {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .footer-links {
    display: flex;
    gap: 20px;
    align-items: center;
  }
  .footer-links a {
    color: var(--weeb-fg-secondary);
    text-decoration: none;
    transition: color 0.15s;
    position: relative;
  }
  /* WCAG 2.5.5: these rendered 21-42px wide and 20px tall. */
  .footer-links a::after {
    content: '';
    position: absolute;
    inset: -13px -12px;
  }
  .footer-links a:hover {
    color: var(--weeb-fg);
  }
  .version {
    font-size: 12px;
    color: var(--weeb-fg-muted);
    font-family: var(--weeb-font-mono);
  }

  /* A sentence, not a nav row: the links sit inline in prose (the WCAG 2.5.8
     inline exception), so they keep an underline to stand apart from the
     muted text around them by more than colour. */
  .footer-credits {
    margin: 20px 0 0;
    line-height: 1.7;
  }
  .footer-credits a {
    color: var(--weeb-fg-secondary);
    text-decoration: underline;
    text-decoration-color: color-mix(in oklch, currentColor 40%, transparent);
    text-underline-offset: 3px;
    transition:
      color 0.15s,
      text-decoration-color 0.15s;
  }
  .footer-credits a:hover {
    color: var(--weeb-fg);
    text-decoration-color: currentColor;
  }

  @media (max-width: 768px) {
    .footer-main {
      flex-direction: column;
      gap: 16px;
      text-align: center;
    }
    .footer-credits {
      text-align: center;
      max-width: 34em;
      margin-inline: auto;
    }
  }
  @media (max-width: 480px) {
    .footer {
      padding: 24px 16px;
    }
  }
</style>
