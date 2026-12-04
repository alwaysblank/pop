# Pop 🧋️

Bubble-up analytics engine.

[![Build Status](https://github.com/alwaysblank/pop/actions/workflows/ci.yml/badge.svg)](https://github.com/alwaysblank/pop/actions/workflows/ci.yml)

**Pop** allows you to define a set of rules for matching elements in the event chain when an event is dispatched 
in the DOM. These rules collect data from matching elements and dispatch it via a `CustomEvent` with a payload
containing all collected data as a plain JS object.

On its own **Pop** doesn't connect to any analytics platforms or indeed collect any data: It just provides a system
that you can build on to do so. It's intended to be as small as possible: The minified bundle is ~4Kb, and can
compress to less than half of that.

You can load `dist/bundle.js` to immediately use **Pop** on the page, or import the module for more complex cases.

When using `bundle.js`, you can add rules via `window.pop.queue`:

```js
window.pop = window.pop || {queue: []};

window.pop.queue.push({
  id: 'rule-id',
  event: 'click',
  matchers: ['a[href]', 'h1'],
  extractors: [
    {
			key: 'link',
      type: 'STRING',
      source: [
				'./a/@href',
      ]
    },
    {
			key: 'title',
      type: 'STRING',
      source: [
				'./h3/text()',
      ]
    }
  ]
});
```