/**
 * The key is still writing a character, with a dead key or an input method, and belongs to it: Enter
 * then only accepts what is being written. WebKit ends the writing before it tells of that Enter,
 * which keeps nothing but this code.
 */
export const isComposing = ({
  isComposing,
  keyCode,
}: Pick<KeyboardEvent, "isComposing" | "keyCode">) =>
  isComposing || keyCode === 229;

/**
 * Enter also sends the form its field is in, and no handler of that field gets to stop it. While a
 * character is being written its name can be "Process", and only its code tells which key it is.
 */
export function keepFromSending(
  event: Pick<
    KeyboardEvent,
    "key" | "code" | "isComposing" | "keyCode" | "preventDefault"
  >,
): void {
  const isEnter = event.key === "Enter" || /^(Numpad)?Enter$/.test(event.code);
  if (isEnter && isComposing(event)) event.preventDefault();
}

/**
 * Some keyboards give that Enter no name at all, so no form is sent from a field where a character is
 * still being written. A button of the form can always send it: pressing one ends the writing first.
 */
export function holdFormsWhileWriting(page: EventTarget): void {
  let field: EventTarget | null = null;
  let ending: ReturnType<typeof setTimeout> | undefined;
  page.addEventListener(
    "compositionstart",
    ({ target }) => {
      clearTimeout(ending);
      field = target;
    },
    true,
  );
  page.addEventListener(
    "compositionend",
    () => {
      // Where the writing ends before the Enter that ended it, both come together.
      ending = setTimeout(() => (field = null));
    },
    true,
  );
  page.addEventListener(
    "submit",
    (event) => {
      if (!field || field !== document.activeElement) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
}
