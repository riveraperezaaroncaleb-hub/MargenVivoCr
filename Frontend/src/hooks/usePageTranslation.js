import { useEffect, useRef } from 'react';
import {
  getCachedTranslation,
  isTranslatable,
  translateMany,
} from '../api/translationService';

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEXTAREA',
  'INPUT',
  'CODE',
  'PRE',
  'SVG',
]);
const TRANSLATABLE_ATTRIBUTES = ['placeholder', 'aria-label', 'title', 'alt'];
const SKIP_SELECTOR = '[data-no-translate]';
const ATTRIBUTE_SELECTOR = TRANSLATABLE_ATTRIBUTES.map((attr) => `[${attr}]`).join(',');
const DEBOUNCE_MS = 180;

function isSkipped(node) {
  const element = node.parentElement;
  if (!element) return true;
  if (SKIP_TAGS.has(element.tagName)) return true;
  return Boolean(element.closest(SKIP_SELECTOR));
}

function collectTextNodes(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      if (isSkipped(node)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const nodes = [];
  let current = walker.nextNode();
  while (current) {
    nodes.push(current);
    current = walker.nextNode();
  }
  return nodes;
}

function collectAttributeTargets(root) {
  return Array.from(root.querySelectorAll(ATTRIBUTE_SELECTOR)).flatMap((element) => {
    if (SKIP_TAGS.has(element.tagName) || element.closest(SKIP_SELECTOR)) return [];
    return TRANSLATABLE_ATTRIBUTES.filter((attr) => element.hasAttribute(attr)).map((attr) => ({
      element,
      attr,
    }));
  });
}

export function usePageTranslation(containerRef, lang) {
  const storeRef = useRef(null);
  if (storeRef.current === null) {
    storeRef.current = { textOriginals: new WeakMap(), attributeOriginals: new WeakMap() };
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const store = storeRef.current;
    let cancelled = false;
    let observer = null;
    let debounceId = null;
    let running = false;
    let rerun = false;

    const captureOriginals = () => {
      const textNodes = collectTextNodes(container);
      const attributeTargets = collectAttributeTargets(container);
      const texts = [];

      textNodes.forEach((node) => {
        if (!store.textOriginals.has(node)) store.textOriginals.set(node, node.nodeValue);
        const value = store.textOriginals.get(node);
        if (isTranslatable(value)) texts.push(value.trim());
      });

      attributeTargets.forEach(({ element, attr }) => {
        let attributes = store.attributeOriginals.get(element);
        if (!attributes) {
          attributes = {};
          store.attributeOriginals.set(element, attributes);
        }
        if (!(attr in attributes)) attributes[attr] = element.getAttribute(attr);
        const value = attributes[attr];
        if (isTranslatable(value)) texts.push(value.trim());
      });

      return { textNodes, attributeTargets, texts: Array.from(new Set(texts)) };
    };

    const restore = (textNodes, attributeTargets) => {
      textNodes.forEach((node) => {
        const original = store.textOriginals.get(node);
        if (original != null) node.nodeValue = original;
      });
      attributeTargets.forEach(({ element, attr }) => {
        const original = store.attributeOriginals.get(element)?.[attr];
        if (original != null) element.setAttribute(attr, original);
      });
    };

    const render = (textNodes, attributeTargets) => {
      textNodes.forEach((node) => {
        const original = store.textOriginals.get(node);
        if (original == null) return;
        const translated = getCachedTranslation(original.trim(), 'es', lang);
        if (translated == null) return;
        const leading = original.match(/^\s*/)[0];
        const trailing = original.match(/\s*$/)[0];
        node.nodeValue = `${leading}${translated}${trailing}`;
      });
      attributeTargets.forEach(({ element, attr }) => {
        const original = store.attributeOriginals.get(element)?.[attr];
        if (original == null) return;
        const translated = getCachedTranslation(original.trim(), 'es', lang);
        if (translated == null) return;
        element.setAttribute(attr, translated);
      });
    };

    const startObserver = () => {
      if (observer || typeof window.MutationObserver === 'undefined') return;
      observer = new window.MutationObserver(() => {
        if (debounceId) window.clearTimeout(debounceId);
        debounceId = window.setTimeout(() => {
          if (!cancelled) apply();
        }, DEBOUNCE_MS);
      });
      observer.observe(container, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: TRANSLATABLE_ATTRIBUTES,
      });
    };

    const apply = async () => {
      if (running) {
        rerun = true;
        return;
      }
      running = true;
      try {
        const { textNodes, attributeTargets, texts } = captureOriginals();

        if (lang === 'es') {
          observer?.disconnect();
          observer = null;
          restore(textNodes, attributeTargets);
          return;
        }

        if (texts.length > 0) await translateMany(texts, 'es', lang);
        if (cancelled) return;

        observer?.disconnect();
        observer = null;
        render(textNodes, attributeTargets);
      } finally {
        running = false;
        if (!cancelled && lang !== 'es') startObserver();
        if (rerun) {
          rerun = false;
          if (!cancelled) apply();
        }
      }
    };

    apply();

    return () => {
      cancelled = true;
      if (debounceId) window.clearTimeout(debounceId);
      observer?.disconnect();
    };
  }, [containerRef, lang]);
}
