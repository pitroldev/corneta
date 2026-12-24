import { IS_MAC, IS_TAURI } from "./api/runtime";

/**
 * WebKit leaves the password mode of macOS on after its field loses the focus, until the page has a caret
 * somewhere else. With that mode on, macOS opens other programs behind Corneta.
 */
export function leavePasswordMode(page: Document) {
  // A caret needs text that can be selected, and most of Corneta's cannot.
  const rest = page.createElement("span");
  rest.textContent = ".";
  rest.ariaHidden = "true";
  rest.style.cssText =
    "position:fixed;top:0;clip-path:inset(50%);-webkit-user-select:text";
  page.body.append(rest);

  let field: EventTarget | null = null;
  const moveCaret = () => {
    const active = page.activeElement;
    // The field stays active while another window has the keyboard, and needs its caret when it comes back.
    if (!field || active === field) return;
    removal.disconnect();
    if (active?.matches("input, textarea")) field = null;
    else page.getSelection()?.collapse(rest.firstChild);
  };
  // WebKit sends no event for a field that has the focus when it leaves the page.
  const removal = new MutationObserver(moveCaret);
  page.addEventListener("focusout", moveCaret);
  // A field that got the focus while another window had the keyboard sends "focus" later, and never "focusin".
  page.addEventListener(
    "focus",
    ({ target }) => {
      if ((target as HTMLInputElement).type === "password") {
        field = target;
        removal.observe(page, { childList: true, subtree: true });
      } else if (page.getSelection()?.type === "None") {
        // The new focus took the caret away, maybe before macOS heard about it.
        moveCaret();
      }
    },
    true,
  );
}

if (IS_TAURI && IS_MAC) leavePasswordMode(document);
