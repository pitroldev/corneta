/** What a Streamlabs theme leaves out: the parts its author did not touch work as usual. */
import type { Surface } from "../look";

const CHAT_HTML = `<div id="log" class="sl__chat__layout"></div>

<script type="text/template" id="chatlist_item">
  <div data-from="{from}" data-id="{messageId}">
    <span class="meta" style="color: {color}">
      <span class="badges"></span>
      <span class="name">{from}</span>
    </span>
    <span class="message">{message}</span>
  </div>
</script>`;

const CHAT_CSS = `* {
  box-sizing: border-box;
}
html,
body {
  height: 100%;
  overflow: hidden;
}
body {
  background: {background_color};
  color: {text_color};
  font-family: var(--font, Roboto, "Segoe UI", sans-serif);
  font-size: {font_size};
  font-weight: 700;
  line-height: 1.5em;
  text-shadow: 0 0 1px #000, 0 0 2px #000;
}
#log {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  padding: 0 10px 10px;
}
#log > div {
  padding-bottom: 0.1em;
  overflow-wrap: anywhere;
  animation:
    fadeInRight 0.3s ease forwards,
    fadeOut 0.5s ease {message_hide_delay} forwards;
}
#log > div.deleted {
  visibility: hidden;
}
#log .meta {
  padding-right: 0.4em;
}
#log .badge {
  height: 1em;
  margin-right: 0.3em;
  vertical-align: middle;
}
#log .emote {
  position: relative;
  padding: 0.4em 0.2em;
  background-position: center;
  background-repeat: no-repeat;
  background-size: contain;
}
#log .emote img {
  height: 1em;
  opacity: 0;
}`;

const ALERT_HTML = `<div id="alert-image-wrap">
  <div id="alert-image">{img}</div>
</div>
<div id="alert-text-wrap">
  <div id="alert-text">
    <div id="alert-message">{messageTemplate}</div>
    <div id="alert-user-message">{userMessage}</div>
  </div>
</div>`;

const ALERT_CSS = `* {
  box-sizing: border-box;
}
html,
body {
  height: 100%;
  overflow: hidden;
}
#alert-image img,
#alert-image video {
  max-width: 100%;
  max-height: 320px;
}
#alert-text {
  padding: 20px;
  text-align: center;
  text-shadow: 0 0 2px #000, 0 0 4px #000;
}
#alert-user-message {
  font-size: 0.75em;
}
#alert-user-message img {
  height: 1em;
  vertical-align: middle;
}`;

export const THEME: Partial<Record<Surface, { html: string; css: string }>> = {
  chat: { html: CHAT_HTML, css: CHAT_CSS },
  alerts: { html: ALERT_HTML, css: ALERT_CSS },
};

/** What a theme may write between braces besides the fields it brings. */
export const THEME_WORDS: Partial<Record<Surface, readonly string[]>> = {
  chat: [
    ...["from", "message", "messageId", "color", "text_color", "font_color"],
    ...["font_color2", "background_color", "font_size", "font_weight"],
    "message_hide_delay",
  ],
  alerts: [
    ...["img", "image", "name", "user", "from", "gifter", "amount"],
    ...["formattedAmount", "formatted_amount", "count", "months", "currency"],
    ...["product", "title", "event", "eventType", "messageTemplate"],
    ...["userMessage", "message", "text_color", "font_color", "font_color2"],
    ...["font_size", "font_weight"],
  ],
};

/** Styles that came inside the HTML. */
const STYLED = /<style|rel\s*=\s*["']?stylesheet/i;

/** An empty tab is one its author never opened. */
export function completeTheme<T extends { html: string; css: string }>(
  page: T,
  surface: Surface,
): T {
  const usual = THEME[surface];
  if (!usual) return page;
  const html = page.html.trim() ? page.html : usual.html;
  const css = page.css.trim() || STYLED.test(html) ? page.css : usual.css;
  return { ...page, html, css };
}
