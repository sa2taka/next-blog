import MarkdownIt from 'markdown-it';
// @ts-expect-error
import footnote from 'markdown-it-footnote';
// @ts-expect-error
import imsize from 'markdown-it-imsize';
// @ts-expect-error
import markdownItContainer from 'markdown-it-container';
import { codePlugin, inlineCodePlugin } from './plugins/code.ts';
import { headingPlugin } from './plugins/heading.ts';
import { imageSizeRenderPlugin, webpConvertPlugin } from './plugins/image.ts';
import { mathPlugin } from './plugins/math.ts';
import { containerRenderer } from './plugins/container.ts';
import { githubEmbedPlugin } from './plugins/githubEmbed.ts';
import { urlLinkTextPlugin } from './plugins/urlLinkText.ts';
import { youtubePreviewPlugin } from './plugins/youtube.ts';

export const markdown = new MarkdownIt({
  html: true,
  linkify: true,
  breaks: true,
  typographer: true,
  langPrefix: '',
})
  .use(mathPlugin)
  .use(codePlugin)
  .use(inlineCodePlugin)
  .use(footnote)
  .use(imsize, { autofill: true })
  .use(headingPlugin)
  .use(webpConvertPlugin)
  .use(imageSizeRenderPlugin)
  .use(markdownItContainer, '', containerRenderer)
  .use(youtubePreviewPlugin)
  .use(urlLinkTextPlugin)
  .use(githubEmbedPlugin);

// スキームのないドメイン名(example.com など)もリンクにする
markdown.linkify.set({ fuzzyLink: true });
