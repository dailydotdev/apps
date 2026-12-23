// Puts a live Agentstore card where this script tag is:
// <script src="https://daily.dev/agents/embed.js" data-agent="game-art"></script>
// Attributes: data-agent (one Agent) or data-by (all of a creator's Agents),
// data-size (wide, tall or line) and data-theme (dark or light).
(function embedAgent() {
  const script = document.currentScript;
  const { agent, by, size = 'wide', theme = 'dark' } = script?.dataset ?? {};
  if (!agent && !by) {
    return;
  }

  // The widest each one gets, and its height until it says how tall it is
  const sizes = {
    wide: ['36rem', 180],
    tall: ['20rem', 348],
    line: ['28rem', 58],
    list: ['28rem', 220],
  };
  const [maxWidth, height] =
    (agent && sizes[size]) || sizes[agent ? 'wide' : 'list'];
  const url = new URL(
    agent
      ? `embed/agent/${encodeURIComponent(agent)}`
      : `embed/by/${encodeURIComponent(by)}`,
    script.src,
  );
  url.searchParams.set('theme', theme);
  if (agent) {
    url.searchParams.set('size', size);
  }

  const frame = document.createElement('iframe');
  frame.src = url;
  frame.title = 'Agentstore';
  frame.loading = 'lazy';
  // Without the color scheme, a dark page puts a white box behind the corners
  frame.style.cssText = `display:block;width:100%;max-width:${maxWidth};height:${height}px;border:0;color-scheme:light`;
  window.addEventListener('message', ({ source, data }) => {
    if (source === frame.contentWindow && data?.agentstoreEmbed > 0) {
      frame.style.height = `${data.agentstoreEmbed}px`;
    }
  });
  script.after(frame);
})();
