// Public deployment configuration. No secrets belong in this file.
// Owner-supplied public Umami Cloud tracking configuration (EU storage).
// The adapter permits collection only on the two production host names.
window.VSM_SITE_CONFIG = Object.freeze({
  // Public Store offer verified for BG and US; clean install remains separate QA.
  windowsStoreAvailable: true,
  analytics: Object.freeze({ provider: "umami", websiteId: "581ea585-8f7b-4be7-993e-4561b8bcb263", scriptUrl: "https://cloud.umami.is/script.js" }),
});
