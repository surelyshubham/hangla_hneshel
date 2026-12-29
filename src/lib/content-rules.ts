import sanitizeHtml from 'sanitize-html';

export function validSlug(value: string) { return value.length <= 200 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value); }

const richTextOptions: sanitizeHtml.IOptions = {
  allowedTags: ['p','br','h2','h3','h4','strong','em','s','blockquote','ul','ol','li','a','img','hr'],
  allowedAttributes: { a: ['href','title','target','rel'], img: ['src','alt','title'] },
  allowedSchemes: ['http','https','mailto'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowProtocolRelative: false,
  transformTags: { a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }) },
};

export function cleanRichText(value: string) {
  return sanitizeHtml(value, richTextOptions);
}

type StoryImage = { src: string; alt: string; title?: string };

export function splitStoryImage(value: string): { html: string; image: StoryImage | null } {
  let image: StoryImage | null = null;
  const html = sanitizeHtml(value, {
    ...richTextOptions,
    exclusiveFilter(frame) {
      if (frame.tag !== "img") return false;
      const { src, alt, title } = frame.attribs;
      if (!src?.trim()) return true;
      if (image) return false;
      image = { src, alt: alt ?? "", title };
      return true;
    },
  });
  return { html, image };
}
