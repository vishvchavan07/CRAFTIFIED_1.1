# CRAFTIFIED installation and capability report

14 December 2026 · Apple Silicon macOS · Node 24.13.0 · npm 11.6.2

The local graphics and automation tools are ready for development. No storefront changes or deployment were made. No paid API call or media generation was attempted.

## Integration checks

| Integration | Result and scope |
| --- | --- |
| [Figma](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/) | The authenticated Codex app plugin returned identity and plan information. Both the plugin and the workspace entry target https://mcp.figma.com/mcp. The separate Codex CLI entry reports “Not logged in” and requires interactive OAuth for standalone use. No design file was opened or changed. |
| [Playwright MCP](https://github.com/microsoft/playwright-mcp) | Version 0.0.87 launched isolated, headless Chrome. The MCP snapshot showed a local test button, a click changed its label, and the next snapshot confirmed it. Closed the test browser. |
| [Blender MCP](https://github.com/ahujasid/mcp-for-blender) | Installed uv 0.13.15 and Blender 5.3.1 through Homebrew. Installed the bundled add-on from mcp-for-blender 2.5.2 and enabled it in the Blender user preferences. The live MCP read one camera, one light and one mesh from the default scene. No scene edits or render jobs. |
| [Poly Haven](https://polyhaven.com/llms.txt) | The free metadata request returned Brown Planks 03. The catalog supports material, HDRI and model discovery. |
| [ambientCG](https://docs.ambientcg.com/api/v2/full_json/) | The free material catalog query returned Facade021A. Neither catalog probe downloads texture archives or changes product images. |
| OpenAI Image Generation | The image generation tool is exposed in the session. Generation and billing availability remain untested pending approval. No project API key was added. |
| Higgsfield MCP | Read-only balance check returned Free plan, 0 credits, no remaining free generations and no unlimited allowance. No generation attempted. |

The machine-specific MCP file is at `../.codex/config.toml` relative to this repository. Open the **CRAFTIFIED** workspace root for these entries. The nested **minor** Git checkout alone did not load the parent entries in the CLI check. Playwright uses the locked local executable. The Blender bridge starts automatically with Blender on 127.0.0.1. Use only trusted local clients and close Blender when the bridge is unnecessary. The MCP configuration requests safe mode and disables telemetry. Blender must be running for scene tools. No other editor clients were configured.

## Development libraries

| Tool | Verified capability |
| --- | --- |
| Three.js 0.182.0 | Matches the shipped r182. Both engines rendered a lit MeshStandardMaterial using WebGL 2 and returned a red channel of 209 at the test pixel. |
| Custom GLSL | Compiled vertex and fragment shaders and verified the rendered green pixel in both browsers. No separate shader compiler dependency. |
| GSAP 3.15.1 and ScrollTrigger | Scrolling 200 pixels along a 400-pixel trigger produced 50 pixels of a 100-pixel movement in both engines. |
| Rapier 3D compat 0.21.0 | Initialized WASM, simulated gravity and verified a falling sphere settled on the floor. |
| glTF Transform core, extensions and functions 4.5.1 | Registered extensions, deduplicated geometry and reloaded a binary GLB with two nodes sharing one accessor. |
| Theatre.js core and Studio 0.7.2 | Initialized the editor in a disposable browser and used a Studio transaction to change a camera zoom property from 1 to 2. |
| Playwright Test 1.59.1 | Desktop Chrome and touch-enabled WebKit at 390 × 844 passed. WebKit ran on the Mac. No physical iPhone test or production performance benchmark. |

## Repeating the checks

From the minor directory, with Chrome installed and the Playwright WebKit browser cache available, run the following commands.

```sh
npm run verify:graphics
npm run verify:catalogs
npm test
node --test tests/physics.test.mjs
```

All six toolchain checks, five existing physics checks and one existing marketplace workflow passed. The catalog command makes two free network requests. The marketplace test uses a temporary database and disabled payment credentials. It covers independent accounts, listings, messaging, requests, reviews and persistence across restarts. No live payment, production account or authentication setting was exercised or modified.

A clean install from the lockfile succeeded in a separate temporary directory. npm 11 lists three optional development packages as extraneous even after that clean install. They are @img/sharp-wasm32, @emnapi/runtime and tslib. The existing physics test also emits a Node module-format warning. Neither prevented the tests from passing. The production dependency versions remain unchanged. npm added peer metadata to the existing Express lock entry.

## Scope

Changes are limited to development dependencies, the lockfile, verification scripts, this report, local tools and MCP settings. No frontend runtime, creator records, pricing, photos, authentication, database or Razorpay code was edited. The new packages are available for future implementation. Visual results and mobile frame rates still need evaluation once a scene is built.
