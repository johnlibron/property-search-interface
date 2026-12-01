// jsdom, plus the Node globals MSW needs (fetch, Request/Response, streams).
//
// Based on jest-fixed-jsdom, minus one line: it also replaces FormData with
// Node's, which can't be built from a <form> element. React 19 form actions do
// exactly that, so jsdom's FormData is kept. The app never sends FormData over
// fetch, so nothing needs Node's version.
const JSDOMEnvironment = require("jest-environment-jsdom").default;

const NODE_GLOBALS = [
  "TextDecoder", "TextEncoder", "TextDecoderStream", "TextEncoderStream", "ReadableStream",
  "TransformStream", "WritableStream", "Blob", "Headers", "Request", "Response", "fetch",
  "AbortController", "AbortSignal", "structuredClone", "URL", "URLSearchParams", "BroadcastChannel",
];

class AppTestEnvironment extends JSDOMEnvironment {
  constructor(...args) {
    super(...args);
    // Resolve packages for Node, not the browser (msw/node, etc.).
    this.customExportConditions = [""];
    for (const name of NODE_GLOBALS) this.global[name] = globalThis[name];
  }
}

module.exports = AppTestEnvironment;
