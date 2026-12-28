// The toolbar icon. While a film is open it opens the settings in the player; otherwise it says how
// to start, and shows how much is remembered.
(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const film = await chrome.tabs.sendMessage(tab.id, 'panel').catch(() => false); // not on a page we know
  if (film) return window.close();
  document.body.hidden = false;

  const saved = document.getElementById('saved');
  const forget = document.getElementById('forget');
  const show = async () => {
    const films = (await chrome.storage.local.getKeys()).filter((key) => key.startsWith('film:')).length;
    saved.textContent = films ? `${films} ${films === 1 ? 'film' : 'films'} saved` : 'No films saved yet';
    forget.hidden = !films;
    forget.textContent = 'Delete all';
  };
  let sure = false;
  forget.addEventListener('click', async () => {
    if (sure) {
      const keys = (await chrome.storage.local.getKeys()).filter((key) => /^(?:film|file):/.test(key));
      await chrome.storage.local.remove(keys);
      await show();
    } else {
      forget.textContent = 'Delete them and their files?';
    }
    sure = !sure;
  });
  show();
})();
