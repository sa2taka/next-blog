import MarkdownIt from 'markdown-it';
// @ts-expect-error
import footnote from 'markdown-it-footnote';
// @ts-expect-error
import imsize from 'markdown-it-imsize';
// @ts-expect-error
import markdownItContainer from 'markdown-it-container';
import { codePlugin, inlineCodePlugin } from './plugins/code';
import { headerPlugin } from './plugins/haeder';
import { imageSizeRenderPlugin, webpConvertPlugin } from './plugins/image';
import { mathPlugin } from './plugins/math';
import { containerRenderer } from './plugins/container';
import { githubPermaLinkEmbedPlugin } from './plugins/github-emabed';
import { urlLinkTextPlugin } from './plugins/urlLinkText';
import { youtubePreviewPlugin } from './plugins/youtube';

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
  .use(headerPlugin)
  .use(webpConvertPlugin)
  .use(imageSizeRenderPlugin)
  .use(markdownItContainer, '', containerRenderer)
  .use(youtubePreviewPlugin)
  .use(urlLinkTextPlugin)
  .use(githubPermaLinkEmbedPlugin);

// スキームのないドメイン名(example.com など)もリンクにする
markdown.linkify.set({ fuzzyLink: true });
