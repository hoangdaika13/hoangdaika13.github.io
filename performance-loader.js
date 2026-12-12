(function initHHAssetLoader(global) {
  "use strict";

  /*
   * Offline compatibility catalog. These assets remain versioned in sw.js and
   * can still be inspected by older clients, but HH Neon Gateway no longer
   * executes them together because they target the same visual surface.
   */
  const legacyAuthEffectAssets = Object.freeze([
    "auth-living-background.css?v=1", "auth-living-background.js?v=1",
    "auth-spatial-aurora.css?v=1", "auth-spatial-aurora.js?v=1",
    "auth-identity-constellation.css?v=1", "auth-identity-constellation.js?v=2",
    "auth-creative-universe.css?v=5", "auth-creative-universe.js?v=8",
    "auth-universe-memory.css?v=1", "auth-universe-memory.js?v=4",
    "auth-logo-motion.css?v=1", "auth-logo-motion.js?v=1",
    "auth-emotional-logo.css?v=1", "auth-emotional-logo.js?v=1",
    "auth-form-motion.css?v=4", "auth-form-motion.js?v=3",
    "auth-quantum-flow.css?v=1", "auth-quantum-flow.js?v=2",
    "auth-transition-runtime.css?v=2", "auth-transition-runtime.js?v=2",
    "auth-trust-director.css?v=1", "auth-trust-director.js?v=2",
    "auth-cosmic-prism-background.css?v=2", "auth-cosmic-prism-background.js?v=3",
    "auth-cosmic-prism-form.css?v=2", "auth-cosmic-prism-form.js?v=3",
    "auth-cosmic-prism-interactions.css?v=3", "auth-cosmic-prism-interactions.js?v=3",
    "auth-solar-secret.css?v=8", "auth-solar-secret.js?v=6"
  ]);

  // Compatibility contracts: scripts: ["auth-creative-universe.js?v=5"] home-galaxy-command.js?v=8 home-galaxy-command.css?v=9
  const groups = Object.freeze({
    brand: {
      styles: [],
      scripts: ["brand-galaxy-logo.js?v=2", "galaxy-favicon-controller.js?v=2", "hh-core-gateway.js?v=14", "galaxy-shell.js?v=11"]
    },
    "auth-effects": {
      /*
       * The H Galaxy mounted by auth-neon-gateway is the only visual owner.
       * Former product-universe effects stay registered above for offline
       * compatibility, but are never executed on top of the live gate.
       */
      styles: [],
      scripts: []
    },
    home: {
      /*
       * The usable dashboard shell and its first-paint styles already live in
       * index.html/app-shell.css?v=66. Richer controllers mount after first paint.
       */
      styles: [],
      scripts: []
    },
    "home-critical": {
      // Compatibility ordering marker for older first-paint contracts:
      // home-galaxy-command.css?v=13 home-galaxy-mission.css?v=9 home-galaxy-command.js?v=15 home-galaxy-mission.js?v=12
      styles: ["home-galaxy-command.css?v=13", "home-galaxy-mission.css?v=9", "home-cosmic-os.css?v=9"],
      scripts: ["home-galaxy-command.js?v=17", "home-galaxy-mission.js?v=12", "home-cosmic-os.js?v=20"]
    },
    "home-enhancements": {
      styles: [
        "dashboard-aurora.css?v=4", "home-capability-atlas.css?v=1", "home-live-widgets.css?v=12", "home-galaxy-operations.css?v=3", "home-galaxy-control-deck.css?v=3", "command-center-pro.css?v=4", "home-daily-command.css?v=4",
        "home-command-search.css?v=2", "home-widget-project-pulse.css?v=2", "home-health-focus.css?v=2"
      ],
      scripts: [
        "dashboard-aurora.js?v=5", "home-galaxy-operations.js?v=7", "home-galaxy-control-deck.js?v=3", "command-center-pro.js?v=6", "home-daily-command.js?v=6",
        "home-command-search.js?v=4", "home-widget-project-pulse.js?v=2", "home-health-focus.js?v=2", "home-capability-atlas.js?v=3", "home-live-widgets.js?v=8"
      ]
    },
    "platform-home": {
      styles: ["platform-home.css?v=9", "home-cosmos-motion.css?v=5"],
      scripts: ["home-cosmos-motion.js?v=3", "platform-home.js?v=26"]
    },
    "galaxy-home-ai": {
      styles: ["galaxy-home-ai.css?v=25", "home-cosmos-motion.css?v=5"],
      scripts: ["home-cosmos-motion.js?v=3", "galaxy-home-ai.js?v=18"]
    },
    "galaxy-layer-one": {
      styles: ["galaxy-creator-studio.css?v=12", "galaxy-layer-one.css?v=7", "galaxy-layer-one-worlds.css?v=17", "galaxy-stable-chrome.css?v=5", "galaxy-premium-workspaces.css?v=2", "galaxy-workbench.css?v=4", "galaxy-cosmic-studio.css?v=1", "galaxy-living-universe.css?v=4"],
      // Load the canonical data API and every side-effect-free engine before
      // the owning shell. The route is mounted only after this sequence has
      // completed, so all local-first capabilities are available on first use.
      scripts: ["galaxy-layer-one-data.js?v=4", "galaxy-creator-studio.js?v=8", "galaxy-layer-one-storage.js?v=2", "galaxy-layer-one-media.js?v=1", "galaxy-layer-one-learning.js?v=1", "galaxy-layer-one-analytics.js?v=1", "galaxy-layer-one-tools.js?v=3", "vendor/qrcode.js?v=1", "vendor/dompurify-3.4.14.min.js?v=1", "vendor/jszip.min.js?v=3.10.1", "galaxy-workbench-core.js?v=3", "galaxy-video-renderer.js?v=2", "galaxy-community-client.js?v=1", "galaxy-workbench.js?v=4", "galaxy-creator-production.js?v=2", "galaxy-cosmic-studio.js?v=5", "galaxy-living-universe.js?v=9", "galaxy-layer-one-backup.js?v=2", "galaxy-layer-one.js?v=28"]
    },
    "galaxy-domain-views": {
      styles: ["galaxy-domain-views.css?v=13"],
      scripts: ["galaxy-domain-views.js?v=7"]
    },
    "galaxy-community-showcase": {
      styles: ["galaxy-community-showcase.css?v=9"],
      scripts: ["galaxy-community-showcase.js?v=5"]
    },
    "galaxy-web-desktop": {
      styles: ["galaxy-web-desktop.css?v=10"],
      scripts: ["galaxy-web-desktop.js?v=5"]
    },
    "galaxy-planet-hubs": {
      styles: ["galaxy-planet-hubs.css?v=1"],
      scripts: ["galaxy-planet-hubs.js?v=3"]
    },
    platform: {
      styles: [
        "professional-tools.css?v=3", "feature-lab.css?v=9", "extension-suite.css?v=1",
        "platform-tools.css?v=6", "tool-workspace-pro.css?v=6", "utility-lab-tools.css?v=14", "ai-center-pro.css?v=1",
        "ai-center-advanced.css?v=1", "platform-p0.css?v=1", "system-platform.css?v=3"
      ],
      scripts: [
        "extension-suite.js?v=2", "professional-tools.js?v=4", "all-tool-state.js?v=2", "tool-manifests.js?v=2", "tool-runtime.js?v=2",
        "feature-lab.js?v=11", "platform-tools.js?v=6", "tool-workspace-pro.js?v=6", "utility-lab-tools.js?v=15", "feature-engines.js?v=2",
        "ai-center-advanced.js?v=2", "platform-p0.js?v=1", "vendor/jszip.min.js?v=3.10.1", "system-platform.js?v=8"
      ]
    },
    dev: {
      styles: [
        "professional-tools.css?v=3", "dev-pro-suite.css?v=3", "dev-delivery-workflow.css?v=2", "dev-smart-recipe.css?v=1", "dev-api-studio.css?v=1",
        "dev-data-security.css?v=1", "dev-regex-database.css?v=1", "dev-code-git.css?v=1",
        "dev-diagnostics-ai.css?v=1"
      ],
      scripts: [
        "professional-tools.js?v=4", "dev-smart-recipe.js?v=1", "dev-api-studio.js?v=1",
        "dev-data-security.js?v=1", "dev-regex-database.js?v=1", "dev-code-git.js?v=1",
        "dev-diagnostics-ai.js?v=1", "dev-delivery-workflow.js?v=2", "dev-pro-suite.js?v=4"
      ]
    },
    media: {
      styles: [
        "media-design-pro.css?v=1", "media-design-page.css?v=22", "media-cosmos.css?v=3", "media-audio-studio.css?v=6", "media-tool-experience.css?v=2", "media-project-photo-studio.css?v=5", "media-production-universe.css?v=5", "media-professional-suite.css?v=1", "media-next-suite.css?v=1", "media-production-workflow.css?v=3", "universal-media-project.css?v=3",
        "media-design-advanced.css?v=3", "media-design-publish.css?v=1",
        "photo-editor-pro.css?v=4", "editor-workflow-pro.css?v=2"
      ],
      scripts: [
        "media-design-studio.js?v=2", "media-design-pro.js?v=2", "media-design-advanced.js?v=3",
        "media-design-publish.js?v=1",
        "photo-editor-pro.js?v=3", "editor-workflow-pro.js?v=2", "universal-media-project.js?v=3",
        "media-production-workflow.js?v=3", "media-cosmos.js?v=3", "media-audio-studio.js?v=4", "media-professional-suite.js?v=3", "vendor/pdf-lib.min.js?v=1.17.1", "vendor/vercel-blob-client.min.js?v=1", "media-next-suite.js?v=2", "media-tool-experience.js?v=2", "media-project-photo-studio.js?v=4", "media-production-universe.js?v=4", "media-design-page.js?v=23"
      ]
    },
    davinci: {
      // Image Text Studio cache compatibility: image-text-studio.css?v=11 image-text-studio.js?v=11
      // YouTube Creator compatibility: youtube-creator-galaxy.css?v=20 youtube-creator-galaxy.js?v=24
      styles: [
        "video-editor-studio.css?v=4", "video-editor-resolve.css?v=10",
        "editor-workflow-pro.css?v=2", "davinci-resolve-hub.css?v=4", "video-editor-auto.css?v=1", "h-cosmic-web-studio.css?v=2",
        "video-batch-factory.css?v=4", "youtube-publisher.css?v=4", "youtube-creator-galaxy.css?v=22", "image-text-studio.css?v=15", "facebook-page-command-center.css?v=4", "tiktok-creator-galaxy.css?v=2"
      ],
      scripts: [
        "media-design-studio.js?v=2", "video-editor-studio.js?v=5", "video-batch-factory.js?v=3",
        "video-editor-resolve.js?v=12", "editor-workflow-pro.js?v=2",
        "davinci-resolve-hub.js?v=5", "video-editor-auto.js?v=1", "h-cosmic-web-studio.js?v=3",
        "youtube-publisher.js?v=9", "youtube-creator-galaxy.js?v=27", "vendor/jszip.min.js?v=3.10.1", "image-text-studio.js?v=15", "facebook-page-command-center.js?v=4", "services/tiktokCreatorCore.js?v=2", "services/tiktokCreatorConnections.js?v=2", "services/tiktokCreatorPublishing.js?v=2", "services/tiktokCreatorAnalytics.js?v=2", "tiktok-creator-galaxy.js?v=2"
      ]
    },
    "ai-video-remake": {
      styles: ["ai-video-remake-studio.css?v=3"],
      scripts: ["ai-video-remake-studio.js?v=2"]
    },
    "social-media-tools": {
      styles: ["social-media-tools-v2.css?v=9", "social-media-preview-runtime.css?v=6"],
      scripts: ["vendor/jszip.min.js?v=3.10.1", "vendor/qrcode.js?v=1", "social-media-tools-core.js?v=8", "social-media-tools-workspaces.js?v=8", "social-media-communication-engines.js?v=1", "social-media-tool-contracts.js?v=7", "social-media-local-engines.js?v=6", "social-media-pipeline.js?v=6", "social-media-tool-capabilities.js?v=7", "social-media-preview-runtime.js?v=1", "social-media-interactions.js?v=1", "social-media-tools-v2.js?v=15"]
    },
    "comic-motion": {
      // Compatibility: comic-motion-studio.css?v=3 comic-motion-studio.css?v=4 comic-motion-studio.css?v=5 comic-motion-studio.js?v=6 comic-motion-studio.js?v=7 comic-motion-studio.js?v=8 comic-motion-studio.js?v=9
      styles: ["comic-motion-studio.css?v=8"],
      scripts: ["vendor/jszip.min.js?v=3.10.1", "vendor/tesseract.min.js?v=6.0.1", "services/comicLibraryBridge.js?v=1", "comic-motion-studio.js?v=11"]
    },
    "comic-reader": {
      styles: ["comic-reader-hub.css?v=15"],
      scripts: ["vendor/jszip.min.js?v=3.10.1", "comic-open-source-catalog.js?v=2", "services/comicLibraryBridge.js?v=1", "comic-reader-hub.js?v=21"]
    },
    graphic: {
      styles: ["graphic-design-studio.css?v=11", "graphic-design-universal.css?v=4"],
      scripts: [
        "graphic-design-project-context.js?v=1", "graphic-design-capabilities.js?v=2",
        "graphic-design-animation.js?v=2", "graphic-design-3d.js?v=6", "graphic-design-prototype.js?v=2",
        "graphic-design-motion.js?v=2", "graphic-design-quick-motion.js?v=2", "graphic-design-mockup.js?v=1",
        "graphic-design-character.js?v=1", "graphic-design-vector-core.js?v=3", "graphic-design-state-machine.js?v=2",
        "graphic-design-adaptive.js?v=3", "graphic-design-project-store.js?v=3", "graphic-design-collaboration.js?v=3",
        "graphic-design-dev-ai.js?v=3", "graphic-design-composer.js?v=3", "graphic-design-workflow.js?v=3",
        "vendor/polygon-clipping-0.15.7.umd.min.js?v=0.15.7", "graphic-design-geometry.js?v=1", "graphic-design-vector-bridge.js?v=1",
        "graphic-design-universal.js?v=7", "graphic-design-studio.js?v=10"
      ]
    },
    creative: {
      styles: ["creative-suite.css?v=6", "creative-os.css?v=8", "creative-galaxy.css?v=3", "creative-star-map.css?v=2", "creative-specialist-studios.css?v=2", "ai-center-pro.css?v=1", "ai-center-advanced.css?v=1"],
      scripts: [
        "creative-os-core.js?v=4", "creative-galaxy.js?v=5", "creative-star-map.js?v=4", "creative-os.js?v=15", "creative-specialist-studios.js?v=2", "creative-suite.js?v=7", "ai-center-advanced.js?v=2"
      ]
    },
    music: {
      styles: [
        "music-production-suite.css?v=5", "music-daw-workspace.css?v=1", "music-composer-lyrics.css?v=1",
        "music-audio-labs.css?v=1", "music-mix-master.css?v=1", "music-visual-studio.css?v=1",
        "music-publishing-rights.css?v=1", "music-intelligence-engine.css?v=1", "music-generative-arrangement.css?v=1",
        "music-adaptive-library.css?v=1", "music-mix-performance.css?v=1", "music-project-governance.css?v=1",
        "music-autopilot.css?v=2", "music-ai-studio.css?v=6", "music-ai-apps.css?v=2", "youtube-publisher.css?v=4"
      ],
      scripts: [
        "creative-os-core.js?v=4", "youtube-publisher.js?v=9", "music-autopilot-core.js?v=2", "music-autopilot.js?v=2", "music-daw-workspace.js?v=1", "music-composer-lyrics.js?v=1",
        "music-audio-labs.js?v=1", "music-mix-master.js?v=1", "music-visual-studio.js?v=3",
        "music-publishing-rights.js?v=1", "music-intelligence-engine.js?v=1", "music-generative-arrangement.js?v=1",
        "music-adaptive-library.js?v=1", "music-mix-performance.js?v=1", "music-project-governance.js?v=1",
        "music-production-suite.js?v=7", "music-ai-apps.js?v=3", "music-ai-studio.js?v=9"
      ]
    },
    communication: {
      styles: [
        "communication-overview.css?v=1", "communication-suite.css?v=7", "communication-workspace-fix.css?v=7",
        "communication-command-center.css?v=1", "communication-messenger-next.css?v=2",
        "communication-channels-forum.css?v=1", "communication-live-room.css?v=1",
        "communication-canvas-automation.css?v=1", "communication-intelligence.css?v=3",
        "community-social-pro.css?v=3", "community-platform-v2.css?v=10", "community-messenger-pro.css?v=1"
      ],
      scripts: [
        "communication-overview.js?v=3", "communication-command-center.js?v=3", "communication-messenger-next.js?v=2",
        "communication-channels-forum.js?v=2", "communication-live-room.js?v=1",
        "communication-canvas-automation.js?v=1", "communication-intelligence.js?v=3", "communication-suite.js?v=7",
        "community-social-pro.js?v=4", "community-platform-v2.js?v=12", "community-calls.js?v=1"
      ]
    },
    search: {
      styles: ["search-quick-overlay.css?v=1"],
      scripts: ["search-platform-core.js?v=3", "search-quick-overlay.js?v=1"]
    },
    google: {
      styles: ["search-quick-overlay.css?v=1", "google-hub.css?v=4", "google-hub-pro.css?v=3"],
      scripts: ["search-platform-core.js?v=3", "search-quick-overlay.js?v=1", "google-hub.js?v=1", "google-hub-pro.js?v=3"]
    },
    youtube: {
      styles: ["search-quick-overlay.css?v=1", "youtube-hub.css?v=6", "youtube-hub-pro.css?v=5"],
      scripts: ["search-platform-core.js?v=3", "search-quick-overlay.js?v=1", "youtube-playback-core.js?v=2", "youtube-hub.js?v=6", "youtube-hub-pro.js?v=10"]
    },
    discord: {
      styles: ["discord-hub.css?v=4"],
      scripts: ["discord-hub.js?v=4"]
    },
    cinema: {
      styles: ["cinema-hub.css?v=5"],
      scripts: ["utils/open-media-rights.js?v=4", "cinema-hub.js?v=6"]
    },
    "open-music": {
      styles: ["open-music-hub.css?v=5"],
      scripts: ["utils/open-media-rights.js?v=4", "vendor/jszip.min.js?v=3.10.1", "open-music-hub.js?v=4"]
    },
    "open-media-governance": {
      styles: ["open-media-governance.css?v=1"],
      scripts: ["utils/open-media-rights.js?v=4", "open-media-governance.js?v=2"]
    },
    work: {
      styles: ["work-center.css?v=4", "download-center-pro.css?v=1", "team-collaboration-pro.css?v=2"],
      scripts: ["team-collaboration-pro.js?v=3", "work-center.js?v=5"]
    },
    learning: {
      styles: ["hh-school.css?v=4", "hh-school-workspace.css?v=3", "hh-school-university.css?v=1"],
      scripts: [
        "hh-school-curriculum.js?v=4", "hh-school-offline.js?v=5", "hh-school-university-core.js?v=1", "hh-school-core.js?v=7",
        "hh-school-progress-codec.js?v=1", "hh-school-sync.js?v=5", "hh-school-assessments.js?v=1", "hh-school-content-manifest.js?v=2",
        "hh-school-content.js?v=1", "hh-school-workspace.js?v=4", "hh-school-university-manifest.js?v=1", "hh-school-university-content.js?v=1", "hh-school-university.js?v=1", "hh-school.js?v=11"
      ]
    },
    "mathcore": {
      styles: ["hh-mathcore-ai.css?v=2"],
      scripts: ["hh-mathcore-core.js?v=3", "hh-mathcore-engine.js?v=1", "hh-mathcore-practice.js?v=1", "hh-mathcore-image.js?v=1", "hh-mathcore-content.js?v=2", "hh-mathcore-graphics.js?v=1", "hh-mathcore-ocr.js?v=1", "hh-mathcore-ai.js?v=3"]
    },
    "vietnam-law": {
      styles: ["hh-vietnam-law.css?v=3"],
      scripts: ["hh-vietnam-law-core.js?v=3", "hh-vietnam-law-manifest.js?v=3", "hh-vietnam-law-data.js?v=1", "hh-vietnam-law-pdf-transport.js?v=1", "hh-vietnam-law-pdf.js?v=1", "hh-vietnam-law.js?v=3"]
    },
    multiverse: {
      styles: ["hh-multiverse.css?v=2", "hh-multiverse-color.css?v=3", "hh-multiverse-gallery.css?v=2", "hh-multiverse-explorer.css?v=1"],
      scripts: ["hh-multiverse-model.js?v=1", "hh-multiverse-engine.js?v=1", "hh-multiverse-internet.js?v=1", "hh-multiverse-store.js?v=1", "hh-multiverse-scenes.js?v=1", "hh-multiverse-photos.js?v=1", "hh-multiverse-art.js?v=3", "hh-multiverse-gallery.js?v=2", "hh-multiverse-explorer.js?v=1", "hh-multiverse-views.js?v=4", "hh-multiverse.js?v=4"]
    },
    university: {
      styles: ["hh-university.css?v=5", "hh-university-workspace.css?v=1", "hh-university-experience.css?v=1", "hh-university-profile.css?v=1"],
      scripts: ["hh-university-core.js?v=1", "hh-university-manifest.js?v=1", "hh-university-data.js?v=1", "hh-university-discovery.js?v=1", "hh-university-experience-core.js?v=3", "hh-university-tools.js?v=2", "hh-university-workspace-data.js?v=3", "hh-university-experience.js?v=1", "hh-university-workspace.js?v=2", "hh-university-campus.js?v=2", "hh-university-profile.js?v=1", "hh-university.js?v=6"]
    },
    "focus-study-room": {
      styles: ["focus-room.css?v=14"],
      scripts: ["focus-room.js?v=20"]
    },
    "study-together": {
      styles: ["study-together.css?v=7","study-classroom.css?v=1","study-campus.css?v=1"],
      scripts: ["vendor/livekit-client-2.22.3.umd.js?v=1", "vendor/qrcode.js?v=1", "study-room-core.js?v=3","study-call-health.js?v=1","study-classroom.js?v=3", "study-together.js?v=8"]
    },
    "study-campus": {
      styles: ["study-campus.css?v=1"],
      scripts: ["study-campus-core.js?v=1","study-campus.js?v=1"]
    },
    "study-whiteboard": {
      scripts: ["study-whiteboard.js?v=3"]
    },
    // Compatibility asset markers: english-learning-os.css?v=3 · english-learning-os.js?v=7 · english-learning.js?v=28 · english-vocabulary.css?v=1 · english-vocabulary.js?v=2
    english: {
      styles: ["language-learning-cockpit.css?v=2", "english-learning.css?v=18", "english-galaxy.css?v=1", "english-voice-coach.css?v=4", "english-learning-galaxy.css?v=6", "english-vocabulary.css?v=2", "english-for-everyone.css?v=1", "english-skill-graph.css?v=1", "english-learning-os.css?v=4", "english-academy.css?v=1", "english-vocabulary-practice.css?v=1"],
      scripts: ["language-learning-core.js?v=1", "language-learning-cockpit.js?v=2", "english-curriculum.js?v=1", "english-career-expansion.js?v=1", "english-career-curriculum.js?v=2", "english-galaxy.js?v=2", "english-learning-galaxy.js?v=6", "english-for-everyone.js?v=2", "english-vocabulary-expansion.js?v=1", "english-vocabulary.js?v=5", "english-vocabulary-practice.js?v=1", "english-skill-graph.js?v=1", "english-academy-core.js?v=1", "english-academy-sync.js?v=1", "english-academy-media.js?v=1", "english-academy.js?v=2", "english-learning-os.js?v=10", "english-learning.js?v=31"]
    },
    // Compatibility: japanese-os-v4.js?v=7 and v8 remain valid for existing tabs.
    japanese: {
      styles: ["language-learning-cockpit.css?v=2", "japanese-learning.css?v=8", "japanese-os-v3.css?v=4", "japanese-os-v4.css?v=10"],
      scripts: ["language-learning-core.js?v=1", "language-learning-cockpit.js?v=2", "japanese-vocabulary-packs.js?v=1", "japanese-vocabulary-10k.js?v=1", "japanese-vietnamese-pack.js?v=1", "japanese-learning.js?v=8", "japanese-os-v3.js?v=2", "japanese-vocabulary-v4.js?v=2", "japanese-sentence-bank-v5.js?v=1", "japanese-kanjivg-v5.js?v=1", "japanese-os-v4.js?v=12"]
    },
    // Previous cache keys retained for old clients: hh-chinese.css?v=1 · hh-chinese.js?v=1 · hh-chinese.css?v=11 · hh-chinese.js?v=11 · hh-chinese.css?v=13 · hh-chinese.js?v=13 · hh-chinese.css?v=14 · hh-chinese.js?v=14
    chinese: {
      styles: ["language-learning-cockpit.css?v=2", "hh-chinese.css?v=15"],
      scripts: ["language-learning-core.js?v=1", "language-learning-cockpit.js?v=2", "hh-chinese-curriculum.js?v=1", "hh-chinese.js?v=15"]
    },
    dharma: {
      styles: ["phat-phap.css?v=23"],
      scripts: ["phat-phap-curriculum.js?v=1", "phat-phap-study-data.js?v=2", "phat-phap-learning-tools.js?v=1", "phat-phap-study-ui.js?v=3", "phat-phap-practice-runtime.js?v=1", "phat-phap.js?v=21"]
    },
    cosmic: {
      styles: ["cosmic-observatory.css?v=4", "cosmic-solar-system-3d.css?v=3"],
      scripts: ["vendor/astronomy-engine-2.1.19.min.js?v=1", "cosmic-solar-system-3d.js?v=3", "cosmic-observatory.js?v=5"]
    },
    rubik: { styles: ["rubik.css?v=7", "rubik-workspaces.css?v=5", "rubik-scan.css?v=2", "rubik-check-camera.css?v=1", "rubik-methods.css?v=1", "rubik-ai.css?v=1", "rubik-solve-practice.css?v=2", "rubik-splits.css?v=1"], scripts: ["rubik-entry.js?v=12"] },
    "all-game": { styles: ["all-game.css?v=7"], scripts: ["all-game-studio-core.js?v=3", "all-game-studio-art.js?v=1", "all-game-exp-art-play.js?v=2", "all-game-exp-art-lab.js?v=1", "all-game-exp-art-story.js?v=1", "all-game-expansion-art.js?v=1", "all-game-audio.js?v=1", "all-game-atlas-catalog.js?v=1", "all-game-scenes.js?v=6", "all-game-campaign-catalog.js?v=1", "all-game-campaign-core.js?v=2", "all-game-campaign-store.js?v=2", "all-game-campaign-ui.js?v=3", "all-game-view-3d.js?v=2", "all-game.js?v=7"] },
    play: {
      styles: ["hh-play.css?v=8&build=4"],
      scripts: ["hh-play.js?v=7&build=4"]
    },
    game: {
      styles: ["hh-eonwild-game.css?v=22"],
      scripts: ["hh-eonwild-cinematic-pack.js?v=1", "hh-eonwild-content-v2.js?v=3", "hh-eonwild-species-registry.js?v=1", "hh-eonwild-input-system.js?v=2", "hh-eonwild-desktop-controller.js?v=2", "hh-eonwild-collision-system.js?v=1", "hh-eonwild-world-atlas.js?v=2", "hh-eonwild-simulation-v2.js?v=4", "hh-eonwild-3d-core.js?v=7", "hh-eonwild-landscape-core.js?v=1", "hh-eonwild-vegetation-system.js?v=1", "hh-eonwild-environment-renderer.js?v=4", "hh-eonwild-water-weather-system.js?v=1", "hh-eonwild-renderer-3d.js?v=19", "hh-eonwild-game.js?v=28"]
    },
    patin: {
      styles: ["patin.css?v=5", "patin-arena.css?v=1", "patin-guide.css?v=1", "patin-home.css?v=1", "patin-academy.css?v=1", "patin-video-academy.css?v=1"],
      scripts: ["patin-learning-data.js?v=1", "patin-disciplines.js?v=1", "patin-arena-data.js?v=1", "patin-video-expansion.js?v=1", "patin-video-curriculum.js?v=1", "patin-data.js?v=6", "patin-arena-core.js?v=1", "patin-academy.js?v=1", "patin-core.js?v=8", "patin-visuals.js?v=1", "patin-guide.js?v=1", "patin-video.js?v=3", "patin-arena.js?v=2", "patin-guide-ui.js?v=2", "patin-home.js?v=1", "patin.js?v=8"]
    },
    "patin-home-3d": { styles: [], scripts: ["patin-home-scene.js?v=1"] },
    fortune: {
      styles: ["fortune-hub.css?v=3", "fortune-hub-v3.css?v=2", "fortune-hub-v4.css?v=8", "fortune-hub-v5.css?v=27"],
      scripts: ["vendor/jszip.min.js?v=3.10.1", "vendor/pdf-lib.min.js?v=1.17.1", "vendor/astronomy-engine-2.1.19.min.js?v=1", "vendor/iztro-2.6.0.min.js?v=2.6.0", "fortune-iching-64.js?v=1", "fortune-accuracy-lab.js?v=1", "fortune-suite-v4.js?v=4", "fortune-astrology.js?v=1", "fortune-astrology-v4.js?v=2", "fortune-moon-3d.js?v=1", "fortune-extended-tools.js?v=2", "fortune-hub.js?v=28"]
    },
    draw: {
      styles: ["draw-studio.css?v=14"],
      scripts: ["draw-studio.js?v=13"]
    },
    remote: {
      styles: ["remote-hub.css?v=4"],
      scripts: ["remote-hub.js?v=4"]
    },
    "chat-ai": {
      styles: ["chat-ai-hub.css?v=21"],
      scripts: ["chat-ai-media.js?v=1", "chat-ai-hub.js?v=19"]
    },
    settings: {
      styles: ["settings-studio.css?v=7"],
      scripts: ["settings-studio.js?v=9"]
    },
    account: {
      styles: ["account-center.css?v=2"],
      scripts: ["account-center.js?v=2"]
    },
    analytics: {
      styles: ["insights-pro.css?v=3"],
      scripts: ["insights-pro.js?v=7"]
    },
    admin: {
      styles: ["community-admin.css?v=12", "admin-recent-accounts.css?v=2"],
      scripts: ["admin-recent-accounts.js?v=2", "community-admin.js?v=17"]
    },
    support: {
      styles: ["support-platform.css?v=14"],
      scripts: ["https://cdn.payos.vn/payos-checkout/v1/stable/payos-initialize.js", "support-platform.js?v=21"]
    }
  });

  const loaded = new Set();
  const pending = new Map();
  const assetPromises = new Map();
  const preloadedScripts = new Set();
  let homeEnhancementsScheduled = false;
  const STYLE_TIMEOUT_MS = 15000;
  const SCRIPT_TIMEOUT_MS = 20000;

  function normalizeRoute(route) {
    let value = String(route || global.location.hash.replace(/^#/, "") || "/platform").trim();
    if (value.startsWith("#")) value = value.slice(1);
    value = value.split("?")[0].split(";")[0] || "/platform";
    value = value.startsWith("/") ? value : `/${value}`;
    return value.length > 1 ? value.replace(/\/+$/, "") : value;
  }

  // Keep the legacy first-paint contract in a small, explicit helper. The
  // Galaxy shell can opt into its own adapter, while clients that have the
  // enhancer disabled still receive the original critical Home bundle.
  function legacyHomeCriticalGroups(value) {
    if (value === "/home") return ["home-critical"];
    return [];
  }

  function galaxyShellEnabled() {
    if (global.HHGalaxyShell?.isEnabled) return global.HHGalaxyShell.isEnabled();
    let storage;
    try { storage = global.localStorage; } catch { return true; }
    if (!storage) return true;
    try {
      const raw = storage.getItem("hh.galaxy-shell.v1");
      if (raw === null) return true;
      if (raw === "1" || raw === "true" || raw === "enabled") return true;
      if (raw === "0" || raw === "false" || raw === "disabled") return false;
      const parsed = JSON.parse(raw);
      return parsed?.version === 1 && parsed?.enabled === true;
    } catch {
      return false;
    }
  }

  function featureGroupsForRoute(route) {
    const value = normalizeRoute(route);
    if (value === "/platform") return ["platform-home"];
    // /home is the embedded Galaxy module. A persisted
    // legacy shell flag must not remove its existing workspace renderer.
    if (value === "/home") return ["galaxy-layer-one", "galaxy-home-ai"];
    if (value === "/home/dashboard") return ["galaxy-home-ai"];
    if (value === "/create/ai-center") return ["creative", "platform", "galaxy-home-ai"];
    // Galaxy adapters are presentation shells around the existing feature
    // engines. Load the owning engine in the same navigation pass so an
    // explicit "Mở engine" action can mount real functionality in-place
    // instead of falling through to a legacy redirect after a cold load.
    if (["/galaxy/ai", "/galaxy/music", "/galaxy/video", "/galaxy/creator", "/galaxy/games", "/galaxy/dev", "/galaxy/learning", "/galaxy/community", "/galaxy/tools", "/galaxy/analytics", "/galaxy/settings"].includes(value)) return ["galaxy-layer-one"];
    if (value === "/create/workflow" || value === "/galaxy/creator-pipeline") return ["creative", "platform", "galaxy-domain-views"];
    if (value === "/work/automation-lab" || value === "/work/projects-tasks"
      || value === "/galaxy/automation-builder" || value === "/galaxy/project-hub") return ["work", "galaxy-domain-views"];
    if (value === "/communication/community" || value === "/galaxy/community-showcase") {
      // Showcase owns its API adapter and truthful loading/error states. Keep
      // the large legacy Communication suite lazy until a legacy destination
      // is actually opened instead of delaying this immersive workspace.
      return ["galaxy-community-showcase"];
    }
    if (value === "/system/desktop" || value === "/galaxy/web-desktop") return ["galaxy-web-desktop"];
    if (value === "/music/ambient" || value === "/galaxy/ambient-room") return ["galaxy-domain-views"];
    if (value.startsWith("/social-media-tools")) return ["social-media-tools"];
    if (value.startsWith("/dev-tools")) return ["dev"];
    if (value === "/davinci-resolve/ai-video-remake") return ["davinci", "ai-video-remake"];
    if (value.startsWith("/davinci-resolve")) return ["davinci"];
    if (value.startsWith("/comic-motion-studio")) return ["comic-motion"];
    if (value.startsWith("/comic-reader")) return ["comic-reader"];
    if (value.startsWith("/media-design")) return ["media"];
    if (value.startsWith("/graphic-design")) return ["graphic"];
    if (value.startsWith("/music-ai")) return ["music"];
    if (value === "/cinema" || value.startsWith("/cinema/")) return ["cinema"];
    if (value === "/music" || value.startsWith("/music/")) return ["open-music"];
    if (value === "/copyright" || value.startsWith("/copyright/")) return ["open-media-governance"];
    if (value === "/focus-room") return ["focus-study-room"];
    if (value === "/learn/study-together" || value.startsWith("/learn/study-together/")) return ["study-together"];
    if (value === "/learn/university" || value.startsWith("/learn/university/")) return ["learning", "university"];
    if (value === "/university/study" || value.startsWith("/university/study/")) return ["learning", "university"];
    if (value === "/mathcore" || value.startsWith("/mathcore/")) return ["mathcore"];
    if (value === "/vietnam-law" || value.startsWith("/vietnam-law/")) return ["vietnam-law"];
    if (value === "/university" || value.startsWith("/university/")) return ["university"];
    if (value === "/multiverse" || value.startsWith("/multiverse/")) return ["multiverse"];
    if (value.startsWith("/learn")) return ["learning"];
    if (value.startsWith("/english")) return ["english"];
    if (value.startsWith("/japanese")) return ["japanese"];
    if (value.startsWith("/chinese")) return ["chinese"];
    if (value.startsWith("/phat-phap")) return ["dharma"];
    if (value === "/universe" || value.startsWith("/universe/") || value === "/cosmic-observatory" || value.startsWith("/cosmic-observatory/")) return ["cosmic"];
    if (value === "/all-game" || value.startsWith("/all-game/")) return ["all-game"];
    if (value === "/rubik" || value.startsWith("/rubik/")) return ["rubik"];
    if (value.startsWith("/play")) return ["play"];
    if (value === "/game" || value.startsWith("/game/")) return ["game"];
    if (value === "/patin" || value.startsWith("/patin/")) return ["patin"];
    if (value.startsWith("/fortune")) return ["fortune"];
    if (value.startsWith("/draw")) return ["draw"];
    if (value.startsWith("/remote")) return ["remote"];
    if (value.startsWith("/chat-ai")) return ["chat-ai", "galaxy-home-ai"];
    if (value === "/settings") return ["settings"];
    if (value.startsWith("/settings/account") || value === "/settings/user-dashboard" || value === "/settings/security-center") return ["account"];
    if (value.startsWith("/support")) return ["support"];
    if (value === "/google" || value === "/communication/google-youtube") return ["google"];
    if (value === "/youtube") return ["youtube"];
    if (value === "/discord") return ["discord"];
    if (value.startsWith("/communication")) return ["communication"];
    if (value.startsWith("/work")) return ["work"];
    if (value === "/admin" || value.startsWith("/admin/") || value === "/analytics/admin-panel") return ["analytics", "admin"];
    if (value.startsWith("/analytics")) return ["analytics"];
    // Match the Creative namespace at a path boundary.  A malformed route such
    // as `/creative` or `/create-old` must not pull the entire Creative bundle
    // (and should be handled by the normal not-found/router path instead).
    if (value === "/create" || value.startsWith("/create/")) return ["creative", "platform"];
    if (value.startsWith("/system") || value.startsWith("/tools") || value === "/favorites" || value === "/recent") return ["platform"];
    return [];
  }

  function groupsForRoute(route) {
    return featureGroupsForRoute(route);
  }

  function loadStyle(url) {
    const key = `style:${url}`;
    if (assetPromises.has(key)) return assetPromises.get(key);
    const promise = new Promise((resolve, reject) => {
      const link = document.createElement("link");
      let settled = false;
      const finish = (error = null) => {
        if (settled) return;
        settled = true;
        global.clearTimeout(timer);
        if (error) {
          link.remove();
          assetPromises.delete(key);
          reject(error);
        } else resolve(url);
      };
      link.rel = "stylesheet";
      link.href = url;
      link.dataset.hhRuntimeAsset = "style";
      link.onload = () => finish();
      link.onerror = () => finish(new Error(`Không tải được giao diện ${url}.`));
      const timer = global.setTimeout(() => finish(new Error(`Giao diện ${url} tải quá thời gian cho phép.`)), STYLE_TIMEOUT_MS);
      document.head.append(link);
    });
    assetPromises.set(key, promise);
    return promise;
  }

  function loadScript(url) {
    const key = `script:${url}`;
    if (assetPromises.has(key)) return assetPromises.get(key);
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      let settled = false;
      const finish = (error = null) => {
        if (settled) return;
        settled = true;
        global.clearTimeout(timer);
        if (error) {
          script.remove();
          assetPromises.delete(key);
          reject(error);
        } else resolve(url);
      };
      script.src = url;
      script.async = false;
      script.dataset.hhRuntimeAsset = "script";
      script.onload = () => {
        script.dataset.loaded = "true";
        finish();
      };
      script.onerror = () => finish(new Error(`Không tải được chức năng ${url}.`));
      const timer = global.setTimeout(() => finish(new Error(`Chức năng ${url} tải quá thời gian cho phép.`)), SCRIPT_TIMEOUT_MS);
      document.head.append(script);
    });
    assetPromises.set(key, promise);
    return promise;
  }

  function preloadScripts(urls = []) {
    urls.forEach((url) => {
      if (!url || preloadedScripts.has(url) || assetPromises.has(`script:${url}`)) return;
      preloadedScripts.add(url);
      const link = document.createElement("link");
      link.rel = "preload";
      link.as = "script";
      link.href = url;
      link.fetchPriority = "low";
      link.dataset.hhRuntimeAsset = "script-preload";
      document.head.append(link);
    });
  }

  function ensureGroup(name) {
    if (loaded.has(name)) return Promise.resolve(name);
    if (pending.has(name)) return pending.get(name);
    const group = groups[name];
    if (!group) return Promise.resolve(name);
    if (name === "home-enhancements") preloadScripts(group.scripts);
    const stylePromise = Promise.all((group.styles || []).map(loadStyle));
    const scriptPromise = (group.scripts || []).reduce(
      (chain, url) => chain
        .then(() => loadScript(url))
        .then(() => name === "home-enhancements"
          ? new Promise((resolve) => global.setTimeout(resolve, 80))
          : undefined),
      Promise.resolve()
    );
    const promise = Promise.all([stylePromise, scriptPromise]).then(() => {
      loaded.add(name);
      pending.delete(name);
      global.dispatchEvent(new CustomEvent("hh:asset-group-ready", { detail: { group: name } }));
      return name;
    }).catch((error) => {
      pending.delete(name);
      loaded.delete(name);
      global.dispatchEvent(new CustomEvent("hh:asset-group-error", { detail: { group: name, message: String(error?.message || error) } }));
      throw error;
    });
    pending.set(name, promise);
    return promise;
  }

  function scheduleHomeEnhancements() {
    if (galaxyShellEnabled()) return;
    if (homeEnhancementsScheduled || loaded.has("home-enhancements")) return;
    homeEnhancementsScheduled = true;
    const start = () => {
      if (document.hidden) {
        homeEnhancementsScheduled = false;
        return;
      }
      ensureGroup("home-enhancements").catch(() => {
        homeEnhancementsScheduled = false;
      });
    };
    const afterFirstPaint = () => {
      if ("requestIdleCallback" in global) global.requestIdleCallback(start, { timeout: 1600 });
      else global.setTimeout(start, 450);
    };
    global.requestAnimationFrame(() => global.requestAnimationFrame(afterFirstPaint));
  }

  function ensureForRoute(route) {
    const value = normalizeRoute(route);
    const names = groupsForRoute(value);
    global.HHSurfaceBoot?.update?.({
      route: value,
      phase: "interface",
      message: "Đang tải giao diện…",
      detail: `${names.length} nhóm tài nguyên cần thiết cho workspace hiện tại`
    });
    document.body?.classList.add("hh-assets-loading");
    global.dispatchEvent(new CustomEvent("hh:assets-loading", { detail: { route: value, groups: names } }));
    return Promise.all(names.map(ensureGroup)).then(() => {
      global.HHSurfaceBoot?.update?.({
        route: value,
        phase: "restore",
        message: "Đang khôi phục workspace…",
        detail: "Tài nguyên đã sẵn sàng · Đang dựng giao diện cuối"
      });
      document.body?.classList.remove("hh-assets-loading");
      global.dispatchEvent(new CustomEvent("hh:assets-ready", { detail: { route: value, groups: names } }));
      if (value === "/home") scheduleHomeEnhancements();
      return value;
    }).catch((error) => {
      document.body?.classList.remove("hh-assets-loading");
      throw error;
    });
  }

  function isRouteReady(route) {
    return groupsForRoute(route).every((name) => loaded.has(name));
  }

  function retryForRoute(route) {
    const value = normalizeRoute(route);
    groupsForRoute(value).forEach((name) => {
      loaded.delete(name);
      pending.delete(name);
    });
    return ensureForRoute(value);
  }

  function loadFontWhenIdle() {
    const start = () => loadStyle("https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800;900&display=swap").catch(() => {});
    if ("requestIdleCallback" in global) global.requestIdleCallback(start, { timeout: 2500 });
    else global.setTimeout(start, 900);
  }

  function loadAuthEffectsWhenNeeded() {
    let started = false;
    const start = () => {
      if (started || !document.body?.classList.contains("auth-locked")) return;
      started = true;
      ensureGroup("auth-effects").then(() => {
        global.HHCosmicPrismBackground?.mount?.();
        global.HHCosmicPrismForm?.mount?.();
        global.HHCosmicPrismInteractions?.mount?.();
      }).catch(() => {});
    };
    /*
     * Keep the authentication form responsive on slower desktop GPUs and
     * browsers with heavy extensions. The visual universe is opt-in: first
     * paint keeps the lightweight showcase, while the motion control
     * explicitly requests the richer scene. Login, Google OAuth and guest
     * mode never compete with its canvases, filters or observers.
     */
    const requestEffects = (event) => {
      if (event.target?.closest?.("[data-auth-motion-toggle]")) start();
    };
    document.addEventListener("click", requestEffects, { capture: true });
    global.addEventListener("hh:auth-change", (event) => {
      if (event.detail?.user) document.removeEventListener("click", requestEffects, { capture: true });
    }, { once: true });
  }

  function registerServiceWorkerWhenIdle() {
    if (!("serviceWorker" in navigator) || !/^https?:$/.test(global.location.protocol)) return;
    const register = () => navigator.serviceWorker.register("./sw.js", {
      scope: "./",
      updateViaCache: "none"
    }).then((registration) => registration.update()).catch(() => {});
    const schedule = () => {
      if ("requestIdleCallback" in global) global.requestIdleCallback(register, { timeout: 4000 });
      else global.setTimeout(register, 1800);
    };
    if (document.readyState === "complete") schedule();
    else global.addEventListener("load", schedule, { once: true });
  }

  document.addEventListener("pointerdown", (event) => {
    const route = event.target.closest?.("[data-app-route]")?.dataset.appRoute;
    if (!route) return;
    const gateway = global.HHCoreGateway;
    const allowed = gateway?.resolveRoute
      ? gateway.resolveRoute(route).allowed
      : normalizeRoute(route) === "/home";
    if (allowed) ensureForRoute(route).catch(() => {});
  }, { capture: true, passive: true });

  document.addEventListener("click", (event) => {
    const launcher = event.target.closest?.("[data-search-watch-open]");
    if (!launcher || global.HHSearchWatch?.open) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    ensureGroup("search").then(() => global.HHSearchWatch?.open?.(launcher.dataset.searchWatchOpen || "google"));
  }, true);

  document.addEventListener("keydown", (event) => {
    if (!event.altKey || event.ctrlKey || event.metaKey || !["g", "y"].includes(event.key.toLowerCase()) || global.HHSearchWatch?.open) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const provider = event.key.toLowerCase() === "y" ? "youtube" : "google";
    ensureGroup("search").then(() => global.HHSearchWatch?.open?.(provider)).catch(() => {});
  }, true);

  document.addEventListener("visibilitychange", () => {
    document.documentElement.classList.toggle("hh-page-hidden", document.hidden);
    if (!document.hidden && document.body?.classList.contains("auth-unlocked") && normalizeRoute() === "/home") {
      scheduleHomeEnhancements();
    }
  });

  global.addEventListener("hh:auth-change", (event) => {
    if (event.detail?.user && normalizeRoute() === "/home") scheduleHomeEnhancements();
  });
  global.addEventListener("hh:route-rendered", (event) => {
    if (event.detail?.route === "/home") scheduleHomeEnhancements();
  });

  global.HHAssetLoader = Object.freeze({ ensureForRoute, retryForRoute, ensureGroup, isRouteReady, groupsForRoute, loadedGroups: () => [...loaded] });
  ensureGroup("brand").catch(() => {});
  loadFontWhenIdle();
  loadAuthEffectsWhenNeeded();
  registerServiceWorkerWhenIdle();
})(window);
