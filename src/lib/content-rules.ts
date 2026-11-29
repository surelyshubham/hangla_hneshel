import sanitizeHtml from 'sanitize-html';

export function validSlug(value: string) { return value.length <= 200 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value); }
export function cleanRichText(value: string) {
  return sanitizeHtml(value, {
    allowedTags: ['p','br','h2','h3','h4','strong','em','s','blockquote','ul','ol','li','a','img','hr'],
    allowedAttributes: { a: ['href','title','target','rel'], img: ['src','alt','title'] },
    allowedSchemes: ['http','https','mailto'],
    allowProtocolRelative: false,
    transformTags: { a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }) },
  });
}
