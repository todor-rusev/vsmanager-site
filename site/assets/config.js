// Public deployment configuration. No secrets belong in this file.
// Owner-supplied public Umami Cloud tracking configuration (EU storage).
// The adapter permits collection only on the two production host names.
window.VSM_SITE_CONFIG = Object.freeze({
  // Public Store offer verified for BG and US; clean install remains separate QA.
  windowsStoreAvailable: true,
  // Per Windows installer version/architecture, based on release-agent
  // Authenticode checks. Unknown or pending assets have no direct download.
  windowsInstallerSignatures: Object.freeze({
    "1.0.6/x64": "unsigned",
    // Public GitHub v1.0.8 x64 EXE, Authenticode NotSigned (release agent and
    // site owner, 2026-12-09); SHA-256
    // 17b6d07eee00d58000157bda7dc7024fb79a65f9478c187ef900c2d02bc17fdf.
    "1.0.8/x64": "unsigned",
    // Public GitHub v1.0.9 x64 EXE, Authenticode NotSigned (release agent and
    // site owner, 2026-12-10); SHA-256
    // 3a979273f5e4f0b9c9f43ad14b409c2f5eebe46da5d8b53c2a252df72ba24517.
    "1.0.9/x64": "unsigned",
    // Public GitHub v1.0.10 x64 EXE, Authenticode NotSigned (release agent and
    // site owner, 2026-12-11); SHA-256
    // 22d1c15dad40f704540736663f0603a3dbc45fc10cf47dd10422a885e2801dd8.
    "1.0.10/x64": "unsigned",
    // Public GitHub v1.0.11 x64 EXE, Authenticode NotSigned (release agent and
    // site owner, 2026-12-12); SHA-256
    // 217d7fcf5e07a1c665b64a51e838e6c51610a65f45b057975caa8e40e5a43ba2.
    "1.0.11/x64": "unsigned",
    // Public GitHub v1.0.12 x64 EXE, Authenticode NotSigned, checked 2026-12-13.
    // SHA-256 c1ef7fbc837b155b649b001148bcefe628ac40255a87543702aff112912a664e.
    "1.0.12/x64": "unsigned",
    // Public GitHub v1.0.14 x64 EXE, Authenticode NotSigned, checked 2026-12-14.
    // SHA-256 e030975d2c7ff104582f9a667a10fd977275c6e90088edfba86219bce15219eb.
    "1.0.14/x64": "unsigned",
    // Public GitHub v1.0.15 x64 EXE, Authenticode NotSigned, checked 2026-12-15.
    // SHA-256 207dfe8a7d35b42ff8ba335f90c5a41204e729f8264a18855bea415d83ee4267.
    "1.0.15/x64": "unsigned",
    // VS Manager v1.0.16 x64 EXE, Authenticode NotSigned, verified by the release owner.
    // SHA-256 0af2927c016abc9f85967bbe1a1764d0a3d5024d1085c6d40e4a172f5e7c2381.
    "1.0.16/x64": "unsigned",
    // VS Manager v1.0.17 x64 EXE, Authenticode NotSigned, verified by the release owner.
    // SHA-256 0146397004cd6fb760fb21a5bc1c26815bb12abec64385f127cb6570aece37ad.
    "1.0.17/x64": "unsigned",
      // VS Manager v1.0.18 x64 EXE, Authenticode NotSigned, verified by the release owner.
      // SHA-256 091b8a4084e7da0d817d8fa09d99da45e059adff29e6248e94bb25c087b0554b.
      "1.0.18/x64": "unsigned",
      // VS Manager v1.0.19 x64 EXE, Authenticode NotSigned, verified by the release owner.
      // SHA-256 67c4cb0bbdb88c120e58e157fda858c996bab1276b33553ca53030ca770d72ff.
      "1.0.19/x64": "unsigned",
      // VS Manager v1.0.20 x64 EXE, Authenticode NotSigned, verified by the release owner.
      // SHA-256 ccf057b103d70ec7ef777f2602e66be3a7280902fc1d1fd20146aadf31e9bd91.
      "1.0.20/x64": "unsigned",
      // VS Manager v1.0.21 x64 EXE, Authenticode NotSigned, verified by the release owner.
      // SHA-256 b43828f1ae0e0eecadb131a20d164107b59b9a3ed0be92bf7377afb9d391ad4c.
      "1.0.21/x64": "unsigned",
      // VS Manager v1.0.22 x64 EXE, Authenticode NotSigned, verified by the release owner.
      // SHA-256 bfb6357112b15d2e59d0d70cba5ecc691211eae843c9cff2609ef7aa54dda993.
      "1.0.22/x64": "unsigned",
  }),
  // Our Cloudflare Worker (website/worker) with public GitHub Discussions and
  // open problems; called only from the production host names.
  communityApi: "https://api.vibestaffmanager.com/community",
  analytics: Object.freeze({ provider: "umami", websiteId: "581ea585-8f7b-4be7-993e-4561b8bcb263", scriptUrl: "https://cloud.umami.is/script.js" }),
});
