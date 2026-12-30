import type { MarkdownProcessor } from 'astro/markdown';
import { prepareImages } from './images.ts';
import { markdown } from './markdownIt.ts';
import { loadGitHubEmbeds } from './plugins/githubEmbed.ts';
import { collectHeadings } from './plugins/heading.ts';

/**
 * 記事の Markdown を markdown-it で変換する、Astro の Markdown プロセッサ。
 *
 * 記事は markdown-it の記法(改行の扱い、=幅x高さ、:::、スキームのない URL など)で
 * 書かれているので、Astro の既定のプロセッサでは同じ HTML にならない。
 */
export const markdownItProcessor = (): MarkdownProcessor => ({
  name: 'markdown-it',
  options: {},
  createRenderer: async () => ({
    render: async (content, { fileURL, frontmatter = {} } = {}) => {
      const env = {};
      const tokens = markdown.parse(content, env);
      const [localImagePaths] = await Promise.all([
        prepareImages(tokens, fileURL),
        loadGitHubEmbeds(tokens),
      ]);

      return {
        code: markdown.renderer.render(tokens, markdown.options, env),
        metadata: {
          headings: collectHeadings(tokens),
          localImagePaths,
          remoteImagePaths: [],
          frontmatter,
        },
      };
    },
  }),
});
