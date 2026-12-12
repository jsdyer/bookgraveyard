// Preserve links shared before this view had its own page.
function openSavedView() {
  if (location.hash === '#google-books') location.replace('./google-books/');
}
openSavedView();
window.addEventListener('hashchange', openSavedView);
