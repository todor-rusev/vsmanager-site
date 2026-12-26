// Public deployment configuration. No secrets belong in this file.
// Owner-supplied public Umami Cloud tracking configuration (EU storage).
// The adapter permits collection only on the two production host names.
window.VSM_SITE_CONFIG = Object.freeze({
  // Public Store offer verified for BG and US; clean install remains separate QA.
  windowsStoreAvailable: true,
  // Windows installers with a verified Authenticode signature, as "1.2.3/x64". Every other one is offered as
  // unsigned, with a notice before the download, so a new version needs no change here.
  signedWindowsInstallers: Object.freeze([]),
  // Our Cloudflare Worker (website/worker) with public GitHub Discussions and
  // open problems; called only from the production host names.
  communityApi: "https://api.vibestaffmanager.com/community",
  analytics: Object.freeze({ provider: "umami", websiteId: "581ea585-8f7b-4be7-993e-4561b8bcb263", scriptUrl: "https://cloud.umami.is/script.js" }),
});
