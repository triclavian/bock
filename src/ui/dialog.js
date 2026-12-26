// A click on the dialog itself can be inside its padding or on the backdrop.
export function bindDialogClose(dialog, closeSelector) {
  dialog.addEventListener("click", (event) => {
    if (event.target.closest(closeSelector)) return dialog.close();
    if (event.target !== dialog) return;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    if (x < left || x > right || y < top || y > bottom) dialog.close();
  });
}
