// A small stand-in for the browser, just big enough to let Preact render the
// whole app and to click on it. It keeps the tests free of a browser, a DOM
// package and the network: fetch only answers for the recommended-app
// catalog, and every other request fails like an offline browser would.

const XHTML = 'http://www.w3.org/1999/xhtml';

// Preact attaches `onClick` as the DOM event "click" only when the element
// already has an `onclick` property, so the usual handler properties exist.
const HANDLER_PROPS = [
  'onclick', 'oninput', 'onchange', 'onkeydown', 'onkeyup', 'onsubmit', 'onclose',
  'onpointerdown', 'onpointermove', 'onpointerup', 'onpointercancel', 'onfocus',
  'onblur', 'onload', 'onerror', 'ondragstart', 'ondragover', 'ondrop', 'onscroll',
];

export class FakeEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.bubbles = true;
    this.defaultPrevented = false;
    this.cancelBubble = false;
    Object.assign(this, init);
  }

  preventDefault() {
    this.defaultPrevented = true;
  }

  stopPropagation() {
    this.cancelBubble = true;
  }
}

class FakeNode {
  constructor(ownerDocument) {
    this.ownerDocument = ownerDocument;
    this.parentNode = null;
    this.childNodes = [];
  }

  get firstChild() {
    return this.childNodes[0] ?? null;
  }

  get nextSibling() {
    const siblings = this.parentNode?.childNodes;
    return siblings ? (siblings[siblings.indexOf(this) + 1] ?? null) : null;
  }

  get isConnected() {
    let node = this;
    while (node.parentNode) node = node.parentNode;
    return node === this.ownerDocument.documentElement;
  }

  insertBefore(node, reference) {
    node.parentNode?.removeChild(node);
    const index = reference ? this.childNodes.indexOf(reference) : -1;
    if (index < 0) this.childNodes.push(node);
    else this.childNodes.splice(index, 0, node);
    node.parentNode = this;
    return node;
  }

  appendChild(node) {
    return this.insertBefore(node, null);
  }

  removeChild(node) {
    const index = this.childNodes.indexOf(node);
    if (index >= 0) this.childNodes.splice(index, 1);
    node.parentNode = null;
    return node;
  }

  remove() {
    this.parentNode?.removeChild(this);
  }
}

class FakeText extends FakeNode {
  constructor(ownerDocument, data) {
    super(ownerDocument);
    this.nodeType = 3;
    this.nodeName = '#text';
    this.data = data;
  }

  get textContent() {
    return this.data;
  }
}

export class FakeElement extends FakeNode {
  constructor(ownerDocument, namespaceURI, name) {
    super(ownerDocument);
    this.nodeType = 1;
    this.namespaceURI = namespaceURI;
    this.localName = name;
    this.nodeName = namespaceURI === XHTML ? name.toUpperCase() : name;
    this.tagName = this.nodeName;
    this.attributes = new Map();
    this.dataset = {};
    this.style = {
      setProperty(name, value) {
        this[name] = value;
      },
      removeProperty(name) {
        delete this[name];
      },
    };
    this.listeners = new Map();
    for (const prop of HANDLER_PROPS) this[prop] = null;
  }

  get textContent() {
    return this.childNodes.map((child) => child.textContent).join('');
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  hasAttribute(name) {
    return this.attributes.has(name);
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  hasClass(name) {
    return (this.getAttribute('class') ?? '').split(/\s+/).includes(name);
  }

  addEventListener(type, listener, capture = false) {
    const key = `${type}:${Boolean(capture)}`;
    if (!this.listeners.has(key)) this.listeners.set(key, new Set());
    this.listeners.get(key).add(listener);
  }

  removeEventListener(type, listener, capture = false) {
    this.listeners.get(`${type}:${Boolean(capture)}`)?.delete(listener);
  }

  // Runs the listeners on the element and then its ancestors, like a
  // bubbling browser event. Capture listeners are not needed by the app.
  dispatchEvent(event) {
    event.target = this;
    for (let node = this; node; node = node.parentNode) {
      event.currentTarget = node;
      for (const listener of node.listeners?.get(`${event.type}:false`) ?? []) {
        listener.call(node, event);
      }
      if (event.cancelBubble || !event.bubbles) break;
    }
    return !event.defaultPrevented;
  }

  click() {
    return this.dispatchEvent(new FakeEvent('click', { button: 0 }));
  }

  focus() {
    this.ownerDocument.activeElement = this;
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };
  }

  getAnimations() {
    return [];
  }

  setPointerCapture() {}

  showModal() {
    this.setAttribute('open', '');
  }

  close() {
    this.removeAttribute('open');
    this.dispatchEvent(new FakeEvent('close', { bubbles: false }));
  }
}

class FakeDocument {
  constructor() {
    this.nodeType = 9;
    this.documentElement = new FakeElement(this, XHTML, 'html');
    this.body = new FakeElement(this, XHTML, 'body');
    this.documentElement.appendChild(this.body);
    this.activeElement = this.body;
    this.listeners = new Map();
  }

  createElement(name) {
    return new FakeElement(this, XHTML, name);
  }

  createElementNS(namespace, name) {
    return new FakeElement(this, namespace ?? XHTML, name);
  }

  createTextNode(data) {
    return new FakeText(this, String(data));
  }

  getElementById() {
    return null;
  }

  addEventListener(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(listener);
  }

  removeEventListener(type, listener) {
    this.listeners.get(type)?.delete(listener);
  }

  dispatchEvent(event) {
    event.target = this;
    for (const listener of this.listeners.get(event.type) ?? []) listener.call(this, event);
    return !event.defaultPrevented;
  }

  execCommand() {
    return false;
  }
}

class MemoryStorage {
  #items = new Map();

  get length() {
    return this.#items.size;
  }

  getItem(key) {
    return this.#items.get(key) ?? null;
  }

  setItem(key, value) {
    this.#items.set(key, String(value));
  }

  removeItem(key) {
    this.#items.delete(key);
  }

  clear() {
    this.#items.clear();
  }
}

function define(name, value) {
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
}

/**
 * Puts the fake browser on globalThis. Call it before importing the app: some
 * modules read localStorage when they are loaded. Test files run in their own
 * process, so nothing needs to be restored afterwards.
 */
export function installFakeDom({ language = 'en-US' } = {}) {
  const document = new FakeDocument();
  const storage = new MemoryStorage();
  const opened = [];
  const fetched = [];
  const state = { catalog: [], catalogRequest: null };

  const fakeWindow = {
    location: new URL('https://home.test/tc-home/'),
    history: { replaceState() {} },
    innerWidth: 1280,
    innerHeight: 800,
    // Records navigations instead of opening anything.
    open: (...args) => {
      opened.push(args);
      return null;
    },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    addEventListener() {},
    removeEventListener() {},
  };

  define('document', document);
  define('window', fakeWindow);
  define('localStorage', storage);
  define('navigator', { language });
  define('HTMLElement', FakeElement);
  define('requestAnimationFrame', (callback) => setTimeout(callback, 0));
  define('fetch', async (input, init) => {
    const url = String(input);
    fetched.push(url);
    if (url.includes('tc-registry') && url.endsWith('apps.json')) {
      if (state.catalogRequest) return state.catalogRequest(init);
      return { ok: true, json: async () => state.catalog };
    }
    throw new TypeError(`network is disabled in tests: ${url}`);
  });

  return {
    document,
    storage,
    opened,
    fetched,
    setCatalog(apps) {
      state.catalog = apps;
      state.catalogRequest = null;
    },
    // Answers catalog requests with `request(init)` until the next setCatalog.
    setCatalogRequest(request) {
      state.catalogRequest = request;
    },
  };
}

export function findAll(root, predicate, found = []) {
  for (const child of root.childNodes) {
    if (child.nodeType !== 1) continue;
    if (predicate(child)) found.push(child);
    findAll(child, predicate, found);
  }
  return found;
}

export function find(root, predicate) {
  return findAll(root, predicate)[0] ?? null;
}

export function byClass(root, name) {
  return findAll(root, (element) => element.hasClass(name));
}

export function byLabel(root, label) {
  return find(root, (element) => element.getAttribute('aria-label') === label);
}
