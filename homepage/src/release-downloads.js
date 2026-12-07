async function connectReleaseDownloads() {
  const response = await fetch('https://api.github.com/repos/Ledpa7/keysor/releases/latest', {
    cache: 'no-cache',
  });
  if (!response.ok) return;

  const release = await response.json();
  for (const link of document.querySelectorAll('a[data-release-extension]')) {
    const extension = '.' + link.dataset.releaseExtension;
    const matches = release.assets.filter(asset =>
      asset.state === 'uploaded' && asset.name.toLowerCase().endsWith(extension)
    );
    if (matches.length === 1) link.href = matches[0].browser_download_url;
  }
}

connectReleaseDownloads().catch(() => {
  // The links already point to the latest release for manual selection.
});
