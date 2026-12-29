import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validSlug, cleanRichText, splitStoryImage } from '../src/lib/content-rules';

test('publication slugs use lowercase English words, digits and single hyphens', () => {
  for (const slug of ['bengali-food', 'recipe-42']) assert.equal(validSlug(slug), true);
  for (const slug of ['', 'বাংলা', 'Hello-world', 'a--b', '-recipe', 'recipe/one']) assert.equal(validSlug(slug), false);
});

test('rich text keeps supported markup but strips scripts and dangerous attributes', () => {
  const html = cleanRichText('<h2>শিরোনাম</h2><p onclick="alert(1)"><strong>লেখা</strong><script>alert(1)</script></p><img src="javascript:alert(1)" onerror="alert(1)">');
  assert.match(html, /<h2>শিরোনাম<\/h2>/);
  assert.match(html, /<strong>লেখা<\/strong>/);
  assert.doesNotMatch(html, /script|onclick|onerror|javascript/);
});

test('the first usable article image becomes the lead and the rest stay in the body', () => {
  const { image, html } = splitStoryImage(
    '<p>প্রথম ধাপ</p><img src="javascript:alert(1)" onerror="alert(1)">' +
    '<p><img src="/api/content-images/cover" alt="পরিবেশন" title="রেসিপি"></p>' +
    '<p>দ্বিতীয় ধাপ</p><img src="https://example.com/step.webp" alt="ধাপ">',
  );
  assert.deepEqual(image, { src: "/api/content-images/cover", alt: "পরিবেশন", title: "রেসিপি" });
  assert.doesNotMatch(html, /javascript|onerror|content-images\/cover/);
  assert.match(html, /প্রথম ধাপ.*দ্বিতীয় ধাপ.*https:\/\/example\.com\/step\.webp/);
  assert.deepEqual(splitStoryImage("<p>শুধু লেখা</p>"), { html: "<p>শুধু লেখা</p>", image: null });
});
