export default defineBackground(() => {
  // Відкривати бічну панель при кліку на іконку розширення
  chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((error) => console.error(error));
});
